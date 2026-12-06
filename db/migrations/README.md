# Migrations

- `schema.sql` is the v1 baseline. Do not create `001_initial.sql`.
- New changes: `002_<short_name>.sql`, `003_...`; each is applied in one explicit `BEGIN IMMEDIATE` and bumps `meta.schema_version` in the same transaction.
- Back up before upgrading; the host keeps the last 5 backups under `.piline/backup/`.
- SQLite cannot change a `CHECK` in place; use the 12-step table rebuild for value-domain changes.
- `apply.mjs` only creates/inspects the v1 baseline; a future host migration runner applies numbered files.
