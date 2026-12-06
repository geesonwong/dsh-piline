# PiLine SQLite v0.8

两个库，职责分离：

| 库 | 路径 | 内容 |
|---|---|---|
| global | `$DSH_PROFILE_DIR/dsh-piline/global.db` | `global_meta`、`global_settings`（2 表） |
| workspace | `<canonical workspace>/.dsh/dsh-piline/piline.db` | `workspace_meta` + 16 张领域表（17 表） |

Host 运行时解析 profile 目录用 `ctx.profileContext?.dir`，再回退 `process.env.DSH_PROFILE_DIR`（CLI/子进程）、`DSH_HOME`、`~/.dsh`；不要因为 Host `process.env.DSH_PROFILE_DIR` 为空而拒绝启动。`ctx.profileContext.dir` 来自 `@deepseek-ai/dsh-app-boot` 的正式 `ProfileContext`。

## 文件

- `global/schema.sql`：2 张全局表。
- `workspace/schema.sql`：`workspace_meta` + 16 张领域表、38 索引、25 触发器。
- `workspace/seed.sql`：6 个抽象 Agent/真人；依赖 `workspace_meta`。
- `apply-global.mjs` / `apply-workspace.mjs`：各自建库、PRAGMA、事务、seed；workspace 首次创建时写 `.dsh/dsh-piline/.gitignore`（内容 `*`）。
- `verify.mjs`：同时打开 global 与 workspace 两个内存库，跑隔离与正反向探针。
- `schema.sql`、`seed.sql`、`apply.mjs`：v1 单库原型，**已废弃**，只作历史对照。

## 首次创建

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" dsh-plugin/db/apply-global.mjs \
  --db "$DSH_PROFILE_DIR/dsh-piline/global.db" --instance-id local-1

ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" dsh-plugin/db/apply-workspace.mjs \
  --db "/path/to/workspace/.dsh/dsh-piline/piline.db" \
  --workspace-id piline --workspace-path "/path/to/workspace"
```

- CLI 脚本可以读 `$DSH_PROFILE_DIR`；Host 代码不要把它当唯一来源。
- 两个库各自 `schema_version=1`；升级前分别备份，保留 5 份。
- 两库无跨库外键；不复制 DSH workspace registry；worktree 归一到主仓库根。

## 验证

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" dsh-plugin/db/verify.mjs
```

覆盖：global 2 表 / workspace 17 表、6 seed agents、25 触发器、38 索引；global 无 graphs、workspace 无 global_settings/legacy meta；draft/published、复合外键、级联、类型拒绝、跨 Task 边、`blocked_reason`/`is_ready`；两库 `foreign_key_check` 与 `integrity_check`。

## 迁移

- v1 基线现在是 `global/schema.sql` + `workspace/schema.sql`，不再用一个混合库。
- 未来：`migrations/global/002_*.sql` 与 `migrations/workspace/002_*.sql` 分别迁移，各自更新 `schema_version`。
- SQLite 不能原地改 CHECK；值域变更用 12 步重建。
- 旧 v1 单库数据不迁移；无生产数据。
