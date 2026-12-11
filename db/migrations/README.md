# Migrations

- v1 基线拆为 `global/schema.sql`（global_meta/global_settings）与 `workspace/schema.sql`（workspace_meta + 16 领域表）。
- 未来迁移分目录：`global/002_*.sql`、`workspace/002_*.sql`；各自在 `BEGIN IMMEDIATE` 内执行并更新对应 `schema_version`。
- 两库各自备份；不要用一个迁移脚本同时改两库。
- SQLite 不能原地改 CHECK；值域变更用 12 步重建。
- 旧 v1 单库原型（`db/schema.sql` / `db/seed.sql` / `db/apply.mjs`）已删除，不复用。
