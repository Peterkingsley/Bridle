# PostgreSQL migrations

The migration runner creates the `bridle` schema and binds the database to its environment. Migration `0001_trade_foundation.sql` adds monetary units, immutable quote snapshots, orders and their audit history, and the journal. Add future forward-only SQL files as `0002_name.sql` and keep committed migrations immutable. Files run in a single transaction under an advisory lock with a checksum recorded for each file. A migration failure rolls back the batch. Use a migration role that owns the schema and a restricted runtime role with only the access its service needs.

Migration `0002_registration.sql` adds verified email accounts, signup challenges, sessions and durable auth rate counters. Pending challenges retain only adaptive password hashes and protected code verifiers.

Migration `0003_login_recovery.sql` revokes legacy access-only sessions and adds rotating refresh history, password-reset and login-code challenges, optional email two-step, and provider identity records. Stop the prior API, apply the migration, then start the updated API. New sessions use the Module 04 policy. Future migrations start at `0004_name.sql`.

Migration `0004_identity_verification.sql` expands verification states and adds owned fixture verification sessions plus immutable callback-event metadata. It preserves existing authentication sessions and stores no identity artifacts. Apply it before starting the Module 05 API. Smile ID remains unavailable by default, and fixture mode cannot be enabled in runtime sandbox. See [the KYC contract](../../../docs/kyc.md). Future migrations start at `0005_name.sql`.

Migration `0005_kyc_attempt_limits.sql` adds issuance/submission timestamps and rolling-window indexes. A database trigger prevents rewriting issuance times or already-recorded submission times. Existing fixture issuance timestamps use their prior update time; no historical submission time is invented. Apply before starting the approved-limit service. It preserves auth sessions and keeps Smile ID unavailable. Future migrations start at `0006_name.sql`.
