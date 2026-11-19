# Module 05 — Identity verification and trade eligibility

## Checkpoint — 19 November 2026

Smile ID is the selected KYC provider. Peter confirmed that no account is set up: the founder is still working through KYB requirements. Module 05A's entry/status UI and server trade gate, and 05B's adapter interface and deterministic lifecycle are implemented. No actual Smile ID connection, approved KYC policy or real identity check is claimed.

Latest policy checkpoint: Peter confirmed target coverage across all African countries and planned registrations in Nigeria, Ghana, New York (US) and the UK. These are business intentions, not verified registrations, country/product approvals or licenses. On 19 November 2026 he approved eligibility E1–E4, reviewer role structure R1 and the seven UI panels U1 with the pending wording change. Privacy P1–P2 is approved **for implementation planning only**. The [decision record](verification/module-05-approvals.json) preserves the exact scope; the [policy and prompts](kyc-policy-review.md) and [native Google Doc](https://docs.google.com/document/d/1tFvEaYJwvP4oNRL-V4T69qNcXuhCwoCrfQlCKrJWTk8) carry it forward. Named staff, controller details, statutory retention schedules, country/document permissions and provider terms remain open.

This follow-up applies the approved pending wording in the app, adds fourteen editable dark/light status screens and reusable variants in desktop Figma, and implements atomic persisted attempt limits in the fixture service. Apply migration `0005_kyc_attempt_limits.sql` before running the updated API. Submission counts survive restarts and ignore duplicate submissions/callbacks. Three completed submissions per rolling 24 hours, five new sessions per rolling hour and a 60-second issuance gap are enforced under the account lock. Resuming an active session does not issue another. Cancellations, unsubmitted expiry and issuance outages do not consume submission quota. The server returns the latest applicable retry time; the UI hides Start while restricted and explains when to refresh. Pending/rejected outcomes still cannot self-approve. Historical fixture rows have no reconstructed submission times; issuance timestamps are conservatively backfilled from their previous update time. Once recorded, issuance and submission timestamps cannot be rewritten.

The 18+ and country-by-country product rules are approved, but no real age/country evidence is collected or evaluated yet. Their country/provider policy entries, real evidence mapping, ongoing screening, consent/deletion services and staff review/RBAC remain unfinished. The test policy flag remains a fixture boundary, not production policy activation. Normal runtime is still unavailable. See [actual UI evidence](verification/module-05-ui/README.md).

The normal API uses `BRIDLE_KYC_MODE=unavailable`. It reports verification as temporarily unavailable, does not start a provider session or collect identity artifacts, and keeps trading blocked. Existing email/password and Android Google authentication remain available. Apple enrollment/testing is separately deferred as recorded in [its checkpoint](apple-sign-in.md).

## Screens and navigation

The current Figma desktop file was inspected on Peter's PC through the existing local development plugin, without Figma MCP or a remote Figma API. The saved `.fig` source and original construction script were also inspected. Existing entry frames are dark `47:58054` and light `47:58527`; the signup identity popup remains unchanged. The original ID-card path from `auth-onboarding.js` is reused in `assets/auth/id-dark.svg` and `id-light.svg`, alongside the existing shield/back artwork.

`VerificationFlow.tsx` replaces the introductory placeholder. It preserves the preparation title, copy, ID card and Back to Home action. The seven status panels are approved by Peter as of 19 November 2026 and now have editable Figma counterparts in “Module 05 · Approved KYC status screens · 19 Nov 2026.” Pending reads “Verification pending” with the approved message. They include loading, refresh, network retry, safe exit and session resume. No country/document picker or final consent form is enabled while provider/privacy details remain unresolved. No camera, upload or biometric permission is requested.

Home's Complete KYC action, Profile's existing verification action and the new-account popup reach this flow. Dismissing the popup or leaving the flow does not approve the account. Pending cases can safely wait and reload their server status. Rejected cases have no self-approval or automatic retry control. Mock start/submit/resume controls are explicitly labelled as test verification with no real IDs.

Both Buy and Sell render through `TradeGate.tsx`, including any direct internal route change. The gate asks the server for fresh eligibility; a denied response opens verification. Network failure keeps the route blocked and offers Retry and Back to Home. Other destinations remain usable.

## Server and schema

Apply forward-only migrations `0004_identity_verification.sql` and `0005_kyc_attempt_limits.sql` before running this API. It expands account verification states, adds owned verification sessions and immutable provider-event metadata, and binds the active session to its owner and environment. It does not revoke authentication sessions. No ID numbers, document images, selfies or raw provider payloads are stored. No retention period for real identity data is invented.

| Route | Contract |
| --- | --- |
| GET `/v1/kyc` | Authenticated owner's effective state, current session, availability and eligibility; no-store |
| POST `/v1/kyc/sessions` | Empty body; idempotently creates/reuses an active test session only in explicit mock mode |
| POST `/v1/kyc/sessions/:id/resume` | Empty body; owned active session only |
| POST `/v1/kyc/sessions/:id/submit` | Empty body; fixture-only transition to pending, never verified |
| POST `/v1/kyc/sessions/:id/cancel` | Empty body; closes a started test session and leaves the account unverified |
| POST `/v1/trade/eligibility` | Authenticated preflight for quote acceptance, funding, deposit or payout; returns a fresh decision |
| POST `/v1/kyc/provider/callback` | Raw-body verified adapter callback; currently only the private fixture protocol exists |

Client bodies cannot supply a user ID, verification result or identity artifact. Owner sessions and expected browser origins are enforced. Concurrent starts reuse one active session. Started fixture sessions expire after ten minutes and require another attempt. Pending sessions can wait beyond that capture-session expiry for their eventual result. These timings are fixture behavior, not an approved Smile ID/product policy.

Callbacks verify their adapter signature before applying data. Events update only the intended active session/account under row locks, are deduplicated by event ID, and require an increasing sequence and allowed transition. Closed, canceled, expired, superseded, old and terminal-conflicting callbacks cannot approve an account. Failed/review outcomes do not automatically become approved. Manual review has no public override endpoint; the role structure is approved, but named staff and the private reviewer service/RBAC remain pending.

`withTradeEligibility(userId, action, work)` reads and locks the current account and verification session in the same transaction as future protected writes. It covers quote acceptance, funding/deposit creation and payout-relevant work. A legacy `kyc_status=verified` flag alone is insufficient: a matching verification decision and explicitly enabled fixture policy are needed for test eligibility. All normal sandbox users remain ineligible while real policy/provider integration is unavailable.

Executable quote acceptance, funding, deposit and payout endpoints do not exist yet. This module supplies their required server guard and tests its four action boundaries; it does not claim those later financial modules are implemented. They must invoke the guard around the actual write, rather than relying on the client preflight or a cached session status. Reading existing transaction history remains independent of KYC.

## Explicit fixture mode

`BRIDLE_KYC_MODE=mock` is rejected outside `BRIDLE_ENV=mock`; it also needs a dedicated mock database, pepper and a private callback secret of at least 32 characters. `BRIDLE_KYC_TEST_TRADE_POLICY=true` is valid only with that mode. Neither is enabled in Peter's normal sandbox environment.

The fixture adapter uses `x-bridle-mock-timestamp` and `x-bridle-mock-signature`, signing `timestamp + '.' + rawBody` with HMAC-SHA256 and accepting a five-minute clock window. The bounded event has only eventId, sessionId, sequence and state. This is **not Smile ID's signature format, SDK, callback contract or result-code mapping**. A real adapter and its verified protocol require a separate implementation and migration; the current session table deliberately accepts only mock provenance.

## Verification evidence

The approval follow-up suite passed in separate migrated mock and sandbox test databases: 34 API tests and 16 mobile tests per environment, with no skips. The [approval check report](verification/module-05-approved-checks.json) records the updated checks. Sixteen browser lifecycle checks and three quota UI checks passed with no uncaught errors. Focused KYC coverage checks authentication, owner isolation, input rejection, duplicate concurrent starts, signed callbacks, replay/out-of-order delivery, expiration, cancellation, supersession, rejection, legacy-flag denial and the four guarded action types. These tests use injected deterministic adapters, including in isolated sandbox test databases; runtime sandbox configuration cannot enable the fixture adapter.

Lint, workspace TypeScript, API build and Android/iOS/web JavaScript exports passed. Sixteen browser fixture checks cover both themes, the existing Figma preparation content, unavailable/start/resume/cancel/pending/needs-action/rejected/verified states, Buy/Sell routing, unrelated navigation, loading, offline retry and a 320-pixel viewport. There were no uncaught page errors. The existing shared Icon `accessible` web warning and the deliberately aborted offline-test request are recorded separately. Original ID artwork was checked visually after export. Native Smile ID capture and a real iOS/Android verification were not tested. The [check report](verification/module-05-checks.json) and [entry measurements](design/kyc-entry-measurements.json) preserve the bounded evidence.

Local evidence is in `work/module-05` in the parent task workspace: reference renders, screenshots, `browser-results.json`, and `database-check.log`. The disposable test cluster was stopped. The normal sandbox database receives the additive migration with provider mode still unavailable; no real customer verification was submitted.

## Smile ID handoff when the founder is ready

| Dependency | Owner/readiness |
| --- | --- |
| Smile ID business account and KYB approval | Founder; pending |
| Enabled product and sandbox access/test identities | Founder and integration owner; pending |
| Approved countries, document types, eligibility and retry rules | Eligibility rules approved; country/product/document permissions and real evidence mapping pending |
| Consent wording/version, privacy notice, retention/deletion | Planning approach approved; controller details, statutory schedules and legal/provider validation pending |
| Manual-review roles, escalation and audit process | Structure approved; named owners/backups and staff service/RBAC pending |
| iOS/Android SDK version and Expo 56 / RN 0.85.3 compatibility | Integration owner; unverified |
| Documented callback verification, outcomes and approved HTTPS URL | Integration owner; pending |
| Partner ID/environment and backend secret-manager references | Secret owner; not supplied |

When available, confirm the exact product and supported scope from the account's official docs. Select an SDK after compatibility testing, implement short-lived server-issued handoffs with durable idempotency/recovery, verify real callbacks using that product's documented protocol, and map its outcomes conservatively. Provider success must not bypass Bridle's approved eligibility/manual-review policy. Register approved callbacks and configure keys through private backend channels. Validate both mobile platforms with provider test identities before labelling the integration sandbox verified.

No Smile ID SDK was installed during this module. The official [Expo SDK repository](https://github.com/smileidentity/react-native-expo-v11) documents native-build requirements; it does not establish tested compatibility with Bridle's pinned versions. Start from [Smile ID's official documentation](https://docs.usesmileid.com/) and the founder's enabled account capabilities. Do not install the legacy React Native package assuming it supports the current architecture.

Next development prompt: read Module 06, Home/Menu/Navigation, while Smile ID setup and Apple enrollment remain external dependencies.
