> Current mobile flow: [received-amount trades](received-amount-trades.md) supersede fixed-amount entry. This document retains the earlier fixture API and stored-data contract.

# Module 18A trade and ledger contracts

The shared TypeScript contracts are in `packages/domain/src/trade.ts`. Migration `0001_trade_foundation.sql` stores the monetary unit catalog, versioned quote snapshots, orders, order audit records and the journal. Account registration, provider adapters, operational settlement commands and reconciliation are separate modules. The current API runs with mock adapters.

## Money and quotes

A money value carries a unit ID and scale and an unsigned integer string in `minorUnits`. A scale of 2 means `"1234"` represents 12.34. Register units for each environment using a stable fiat or network/asset identifier, such as `fiat:NGN` or `crypto:TRC20:USDT`. The examples are identifiers, not declarations of provider availability. Currency and asset amounts must match their registered scales. Reject inputs with extra precision and keep arithmetic in exact integers or PostgreSQL `numeric`.

A quote version belongs to one owner, side, environment and correlation ID. An order pins a single version, and a quote ID can fund only one order. Its principal is the input amount and its gross and net proceeds are in the output unit. This contract expresses estimated deductions in the output unit, with net equal to gross less fees and spread. Keep actual fee or settlement postings in their actual units. Use the fee schedule version and immutable quote version that applied to the order. Provider IDs live alongside the environment, and provider-specific fee and settlement mapping is deferred until verified sandbox contracts are available.

## Order status API

`GET /v1/orders/{orderId}` accepts a UUID and requires a server-resolved session. It returns `id`, `side`, `status`, `revision` and `updatedAt` (ISO timestamp). Responses are not cached. Unknown and other users’ orders both return `404`, malformed IDs return `400`, and requests without a session return `401`. Module 04 supplies the session resolver, so the default API denies access until it is wired. There are no client mutation endpoints for money or verification status.

| Flow | Standard state sequence |
| --- | --- |
| Buy | `draft` → `awaiting_fiat` → `fiat_confirmed` → `crypto_delivery` → `completed` |
| Sell | `draft` → `awaiting_crypto` → `crypto_confirmed` → `converting` → `fiat_payout` → `completed` |

The Buy payment swipe can report that a user sent a payment. It does not establish receipt. Sell conversion begins after confirmed deposit, and completion follows delivery or payout evidence. A draft needs a current quote before it can start awaiting payment. Late funds or unknown outcomes can move an order into review. Future trusted writers should use the environment, order ID and expected revision in the update predicate, use a verified event or operation ID as the audit cause, and commit the transition and related records in one transaction. Each status change advances the revision and records the prior state and correlation ID.

## Journal

Record debits and credits as a single immutable posting set. Debits and credits must balance per unit across distinct accounts. Use separate entry kinds for principal, fee, spread, settlement, hold and release. A conversion entry links one conversion ID to balanced legs in exactly two units. Compensation links the original entry, inverts its postings and can be recorded once. Holds and releases are journal transfers between the relevant available and held accounts. Modules 18B and 18C will define the event, job and reconciliation services that write these records, including the operational account catalog and hold/release lifecycle.

Use a restricted runtime database role. The order projection only needs SELECT access. Separate migration ownership from runtime privileges, and do not grant client-facing services write access to the ledger, status audit, or catalog.

To exercise the database constraints locally, migrate a disposable database, point `BRIDLE_TEST_DATABASE_URL` at it, and run `npm test`. The integration test rolls its fixtures back.

## Module 10 fixture extension

Migration 0008 and [the funding service](buy-funding.md) add a bounded mock-only event inbox, transactional outbox, delivery jobs/leases/idempotency and authenticated fixture lookup reconciliation. Collection and final delivery use balanced fixture settlement entries. This is a local foundation for Module 10, not completion of generic/provider-specific 18B or operational 18C. Real fee/hold/compensation accounts, statements, incident/re-drive permissions and production reconciliation remain pending. Current sessions come from Module 04; the historical deny-by-default session note above describes the original 18A baseline.

## Module 11 fixture extension

Migration 0009 and [the Sell service](sell-draft.md) freeze exact Sell terms and the private payout beneficiary reference at review, then atomically create one `awaiting_crypto` order and prepared fixture deposit intent per confirmation. Repeated confirmation recovers the same order/intent. The pure mock adapter creates no address, journal settlement, callback or remote side effect. Module 12 owns deposit instructions and later lifecycle; real remote intent idempotency/lookup/reconciliation and full 18B/18C remain pending.
