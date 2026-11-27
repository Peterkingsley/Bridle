import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID, randomBytes, createHmac } from "node:crypto";
import { Pool } from "pg";
import {
  decimalString,
  type ReceivedEvent,
  type ReceivedIntent,
  type ReceivedSetup,
  type TradeSide,
} from "@bridle/domain";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { createStoredSessions } from "../src/auth/stored-session.js";
import { issueSession, transaction } from "../src/auth/shared.js";
import { createVerification } from "../src/kyc/service.js";
import {
  createMockVerification,
  unavailableVerification,
} from "../src/providers/kyc.js";
import { createBanks } from "../src/banks/service.js";
import { mockBankAdapter, unavailableBanks } from "../src/providers/banks.js";
import { createReceived } from "../src/received/service.js";
import { confirmedTerms } from "../src/received/pricing.js";
import { mockBuyPairs } from "../src/providers/buy.js";
const database = { skip: !process.env.BRIDLE_TEST_DATABASE_URL };
async function harness() {
  const pool = new Pool({
    connectionString: process.env.BRIDLE_TEST_DATABASE_URL,
  });
  const environment = (
    await pool.query<{ environment: "mock" | "sandbox" }>(
      "SELECT environment FROM bridle.environment_binding",
    )
  ).rows[0]!.environment;
  const secret = randomBytes(32).toString("hex");
  let clock = Date.now();
  const verification = createVerification(pool, {
    environment,
    adapter:
      environment === "mock"
        ? createMockVerification(secret)
        : unavailableVerification,
    testTradePolicy: true,
  });
  async function person() {
    const id = randomUUID();
    await pool.query(
      "INSERT INTO bridle.auth_users(environment,id,email,full_name,password_hash,email_verified_at) VALUES($1,$2,$3,'Receipt Fixture','$argon2id$fixture',now())",
      [environment, id, id + "@example.test"],
    );
    const session = await transaction(pool, (db) =>
      issueSession(db, environment, id, Date.now()),
    );
    return { id, auth: { authorization: "Bearer " + session.sessionToken } };
  }
  const owner = await person(),
    other = await person(),
    service = createReceived(pool, {
      environment,
      enabled: { buy: environment === "mock", sell: environment === "mock" },
      secret,
      verification,
      now: () => clock,
    }),
    banks = createBanks(pool, {
      environment,
      adapter: environment === "mock" ? mockBankAdapter : unavailableBanks,
    });
  const app = createApp(
    readConfig({
      BRIDLE_ENV: environment,
      BRIDLE_WEB_ORIGIN: "http://localhost:8081",
    }),
    { received: service, sessions: createStoredSessions(pool, environment) },
  );
  async function approve() {
    const k = await verification.start(owner.id),
      body = JSON.stringify({
        eventId: randomUUID(),
        sessionId: k.session!.id,
        state: "verified",
        sequence: 1,
      }),
      timestamp = String(Math.floor(Date.now() / 1000));
    await verification.callback(body, {
      "x-bridle-mock-timestamp": timestamp,
      "x-bridle-mock-signature": createHmac("sha256", secret)
        .update(timestamp + "." + body)
        .digest("hex"),
    });
  }
  async function setup(side: TradeSide = "buy"): Promise<ReceivedSetup> {
    const pair = mockBuyPairs.find(
      (p) =>
        p.asset === "USDT" && p.network === "TRC20" && p.currency === "NGN",
    )!;
    const l = await banks.lookup(owner.id, {
        bankId: "fixture-ng-0",
        country: "NG",
        currency: "NGN",
        accountNumber: "0000000001",
      }),
      b = await banks.save(owner.id, l.id);
    return {
      side,
      pairId: pair.id,
      bankAccountId: b.id,
      address: side === "buy" ? pair.fixtureAddress : "",
      tag: "",
      termsVersion: "receipt-fixture-v1",
    };
  }
  const post = (
    url: string,
    payload: unknown,
    headers: Record<string, string> = owner.auth,
  ) => app.inject({ method: "POST", url, payload: payload as object, headers });
  async function event(
    intent: ReceivedIntent,
    kind: ReceivedEvent["kind"],
    amount = kind.startsWith("receipt")
      ? intent.setup.side === "buy"
        ? "155101"
        : "100"
      : decimalString(
          BigInt(intent.terms!.delivered.minorUnits),
          intent.terms!.delivered.unit.scale,
        ),
    extra: Partial<ReceivedEvent> = {},
  ) {
    const payload: ReceivedEvent = {
      eventId: randomUUID(),
      intentId: intent.id,
      kind,
      receiptReference: "fixture:receipt:" + intent.id,
      amount,
      unit: kind.startsWith("receipt")
        ? intent.setup.side === "buy"
          ? intent.pair.currency
          : intent.pair.asset
        : intent.setup.side === "buy"
          ? intent.pair.asset
          : intent.pair.currency,
      asset: intent.pair.asset,
      network: intent.pair.network,
      ...(kind === "delivery_completed"
        ? {
            deliveryReference: "fixture:delivery:" + intent.id,
            conversionReference: "fixture:conversion:" + intent.id,
          }
        : kind === "conversion_accepted"
          ? { conversionReference: "fixture:conversion:" + intent.id }
          : kind.startsWith("payout_")
            ? {
                payoutReference: "fixture:payout:" + intent.id,
                conversionReference: "fixture:conversion:" + intent.id,
              }
        : {}),
      ...extra,
    };
    const timestamp = String(Math.floor(clock / 1000)),
      headers = {
        "x-fixture-timestamp": timestamp,
        "x-fixture-signature": createHmac("sha256", secret)
          .update(timestamp + "." + JSON.stringify(payload))
          .digest("hex"),
      };
    const response = await post("/_fixtures/received/events", payload, headers);
    return { payload, headers, response };
  }
  return {
    pool,
    environment,
    owner,
    other,
    service,
    app,
    post,
    approve,
    setup,
    event,
    advance: (ms: number) => {
      clock += ms;
    },
    close: async () => {
      await app.close();
      await pool.end();
    },
  };
}
test("receipt pricing uses exact confirmed amounts and rejects unsupported precision/limits", () => {
  const p = mockBuyPairs[0]!,
    s: ReceivedSetup = {
      side: "buy",
      pairId: p.id,
      address: p.fixtureAddress,
      tag: "",
      bankAccountId: randomUUID(),
      termsVersion: "receipt-fixture-v1",
    };
  const terms = confirmedTerms(
    s,
    p,
    "155101",
    "fixture:r",
    "2026-11-27T00:00:00Z",
  );
  assert.equal(terms.delivered.minorUnits, "100000000");
  assert.equal(terms.received.minorUnits, "15510100");
  assert.throws(() => confirmedTerms(s, p, "0", "fixture:r", ""));
  assert.throws(() => confirmedTerms(s, p, "1000.001", "fixture:r", ""));
  assert.throws(() => confirmedTerms(s, p, "1000001", "fixture:r", ""));
  const sold = confirmedTerms(
    { ...s, side: "sell" },
    p,
    "100",
    "fixture:r",
    "",
  );
  assert.equal(sold.delivered.minorUnits, "15509900");
});
test("received-amount adapters cannot start in sandbox or without explicit fixture dependencies", () => {
  const pool = new Pool();
  assert.throws(() =>
    createReceived(pool, {
      environment: "sandbox",
      enabled: { buy: true, sell: false },
    }),
  );
  assert.throws(() =>
    createReceived(pool, {
      environment: "mock",
      enabled: { buy: true, sell: true },
    }),
  );
  void pool.end();
});
test(
  "amountless routes enforce authentication, closed schemas, ownership, KYC and unavailable mode",
  database,
  async () => {
    const h = await harness();
    try {
      assert.equal(
        (await h.app.inject("/v1/received/catalog?side=buy")).statusCode,
        401,
      );
      const catalog = await h.app.inject({
        url: "/v1/received/catalog?side=buy",
        headers: h.owner.auth,
      });
      assert.equal(catalog.json().available, h.environment === "mock");
      if (h.environment !== "mock") return;
      const input = await h.setup();
      assert.equal(
        (
          await h.post("/v1/received/intents", {
            ...input,
            idempotencyKey: randomUUID(),
          })
        ).statusCode,
        403,
      );
      await h.approve();
      assert.equal(
        (
          await h.post("/v1/received/intents", {
            ...input,
            idempotencyKey: randomUUID(),
            amount: "100",
          })
        ).statusCode,
        400,
      );
      assert.equal(
        (
          await h.post(
            "/v1/received/intents",
            { ...input, idempotencyKey: randomUUID() },
            { ...h.owner.auth, origin: "https://untrusted.test" },
          )
        ).statusCode,
        403,
      );
      const created = await h.post("/v1/received/intents", {
        ...input,
        idempotencyKey: randomUUID(),
      });
      assert.equal(created.statusCode, 200, created.body);
      const i = created.json<ReceivedIntent>();
      assert.equal(i.terms, null);
      assert.equal(i.state, "waiting");
      assert.equal(
        (
          await h.app.inject({
            url: "/v1/received/intents/" + i.id,
            headers: h.other.auth,
          })
        ).statusCode,
        404,
      );
      assert.equal(
        (
          await h.post("/v1/received/intents/" + i.id + "/report", {
            paid: true,
          })
        ).statusCode,
        404,
      );
    } finally {
      await h.close();
    }
  },
);
test(
  "Buy and Sell require distinct confirmed-receipt and delivery events, deduplicate, and retain immutable terms",
  database,
  async () => {
    const h = await harness();
    try {
      if (h.environment !== "mock") return;
      await h.approve();
      for (const side of ["buy", "sell"] as const) {
        const setup = await h.setup(side),
          key = randomUUID();
        const responses = await Promise.all(
          Array.from({ length: 4 }, () =>
            h.post("/v1/received/intents", { ...setup, idempotencyKey: key }),
          ),
        );
        for (const r of responses) assert.equal(r.statusCode, 200, r.body);
        let i = responses[0]!.json<ReceivedIntent>();
        assert.ok(responses.every((r) => r.json().id === i.id));
        const detected = await h.event(i, "receipt_detected");
        assert.equal(detected.response.statusCode, 200, detected.response.body);
        i = detected.response.json();
        assert.equal(i.state, "detected");
        assert.equal(i.terms, null);
        assert.equal(
          (
            await h.post("/_fixtures/received/events", detected.payload, {
              "x-fixture-timestamp": detected.headers["x-fixture-timestamp"]!,
              "x-fixture-signature": "0".repeat(64),
            })
          ).statusCode,
          403,
        );
        const confirmed = await h.event(i, "receipt_confirmed");
        assert.equal(
          confirmed.response.statusCode,
          200,
          confirmed.response.body,
        );
        i = confirmed.response.json();
        assert.equal(i.state, "processing");
        assert.ok(i.terms);
        const confirmation = JSON.stringify(i.terms);
        const duplicate = await h.post(
          "/_fixtures/received/events",
          confirmed.payload,
          confirmed.headers,
        );
        assert.equal(duplicate.statusCode, 200);
        await h.event(i, "receipt_confirmed");
        assert.equal(
          (
            await h.pool.query(
              "SELECT * FROM bridle.received_conversion_jobs WHERE intent_id=$1",
              [i.id],
            )
          ).rowCount,
          1,
        );
        assert.equal(
          (
            await h.pool.query(
              "SELECT * FROM bridle.received_confirmations WHERE intent_id=$1",
              [i.id],
            )
          ).rowCount,
          1,
        );
        const wrong = await h.event(i, "delivery_completed", "1");
        assert.notEqual(wrong.response.statusCode, 200);
        assert.equal(
          (await h.service.get(h.owner.id, i.id)).state,
          "processing",
        );
        const converted = await h.event(i, "conversion_accepted", "0");
        assert.equal(converted.response.statusCode, 200, converted.response.body);
        i = converted.response.json();
        assert.ok(i.conversionReference);
        assert.equal(
          (
            await h.post(
              "/_fixtures/received/events",
              converted.payload,
              converted.headers,
            )
          ).statusCode,
          200,
        );
        assert.equal(
          (
            await h.pool.query(
              "SELECT * FROM bridle.received_conversions WHERE intent_id=$1",
              [i.id],
            )
          ).rowCount,
          1,
        );
        assert.equal(
          (
            await h.pool.query(
              "SELECT * FROM bridle.received_delivery_jobs WHERE intent_id=$1",
              [i.id],
            )
          ).rowCount,
          1,
        );
        const submitted =
          side === "sell" ? await h.event(i, "payout_submitted") : null;
        if (submitted) {
          assert.equal(submitted.response.statusCode, 200, submitted.response.body);
          i = submitted.response.json();
          assert.ok(i.payoutReference);
          assert.equal(i.payoutStatus, "submitted");
        }
        const done = await h.event(
          i,
          side === "sell" ? "payout_completed" : "delivery_completed",
        );
        assert.equal(done.response.statusCode, 200, done.response.body);
        i = done.response.json();
        assert.equal(i.state, "completed");
        assert.ok(i.completedAt);
        assert.equal(JSON.stringify(i.terms), confirmation);
        assert.equal(
          (
            await h.post(
              "/_fixtures/received/events",
              done.payload,
              done.headers,
            )
          ).statusCode,
          200,
        );
        const replay = await h.event(
          i,
          "receipt_confirmed",
          side === "buy" ? "155102" : "101",
          { eventId: confirmed.payload.eventId },
        );
        assert.equal(replay.response.statusCode, 409);
        await assert.rejects(
          h.pool.query(
            "UPDATE bridle.received_confirmations SET terms='{}' WHERE intent_id=$1",
            [i.id],
          ),
        );
        await assert.rejects(
          h.pool.query(
            "UPDATE bridle.received_conversions SET final_terms='{}' WHERE intent_id=$1",
            [i.id],
          ),
        );
        assert.equal(
          (await h.service.get(h.owner.id, i.id)).state,
          "completed",
        );
      }
    } finally {
      await h.close();
    }
  },
);
test(
  "late, changed and wrong-network receipts never trigger automatic processing",
  database,
  async () => {
    const h = await harness();
    try {
      if (h.environment !== "mock") return;
      await h.approve();
      const setup = await h.setup();
      const created = await h.post("/v1/received/intents", {
        ...setup,
        idempotencyKey: randomUUID(),
      });
      let i = created.json<ReceivedIntent>();
      const early = await h.event(i, "delivery_completed", "100");
      assert.equal(early.response.statusCode, 409);
      const wrong = await h.event(i, "receipt_confirmed", "155101", {
        network: "ERC20",
      });
      assert.equal(wrong.response.statusCode, 403);
      const d = await h.event(i, "receipt_detected");
      i = d.response.json();
      const changed = await h.event(i, "receipt_confirmed", "155102");
      assert.equal(changed.response.json().state, "under_review");
      assert.equal(changed.response.json().terms, null);
      assert.equal(
        (
          await h.pool.query(
            "SELECT * FROM bridle.received_delivery_jobs WHERE intent_id=$1",
            [i.id],
          )
        ).rowCount,
        0,
      );
      const sellSetup = await h.setup("sell"),
        sell = (
          await h.post("/v1/received/intents", {
            ...sellSetup,
            idempotencyKey: randomUUID(),
          })
        ).json<ReceivedIntent>();
      h.advance(3600001);
      const late = await h.event(sell, "receipt_confirmed", "100");
      assert.equal(late.response.json().state, "under_review");
      assert.equal(late.response.json().terms, null);
      const reorg = await h.service.create(
        h.owner.id,
        await h.setup("sell"),
        randomUUID(),
      );
      const review = await h.event(reorg, "deposit_reorg", "0");
      assert.equal(review.response.json().state, "under_review");
      assert.equal(review.response.json().reason, "deposit_reorg");
      assert.equal(
        (await h.event(review.response.json(), "conversion_accepted", "0"))
          .response.statusCode,
        409,
      );
    } finally {
      await h.close();
    }
  },
);
test(
  "additional receipts require review and unknown delivery never schedules a duplicate job",
  database,
  async () => {
    const h = await harness();
    try {
      if (h.environment !== "mock") return;
      await h.approve();
      const buy = await h.service.create(
        h.owner.id,
        await h.setup(),
        randomUUID(),
      );
      await h.event(buy, "receipt_detected");
      const extra = await h.event(buy, "receipt_confirmed", "155101", {
        receiptReference: "fixture:another-receipt",
      });
      assert.equal(extra.response.json().state, "under_review");
      assert.equal(extra.response.json().terms, null);
      const sell = await h.service.create(
          h.owner.id,
          await h.setup("sell"),
          randomUUID(),
        ),
        confirmed = (
          await h.event(sell, "receipt_confirmed")
        ).response.json<ReceivedIntent>();
      const converted = (
        await h.event(confirmed, "conversion_accepted", "0")
      ).response.json<ReceivedIntent>();
      const submitted = (
        await h.event(converted, "payout_submitted")
      ).response.json<ReceivedIntent>();
      const unknown = (
        await h.event(submitted, "payout_unknown")
      ).response.json<ReceivedIntent>();
      assert.equal(unknown.state, "delivery_unknown");
      assert.equal(unknown.payoutStatus, "unknown");
      assert.equal(
        (await h.event(unknown, "receipt_confirmed")).response.json().state,
        "delivery_unknown",
      );
      const done = (
        await h.event(unknown, "payout_completed")
      ).response.json<ReceivedIntent>();
      assert.equal(done.state, "completed");
      assert.equal(done.payoutStatus, "completed");
      assert.equal(
        (
          await h.pool.query(
            "SELECT * FROM bridle.received_delivery_jobs WHERE intent_id=$1",
            [sell.id],
          )
        ).rowCount,
        1,
      );
      const failedSell = await h.service.create(
        h.owner.id,
        await h.setup("sell"),
        randomUUID(),
      );
      const failedConfirmed = (
        await h.event(failedSell, "receipt_confirmed")
      ).response.json<ReceivedIntent>();
      const failedConversion = (
        await h.event(failedConfirmed, "conversion_accepted", "0")
      ).response.json<ReceivedIntent>();
      const failed = (
        await h.event(failedConversion, "conversion_failed", "0")
      ).response.json<ReceivedIntent>();
      assert.equal(failed.state, "failed");
      assert.equal(
        (await h.event(failed, "payout_submitted")).response.statusCode,
        409,
      );
      const old = await h.event(sell, "receipt_detected");
      h.advance(301000);
      assert.equal(
        (await h.post("/_fixtures/received/events", old.payload, old.headers))
          .statusCode,
        403,
      );
    } finally {
      await h.close();
    }
  },
);
test(
  "receipt confirmation rechecks eligibility atomically before creating execution work",
  database,
  async () => {
    const h = await harness();
    try {
      if (h.environment !== "mock") return;
      await h.approve();
      const i = await h.service.create(
        h.owner.id,
        await h.setup(),
        randomUUID(),
      );
      await h.pool.query(
        "UPDATE bridle.auth_users SET kyc_status='rejected' WHERE environment='mock' AND id=$1",
        [h.owner.id],
      );
      const result = await h.event(i, "receipt_confirmed");
      assert.equal(result.response.statusCode, 200, result.response.body);
      assert.equal(result.response.json().state, "under_review");
      assert.equal(result.response.json().reason, "eligibility_changed");
      assert.equal(
        (
          await h.pool.query(
            "SELECT * FROM bridle.received_confirmations WHERE intent_id=$1",
            [i.id],
          )
        ).rowCount,
        0,
      );
    } finally {
      await h.close();
    }
  },
);

test(
  "sell payout is idempotent, ordered, and a returned payout cannot become success",
  database,
  async () => {
    const h = await harness();
    try {
      if (h.environment !== "mock") return;
      await h.approve();
      const created = await h.post("/v1/received/intents", {
        ...(await h.setup("sell")),
        idempotencyKey: randomUUID(),
      });
      let intent = created.json<ReceivedIntent>();
      intent = (await h.event(intent, "receipt_confirmed")).response.json();
      intent = (
        await h.event(intent, "conversion_accepted", "0")
      ).response.json();
      assert.equal(
        (await h.event(intent, "payout_completed")).response.statusCode,
        409,
      );
      const submitted = await h.event(intent, "payout_submitted");
      assert.equal(submitted.response.statusCode, 200, submitted.response.body);
      intent = submitted.response.json();
      assert.equal(
        (
          await h.post(
            "/_fixtures/received/events",
            submitted.payload,
            submitted.headers,
          )
        ).statusCode,
        200,
      );
      assert.equal(
        (
          await h.pool.query(
            "SELECT * FROM bridle.received_payouts WHERE intent_id=$1",
            [intent.id],
          )
        ).rowCount,
        1,
      );
      intent = (await h.event(intent, "payout_pending")).response.json();
      intent = (await h.event(intent, "payout_returned")).response.json();
      assert.equal(intent.state, "under_review");
      assert.equal(intent.reason, "payout_returned");
      assert.equal(intent.payoutStatus, "returned");
      assert.equal(
        (await h.event(intent, "payout_completed")).response.statusCode,
        409,
      );
      await assert.rejects(
        h.pool.query(
          "UPDATE bridle.received_payouts SET provider_reference='fixture:payout:changed' WHERE intent_id=$1",
          [intent.id],
        ),
      );
    } finally {
      await h.close();
    }
  },
);

test(
  "received history is owner-scoped, paginated and readable after eligibility changes",
  database,
  async () => {
    const h = await harness();
    try {
      assert.equal(
        (await h.app.inject("/v1/received/intents")).statusCode,
        401,
      );
      if (h.environment !== "mock") {
        assert.deepEqual(await h.service.history(h.owner.id), {
          intents: [],
          nextCursor: null,
        });
        return;
      }
      await h.approve();
      const setup = await h.setup();
      for (let n = 0; n < 21; n++) {
        const i = await h.service.create(h.owner.id, setup, randomUUID());
        h.advance(3600001);
        await h.service.get(h.owner.id, i.id);
      }
      await h.pool.query(
        "UPDATE bridle.auth_users SET kyc_status='rejected' WHERE environment='mock' AND id=$1",
        [h.owner.id],
      );
      const first = await h.service.history(h.owner.id);
      assert.equal(first.intents.length, 20);
      assert.ok(first.nextCursor);
      const second = await h.service.history(h.owner.id, first.nextCursor!);
      assert.equal(second.intents.length, 1);
      assert.equal(second.nextCursor, null);
      assert.ok(!first.intents.some((v) => v.id === second.intents[0]!.id));
      assert.deepEqual(await h.service.history(h.other.id), {
        intents: [],
        nextCursor: null,
      });
      assert.equal(
        (
          await h.app.inject({
            url: "/v1/received/intents?before=" + first.nextCursor,
            headers: h.other.auth,
          })
        ).statusCode,
        404,
      );
      assert.equal(
        (
          await h.app.inject({
            url: "/v1/received/intents",
            headers: h.owner.auth,
          })
        ).statusCode,
        200,
      );
    } finally {
      await h.close();
    }
  },
);

test(
  "completed owner transactions provide immutable PDF and image receipts",
  database,
  async () => {
    const h = await harness();
    try {
      if (h.environment !== "mock") return;
      await h.approve();
      const created = await h.post("/v1/received/intents", {
        ...(await h.setup()),
        idempotencyKey: randomUUID(),
      });
      let intent = created.json<ReceivedIntent>();
      const pending = await h.app.inject({
        url: "/v1/received/intents/" + intent.id + "/receipt.pdf",
        headers: h.owner.auth,
      });
      assert.equal(pending.statusCode, 409);
      intent = (await h.event(intent, "receipt_confirmed")).response.json();
      intent = (await h.event(intent, "conversion_accepted", "0")).response.json();
      intent = (await h.event(intent, "delivery_completed")).response.json();
      assert.equal(intent.state, "completed");
      const pdf = await h.app.inject({
        url: "/v1/received/intents/" + intent.id + "/receipt.pdf",
        headers: h.owner.auth,
      });
      assert.equal(pdf.statusCode, 200, pdf.body);
      assert.match(pdf.headers["content-type"]!, /^application\/pdf/);
      assert.match(pdf.headers["content-disposition"]!, /attachment/);
      assert.ok(pdf.body.startsWith("%PDF-"));
      const image = await h.app.inject({
        url: "/v1/received/intents/" + intent.id + "/receipt.svg",
        headers: h.owner.auth,
      });
      assert.equal(image.statusCode, 200, image.body);
      assert.match(image.headers["content-type"]!, /^image\/svg\+xml/);
      assert.match(image.body, /Bridle/);
      assert.ok(!image.body.includes("0000000001"));
      assert.equal(
        (
          await h.app.inject({
            url: "/v1/received/intents/" + intent.id + "/receipt.pdf",
            headers: h.other.auth,
          })
        ).statusCode,
        404,
      );
    } finally {
      await h.close();
    }
  },
);
