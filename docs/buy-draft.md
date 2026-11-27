> Current mobile flow: [received-amount trades](received-amount-trades.md) supersede fixed-amount entry. This document retains the earlier fixture API and stored-data contract.

# Module 09: Buy quote, network and receiving wallet

Checkpoint: 20 November 2026. Prompts 09A and 09B have a local fixture implementation through a server-confirmed test order in `awaiting_fiat`. There is no real executable quote, chain-address verification, payment instruction, funds movement or crypto delivery. Greenstreet remains selected; the founder has no ready partner account. Normal sandbox has `BRIDLE_BUY_MODE=unavailable` and keeps the existing KYC gate.

## Customer flow and design

Home → Buy Crypto → consolidated amount/token/network → receiving wallet → compatible payment account → Confirm Purchase → test-order handoff. The current editable local Figma backup was parsed and eight representative dark/light frames rendered without Figma MCP/API. See [the frame and measurement record](design/module-09-source.json). The existing official coin SVGs, Inter typography, theme, accessible sheets and Module 08 bank picker are reused.

The amount panel updates its exact estimate, network fee and estimated time for the selected explicit capability. Continue saves the current draft step. Wallet entry is editable; Paste is read only after the user presses it. Browser Paste uses the browser clipboard API; native Paste loads SDK-compatible `expo-clipboard` on demand. Empty/denied/unavailable clipboard access leaves manual entry available. No background clipboard polling or logging occurs. Native adoption needs a compatible rebuilt binary; an older binary can use keyboard paste/manual entry without eagerly importing the new native module. SDK reference: https://docs.expo.dev/versions/v56.0.0/sdk/clipboard/.

Test wallet presets replace the prototype's sample addresses. Server validation accepts only the exact preset for the selected asset/network and its supported alternate, with a numeric tag for the explicit XRP fixture. This is deterministic fixture validation, not real blockchain syntax, checksum, ownership or account-activation verification. Network/asset changes clear incompatible address/tag fields. Country/currency changes clear incompatible bank selection. The user's payment account is distinct from Module 10's future recipient funding instructions.

Buy now uses Module 08's actual shared picker. Back and cancelling Add preserve the amount, network and wallet. Adding an account returns with the new compatible account selected. Review shows the stored immutable principal, exact net crypto, rate, network fee, spread, network, destination and masked payment account. Long destination previews open a full selectable address sheet. Long exact crypto amounts use a smaller font rather than losing precision. Expiry disables Confirm Purchase. Get new Buy quote displays a replacement, shows review wording and requires another explicit confirmation; it never submits automatically.

Persisted steps and accepted orders resume from the authenticated owner's server record after reload or a lost response. Unsubmitted edits stay in memory during Back navigation; persistence occurs at Continue/account selection, not on every keystroke. After a confirmation response is lost, Reload Buy draft restores the existing accepted order. Module 10 now replaces the temporary handoff with funding status. Done after final delivery prepares a fresh draft and returns Home.

Missing source states are bounded additions: errors/loading/unavailable/expiry, explicit fixture labels and limits, fee/spread disclosure, full-destination inspection and the test-order handoff. XRP tag entry is visibly labelled as a proposed design state; its final provider requirement and UI approval are pending. No Figma edit or cloud synchronization is claimed.

## Server contracts

All routes require the stored session owner, reject unexpected browser Origins, use closed schemas and return `Cache-Control: no-store`. Authenticated catalog/draft reads do not authorize a trade. Draft creation/update, estimates, final quotes and confirmation pass through Module 05's fresh `withTradeEligibility` transaction. The owner and KYC rows remain locked during acceptance.

| Route | Meaning |
| --- | --- |
| `GET /v1/buy/catalog` | Explicit fiat/asset/network capabilities or unavailable. |
| `GET /v1/buy/draft` | Latest owned draft, including an accepted order for response recovery. |
| `GET /v1/buy/drafts/:id` | Owned draft read. |
| `POST /v1/buy/drafts` with `{}` | Create or recover the single open owned draft. |
| `POST /v1/buy/drafts/:id` | Expected revision plus pair, input amount, wallet/tag and optional bank reference. Any update increments revision and clears the current quote. |
| `POST /v1/buy/estimate` | Non-confirmable form estimate with `kind: buy_estimate`; no immutable quote ID. |
| `POST /v1/buy/drafts/:id/quote` | Expected revision. Requires validated destination and compatible owned bank; stores a new immutable quote for that exact draft revision. |
| `POST /v1/buy/drafts/:id/confirm` | Expected revision, stored quote ID/version, stable idempotency UUID and `consent: true`. No client price, fees, totals, owner, expiry or status fields are accepted. |

Acceptance rechecks stored quote ownership/environment/provider, side, input amount/unit, output unit, fee schedule, fee/spread/net reconciliation, destination, bank, draft revision, current quote pointer and server-clock expiry. Quote issuance additionally checks that the displayed price reconciles to gross output using integer arithmetic. Calculator references from Module 07 cannot be submitted as executable Buy quotes and are never used as a fallback.

User-row locking serializes draft creation and confirmation. One open draft per owner and one order per quote/draft are enforced by database constraints. Repeated confirmation of the same accepted payload returns the same order, including a transport retry after quote expiry, subject to fresh eligibility. Reusing an idempotency key for a different draft or changing its accepted references fails. Accepted drafts cannot be edited. The immutable order audit records `draft` → `awaiting_fiat`; no journal posting, recipient instructions, collection request or withdrawal is created here.

## Database and explicit fixture controls

Apply `0007_buy_drafts.sql` with `npm run db:migrate` before the updated API. It preserves sessions and adds owned Buy drafts, immutable quote links and immutable confirmations. It reuses Module 18A's monetary units, immutable quote snapshots, order identity and transition/audit guards. Fixture monetary units are registered only while issuing an explicit mock quote. No production asset IDs, contract/mint addresses or launch-country approvals are inferred.

`BRIDLE_BUY_MODE=mock` requires the dedicated mock environment/database, mock bank service, mock KYC service and explicit test trade policy. Configuration, service construction and schema prohibit these fixture writes in sandbox/production. Otherwise Buy is unavailable. No provider key can silently turn these modes into a real integration.

The synthetic catalog has 22 explicit NG/NGN and US/USD combinations across USDT/TRC20/BEP20/ERC20/Solana, BTC/Bitcoin, ETH/ERC20/Arbitrum/Base, BNB/BEP20, SOL/Solana and XRP/XRPL. Lightning is not enabled: invoices and provider validation are separate pending capability/design work. The bank directory's coverage does not itself enable any quote pair.

All addresses start `TEST-ONLY:` and are unusable for real delivery. XRP tag policy is a fixture requirement only. Test limits are NGN 1,000–1,000,000 or USD 10–10,000 with two input decimals, a two-minute quote and 50 final quote issuances per rolling hour. Prices, fees, output precision and time labels are synthetic. These controls and costs are not founder-approved production policies or provider terms. Review never rounds away the stored amounts; calculations use decimal strings and integer minor units.

## Verification

Each migrated isolated mock/sandbox database passed 61 API and 26 mobile tests with zero failures or skips. Checks include authentication/Origin/tampering, single open draft and optimistic revision, all 22 fixture estimates, invalid precision/ranges, wrong network/tag/bank, quote replacement and draft edits invalidating consent, parallel confirmation, durable retries, key reuse conflicts, server-clock expiry, revoked eligibility, invalid adapter reconciliation and misleading displayed price. Both Buy and bank session reads participate in the existing coalesced credential renewal.

Fifteen browser groups used actual Buy/bank/KYC Fastify services, signed fixture KYC verification and isolated PostgreSQL with an injected authenticated identity. Evidence covers both themes, all six official assets at 24px, exact fees/network changes, Paste, invalid input, wallet/bank Back and Add, durable review resume, expiry/requote, unknown confirmation outcome recovery, USD account filtering, proposed tag entry, unavailable/error states and a 320px viewport. See [results](verification/module-09-checks.json) and [UI evidence](verification/module-09-ui/README.md).

Lint, workspace types, API build and Android/iOS/web JavaScript exports passed. These are not signed native builds or Android/iPhone keyboard, Back, clipboard or screen-reader acceptance. The unstable emulator was not restarted. The normal sandbox migration is applied and API/Metro restored without enabling Buy fixtures or revoking sessions.

## Provider and policy handoff

Request Greenstreet's official enabled Buy capabilities by country/fiat/token/network, chain IDs, native/token distinction, contract/mint IDs and decimals, quote schemas, rate/fee/spread/rounding/expiry rules, quote acceptance/reservation semantics, idempotency and unknown-outcome recovery, funding constraints, wallet syntax/checksum/service validation and rejection schemas, tag/memo/Lightning invoice rules, test fixtures, approved backend secret-manager variables and accountable owner. No actual Greenstreet adapter, quote reservation or real address validator has been implemented or verified.

Before activation, approve countries, transaction limits, exact fees/spread and price-change consent, bank ownership/name-match rules, custody/delivery requirements, final wallet/tag UI and retention/deletion/controller terms. Real KYC/Smile ID readiness and existing native acceptance remain open. A valid fixture order is not provider acceptance, settled payment or crypto delivery.

Module 10 now consumes the returned owned order identifier for fixture-only funding instructions, waiting, delivery and receipt; see [its checkpoint](buy-funding.md). The build guide recommends Module 11's Sell draft/review and 18B's event/job foundation before provider-enabled settlement work in Modules 10/12/13; reconciliation is required before production movement. Module 09 does not authorize those later integrations.
