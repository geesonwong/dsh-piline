# PiLine SQLite v0.8

两个库，职责分离：

| 库 | 路径 | 内容 |
|---|---|---|
| global | `$DSH_PROFILE_DIR/dsh-piline/global.db` | `global_meta`、`global_settings`（2 表） |
| workspace | `<canonical workspace>/.dsh/dsh-piline/piline.db` | `workspace_meta` + 17 张领域表（18 表，含 `workspace_settings`） |

Host 运行时解析 profile 目录用 `ctx.profileContext?.dir`，再回退 `process.env.DSH_PROFILE_DIR`（CLI/子进程）、`DSH_HOME`、`~/.dsh`；不要因为 Host `process.env.DSH_PROFILE_DIR` 为空而拒绝启动。`ctx.profileContext.dir` 来自 `@deepseek-ai/dsh-app-boot` 的正式 `ProfileContext`。

## 文件

- `global/schema.sql`：2 张全局表；`global/design.sql`：全局 Agent / 共享工作流表。
- `global/seed.sql`：全局库种子，只有真人 `Boss` 一行（不预置任何机器 Agent 或工作流）。
- `workspace/schema.sql`：`workspace_meta` + 17 张领域表、38 索引、25 触发器（v14 起含 `workspace_settings`，KV 设置表，无新索引）。
- `workspace/seed.sql`：工作区库种子，只有真人 `Boss` 一行；依赖 `workspace_meta`。
- `apply-global.mjs` / `apply-workspace.mjs`：各自建库、PRAGMA、事务、seed；workspace 首次创建时写 `.dsh/dsh-piline/.gitignore`（内容 `*`）。
- `verify.mjs`：同时打开 global 与 workspace 两个内存库，跑隔离与正反向探针。

## 种子内容

- 全局库与工作区库的种子都只写一个真人 Agent：`Boss`（`kind='human'`，负责人工验收类节点）。
- 机器 Agent 与示例工作流**不写进种子**：首次打开全局库时由 `presets/getting-started.json` 导入入门示例（通用 Agent `pilot` / PiLine 助手 + 一条示例工作流）。
- 新建工作流 / 新建任务需要负责人时，取第一个可用的机器 Agent（本工作区自己的优先，其次全局共享的克隆）；一个都没有会报中文错误提示先建一个 Agent。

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

覆盖：global 2 表 / workspace 23 表、种子只有真人 Boss（两库各 1 行、0 个机器 Agent、全局 0 张图）、25 触发器、43 索引；workspace 无 global_settings/legacy meta；draft/published、复合外键、级联、类型拒绝、跨 Task 边、`blocked_reason`/`is_ready`；`workspace_settings`（v14）结构与 STRICT 类型拒绝、KV 往返；两库 `foreign_key_check` 与 `integrity_check`。

## 迁移

- v1 基线现在是 `global/schema.sql` + `workspace/schema.sql`，不再用一个混合库。
- 未来：`migrations/global/002_*.sql` 与 `migrations/workspace/002_*.sql` 分别迁移，各自更新 `schema_version`。
- SQLite 不能原地改 CHECK；值域变更用 12 步重建。
- v1 单库原型（`schema.sql` / `seed.sql` / `apply.mjs`）已删除；旧单库数据不迁移，无生产数据。
