> Current mobile flow: [received-amount trades](received-amount-trades.md) supersede fixed-amount entry. This document retains the earlier fixture API and stored-data contract.

# Module 11: Sell quote and payout account

Checkpoint: 22 November 2026. Prompts 11A and 11B are implemented locally with deterministic fixtures through one server-confirmed Sell order in `awaiting_crypto` and one prepared deposit intent. Greenstreet remains selected, but no partner account is ready. Normal sandbox keeps Sell, banks, KYC, Buy and funding unavailable. There is no real quote, deposit address, chain deposit, conversion or payout.

## Flow and source

Home → Sell Crypto → amount/token/network/fiat → shared payout account picker → Confirm Sale → saved test intent handoff. Six representative dark/light Sell frames were read and rendered from the saved editable Figma backup without Figma MCP/API. The source hash, frame IDs and adaptations are in [the source record](design/module-11-source.json). Existing official coin SVGs, typography, theme, sheets and Module 08 bank picker are reused. No source edit or cloud synchronization is claimed.

The form updates its estimate, network fee and estimated time for the explicit selected fixture capability. Excess precision, below/above-limit amounts and missing estimates block Continue. Changing the token clears incompatible crypto amounts; changing country/currency clears incompatible payout accounts. Network changes retain same-token amounts and invalidate old quote terms. Back and Add bank return preserve the draft. Continue/account selection persists a revision; unsubmitted edits remain in memory rather than saving each keystroke.

Review displays immutable crypto principal, fiat net, rate, network fee, spread, network, masked payout account and account name. Long exact crypto amounts wrap without dropping digits. Expiry disables confirmation. Getting a replacement quote shows the latest terms and requires another explicit confirmation. A lost response can be recovered by reloading the owned draft, including its accepted order and intent. Starting another test sale creates a new open draft with fresh terms.

The intent handoff says “Deposit instructions unavailable” and accurately states that only the test sale was saved. It exposes no address or QR and claims no deposit, conversion or payout. Module 12 owns deposit instructions and the later lifecycle. Added fixture labels, limit/fee/spread disclosures, missing-state handling and handoff copy are proposed additions requiring final UI/copy approval. Peter's Module 10 exception-panel approval does not approve these additions or financial policies.

## Server contract

Every route requires a stored session, rejects unexpected browser Origins, uses closed schemas and returns `Cache-Control: no-store`. Reads recover only owned records. Creating/updating drafts, estimating, issuing quotes and confirming run through the fresh Module 05 eligibility transaction. Owner/KYC locking serializes acceptance. Client owner, fees, totals, payout details and status cannot override stored terms.

| Route | Contract |
| --- | --- |
| `GET /v1/sell/catalog` | Explicit capabilities or unavailable; no trading authorization. |
| `GET /v1/sell/draft` | Open draft first, otherwise latest accepted draft for recovery. |
| `GET /v1/sell/drafts/:id` | Owned draft, immutable quote and accepted order/intent. |
| `POST /v1/sell/drafts` | Empty body; create/recover one open owned draft. |
| `POST /v1/sell/drafts/:id` | Expected revision, pair ID, crypto amount string and optional bank ID; increments revision and clears quote. |
| `POST /v1/sell/estimate` | Non-confirmable estimate for pair ID and amount; no immutable quote ID. |
| `POST /v1/sell/drafts/:id/quote` | Expected revision; creates immutable exact terms and beneficiary snapshot. |
| `POST /v1/sell/drafts/:id/confirm` | Revision, quote ID/version, idempotency key and explicit consent. |

Amounts use integer minor units with explicit unit and scale. Crypto is the principal; gross, fee, spread and net are in the fiat output unit. Net reconciles to gross minus fee and spread. The displayed price independently reconciles to gross. The server verifies owner, environment, Sell side, asset/network/fiat combination, revision, current quote pointer, expiry and fresh eligibility. The selected bank must remain owned, verified and country/currency-compatible. Its private beneficiary reference and masked metadata are frozen at quote issuance and copied into the intent. If those details change before confirmation, a new quote/review is required. Accepted records retain the original beneficiary even if live bank metadata later changes.

One transaction creates the audited `awaiting_crypto` order, prepared fixture intent, confirmation and accepted draft. Parallel/retried confirmations converge to one order and intent; mismatched keys/terms fail. A malformed/failed intent adapter rolls back the entire transaction. No journal settlement, delivery job or provider request is created. Historical owned reads can recover an order after eligibility changes; new actions still require fresh eligibility.

## Migration and fixtures

Apply `0009_sell_drafts.sql` with `npm run db:migrate`. It adds mock-only owned drafts, immutable quote links with private beneficiary snapshots, unique confirmation records and immutable prepared deposit intents. It reuses Module 18A's immutable quotes, monetary units and audited orders. Single-open-draft and unique draft/order/key constraints protect retries. Existing authentication sessions are preserved. Future migrations start at `0010_name.sql`.

`BRIDLE_SELL_MODE=unavailable` is the default. Explicit `mock` additionally requires `BRIDLE_ENV=mock`, mock banks and KYC, and the explicit KYC test trade policy. Schema constraints reject Sell fixture records in sandbox/production. Normal local `.env` remains unchanged. Migration 0009 is applied to the normal sandbox; financial modes remain unavailable.

The adapter has 22 explicit synthetic asset/network/fiat combinations across NG/NGN and US/USD. They are derived from the existing fixture catalog, not provider coverage or country activation. Lightning is excluded pending invoice/provider rules. Fixture prices, zero spread, output-unit fees, limits, two-minute quote lifetime and 50 quotes per owner per rolling hour are provisional test controls. They are not approved executable pricing, liquidity, commercial rights, fee or launch policies. The mock intent adapter is pure and performs no remote side effect.

## Verification

Both isolated migrated mock and sandbox runs passed 85 API and 31 mobile tests each, with zero failures/skips. Coverage includes ownership/session/Origin, precision and all fixture pairs, bank compatibility, revision/quote replacement, expiry, revoked eligibility, beneficiary changes, eight parallel confirmations yielding one order/intent, immutable snapshots, private-reference storage and transactional rollback on invalid provider results. Mobile tests also cover exact 18-decimal values, intent/quote binding and shared session renewal.

Ten browser groups exercised actual Fastify Sell/bank/KYC services, signed fixture verification and isolated PostgreSQL with an injected test session identity. Both themes, source artwork slots, picker/Add/Back/resume, expiry/changed fees, lost-response recovery, empty/unavailable/error states and 320-pixel layout passed. Browser authentication is a test boundary, not fresh social-login acceptance. Lint, workspace types, API build and Android/iOS/web JavaScript exports passed. See [results](verification/module-11-checks.json) and [screenshots](verification/module-11-ui/README.md).

Native acceptance is not established. The earlier Android emulator freezes/null accessibility roots remain recorded in [the device checkpoint](verification/module-10-device.md); it was not restarted for Module 11. iPhone/VoiceOver remains deferred by Peter. Browser checks and JS exports are not device tests.

## Provider and next-module handoff

Greenstreet account/access is still absent; accountable provider/incident/review owners remain to be named. Before integrating, obtain official enabled Sell countries/assets/networks/fiats; precision, limits, price/fee/spread/rounding and expiry schemas; beneficiary eligibility/name-match rules and reference lifetimes; deposit-intent creation/lookup/idempotency/cancellation contracts; address/memo/invoice and chain-finality/reorg rules; signed callback/replay/reconciliation semantics; approved sandbox test references; and secure backend credential variable names. Do not treat a public calculator price as an executable quote or enable fixtures for real funds.

A remote intent adapter must handle uncertain outcomes with durable idempotency and lookup/reconciliation; the current pure mock transaction alone does not solve remote side effects. Real settlement also requires the unfinished provider-specific 18B/18C services, policies and operational permissions. Final UI/copy approval and native device acceptance remain open. Existing Smile ID/KYB, Apple enrollment, commercial data and launch-policy dependencies retain their recorded scope.

Next: Module 12, Sell deposit instructions and deposit/conversion/payout lifecycle. Consume the owned accepted order and immutable intent; never invent an address or infer a confirmed deposit from a client action. Module 12 has not started.
