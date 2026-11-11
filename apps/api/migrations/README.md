# PostgreSQL migrations

The migration runner creates the `bridle` schema and binds the database to its environment. Module 18A will add domain tables. Add forward-only SQL files as `0001_name.sql` and keep committed migrations immutable. Files run in a single transaction under an advisory lock with a checksum recorded for each file. A migration failure rolls back the batch. Use a separate role with schema creation privileges for migrations and a restricted runtime role when DB-backed services are introduced.
