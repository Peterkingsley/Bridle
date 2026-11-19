# Google and Apple setup for Bridle

Google's web/server, iOS and local-debug Android clients are registered. Native Google signup succeeded on the Android emulator: Peter selected his test account, Bridle opened Home with the identity prompt, and the session restored Home after an app restart. Peter also confirmed that canceling Google's chooser returned to login and signing in again opened Home without the signup identity popup. Android sandbox success, cancellation and restoration checks have passed for this test account. Apple's native iOS flow and server adapter are now prepared with local signed-fixture tests but remain disabled. Apple registration and real native iOS testing are pending; Peter deferred paid enrollment on 19 November 2026. The [Apple checkpoint](apple-sign-in.md) records where to resume. The sandbox API explicitly enables Google for Peter's configured test email; default configuration keeps both disabled. Financial providers remain mock.

## Registration checkpoint — 18 November 2026

- Google Cloud project: `Bridle`, project ID `bridle-515121`, project number `710288897217`.
- Google Auth Platform initial setup is saved with External audience. Peter added `peterkingslayer098@gmail.com` as a test user.
- Web/server OAuth client: `Bridle Sandbox Server`.
- Client ID, copied and supplied by Peter: `710288897217-a30ror32fsd7k3quose4cfthe58egdu9.apps.googleusercontent.com`.
- iOS OAuth client: `Bridle Sandbox iOS`, registered with bundle ID `com.bridle.app.sandbox`.
- iOS client ID, copied and supplied by Peter: `710288897217-f3jl83m8b50bnrkk9aits8q19lfjgfjl.apps.googleusercontent.com`.
- Corresponding iOS reversed-client URL scheme configured in the native SDK plugin: `com.googleusercontent.apps.710288897217-f3jl83m8b50bnrkk9aits8q19lfjgfjl`. Native iOS compilation and device testing remain pending.
- JavaScript origins and redirect URIs were left empty for the initial native/backend audience registration. Browser sign-in still needs its actual approved configuration.
- These are public configuration references. Native Google sign-in uses ID tokens; no client secret or offline Google API access is required, and no client secret is recorded here.
- Android native project generated locally from `expo-template-bare-minimum@56.0.38`, matching the pinned Expo SDK 56. The first default prebuild selected a newer template; it was regenerated with the explicit SDK 56 template before recording any certificate. No dependencies were upgraded.
- Verified generated `android/app/build.gradle`: application ID `com.bridle.app.sandbox`; debug build uses `signingConfigs.debug`, `storeFile file('debug.keystore')`, alias `androiddebugkey`. Read the referenced `apps/mobile/android/app/debug.keystore` with Android Studio's `keytool`, rather than the unrelated user-level debug keystore.
- Local debug certificate SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`.
- Local debug certificate SHA-256: `FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C`.
- Android client ID, copied and supplied by Peter after registering the local debug package/certificate: `710288897217-keco2r6hm1b4rneanh6s3ujk3r9ithtm.apps.googleusercontent.com`.
- Android registration is saved as `Bridle Sandbox Android`. This fingerprint is for local debug builds only. EAS and Google Play builds must use their actual signing certificate and an appropriate OAuth client. Native debug compilation, APK signature verification and real Google sandbox sign-in passed on 19 November.

### Reproduce the Android registration fingerprint

From the repository root, run `npm run prebuild:android -w @bridle/mobile` to generate the ignored Android directory using the explicit SDK 56 template. Avoid an unversioned template while the app remains on SDK 56. If regenerating from scratch, pass `-- --clean` only after preserving any intentional native changes. The generated project and keystore remain ignored by Git.

In PowerShell from `apps/mobile`, inspect the generated signing configuration and certificate:

```powershell
Select-String -LiteralPath 'android/app/build.gradle' -Pattern 'applicationId|storeFile|keyAlias|signingConfig'
& 'C:/Program Files/Android/Android Studio/jbr/bin/keytool.exe' -list -v -keystore './android/app/debug.keystore' -alias androiddebugkey -storepass android
```

The template debug key is a development fixture, not a production signing identity. Recheck the certificate after any signing/template change before reusing an OAuth client. Installed the SDK-compatible `expo-system-ui` so prebuild can configure native `userInterfaceStyle`; actual native appearance is still subject to device acceptance.

## Implemented Google integration

- Native library: `react-native-nitro-google-signin` 2.3.1 with `react-native-nitro-modules` 0.37.2. It uses Android Credential Manager and the native Google iOS SDK, including a nonce on the interactive flow. This is the free native path described by [Expo's current Google guide](https://docs.expo.dev/guides/google-authentication/). A custom native build is required; Expo Go cannot load this module.
- Both signup and login buttons start a one-time server request. A fresh random client verifier binds completion to that request; the server nonce is passed to the native SDK and must appear in the signed Google token. Google credentials and request proofs stay in component-call memory rather than app storage or logs. Cancellation closes the request without creating an account/session. No user profile or email from the native SDK is trusted for authentication.
- The API verifies RS256 signatures with Google's fixed, cached HTTPS JWKS endpoint; issuer, the web/server audience, required claims, expiry, issue time/freshness, nonce, verified email and any authorized-party claim are checked. Only the configured sandbox test-email allowlist can use this adapter. Account linking remains explicit; existing-email conflicts cannot silently attach an identity.
- New provider users get the same KYC prompt; returning users restore their account. Enabled email two-step remains mandatory before session issuance. Browser Google and non-iOS Apple sign-in remain unavailable. Native Apple also reports unavailable until its backend registration is enabled.
- Configure `BRIDLE_GOOGLE_ENABLED=true`, `BRIDLE_GOOGLE_WEB_CLIENT_ID`, `BRIDLE_GOOGLE_NATIVE_CLIENT_IDS` and `BRIDLE_GOOGLE_TEST_EMAILS` only in the sandbox API's ignored environment file. This is done locally for the registered IDs and Peter's test email. Public native identifiers are in `apps/mobile/src/auth/google-config.ts`; the iOS URL scheme is in `apps/mobile/app.json`.
- Verification: `npm run check` passed, and all 33 tests passed in each mock and sandbox database environment. Signed local RSA fixtures exercise Google verification and HTTP/session boundaries. All 20 browser regression checks passed with mock delivery. API build and Android/iOS/web JavaScript exports passed. The x86_64 debug APK built successfully and installed on Bridle_Sandbox. Real Google signup and restoration after an app restart passed with Peter's test account. Peter confirmed native cancellation returned to login and subsequent returning-user sign-in opened Home without repeating the signup identity popup. These Android sandbox checks do not certify iOS or production readiness.
- Native acceptance checkpoint, 19 November 2026: the x86_64 debug APK built successfully in 18 minutes, installed, and opened Bridle's launch player, welcome slide and signup form. Sign up with Google opened Google's account chooser. Peter manually selected his test account and confirmed Home / Verify your identity; screenshot inspection verified that result. After dismissing the prompt, force-stopping and reopening the app restored Home without repeating the new-account prompt. Evidence: `work/module-04/native-google-signup-success.png` and `native-google-restored.png`. The APK is 57,659,561 bytes, SHA-256 `6dee31c5e95d326b14766e45a4a0326b3c120cb2119ac9bc4ac00f6cc14b245a`; `apksigner verify` passed and its signer SHA-1 matches the registered local debug certificate.
- Emulator setup: the separate `Bridle_Sandbox` API 35 Google Play AVD preserves Peter's manually signed-in account. WHPX is operational. The lighter launch uses `-no-snapshot -no-boot-anim -memory 2048 -cores 4 -skin 720x1280 -gpu swiftshader_indirect -feature -Vulkan -no-audio -accel on`. Default Vulkan failed on Intel UHD 620; the earlier 3072 MB profile plus concurrent compilation caused repeated startup freezes. Keep the emulator closed during heavy builds. A System UI dialog appeared during this latest boot, then cleared; Bridle subsequently opened and Google's chooser rendered. Never wipe the AVD to retry authentication.
- Follow-up acceptance, 19 November: after logout, Peter tested the Log in entry screen. His confirmation was: "Cancel returned to login; signing in opened Home without the popup." This completes the requested Android sandbox returning-user/cancellation checks. Signup and restart restoration have screenshot evidence above; this follow-up result is user-confirmed. Apple, native iOS and production approval remain separate work.
- Build recovery: Android NDK 27.1.12297006 was repaired from Google's official archive after a partial install caused CXX1101. Android Build Tools 36.0.0 is installed. Java DNS repeatedly failed fetching React Native 0.85.3 through Maven Central's official redirect, so this build used a scoped temporary local Maven repository/init script in `work/module-04`. The exact 267,296,510-byte debug AAR was verified against its published Gradle module SHA-256 `5a6aca319339127b70c97bcfae61a9cfe59bcfd217420267f884e8410074f556`; framework versions and normal repository declarations are unchanged.
- Windows native paths: `withWindowsCmakePaths.cjs` configures the app DSL directly and native library DSLs through the root project's lifecycle hook. Checkout/module-specific short caches under the user's `.bridle/cxx` directory, `CMAKE_OBJECT_PATH_MAX=240`, and Ninja compile/link job pools of two/one avoid the 260-character Ninja limit. These Windows-only settings survive pinned prebuild; syntax checking, prebuild and full APK compilation passed. Stale generated CMake models were preserved under `.bridle/backup/apppathfix1` and `apppathfix2`; source, Java/Kotlin outputs and emulator account data were preserved.
- Local runtime: Windows resolved localhost to IPv6, leaving Metro unreachable from the emulator's IPv4 host alias. Start Metro with `NODE_OPTIONS=--dns-result-order=ipv4first` and `npx expo start --localhost --port 8081 --max-workers 1`. Verify `http://127.0.0.1:8081/status`, reverse ports 8081 and 3000 through adb, and launch `com.bridle.app.sandbox/.MainActivity` after boot completion. Restarting the app after changing the host binding resolved the first-launch script error. The sandbox API remains on 127.0.0.1:3000; tokens and codes must not enter logs.
- Dependency audit still reports advisories in the existing Expo/CLI and lint toolchain. No broad SDK downgrade or forced audit fix was applied as part of authentication; review compatible upstream fixes before release.

The current sandbox iOS bundle identifier and Android package are both `com.bridle.app.sandbox`. These are provisional identifiers in `apps/mobile/app.json`; confirm ownership and registration before changing them. Do not create production registrations with a guessed identifier.

## First step: Google

1. Open [Google Cloud Console](https://console.cloud.google.com/) with the account that will own Bridle's authentication setup. Create or select a Bridle project.
2. Configure the Google Auth Platform app branding and testing audience. Bridle needs basic sign-in scopes: `openid`, `email` and `profile`. Add the intended test account to the testing audience.
3. Create the appropriate Android, iOS and web/server OAuth clients. Android registration needs the package and actual signing certificate fingerprint; iOS needs the bundle identifier. The server client identifies the backend audience. Record the project ID and client IDs as non-secret configuration references.
4. Confirm the app's development-build signing setup and the approved SDK/redirect path before registering callback URLs. A public HTTPS authentication callback origin has not been supplied. Do not enter a guessed callback URL from this document.
5. Once these details are ready, implement the native SDK and server verification adapter behind `IdentityAdapter`, then test cancellation, provider errors, callback binding, validated token claims and both entry screens.

Expo's guide recommends native Google sign-in libraries and a development build. Google's Android guidance now uses Credential Manager. Select a library compatible with Bridle's pinned Expo SDK rather than following an old Expo Go tutorial. Official references: [Expo Google authentication](https://docs.expo.dev/guides/google-authentication/), [Google Android Credential Manager](https://developers.google.com/identity/android-credential-manager), [Google iOS configuration](https://developers.google.com/identity/sign-in/ios/start-integrating), [Google OIDC verification](https://developers.google.com/identity/openid-connect/openid-connect).

## Next: Apple

Peter confirmed on 19 November 2026 that he has an Apple Account and access to an iPhone, but no Mac. His Developer account screen shows **Join the Apple Developer Program / Enroll today**, so no active membership was established. He deferred enrollment because he cannot pay the membership fee now. No purchase or enrollment was completed. Apple's native iOS code and server adapter are prepared, and Apple sign-in remains disabled pending the owner-managed setup below. Passwords and verification codes stay private. A future Expo cloud build can support the Windows/iPhone route; local iOS native project generation was refused by Expo on Windows, so native compilation is not claimed.

1. Confirm access to the Apple Developer team that will own Bridle. Register the intended App ID and enable Sign in with Apple.
2. Record the Team ID and App ID/bundle identifier. If supporting Apple sign-in on Android or the web, configure a Services ID, the associated primary App ID and the actual approved domain/HTTPS return URL.
3. Provision the Sign in with Apple signing key privately. Record its Key ID, with the `.p8` private key held only by the backend secret owner. Do not paste the private key into chat or the mobile app.
4. The native iOS flow is implemented using SDK-compatible `expo-apple-authentication` 56.0.4. It binds the server challenge, state and nonce to the SDK response, validates identity tokens and exchanges authorization codes server-side. Apple browser flows for other platforms remain separate pending work; Expo's module supports iOS, not Android/web.
5. Preserve the first-login name before Apple stops returning it, retain private-relay addresses, and use the stable provider subject. Test cancellation, subsequent sign-in and a provider email that matches an existing Bridle account. Linking requires proof of the existing account; it must not happen by email alone.

Official references: [Expo Apple authentication](https://docs.expo.dev/versions/v56.0.0/sdk/apple-authentication/), [Apple token verification](https://developer.apple.com/documentation/signinwithapple/verifying-a-user), [Apple user identity](https://developer.apple.com/documentation/signinwithapple/receiving-a-users-identity-token), [Apple web configuration](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web/).

## Non-secret handoff to provide

| Google | Apple |
| --- | --- |
| Project ID and access owner | Team ID and access owner |
| iOS, Android and web/server client IDs | App ID/bundle identifier, Services ID if required |
| Android signing fingerprints and iOS URL scheme | Key ID and private-key secret reference |
| Approved redirect URLs and test audience | Approved domain and HTTPS return URL |
| SDK/platform choices and scopes | Enabled capability and test account readiness |

Secrets belong in the owner's private environment or secret manager. Provider setup must be marked sandbox verified only after actual provider sign-in succeeds; mocked identity tests are not that evidence.
