import type { FastifyInstance } from "fastify";
import type { ReceivedEvent, ReceivedSetup, TradeSide } from "@bridle/domain";
import type { SessionResolver } from "../auth/session.js";
import { VerificationError } from "../kyc/service.js";
import { ReceivedError, type ReceivedService } from "./service.js";
import { receiptPdf, receiptSvg } from "./receipt-renderer.js";
export function receivedRoutes(
  app: FastifyInstance,
  options: {
    service?: ReceivedService;
    sessions: SessionResolver;
    webOrigin?: string;
  },
) {
  const ready = () => {
    if (!options.service) throw new ReceivedError("UNAVAILABLE");
    return options.service;
  };
  const uuid = {
      type: "string",
      pattern: "^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
    },
    side = { type: "string", enum: ["buy", "sell"] },
    text = { type: "string", maxLength: 200 },
    empty = { type: "object", additionalProperties: false, properties: {} };
  const failure = (error: unknown) => {
    if (error instanceof ReceivedError)
      return {
        status: (
          {
            UNAVAILABLE: 503,
            NOT_FOUND: 404,
            CONFLICT: 409,
            INVALID_SETUP: 422,
            INVALID_EVENT: 403,
            EVENT_ORDER: 409,
            RECEIPT_NOT_FINAL: 409,
          } as const
        )[error.code],
        code: "RECEIVED_" + error.code,
        message: (
          {
            UNAVAILABLE:
              "Trading is currently unavailable. Please try again later.",
            NOT_FOUND: "This trade was not found.",
            CONFLICT:
              "An existing trade or receipt needs to be resumed. Reload before continuing.",
            INVALID_SETUP:
              "Check the token, network, destination and verified bank account.",
            INVALID_EVENT: "This receipt event is not allowed.",
            EVENT_ORDER:
              "Receipt confirmation is required before delivery can be recorded.",
            RECEIPT_NOT_FINAL:
              "The final receipt is not available yet. Check the payment status again shortly.",
          } as const
        )[error.code],
      };
    if (error instanceof VerificationError)
      return {
        status: 403,
        code: error.code,
        message:
          "Verify your identity and trading eligibility before continuing.",
      };
    const invalid = error instanceof Error && "validation" in error;
    return {
      status: invalid ? 400 : 500,
      code: invalid ? "INVALID_REQUEST" : "INTERNAL_ERROR",
      message: invalid
        ? "Check the request and try again."
        : "Couldn’t update this trade. Please try again.",
    };
  };
  app.register(async (scope) => {
    scope.decorateRequest("receivedOwner", "");
    scope.addHook("onRequest", async (r, reply) => {
      reply.header("Cache-Control", "no-store");
      if (r.headers.origin && r.headers.origin !== options.webOrigin)
        return reply
          .code(403)
          .send({
            error: {
              code: "INVALID_REQUEST",
              message: "This request is not allowed.",
            },
          });
      const session = await options.sessions.resolve(r);
      if (!session)
        return reply
          .code(401)
          .send({
            error: {
              code: "AUTHENTICATION_REQUIRED",
              message: "Sign in to continue.",
            },
          });
      r.receivedOwner = session.userId;
    });
    scope.setErrorHandler((e, r, reply) => {
      const f = failure(e);
      return reply
        .code(f.status)
        .send({ error: { code: f.code, message: f.message, requestId: r.id } });
    });
    const sideQuery = {
      type: "object",
      additionalProperties: false,
      required: ["side"],
      properties: { side },
    };
    scope.get<{ Querystring: { side: TradeSide } }>(
      "/v1/received/catalog",
      { schema: { querystring: sideQuery } },
      (r) => ready().catalog(r.query.side),
    );
    scope.get<{ Querystring: { side: TradeSide } }>(
      "/v1/received/latest",
      { schema: { querystring: sideQuery } },
      async (r) => ({
        intent: await ready().latest(r.receivedOwner!, r.query.side),
      }),
    );
    scope.get<{ Querystring: { before?: string } }>(
      "/v1/received/intents",
      {
        schema: {
          querystring: {
            type: "object",
            additionalProperties: false,
            properties: { before: uuid },
          },
        },
      },
      (r) => ready().history(r.receivedOwner!, r.query.before),
    );
    scope.get<{ Params: { id: string } }>(
      "/v1/received/intents/:id",
      {
        schema: {
          params: {
            type: "object",
            additionalProperties: false,
            required: ["id"],
            properties: { id: uuid },
          },
          querystring: empty,
        },
      },
      (r) => ready().get(r.receivedOwner!, r.params.id),
    );
    scope.get<{ Params: { id: string } }>(
      "/v1/received/intents/:id/receipt.pdf",
      { schema: { params: { type: "object", additionalProperties: false, required: ["id"], properties: { id: uuid } }, querystring: empty } },
      async (r, reply) => {
        const intent = await ready().get(r.receivedOwner!, r.params.id);
        if (intent.state !== "completed") throw new ReceivedError("RECEIPT_NOT_FINAL");
        reply
          .header("Content-Type", "application/pdf")
          .header("Content-Disposition", `attachment; filename="bridle-receipt-${intent.id}.pdf"`)
          .header("X-Content-Type-Options", "nosniff");
        return reply.send(receiptPdf(intent));
      },
    );
    scope.get<{ Params: { id: string } }>(
      "/v1/received/intents/:id/receipt.svg",
      { schema: { params: { type: "object", additionalProperties: false, required: ["id"], properties: { id: uuid } }, querystring: empty } },
      async (r, reply) => {
        const intent = await ready().get(r.receivedOwner!, r.params.id);
        if (intent.state !== "completed") throw new ReceivedError("RECEIPT_NOT_FINAL");
        reply
          .header("Content-Type", "image/svg+xml")
          .header("Content-Disposition", `attachment; filename="bridle-receipt-${intent.id}.svg"`)
          .header("X-Content-Type-Options", "nosniff");
        return reply.send(receiptSvg(intent));
      },
    );
    scope.post<{ Body: ReceivedSetup & { idempotencyKey: string } }>(
      "/v1/received/intents",
      {
        schema: {
          body: {
            type: "object",
            additionalProperties: false,
            required: [
              "side",
              "pairId",
              "address",
              "tag",
              "bankAccountId",
              "termsVersion",
              "idempotencyKey",
            ],
            properties: {
              side,
              pairId: text,
              address: text,
              tag: { type: "string", maxLength: 10 },
              bankAccountId: uuid,
              termsVersion: { const: "receipt-fixture-v1" },
              idempotencyKey: uuid,
            },
          },
        },
      },
      (r) => ready().create(r.receivedOwner!, r.body, r.body.idempotencyKey),
    );
  });
  // An authenticated synthetic provider inbox, deliberately separate from user commands.
  app.post<{ Body: ReceivedEvent }>(
    "/_fixtures/received/events",
    {
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: [
            "eventId",
            "intentId",
            "kind",
            "receiptReference",
            "amount",
            "unit",
            "asset",
            "network",
          ],
          properties: {
            eventId: uuid,
            intentId: uuid,
            kind: {
              enum: [
                "receipt_detected",
                "receipt_confirmed",
                "conversion_accepted",
                "conversion_failed",
                "conversion_unknown",
                "payout_submitted",
                "payout_pending",
                "payout_completed",
                "payout_failed",
                "payout_returned",
                "payout_under_review",
                "payout_unknown",
                "deposit_mismatch",
                "deposit_partial",
                "deposit_reorg",
                "delivery_completed",
                "delivery_failed",
                "delivery_unknown",
                "review_required",
              ],
            },
            receiptReference: {
              type: "string",
              pattern: "^fixture:",
              maxLength: 160,
            },
            amount: { type: "string", maxLength: 80 },
            unit: { type: "string", maxLength: 30 },
            asset: { type: "string", maxLength: 10 },
            network: { type: "string", maxLength: 30 },
            deliveryReference: {
              type: "string",
              pattern: "^fixture:",
              maxLength: 160,
            },
            conversionReference: {
              type: "string",
              pattern: "^fixture:conversion:",
              maxLength: 160,
            },
            payoutReference: {
              type: "string",
              pattern: "^fixture:payout:",
              maxLength: 160,
            },
          },
        },
      },
    },
    async (r, reply) => {
      reply.header("Cache-Control", "no-store");
      if (r.headers.origin)
        return reply
          .code(403)
          .send({
            error: {
              code: "INVALID_REQUEST",
              message: "This request is not allowed.",
            },
          });
      try {
        return await ready().event(
          r.body,
          String(r.headers["x-fixture-timestamp"] ?? ""),
          String(r.headers["x-fixture-signature"] ?? ""),
        );
      } catch (e) {
        const f = failure(e);
        return reply
          .code(f.status)
          .send({ error: { code: f.code, message: f.message } });
      }
    },
  );
}
declare module "fastify" {
  interface FastifyRequest {
    receivedOwner?: string;
  }
}
