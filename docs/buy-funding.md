> Current mobile flow: [received-amount trades](received-amount-trades.md) supersede fixed-amount entry. This document retains the earlier fixture API and stored-data contract.

# Module 10: Buy funding and crypto delivery

Checkpoint: 20 November 2026. Prompts 10A and 10B are implemented and locally verified with deterministic fixtures. No financial partner account is ready. Greenstreet remains the selected, unverified provider; normal sandbox keeps Buy, bank lookup, KYC and funding unavailable. No real money or crypto moved.

## Flow and design

Home → Buy → receiving wallet → payment account → immutable review → Confirm Purchase → recipient transfer sheet → report payment → illustrated waiting → confirmed funds → delivery → final success and receipt. The latest saved editable Figma backup was parsed and rendered locally, without Figma MCP/API. [Source frames and adaptations](design/module-10-source.json) record the six dark/light frames and original clock/success artwork, exported as transparent PNGs at twice their display dimensions. Waiting artwork stays 47×47; success artwork stays 144×132. Official coin assets and the shared theme, bank picker, sheets and payment swipe are reused.

The transfer sheet shows the server-issued recipient, exact amount, reference, expiry and masked payer. Fixture accounts read `TEST-ONLY-NO-BANK-ACCOUNT`; wallet strings begin `TEST-ONLY:`. Copy is an explicit user action and has an accessible/selectable fallback. The original swipe has an accessible **Report payment sent** action. Reporting only records a timestamp: it cannot confirm payment, post settlement, dispatch crypto or create a receipt. Polling and AppState resume read the owned server order, and lower revisions/older observations do not replace newer client state.

Success requires the completed server order and a matching final receipt, including amount, network, wallet/tag and withdrawal reference. Pending/non-final delivery never produces success. The three finished steps are shown only after final proof. View Details opens the immutable in-app test receipt; downloadable receipt/history work remains in Module 14. Done prepares a fresh empty draft when eligibility permits and returns Home. Latest-draft reads prefer the single open draft even when timestamps tie. Existing order history remains readable after eligibility changes; every new quote, instruction issuance and delivery dispatch still checks fresh eligibility on the server.

The original waiting sentence implied payment alone completed the purchase; it now requires payment and delivery confirmation. On 22 November 2026, Peter approved the added expired, failed, under-review and unknown-delivery panels and wording. This UI approval does not approve financial policies, tolerances, retries, reversals or provider activation. Other proposed additions retain their recorded review scope. Additional fixture/reference/expiry/accessibility copy makes the sheet scroll on shorter screens. No Figma edit or cloud synchronization is claimed.

## API and persistence

Authenticated routes require the stored owner, reject unexpected browser Origins and extra input, and use `Cache-Control: no-store`.

| Route | Contract |
| --- | --- |
| `GET /v1/buy/orders/:id/funding` | Owned server status and immutable instructions/evidence, if issued. No eligibility bypass for a new financial action. |
| `POST /v1/buy/orders/:id/instructions` with `{}` | Fresh locked eligibility; issue once for the accepted order and frozen principal. Never silently renew expired instructions. |
| `POST /v1/buy/orders/:id/report` with `{}` | Idempotent report only. No client amount, paid flag or status accepted. |
| `GET /v1/buy/orders/:id/receipt` | Available only after matching final delivery. Other owners get 404. |
| `POST /v1/buy/provider/events` | Private fixture raw-body signature/replay verification, then durable inbox acknowledgment. No session or public simulation control. |

Apply `0008_buy_funding.sql` with `npm run db:migrate` before the updated API. The migration preserves sessions and adds immutable instructions/receipt evidence, a durable event inbox, transactional outbox, one delivery job per order and private fixture provider lookup records. Identity/command/event/receipt rewrites and evidence deletion are guarded. Unique event IDs, collection/withdrawal references and order/job constraints support idempotency. All these financial fixture tables are constrained to the isolated mock environment.

Collection evidence must match the order/instruction, exact reference, unit/scale and amount, occur within the instruction window and be final. Missing/wrong reference, wrong currency, under/overpayment, late funds, second transfer or reversal require review. No automatic tolerance, refund, compensation, expiry extension or manual approval is invented. Accepted collection and its balanced fixture journal entry, audited order transition, immutable command/job and outbox record commit together.

Workers claim jobs with a durable token and lease. Before dispatch they recheck locked eligibility, frozen amount/fee, destination/network/tag and command hash. The private fixture provider durably retains the idempotency key. Lost acknowledgments, crashes and expired leases require authenticated lookup before another attempt. Only definite absence allows retry with the same command. Unknown results are bounded and escalated; changed fees and invalid/rejected eligibility stop dispatch. Submitted/final outcomes bind the command, withdrawal reference, exact output and destination. Final proof commits one delivery journal entry, immutable receipt, completed order and outbox record. No re-send or duplicate posting follows a replay.

The bounded fixture reconciliation loop rotates through records using persisted lookup timestamps so a batch of older waiting orders cannot starve newer work. Missing callbacks can be recovered by authenticated private fixture collection/delivery records. Deferred evidence has bounded attempts and a persisted review queue. There is no public re-drive/approval endpoint. A crash during dispatch leaves durable unknown work for lookup after its lease.

## Explicit fixture settings

`BRIDLE_FUNDING_MODE` defaults to `unavailable`. `mock` additionally requires `BRIDLE_ENV=mock`, mock Buy/bank/KYC services, the explicit KYC test policy, a dedicated mock database and a private `BRIDLE_FUNDING_MOCK_EVENT_SECRET` of at least 32 characters. Normal sandbox and production cannot enable it. A provider key cannot enable a real adapter.

Provisional fixtures: 15-minute instruction expiry; 5-minute HMAC replay window; raw timestamp/body signature; 30-second worker lease; at most 3 sends and 3 unknown lookups; at most 10 deferred-event attempts; 2-second internal worker tick, 5-second foreground UI poll, 20-record reconciliation batches. These are test controls, not approved production or provider terms. Signed fixture events are not Greenstreet events and their HMAC headers are not a claimed Greenstreet contract. The operational journal accounts are explicit `fixture:` source/destination pairs, not an approved production chart of accounts or fee accounting model.

## Verification and handoff

Both migrated isolated mock and sandbox databases passed 75 API and 28 mobile tests with no failures or skips. Coverage includes ownership/Origin/closed schemas, durable instructions/reports, raw signature/replay/tampered bodies/conflicting IDs, concurrent events/dispatch, exact amount/reference/currency matching, expiry/late funds, duplicate transfers/reversals, out-of-order delivery, finality/receipt immutability, lost acknowledgment/restart, expired claims, definite-absence retry, bounded unknown outcomes, fee changes, revoked eligibility and missing-webhook reconciliation. Client tests reject false success and mismatched receipt details. Eight browser groups use actual Fastify Buy/bank/KYC/funding services and isolated PostgreSQL, with injected session identity and private signed fixture events. Evidence: [check record](verification/module-10-checks.json) and [UI gallery](verification/module-10-ui/README.md). Lint, types, API build and iOS/Android/web JS exports pass. Native binary/device, clipboard, hardware Back, TalkBack/VoiceOver and provider acceptance remain pending; the unstable emulator was not restarted.

The normal sandbox has migration 0008 applied, its API restarted on port 3000 and existing sessions preserved. All financial provider modes remain unavailable. Hosted Actions remains paused for the previously recorded account billing/spending issue; local checks are the current evidence.

Next: Module 11, Sell draft and payout-account review. The event/job work here is the bounded fixture foundation needed by Module 10; it does not complete all of 18B or operational reconciliation in 18C.

Before a real provider integration, the founder/team must supply official partner documentation and sandbox activation for the exact collection and withdrawal capabilities; enabled country/currency/asset/network catalog; recipient/reference/expiry and settlement/finality/reversal rules; actual raw-body signatures, replay and event IDs; idempotency and authoritative absence/unknown lookup semantics; chain/wallet/tag rules, fee/limit/approval policies and transfer fixtures; approved secret-manager names/callback deployment; named settlement/review/incident owners and escalation procedures. Production also needs the approved account/fee/hold/compensation mapping, statements and reconciliation operations, monitoring/alerts, privacy/retention/controller terms, Smile ID readiness, final missing-state UI and native acceptance. No partner account readiness or policy approval is inferred from fixture tests.

## Device testing follow-up, 22 November 2026

Android emulator testing was attempted at Peter’s request using an isolated fixture backend. The debug APK was rebuilt with expo-clipboard and installed successfully; the native transfer sheet rendered. Repeated Android System UI freezes and null accessibility roots prevented reliable clipboard, Back and complete accessibility acceptance, including after the user closed apps and the same AVD was restarted headlessly. These checks remain blocked, not passed. See [device attempt evidence](verification/module-10-device.md). Peter chose to defer the iPhone test and use the Android emulator. iPhone/VoiceOver acceptance remains untested; Android evidence cannot substitute for it.
