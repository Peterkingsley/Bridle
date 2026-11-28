# Module 19 — QA, launch and operations

This is a sandbox release-gate record, not authorization for a production launch or real-money movement. Every fixture, indicative rate and mock delivery path remains non-production.

## Route-to-test matrix

| Area | Sandbox evidence | Status |
| --- | --- | --- |
| Launch, welcome and navigation | Mobile automated coverage: onboarding restore, retry and Back navigation | Passed in automated test suite |
| Email sign-up, OTP, recovery and two-step | API/mobile coverage; Resend test verification and password-reset emails were confirmed delivered | Partially accepted; native real-code entry remains pending |
| Password and Google login | API/mobile coverage; Google login was manually confirmed in the Android emulator before later emulator instability | Sandbox accepted for that flow |
| Apple login | Code and client configuration exist | Blocked: no Apple Developer Program membership or iOS build/device acceptance |
| KYC and trade eligibility | Fixture/UI coverage; Smile ID remains unavailable | Mock-only; provider gated |
| Home, themes, menu and calculator | Automated Home and calculator coverage; Figma source was previously locally inspected | Automated coverage only; native visual/accessibility review pending |
| Bank accounts | API/mobile fixture coverage | Mock-only; Greenstreet capability pending |
| Buy/Sell received-amount flows | Receipt/event/idempotency/lifecycle regression coverage | Mock-only; provider settlement pending |
| History, detail and PDF/image receipt | Fixture contracts and receipt checks | Mock-only; native download/share acceptance pending |
| Rewards and profile/security | Automated mobile/API coverage | Sandbox behavior covered; native accessibility pending |
| Customer service and notifications | Support request mock workflow and preference-aware notification outbox | Mock-only; no approved support queue or notification provider |

## Current verification commands

Run from the repository root:

```powershell
npm run typecheck -w @bridle/api
npm run typecheck -w @bridle/mobile
npm run test -w @bridle/api
npm run test -w @bridle/mobile
npm run build -w @bridle/api
npm run db:migrate -w @bridle/api
```

The local API suite currently passes its non-database cases. Database-gated tests intentionally skip until `BRIDLE_TEST_DATABASE_URL` points at a disposable migrated database. Never aim those tests at the normal sandbox database.

## Sandbox release candidate gate

### Present

- Repository: `Peterkingsley/Bridle`, `main`.
- Local sandbox migration path and rollback-by-forward-migration policy.
- Resend sandbox test delivery, Google Android test sign-in, mock financial fixtures, receipt artifacts and authenticated session controls.
- Provider modes fail closed when unconfigured; unapproved financial routes remain mock or unavailable.

### Required before a deployable sandbox milestone

- Approve sandbox hosting, PostgreSQL database, queue/worker runtime, backup/restore owner and secret manager.
- Supply a disposable test database to run the database-gated acceptance suite.
- Recover Android emulator/device acceptance and test keyboard, Back, clipboard, TalkBack and low connectivity; test iPhone/VoiceOver on a real iPhone.
- Assign release and escalation owners, plus support queue ownership.
- Decide whether mobile push is in scope; keep it disabled otherwise.

### Required before any production or real funds

- Greenstreet partner sandbox/production capability, signature, event, idempotency and reconciliation contracts; approved countries/pairs/networks/limits and settlement owners.
- Smile ID KYB/account and approved production KYC/privacy/compliance policy.
- Apple Developer Program enrollment, native iOS build/signing and Sign in with Apple acceptance.
- Provider-backed rate, custody, liquidity, collection, payout, reconciliation, monitoring, alerting, compensation and incident runbooks.
- Approved public support contact, ticket queue, notification templates/recipients, retention terms and operational permissions.

## Rollback and secret rotation

- Do not roll back schema files. Use a reviewed forward migration or restore a verified backup in an isolated environment.
- Disable affected provider capabilities first, then stop workers before investigating a financial exception.
- Rotate secrets only through the approved secret manager; never place keys in the app, committed `.env` files, logs or test evidence.
- A provider delivery failure must never change an order's financial state.
