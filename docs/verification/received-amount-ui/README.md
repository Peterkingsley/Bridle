# Received-amount implementation checks

Checked 27 November 2026. This folder contains actual rendered Expo app captures and machine-readable results. Source Figma galleries remain separately under `docs/design/received-amount-ui`.

The browser harness uses headless Chrome, the real Fastify received-intent, bank and KYC services, and a disposable migrated PostgreSQL database. It injects an authenticated synthetic session, creates only fake accounts, and signs test receipt/delivery events on the server side. No real provider API is called. These checks do not establish native Android/iPhone, screen-reader or real transaction acceptance.

Verified in both themes for Buy and Sell: separate token/network/destination/account steps, no amount input, clipboard copy and address paste, lost-create-response recovery, reload/resume, detected receipt without amount, confirmed receipt without premature success, independently confirmed delivery, compact success, full receipt, Back/Done, history reopen and the theme button. Separate checks cover a required XRP tag, USD bank selection, 320px layout, expired/review/failed/unknown status panels, refresh without execution, unavailable provider mode and nested bank selection.

Screenshots wait for fonts and image decoding before capture, so original Figma artwork is visible. The shared waiting illustration and success badge are decorative; live status text remains accessible text. Inputs/buttons have names and disabled/loading states. Browser role/navigation checks are not a TalkBack/VoiceOver sign-off. Long content scrolls and respects the app safe area. Device clipboard, OS Back, native keyboard/text scaling and assistive technology still require physical/native acceptance.

| Check | Result |
| --- | --- |
| Isolated mock database | 93 API + 32 mobile tests passed, none skipped |
| Isolated sandbox database | 93 API + 32 mobile tests passed, none skipped |
| New received API tests | 8 passed, including owner-scoped pagination and changed KYC |
| Browser flow/state groups | See `browser-results.json`; no uncaught page errors |
| Lint, workspace/mobile types | Passed |
| API production build | Passed |
| Android, iOS and web JavaScript/Hermes exports | Passed; not native device acceptance |
| Usual local sandbox database | Migration 0010 applied; existing data preserved |
| Normal sandbox smoke | Health OK; unauthenticated received catalog returns 401 |

The backend tests cover closed schemas rejecting an amount, origin/auth/ownership, unsupported fixture activation, exact precision/limits, concurrent/idempotent creation, authenticated events, duplicate/conflicting events, one immutable confirmation/job, wrong network/output, late/changed/additional receipts, unknown delivery and a fresh eligibility check before preparing work. History remains read-only when eligibility changes.

Run `npm run check` against each dedicated database with `BRIDLE_TEST_DATABASE_URL` set, then `npm run build:api` and `npm run build:mobile`. The task's disposable-cluster/browser runners and full logs are retained under the parent workspace `work/trade-received-redesign` and `work/received-amount-checks-v3`; the actual service tests are committed in `apps/api/test/received.test.ts`. No secrets or real account details are stored in this evidence folder.

The [current contract and remaining provider work](../../received-amount-trades.md) define the fixture boundary. Real providers, revised-flow journal/reconciliation and native acceptance remain pending.
