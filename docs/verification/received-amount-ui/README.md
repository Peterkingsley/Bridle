# Received-amount implementation checks

Checked 27 November 2026. This folder contains actual rendered Expo app captures and machine-readable results. Source Figma galleries remain separately under `docs/design/received-amount-ui`.

The browser harness uses headless Chrome, the real Fastify received-intent, bank and KYC services, and a disposable migrated PostgreSQL database. It injects an authenticated synthetic session, creates only fake accounts, and signs test receipt/delivery/payout events on the server side. No real provider API is called. These checks do not establish native Android/iPhone, screen-reader or real transaction acceptance.

Verified in both themes for Buy and Sell: separate token/network/destination/account steps, no amount input, clipboard copy and address paste, lost-create-response recovery, reload/resume, detected receipt without amount, confirmed receipt without premature success, and conversion acceptance before independently confirmed delivery. Sell instructions render a QR for the clearly marked test deposit address. Compact success, full receipt, Back/Done, history reopen and the theme button are covered. Separate checks cover a required XRP tag, USD bank selection, 320px layout, expired/review/failed/unknown status panels, refresh without execution, unavailable provider mode and nested bank selection.

Screenshots wait for fonts and image decoding before capture, so original Figma artwork is visible. The shared waiting illustration and success badge are decorative; live status text remains accessible text. Inputs/buttons have names and disabled/loading states. Browser role/navigation checks are not a TalkBack/VoiceOver sign-off. Long content scrolls and respects the app safe area. Device clipboard, OS Back, native keyboard/text scaling and assistive technology still require physical/native acceptance.

| Check | Result |
| --- | --- |
| Earlier complete lifecycle baseline | 93 API + 32 mobile tests passed in mock and sandbox, none skipped |
| Module 12 isolated mock database | 8 received API tests passed, including conversion-before-delivery and immutable conversion records |
| Module 13 isolated mock database | 9 received API tests passed, including idempotent payout submission, out-of-order protection, unknown resolution, immutable beneficiary snapshot and returned-payout safety |
| Browser flow/state groups | See `browser-results.json`; no uncaught page errors |
| Lint, workspace/mobile types | Passed |
| API production build | Passed |
| Android, iOS and web JavaScript/Hermes exports | Passed; not native device acceptance |
| Module 13 migration | `0012_received_sell_payouts.sql` applied to the usual sandbox database and passed in the fresh isolated mock test database |
| Normal sandbox smoke | Health OK; unauthenticated received catalog returns 401 |

The backend tests cover closed schemas rejecting an amount, origin/auth/ownership, unsupported fixture activation, exact precision/limits, concurrent/idempotent creation, authenticated events, duplicate/conflicting events, immutable confirmation/conversion/payout records, wrong network/output, late/changed/additional receipts, deposit mismatch/partial/reorg review paths, conversion-before-delivery, payout-before-submission rejection, unknown payout resolution, returned payout safety and a fresh eligibility check before preparing work. History remains read-only when eligibility changes.

Run `npm run check` against each dedicated database with `BRIDLE_TEST_DATABASE_URL` set, then `npm run build:api` and `npm run build:mobile`. The Module 13 focused disposable test runner and full API log are retained under the parent workspace `work/module-13`; the actual service tests are committed in `apps/api/test/received.test.ts`. The browser screenshot suite has not yet been rerun with the Module 13 payout wording. No secrets or real account details are stored in this evidence folder.

The [current contract and remaining provider work](../../received-amount-trades.md) define the fixture boundary. Real providers, revised-flow journal/reconciliation and native acceptance remain pending.
