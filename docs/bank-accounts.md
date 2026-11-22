# Module 08: Bank accounts and account verification

Checkpoint: 20 November 2026. Prompts 08A and 08B have their local UI, domain, API, database and deterministic fixture implementation. Greenstreet lookup and beneficiary registration are not connected or verified. Normal sandbox runs with bank lookup unavailable, offers no account-number capture, and keeps trading blocked by the existing KYC/financial-provider gates.

## Screens and entry points

Home's Bank Accounts card and menu item open the saved account list. Profile's Bank Accounts entry returns to Profile. Add Account opens the bank selector and form; the account name is read-only and comes from the server lookup. Add Account is explicit confirmation of the displayed bank, masked account and resolved name. The success screen returns to the launching account list or picker and retains its selection. Cancelling Add preserves the previous selection. No edit, deletion or default-change controls were added. The first saved fixture account gets the existing Default tag.

`BankAccountFlow` also accepts a Buy/Sell origin, explicit country/currency, previous account ID and `onSelected` callback. The parent retains its trade draft; `withBankSelection` changes only the account reference and rejects incompatible country/currency. Continue rechecks the owned saved account through the API. Module 09 now connects the actual Buy parent draft/review flow, including return from adding a bank; Module 11 still owns the Sell connection. Module 08 itself does not create a trade, quote, collection instruction or payout.

The current local editable Figma backup was parsed and 12 representative frames rendered without Figma MCP/API. See [source measurements and frame IDs](design/module-08-source.json). Both themes reuse the existing typography, icons, colors and components. Saved numbers are masked even where older list frames show sample full numbers. Fixture labels/guidance are test-only. The directory selector uses the shared accessible sheet with close, Back and focus return instead of the prototype's fixed 38-pixel dropdown. Missing loading/empty/error/unavailable/invalid/name-review feedback is a bounded implementation addition. The prototype encryption assertion is replaced with the accurate “Only masked account details are saved.” No fresh Figma edit or cloud synchronization is claimed.

## API and ownership

Every route requires an authenticated session, uses the server owner/environment, checks browser Origin and sends `Cache-Control: no-store`. Closed schemas reject client-selected owners, resolved names, verification states and beneficiary references. Full account numbers are transient lookup input; they are not included in API responses, stored in the database or logged by the application.

| Route | Contract |
| --- | --- |
| `GET /v1/bank-accounts` | Owned masked saved accounts, explicit mode and availability. |
| `GET /v1/banks` | Explicit directory scopes and bank entries; optional country and currency must be supplied together. |
| `POST /v1/bank-accounts/lookups` | Country, currency, bank ID and account-number string. Returns an expiring owner-bound lookup after successful resolution only. |
| `POST /v1/bank-accounts` | Only `lookupId` and `confirmed: true`. All account metadata comes from the stored lookup. |
| `GET /v1/bank-accounts/:id?country=NG&currency=NGN` | Revalidates owner, environment, verified state and exact country/currency for selection. This is not trade eligibility or payout authorization. |

Unsupported scope/bank, invalid account, temporary lookup outage, unresolved name review, expired lookup and lookup quota have distinct typed errors. Any name-review outcome is blocked; no fuzzy match or override approval is invented. A transport retry of a confirmed lookup returns the existing account. New duplicate lookups converge to one saved account. Owner-row locking serializes saves/default assignment and quota reservation.

## Database and fixture setup

Apply `0006_bank_accounts.sql` with `npm run db:migrate`. It preserves authentication sessions and adds lookup-attempt counters, verified lookup records and saved bank metadata. Composite foreign keys bind saved accounts to their lookup owner. No full number, bank credential or ID artifact column exists. Only the fixture beneficiary reference, bank/country/currency, resolved fixture name, last four digits and lifecycle metadata are retained. Fixtures are constrained to the mock environment in configuration, service construction and schema.

`BRIDLE_BANK_MODE=unavailable` is the default. Explicit `mock` mode also requires `BRIDLE_ENV=mock` and the dedicated `bridle_mock` database. A future real provider needs a separately reviewed adapter/migration and activation controls; renaming this fixture mode cannot enable real accounts.

The mock directory reproduces Access Bank, GTBank, Zenith Bank, UBA and Kuda Bank for NG/NGN, plus Wise Bank for US/USD. These are synthetic identifiers and coverage, not actual enabled banking rails, country launch approval or bank-directory data. All bank numbers are ten-digit fixtures:

| Test number | Outcome |
| --- | --- |
| `0000000001` | Verified name: Demo Account. |
| `0123456789`, `0123456790`, `0123456791` | Prototype sample account name; masked after resolution. |
| `0000000002` | Temporary lookup failure. |
| `0000000003` | Name review required; cannot save. |
| Other numbers | Invalid account; cannot save. |

Fixture-only safeguards: five lookup reservations per owner per rolling hour, including provider failures, and a five-minute confirmation window. These are provisional test controls, not approved production lookup limits, retention periods or name-match policy. Re-enter the number or use Retry when appropriate. Input/bank changes cancel pending work and clear the old verification; late responses cannot replace the current form state. No raw-number drafts are saved to device storage.

## Verification and handoff

The isolated migrated mock and sandbox databases each passed 51 API and 24 mobile tests, with zero failures or skips. Thirteen browser check groups exercise the actual Fastify bank routes/service, fixture adapter and isolated PostgreSQL with an injected test session resolver. This includes both themes, form/selector/success/list, Home/Profile return, invalid/unavailable/name-review outcomes, retries, input invalidation, 320-pixel width, currency-filtered Sell selection, cancellation and newly-added account selection. Both Buy and Sell draft preservation are covered by the shared model tests. Browser authentication is explicitly a test boundary, not fresh social-sign-in acceptance.

Lint, workspace types, API build and Android/iOS/web JavaScript exports are checked. See [machine-readable results](verification/module-08-checks.json) and [UI evidence](verification/module-08-ui/README.md). Android/iPhone keyboard, hardware Back and TalkBack/VoiceOver acceptance remain pending; browser accessibility properties and exports do not establish native acceptance. The previously unstable emulator was not restarted.

## Exact provider checkpoint for the founder

Greenstreet remains selected for bank lookup. No account is ready. Obtain its official enabled sandbox capability documentation, country/currency-specific bank directory and account-number rules, name-resolution and beneficiary schemas, approved synthetic test accounts, authentication/secret-manager variable names, timeouts/rate limits, error codes, reference lifetime/reuse/idempotency semantics and accountable owner. If bank verification itself does not prove account ownership, document what it does prove and any additional required checks.

Approve country activation and name-match/mismatch/manual-review rules, who can override a result and under what audit controls, any restrictions tied to KYC, retention/deletion and lawful storage/controller details. A free-text name entry or user confirmation must not bypass a mismatch. Confirm any provider callback signing/replay requirements if the chosen product is asynchronous. Provider secrets belong only in approved backend secret storage, never in `EXPO_PUBLIC` values or chat.

Next: Module 09, Buy quote/network/wallet draft and review. Its financial execution remains dependent on approved liquidity and KYC readiness. Keep Module 07 licensing/provider/native follow-up and the earlier Apple/Smile ID dependencies open.

Module 11 follow-up (22 November 2026): the Sell form now uses this actual shared picker and Add return, preserves exact crypto input/network, filters by payout country/currency, and snapshots the verified beneficiary during review/confirmation. See [the Sell checkpoint](sell-draft.md). Real lookup and beneficiary/name-match policy dependencies remain open. Current next module: 12; the earlier Module 09 next-step above records this document's original checkpoint.
