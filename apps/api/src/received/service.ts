import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import type { Pool } from "pg";
import {
  parseMoney,
  type BuyPair,
  type ReceivedCatalog,
  type ReceivedEvent,
  type ReceivedIntent,
  type ReceivedSetup,
  type ReceivedState,
  type ReceivedTerms,
  type SavedBankAccount,
  type TradeSide,
} from "@bridle/domain";
import { transaction, type Environment } from "../auth/shared.js";
import type { VerificationService } from "../kyc/service.js";
import { mockBuy, mockBuyPairs } from "../providers/buy.js";
import { confirmedTerms } from "./pricing.js";
type Code =
  | "UNAVAILABLE"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_SETUP"
  | "INVALID_EVENT"
  | "EVENT_ORDER"
  | "RECEIPT_NOT_FINAL";
export class ReceivedError extends Error {
  constructor(public code: Code) {
    super(code);
  }
}
type Row = {
  id: string;
  revision: number;
  user_id: string;
  side: TradeSide;
  setup_hash: string;
  setup: ReceivedSetup;
  pair_snapshot: BuyPair;
  bank_snapshot: SavedBankAccount;
  state: ReceivedState;
  reason: string | null;
  receipt_reference: string | null;
  detected_amount: string | null;
  created_at: Date;
  expires_at: Date;
  completed_at: Date | null;
  conversion_reference: string | null;
  conversion_accepted_at: Date | null;
  payout_reference: string | null;
  payout_status: ReceivedIntent["payoutStatus"];
  payout_submitted_at: Date | null;
  delivery_reference: string | null;
};
const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function createReceived(
  pool: Pool,
  options: {
    environment: Environment;
    enabled: { buy: boolean; sell: boolean };
    secret?: string;
    verification?: VerificationService;
    now?: () => number;
  },
) {
  const { environment, verification } = options,
    now = options.now ?? Date.now;
  if (
    (options.enabled.buy || options.enabled.sell) &&
    (environment !== "mock" ||
      !verification ||
      !options.secret ||
      options.secret.length < 32)
  )
    throw Error(
      "Received-amount fixtures require isolated mock services and a private event secret.",
    );
  const ready = (side: TradeSide) => {
    if (environment !== "mock" || !options.enabled[side] || !verification)
      throw new ReceivedError("UNAVAILABLE");
    return verification;
  };
  const catalog = async (side: TradeSide): Promise<ReceivedCatalog> => ({
    available: environment === "mock" && options.enabled[side],
    mode:
      environment === "mock" && options.enabled[side] ? "mock" : "unavailable",
    pairs: environment === "mock" && options.enabled[side] ? mockBuyPairs : [],
    termsVersion: "receipt-fixture-v1",
  });
  async function owned(
    db: Pick<Pool, "query">,
    owner: string,
    id: string,
    lock = false,
  ) {
    const row = (
      await db.query<Row>(
        "SELECT * FROM bridle.received_intents WHERE environment=$1 AND user_id=$2 AND id=$3" +
          (lock ? " FOR UPDATE" : ""),
        [environment, owner, id],
      )
    ).rows[0];
    if (!row) throw new ReceivedError("NOT_FOUND");
    return row;
  }
  async function view(
    db: Pick<Pool, "query">,
    r: Row,
  ): Promise<ReceivedIntent> {
    const terms =
      (
        await db.query<{ terms: ReceivedTerms }>(
          "SELECT terms FROM bridle.received_confirmations WHERE environment=$1 AND intent_id=$2",
          [environment, r.id],
        )
      ).rows[0]?.terms ?? null;
    return {
      id: r.id,
      revision: r.revision,
      mode: "mock",
      setup: r.setup,
      pair: r.pair_snapshot,
      bank: r.bank_snapshot,
      state: r.state,
      reason: r.reason,
      reference: "TEST-" + r.id,
      createdAt: r.created_at.toISOString(),
      expiresAt: r.expires_at.toISOString(),
      completedAt: r.completed_at?.toISOString() ?? null,
      terms,
      conversionReference: r.conversion_reference,
      conversionAcceptedAt: r.conversion_accepted_at?.toISOString() ?? null,
      payoutReference: r.payout_reference,
      payoutStatus: r.payout_status,
      payoutSubmittedAt: r.payout_submitted_at?.toISOString() ?? null,
      deliveryReference: r.delivery_reference,
      instructions: {
        accountName: "Bridle · Demo collection",
        bankName: "Sample Collection Bank",
        accountNumber: "0000000000",
        depositAddress: `DEMO-${r.pair_snapshot.asset}-${r.pair_snapshot.network}-BRIDLE-${r.id}`,
        tag: r.pair_snapshot.tagRequired ? "123456" : "",
      },
    };
  }
  async function get(owner: string, id: string) {
    const r = await owned(pool, owner, id);
    if (r.state === "waiting" && r.expires_at.getTime() <= now())
      await pool.query(
        "UPDATE bridle.received_intents SET revision=revision+1,state='expired',reason='instructions_expired' WHERE environment=$1 AND id=$2 AND state='waiting'",
        [environment, id],
      );
    return view(pool, await owned(pool, owner, id));
  }
  async function latest(owner: string, side: TradeSide) {
    const r = (
      await pool.query<Row>(
        "SELECT * FROM bridle.received_intents WHERE environment=$1 AND user_id=$2 AND side=$3 AND state NOT IN ('completed','expired') ORDER BY created_at DESC,id DESC LIMIT 1",
        [environment, owner, side],
      )
    ).rows[0];
    return r ? get(owner, r.id) : null;
  }
  async function history(owner: string, before?: string) {
    const cursor = before ? await owned(pool, owner, before) : undefined;
    const rows = (
      await pool.query<Row>(
        "SELECT * FROM bridle.received_intents WHERE environment=$1 AND user_id=$2" +
          (cursor ? " AND (created_at,id)<($3,$4)" : "") +
          " ORDER BY created_at DESC,id DESC LIMIT 21",
        cursor
          ? [environment, owner, cursor.created_at, cursor.id]
          : [environment, owner],
      )
    ).rows;
    return {
      intents: await Promise.all(
        rows.slice(0, 20).map((r) => get(owner, r.id)),
      ),
      nextCursor: rows.length > 20 ? rows[19]!.id : null,
    };
  }
  async function create(owner: string, input: ReceivedSetup, key: string) {
    return ready(input.side).withTradeEligibility(
      owner,
      "quote_acceptance",
      async (db) => {
        const setup: ReceivedSetup = {
            side: input.side,
            pairId: input.pairId,
            address: input.address,
            tag: input.tag,
            bankAccountId: input.bankAccountId,
            termsVersion: input.termsVersion,
          },
          fingerprint = hash(setup);
        const previous = (
          await db.query<Row>(
            "SELECT * FROM bridle.received_intents WHERE environment=$1 AND user_id=$2 AND idempotency_key=$3",
            [environment, owner, key],
          )
        ).rows[0];
        if (previous) {
          if (previous.setup_hash !== fingerprint)
            throw new ReceivedError("CONFLICT");
          return view(db, previous);
        }
        const p = mockBuyPairs.find((p) => p.id === setup.pairId);
        if (!p || setup.termsVersion !== "receipt-fixture-v1")
          throw new ReceivedError("INVALID_SETUP");
        if (
          setup.side === "buy"
            ? !(await mockBuy.validateDestination(p, setup.address, setup.tag))
            : !!setup.address || !!setup.tag
        )
          throw new ReceivedError("INVALID_SETUP");
        const b = (
          await db.query<{
            id: string;
            bank_id: string;
            bank_name: string;
            account_name: string;
            last_four: string;
            is_default: boolean;
          }>(
            "SELECT * FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 AND id=$3 AND country=$4 AND currency=$5 AND status='verified' AND mode='mock' FOR SHARE",
            [environment, owner, setup.bankAccountId, p.country, p.currency],
          )
        ).rows[0];
        if (!b) throw new ReceivedError("INVALID_SETUP");
        await db.query(
          "UPDATE bridle.received_intents SET revision=revision+1,state='expired',reason='instructions_expired' WHERE environment=$1 AND user_id=$2 AND side=$3 AND state='waiting' AND expires_at<=$4",
          [environment, owner, setup.side, new Date(now())],
        );
        const active = (
          await db.query<Row>(
            "SELECT * FROM bridle.received_intents WHERE environment=$1 AND user_id=$2 AND side=$3 AND state NOT IN ('completed','expired') ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
            [environment, owner, setup.side],
          )
        ).rows[0];
        if (active) {
          if (active.setup_hash !== fingerprint)
            throw new ReceivedError("CONFLICT");
          return view(db, active);
        }
        const bank: SavedBankAccount = {
          id: b.id,
          bankId: b.bank_id,
          bankName: b.bank_name,
          accountName: b.account_name,
          maskedNumber: "•••• " + b.last_four,
          isDefault: b.is_default,
          mode: "mock",
          status: "verified",
          country: p.country,
          currency: p.currency,
        };
        const r = (
          await db.query<Row>(
            "INSERT INTO bridle.received_intents(environment,id,user_id,side,idempotency_key,setup_hash,setup,pair_snapshot,bank_snapshot,state,created_at,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'waiting',$10,$11) RETURNING *",
            [
              environment,
              randomUUID(),
              owner,
              setup.side,
              key,
              fingerprint,
              setup,
              p,
              bank,
              new Date(now()),
              new Date(now() + 3600000),
            ],
          )
        ).rows[0]!;
        return view(db, r);
      },
    );
  }
  async function event(
    input: ReceivedEvent,
    timestamp: string,
    signature: string,
  ) {
    if (
      environment !== "mock" ||
      !options.secret ||
      !Object.values(options.enabled).some(Boolean) ||
      !/^\d{10}$/.test(timestamp) ||
      Math.abs(now() / 1000 - Number(timestamp)) > 300 ||
      !/^[a-f0-9]{64}$/.test(signature)
    )
      throw new ReceivedError("INVALID_EVENT");
    const expected = createHmac("sha256", options.secret)
      .update(timestamp + "." + JSON.stringify(input))
      .digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, "hex")))
      throw new ReceivedError("INVALID_EVENT");
    return transaction(pool, async (db) => {
      // Lock event identities across intents, then the intent. This protects concurrent retries.
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        input.eventId,
      ]);
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "receipt:" + input.receiptReference,
      ]);
      const owner = (
        await db.query<{ user_id: string }>(
          "SELECT user_id FROM bridle.received_intents WHERE environment=$1 AND id=$2",
          [environment, input.intentId],
        )
      ).rows[0];
      if (!owner) throw new ReceivedError("NOT_FOUND");
      await db.query(
        "SELECT id FROM bridle.auth_users WHERE environment=$1 AND id=$2 FOR UPDATE",
        [environment, owner.user_id],
      );
      const prior = (
        await db.query<{ intent_id: string; payload_hash: string }>(
          "SELECT intent_id,payload_hash FROM bridle.received_events WHERE environment=$1 AND event_id=$2",
          [environment, input.eventId],
        )
      ).rows[0];
      const r = (
        await db.query<Row>(
          "SELECT * FROM bridle.received_intents WHERE environment=$1 AND id=$2 FOR UPDATE",
          [environment, input.intentId],
        )
      ).rows[0];
      if (!r) throw new ReceivedError("NOT_FOUND");
      ready(r.side);
      if (prior) {
        if (prior.intent_id !== r.id || prior.payload_hash !== hash(input))
          throw new ReceivedError("CONFLICT");
        return view(db, r);
      }
      const p = r.pair_snapshot;
      if (
        input.asset !== p.asset ||
        input.network !== p.network ||
        !input.receiptReference.startsWith("fixture:")
      )
        throw new ReceivedError("INVALID_EVENT");
      const current = await view(db, r);
      let state = r.state,
        reason = r.reason,
        terms = current.terms;
      if (
        input.kind === "deposit_mismatch" ||
        input.kind === "deposit_partial" ||
        input.kind === "deposit_reorg"
      ) {
        if (state !== "completed") {
          state = "under_review";
          reason = input.kind;
        }
      } else if (input.kind.startsWith("receipt_")) {
        if (input.unit !== (r.side === "buy" ? p.currency : p.asset))
          throw new ReceivedError("INVALID_EVENT");
        let minor: string;
        try {
          minor = parseMoney(
            {
              id: "fixture:receipt",
              scale: r.side === "buy" ? p.fiatScale : p.assetScale,
            },
            input.amount,
          ).minorUnits;
          if (BigInt(minor) <= 0n) throw Error();
        } catch {
          throw new ReceivedError("INVALID_EVENT");
        }
        const used = (
          await db.query<{ id: string }>(
            "SELECT id FROM bridle.received_intents WHERE environment=$1 AND receipt_reference=$2 AND id<>$3",
            [environment, input.receiptReference, r.id],
          )
        ).rowCount;
        if (used) throw new ReceivedError("CONFLICT");
        if (
          r.receipt_reference &&
          r.receipt_reference !== input.receiptReference
        ) {
          reason = "additional_receipt";
          if (state !== "completed") state = "under_review";
        } else if (r.detected_amount && r.detected_amount !== minor) {
          reason = "receipt_amount_changed";
          if (state !== "completed") state = "under_review";
        } else if (!terms) {
          if (r.expires_at.getTime() <= now() || state === "under_review") {
            state = "under_review";
            reason = reason ?? "late_receipt";
          } else if (input.kind === "receipt_detected") state = "detected";
          else {
            // Fresh eligibility is checked on receipt; failed checks route to review, never conversion.
            const eligibility = await verification!.eligibilityInTransaction(
              db,
              r.user_id,
            );
            const bank = (
              await db.query(
                "SELECT id FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 AND id=$3 AND country=$4 AND currency=$5 AND status='verified' AND mode='mock' FOR SHARE",
                [
                  environment,
                  r.user_id,
                  r.setup.bankAccountId,
                  p.country,
                  p.currency,
                ],
              )
            ).rowCount;
            if (!eligibility.allowed || !bank) {
              state = "under_review";
              reason = !bank ? "bank_unavailable" : "eligibility_changed";
            } else {
              try {
                terms = confirmedTerms(
                  r.setup,
                  p,
                  input.amount,
                  input.receiptReference,
                  new Date(now()).toISOString(),
                );
              } catch {
                state = "under_review";
                reason = "receipt_outside_limits";
              }
              if (terms) {
                await db.query(
                  "INSERT INTO bridle.received_confirmations VALUES($1,$2,$3,$4)",
                  [environment, r.id, input.receiptReference, terms],
                );
                await db.query(
                  "INSERT INTO bridle.received_conversion_jobs VALUES($1,$2,$3)",
                  [environment, r.id, new Date(now())],
                );
                state = "processing";
                reason = null;
              }
            }
          }
          await db.query(
            "UPDATE bridle.received_intents SET receipt_reference=$1,detected_amount=$2 WHERE environment=$3 AND id=$4",
            [input.receiptReference, minor, environment, r.id],
          );
        }
      } else if (input.kind === "review_required") {
        if (state !== "completed") {
          state = "under_review";
          reason = "provider_review";
        }
      } else {
        if (!terms || r.receipt_reference !== input.receiptReference)
          throw new ReceivedError("EVENT_ORDER");
        if (input.kind === "conversion_accepted") {
          if (!input.conversionReference?.startsWith("fixture:conversion:"))
            throw new ReceivedError("INVALID_EVENT");
          if (
            r.conversion_reference &&
            r.conversion_reference !== input.conversionReference
          )
            throw new ReceivedError("CONFLICT");
          if (state !== "processing")
            throw new ReceivedError("EVENT_ORDER");
          if (!r.conversion_reference) {
            await db.query(
              "INSERT INTO bridle.received_conversions VALUES($1,$2,$3,$4,$5)",
              [
                environment,
                r.id,
                input.conversionReference,
                new Date(now()),
                terms,
              ],
            );
            await db.query(
              "INSERT INTO bridle.received_delivery_jobs VALUES($1,$2,$3)",
              [environment, r.id, new Date(now())],
            );
            await db.query(
              "UPDATE bridle.received_intents SET conversion_reference=$1,conversion_accepted_at=$2,payout_status=CASE WHEN side='sell' THEN 'queued' ELSE payout_status END WHERE environment=$3 AND id=$4",
              [input.conversionReference, new Date(now()), environment, r.id],
            );
          }
          state = "processing";
          reason = null;
        } else if (input.kind === "conversion_failed") {
          if (state !== "completed") {
            state = "failed";
            reason = "conversion_failed";
          }
        } else if (input.kind === "conversion_unknown") {
          if (state !== "completed") {
            state = "delivery_unknown";
            reason = "conversion_unknown";
          }
        } else if (input.kind === "payout_submitted") {
          if (r.side !== "sell" || !r.conversion_reference)
            throw new ReceivedError("EVENT_ORDER");
          if (!input.payoutReference?.startsWith("fixture:payout:"))
            throw new ReceivedError("INVALID_EVENT");
          if (input.conversionReference !== r.conversion_reference)
            throw new ReceivedError("EVENT_ORDER");
          if (r.payout_reference && r.payout_reference !== input.payoutReference)
            throw new ReceivedError("CONFLICT");
          if (state === "under_review" || state === "failed")
            throw new ReceivedError("EVENT_ORDER");
          let minor: string;
          try {
            minor = parseMoney(terms.delivered.unit, input.amount).minorUnits;
          } catch {
            throw new ReceivedError("INVALID_EVENT");
          }
          if (
            input.unit !== p.currency ||
            minor !== terms.delivered.minorUnits
          )
            throw new ReceivedError("INVALID_EVENT");
          if (!r.payout_reference) {
            await db.query(
              "INSERT INTO bridle.received_payouts VALUES($1,$2,$3,$4,$5,$6)",
              [
                environment,
                r.id,
                input.payoutReference,
                r.bank_snapshot,
                terms.delivered,
                new Date(now()),
              ],
            );
            await db.query(
              "UPDATE bridle.received_intents SET payout_reference=$1,payout_status='submitted',payout_submitted_at=$2 WHERE environment=$3 AND id=$4",
              [input.payoutReference, new Date(now()), environment, r.id],
            );
          }
          state = "processing";
          reason = null;
        } else if (
          input.kind === "payout_pending" ||
          input.kind === "payout_unknown" ||
          input.kind === "payout_under_review" ||
          input.kind === "payout_failed" ||
          input.kind === "payout_returned" ||
          input.kind === "payout_completed"
        ) {
          if (
            r.side !== "sell" ||
            !r.payout_reference ||
            input.payoutReference !== r.payout_reference
          )
            throw new ReceivedError("EVENT_ORDER");
          if (
            state === "completed" ||
            r.payout_status === "failed" ||
            r.payout_status === "returned" ||
            r.payout_status === "under_review"
          )
            throw new ReceivedError("EVENT_ORDER");
          if (input.conversionReference !== r.conversion_reference)
            throw new ReceivedError("EVENT_ORDER");
          let minor: string;
          try {
            minor = parseMoney(terms.delivered.unit, input.amount).minorUnits;
          } catch {
            throw new ReceivedError("INVALID_EVENT");
          }
          if (input.unit !== p.currency || minor !== terms.delivered.minorUnits)
            throw new ReceivedError("INVALID_EVENT");
          if (input.kind === "payout_completed") {
            state = "completed";
            reason = null;
            await db.query(
              "UPDATE bridle.received_intents SET completed_at=COALESCE(completed_at,$1),delivery_reference=$2,payout_status='completed' WHERE environment=$3 AND id=$4",
              [new Date(now()), r.payout_reference, environment, r.id],
            );
          } else if (input.kind === "payout_failed") {
            state = "failed";
            reason = "payout_failed";
            await db.query(
              "UPDATE bridle.received_intents SET payout_status='failed' WHERE environment=$1 AND id=$2",
              [environment, r.id],
            );
          } else if (input.kind === "payout_returned") {
            state = "under_review";
            reason = "payout_returned";
            await db.query(
              "UPDATE bridle.received_intents SET payout_status='returned' WHERE environment=$1 AND id=$2",
              [environment, r.id],
            );
          } else if (input.kind === "payout_under_review") {
            state = "under_review";
            reason = "payout_under_review";
            await db.query(
              "UPDATE bridle.received_intents SET payout_status='under_review' WHERE environment=$1 AND id=$2",
              [environment, r.id],
            );
          } else if (input.kind === "payout_unknown") {
            state = "delivery_unknown";
            reason = "payout_unknown";
            await db.query(
              "UPDATE bridle.received_intents SET payout_status='unknown' WHERE environment=$1 AND id=$2",
              [environment, r.id],
            );
          } else {
            state = "processing";
            reason = null;
            await db.query(
              "UPDATE bridle.received_intents SET payout_status='pending' WHERE environment=$1 AND id=$2",
              [environment, r.id],
            );
          }
        } else if (input.kind === "delivery_completed") {
          if (r.side === "sell") throw new ReceivedError("EVENT_ORDER");
          let minor: string;
          try {
            minor = parseMoney(terms.delivered.unit, input.amount).minorUnits;
          } catch {
            throw new ReceivedError("INVALID_EVENT");
          }
          if (
            input.unit !== (r.side === "buy" ? p.asset : p.currency) ||
            minor !== terms.delivered.minorUnits ||
            !input.deliveryReference?.startsWith("fixture:")
          )
            throw new ReceivedError("INVALID_EVENT");
          if (
            state === "completed" &&
            r.delivery_reference !== input.deliveryReference
          )
            throw new ReceivedError("CONFLICT");
          if (
            state === "under_review" ||
            state === "failed" ||
            !r.conversion_reference ||
            input.conversionReference !== r.conversion_reference
          )
            throw new ReceivedError("EVENT_ORDER");
          state = "completed";
          reason = null;
          await db.query(
            "UPDATE bridle.received_intents SET completed_at=COALESCE(completed_at,$1),delivery_reference=$2 WHERE environment=$3 AND id=$4",
            [new Date(now()), input.deliveryReference, environment, r.id],
          );
        } else if (state !== "completed") {
          state =
            input.kind === "delivery_failed" ? "failed" : "delivery_unknown";
          reason = input.kind;
        }
      }
      await db.query(
        "UPDATE bridle.received_intents SET revision=revision+1,state=$1,reason=$2 WHERE environment=$3 AND id=$4",
        [state, reason, environment, r.id],
      );
      await db.query(
        "INSERT INTO bridle.received_events VALUES($1,$2,$3,$4,$5,$6)",
        [environment, input.eventId, r.id, hash(input), input, new Date(now())],
      );
      return view(db, await owned(db, r.user_id, r.id));
    });
  }
  return { catalog, get, latest, history, create, event };
}
export type ReceivedService = ReturnType<typeof createReceived>;
