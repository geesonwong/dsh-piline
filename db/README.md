# PiLine SQLite (v1 single-DB prototype — deprecated)

> **DEPRECATED**：这是 v1 单库原型，把全局 `meta`/`settings` 与工作区表混在同一库。v0.8 已改为「全局库 + 每 workspace 独立库」；运行时请按 [storage-layout-v0.8.md](../docs/storage-layout-v0.8.md) 重构后的双库方案，勿直接使用本目录的 `schema.sql`。


## Files

- `schema.sql` — v1 baseline: 18 tables, checks, indexes, triggers.
- `seed.sql` — abstract Agent roles (`auditor`, `architect`, `developer`, `designer`, `researcher`) + `Geeson`; requires `meta(id=1)`.
- `apply.mjs` — create/inspect one workspace DB with the correct PRAGMAs and one explicit transaction.
- `verify.mjs` — in-memory schema/seed verification plus positive/negative probes.
- `migrations/` — v2+ incremental migrations; v1 is `schema.sql`, do not duplicate it as `001`.

## Where the DB lives

v1 原型使用 `<canonical workspace>/.piline/piline.db`，这是**错误的历史路径**；v0.8 目标为 `<workspace>/.dsh/dsh-piline/piline.db`，全局库为 `$DSH_PROFILE_DIR/dsh-piline/global.db`。Normalize worktrees with `git rev-parse --git-common-dir` and use the workspace registry's canonical root; never create a DB under `.worktrees/slot-*`.

## Connection rules

Every `new DatabaseSync(path)` must run these **outside a transaction**:

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```

`foreign_keys` is per-connection; forgetting it makes CASCADE/RESTRICT/deferred checks silently ineffective.

Wrap writes in one explicit transaction:

```js
db.exec('BEGIN IMMEDIATE');
try {
  // ...
  db.exec('COMMIT');
} catch (e) {
  try { db.exec('ROLLBACK'); } catch {}
  throw e;
}
```

`node:sqlite` does not roll back automatically when JS throws. The `tasks` ↔ `agent_instances` / `nodes` circular FKs are `DEFERRABLE INITIALLY DEFERRED` and are only checked at `COMMIT`; keep `task → L1 instance → UPDATE tasks` in the same transaction.

## First create

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" dsh-plugin/db/apply.mjs \
  --db /path/to/workspace/.piline/piline.db \
  --workspace-id piline \
  --workspace-path /path/to/workspace \
  --instance-id local-1
```

`apply.mjs` creates `meta(id=1, schema_version=1, next_task_seq=1)`, then applies `seed.sql`. It refuses to create a second schema over an existing DB; it prints the existing `schema_version` instead.

## Verify

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" dsh-plugin/db/verify.mjs
```

The verifier checks: 18 tables, 6 seed agents, 25 triggers, 38 indexes; draft/published graph behavior; published immutability; composite-FK cascades; human/Agent node/assignment mismatch rejection; second running run rejection; `blocked_reason`/`is_ready` checks; cross-task node edge rejection; and `PRAGMA foreign_key_check` / `integrity_check`.

## Migrations

- v1 is `schema.sql`; `schema_version=1`.
- Future changes are `migrations/002_<name>.sql`, `003_...`, applied in one `BEGIN IMMEDIATE`, with `meta.schema_version` updated in the same commit.
- Back up the DB before any migration; keep the last 5 backups.
- SQLite cannot alter a `CHECK` in place; use the standard 12-step table rebuild for value-domain changes (e.g. if an experimental DB still has `kind='task'`).
- Never edit published `schema.sql` for a new version; add a migration.
