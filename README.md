# Bridle

iOS and Android app foundation for the Bridle crypto–fiat exchange. The first milestone is sandbox. This repository implements Module 01 of the [Build Guide](https://docs.google.com/document/d/1A9lSWHkzrb-2It5S3h_u9lKCVhRriqIKMM5LuGdAXD4).

## Start locally

Use Node.js 22.13 or newer and npm. The app and API run with deterministic sample data.

```sh
npm ci
npm run mobile
npm run api
```

Run the last two commands in separate terminals. Expo prints its preview options. Use the development client matching the pinned Expo SDK, a compatible Android emulator, or `npm run web -w @bridle/mobile` for the browser review. The iOS simulator requires a Mac with Xcode. Android native builds use the Android SDK and a supported JDK. The identifiers in `apps/mobile/app.json` are provisional sandbox identifiers and need to be registered before Google or Apple sign-in.

The API binds to `127.0.0.1:3000`. Check `GET /health` and `GET /v1/preview/home`. The mobile fixture preview is available independently of the API. The session boundary intentionally denies access until Module 04 implements sign-in.

The default app now starts with the Module 02 launch player and three welcome slides. Next moves between slides. Skip and Create account open the sign-up route, and Log in opens the login route. The installation-local completion key is `bridle.onboarding.completed`. A completed welcome flow starts at login on subsequent launches. Completion is independent of authentication. Android backup is disabled so a reinstall begins with fresh local state.

Set `EXPO_PUBLIC_BRIDLE_API_URL` to the sandbox API origin to enable the session bootstrap request. A successful session response with a user ID restores Home. An offline response routes to account entry with a session retry, and a startup timeout or storage read failure shows Retry. Module 04 will install the authenticated native session transport. The sign-up, login and recovery routes have entry forms, while their submission and external sign-in services are implemented in Modules 03 and 04. Buttons currently report that account access is unavailable.

## Components and design

Copy `apps/mobile/.env.example` to `apps/mobile/.env` and uncomment the preview setting. Restart Metro with `npm run start -w @bridle/mobile -- --clear` so it picks up the change. The component gallery has light and dark themes, active, loading, empty, error and disabled examples, a picker, and the swipe control with a button alternative. Use `EXPO_PUBLIC_BRIDLE_PREVIEW=home` for the fixture Home preview.

See the [component map](docs/design.md) for the approved Figma references and coin artwork sources. The Home menu and shortcuts navigate to bounded route placeholders for the next modules.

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

Mock and sandbox select the same local adapters at this stage. Production configuration fails closed. The first external integrations will require the owner’s approved test setup for Greenstreet, Smile ID, Google, Apple and Resend. See the [Module 18A trade and ledger contracts](docs/trade-contracts.md) for the schema and order status API.
