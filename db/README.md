# PiLine SQLite v18（D1=A 双库重塑）

两个库独立演进、各自维护 `schema_migrations`：

| 库 | 路径 | 表数 | 内容 |
|---|---|---|---|
| global | `$DSH_PROFILE_DIR/.piline/db/global.db` | 12 | `global_meta`、`schema_migrations`、`global_settings`、7 张共享模板设计表（`global_*`）、`skill_packages`、`skill_package_files` |
| workspace | `<canonical workspace>/.piline/db/piline.db` | 24 | `workspace_meta`、`schema_migrations`、`workspace_settings`、设计/运行时表、正交沟通表（`human_asks` / `agent_consults` / `task_notices`）、统一事件流（`task_events`）、控制面表 |

## 文件

- `global/schema.sql`：12 张全局表（已合并原 `design.sql`）、8 个显式索引（零重复）、19 个触发器（与工作区对称）。
- `global/018_v2_restructure.sql`：存量全局库平滑升级至 v18（含同名消歧与 `skill_packages` 抽取）。
- `global/seed.sql`：全局库种子，仅在尚无真人时插入 `Boss` 一行。
- `workspace/schema.sql`：24 张工作区表、38 个显式索引（已消除全部 13 组重复索引并补齐热索引）、25 个触发器。
- `workspace/018_v2_restructure.sql`：存量工作区库平滑升级至 v18（拆解 `agent_messages` → 3 张正交表、合并 `events` + `task_revisions` → `task_events`、删除 `reminders`、新增模板血缘列与 `dispatches.cause_id`）。
- `workspace/seed.sql`：工作区库种子，仅在尚无真人时插入 `Boss` 一行。
- `verify.mjs`：5 维自动化门禁（双路径 Schema 等价、双库对称性反向探针、零重复索引、热查询 `EXPLAIN QUERY PLAN`、迁移单步回滚与 Rework 多轮 Outbox 探针）。

## 验证

```bash
node db/verify.mjs
```
