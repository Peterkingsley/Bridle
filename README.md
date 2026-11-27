# Bridle

iOS and Android app foundation for the Bridle crypto–fiat exchange. The first milestone is sandbox. Modules 01, 02, 03, 04A/04C and prompt 18A of the [Build Guide](https://docs.google.com/document/d/1A9lSWHkzrb-2It5S3h_u9lKCVhRriqIKMM5LuGdAXD4) are implemented locally. Module 04B includes registered Google clients, a native SDK flow and server token verification. Real Google signup, session restoration, cancellation and returning-user login passed on the Android emulator. Returning login opens Home without repeating the signup identity popup. Native Apple signup/login and its server verification/code-exchange adapter are now prepared with local tests; Apple remains disabled. Peter deferred paid Developer Program enrollment on 19 November 2026, so Apple registration, a signed iPhone build and real iOS acceptance remain pending. See the [Apple checkpoint](docs/apple-sign-in.md). Resend signup and recovery inbox delivery are verified.

## Start locally

Resume from the [development checkpoint](docs/development-status.md).

Current development checkpoint (27 November 2026): Buy/Sell now use separate token, network and destination/account steps, with no amount entry. Durable intents derive exact terms from signed simulated receipts; success requires independent delivery confirmation. Both themes, receipts and the Home menu Transactions entry are connected. Completed owner intents can download PDF and image receipts. Real providers remain unavailable. Apply migration 0010 before starting the API. See the [implementation and remaining integrations](docs/received-amount-trades.md) and [verification](docs/verification/received-amount-ui/README.md).


Success-screen design checkpoint (26 November 2026): all 44 current Buy/Sell success screens now match the original compact confirmation layout and show the confirmed amount, quantity and completed timeline. View Details opens the full receipt; Done returns Home. Waiting links are repaired and no amounts appear while waiting. [Current preview](docs/design/received-amount-ui/success-reference.png) and [saved-source checks](docs/design/success-saved-source-verification.json). The app/backend fixture implementation is now complete; see the current checkpoint below. Figma cloud sync is unverified.

Latest checkpoint (22 November 2026): the desktop Figma Buy/Sell redesign is saved, with one main action per screen and no amount entry. Buy detects fiat received; Sell detects crypto received. Both themes and Home links are updated. This historical design checkpoint is superseded by the received-amount implementation below. See the [design handoff, backup and PNGs](docs/design/received-amount-flows.md). Cloud sync is unverified.

Waiting-screen follow-up (23 November 2026): the Figma visual revision reuses the original conversion illustration, with centered waiting status and no amount on all 44 paths. [Preview in both themes](docs/design/received-amount-ui/waiting-reference.png). The local editable backup and source checks are recorded in the design handoff. The payment-details footer links were repaired and structurally verified on 26 November. App code is unchanged.

Module 11's Sell form, precise estimate, shared payout-account picker, immutable review and idempotent order/deposit-intent creation are implemented with fixtures. Apply `0009_sell_drafts.sql`. Normal sandbox Sell remains unavailable; no deposit address, chain deposit, conversion or payout is created. See the [Sell checkpoint](docs/sell-draft.md) and [verification results](docs/verification/module-11-checks.json). The original next step was Module 12; the received-amount design revision above now takes precedence.

Module 10's transfer instructions, payment report/waiting states, durable event inbox/outbox and controlled crypto-delivery jobs, final success and receipt are implemented with fixtures. Apply `0008_buy_funding.sql`. Normal sandbox funding stays unavailable; Greenstreet access and policies, full 18B/18C and native acceptance remain pending. See the [funding checkpoint](docs/buy-funding.md). Module 11 now provides the fixture Sell quote/review and prepared-intent handoff.

Module 09's Buy form, network/amount estimate, receiving wallet, payment account, immutable review and idempotent test-order creation are implemented. All executable Buy data is fixture-only; normal sandbox remains unavailable behind the existing KYC gate. Apply migration `0007_buy_drafts.sql`. See the [Buy checkpoint and provider handoff](docs/buy-draft.md). Module 10 now consumes the order ID through its fixture-only funding flow; full provider-event/operational reconciliation remains required before provider-enabled settlement.

Module 08's saved bank list, add/lookup/confirmation flow, shared Buy/Sell picker and owner-bound bank contracts are implemented with deterministic fixtures. Modules 09 and 11 connect the Buy and Sell parent drafts, respectively. Real Greenstreet lookup is pending; normal sandbox shows bank verification unavailable and does not collect account numbers. Apply migration `0006_bank_accounts.sql`. See the [bank account checkpoint and provider handoff](docs/bank-accounts.md).

Module 07's calculator and reference-data integration are implemented: precise decimal estimates, editable amounts and presets, compatible crypto/fiat selection, both modes and source-age/error states. Local development uses free keyless CoinGecko crypto data with Frankfurter fiat references; no payment or API key is required. These are non-executable references, with actual fees/spreads and production licensing still pending. See the [rates checkpoint](docs/rates-calculator.md).

Module 07 follow-up: Peter approved completion of the existing calculator-only policy; it is now versioned in code. Stored-quote preflight safeguards and a [production/licensing/provider handoff](docs/rates-provider-handoff.md) are prepared. Peter confirmed no partner account is ready. Commercial data rights and executable provider access are external dependencies. Android Home/rate rendering was observed, but repeated emulator System UI ANRs prevented native keyboard/Back/TalkBack acceptance; iPhone acceptance also remains open. See the [closeout record](docs/verification/module-07-closeout.json).

Module 06 Home, Menu and Navigation is implemented: an owner-scoped Home read, honest loading/empty/unavailable states, the current menu, all gateway destinations, theme persistence and overlay/return focus. Live Rates remain removed. Unknown USD valuations and rewards totals are shown as unavailable; sample Home values exist only in explicit preview. See the [Home/navigation checkpoint](docs/home-navigation.md).

Module 05's verification UI, explicit lifecycle fixtures and backend trade-eligibility guard are implemented. Smile ID is selected, but the founder's account/KYB, final country/product and privacy details, and named review staff remain pending. Normal runtime keeps verification unavailable and trading blocked; no real IDs are collected. Apply migration `0004_identity_verification.sql` before running the updated API. See the [KYC checkpoint and provider handoff](docs/kyc.md).

Latest Module 05 checkpoint: Peter approved eligibility rules, reviewer role structure and the seven UI states with the pending wording change on 19 November 2026; privacy is approved for implementation planning only. The [policy and prompts 05C–05F](docs/kyc-policy-review.md) and [approval record](docs/verification/module-05-approvals.json) preserve the scope. The pending copy is applied in Figma and app; persisted fixture attempt limits are implemented. Apply migration `0005_kyc_attempt_limits.sql`. Real provider setup, legal/controller/country details, named staff and privacy/review services remain unfinished; verification and trading stay unavailable in normal runtime.

Use Node.js 22.13 or newer and npm. Financial providers remain mock/disabled; calculator references are configured separately and samples stay labelled.

```sh
npm ci
npm run mobile
npm run api
```

Run the last two commands in separate terminals. Expo prints its preview options. Use a native build matching the pinned Expo SDK, a compatible Android emulator, or `npm run web -w @bridle/mobile` for the browser review. The iOS simulator requires a Mac with Xcode. Android native builds use the Android SDK and a supported JDK. The identifiers in `apps/mobile/app.json` are sandbox identifiers; Google clients are registered for them. Native Google sign-in requires a custom binary and is unavailable in Expo Go. See the [provider setup](docs/social-sign-in-setup.md) for the pinned Android prebuild and signing fingerprint.

The API binds to `127.0.0.1:3000`. Check `GET /health` and `GET /v1/preview/home`. The mobile fixture preview is available independently of the API. Verified signup and password login issue server-backed sessions. Module 04 adds renewal, revocation, logout and password recovery.

Android runs the pinned SDK 56 prebuild before compilation. On this Windows machine, build the debug APK with the emulator closed, then reopen `Bridle_Sandbox` using the lighter profile in the [provider setup guide](docs/social-sign-in-setup.md). The Windows Expo plugin keeps native CMake caches under the user's `.bridle/cxx` directory with short paths and limited compiler parallelism. First native builds need more memory than browser review; run the build and emulator separately here.

The default app now starts with the Module 02 launch player and three welcome slides. Next moves between slides. Skip and Create account open the sign-up route, and Log in opens the login route. The installation-local completion key is `bridle.onboarding.completed`. A completed welcome flow starts at login on subsequent launches. Completion is independent of authentication. Android backup is disabled so a reinstall begins with fresh local state.

Set `EXPO_PUBLIC_BRIDLE_API_URL` to the API origin to enable session bootstrap. A verified session restores Home. An offline response routes to account entry with a session retry, and a startup timeout or storage read failure shows Retry. Signup, login, email two-step and recovery use PostgreSQL services with native SecureStore or browser HttpOnly credentials. Access lasts 15 minutes; rotating refresh credentials last up to 7 days. Native Google uses the registered sandbox integration; browser Google and Apple show availability messages while their integrations remain pending.

Module 03 needs a migrated database and a random server-only `BRIDLE_OTP_PEPPER` of at least 32 characters. Configure those in the private `apps/api/.env` file. Local mock email can use the explicit fixture code `123456` through `BRIDLE_MOCK_EMAIL_CODE`. It is rejected outside mock environment. Set `BRIDLE_WEB_ORIGIN=http://localhost:8083`, set `EXPO_PUBLIC_BRIDLE_API_URL=http://localhost:3000` in the mobile environment, and run `npm run web -w @bridle/mobile -- --port 8083` for browser review. Use the same hostname on both services for browser cookies.

See the [registration contract](docs/registration.md) for endpoints and limits and the [Resend setup guide](docs/email-setup.md) for actual test email delivery. The local sandbox is configured for Resend; its test email was marked Delivered and inbox receipt was confirmed. Native device UI and verification using a real delivered code remain to test. The [verification email HTML](apps/api/templates/verify-email.html) is published in Resend.

See the [Module 04 contract](docs/authentication.md) for login/recovery endpoints, session rules and rollout, and the [Google/Apple setup guide](docs/social-sign-in-setup.md) for the next provider steps. Recovery and two-step emails use their separate checked-in HTML templates; optional published Resend template IDs are also supported. Apply migration `0003_login_recovery.sql` before starting the updated API. It requires existing users to log in again.

## Components and design

Copy `apps/mobile/.env.example` to `apps/mobile/.env` and uncomment the preview setting. Restart Metro with `npm run start -w @bridle/mobile -- --clear` so it picks up the change. The component gallery has light and dark themes, active, loading, empty, error and disabled examples, a picker, and the swipe control with a button alternative. Use `EXPO_PUBLIC_BRIDLE_PREVIEW=home` for the fixture Home preview.

See the [component map](docs/design.md) for the approved Figma references and coin artwork sources. The Home menu and shortcuts navigate to bounded route placeholders for the next modules.

Latest visual checkpoint (19 November 2026): Live Rates were removed from all ten desktop Figma Home variants and the app. The volume card is 44 units shorter; the calculator, Buy/Sell actions and unverified-account Complete KYC entry remain available. The [design notes](docs/design.md) record the local Figma backup, verification evidence and remaining native/provider limitations.

## Checks and database

```sh
npm run check
npm run build:api
npm run build:mobile
```

For schema setup only, create a dedicated PostgreSQL database named `bridle_mock` or `bridle_sandbox`. Copy `apps/api/.env.example` to `apps/api/.env`, set the matching environment and supply its connection URL through the local environment file. Run `npm run db:migrate`. The API fixture preview does not require a database. See the [migration notes](apps/api/migrations/README.md) for history and rollback behavior.

## Module boundaries

| Path | Purpose |
| --- | --- |
| `apps/mobile` | Expo shell, theme and shared UI |
| `packages/domain` | Cross-platform types and deterministic fixture data |
| `apps/api` | Fastify service, config, auth boundary and mock adapters |
| `apps/api/migrations` | PostgreSQL migration history |

Financial adapters remain local mocks. Email defaults to mock delivery; sandbox can select Resend after its test configuration is supplied. Production configuration fails closed. External integrations require the owner’s approved test setup for Greenstreet, Smile ID, Google, Apple and Resend. See the [Module 18A trade and ledger contracts](docs/trade-contracts.md) for the schema and order status API.
