# Google and Apple setup for Bridle

Google registration is in progress; Apple registration remains pending. The app currently displays a clear availability message for Google/Apple buttons on Sign up and Log in. The backend workflow and deterministic mocks are tested, but real SDKs, token verification and provider callback integration still need implementation and device testing after the registration details are available. Supplying an ID alone does not enable the unfinished integration.

## Registration checkpoint — 18 November 2026

- Google Cloud project: `Bridle`, project ID `bridle-515121`, project number `710288897217`.
- Google Auth Platform initial setup is saved with External audience. Peter added `peterkingslayer098@gmail.com` as a test user.
- Web/server OAuth client: `Bridle Sandbox Server`.
- Client ID, copied and supplied by Peter: `710288897217-a30ror32fsd7k3quose4cfthe58egdu9.apps.googleusercontent.com`.
- iOS OAuth client: `Bridle Sandbox iOS`, registered with bundle ID `com.bridle.app.sandbox`.
- iOS client ID, copied and supplied by Peter: `710288897217-f3jl83m8b50bnrkk9aits8q19lfjgfjl.apps.googleusercontent.com`.
- Corresponding iOS reversed-client URL scheme for the later native SDK configuration: `com.googleusercontent.apps.710288897217-f3jl83m8b50bnrkk9aits8q19lfjgfjl`. Native SDK configuration and device testing remain pending.
- JavaScript origins and redirect URIs were left empty for the initial native/backend audience registration. Browser sign-in still needs its actual approved configuration.
- This ID is a configuration reference only; the runtime adapter is still disabled. No client secret is recorded here.
- Next: register the Android client. Android Studio, its Java tools and the local Android SDK are installed. A user-level debug keystore exists, but Bridle has no generated Android project or EAS signing configuration yet; its use for Bridle has not been established. Bind the actual development-build signing certificate before supplying its SHA-1; do not invent a fingerprint or use an unrelated keystore.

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
