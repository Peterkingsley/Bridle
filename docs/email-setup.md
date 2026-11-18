# Bridle test email setup

Sandbox email delivery was verified on 18 November 2026. The actual signup endpoint sent a verification email through Resend, Resend marked it Delivered, and Peter confirmed inbox receipt. The temporary test challenge was then closed; this test did not create an account. Native device UI and verification using a real delivered code remain to test.

The published template ID is `532eb308-f6e6-47a4-9184-6ee9c9242765`. `CODE` is a string with no fallback; `EXPIRES_MINUTES` is a number with fallback 10. The sender is `Bridle <onboarding@akademi.study>`. Its DKIM and sending SPF/MX records are verified in Resend. The domain's Partially Failed status comes from conflicting receiving MX records; those records were left unchanged.

The local backend uses the dedicated sandbox database and real Resend email delivery, restricted to the configured test recipient. Financial adapters remain mock. The sending key is stored only in the ignored backend environment file. Peter plans to replace that key later; no key value belongs in documentation or source control.

Module 04 adds separate password-reset and login-code HTML templates. The restored sandbox API successfully submitted the real password-reset email through Resend on 18 November 2026, and Peter confirmed inbox receipt. Its temporary test challenge was closed without changing a password. Full recovery and two-step browser flows passed against the real local API with mock delivery; real delivered-code entry and native device acceptance remain to test. The existing signup dashboard template is not reused for password reset or two-step sign-in.

Resend's test sender can send to the email address associated with your Resend account before a custom domain is verified. Sending to other people requires a verified domain. [Resend test sender rules](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).

## Publish the verification template

1. The existing template is published as Email Verification. When recreating it, open Templates in your Resend dashboard and create a template named Bridle Email Verification.
2. Import or paste the HTML from `apps/api/templates/verify-email.html`. Use the template alias `bridle-email-verification` if available.
3. Define `CODE` as a string variable with no fallback. Define `EXPIRES_MINUTES` as a number variable with a fallback of 10. The HTML uses Resend's triple-brace syntax.
4. Set the subject to `Verify your Bridle email`. For testing, set the sender to `Bridle <onboarding@resend.dev>`.
5. Preview with CODE set to 123456 and EXPIRES_MINUTES set to 10. Review the wording and publish the template.
6. Record the published template ID or alias. Bridle supplies both variables when sending.

Only published templates can be used for email delivery. [Resend templates](https://resend.com/docs/dashboard/templates/introduction), [template variables](https://resend.com/docs/dashboard/templates/template-variables).

## Create the sending key

1. Open API Keys in Resend and choose Create API Key.
2. Name it `Bridle sandbox email` and choose Sending access.
3. Save the key directly in the private backend environment file as `RESEND_API_KEY`. Keep the key on the backend. The mobile app uses the Bridle API.

The key only needs sending access. [Resend API key permissions](https://resend.com/changelog/new-api-key-permissions).

## Configure the sandbox

The private file is `apps/api/.env`. The database connection and OTP pepper are generated during local setup. Preserve the pepper and use the dedicated `bridle_sandbox` database with its existing local database credentials.

Change these values in that private file.

```dotenv
BRIDLE_ENV=sandbox
BRIDLE_EMAIL_MODE=resend
BRIDLE_EMAIL_FROM=Bridle <onboarding@akademi.study>
BRIDLE_RESEND_TEMPLATE_ID=532eb308-f6e6-47a4-9184-6ee9c9242765
BRIDLE_EMAIL_TEST_RECIPIENTS=YOUR_RESEND_ACCOUNT_EMAIL
RESEND_API_KEY=YOUR_PRIVATE_SENDING_KEY
```

Remove `BRIDLE_MOCK_EMAIL_CODE` when switching to sandbox. Set `BRIDLE_DATABASE_URL` to the existing connection with database name `bridle_sandbox`. If the template has a different ID or alias, use that value. Restart the API with `npm run api`.

Keep `EXPO_PUBLIC_BRIDLE_API_URL=http://localhost:3000` in `apps/mobile/.env` and `BRIDLE_WEB_ORIGIN=http://localhost:8083` in the backend for the local browser review. Restart Expo if its environment changes, using `npm run web -w @bridle/mobile -- --port 8083 --clear`. On Android emulators, use the host address `http://10.0.2.2:3000`. Physical device networking and native UI acceptance are still to verify.

## Check delivery

1. Open the app, choose Sign up, and use the email address on your Resend account.
2. Confirm the message arrives in that inbox. Resend's simulated recipient `delivered@resend.dev` is for delivery-event testing, so use your real account inbox when you need to read an OTP.
3. Paste the complete code into Email code. The app should open the new-account Home and identity verification prompt after the server confirms verification.
4. Use Resend's Emails page to inspect the send result. Share the error type if delivery fails. Keep keys and codes private.

For delivery simulations, Resend documents designated test recipients. [Testing emails](https://resend.com/docs/knowledge-base/what-email-addresses-to-use-for-testing).

## Add a Bridle domain later

The existing verified sending domain is used for this sandbox. To use a dedicated Bridle domain later, choose a domain you own, then add a sending domain or subdomain in Resend's Domains page. Copy the exact DNS records Resend supplies to your DNS provider, verify the domain, and change `BRIDLE_EMAIL_FROM` to an address on that verified domain. Update the test-recipient list when expanding the sandbox to more testers. The choice and purchase of a domain remain yours.
