# PiLine SQLite 双库（global v25 / workspace v32）

两个库独立演进、各自维护 `schema_migrations`：

| 库 | 路径 | 版本 | 表数 | 内容 |
|---|---|---|---|---|
| global | `<DSH profile>/.piline/db/global.db` | v25 | 13 | `global_meta`、`schema_migrations`、`global_settings`、共享模板设计表（`global_*`）、`skill_packages`、`skill_package_files`、会话表 |
| workspace | `<工作区>/.piline/db/piline.db` | v32 | 24 | `workspace_meta`、`schema_migrations`、`workspace_settings`、设计／运行时表、正交沟通表（`human_asks` / `agent_consults` / `task_notices`）、统一事件流（`task_events`）、控制面表 |

以上数字为实测（2026-12-22，`4b828c1`）；复测命令：

```sh
grep -c 'CREATE TABLE'  db/global/schema.sql    # 13
grep -c 'CREATE TABLE'  db/workspace/schema.sql # 24
grep -c 'CREATE.*INDEX' db/global/schema.sql    # 9
grep -c 'CREATE.*INDEX' db/workspace/schema.sql # 39
grep -c 'CREATE TRIGGER' db/global/schema.sql    # 22
grep -c 'CREATE TRIGGER' db/workspace/schema.sql # 28
ls db/global | grep -E '^[0-9]{3}_' | sort | tail -1    # 025_drop_agent_role.sql
ls db/workspace | grep -E '^[0-9]{3}_' | sort | tail -1 # 032_drop_agent_role.sql
```

## 文件

- `global/schema.sql`：13 张全局表、9 个显式索引、22 个触发器（终态）。
- `global/003_*…025_*.sql`：增量迁移，最新 `025_drop_agent_role.sql`（v25）。
- `global/seed.sql`：全局库种子，仅在尚无真人时插入 `Boss` 一行。
- `workspace/schema.sql`：24 张工作区表、39 个显式索引、28 个触发器（终态）。
- `workspace/002_*…032_*.sql`：增量迁移，最新 `032_drop_agent_role.sql`（v32）。
- `workspace/schema-v1.sql`：历史基线快照。
- `workspace/seed.sql`：工作区库种子，仅在尚无真人时插入 `Boss` 一行。
- `verify.mjs`：五维自动化门禁（双路径 Schema 等价、双库对称性反向探针、零重复索引、热查询 `EXPLAIN QUERY PLAN`、迁移单步回滚与 Rework 多轮 Outbox 探针）。

## 验证

门禁 `db-verify` 执行 `node db/verify.mjs`，跑法与读数见 [`docs/engineering/gates.md`](../docs/engineering/gates.md)。
