# PiLine 插件存储隔离 v0.8

> 状态：方案稿，待 Geeson 拍板 global DB 路径与导出范围。
> 背景：v1 `schema.sql` 是单库原型，把 `meta`/`settings` 与工作区表混在一起；不能作为运行时方案。

## 1. 两个 SQLite，职责分离

| 库 | 路径 | 内容 | 生命周期 |
|---|---|---|---|
| 全局库 | `$DSH_PROFILE_DIR/dsh-piline/global.db`（无 profile 时回退 `$DSH_HOME/dsh-piline/global.db`） | 插件级 meta、settings | 每个 DSH 实例/profile 一份；跨 workspace 共享 |
| 工作区库 | `<canonical workspace>/.dsh/dsh-piline/piline.db` | graph/agent/task/node/run/event/message 等 | 每个 workspace 一份；切 workspace = 切库；worktree 归一到主仓库根 |

- 不使用一个 DSH-wide SQLite 存所有 workspace 数据。
- 不在插件内复制 DSH 的 workspace 注册表；当前 workspace 由 DSH `workspaceRegistry` 提供。
- 两库之间没有跨库外键；全局库只存插件偏好，不引用工作区表。
- 工作区库路径只由 canonical workspace 推导，不读写 `session.cwd` 的工作树路径。

## 2. 表归属

### 全局库

- `global_meta`：`id=1`、`schema_version`、`instance_id`、`plugin_version`、`created_at`、`updated_at`。
- `global_settings`：`key`、`value`、`updated_at`。

### 工作区库

- `workspace_meta`：`id=1`、`schema_version`、`workspace_id`、`workspace_path`、`next_task_seq`、`created_at`、`updated_at`。
- 原 16 张领域表：`graphs`、`graph_versions`、`graph_nodes`、`graph_edges`、`node_assignments`、`agents`、`agent_skills`、`tasks`、`nodes`、`node_edges`、`agent_instances`、`node_runs`、`events`、`reminders`、`task_artifacts`、`agent_messages`。
- ~~不再有工作区级 `settings`；需要工作区偏好时再单独立项，不默认加。~~ **已立项落地（2026-12-09，v14）**：新增 `workspace_settings`（`key TEXT PRIMARY KEY NOT NULL`、`value TEXT NOT NULL`、`updated_at INTEGER NOT NULL`，STRICT；无新索引），首个键 `project_prompt`＝项目提示词原文（不包 JSON；空串/缺行＝未配置）。它存**领域数据**（项目级宪法），与全局库 `global_settings`（插件级 UI 偏好，如任务表列配置）职责不同，不合并。详见 `docs/runtime-protocol-v1.md`「项目提示词」节。
- `next_task_seq` 在工作区库，不能放全局；每个 workspace 的 T01 独立。
- `workspace_id`/`workspace_path` 在工作区库，用于防目录复制串库；打开时与 DSH registry 核验。

## 3. 迁移与初始化

- 两个库各有独立 `schema_version`，互不依赖。
- 初始化顺序：
  1. Host 用 `ctx.profileContext.dir`（CLI 用 `DSH_PROFILE_DIR`）解析全局目录；全局库不存在则建 `global_meta`/`global_settings`。
  2. 解析当前 canonical workspace；创建 `<ws>/.dsh/dsh-piline/`；工作区库不存在则建全部表（含 `workspace_meta`、v14 的 `workspace_settings`）并 seed Agent。
  3. 写入 `workspace_meta.workspace_id/path`；写入全局 `plugin_version`。
- 迁移前分别备份到各自 `backup/`；失败回滚并保留备份。
- 迁移锁：全局库与工作区库分别 `BEGIN IMMEDIATE`；Host 进程内按 realpath 单例 `DatabaseSync`；多 worktree 共库只认主仓库根。
- `.dsh/dsh-piline/` 应被 Git 忽略；首次创建目录时写入 `.dsh/dsh-piline/.gitignore`，内容为 `*`（忽略 `piline.db`、`-wal`、`-shm`、`backup/`、`logs/`），不修改用户根 `.gitignore` 或 `.git/info/exclude`。

## 4. 插件可安装性

- 不硬编码 `/Volumes/...`、用户名或固定 profile 路径。
- **Host 运行时**：`const baseDir = ctx.profileContext?.dir ?? process.env.DSH_PROFILE_DIR ?? process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh')`。`ctx.profileContext.dir` 是 DSH app-boot 的正式 profile 属性（`dsh-app-boot/src/profile-context.ts`）；`process.env.DSH_PROFILE_DIR` 只在 CLI 脚本/子进程可用，Host 的 `process.env` 不保证有它。
- 不因 `process.env.DSH_PROFILE_DIR` 为空而抛错；按上述 fallback 继续，并记录实际使用的目录。
- 通过 DSH workspace registry 解析工作区；不硬编码。
- bundle 安装后首次打开任一 workspace 自动建库/seed；他人安装同包即可用。
- 导出/导入不依赖对方 workspace 目录结构。

## 5. 工作流导出/导入（已记录，待实现）

### 导出

- 入口：工作流图库的「导出」。
- 格式：单文件 JSON，`format: "piline.workflow"`、`formatVersion: 1`。
- 内容：Graph 元数据 + 一个选中版本（默认最新已发布）+ 节点/边/assignment + 该图引用的 Agent 配置快照。
- Agent 快照集合 = `node_assignments` 引用的 Agent ∪ `{ graph_version.default_l1_agent_id }`；顶层必须带 `defaultL1Agent: "<agent.name>"`，否则导入 `graph_versions.default_l1_agent_id` 会撞 NOT NULL/FK。
- Agent 快照：`name`、`displayName`、`role`、`tier`、`kind`、`model`、`avatarColor`、`avatarSeed`、`basePrompt`、`skills`。
- `skills` 只导 `{ skillKey, required }`，不导 `source_root`/`path` 等本机绝对路径；导入后由目标 workspace 的 `ctx.skills.list({cwd})` 重新校验。
- **不导出**：task/nodes 实例、run、event、message、session/workspace ID、任何 secret。
- 节点/边用稳定 key；不导本地数据库 ID。

### 导入

- 入口：工作流图库的「导入」。
- 校验格式/版本、恰好一个 Start/End、Agent 节点 assignment 合法、rework 有 guard/max、agent 快照完整。
- Agent 解析：按 `name` 匹配本工作区；缺失则创建；同名不同配置时给用户选择「用现有/新建副本/覆盖」，默认用现有并警告。`kind='human'` 的 assignment 直接绑定目标库已有的唯一 human 行，不按名字新建第二个真人。
- Graph key 冲突：默认新建带后缀的 key，不覆盖现有图。
- 导入为 **草稿 v1**，在编辑器预览后由人发布；不直接进运行态。
- 导入结果给出 Agent 新建/复用、图 key、校验警告。

## 6. DDL 落地状态

- 已拆分并验证：
  - `db/global/schema.sql`（2 表）
  - `db/workspace/schema.sql`（`workspace_meta` + 17 领域表，v14 起含 `workspace_settings`；38 索引 / 25 触发器）
  - `db/workspace/seed.sql`（6 个抽象 Agent/真人）
  - `db/apply-global.mjs` + `db/apply-workspace.mjs`
  - `db/verify.mjs`（双内存库；ALL PASS）
- `dsh-plugin/db/schema.sql`、`seed.sql`、`apply.mjs` 是 v1 单库原型，已标 deprecated，只作历史对照。
- 历史 `/tmp/piline-db-test/piline.db`、`/tmp/piline-split-test` 只是测试，可删除。
