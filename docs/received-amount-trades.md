# Received-amount Buy and Sell

## Current checkpoint

The mobile Buy/Sell entry now follows the saved Figma redesign: one action per screen, no amount entry. Buy collects a token, network, receiving wallet (and XRP tag), then a verified source bank account. Sell collects a token, network and verified payout bank account. Review creates a durable amountless intent. The existing calculator remains indicative and does not supply the execution price.

Waiting and detected screens show no amount. A confirmed receipt freezes received funds, output, applied price and fee. Buy needs a separate confirmed crypto-delivery event. Sell additionally needs an immutable beneficiary-bound payout submission followed by a matching final payout confirmation; conversion acceptance, a payout acknowledgement or a pending status never unlocks success. View Details opens the full receipt; Done returns Home when entered from Buy/Sell. Home → menu → Transactions reopens saved test intents and receipts, including after eligibility changes. Returning from a receipt opened through history returns to history.

This is an isolated fixture implementation. No real bank account/address is issued, no provider worker is running, no conversion or funds movement occurs, and no new ledger settlement is posted. Legacy Module 09–11 drafts, orders, funding events and journal data remain stored and their APIs remain available; the new history lists only received-amount intents. It does not claim to be the complete unified legacy transaction-history module.

## Configuration and migration

Apply `0010_received_intents.sql`, `0011_received_sell_conversions.sql` and `0012_received_sell_payouts.sql` with `npm run db:migrate` before starting the updated API. They preserve authentication sessions and all earlier trade records. New tables are constrained to the `mock` environment. Never edit an applied migration.

Normal sandbox remains unavailable. The fixture requires a separate mock database and the existing explicit mock KYC, bank, test-trade-policy, Buy/Sell and funding settings. Buy needs mock Buy plus mock funding; Sell needs mock Sell plus mock funding. The server-only `BRIDLE_FUNDING_MOCK_EVENT_SECRET` authenticates synthetic events. There is no public/mobile secret or new production enable switch. See `apps/api/.env.example` and the existing KYC/bank/funding setup guides. Do not send real funds to demo details.

## Contract

All `/v1/received` endpoints require the existing account session, reject an unapproved browser origin and return `Cache-Control: no-store`. Reads are owner-scoped and remain available for stored mock intents even when new creation is disabled. New creation and confirmed receipt both check fresh eligibility and verified bank ownership. History and existing status reads do not require fresh trading approval.

| Endpoint | Purpose |
| --- | --- |
| `GET /v1/received/catalog?side=buy\|sell` | Availability and fixture token/network/currency catalog |
| `POST /v1/received/intents` | Immutable setup and UUID idempotency key; **amount is rejected** |
| `GET /v1/received/latest?side=buy\|sell` | Resume active owned intent |
| `GET /v1/received/intents/:id` | Refresh one intent, including completed receipt |
| `GET /v1/received/intents?before=<owned-id>` | Newest-first history, 20 per page with next cursor |
| `GET /v1/received/intents/:id/receipt.pdf` | Download a final owner-only PDF receipt |
| `GET /v1/received/intents/:id/receipt.svg` | Download a final owner-only branded image receipt |
| `POST /_fixtures/received/events` | Private signed synthetic provider inbox; browser origins rejected |

Creation accepts `side`, `pairId`, `address`, `tag`, `bankAccountId`, `termsVersion: receipt-fixture-v1` and `idempotencyKey`. Sell address/tag must be empty. Buy accepts only documented `TEST-ONLY` wallet fixtures. The catalog covers USDT, BTC, ETH, BNB, SOL and XRP with compatible networks and NGN/USD fixture bank pairs; Lightning remains unavailable.

Synthetic event body: `eventId`, `intentId`, `kind`, `receiptReference`, `amount`, `unit`, `asset`, `network`, and the matching conversion, delivery or payout reference when applicable. References start with `fixture:`. `x-fixture-timestamp` is Unix seconds; `x-fixture-signature` is HMAC-SHA256 over `timestamp + '.' + JSON.stringify(body)` using the private event secret. Timestamp tolerance is five minutes. This is a fixture contract, not Smile ID, liquidity-provider or bank webhook authentication.

| Event/state | Result |
| --- | --- |
| Created | `waiting`, instructions expire after one hour |
| `receipt_detected` | `detected`, no confirmed terms or execution work |
| `receipt_confirmed` | `processing`, frozen terms and exactly one prepared fixture conversion job |
| `conversion_accepted` | freezes one provider-style execution reference and queues Buy delivery or Sell payout work |
| `payout_submitted` | Sell only: snapshots the verified beneficiary and exact fiat output with one immutable provider-style payout reference |
| `payout_pending` / `payout_unknown` | Sell remains incomplete; unknown requires lookup/reconciliation before a matching final result |
| `payout_completed` | Sell becomes `completed` only after a matching immutable payout submission, exact fiat output/unit and conversion reference |
| `payout_failed` / `payout_returned` / `payout_under_review` | explicit terminal/review state; no silent retry or new beneficiary substitution |
| `delivery_completed` | Buy becomes `completed` only after matching receipt **and** conversion acceptance, with exact output/unit/reference |
| `deposit_mismatch`, `deposit_partial`, `deposit_reorg` | `under_review`; no automatic conversion or delivery |
| `delivery_failed` / `delivery_unknown` | Bounded failure/checking state; no automatic second delivery job |
| `review_required` | `under_review`, no automatic execution |
| Expired instructions | `expired`; late funds route to review |

Receipt/event identity locks, a locked account/intent, unique constraints and immutable confirmation/event/job/payout records protect concurrent retries. Reusing an event ID with different content is rejected. Changed/additional receipts, late receipts, invalid limits, or a changed KYC/bank status route to review. Wrong asset/network/unit or invalid signatures are rejected. An independently confirmed delivery or payout can resolve an unknown outcome only when it matches the existing reference; a client refresh, Back action, swipe or timer cannot confirm money. Returned payouts produce a review state and need a compensating/reversal workflow rather than a second payout. Completed delivery and amounts cannot regress. Response revisions prevent older polling responses from replacing newer state.

The mobile polls only while active, cancels reads on unmount and resumes durable state after reload or a lost create response. It uses real clipboard APIs. It never advances financial status on a local timer. Requests and screenshots contain synthetic data only. Only a completed intent can download a receipt. The server generates both files from its frozen terms and references, applies owner authorization and `no-store`, and never puts a session credential in a download URL. Wallet and account values in the downloadable record are masked. Native download opens the system save/share sheet; web triggers a regular file download.

## Provisional fixture pricing

These are test constants, not approved commercial terms or executable market prices. Base USD prices: USDT 1, BTC 68,000, ETH 3,200, BNB 590, SOL 150, XRP 1. NGN uses a multiplier of 1,551. Fees: NGN 1 (ERC20 150), USD 0.01 (ERC20 1). Both sides use provisional fiat-value limits of NGN 1,000–1,000,000 / USD 10–10,000. Buy subtracts the fiat fee before converting; Sell converts then subtracts the fiat fee. Integer arithmetic truncates output to the catalog unit precision. Values freeze once at confirmed receipt.

## Before real integration

The founder must supply approved partner sandbox access and official schemas for fiat collection, crypto deposits/finality, liquidity conversion and crypto delivery/fiat payout. Provider-specific event signatures, idempotent remote operations, lookup/reconciliation and durable execution workers must be implemented and accepted. Replace the synthetic inbox and demo instructions; never expose its secret to the app.

Approve actual coverage, receipt limits, rate/fee timing and customer terms, slippage, partial/multiple/late funds, network confirmation/reorg handling, expiry, refunds, recovery and review escalation. Complete ledger/journal integration and operational reconciliation for the revised lifecycle. Smile ID KYB/account readiness, named compliance/review staff and real-device acceptance remain separate dependencies. No paid account is needed for the completed fixture checks.

For Sell, the instructions view renders a decodable QR from the generated test deposit address, alongside the textual address, network and tag. The fixture QR must never be represented as a live payment address. Sell status and receipt views distinguish conversion, payout submission, payout pending/unknown and final payout confirmation.

See the [Figma handoff](design/received-amount-flows.md), [app verification](verification/received-amount-ui/README.md) and [art manifest](design/received-app-art.json).
