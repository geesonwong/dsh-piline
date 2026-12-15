# dsh-piline 架构正典（Architecture）

> 适用版本：`dsh-piline` v0.3.0（SQLite Schema 工作区 v30 / 全局 v24 · D1=A 双库架构）  
> 目标读者：维护或二次开发 `dsh-piline` 的工程师与 AI Agent——拿到本文即可快速定位任意模块、理解关键不变量并按门禁安全改码。

---

## 1. 架构总览与设计原则

`dsh-piline` 是 DeepSeek Harness（DSH）的本机工作流编排插件，由 **Host 后端**（Node.js + `node:sqlite` ESM 模块）、**Shared 双端契约层**（纯 TypeScript，零 Node/DOM 依赖）与 **Client 前端**（Classic React TSX，经 `esbuild` 打入 DSH 浏览器模块加载器）三部分组成。所有数据落盘本机 SQLite，不依赖任何远端服务。

### 1.1 五条核心架构原则

1. **单向分层依赖**
   - Host 内部严格按 `core/ → repo/ → domain/ → transport/` 单向依赖，外部通过 `src/host/service.ts` 薄门面与 `src/host/plugin.ts` 激活入口装配。
   - `transport/` 严禁直接写 SQL（由 `tests/integration/wave2-architecture.test.mjs` 静态守卫校验 `transport/tools.ts` 零 `.prepare(`）；`core/` 零业务依赖；`shared/` 零 Node/DOM 依赖，同时服务 Host 与 Client。
2. **不可变 `WorkspaceContext` 防跨库串扰**
   - `StoreManager` 以 `canonicalPath(ws.path)` 为键管理多工作区数据库连接与目录文件锁，每次解析产出 `Object.freeze()` 冻结的 `WorkspaceContext` 快照（携带 `db`、`workspaceId`、`workspace`、`globalDb`、`sessionId`、`canonicalRoot`、`store`）。
   - 所有同步与异步领域路径一律显式传递 `wctx`，严禁在 `await` 前后依赖可变 `this.db` 游标；并发穿插写入多工作区时绝不串库。
3. **Unit of Work 事务与 Outbox 因果幂等**
   - 写操作全部通过 `withImmediateTx(db, tx => ...)` 在单条 `BEGIN IMMEDIATE` 写事务内完成状态变更、事件记账（`task_events`）与异步派发入队（`dispatches`），避免跨步骤半提交。
   - `dispatches` 以唯一键 `dedupe_key = "${taskId}:${nodeId||'-'}:${type}:${targetSessionId}:${causeId}"` 保证同一因果幂等不重发，同时携带 `cause_id`（如 `iter:2.rw:1`）确保返工第 2/3 轮派发不被历史键吞掉。
4. **双库同构参数化 Repository**
   - 全局模板库（`global.db`）与工作区库（`piline.db`）共享完全对称的 7 张设计表结构、约束与不可变触发器；`src/host/repo/design-repo.ts` 通过 `SCOPE_TABLES['global' | 'workspace']` 参数化复用一套读写逻辑，杜绝双份实现漂移。
   - 全局工作流与全局 Agent 定位为**只读模板**，必须通过 instantiate 复制到工作区并写入模板血缘列（`origin_template_*`）后方可执行任务。
5. **双端唯一契约 + 读写分离**
   - 领域视图类型、任务列定义、只读 Action 白名单（`isReadonlyAction`）、工作流图校验（`validateGraphDefinition`）与归属 Skill 校验规则全部收口于 `src/shared/`。
   - HTTP `/api/piline/action` 与 `/api/piline/global/action` 依据 `isReadonlyAction()` 区分只读查询与状态变更：只读通道不递增 `ChangeBus` 版本号、不触发 SSE 广播；Client 对应拆分 `queryAction`（纯查询）与 `postAction`（写后刷新快照 + 采纳 `rev` + `BroadcastChannel` 跨页同步）。

### 1.2 全景分层架构图

```d2
vars: {
  d2-config: {
    pad: 20
    layout-engine: elk
  }
}

grid-rows: 5
grid-gap: 14

client_layer: Client 前端层 (src/client/ · Classic TSX → lib/client.js) {
  style.border-radius: 10
  grid-columns: 3
  grid-gap: 12

  slots: DSH UI 接入契约\n6 Slots + Tab + ActionCard {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  features: 7 大业务域 & 10 公共组件\nshells · tasks · workflows · agents\nskills · gate · settings {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  store_bridge: Store · Bridge · Styles · i18n\n读写分离 · SSE 看门狗\n6 份 CSS · 直引字典 JSON {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
}

shared_layer: 双端唯一契约层 (src/shared/ · 零 Node/DOM 依赖) {
  style.border-radius: 10
  grid-columns: 3
  grid-gap: 12

  contracts: 领域契约与只读白名单\ncontracts.ts · task-view.ts {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  validators: 图校验与归属 Skill 规则\nwf-validate · owned-skills · l1-owner {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  geometry: 画布几何与纯格式化\nwf-coords · canvas-fit\ndiff-lines · time/ui-format {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
}

transport_layer: Host 传输接入层 (src/host/transport/ + plugin.ts + prompt-section.ts) {
  style.border-radius: 10
  grid-columns: 4
  grid-gap: 12

  http_sse: HTTP JSON & SSE\n10 JSON 路由\n/events/v2 推送 {
    width: 168
    style.border-radius: 8
    style.shadow: true
  }
  actions: 声明式 Action 路由\n11 全局 + 43 工作区\ndual-scope Store {
    width: 168
    style.border-radius: 8
    style.shadow: true
  }
  tools_cmd: 48 工具 & 6 命令\n4 协议 Skill\npiline_gate 卡片 {
    width: 168
    style.border-radius: 8
    style.shadow: true
  }
  hooks_prompt: 5 DSH Hooks & 注入\npiline/project-context\n(order 4000) {
    width: 168
    style.border-radius: 8
    style.shadow: true
  }
}

domain_repo_layer: Host 领域编排与仓储层 (service.ts 薄门面 + domain/ + repo/ + dispatch.ts) {
  style.border-radius: 10
  grid-columns: 3
  grid-gap: 12

  domain: 7 个领域模块 (domain/)\ntask-engine · workflow · agent\nsession · interaction · skills-config · state {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  repo: 3 个仓储模块 (repo/)\ndesign-repo (双库同构)\ntask-repo (批量水合) · collab-repo {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  outbox: Outbox 与巡检 (dispatch.ts)\ncause_id 因果幂等 · 指数退避\nAsk 超时巡检 (1.5s 周期) {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
}

core_storage_layer: 基础设施与双库存储层 (src/host/core/ + db/) {
  style.border-radius: 10
  grid-columns: 3
  grid-gap: 12

  core: 核心底座 (core/)\nStoreManager · WorkspaceContext\nMigrator · ChangeBus · Lock {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  global_db: Global SQLite v24\nglobal.db\n13 表 · 9 索引 · 22 触发器 {
    shape: cylinder
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  ws_db: Workspace SQLite v28\npiline.db\n24 表 · 37 索引 · 28 触发器 {
    shape: cylinder
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
}
```

---

## 2. 代码目录地图

### 2.1 顶层目录与构建入口

| 路径 | 职责 |
|---|---|
| `src/entry.ts` | DSH Host 插件入口（编译至 `lib/index.js`），仅重导出 `src/host/plugin.ts` 的 `inject` 与 `apply`。 |
| `src/host/` | Host 后端源码（经 `esbuild` 逐文件转译为 ESM 至 `lib/host/*.js`，不打包，供测试与运行时按模块导入）。 |
| `src/shared/` | Host 与 Client 共享的纯 TypeScript 契约、校验与工具函数（13 个模块）。 |
| `src/client/` | Web Client 源码（Classic TSX，经 `esbuild` 单文件打包为 `lib/client.js`）。 |
| `db/` | Global（v24）与 Workspace（v28）两套 SQLite DDL、种子脚本、历史增量迁移 SQL 与五维验证门禁 `db/verify.mjs`。 |
| `scripts/` | 构建与代码生成脚本：`build.mjs`（全量构建）、`gen-file-icons.mjs`（从 `assets/file-icons/` 生成 `src/client/file-icons.ts`）、`export-presets.mjs`（从全局库导出内建预置工作流）。 |
| `tests/` | 106 个 `*.test.mjs`，按 `unit/`（纯函数）、`protocol/`（RP 验收）、`integration/`（真实 SQLite）、`client/`（前端与产物守卫）四类组织 + `fixtures/` 6 个公共夹具；约定见 `tests/README.md`。 |
| `presets/` | 开箱自带的预置工作流 JSON（当前含 `getting-started.json`：「入门示例：把一件事做完」）。 |
| `docs/` | 成型文档正本：`ARCHITECTURE.md`（本文）、`DETAIL.md`（功能规格与归属 Skill 细则）、`automation-protocol.md`、`runtime-protocol-v1.md`、`i18n-dictionary-v1.json`（双语字典正本，被 Client 直接 `import`）。 |
| `locale/` / `assets/` / `cordis.patch.yml` | 插件清单本地化（`en.json` / `zh.json`）、文件类型 SVG 图标源文件、Cordis 自动挂载补丁。 |

### 2.2 `src/host/` 模块地图

| 子目录 / 文件 | 模块 | 单一职责 |
|---|---|---|
| `src/host/`（入口与装配） | `plugin.ts` | 声明 DSH 依赖注入（`connection` / `workspaceRegistry` / `subagents` / `agents` / `sessionController` / `workspaceController` / `systemPrompt`），在 `ctx.effect` 中顺序激活路由、自动化与 Prompt Section，失败自动逆序回滚。 |
| | `service.ts` | 薄门面与组合根（`PilineService`），持有 `StoreManager`、`ChangeBus`、`SessionRuntimeState`、`stopConfirmAt`，将所有请求转发至 `domain/` 与 `transport/`。 |
| | `dispatch.ts` | 异步 Outbox（`enqueueDispatch`、`sweepOnce`）、统一事件修订号写入（`recordRevision`）、Ask 超时巡检（`sweepExpiredAsks`）与定时调度器（`createDispatcher`）。 |
| | `prompt-section.ts` | 注册 DSH `systemPrompt` 片段 `piline/project-context`（`order: 4000`，`interpolate: false`），按会话 `cwd` 与绑定关系注入三层提示词。 |
| | `skills.ts` | 定义 4 个内建协议 Skill 原文（`piline`、`piline-l1`、`piline-node`、`piline-lifecycle`）及常量 `LIFECYCLE_SKILL`。 |
| `src/host/core/` | `errors.ts` | 领域异常 `PilineError(code, message, status)` 与断言原语 `mustGet` / `assertCond`。 |
| | `db.ts` | SQLite 基础原语：`openDatabase`（WAL + `foreign_keys=ON` + `busy_timeout=5000`）、`withImmediateTx`、`readSchemaVersion`、`backupDatabase`、`insertRow`、WAL 安全老库收编 `safeVacuumAdopt`。 |
| | `paths.ts` | Profile/工作区数据目录解析、`canonicalPath`、旧路径数据库自动收编（`adoptLegacyDatabase`）、`.piline/.gitignore` 生成与升级。 |
| | `lock.ts` | 基于 `tmp + linkSync` 的无竞态目录锁 `acquireLock` 及经 inode + token 双重校验的僵死锁回收（`tryReclaimDeadLock`）。 |
| | `migrator.ts` | 双库独立迁移引擎 `ensureDatabase`、`preflightGlobal` 老库修复、`syncGlobalSkillPackages` 包抽取、`backupWithRotation`（默认保留 5 份）。 |
| | `store-manager.ts` | 多工作区连接/文件锁池 `StoreManager`、会话到工作区路由 `resolveWorkspace`、不可变 `WorkspaceContext` 工厂。 |
| | `change-bus.ts` | 全局版本递增通知总线 `ChangeBus`（供 SSE 订阅）与带容量/TTL 淘汰的 `BoundedMap`。 |
| `src/host/repo/` | `design-repo.ts` | 参数化双库设计仓储（`SCOPE_TABLES`）：`listDesignAgents`、`listDesignGraphs`、`loadGraphDefinition`、`saveDraftDiff`、`cloneVersionAsDraft`、`countAgentReferences`、`readVersionExportData`。 |
| | `task-repo.ts` | 任务运行时仓储：`loadWorkspaceSnapshot`（O(1) 固定 SQL 次数批量水合）、`loadScopedTaskState`、`resolveTaskRef`、`listReworkTargets`、`insertArtifact`。 |
| | `collab-repo.ts` | 正交协作与控制面仓储：`insertHumanAsk`、`insertTaskNotice`、`insertTaskEvent`、`insertConsult`、`listConsultsForActor`、KV 设置读写、`upsertSessionBinding`、`insertToolAudit`。 |
| `src/host/domain/` | `state.ts` | 拼装工作区面板完整快照 `buildWorkspaceState`（合并本地任务/设计、全局只读投影、Agent 树、配置诊断与工作区设置）。 |
| | `agent.ts` | 双作用域 Agent CRUD、5 表引用删除守卫、模板直用拦截（`assertWorkspaceGraphId` / `assertWorkspaceAgentId`）、实例句柄命名规则（`T001-dev` / `t001-dev`）。**v0.3.0 起 `name` 即 Slug ID**：`AGENT_SLUG_RE = /^[a-z0-9_]{1,48}$/`，`create` 校验（`agent/slug-invalid`）且真人强制 `human`，`save` 忽略 name 变更（不可变），重名转 `agent/slug-taken`(409)。 |
| | `workflow.ts` | 双作用域工作流 CRUD、草稿差量保存与乐观锁、发布预检与 Skill 清单核验、`export/import`、模板 instantiate（含血缘写入与 Skill 落盘）、预置导入与 `.piline/config/` Git 镜像导入。 |
| | `task-engine.ts` | 任务创建/启动/推进/收口/终止/暂停/恢复/归档、人工闸门裁决、`applyReworkDomain`、节点租约领取/完成/打回/阻塞、重启自愈 `reconcileTasks`、Task 目录管理、Task Note 校验、三层提示词拼接。 |
| | `session.ts` | 会话角色判定 `roleOfDb`、`requireTaskActorInDb`、`bindL2Domain`（含存活复用与就绪补派）、`subagent/start|end` 与 `agent/status` 回调（直写 `agent_sessions.status` / `last_active_at`）、按 `canonicalRoot` 隔离的 Agent 树构建 `buildAgentTreeFromContext`（直接读 `agent_sessions`，`listDescendants` 仅作校对补行）。 |
| | `interaction.ts` | 提问成组（v26）：`askUserDomain`（登记整组后立即返回回复正文清单，不弹宿主控件、不等待）、`answerBatchDomain`（面板整组一次入账，只压一条 `ask.answered`）、`answerBatchFromChatDomain`（提问的 Agent 在自己会话里入账，不派发）、`batchLabelOf`（组编号 T004-1）、`answerAskDomain`（单题兼容入口）、`expireAskDomain`、`notifyUserDomain`、`consult`/`consultReply`/`consultGet`、`runHumanGate`（只接受明确裁决）。 |
| | `skills-config.ts` | 四来源 Skill 扫描/统计/只读读取（frontmatter `name` 优先）、工作区 Skill 原子读写与引用删除守卫、项目提示词与任务列配置、安全任务目录浏览/系统打开、宿主 `catalog` 拉取、`.piline/config/` 原子导出。 |
| `src/host/transport/` | `routes.ts` | 10 条 HTTP JSON 路由 + `GET /api/piline/events/v2` SSE 推送。 |
| | `actions.ts` | 声明式 `GLOBAL`（11 个）与 `WORKSPACE`（43 个）Action 路由表，及供工具复用的 `createAgentStore` / `createGraphStore`。 |
| | `commands.ts` | 6 条 `/piline-*` 斜杠命令实现（含 `/piline-stop` 60 秒 `BoundedMap` 二次确认）。 |
| | `tools.ts` | 48 个原生工具表驱动注册、4 个协议 Skill 注册、6 条命令注册、5 个 DSH 事件 Hook 与诊断汇总 `buildDiagnostics`。 |
| `src/host/`（兼容层） | `config-files.ts`, `db.ts`, `lifecycle.ts`, `lock.ts`, `owned-skills.ts`, `paths.ts`, `routes.ts`, `tasks.ts`, `tools.ts`, `tree.ts` | 薄 re-export 兼容垫片，保持外部与既有测试的导入路径稳定；新代码应直接从对应分层目录导入。 |

### 2.3 `src/shared/` 模块地图

| 模块 | 单一职责 |
|---|---|
| `contracts.ts` | 全部双端共享类型（`WorkspaceState`、`TaskView`、`GraphView`、`AgentView` 等）、`TASK_COLUMN_IDS` / `TASK_REQUIRED_COLUMNS` 与只读白名单 `isReadonlyAction()`。 |
| `wf-validate.ts` | 工作流 DAG 合法性校验 `validateGraphDefinition`（唯一 Start/End、无环、可达性、节点指派、归属 Skill 冲突）、配置告警 `graphConfigWarnings` 及节点技能/模型解析辅助函数。 |
| `owned-skills.ts` | 归属 Skill 校验（名称正则、路径穿越检查、`SKILL.md` frontmatter 解析、保留名冲突、跨主人同名冲突）、目录上传解析 `skillFromUpload`、四来源筛选/搜索/排序/计数纯函数。 |
| `wf-coords.ts` | 工作流节点尺寸、拓扑分层 `wfFlowLevels`、行序与打回边弧度计算 `wfReworkBulge`、坐标归一化 `wfNormalizeCoords`。 |
| `canvas-fit.ts` | 任务详情画布自适应缩放居中 `fitCenter` 与分层自动排版 `taskFlowLayout`（支持横/纵向）。 |
| `diff-lines.ts` | 行级 LCS Diff（含前后缀裁剪与超 `DIFF_MAX_LINES=2000` 降级），用于提示词编辑对比。 |
| `time-format.ts` | 友好相对时间（`friendlyTime`）与绝对时间格式化。 |
| `l1-owner.ts` | 剥离 `shared:` 前缀并解析工作流默认 L1 负责人名称。 |
| `ui-format.ts` | 响应式断点 `taskBreakpoint`（`<520` narrow / `<=760` medium / wide）、元数据拼接与复数格式化。 |
| `task-view.ts` | 优先级颜色键（`p0`–`p4`）与任务表批量展开/收起状态纯函数。 |

### 2.4 `src/client/` 模块地图

| 目录 / 文件 | 模块清单与职责 |
|---|---|
| 顶层入口与工具 | `index.tsx`（插件注册、CSS 注入、主题/SSE 生命周期、8 项 DSH UI 契约接入）、`markdown.ts`（`marked` + `DOMPurify` 安全渲染）、`file-icons.ts`（由 `scripts/gen-file-icons.mjs` 生成的文件图标映射）、`env.d.ts`。 |
| `styles/`（6 份 CSS） | `tokens.css`（主题调色板与全局令牌）、`primitives.css`（表单/按钮/模态框/Markdown 原语）、`tasks.css`（任务工作台与详情抽屉）、`workflow.css`（DAG 画布与编辑器）、`agents-skills.css`（Agent 与 Skill 页）、`settings-gate.css`（设置与闸门）。 |
| `i18n/` | `index.tsx`：直引 `docs/i18n-dictionary-v1.json`，提供 `tr()`、`errText()`、`eventCodeLabel()`、`useLang()`、`LangButton`。 |
| `lib/` | `format.tsx`：状态/优先级徽章、相对时间文案、模型展示名等 UI 格式化器。 |
| `store/`（6 个） | `api.tsx`（`call` / `queryAction` / `postAction` / `skillAction` / `fetchCatalog`）、`piline-store.tsx`（多作用域缓存、`normalizeState`、`usePiline`、`BroadcastChannel`、`WS_TREE_CACHE`）、`sse.tsx`（SSE 连接、心跳与 45s 看门狗）、`theme.tsx`（局部主题 `auto/light/dark` 与 `PlRoot` 窄宽监听）、`prefs.tsx`（`localStorage` 持久化偏好）、`decision-bus.tsx`（单订阅者决策面板唤起总线）。 |
| `bridge/`（3 个） | `overlay.tsx`（`shell.overlay` 浮层宿主 `OverlayMount` 与面板级作用域 `OverlaySlot`）、`composer.tsx`（通过官方 `sessions.scope` + `conversation.input` 向输入框追加文本/引用 chip、预填启动指令）、`resource.tsx`（经 `sidebarRight.openResource` 打开文件、`uiWorkspace.openSession` 跳会话、剪贴板复制）。 |
| `components/`（10 个） | `Icons.tsx`、`Avatar.tsx`、`SlotGuard.tsx`（React ErrorBoundary）、`Modal.tsx`（`Modal`/`ConfirmButton`/`PromptDialog`/焦点陷阱）、`FormPrimitives.tsx`（`Field`/`Toast`/`LiveBadge`/`ThemeButton`/`FilterBar`/`EmptyState`/`SectionHead`）、`PromptEditor.tsx`（全屏 Markdown 提示词编辑器 + Diff 对比）、`AssetFields.tsx`（模型与 Skill 配置区；`showModels` 开关可只留 Skill，v0.3.0 起两处调用均关闭模型）、`SkillConfigDialog.tsx`（双栏引用/归属 Skill 配置弹框）、`ColumnOrderEditor.tsx`（任务表列显隐与排序）、`FlowCanvasCore.tsx`（任务与工作流共用 SVG/DOM 画布内核）。 |
| `features/`（7 大业务域 · 22 个文件） | `shells/`（`PanelShell`、`GlobalPanel`、`WorkspacePanel`）、`tasks/`（`TaskWorkspace`、`TasksView`、`TaskDetailDrawer`、`NewTaskDialog`、`WorkspaceFiles`）、`workflows/`（`WorkflowWorkspace`、`WorkflowEditor`、`WorkflowCanvas`、`WorkflowInspector`、`useWorkflowDraft`、`AgentPicker`）、`agents/`（`AgentPage`、`AgentCard`、`AgentProfile`、`AgentTree`）、`skills/`（`SkillsPage`）、`gate/`（`DecisionPanel`、`DecisionInbox`）、`settings/`（`WorkspaceSettingsPage`）。 |

---

## 3. 双库（工作区 v28 / 全局 v24）数据架构与迁移体系

PiLine 采用 **Global DB + Workspace DB 物理隔离** 的双 SQLite（`STRICT` 表 + `WAL` + `PRAGMA foreign_keys=ON`）架构。两库各自独立维护 `schema_migrations`，当前目标版本为 **Global v24 / Workspace v28**（`GLOBAL_SCHEMA_VERSION = 24`、`WORKSPACE_SCHEMA_VERSION = 28`）。

> **v19（v0.3.0）**：`019_agent_slug.sql` 是纯数据步——把两库 `agents.name` / `global_agents.name` 清洗为合法 Slug（`[a-z0-9_]{1,48}`，真人固定 `human`），并把同库多个真人收敛为一个（按引用数→创建时间保留，其余软删、活动指派列重定向）。迁移不新增表/索引/触发器，`agents.name` 自此即 Agent 的不可变 Slug ID，也是跨模板判重的唯一键。

> **v20（v0.4 M1/M2）**：全局库去真人（人工节点只落 `assignee_kind='human'` + 快照，`agent_id` 置空），`global_agents.name` / 角色派生全面 Slug 化。

> **v21（v0.4 M1）**：`021_graph_sessions.sql` 让**会话成为设计层一等实体**——两库各新增 `graph_sessions`（`key`/`name`/`kind ∈ agent|human|l1_owner`/`agent_id`，`UNIQUE(graph_version_id, key)`，不可变触发器），`node_assignments.session_key` 与运行时实例的 `session_key` 回填（`l1` 固定、真人会话恒 `human`）。会话是节点绑定的对象，Agent 是会话的属性。

> **v25（v0.4.3）**：`db/workspace/025_instance_model.sql` 为工作区运行时实例表（v28 已并入 `agent_sessions`）新增 `model TEXT NOT NULL DEFAULT ''`（存量回填自所属版本 `graph_sessions.model`；全局库无实例表，保持 v24）。新建任务两步向导允许按会话覆盖本次任务实例化后的模型（含显式清空回宿主默认），L1 启动与派发给 L2 均以实例模型为准并按宿主契约成对拆分 `provider` 与 `model`。

> **v26（v0.4.0）**：`db/workspace/026_ask_batches.sql` 为工作区 `human_asks` 新增 `batch_id TEXT NOT NULL DEFAULT ''`、`seq INTEGER NOT NULL DEFAULT 0`、`detail TEXT NOT NULL DEFAULT ''`（历史行回填 `batch_id = id`，`options_json` 历史字符串数组由读取方归一化）。提问按「同任务 + 同环节 + 同发问 Agent 实例的未答问题」成组，组编号形如 `T004-1`；全局库无该表，保持 v24。

> **v27（v0.4.0）**：`db/workspace/027_status_machine.sql` 把「暂停」升格为独立 Task 状态：`paused` 仅从 `running` 进入（`409 task/not-pausable`）；任务级 `blocked` 取消——旧 `blocked + status_reason='paused'` 行转 `paused` 并清空原因，其余旧 `blocked` 行降级为 `running`；归档改为只写 `archived_at` 标记、不改状态，只允许归档 `completed` / `terminated`。工作区 schema 版本升 27。

> **v28（v0.4.0）**：`db/workspace/028_session_merge.sql` 把 `agent_instances`（已合并）与旧 `agent_sessions` 绑定表合并为单表 `agent_sessions`——一行 = 任务里的一个会话（`role ∈ L1|L2`、`status ∈ planned|running|idle|closed|failed`、`parent_session_id` 成树、`UNIQUE(task_id, session_key)`）；`nodes` / `tasks` / `node_runs` / `task_events` / `task_artifacts` / `human_asks` / `agent_consults` / `task_notices` 的实例外键列统一改名 `*_session_id`，原 DSH 会话串保留在 `*_runtime_session_id`；L0 主对话不进表。迁移期把暂停任务里旧 active 绑定映射出的 `running` 会话校正为 `idle`（暂停任务不可能有在跑会话）。工作区 schema 版本升 28。

> **v29（v0.4.0）**：`db/workspace/029_agent_solo_sessions.sql` 为 `agent_sessions` 增加直接对话角色 `solo`：`task_id` 改可空（仅 solo 行可空），新增可空列 `global_agent_id`（共享 Agent 不复制到工作区时用它，与 `agent_id` 恰一非空），行级 CHECK 要求 solo 行 `task_id` / `parent_session_id` 必空、`is_task_owner=0`；新增两条部分索引 `ix_agent_sessions_solo` / `ix_agent_sessions_solo_global`。方案与验证见 `docs/design/agent-direct-chat.md`。工作区 schema 版本升 29。
>
> **v29 二轮（v0.4.0，2026-12-15）**：直接对话补齐思考强度与入口。无新迁移——按 Agent 记住的选择继续存 `workspace_settings`（`agent_chat_model.<agentRef>` / `agent_chat_effort.<agentRef>`）；模型目录 `/api/piline/catalog` 的每个模型新增可选的 `reasoning: { efforts: [{id,name}], defaultEffort? }`（取自宿主 `llm.resolveModelInfo`，没声明就不给字段）；新增只读动作 `agent.chat.preview`（对话抽屉的提示词与 Skills 预览，提示词与 `piline/project-context` 段共用 `soloPromptText()`）；任务页 Agent 树按 `state.agentChats` 补出与任务根并列的直接对话根行（不进 `agentTree` 数据）。详见 `docs/design/agent-direct-chat.md` §5。
>
> **v30（v0.4.0，2026-12-15）**：`db/workspace/030_session_archive.sql` 为 `agent_sessions` 增加可空 `archived_at INTEGER`（NULL = 未归档；正整数毫秒时间戳 = 已归档；CHECK 拒绝非法值）——**会话归档只是显示标记，不是状态**，不改 `status` 枚举、solo / L1 / L2 均可不限状态归档。新增写动作 `agent.session.archive` / `agent.session.unarchive`（入参 `{ id }` = `agent_sessions.id` 行 id；不改 status）；`state.agentTree` 每个节点（L1 / L2 / 嵌套子节点）与 `state.agentChats`、只读 `agent.chats` 都带出 `archivedAt`。Agent 树默认隐藏已归档行（L1 根归档隐藏整棵子树、L2 子归档只隐自身），筛选勾选「显示已归档」（树偏好 `showArchived`，默认 false）后恢复并可逐行取消归档；「最近对话」默认过滤已归档；筛选计数按当前生效范围。详见 `docs/design/agent-direct-chat.md` §6。工作区 schema 版本升 30。

### 3.1 双库数据域结构图

```d2
vars: {
  d2-config: {
    pad: 20
    layout-engine: elk
  }
}

grid-rows: 2
grid-gap: 14

global_db: Global DB · $DSH_PROFILE_DIR/.piline/db/global.db (13 表 · 9 索引 · 22 触发器) {
  style.border-radius: 10
  grid-columns: 3
  grid-gap: 12

  g_meta: 元数据与配置 (3 表)\nglobal_meta\nschema_migrations\nglobal_settings {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  g_design: 共享模板设计域 (8 表 · 同构)\nglobal_agents · global_agent_skills\nglobal_graphs · global_graph_versions\nglobal_graph_nodes · edges · assignments\nglobal_graph_sessions {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  g_skills: 规范化 Skill 包 (2 表 · v19)\nskill_packages (content_hash)\nskill_package_files (多文件正文) {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
}

workspace_db: Workspace DB · <workspace>/.piline/db/piline.db (24 表 · 37 索引 · 28 触发器) {
  style.border-radius: 10
  grid-columns: 3
  grid-gap: 12

  w_meta: 元数据与设置 (3 表)\nworkspace_meta (next_task_seq)\nschema_migrations\nworkspace_settings {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  w_agents: Agent 与 Skill 设计 (2 表)\nagents (+ origin_template_*)\nagent_skills {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  w_graphs: 工作流版本设计 (6 表)\ngraphs (+ origin_template_*)\ngraph_versions (draft_revision)\ngraph_nodes · graph_edges · node_assignments\ngraph_sessions {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  w_runtime: 任务执行图与产物 (5 表)\ntasks · nodes · node_edges\nnode_runs · task_artifacts {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  w_collab: 正交交互与统一事件 (4 表 · v19)\nhuman_asks · agent_consults\ntask_notices\ntask_events (单调 seq) {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
  w_ctrl: 自动化控制面 (4 表)\nagent_sessions (会话单一真身)\nnode_leases · dispatches (cause_id + dedupe_key)\nagent_tool_audit {
    width: 228
    style.border-radius: 8
    style.shadow: true
  }
}
```

### 3.2 两库表清单与职责边界

#### Global DB（`db/global/schema.sql`：13 表、9 个命名索引、22 个触发器）

| 数据域 | 表清单 | 职责与核心约束 |
|---|---|---|
| 元数据与配置（3） | `global_meta`、`schema_migrations`、`global_settings` | 单例实例元数据（`id=1`）、迁移版本号/校验和记录、全局 KV 设置（如 `builtin_presets` 已导入标记）。 |
| 共享模板设计（8） | `global_agents`、`global_agent_skills`、`global_graphs`、`global_graph_versions`、`global_graph_nodes`、`global_graph_edges`、`global_node_assignments`、`global_graph_sessions` | 跨工作区复用的模板资产。`ux_global_agents_name`（`WHERE deleted_at IS NULL`）保障活跃名唯一；`ux_global_gv_draft` 限制每图至多 1 份草稿；22 个触发器强制默认 L1 必须为机器 Agent、边不可出 End/入 Start、返工边必带 guard 与 `max_iterations >= 1`、指派类型匹配，以及**已发布版本全表（含全部列与增删改）不可变**。 |
| 规范化 Skill 包（2） | `skill_packages`、`skill_package_files` | v18 新增，由 `syncGlobalSkillPackages(tx)` 在迁移与模板写入时从 `owned_skills_json` 自动抽取并按 SHA-256 `content_hash` 幂等同步，避免重复大文本扫描。 |

#### Workspace DB（`db/workspace/schema.sql`：24 表、39 个命名索引、28 个触发器）

| 数据域 | 表清单 | 职责与核心约束 |
|---|---|---|
| 元数据与配置（3） | `workspace_meta`、`schema_migrations`、`workspace_settings` | 工作区标识、任务递增发号器 `next_task_seq`、迁移记录、工作区配置（`project_prompt`、`default_l1_agent`、`task_columns`，以及直接对话按 Agent 记住的选择 `agent_chat_model.<agentRef>` / `agent_chat_effort.<agentRef>`，`agentRef` = 工作区 Agent id 或 `shared:agent:<id>`）。 |
| 工作区设计（8） | `agents`、`agent_skills`、`graphs`、`graph_versions`、`graph_nodes`、`graph_edges`、`node_assignments`（含 `session_key`）、`graph_sessions` | 本工作区可执行的 Agent 与工作流定义。结构与 Global 8 表对称；v18 新增模板血缘列与 `draft_revision`，v21 新增 `graph_sessions`；28 个触发器除与全局对称的设计守卫外，还校验 `tasks.l1_agent_id` 必为机器 Agent、`tasks.graph_version_id` 必为已发布且归属同图、`nodes.assignee_agent_id` 类型匹配与 `node_edges` 同任务端点合法性。 |
| 任务运行时（5） | `tasks`、`nodes`、`node_edges`、`node_runs`、`task_artifacts` | 任务、运行时节点图、每次环节尝试与产物。创建任务时按工作流会话预生成 `agent_sessions` 行（L1 一行 + 每个 agent 会话一行；human 不建），节点通过 `assignee_session_id` 指向执行会话；`ux_run_active` 保证每节点至多 1 条 `running` 的 `node_runs`；`node_edges.current_iterations <= max_iterations` 兜底返工上限。 |
| 正交交互与统一事件（4） | `human_asks`、`agent_consults`、`task_notices`、`task_events` | v18 将旧 28 列宽表 `agent_messages` 拆分为 3 张语义正交表，合并旧 `events` + `task_revisions` 为统一 `task_events`（并删除无用表 `reminders`）。 |
| 自动化控制面（4） | `agent_sessions`、`node_leases`、`dispatches`、`agent_tool_audit` | **会话单一真身**：一行 = 一个会话（`role ∈ L1|L2|solo`、`status ∈ planned|running|idle|closed|failed`、`parent_session_id` 成树；任务行 `UNIQUE(task_id, session_key)`；L0 主对话不进表）；v30 增 `archived_at`（NULL / 正整数毫秒时间戳）作会话归档显示标记，不改 `status`（solo / L1 / L2 均可归档）。节点排他租约（`UNIQUE(node_id)`）、Outbox 派发队列（`UNIQUE(dedupe_key)`）、全量 `piline_*` 工具审计日志。 |

### 3.3 迁移引擎与 Pre-flight 老库修复（`src/host/core/migrator.ts`）

`ensureDatabase(dbPath, opts)` 同时驱动 Global 与 Workspace 两套迁移：

1. **全新建库**：检测 `*_meta` 表不存在时，在单条 `BEGIN IMMEDIATE` 事务内执行完整 `schema.sql`、写入对应库的目标版本（Global v24 / Workspace v28）、在 `schema_migrations` 登记 `000_schema_init` 及脚本 SHA-256 前 16 位，并按需执行 `seed.sql`（若无真人则种入 `Boss`）。
2. **存量升级前置安全**：
   - 若库版本大于插件目标版本，直接拒绝并关闭连接（防止旧版插件破坏新库）。
   - 对非内存库升级前调用 `backupWithRotation(db, dirname(dbPath), keep = 5)`，通过 `VACUUM INTO` 生成一致性热备并滚动清理超过 5 份的旧备份。
   - 临时关闭 `PRAGMA foreign_keys=OFF` 以支持 SQLite 表重建，并在 `finally` 中恢复。
3. **Pre-flight 老库修复（Global 专属 `preflightGlobal`）**：
   - 兼容早期仅含 `global_meta` + `global_settings` 的 2 表老库（v1）：直接应用完整 `schema.sql` 升至当前目标版本（Global v24 / Workspace v28）并随后补种 `seed.sql`。
   - 兼容历史漏列的中间版本（如缺失 `models_json` / `skills_json` / `owned_skills_json` 或 v15 缺失 `global_graph_nodes.sort_order`）：依据 `GLOBAL_COL_REPAIRS` 自动补列，并对 `sort_order` 按 `(node_role='start') DESC, layout_y, layout_x, rowid` 窗口函数回填。
   - 已有 `legacyGlobalStepApplied()` 跳过已由 Pre-flight 补齐的 `< 18` 步骤。
4. **单步原子提交与外键门禁**：按版本号递增逐个执行 `^\d+_.*\.sql$`；每个文件独占一个 `BEGIN IMMEDIATE` 事务，执行完 v18 全局迁移后自动跑 `syncGlobalSkillPackages(tx)`，登记 `schema_migrations` 与 `*_meta.schema_version`，**在 `COMMIT` 之前执行 `PRAGMA foreign_key_check`**——若存在任何外键违例或 SQL 异常，该步整事务回滚、连接安全关闭，库精确停留在 `k-1` 版本，修复后可幂等续跑至当前目标版本（Global v24 / Workspace v28）。

### 3.4 关键数据机制详解

- **草稿差量保存 + `draft_revision` 乐观锁（`saveDraftDiff`）**：
  - 旧版保存草稿会先全删 `graph_nodes` 再重建导致节点 `id` 漂移与未传 `ownedSkills` 丢失；v18 改为按 `key` 差量对比：存量节点 `UPDATE` 保留原 `id`（未传 `ownedSkills` 时原样继承 `owned_skills_json`），仅删除移除的节点、插入新增节点，边与指派按事务原子替换。
  - `graph_versions` / `global_graph_versions` 维护 `draft_revision`（初始 `1`，每次保存递增 `1`）；调用方传入 `expectedDraftRevision` 与库内不一致时立即抛出 `409 graph/conflict`。
- **模板血缘列（`origin_template_*`）**：
  - `instantiateWorkflowDomain` 与 `instantiateAgentDomain` 在把全局模板复制到工作区时，向 `graphs` 写入 `origin_template_id`、`origin_template_version`、`origin_synced_at`，向 `agents` 写入 `origin_template_id`、`origin_synced_at`（同名同类型复用时用 `COALESCE` 保留首次来源并刷新同步时间），并把归属 Skill 原子落盘至 `<项目根>/.agents/skills/<name>/`。
- **`dispatches` 因果 `dedupe_key`**：
  - `enqueueDispatch` 支持显式 `causeId`，写入 `dispatches.cause_id` 并拼入唯一键 `${taskId}:${nodeId||'-'}:${type}:${targetSessionId}:${causeId}`。
  - `nodeDispatchCause(tx, taskId, nodeId)` 计算 `iter:${maxIter+1}.rw:${reworks}`，使得同一节点在返工第 2 轮、第 3 轮重新就绪时拥有独立因果键，不会被第 1 轮已发送记录的 `INSERT OR IGNORE` 吞掉；同轮内重复补派则继续保持严格幂等。
  - 其余场景同理：`ask:${askId}`、`consult:${consultId}`、`collab:${runId||rev}`、`rev:${rev}`、`exit:${childId}:${ts}`。
- **正交交互三表与统一 `task_events`**：
  - `human_asks`：Agent 向人提问（`question`、`options_json`、`multi`、`status IN ('pending','answered','expired')`、`timeout_at`、`answer`），配 `ix_human_asks_timeout` 部分索引支撑 1.5s 周期的超时巡检。
  - `agent_consults`：同任务跨节点 Agent 咨询（`from_*` / `target_*` / `question` / `status IN ('pending','replied','unroutable')` / `reply_text`），配 `ix_agent_consults_route` 防重复挂起未答咨询。
  - `task_notices`：单向通知/上浮/汇报（`kind IN ('notify','escalate','report')`、`level IN ('info','warn','error')`、`title`、`body`）。
  - `task_events`：统一承载所有审计事件与任务修订序列，`recordRevision` 在事务内原子递增 `tasks.revision` 并写入同值 `seq`，`actor_kind` 严格约束为 `'agent'|'human'|'l0'|'engine'|'system'`（自动归一化旧值 `'ui' → 'human'`），`payload_json` 受 `CHECK(json_valid(payload_json))` 守护。

- **Task 状态（v27 / v0.4.0）**：5 态 `not_started` / `running` / `paused` / `completed` / `terminated`。暂停仅允许从 `running` 进入；暂停后 `pausePhase` 分两段显示——仍有 `running` 环节时为 `draining`（收尾中），否则 `paused`（已暂停）。归档只写 `archived_at`、不改 `status` / `outcome`，只允许 `completed` / `terminated`。任务级 `blocked` 已取消（打回超限降级为环节受阻 + `attention.rework_limit`）。`outcome`（success / cancel / abort）随完成记录。
- **Node 显示状态（v0.4 M1）**：库内仍 4 态 `not_started` / `running` / `blocked` / `completed`；读取视图派生 7 个 `displayStatus`：`not_started` / `ready` / `running` / `awaiting` / `blocked` / `completed` / `unexecuted`。规则：任务 `completed` / `terminated` 且环节未完成 → `unexecuted`；环节 `blocked` 且 `blocked_reason='human'` → `awaiting`（待确认）；`not_started` 且 `is_ready=1` → `ready`；`blocked`（非 human）保持 `blocked`；任务 `paused` 时，`not_started` / `ready` / `blocked` 再覆盖为 `paused`（已暂停），`running` / `awaiting` / `completed` 不被覆盖。节点执行会话列是 `nodes.assignee_session_id`（指向 `agent_sessions.id`），视图另给 `assigneeRuntimeSessionId` 供打开 DSH 会话。
- **关注标记（v0.4 M3）**：与状态正交的 `attention` 标记，按任务批量派生；任务页不再单设标记筛选，统一由「聚焦 · 待推进」承载（见下条），来源 5 个：`awaiting_confirm`（有待确认环节）、`needs_handling`（非人工受阻环节）、`ask_pending`（有待答提问）、`rework_limit`（打回超限且环节仍受阻）、`owner_unavailable`（负责人不可用事件 / 派活死信）。
- **任务页筛选栏（2026-12-15 Geeson 拍板）**：「状态」下拉多选 5 个任务状态（顶部「全选」；至少保留一个，取消最后一个不生效；全选时按钮只显示「状态」）＋「聚焦」三态按钮 `off | todo | focus`（代码内沿用 zen 命名）。两个控件联动：待办 ≡ 下拉恰好等于 {未开始, 进行中, 暂停中}，手改下拉成别的组合自动回「关」；待推进 = 只留带任一关注标记的任务，此时下拉保持原勾选但锁定，回「关」后恢复。控件 `StatusFilterMenu.tsx` / `ZenButton.tsx`，规则真身 `src/shared/task-filter.ts`；偏好只写 `statusSet` / `zenMode`，旧 `filter` / `attention` / `zen` 只在读入时迁移并经 `reconcileTaskFilter` 自洽归一。任务页另有「列表 / 看板」切换（`PipelineView.tsx`，代码内沿用 pipeline 命名）：空环节列折叠成 48px 窄槽，看板高度贴到底、列内各自滚动。
- **状态用词对齐枚举**：界面状态词必须属于枚举且一词一键。任务词 `task.status.*`（未开始 / 进行中 / 暂停中 / 已完成 / 已终止），环节词 `canvas.nodeStatus.*`，会话词 `agents.tree.st.*`（计划中 / 运行中 / 空闲 / 已完成 / 失败）。Host 任务视图的 `status` 仍输出旧名 `todo` / `done`：LEGACY 边界只在 `src/shared/status.ts`（`taskStatusOf()`），客户端其余地方一律用枚举值。
- **任务页看板卡片（2026-12-15 Geeson 定稿）**：字段固定，不读「显示」列设置（列设置只管列表视图）——第一行 编号（可复制）+ 标题（单行截断）；第二行 版本 / 优先级 / 模块（没值不占位，整行单行省略）；第三行 状态（`StatusCell`，含暂停分段等附加说明）+ 关注标记数 + 右对齐更新时间。不显示当前环节 / 进度条 / 负责人；负责人挪到环节列头（取法与列表 `leadOf` 同口径：`l1AgentId`，退回第一个有负责人的业务环节，逻辑在 `pipelineLayout.ts` 的 `leadIdOf` / `columnLeadIds`；同 L1 显示头像 + 名字，不同显示最多 3 个头像堆叠并在 `title` 列全部，空列与折叠窄槽不显示）。看板只接收列表筛选后的同一批任务。
- **Agent 树（v0.4 M4）**：直接读 `agent_sessions WHERE task_id IS NOT NULL`，以 `parent_session_id` 建树、根为任务的 L1（`parent_session_id IS NULL`）；默认只显示**未收口任务**（未开始 / 进行中 / 暂停中）的会话：任务状态取 `state.tasks`（经 `taskStatusOf`），不在任务表里的任务（已归档）的会话一律不显示，树数据自带的 `taskClosed` 只作退回；筛选下拉三项「全部 / 运行中 / 已完成」（已完成 = 会话 `closed` 含 `failed`，行文字仍显示「失败」），加勾选项「显示已完成任务的会话」（树偏好 `showClosed`，默认 false）；计数按当前生效范围算。**v30 会话归档**：每个树节点带 `archivedAt`（来自 `agent_sessions.archived_at`，solo 根行由 `state.agentChats` 补齐也带 `archivedAt` / `sessionRowId`）；未勾筛选「显示已归档」（树偏好 `showArchived`，默认 false）时归档行不显示：L1 根归档隐藏整棵子树、L2 子归档只隐自身，勾选后整棵恢复并按自身归档标记与 `showClosed` 决定；行尾悬停归档 / 取消归档按钮调 `agent.session.archive` / `agent.session.unarchive`，已归档行弱化并带「已归档」小标；「最近对话」默认过滤已归档；计数（`全部 (n)` 等）按当前生效范围。规则真身 `features/agents/treeFilter.ts`。另提供根节点排序（按标题 / 按最近活跃，默认最近活跃，记入树偏好 `sort`，逻辑在 `features/agents/treeSort.ts`）；树状态取自会话枚举 `planned` / `running` / `idle` / `closed` / `failed`（任务已关闭时统一 `closed`，会话 `failed` 保留；筛选「已完成」= `closed` + `failed`）。不再有内存 `dshActivity`、`nodesByInst`、`leaseBySession`；`listDescendants` 仅作校对补行（快照有而表里无 `session_id` 的会话补一行 L2，查不到的保持，D19-A）。

### 3.5 `db/verify.mjs` 五维自动化门禁

`node db/verify.mjs` 是数据库层的硬门禁，每次改 Schema 或迁移都必须全绿通过：

| 维度 | 校验内容 | 核心断言 |
|---|---|---|
| **Dim 1：双路径 Schema 等价** | 将真实历史快照（Workspace `v1`/`v15`/`v17`/`v26` 含旧表业务数据；Global `v1(2表)`/`v10`/`v15(缺sort_order)`/`v17` 含重名与归属 Skill）经真实 `ensureDatabase` 升至当前版本（Workspace v28 / Global v24），与全新 `schema.sql` 逐表/逐列/逐索引签名/逐触发器比对。 | 结构 100% 等价 + v17→v18 业务数据无损迁移 + `foreign_key_check` 零违例 + `integrity_check = ok`。 |
| **Dim 2：双库对称性与反向探针** | 在 Global 与 Workspace 两库上执行反向非法写入（重名活跃 Agent、人类作默认 L1、指派类型不匹配、越界边、缺 guard 返工边、修改/删除已发布版本任意表、非法枚举/JSON）。 | 所有非法 SQL 必须被 `CHECK` / `UNIQUE` / `TRIGGER` 明确拒绝。 |
| **Dim 3：零重复 B-Tree 索引** | 遍历 Global（13 表）与 Workspace（24 表）的 `PRAGMA index_list` + `PRAGMA index_info` + 部分索引 `WHERE` 规范化签名。 | 任何表不允许存在列序与过滤条件相同的重复索引（v18 已清除全部 13 组冗余索引）。 |
| **Dim 4：热查询 `EXPLAIN QUERY PLAN` 守卫** | 对 7 条核心高频 SQL（`ix_human_asks_timeout`、`ix_agent_consults_route`、`ix_dispatches_due`、`ix_agent_sessions_task`、`ux_ai_session`、`ix_node_edges_incoming`、`ix_tasks_active`）跑 `EXPLAIN QUERY PLAN`。 | 必须命中预期索引、禁止意外全表 `SCAN`，排序查询禁止 `USE TEMP B-TREE FOR ORDER BY`。 |
| **Dim 5：单步回滚与 Rework 多轮 Outbox 探针** | 5a：向 `017_owned_skills.sql` 注入错误 SQL，验证 v15→当前版本在第 17 步失败后精确回滚至 16（无残留列），恢复脚本后幂等续跑至当前版本且等价；5b：对同节点连续调用 `enqueueDispatch` 模拟第 1/2/3 轮返工与同轮重入。 | 单步回滚干净可续跑；同轮重入返回 `duplicate`，第 2/3 轮均 `enqueued` 且 `cause_id` 完整留存。 |

---

## 4. Host 后端四层架构详解

### 4.1 四层职责与薄门面

```text
DSH Runtime / Browser HTTP / Agent Tools / Slash Commands
                         │
                         ▼
   transport/   routes.ts · actions.ts · commands.ts · tools.ts   （协议解析、角色校验、错误映射，零 SQL）
                         │
                         ▼
   service.ts   PilineService（薄门面 / 组合根：绑定 WorkspaceContext 与副作用钩子）
                         │
                         ▼
   domain/      task-engine · workflow · agent · session · interaction · skills-config · state
                         │                                        （业务规则、事务边界、派发编排）
                         ▼
   repo/        design-repo · task-repo · collab-repo             （参数化 SQL、批量水合、单表/聚合读写）
                         │
                         ▼
   core/        store-manager · db · migrator · lock · paths · change-bus · errors
```

### 4.2 请求、Tool 与 Hook 生命周期

1. **插件启动（`src/host/plugin.ts`）**：声明 `inject = ['connection', 'workspaceRegistry', 'subagents', 'agents', 'systemPrompt']`。在 `ctx.effect` 中依次注册：
   - `registerRoutes(ctx, service)`：10 条 HTTP JSON 路由（`ctx.connection.fetch.register`）+ 1 条 SSE 路由（`ctx.webServer.register`）；
   - `registerAutomation(ctx, service)`：挂接 `runtime`、注册 4 个协议 Skill、6 条斜杠命令、5 个事件 Hook、启动 `createDispatcher(service)` 定时巡检、注册 48 个原生工具；
   - `registerProjectPromptSection(ctx, service)`：注册 `piline/project-context` 系统提示词片段。
   - 任一步失败即逆序 dispose 已注册项；插件停用时释放调度器、关闭 SSE 监听、关闭全部 SQLite 连接并逆序释放目录文件锁。
2. **HTTP 路由（`src/host/transport/routes.ts`）**：
   - `GET`：`/api/piline/state`、`/api/piline/catalog`、`/api/piline/global/state`、`/api/piline/global`、`/api/piline/global/export`、`/api/piline/export`、`/api/piline/events/v2`（SSE）。
   - `POST`：`/api/piline/global/import`、`/api/piline/import`、`/api/piline/global/action`、`/api/piline/action`。
   - 统一包装 `{ ok: true, data, rev? }` 或 `{ ok: false, error: { code, message } }`；只有非只读写动作才调用 `service.noteChange()` 并回传递增 `rev`。
3. **DSH 事件 Hook（`src/host/transport/tools.ts` + `src/host/domain/session.ts`）**：
   - `subagent/provider-added`：发现支持 `prepareContinuable` 的 provider 后缓存为 `runtime.continuableProvider`。
   - `subagent/start`：记录 `dshChildren` 与运行态；若该子会话在所属工作区 `agent_sessions` 中还没有 `session_id` 行，补一行 L2（`session_key` 为空，不占工作流会话键），供 Agent 树直接读表展示。
   - `subagent/end`：经 `classifyRunEnd(stopReason)` 区分正常回合结束（`completed`/`max-tokens` → `idle`）与异常/主动退出（`failed`/`closed`），直接更新 `agent_sessions.status` / `last_active_at` / `closed_at`。L1 是顶层会话，其 end 事件只更新会话状态，**不改 Task 状态**。若 L2 结束：**不再向 L1 入队 `agent.exited`**（v0.4.0 消息机制）；L2 正常回合停下而它名下环节仍为 `running` 时，引擎给**同一个 L2 会话**入队带 `resume:true` 的 `node.ready`（最多 2 次，按 `task_events.node.resume` 计数），仍停则 `blockNodeForHuman` 标受阻并写通知。
   - `agent/status`：按 DSH 上报直接写 `agent_sessions.status`（`running` → `running`，其余 → `idle`）并刷新 `last_active_at`，经 1000ms 防抖推送 `noteChange()`，避免高频状态抖动刷爆 SSE。
   - `tools/result`：兜底审计任意以 `piline_` 开头的工具调用，通过 `auditSeen`（`BoundedMap(2000)`）按 `callId` 去重，确保不漏记也不双记。

### 4.3 `StoreManager` + 不可变 `WorkspaceContext` 并发隔离

- **键空间归一化**：`StoreManager` 用 `canonicalPath(ws.path)`（`realpathSync` 兜底 `resolve`）作为 `stores` 与 `locks` 的 Map 键，规避符号链接与路径大小写造成的双开。
- **目录级原子锁（`src/host/core/lock.ts`）**：打开全局库或工作区库前调用 `acquireLock(dataDir)`——先写 `.piline.lock.<pid>.<uuid>.tmp` 再 `linkSync` 到 `piline.lock`，彻底消除 `O_CREAT|O_EXCL` 后写内容前的 0 字节竞态窗口；检测到持有进程已死时，经独立 `.piline.lock.reclaim` 互斥并二次校验 `ino` + `token` 后 rename-then-unlink 安全回收。
- **会话路由**：`resolveWorkspace(ctx, sessionId)` 先查 `ctx.workspaceRegistry.list()` 的 `sessionIds` 命中，再回查已打开工作区库的 `agent_sessions` 绑定表；找不到抛出 `404 workspace/session`（无工作区抛 `503 workspace/none`）。
- **冻结上下文**：`storeManager.contextFor(store, sessionId)` 返回 `Object.freeze({ db, workspaceId, workspace, globalDb, sessionId, canonicalRoot, store })`。`runTaskDomain`、`askUserDomain`、`instantiateWorkflowDomain` 等含 `await` 的异步域函数全程只读参数 `wctx`，即使暂停期间另一个工作区穿插请求并移动了 `service._lastCtx`，恢复后仍精确写回原工作区库。
- **打开即自愈与镜像冷启**：`openWorkspaceDomain` 首次打开工作区库时自动执行 `reconcileTasks(db)`（修复重启中断造成的上游已完成但下游未就绪节点）与 `bootstrapConfigImportDomain`（当工作区库为空且 `.piline/config/{agents,workflows}/*.json` 存在时自动导入 Git 追踪的配置镜像）。

### 4.4 `state()` 批量查询防 N+1

`buildWorkspaceState(wctx, view)`（`src/host/domain/state.ts`）委托 `loadWorkspaceSnapshot(wctx.db)`（`src/host/repo/task-repo.ts`）以**固定常数次 SQL**（约 10–14 条全量查询，与任务数和节点数无关）一次性拉取 `tasks`、`nodes`、`node_edges`、`agent_sessions`（会话单一真身，含全部 L1/L2 会话行）、`node_leases`、`agent_consults`、`task_notices`、`task_events`、`human_asks` 与 `workspace_settings`，随后在内存通过 `Map` / `groupCapped` 按 `taskId` 聚合装配（每任务截断最近 5 条 consult / 8 条 notice / 5 条 event / 8 条决策记录），并合并 `sharedAgentsProjection` / `sharedGraphsProjection`。`tests/integration/wave2-architecture.test.mjs` 对「15 任务 × 4 节点」强制断言 `db.prepare` 总调用次数 `<= 25`。

### 4.5 `ChangeBus` + SSE 推送与异步 Outbox

- **`ChangeBus`（`src/host/core/change-bus.ts`）**：单调递增整数 `revision`。每次状态变更后调用 `noteChange()` 通知所有 SSE 订阅者下发 `data: {"rev": N}\n\n`。
- **SSE 端点（`/api/piline/events/v2`）**：要求 `auth: 'required'`、仅允许 `GET`，建连即发首帧当前 `rev`，默认每 15s（可配 `PILINE_SSE_PING_MS`）发 `{ t: 'heartbeat', rev }` 保活；断开或插件关闭时完整清理定时器与监听器。
- **Outbox 调度器（`src/host/dispatch.ts`）**：默认每 1500ms（`PILINE_DISPATCH_INTERVAL_MS`）单飞（`sweeping` 防重入）执行两项巡检：
  1. `sweepExpiredAsks`：按 `ix_human_asks_timeout` 批量扫描超期未答提问，置 `expired` 并写入 `escalate` 提醒（收件箱仍允许迟答补发 `ask.answered`）。
  2. `sweepOnce`：按 `ix_dispatches_due` 取最多 10 条到期 `pending` 派发，构造 `protocol: 'piline/1'` 信封经 `runtime.subagents.sendMessage` 投递（默认超时 8s）；失败按线性退避 `BASE_BACKOFF_MS * attempts` 重试，达到 `MAX_ATTEMPTS`（默认 5）置 `dead`。

### 4.6 四来源 Skill 与三层提示词机制

#### 四来源 Skill 模型（`src/host/domain/skills-config.ts` + `src/shared/owned-skills.ts`）

| 代号 | 名称 | 实体位置 | 关键规则 |
|---|---|---|---|
| **A** | 系统 Skills | `~/.agents/skills`、`~/.dsh/skills`、`$DSH_BUNDLED_SKILL_DIR` | 宿主 `user-agents` / `user-dsh` / `bundled` 清单；4 个协议 Skill 不出现在统计页但属于保留名，归属 Skill 禁止撞名。 |
| **B** | 工作区 Skills | `<项目根>/.agents/skills`、`<项目根>/.dsh/skills`（`findProjectRoot` 向上找 `.git`） | 与 A 同名时双条并列并标 `shadowed: 'by-workspace' | 'by-system'`；`piline_skill_save` 采用「临时目录写入 + 原子 `rename` 切换」防半写。 |
| **C** | Pi 节点 Skills | 节点 `owned_skills_json`（全局存全文并同步至 `skill_packages`；工作区只存 `[{ name }]` 指向磁盘） | 工作区同名目录存在时合并标签到 B 条目；目录缺失标 `missing: true`。 |
| **D** | Pi Agent Skills | Agent `owned_skills_json`（同上双形态） | 统一通过 `walkSkillBases` / `findSkillDirIn` **以 `SKILL.md` frontmatter 的 `name` 为唯一规范名寻址**，目录名不一致也能准确读取与删除。 |

> 发布工作流与启动任务前，分别经 `publishSkillsCheck` 与 `assertTaskSkillsAvailableDomain` 向宿主 `ctx.skills.list({ cwd })` 核验所有非保留、非内嵌 Skill 存在性；宿主清单不可用时 fail-closed 抛 `503 skills/catalog-unavailable`。

#### 三层提示词机制（`src/host/prompt-section.ts` + `src/host/domain/task-engine.ts`）

1. **Layer 1 · `## 项目提示词`**：存 `workspace_settings['project_prompt']`（UTF-16 计长上限 `131072` 字符，全空白即清除，非空原样保留不 trim）。设置页编辑入口自 v0.3.0 起暂时关闭，层本身与 `workspace.prompt.*` 接口保留。
2. **Layer 2 · `## Agent 提示词`**：取绑定 `agents.base_prompt`。
3. **Layer 3 · `## 环节提示词` / `## 任务说明与环节协议`**：取当前 `nodes.prompt`（或 L1/L2 启动派工任务正文 + 协作协议）。

运行时通过两条通道一致拼装：
- DSH 每次组装会话 System Prompt 时，`piline/project-context`（`order: 4000`, `interpolate: false`）按 `session.header.cwd` 匹配已打开工作区，对主会话注入 Layer 1，对已绑定 `agent_sessions` 的 L1/L2 会话依次追加 Layer 2 与 Layer 3。
- **直接对话（`role='solo'`）没有环节层**：同一段按 solo 行解析出 Agent，注入 Layer 1 + Layer 2 + 一段 `## 直接对话` 说明，由 `soloPromptText()` 一处拼装；对话抽屉的只读预览动作 `agent.chat.preview` 复用同一函数，保证「预览说一套、实际注一套」不会发生。
- L1 启动（`runTaskDomain`）、L2 绑定（`bindL2Domain`）、节点领取快照（`node_runs.prompt_snapshot`）与设置页预览（`workspace.prompt.preview`）全部复用 `promptLayers()` 同一拼接函数。

**L1 是顶层会话（v0.4.0，`src/host/domain/l1-session.ts`）**：`piline_run` 不再派生子代理，而是在 L0 所在工作区经宿主 `sessionController` 新建一个会话 → `rename` 为「任务号 标题」→ 有模型则 `selectModel` → 把派工单作为第一条消息 `prompt` 进去。绑定行 `agent_sessions.parent_session_id` 为 NULL 即表示顶层形态。由此带来三处通道变化：

| 通道 | 顶层 L1 | L2（仍是 L1 名下的子代理） |
|---|---|---|
| 引擎派发（`sweepOnce`） | `sessionController.prompt`（会话不在线时宿主先唤醒） | `subagents.sendMessage`，发送方取该任务 L1 自己的在线 Agent（不在线先 `resolveAgent`） |
| 终止任务 | `sessionController.cancel`，**不归档**（人要回看最终状态） | `subagents.interrupt` |
| 任务完成（End 完成） | 自动 `workspaceController.archiveSession`，会话保留可找回 | — |

Agent 运行树里顶层 L1 作为根展示（根 = 该任务的 L1 会话；L0 不进表、不进树）。树直接读 `agent_sessions`，不再拼内存活动态或租约。宿主不提供 `sessionController` 时 `piline_run` 如实返回 `l1Pending`，不伪造会话。

**引擎把 L1 当工人，不当中介（v0.4.0 Pi Agent 消息机制，`src/host/domain/l2-spawn.ts`）**：`dispatchForTargets` 只把 L1 **自己环节**的 `node.ready`（含 S/E 的 `task.nearing-end`）发给 L1。指派给其他 Agent 的环节若执行者没有在线会话，由巡检 `sweepSpawnL2` 代为派生 L2——挂在 L1 的会话树下（L2 仍属 L1 名下）、绑定实例、用与 `dispatchForTargets` 同一份 `nodeReadyPayload` 直接派活；进程内 `inFlight` 集合保证幂等。受阻、人机环节交付、指派失效、询问路由失败一律**不叫醒 L1**，改为 `escalateNotice` 写通知并由插件页卡片承接。被打回的原因不再经 L1 转述，而是以 `payload.rework`（`reworkReason` / `reworkIteration` / `reworkedAt`）随被打回环节自己的 `node.ready` 走——取自该节点的 `task.rework` 事件，必须在事件落库之后读取。

### 4.7 48 个原生工具与角色门禁（`src/host/transport/tools.ts`）

所有工具通过声明式注册函数 `tool(...)` / `wfTool(...)` / `agTool(...)` 统一管控：
- **可见性与执行双重门禁**：非 L0 工具注册时通过 `{ when: visibleFor(...roles) }` 在宿主工具目录层隐藏；含 L0 角色的工具在 `execute()` 入口再次校验 `service.roleOf(sid).role`，越权抛 `403 actor/role`。L1/L2 调用任务工具经 `requireTaskActorInDb` 额外校验会话活跃、已绑任务、禁止跨任务访问（`403 actor/task`）。
- **审计与变更通知**：每次调用无论成败都经 `auditWrite` 记入 `agent_tool_audit`；带 `write: true` 的工具成功后自动触发 `service.noteChange()`。

| 分组 | 数量 | 允许角色 | 工具清单 |
|---|---|---|---|
| **任务启停与查询（L0 管理面）** | 7 | `L0`（其中 `task_list`/`agent_tree` 兼 `L1`） | `piline_run`、`piline_task_list`、`piline_agent_tree`、`piline_pause`、`piline_resume`、`piline_stop`、`piline_task_archive` |
| **任务执行与节点状态机** | 13 | `L1` / `L2`（其中 `node_rework` 仅 `L1`） | `piline_task_get`、`piline_task_update`、`piline_task_dir`、`piline_node_claim`、`piline_node_complete`、`piline_node_block`、`piline_node_rework`、`piline_note`、`piline_artifact_put`、`piline_artifact_list`、`piline_consult`、`piline_consult_reply`、`piline_consult_get` |
| **L1 调度与人机交互** | 5 | `L1`（`ask_user`/`ask_answer`/`notify_user` 兼 `L2`） | `piline_agent_bind`、`piline_human_gate`、`piline_ask_user`、`piline_ask_answer`、`piline_notify_user` |
| **模板实例化、Skill 与项目提示词** | 6 | `L0` | `piline_workflow_instantiate`、`piline_agent_instantiate`、`piline_skill_save`、`piline_skill_delete`、`piline_workspace_prompt_get`、`piline_workspace_prompt_update` |
| **双作用域工作流 CRUD（`wfTool`）** | 11 | `L0`（`scope=workspace\|global`） | `piline_workflow_list`、`get`、`create`、`update`、`draft`、`publish`、`validate`、`delete`、`clone`、`import`、`export` |
| **双作用域 Agent CRUD（`agTool`）** | 6 | `L0`（`scope=workspace\|global`） | `piline_agent_list`、`get`、`create`、`update`、`delete`、`validate` |

---

## 5. Client 前端组件化架构详解

### 5.1 Classic TSX 与单次 `require('react')` 包装（`scripts/build.mjs`）

DSH Web 宿主通过 `window.__ModuleLoader__.load({ id, factory(require) { ... } })` 同步加载插件客户端脚本，且加载器的 `require()` 仅提供宿主共享包（`react`），任何残留的相对路径 `require('./...')` 都会直接导致面板白屏。

`scripts/build.mjs` 为此设计了三层保障：
1. **Classic JSX 运行时**：`jsx: 'transform'`、`jsxFactory: 'React.createElement'`、`jsxFragment: 'React.Fragment'`，避免引入 `react/jsx-runtime` 额外依赖。
2. **`single-host-react` esbuild 插件**：banner 在工厂顶层执行一次 `var __hostReact = require('react');`，插件拦截所有 `import React from 'react'` 映射到 `module.exports = __hostReact`，保证全 Bundle 仅向宿主请求一次 `'react'`，与宿主共享同一 React 实例与 Hooks 调度器。
3. **资源内联与执行态守卫**：`esbuild` 将全部 `.ts`/`.tsx`、6 份 `.css`（`loader: { '.css': 'text' }`）、`docs/i18n-dictionary-v1.json`、`marked` 与 `DOMPurify` 全量内联至 `lib/client.js`；`tests/client/client-bundle.test.mjs` 在隔离沙箱中真实执行 `lib/client.js` 的工厂函数，强制断言 `asked === ['react']` 且零相对路径 `require`。

### 5.2 6 份独立 CSS 令牌与局部主题

`src/client/index.tsx` 按固定顺序拼接 6 份样式并在 `ctx.effect` 中注入 `<style data-piline="plugin">`（卸载时自动移除）：

| 样式文件 | 覆盖范围 |
|---|---|
| `styles/tokens.css` | `[data-pl-theme="light"\|"dark"]` 局部调色板（覆写 `--dsw-alias-*` 语义色）、间距/圆角/字号（`--pl-font-micro` 至 `--pl-font-2xl`）/优先级色/动效变量、`.pl-root` 与 `.pl-overlay-host` 根布局、`prefers-reduced-motion` 规则。 |
| `styles/primitives.css` | 按钮、输入框、下拉框、Combobox、模态框、Toast、Markdown 正文、提示词编辑器等通用原语。 |
| `styles/tasks.css` | 任务工具栏、待决策收件箱、表格与子节点行、窄宽卡片、Zen 模式、Agent 树侧栏、详情抽屉、任务工作空间文件树。 |
| `styles/workflow.css` | 任务实例画布、工作流画廊与只读预览、交互式 DAG 编辑器、Agent 选择器。 |
| `styles/agents-skills.css` | Agent 卡片/编辑页、模型 Chip、Skill 配置弹窗、只读 Skill 统计页（固定两行简介省略、无缩放描边选中态、右侧固定预览窗）。 |
| `styles/settings-gate.css` | 工作区/全局设置页、待决策卡片（轻询问 / 重决策）、逐题作答弹框与全局决策面板。 |

**局部主题与响应式机制（`src/client/store/theme.tsx`、`src/client/bridge/overlay.tsx`）**：
- 插件主题完全局部化（`auto` 跟随系统 `matchMedia` / `light` / `dark`，存于 `localStorage['piline.theme']`），从不写入宿主主题配置，只落在 `.pl-root` 与 `.pl-overlay-host` 两个自有根的 `data-pl-theme` 属性上。
- `PlRoot` 通过 `ResizeObserver` 实测自身宽度（`< 620px` 自动加 `.narrow` 类），不假设所在宿主面板位置；`OverlaySlot` 读取宿主 `.pl-root` 的 `getBoundingClientRect()` 写入 `--pl-ov-l/t/w/h` CSS 变量，使弹窗与遮罩被精准约束在 PiLine 面板内而不遮挡左侧对话区。

### 5.3 双语国际化（`src/client/i18n/index.tsx`）

- 直接 `import I18N_DICT from '../../../docs/i18n-dictionary-v1.json'` 作为唯一字典正本（`tests/client/i18n.test.mjs` 守卫 Client 必须直引正本且 `zh`/`en` 键完全对齐）。
- `tr(keyOrZh, vars?)` 同时支持键名与中文源串反查，支持 `{name}` 占位符替换；`errText(error, code?)` 将 Host 错误码（如 `version/published`、`graph/assignment`、`task/closed`）映射为本地化提示，未命中则透传 Host 原文。
- `useLang()` 订阅模块级 `langStore`，点击 `LangButton` 切换后所有已挂载的面板与浮层即时重渲染并同步根元素 `lang` 属性（持久化于 `localStorage['piline.lang']`）。

### 5.4 读写分离、状态缓存与三层 SSE 同步

| 通道 / 模块 | 职责与数据流 |
|---|---|
| `queryAction(scope, type, payload, sid)` | 纯只读动作（如 `skills.stats`、`skill.read`、`task.dir`、`workspace.prompt.preview`），直接返回 `{ ok, data }`，**绝不触碰 `cache`、不采纳 `rev`、不发 `BroadcastChannel`**。 |
| `postAction(scope, type, payload, sid)` | 写动作主通道：成功后通过 `normalizeState` 保护数组字段完整性写入对应作用域缓存（`workspace` / `global` / `globalDesign`），调用 `adoptRevision(res.rev)` 避免自身 SSE 回环重拉，随后触发同页订阅与 `BroadcastChannel('piline:changed')` 跨页签广播。 |
| `skillAction(...)` | Skill 磁盘文件读写通道，避免把目录操作返回值覆盖主面板快照；仅在写动作时采纳 `rev`。 |
| `fetchCatalog(sessionId)` | 拉取宿主 LLM Provider/Model 与 Skill 目录，内置 30s TTL 缓存与并发请求去重。 |
| `startSse()`（`store/sse.tsx`） | 全页共享一条 `EventSource('/api/piline/events/v2')`，具备三层兜底：① 浏览器原生断线重连；② Host 15s 心跳帧续命；③ 客户端 5s 周期看门狗检测超过 45s 无帧（半开连接）自动重建并在首次 `onopen` 补拉漏写；另监听 `document.visibilitychange` 切回前台时静默刷新。 |
| `piline-store.tsx` | `usePiline(scope, sessionId)` 订阅快照，通过递增 `reqToken` 消除并发请求乱序覆盖；内含 `WS_TREE_CACHE`（上限 50 的 LRU `BoundedMap`）缓存任务目录树。 |

### 5.5 公共组件库与 7 大业务域

- **10 个公共组件（`src/client/components/`）**：统一承载图标（`Icons`）、头像与进度条（`Avatar`）、错误边界（`SlotGuard`）、无障碍焦点弹窗与二次确认按钮（`Modal`）、通用表单/工具条/状态徽章（`FormPrimitives`）、全屏提示词 Markdown+Diff 编辑器（`PromptEditor`）、模型/Skill 资产选择器（`AssetFields`）、双栏 Skill 配置弹框（`SkillConfigDialog`）、任务表列顺序编辑器（`ColumnOrderEditor`）与工作流/任务通用画布引擎（`FlowCanvasCore`）。
- **7 大业务域（`src/client/features/`）**：
  1. **`shells/`**：`PanelShell` 统一顶栏/Toast/并发变更提醒条/浮层出口；`GlobalPanel`（4 页签：工作流/Agent/Skills/设置）；`WorkspacePanel`（5 页签：任务/工作流/Agent/Skills/设置 + 待决策角标）。
  2. **`tasks/`**：`TaskWorkspace`（任务表与可拖拽宽度的 `AgentTree` 分栏）、 `TasksView`（窄宽自适应卡片/宽屏分组表/列配置）、`TaskDetailDrawer`（三页签 B/C/D：实例画布、产出文件树 `WorkspaceFiles`、时间线与 Note）、`NewTaskDialog`。
  3. **`workflows/`**：`WorkflowWorkspace`（左目录 + 右预览/编辑；工作区只列自有工作流，入口固定「空白创建 / 模板创建 / 导入」；模板创建是两步弹框——选模板后就地展开引入清单「1 个工作流 + n 个 Agent」，按 slug 排除已存在与真人）、`WorkflowEditor`（含全屏模式与草稿脏检查）、`useWorkflowDraft`（草稿状态机、客户端预校验 `wfValidate` 与 `expectedDraftRevision` 提交）、`WorkflowCanvas`、`WorkflowInspector`、`AgentPicker`。
  4. **`agents/`**：`AgentPage`（只列工作区自有 Agent，入口固定「空白创建 → 模板创建」，模板创建弹框选全局 Agent 模板后复制；不再显示全局分组、不再新建真人）、`AgentCard`（副标题显示 slug）、`AgentProfile`（新建/编辑/复制模板/归属 Skill；「Slug ID」输入框新建可填、编辑只读、真人固定 `human`；真人可改名与头像但不可删除）、`AgentTree`（各任务 L1→L2 会话树、planned/running/idle/done 四态筛选与「计划中」按钮、会话跳转）。
  5. **`skills/`**：`SkillsPage`（SS/WS 共用的只读四来源 Skill 统计与右侧固定预览窗，工作区路由失败时全局页自动降级回全局引用）。
  6. **`gate/`**：`GateGuide`（对话输入框上方待办闸门提示条）、`GateCardBody`（对话流 `piline_gate` 卡片正文）、`DecisionPanel`（订阅 `decisionBus` 的统一弹框：人工环节裁决，或一组提问逐题作答、最后一次确认提交）、`DecisionInbox`（任务页顶部提醒卡：只写任务/环节/Agent/时间，不展示题目；重决策卡带警示色发光边缘）。
  7. **`settings/`**：`WorkspaceSettingsPage`（偏好 / 外观 / 概览三分区：默认 L1 负责人、任务表列序、主题语言、`.piline/config/` 导入导出、任务目录总览与数据库信息）。项目提示词分区自 v0.3.0 起暂时关闭，`PromptSection` 实现与三层预览保留未挂载。

### 5.6 8 项 DSH 客户端 UI 接入契约（`src/client/index.tsx`）

插件通过 `inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'theme', 'uiWorkspace', 'layout']` 向宿主注册以下 8 个扩展点（其中 6 个为 `ctx.slots` 插槽，另加右侧栏 Tab 类型与 ActionCard 正文）：

| # | 接入通道 | 标识 / Key | 挂载组件与职责 |
|---|---|---|---|
| 1 | `ctx.slots` | `sidebar.panellist` (`id: 'piline'`, `order: 20`) | 左侧主导航栏 PiLine 图标入口。 |
| 2 | `ctx.slots` | `main` (`key: 'piline'`) | 左侧入口打开的主内容区，经 `SlotGuard` 包裹渲染 `GlobalPanel`（全局模板管理台）。 |
| 3 | `ctx.sidebarRightTabs` | `id: 'piline.workspace'` (`kind: 'pilineWorkspace'`, `keepMounted: true`) | 注册右侧边栏 PiLine 标签页类型及引导卡（guide）。 |
| 4 | `ctx.slots` | `sidebar.right.pane.tab` (`key: 'piline.workspace'`) | 右侧边栏内容区，经 `SlotGuard` 包裹渲染 `WorkspacePanel`（工作区任务面板）。 |
| 5 | `ctx.slots` | `sidebar.right.pane.tab.title` (`key: 'piline.workspace'`) | 右侧边栏标签页标题（图标 + `PiLine`）。 |
| 6 | `ctx.slots` | `shell.overlay` (`id: 'piline.overlay'`) | 顶层全局浮层挂载点（`OverlayMount`），统一承载抽屉、模态框与全屏编辑器。 |

---

### 5.7 会话：设计层一等实体（v0.4）

**会话是实体、Agent 与默认模型都是会话的属性**。`graph_sessions`（`key`/`name`/`kind ∈ agent|human|l1_owner`/`agent_id`/`model`）挂在图版本上；`node_assignments.session_key` 把每个 normal 节点绑到一个会话，任务实例化按会话派生 `agent_sessions` 行（`session_key` 随行）——一行 = 任务里的一个会话；同 Agent 的多个会话在运行时是**独立会话行**，互不共享上下文与并行额度。

- **稳定 key 规则**（`design-repo.sessionKeyOf`，与 `021` 迁移逐字对应）：`s_` + `agent_id` 剥 `clone:agent:` 前缀、小写去非 `[a-z0-9]`、取前 8 位；同图撞名追加 `_2/_3`。`l1` 与 `human` 是两个保留 key：`l1`（任务负责人会话）固定存在、不可删；`human` 全库唯一（真人会话）。
- **保存契约（红线 R14）**：`graph.save` 传 `sessions` 数组即整体替换（客户端编辑器始终随保存提交）；不传则 Host 按指派自动重生成——会覆盖用户自定义会话，因此客户端**禁止**回退到不传 `sessions` 的旧路径。
- **编辑器（M3）**：节点面板会话字段会话优先——选已有会话即绑定（Agent 只读显示「复用 XX」）；「＋ 新建会话」经 AgentPicker 选 Agent 后自动建会话（同 Agent 第 N 个默认名 = 显示名 + 空格 + 序号）；检查器底部会话管理区支持改名（即时同步所有引用节点）与删除保护（被引用或 `l1` 不可删）。
- **模板复制**：`workflow.instantiate` 复制会话集合（`replaceGraphSessions`）并把节点 `session_key` 原样带回，跨模板判重仍以 Agent Slug 为准。

- **默认模型归属（v24 / M10）**：模型只存在于会话（`graph_sessions.model`，单值 `provider/model`），Agent 与节点上不再有模型字段（v24 迁移删除了 `agents.model`、`agents.models_json`、`graph_nodes.models_json`）。会话 `model` 为空表示**沿用宿主默认**（Agent / 全局默认），UI 显示「沿用 Agent」。运行时：L1 启动与节点派发都按「节点所属会话」取模型，同 Agent 的多个会话可各自配不同模型。
- **任务级会话模型覆盖（v25 / v0.4.3）**：新建任务采用两步向导（基本信息 → 会话模型），第 2 步基于工作流已发布版本的 `publishedSessions` 预填默认模型，允许逐会话改选或显式清空，并固化至 `agent_sessions.model`（行存在时以会话值为准，不再回退工作流默认）。运行时经 `splitProviderModel` 成对拆出 `provider` 与 `model`：L1 通过 `startActivation.agentOptions: { provider, model }` 生效，L2 通过 `node.ready`（`modelProvider`/`modelId`）与 `piline_task_get`（`sessions` 清单）交由 L1 成对传给 `subagent({ provider, model })`。
- **提问成组与一次性提交（v26 / v0.4.0）**：`piline_ask_user` 不再弹宿主提问控件也不再阻塞——它把整组题登记入库并立即返回 `listText`，Agent 把清单原样作为回复正文输出后结束回合（不等待、不向 L1/L0 转述）；用户在该 Agent 的会话里直接回复，Agent 用 `piline_ask_answer` 一次入账整组答案并回一行 `receipt`。插件页「待决策」卡片（A2 轻询问 / B2 重决策）只写来源，点开后逐题作答，**每题都有答案才能一次确认**，引擎把整组答案作为一条 `ask.answered` 派发给提问的 Agent 让它继续。聊天侧闸门控件与 `piline_gate` ActionCard（B1）已删除。
- **编辑器分工**：Node Edit 不再有模型块；Workflow Edit 的会话区是**只读表格**（头像 + Agent Name + Agent ID + 默认模型），改名 / 删除 / 配模型都在「管理会话」弹框里完成。

## 6. 二次开发极速修改指南（“改什么去哪里”）

| # | 常见需求变更 | 首选修改文件（1–3 个） | 必跑验证命令 |
|---|---|---|---|
| 1 | **新增任务字段**（如增加标签/截止时间） | ① `db/workspace/schema.sql` + 新增量迁移 `db/workspace/019_*.sql`（并升 `migrator.ts` 版本号）<br>② `src/shared/contracts.ts`（`TaskView`）+ `src/host/repo/task-repo.ts`（水合查询）<br>③ `src/host/domain/task-engine.ts`（`TASK_EDITABLE_FIELDS` / `pickTaskPatch` / `createTaskRowDomain`） | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node db/verify.mjs`<br>`node --test tests/integration/service.test.mjs tests/integration/wt-task-table.test.mjs` |
| 2 | **新增或修改会话（graph_sessions）** | ① 数据层：`src/host/repo/design-repo.ts`（`sessionKeyOf`/`replaceGraphSessions`/`autoGraphSessions`，key 规则与 `db/*/021_graph_sessions.sql` 逐字同步）<br>② 编辑器：`src/client/features/workflows/useWorkflowDraft.tsx`（草稿 `sessions` 与保存路径）+ `WorkflowInspector.tsx`（会话只读表与节点会话字段）+ `SessionManageModal.tsx`（改名 / 删除 / 会话默认模型）<br>③ 保存契约：`graph.save` 必须随 `sessions` 提交，见 AGENTS.md R14 | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/integration/wf-l1-owner.test.mjs tests/client/v030-session-ui.test.mjs` |
| 3 | **新增工作流校验规则** | ① `src/shared/wf-validate.ts`（`validateGraphDefinition` / `graphConfigWarnings`，Host 与 Client 共用）<br>② 如需前端草稿即时标红，同步检查 `src/client/features/workflows/useWorkflowDraft.tsx`（`wfValidate`）<br>③ 如需库层兜底，更新 `db/{global,workspace}/schema.sql` 约束或触发器 | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/integration/shared.test.mjs tests/integration/graph-partial-update.test.mjs` |
| 4 | **新增原生 Tool** | ① `src/host/domain/*.ts`（实现领域方法，接收不可变 `WorkspaceContext`）<br>② `src/host/service.ts`（在 `PilineService` 暴露薄委托方法）<br>③ `src/host/transport/tools.ts`（在 `runtimeSpecs` / `wfTool` / `agTool` 追加声明，严禁在 `tools.ts` 写 `.prepare(`） | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/integration/tools-scope.test.mjs tests/integration/tool-schema-items.test.mjs tests/integration/wave2-architecture.test.mjs` |
| 5 | **新增 HTTP 路由或 Action** | ① `src/host/transport/actions.ts`（在 `WORKSPACE` 或 `GLOBAL` 路由表登记）或 `src/host/transport/routes.ts`（新 HTTP 端点）<br>② 若为**只读 Action**，必须在 `src/shared/contracts.ts` 的 `READONLY_*_ACTIONS` 登记，避免误推 SSE `rev`<br>③ 前端在 `src/client/store/api.tsx` 或目标 feature 中通过 `queryAction` / `postAction` 调用 | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/integration/routes.test.mjs tests/integration/service.test.mjs` |
| 6 | **新增数据库迁移** | ① 同步更新 `db/workspace/schema.sql`（和/或 `db/global/schema.sql`）目标终态<br>② 新增编号脚本 `db/{workspace,global}/019_<name>.sql`（适配 `PRAGMA foreign_keys=OFF` 与增量升级）<br>③ 更新 `src/host/core/migrator.ts` 的 `*_SCHEMA_VERSION` 常量，并同步 `db/verify.mjs` 的表/索引/触发器计数与 EQP 探针 | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node db/verify.mjs`<br>`node --test tests/integration/db.test.mjs tests/integration/lifecycle.test.mjs` |
| 7 | **新增前端页面或弹窗** | ① 在 `src/client/features/<域>/` 新建组件（浮层类统一使用 `Modal` + `PanelShell` 的 `overlays` 或 `OverlaySlot`）<br>② 在 `src/client/features/shells/WorkspacePanel.tsx` 或 `GlobalPanel.tsx` 挂载页签/浮层<br>③ 补充样式至对应 `src/client/styles/*.css` 与文案至 `docs/i18n-dictionary-v1.json` | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/client/client-bundle.test.mjs tests/client/i18n.test.mjs` |
| 8 | **修改主题、字号或样式** | ① 主题色/字号/间距令牌：`src/client/styles/tokens.css`<br>② 对应业务域样式：`primitives.css` / `tasks.css` / `workflow.css` / `agents-skills.css` / `settings-gate.css`<br>③ 切记受排版守卫约束（字体与行高规则见 `tests/client/typography.test.mjs`） | `node scripts/build.mjs`<br>`node --test tests/client/typography.test.mjs tests/client/client-bundle.test.mjs` |
| 9 | **修改或新增双语文案** | ① 编辑唯一字典正本 `docs/i18n-dictionary-v1.json`（`zh` 与 `en` 必须成对增删，用户可见文案统一使用 `Skill`/`Skills` 而非中文「技能」）<br>② 在前端通过 `tr('key', vars)` 引用；若新增 Host 错误码映射，更新 `src/client/i18n/index.tsx` 的 `ERROR_CODE_KEY` | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/client/i18n.test.mjs tests/client/client-bundle.test.mjs` |
| 10 | **修改 Skill 扫描或校验规则** | ① 纯校验与筛选规则：`src/shared/owned-skills.ts`（双端共享）<br>② 磁盘扫描（A/B 来源）、frontmatter 寻址与原子读写：`src/host/domain/skills-config.ts`<br>③ 发布/启动存在性核验：`src/host/domain/workflow.ts`（`publishSkillsCheck`）与 `src/host/domain/task-engine.ts`（`assertTaskSkillsAvailableDomain`） | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/integration/owned-skills.test.mjs tests/integration/skill-read.test.mjs tests/integration/skills-stats.test.mjs tests/integration/wave2-architecture.test.mjs` |
| 11 | **修改任务目录命名或 Git 忽略规则** | ① `.piline/.gitignore` 内容与工作区数据路径：`src/host/core/paths.ts`（`WORKSPACE_GITIGNORE_CONTENT`、`ensureWorkspaceDataDir`）<br>② 任务子目录命名（`<YYMMDD>-T<三位>`）、`.piline-task.json` 与仓库 `.gitignore` 自动追加：`src/host/domain/task-engine.ts`（`ensureTaskDirIgnored`、`ensureTaskDir`）<br>③ 安全路径校验与列表遍历过滤：`src/host/domain/skills-config.ts`（`resolveSafeTaskPath`、`taskDirListingDomain`） | `npx tsc --noEmit`<br>`node scripts/build.mjs`<br>`node --test tests/integration/paths.test.mjs tests/integration/task-dir.test.mjs tests/integration/config-files.test.mjs` |

---

## 7. 构建与四道开发门禁

每次改动完成后，必须依次通过以下**四道开发门禁**（其中测试与数据库门禁运行的是 `lib/` 构建产物，因此务必在 `node scripts/build.mjs` 之后执行）：

| 门禁 | 标准命令 | 验证目标 |
|---|---|---|
| **门禁 1：类型检查** | `npx tsc --noEmit` | 校验全部 `src/**/*.ts` 与 `src/**/*.tsx` 的 TypeScript 类型与 JSON 导入完整性。 |
| **门禁 2：全量构建** | `node scripts/build.mjs` | 清空并重建 `lib/`：逐文件编译 `src/shared/**`、`src/host/**`、`src/entry.ts`（→ `lib/index.js`），并以 `single-host-react` 打包 `src/client/index.tsx`（→ `lib/client.js`）。 |
| **门禁 3：自动化测试套件** | `node --test tests/*/*.test.mjs` | 执行全仓 106 个 `*.test.mjs` 测试文件、676 个用例（涵盖协议 R1–R8、双库迁移、并发隔离、N+1 守卫、Client Bundle 沙箱执行、i18n 字典对齐、排版守卫与端到端流程）。 |
| **门禁 4：数据库五维门禁** | `node db/verify.mjs` | 验证双路径 Schema 等价、双库触发器对称性反向探针、零重复索引、7 条热查询 EQP 索引命中、单步迁移回滚与 Rework 多轮 Outbox 因果幂等。 |

> **运行时说明**：
> - 本项目依赖 Node.js 内置的 `node:sqlite`（Node 22.5+）。若本机默认 `node` 版本过低，可通过 `package.json` 提供的 `npm run test` / `npm run verify`（借由 `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE"` 使用 DSH 内置运行时）执行同等门禁。
> - 修改 `assets/file-icons/*.svg` 后，需先执行 `node scripts/gen-file-icons.mjs` 重新生成 `src/client/file-icons.ts`，再跑四道门禁。
> - `lib/` 与源码一同提交入仓；安装到运行中的 DSH Desktop 后，客户端或 Host 变更需刷新页面或重启 DSH 使新构建生效。

### 延伸参考

- 归属 Skill、模板复制与四来源统计详细规格：[docs/DETAIL.md](DETAIL.md)
- 自动化控制面与派发协议：[docs/automation-protocol.md](automation-protocol.md)
- 运行时协作协议（RP v1）：[docs/runtime-protocol-v1.md](runtime-protocol-v1.md)
- 数据库结构摘要：[db/README.md](../db/README.md)
