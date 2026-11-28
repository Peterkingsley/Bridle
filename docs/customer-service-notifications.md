# Customer service and notifications

Module 17 is sandbox-only. `POST /v1/support/requests` requires an authenticated account, a supported topic, a 1–2,000 character message and an idempotency key. An optional `orderId` is accepted only after owner-scoped lookup. `GET /v1/support/requests` returns only the caller's 50 most recent requests. Requests contain no attachment or screenshot fields, so sensitive identity material cannot enter the current flow.

Requests are stored with a `mock` delivery result. They do not email, page or create work for any external team. Before changing that result, Bridle needs an approved internal inbox/ticket system or queue, named owner, topic mapping, access route and public contact details.

The `notification_events` table is an outbox foundation, not a user-facing inbox. Its dispatcher deduplicates by `environment`, `user_id` and `event_key`; respects Transaction, Product and Rewards/offers preferences; treats security notices as essential; and records only `mock_delivered` or `suppressed`. It has no mobile push, monitoring, Resend template or automatic trade-event wiring yet. Delivery failures must remain independent of financial order state.

The original Home bell has no corresponding Figma inbox screen. It remains an explicitly unavailable entry until a screen and deep-link policy are approved. Future deep links must be internal relative paths only, must be authorized again at destination, and must fall back safely to Home when a session is revoked or a target expires.
