# PostgreSQL migrations

The migration runner creates the `bridle` schema and binds the database to its environment. Migration `0001_trade_foundation.sql` adds monetary units, immutable quote snapshots, orders and their audit history, and the journal. Add future forward-only SQL files as `0002_name.sql` and keep committed migrations immutable. Files run in a single transaction under an advisory lock with a checksum recorded for each file. A migration failure rolls back the batch. Use a migration role that owns the schema and a restricted runtime role with only the access its service needs.

Migration `0002_registration.sql` adds verified email accounts, signup challenges, sessions and durable auth rate counters. Pending challenges retain only adaptive password hashes and protected code verifiers. Future migrations start at `0003_name.sql`.
