# Module 04 authentication contract

Password login, rotating sessions, email two-step verification and password recovery are implemented. Google has a registered native SDK flow and server ID-token verification adapter. Real Google signup and session restoration passed on Android; Peter also confirmed native cancellation and returning-user login without a repeated signup identity popup. Apple's native iOS SDK flow, signed-token verification and authorization-code exchange adapter are implemented and locally tested, but remain disabled pending registration and a signed iPhone build. Peter deferred paid Apple enrollment on 19 November 2026. Native iOS and production acceptance remain pending. Default runtime configuration disables both providers; the local sandbox enables Google only for Peter's configured test email. No runtime grants a simulated identity session.

## Approved sandbox policies

Peter approved these rules on 18 November 2026:

- Access credentials expire after 15 minutes. A session's refresh credentials expire 7 days after login, without extending that absolute deadline.
- Every renewal consumes its refresh credential and issues a replacement. Reusing a consumed credential revokes that session, including its latest replacement.
- Logout and device revocation invalidate the session server-side. Password reset revokes all the account's sessions and outstanding reset/two-step challenges.
- Email two-step is off by default. If enabled, correct credentials alone cannot issue a session. Enabling/disabling the setting with purpose-bound proof belongs to Module 16.
- Reset and two-step codes use the same approved 6-digit, 10-minute, 60-second resend cooldown and 5-attempt policy as registration. Each challenge can deliver at most 5 codes.

Login and challenge requests additionally use persistent hourly IP/email limits. These are sandbox defaults: 30 login requests per IP, 10 per email, 30 challenge requests per IP, 10 per email and 30 resends per IP. Review production limits separately.

## Routes

| Route | Input | Result |
| --- | --- | --- |
| POST /v1/auth/login | email, password, optional deviceLabel | Authenticated account or a pending email second step |
| POST /v1/auth/refresh | Native refreshToken; browser uses its cookie | Rotated access/refresh pair; browser receives HttpOnly cookies |
| POST /v1/auth/logout | Native optional refreshToken; current access/cookies | Revoked session and cleared browser cookies |
| GET /v1/auth/sessions | Authenticated session | Owned device labels, timestamps and current-session flag |
| POST /v1/auth/sessions/revoke | sessionId | Revokes only an owned session |
| POST /v1/auth/recovery | email | Generic pending reset challenge |
| POST /v1/auth/recovery/resume, /resend, /cancel | challengeToken | Resumes, replaces or closes a reset challenge |
| POST /v1/auth/recovery/verify | challengeToken, code | Short-lived, single-use resetToken; no login session |
| POST /v1/auth/recovery/reset | resetToken, password | New adaptive password hash; normal login is still required |
| POST /v1/auth/login/code/resume, /resend, /cancel | challengeToken | Email second-step challenge lifecycle |
| POST /v1/auth/login/code/verify | challengeToken, code | Fully authenticated account after server verification |
| GET /v1/auth/providers | — | Readiness of Google and Apple |
| POST /v1/auth/social/start | provider, intent, codeChallenge | One-time request, state, nonce and adapter authorization metadata |
| POST /v1/auth/social/complete | provider, challengeToken, state, codeVerifier; Google uses idToken alone, native Apple requires both code and idToken, with optional display-only fullName | Adapter-verified identity account or required email step |
| POST /v1/auth/social/cancel | challengeToken | Consumes the request without creating a session |

Native access/refresh credentials are saved together in one SecureStore value. Browser credentials are HttpOnly, SameSite Strict cookies and become Secure on HTTPS. Public authentication mutations reject unexpected origins and extra body fields. The client retries a protected request only once after renewal, with one shared renewal for concurrent requests. Offline renewal retains credentials for a later retry. A revoked or expired refresh returns to login.

Online logout clears both cookies or native credentials after server revocation. If browser logout cannot reach the server, the UI reports failure and keeps a retry available; it does not claim the HttpOnly cookies were cleared. Native offline logout clears local credentials, while remote revocation remains unconfirmed.

## Recovery and identity rules

Unknown addresses and accounts that only use an external provider receive the same public reset response shape. Their challenges cannot change a password. Recovery UI provides the same Google/Apple guidance to everyone. Correct reset codes produce a separate purpose-bound grant; that grant stays in component memory and cannot sign in or be replayed. Reloading after code verification restarts recovery rather than persisting the password-change grant. Pending code handles can resume after reload and are canceled on Back or Change email.

Google/Apple identities are keyed by provider and stable subject. A verified email matching a different account never silently merges accounts. Linking must require explicit proof of the existing account in Module 16. Google uses an interactive native SDK request with a server nonce, followed by server verification of RS256 signature, issuer, web-client audience, authorized party when supplied, required claims, expiry, issue time/freshness, nonce and verified email. Sandbox email allowlisting is enforced after cryptographic verification. A Google token is not an authorization code: Google completion accepts exactly one credential type. State, the per-request verifier, expiry and one-time consumption are enforced before identity verification. Social completion also revokes the replaced session and keeps email two-step gating. Real Android Google signup, returning login, cancellation and restart restoration passed with the configured test account.

Native Apple completion requires its signed identity token and single-use authorization code together. The server verifies Apple's fixed RS256 key source, issuer, exact native app audience, required claims, freshness, nonce and verified allowlisted email, then exchanges the code at Apple's fixed HTTPS endpoint using a short-lived ES256 client secret. The exchanged token must validate independently and match the device token's subject and email. Both real and private-relay email addresses remain intact. Apple's name is separately supplied display data, never authentication proof; it is saved on account creation and preserved on later logins. The native client temporarily caches only that name in SecureStore for network retries, clearing it after successful completion. Credentials remain in memory until completion; provider tokens are not logged or persisted. Apple provider refresh-token retention/revocation and account-change notifications remain future lifecycle work before production. Native iOS compilation and real provider testing remain pending. See the [Apple checkpoint](apple-sign-in.md) and [provider setup](social-sign-in-setup.md).

## Database and rollout

Stop the old API before applying `0003_login_recovery.sql`, then start the updated API. It revokes legacy access-only sessions, adds refresh history, separate authentication challenges, identity requests and identities, and permits nullable password hashes for external-login-only accounts. Migration replay is safe; committed migration files must remain immutable. New signup sessions use the same Module 04 session policy.

Reset and login emails use their separate checked-in HTML templates and the existing Resend sending key, sender and test-recipient allowlist. Optional published template IDs are supported. The signup template remains separate. No password, token, code, private key or email body belongs in logs or source control.

## Verification checkpoint

Local lint/type checks, database integration tests and browser checks cover valid/invalid credentials, two-step gating, expiry, renewal and replay, logout, owned device revocation, generic recovery, reset replay and purpose separation, code limits, provider failure fixtures, untrusted identity email, callback state/PKCE, relay profile preservation and account-link conflicts. Browser acceptance exercises both themes, pasted codes, restart restoration and normal login after reset. Android emulator acceptance also covers real Google signup, returning login, cancellation and session restoration. Signup and restoration have screenshot evidence; Peter confirmed the returning-login and cancellation result. Real Apple sign-in and native iOS remain unverified.

The actual sandbox recovery endpoint submitted the purpose-specific reset email through Resend, and Peter confirmed inbox receipt. Its temporary challenge was closed without changing a password. Verification using a real delivered code remains an acceptance check.

Reference guidance: [OWASP password recovery](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
