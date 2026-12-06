# PiLine DSH 插件实现计划 v0.8

> 状态：方案定稿待 Gemini 交叉验证。
> 决策：**D1 A** 全局库放 `$DSH_PROFILE_DIR/dsh-piline/global.db`；**D2 A** 工作流导出自包含 Agent 快照；**D3 A** 导入为草稿，预览后发布。
> 当前 DDL：`dsh-plugin/db/schema.sql` 等是 v1 单库原型，已标 deprecated，不作为运行时。

## 1. 目标与边界

- 交付一个可被他人安装的 DSH bundle：任务 + 工作流 + L1/L2 Agent，无账号/多租户/文档/页面。
- 数据本地 SQLite；Host 在 DSH 主进程内，Client 走 DSH Remote。
- 每个 workspace 独立 SQLite；DSH 实例/profile 一份全局 SQLite。
- 工作流配置可导出为自包含 JSON，朋友导入后可编辑/发布。

## 2. DSH 惯例核查：为什么 D1 选 A

已读运行安装的 `dsh-doc`：

- `references/plugin-development.md` 的 **Profile facts**：`DSH_PROFILE_DIR` 是 profile 目录，profile 安装的 bundle 与 `cordis.patch.yml` 都在该 profile 内。
- `references/configuration.md`：插件配置通过当前 profile 的 `configEditor` 持久化，不是机器级共享文件。
- `dsh-credentials-local` 等使用 `$DSH_HOME` 存跨 profile 的凭据/附件；这正说明 `$DSH_HOME` 是机器级，不应拿来放插件级 settings。
- Host 运行时通过 `ctx.profileContext?.dir` 取 profile 目录（`dsh-app-boot/src/profile-context.ts` 的正式 `dir` 属性）；`process.env.DSH_PROFILE_DIR` 只保证在 CLI/子进程 shell 中存在，Host `process.env` 不保证。
- 解析优先级：`ctx.profileContext?.dir` → `process.env.DSH_PROFILE_DIR`（CLI）→ `process.env.DSH_HOME` → `path.join(os.homedir(), '.dsh')`；不因环境变量缺失而拒绝启动。
- 结论：**Profile 隔离**符合 DSH 的插件配置与 bundle 惯例；全局库放 `$DSH_PROFILE_DIR/dsh-piline/global.db`。
- 工作区库 `<workspace>/.dsh/dsh-piline/piline.db` 是产品自定义契约；不依赖 DSH 内部存储路径，便于他人安装。

## 3. 数据隔离

详见 [storage-layout-v0.8.md](./storage-layout-v0.8.md)。

| 库 | 路径 | 内容 |
|---|---|---|
| global | `$DSH_PROFILE_DIR/dsh-piline/global.db` | `global_meta`（schema_version/instance_id/plugin_version）、`global_settings` |
| workspace | `<workspace>/.dsh/dsh-piline/piline.db` | `workspace_meta`（schema_version/workspace_id/path/next_task_seq）+ 16 张领域表 |

- 两库无跨库外键；不复制 DSH workspace registry；canonical root 归一 worktree。
- 两库独立备份/迁移；`.dsh/dsh-piline/` 加 `.gitignore`。
- v1 单库 schema 不再使用；新双库 schema 重新从 v1 起。

## 4. 阶段与任务

任务树：`PiLine 插件实现`（tree-aac3ce41cd016048）。

| 阶段 | 任务 | 依赖 | 完成判据 |
|---|---|---|---|
| M1 存储 | `storage-split`、`storage-path`、`db-runtime` | — | 双库 schema/seed/apply/verify 通过；verify 同时打开 global（2 表）与 workspace（17 表）跑全量触发器/索引；隔离探针证明 workspace 数据不在 global；无硬编码路径 |
| M2 骨架 | `bundle-skeleton`、`rpc-wire`、`ui-shell` | M1 | `plugin_manager` 可安装；Host/Client 起；Remote 往返 |
| M3 图 | `engine-graph` | M1 | 草稿/发布/克隆/校验/版本不可变 |
| M4 任务 | `engine-task`、`engine-agent`、`engine-reconcile` | M3 | task_create/start/complete/rework/terminate；重启恢复 |
| M5 UI | `visual-spec`、`ui-task`、`ui-editor`、`ui-agent` | M2/M4 | 先定视觉规范再实现三页；当前 interaction-prototype 只作高保真交互参考 |
| M6 导出 | `workflow-export`、`workflow-import` | M3 | round-trip；Agent 自包含；导入草稿 |
| M7 交付 | `installability`、`tests` | M2–M6 | 他人安装；双库隔离/迁移/导出导入测试 |

## 5. 工作流导出/导入

- 格式：`format: "piline.workflow"`、`formatVersion: 1`。
- 内容：Graph 元数据 + 选中版本 + nodes/edges/assignments + 引用 Agent 快照；不含 Task/run/event/message/session/workspace ID。
- Agent 快照集合 = assignments 引用的 Agent ∪ `{ default_l1_agent_id }`；顶层带 `defaultL1Agent`，否则导入缺 default L1。
- Agent 快照：name/displayName/role/tier/kind/model/avatarColor/avatarSeed/basePrompt/skills；skills 只带 `skillKey/required`，不带本机绝对路径。
- 导入时 `kind='human'` 的 assignment 绑定目标库已有唯一 human 行，不新建第二个真人。
- 导入：按 name 复用/创建 Agent；同名不同配置让用户选；Graph key 冲突新建后缀；导入为草稿 v1。
- UI：图库导出/导入；结果列出 Agent 新建/复用、key、警告。

## 6. 风险

1. DSH API/版本：bundle 需声明 `engines.dsh`，安装前核对；不依赖 profile 内部路径。
2. 双库迁移：两套 schema_version、各自备份；不要共用单库迁移脚本。
3. SQLite 并发：Host 单例 `DatabaseSync`，跨进程 `BEGIN IMMEDIATE`；worktree 共库只认主仓库根。
4. 导出兼容：formatVersion 独立于 DB schema；导入必须校验，不能直接灌库。
5. React Flow/Dagre：Client 依赖需要打包，避免宿主依赖版本漂移。
6. 他人安装：无 `/Volumes`、用户名、固定 profile；缺 env 明确报错。

## 7. 当前不做

- 不把 v1 单库数据迁移到双库；v1 无生产数据。
- 不做跨 workspace 聚合、账号、文档、页面。
- 不在 Host 端硬编码当前工作区；由 DSH registry 提供。

## 8. UI 视觉规范前置

- 当前 `design/interaction-prototype.html` 只作为**高保真交互原型**：固定了 Focus/展开折叠、三级层级、标题详情、友好时间等交互语义，不代表最终视觉。
- 正式 UI 前先完成 `visual-spec`：选定一套视觉系统，确定字体、字号、间距、色板、圆角、阴影、深色模式和组件状态；再整体重做三页。
- 不在当前原型上继续做视觉定稿；避免把临时配色和组件样式带进插件。
