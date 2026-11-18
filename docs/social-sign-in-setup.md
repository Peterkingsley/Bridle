# Google and Apple setup for Bridle

Google's web/server, iOS and local-debug Android clients are registered. A native Google SDK flow and server ID-token verification adapter are implemented; actual provider sign-in and native device acceptance remain unverified. Apple registration and its real adapter remain pending. The sandbox API explicitly enables Google for Peter's configured test email; default configuration keeps it disabled. Financial providers remain mock.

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
- Android registration is saved as `Bridle Sandbox Android`. This fingerprint is for local debug builds only. EAS and Google Play builds must use their actual signing certificate and an appropriate OAuth client. Native compilation and real Google sign-in remain acceptance checks.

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
- New provider users get the same KYC prompt; returning users restore their account. Enabled email two-step remains mandatory before session issuance. Browser Google sign-in and Apple still show availability messages instead of pretending to sign in.
- Configure `BRIDLE_GOOGLE_ENABLED=true`, `BRIDLE_GOOGLE_WEB_CLIENT_ID`, `BRIDLE_GOOGLE_NATIVE_CLIENT_IDS` and `BRIDLE_GOOGLE_TEST_EMAILS` only in the sandbox API's ignored environment file. This is done locally for the registered IDs and Peter's test email. Public native identifiers are in `apps/mobile/src/auth/google-config.ts`; the iOS URL scheme is in `apps/mobile/app.json`.
- Verification: `npm run check` passed, and all 33 tests passed in each mock and sandbox database environment. Signed local RSA fixtures exercise Google verification and HTTP/session boundaries; these are not evidence of a real Google login. All 20 browser regression checks passed with mock delivery. API build and Android/iOS/web JavaScript exports passed. Native APK compilation, Google account selection/cancellation on a device, and live provider acceptance remain pending.
- Peter chose an Android emulator for acceptance. A separate `Bridle_Sandbox` API 35 Google Play AVD was created from hardware configuration only, with fresh user data. The default GPU renderer failed its Vulkan driver check; software rendering booted successfully. Subsequent Google Play/Services startup ANRs and a System UI freeze occurred while the native build ran; Windows had about 0.6 GB free RAM. The AVD was restarted with 3072 MB RAM, two virtual cores, a 720×1280 display and ANGLE with Vulkan disabled. Pausing the native build increased free host RAM to about 1.4 GB; Google's sign-in activity then opened. Peter must enter his Google credentials manually. Do not record a successful login yet.
- Android NDK 27.1.12297006 is now installed. Its initial incomplete installation caused CXX1101 (missing source.properties). The official Windows archive was downloaded from Google's repository, checked against its published size and SHA-1, extracted and installed; the partial metadata was preserved separately. Native APK compilation is still pending. Resume by finishing manual Google Play setup with the build stopped, then build with the emulator stopped and reopen the same AVD for Bridle acceptance. Avoid running both heavy tasks together on this machine.
- Follow-up after repeated System UI freeze dialogs: the 3072 MB profile still rendered at physical 1080×2400 despite its config dimensions, and ANGLE fell back to SwiftShader. WHPX hardware acceleration was verified operational. The build remains stopped. Cold-started the same AVD with explicit `-memory 2048 -cores 4 -skin 720x1280 -gpu swiftshader_indirect -feature -Vulkan -accel on`. Runtime now reports physical 720×1280, Windows has about 3 GB free RAM after boot, and Activity Manager reports no ANR since that boot. Google Play was reopened for Peter's manual sign-in retry; this is not yet proof that provider sign-in succeeds.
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

1. Confirm access to the Apple Developer team that will own Bridle. Register the intended App ID and enable Sign in with Apple.
2. Record the Team ID and App ID/bundle identifier. If supporting Apple sign-in on Android or the web, configure a Services ID, the associated primary App ID and the actual approved domain/HTTPS return URL.
3. Provision the Sign in with Apple signing key privately. Record its Key ID, with the `.p8` private key held only by the backend secret owner. Do not paste the private key into chat or the mobile app.
4. Implement the native iOS flow and, where needed, the browser flow for other platforms. Expo's Apple module supports iOS, not Android/web. Bind the server challenge and nonce to the SDK response, validate identity tokens and exchange authorization codes server-side.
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
