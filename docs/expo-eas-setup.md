# Expo Go and Expo Build setup

Bridle uses Expo SDK 56. The app includes native Google Sign-In, so there are two intentionally different test paths:

- **Expo Go:** UI, navigation, email/password flows and mock screens. Google Sign-In is unavailable and fails safely with the existing fallback message.
- **Development build:** required for the complete app, including native Google Sign-In, SecureStore, sharing, custom URL scheme and future push-notification testing.

## First-time owner setup

From `apps/mobile`, sign in to the Expo account that will own Bridle, then initialize the remote project:

```powershell
npx eas-cli@latest login
npx eas-cli@latest build:configure
```

Choose Android first if testing only on Android. The second command creates an Expo project and writes its non-secret project ID to `app.json`; commit that change. Do not choose production credentials or run a production build as part of this setup.

## Expo Go

Install an Expo Go build that supports SDK 56 on Android from [Expo Go](https://expo.dev/go). Start the API separately and set `EXPO_PUBLIC_BRIDLE_API_URL` to a sandbox HTTPS endpoint reachable from the phone. Then:

```powershell
npm run start:go -w @bridle/mobile
```

Scan the QR code in Expo Go. If the phone cannot reach Metro on the local network, use `npx expo start --go --tunnel`. The tunnel only serves the app bundle; the API URL still must be reachable from the device.

Never put API keys, Resend keys, provider secrets or database URLs in `EXPO_PUBLIC_*` variables. Those values are embedded in the client bundle.

## Full Android development build

```powershell
npm run eas:android:development -w @bridle/mobile
# Install the build from the Expo link, then:
npm run start:dev-client -w @bridle/mobile
```

Use the internal `preview` APK only for stakeholder testing after the sandbox endpoint is stable:

```powershell
npm run eas:android:preview -w @bridle/mobile
```

## iOS

The iOS development-build profile is prepared, but an installable physical-iPhone build needs an Apple Developer Program membership and registered devices. It does not make Sign in with Apple live by itself.

## Before a cloud build

1. Run `npm run doctor -w @bridle/mobile` and fix reported dependency/config issues.
2. Confirm a clean, committed working tree; EAS is configured to require a commit.
3. Configure only non-secret build values in Expo's `development` environment, such as the reachable `EXPO_PUBLIC_BRIDLE_API_URL`.
4. Keep backend secrets in the server's secret manager/environment—not in Expo or the mobile app.

See [Expo Go's SDK compatibility guidance](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/), [Expo Build profiles](https://docs.expo.dev/build/eas-json/), and [monorepo setup](https://docs.expo.dev/build-reference/build-with-monorepos/).
