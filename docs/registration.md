# Module 03 registration contract

Apply migration `0002_registration.sql` after the trade foundation. Registration uses PostgreSQL accounts, pending signup challenges, sessions and rate counters. Passwords use Argon2id with random salts. Code verifiers are purpose-bound HMACs using the server OTP pepper and the environment, challenge token hash and generation. The database stores challenge and session token hashes.

The approved provisional sandbox code policy is six digits, ten-minute expiry, sixty-second resend cooldown and five attempts per challenge generation. Each flow can send five codes. Additional request limits are thirty registration/resend requests per IP per hour and ten registrations per email per hour. These counters persist across process restarts. Module 04 supersedes the initial 24-hour session default with the approved 15-minute access and 7-day rotating refresh policy. See [authentication](authentication.md).

| Endpoint | Request | Result |
| --- | --- | --- |
| POST /v1/auth/signup | fullName, email, password | 202, opaque challengeToken, emailMasked, expiresAt, resendAt, attemptsRemaining |
| POST /v1/auth/signup/resume | challengeToken | Server challenge metadata |
| POST /v1/auth/signup/resend | challengeToken | Replaced verifier and refreshed metadata |
| POST /v1/auth/signup/cancel | challengeToken | 204, previous challenge revoked |
| POST /v1/auth/signup/verify | challengeToken, code | Verified account and session |
| GET /v1/session | Native bearer token or browser session cookie | Current verified account profile |

Signup responses have the same public shape for existing and new addresses. An existing verified account cannot be replaced or acquire a new session through registration. Public UI provides the same login guidance to everyone. Unknown, consumed or revoked handles return CHALLENGE_CLOSED. Invalid or expired codes and cooldown errors use the shared error envelope.

Verification locks the challenge and commits account creation, single-use consumption and session issuance in one transaction. Unique account email and active-challenge constraints handle concurrent requests. Resends replace the verifier under a row lock. Mail delivery happens outside the transaction, and its generation is checked before its result is recorded. Failed delivery keeps verification unavailable until a successful resend. A late send for a superseded generation cannot reactivate its code.

Native session tokens and resumable challenge handles use Expo SecureStore. An installation marker clears stale Keychain credentials after a reinstall. The browser stores pending handles in sessionStorage, while its session is an HttpOnly SameSite cookie. Codes and passwords stay in component memory. Back and Change email cancel the server challenge before leaving the code screen. Reopening the app checks the pending handle against the backend.

The new-account Home uses zero volume and XP and displays the existing identity verification prompt. Email verification leaves identity status unverified. Provider KYC is Module 05.

Mock mode can use the explicit local fixture code 123456 through `BRIDLE_MOCK_EMAIL_CODE`. A fixed code is rejected in sandbox and production. Default mock setup performs no email sends. The configured local sandbox now uses Resend, with provider delivery and inbox receipt confirmed for the test recipient. See [email setup](email-setup.md) for configuration and remaining acceptance checks.
