# Render sandbox API deployment

`render.yaml` defines a sandbox-only API service and a dedicated PostgreSQL database. It deliberately keeps all financial providers unavailable and does not enable production or real-money movement.

## Deploy

1. Create or sign in to a Render account.
2. In Render, choose **New → Blueprint**, connect the Bridle GitHub repository and select the branch to deploy.
3. Review the detected `render.yaml`. It creates `bridle-api-sandbox` and `bridle-sandbox-db`.
4. Enter the secret values marked **sync: false**. Generate `BRIDLE_OTP_PEPPER` with at least 32 random characters. Leave `BRIDLE_WEB_ORIGIN` empty unless you have a specific browser frontend origin.
5. Apply the Blueprint. Render runs `npm ci`, builds the API, runs the forward-only database migrations, and starts the service.
6. Open the service URL plus `/health`. It should return `status: "ok"`, `environment: "sandbox"`, and `providerMode: "mock"`.

## Connect Expo

After the service is healthy, set the mobile build environment's non-secret variable to the service origin:

```text
EXPO_PUBLIC_BRIDLE_API_URL=https://bridle-api-sandbox.onrender.com
```

Restart Expo or create a new EAS build after changing this variable. The API URL must not end with `/`.

## Important boundaries

- Never put `BRIDLE_OTP_PEPPER`, database URLs, Resend keys or provider credentials in Expo `EXPO_PUBLIC_*` variables.
- Render free services may sleep or have limited database availability; this is sandbox-only.
- The current API rejects `BRIDLE_ENV=production` and only supports mock/unavailable provider modes.
- Create a separate production blueprint, database, secrets, backup policy, alert owner and rollback plan before production.
