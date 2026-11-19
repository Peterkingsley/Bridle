# Apple sign-in checkpoint — 19 November 2026

## Current stopping point

Peter has an Apple Account and an iPhone, with no Mac. His Developer account displays **Join the Apple Developer Program / Enroll today**. He cannot pay the enrollment fee now and asked to defer it. No enrollment, purchase, cloud build or paid service was started. Apple sign-in stays disabled in the running app/API; email/password and the verified Android Google integration remain available. This work does not block Module 05.

## Prepared in code

- `expo-apple-authentication` 56.0.4 matches the pinned Expo SDK 56. The iOS config enables Sign in with Apple and its plugin while retaining the Google URL scheme. The new SDK flow is iOS-only; Android/web receive an availability message.
- Both entry screens use the same bound native flow. A one-time server request supplies state and nonce; a random per-request verifier binds completion to that client. Cancel/failure closes the request without a session. Apple's credentials remain in call memory, and are not logged or stored. Only the first-login display name can be cached in SecureStore for a network retry, then cleared after successful server completion.
- The server verifies the signed device identity token before exchanging the authorization code at `https://appleid.apple.com/auth/token`. Both tokens must pass issuer, RS256 signature, native bundle audience, nonce, expiry/freshness and verified sandbox-email checks; their subjects and emails must match. A five-minute ES256 client secret uses the backend-only private key. Client input cannot select a token/key endpoint or algorithm.
- Accounts use Apple's stable subject, preserve private-relay email and save the first-login display name without treating that name as identity proof. Returning users retain their existing profile. Email collisions require account-link proof. Existing session rotation, replaced-session revocation, KYC prompts and email two-step gates apply.
- Apple is off by default. Enabling it requires sandbox mode, database, pepper, client/team/key IDs, private-key path and an explicit tester-email allowlist. No real Apple configuration or private key was supplied. The `.p8` file must stay outside the repository and mobile build.

## Validation

Lint, all workspace TypeScript checks, API build and iOS JavaScript export passed. The full test suite passed in separate migrated mock and sandbox test databases: 25 API tests and 16 mobile tests in each environment, with no skips. Apple coverage includes signed-token validation, rejected claims/signatures, token exchange, wrong state/verifier/nonce, replay, cancellation, account-link conflicts, relay/name retention, returning sign-in and mandatory email two-step. A later mobile rerun also passed after adding the name retry cache.

Expo config introspection confirms `com.apple.developer.applesignin: ["Default"]`, native bundle ID `com.bridle.app.sandbox`, mixed-localization support and the existing Google callback scheme. An iOS JavaScript export is not an IPA or native acceptance test. Expo refused local iOS prebuild on Windows. Native compilation, signing, installation and actual Apple account acceptance remain unverified.

Local evidence is under `work/module-04-apple` in the parent task workspace: `database-check-v2.log`, `ios-config.json`, and the `ios-export` folder. The temporary isolated test database was stopped; the existing development database and private environment files were not changed. No provider refresh token is persisted in this module; encrypted provider-token lifecycle, account-deletion revocation and Apple account-change notifications remain work before production.

## Resume when enrollment is affordable

1. Finish owner-managed Apple Developer Program enrollment. Choose Individual or Organization based on Bridle's actual legal ownership. Do not guess an organization, accept legal agreements or purchase a membership on the owner's behalf.
2. Confirm the Developer Team ID and that the team owns the sandbox bundle identifier. Register `com.bridle.app.sandbox` as an explicit App ID and enable Sign in with Apple. If it is unavailable, agree on and register a replacement before changing the app and existing Google iOS registration together.
3. Create a Sign in with Apple key associated with that App ID. Record its Key ID and keep the downloaded `.p8` in a private backend location. Configure the commented `BRIDLE_APPLE_*` settings in the API's ignored `.env`; the native client ID is the bundle ID. Initially allowlist the exact approved tester email. If using Hide My Email, include the actual Apple relay address and register the sending domain with Apple's relay service before relying on recovery/two-step emails.
4. Establish the owner's Expo account/project for a cloud iPhone build. Pin native prebuild to `expo-template-bare-minimum@56.0.38`. Use an approved HTTPS sandbox API URL reachable from the iPhone; `localhost:3000` on the iPhone is not the Windows API. Inspect build-upload exclusions so backend secrets and private keys remain excluded. No EAS project, credentials or cloud build has been created yet.
5. Register the iPhone for internal distribution, produce and install the signed build, then test first signup, cancellation, returning login, session restoration, Hide My Email and mandatory two-step. Confirm the signup KYC prompt appears once and returning login does not repeat it. Mark Apple sandbox verified only after actual device success.

References: [Apple enrollment](https://developer.apple.com/help/account/membership/program-enrollment), [enable capabilities](https://developer.apple.com/help/account/identifiers/enable-app-capabilities), [Expo SDK 56 Apple authentication](https://docs.expo.dev/versions/v56.0.0/sdk/apple-authentication/), [Apple code exchange](https://developer.apple.com/documentation/signinwithapplerestapi/generate-and-validate-tokens), [Expo iPhone cloud build](https://docs.expo.dev/tutorial/eas/ios-development-build-for-devices/).
