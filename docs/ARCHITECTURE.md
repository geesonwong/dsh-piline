# dsh-piline 架构正典（Architecture）

> 适用：T015「整体代码量压缩重构」后的代码线（2026-12-16）。**工作区 SQLite schema v31 / 全局 v24**。
> 这是唯一一份架构正本；`AGENTS.md` 只放开发入口与硬约束，不重复本文明细。
> 读法：**先看 §1 的硬边界 → 在 §2 找到你要改的模块 → 用 §4/§5 的「改什么去哪里」落手 → 按 §6 的门禁交付。**

## 1. 总览与硬边界

### 1.1 分层与依赖方向

| 层 | 位置 | 能做 | 不能做（自动守卫会红） |
|---|---|---|---|
| 共享契约 | `src/shared/**` | 双端共用纯 TS：状态词表、契约、校验、几何、时间、动作入参规格 | 不得 import `host/**` 或 `client/**`；零 Node/DOM 依赖 |
| 核心底座 | `src/host/core/**` | SQLite 连接/事务、迁移、锁、路径、错误、ChangeBus、WorkspaceContext | 不得 import repo/domain/transport；**允许 `.prepare(`**（db.ts / migrator.ts / store-manager.ts） |
| 数据访问 | `src/host/repo/**` | **全仓除 core 外唯一允许 `.prepare(` 的地方**：全部 SQL、行映射、批量水合 | 不得 import domain/transport/根模块（repo 不得向上） |
| 领域规则 | `src/host/domain/**` | 业务规则、状态机、提示词拼装、事务编排；收 `WorkspaceContext`/`tx` | **禁 `.prepare(`**；不直接 `process.env` 之外的 I/O 约定照旧（任务目录除外） |
| 接入层 | `src/host/transport/**` | 48 原生工具、62 条 action 路由、6 条命令、HTTP/SSE 路由；只解析参数与委托 | **禁 `.prepare(`**；不得直接写 SQL |
| 组合根 | `src/host/service.ts` + `plugin.ts` | 装配 StoreManager/ChangeBus/注册路由工具；`PilineService` 薄门面 | 不得写业务规则或 SQL（原 1 处 `.prepare(` 已收口） |
| 调度与提示 | `src/host/dispatch.ts`、`prompt-section.ts` | outbox 巡检 sweep、三层提示词注入（只调 repo/domain） | 禁 `.prepare(` |
| 前端 | `src/client/**` | Classic React TSX 一文件一模块、6 份 CSS、store/bridge/features | 不 import `src/host/**`；只 import `src/shared/**` |

**自动守卫（新增/修改后必跑；反向探针见各测试头注释）**

- `tests/integration/import-graph.test.mjs` — `src` 相对 import 图 **SCC>1 = 0**；`repo` 不向上 import；`core` 不 import repo/domain/transport；`: any` ≤1891、`as any` ≤28 棘轮。
- `tests/integration/sql-boundary.test.mjs` — `.prepare(` 只出现在 `src/host/repo/**` 与 `src/host/core/**`（其它 0）。
- `tests/integration/action-contracts.test.mjs` + `action-validation.test.mjs` — 62 条 action 路由全部在共享契约表有 payload 规格；47 条写路由入口校验（缺必填/错类型 → `action/invalid` 400）。
- `tests/client/failure-visibility.test.mjs`、`tests/client/refresh-granularity.test.mjs` — 空 catch 0、客户端错误进诊断、SSE 按 scope 刷新。
- `tests/integration/wave2-architecture.test.mjs` — state() 批量水合 ≤25 次 prepare 等既有守卫继续有效。

### 1.2 不再回头的约定

1. **SQL 只住 repo（加 core 三件底座豁免）**：业务查询一律 `src/host/repo/*-repo.ts`；`repo/sql-types.ts` 定义 `SqlDb`（连接/事务入参）与 `SqlRow`（动态行别名，语义=any，集中在这一处）。domain 需要新查询 → 在 repo 加函数。
2. **依赖单向、无环**：`core → repo → domain → transport ← service/plugin`；`dispatch.ts` 只做巡检，原语（`enqueueDispatch`/`recordRevision`/`normalizeActorKind`）在 `repo/dispatch-repo.ts`；任务列/提示层原语在 `domain/task-layout.ts`，不再从 `task-engine.ts` 借。
3. **不可变 `WorkspaceContext`**：跨 `await` 的库访问必须用 `wctx.db`（或传入 `tx`），禁 `this.db`/模块级可变状态；多工作区并发不串库。
4. **事务 + Outbox 因果幂等**：写操作在 `withImmediateTx(db, tx => …)` 内完成状态变更、`task_events`（seq=revision）与 `dispatches`（`dedupe_key` 含 `cause_id`）入队；失败重试/死信/ask 过期由 `dispatch.ts` 的 1.5s 巡检驱动。
5. **双库同构**：全局模板库（`global.db` v24，13 表）与工作区库（`piline.db` v31，24 表）设计表同构，`repo/design-repo.ts` 用 `SCOPE_TABLES['global'|'workspace']` 一套逻辑；全局资产只读模板，实例化才落工作区并写 `origin_template_*`。
6. **双端唯一契约**：视图/枚举在 `src/shared/contracts.ts` + `status.ts`；action 入参规格在 `src/shared/action-contracts.ts`（`ACTION_PAYLOAD_SCHEMAS`，host 入口和类型都用它）；任何类型/常量不在 host/client 各写一份。会话 key 生成只有 `shared/contracts.ts` 的 `sessionKeyOf`/`sessionKeyBase` 一份（`client/lib/format.tsx` 的 `graphSessionKeyOf` 是转调，`host/repo/design-repo.ts` 是再导出）。
7. **前端公共交互单点（T015）**：点外关闭只用 `client/store/piline-store.tsx` 的 `useOutsideClose`；元素尺寸观察（ResizeObserver + window resize 回退）只用 `useResize`；外部 store 订阅只用 `useStoreSync`。新代码不得再手写 `addEventListener('pointerdown'…)`/`typeof ResizeObserver`/`listeners.add(fn)+force` 那一套。

## 2. 代码地图（在哪找代码）

### 2.1 `src/host/core/`（7 文件）— 底座

| 文件 | 职责 |
|---|---|
| `db.ts` | `openDatabase`（WAL + foreign_keys=ON + busy_timeout）、`withImmediateTx`、`insertRow`、`readSchemaVersion`、备份；`db.prepare` 原语 |
| `migrator.ts` | 双库独立迁移引擎 `ensureDatabase`、preflight 老库修复、`GLOBAL_SCHEMA_VERSION=24` / `WORKSPACE_SCHEMA_VERSION=31`、自动热备轮换 |
| `store-manager.ts` | 多工作区连接/锁池、`WorkspaceContext` 不可变快照、`resolveWorkspace` 路由 |
| `paths.ts` | Profile/工作区数据目录、canonicalPath、老路径收编、`openGlobalDatabase`/`openWorkspaceDatabase` 薄封装 |
| `lock.ts` | 目录锁 `acquireLock` + inode/token 双校验的僵死锁回收 |
| `change-bus.ts` | `noteChange(scopes?)` 版本号递增 + 订阅；`lastChangeMeta.scopes` 供 SSE 帧 |
| `errors.ts` | `PilineError(code,message,status)`、`mustGet`、`assertCond` |

### 2.2 `src/host/repo/`（14 文件）— 唯一 SQL 归属地

| 文件 | 职责（导出） |
|---|---|
| `design-repo.ts` | 双作用域设计表：agents/graphs/graph_versions/nodes/edges/assignments/sessions 的读写、草稿差量保存、导出、`SCOPE_TABLES` |
| `task-repo.ts` | `loadWorkspaceSnapshot`（O(1) 批量水合）、`loadScopedTaskState`、`resolveTaskRef`、`insertArtifact`、`batchOrderOf`/`withBatchLabels` |
| `task-engine-repo.ts` | 任务/节点执行期查询与写入（node_runs、node_edges、node_leases、own/rework 计数等） |
| `workflow-repo.ts` | 工作流域 SQL（保存/发布/重放/回滚/引用检查） |
| `agent-repo.ts` | Agent 域 SQL（增删改查、引用检查、模板血缘） |
| `session-repo.ts` | agent_sessions 行读写、会话树/绑定/状态回写 |
| `interaction-repo.ts` | human_asks / agent_consults / task_notices 的读写 |
| `skills-repo.ts` | Agent 技能/归属技能/Skill 统计/配置读取所需 SQL |
| `l2-spawn-repo.ts` | L2 派生与崩溃恢复所需 SQL |
| `prompt-repo.ts` | 提示词注入所需的只读查询（会话绑定、Agent 行、当前节点 prompt） |
| `dispatch-repo.ts` | **outbox 写入与事件修订号**：`enqueueDispatch`、`recordRevision`、`normalizeActorKind` + dispatches 行操作 |
| `collab-repo.ts` | 人机协作与设置 KV：任务事件/通知/咨询/设置读写、`insertToolAudit` |
| `agent-chat-repo.ts` | Agent 直接对话（solo）的会话行、模型/强度记忆 KV |
| `sql-types.ts` | `SqlDb`、`SqlStatement`、`SqlRow`（=any 的动态行边界别名） |

### 2.3 `src/host/domain/`（12 文件）— 规则（禁 SQL）

| 文件 | 职责 |
|---|---|
| `task-engine.ts` | 任务/节点执行引擎（约 800 行）：创建、运行、领取、完成、打回/返工、阻塞/解除、暂停/恢复、终止、归档、自愈 `reconcileTasks`、技能预检、提示拼装入口 |
| `task-layout.ts` | 任务列定义、提示层标题常量、任务目录根与 `assertInsideTaskDir`、`normalizeTaskColumns`、`promptLayers`、`withSep`（被 task-engine 再导出兼容） |
| `workflow.ts` | 工作流 CRUD/草稿保存/发布预检与发布/导出导入/模板实例化/配置镜像导入 |
| `agent.ts` | 双作用域 Agent CRUD、引用删除守卫、模板直用拦截、实例句柄命名 |
| `session.ts` | 会话角色判定/鉴权 `requireTaskActorInDb`、`bindL2Domain`、subagent/agent 回调、Agent 树 `buildAgentTreeFromContext` |
| `interaction.ts` | 提问成组（ask/batch answer/expire）、告知、咨询、人工裁决 `runHumanGate`、`answerBatchFromChatDomain` |
| `skills-config.ts` | 四来源 Skill 扫描/统计/读取、工作区 Skill 原子保存/删除守卫、项目提示词/任务列配置、任务目录浏览/系统打开 |
| `l1-session.ts` | 顶层 L1 会话的打开/续发/归档/取消与 `liveAgentOfSession`；`canOpenTopLevelL1`、`isTopLevelL1` |
| `l2-spawn.ts` | 子代理派生、崩溃恢复 `recoverCrashedL2`、`sweepSpawnL2` |
| `agent-chat.ts` | Agent 直接对话（solo）：`startAgentChatDomain`、模型/强度解析、聊天列表与预览 |
| `dispatch-message.ts` | 派工单正文格式：人读在上、机读 `envelope` 在下 |
| `state.ts` | `buildWorkspaceState`：把 workspace snapshot + shared 投影 + agent 树组装为 state（只读） |

### 2.4 `src/host/transport/`（4 文件）+ 根模块 — 接入与装配

| 文件 | 职责 |
|---|---|
| `actions.ts` | `GLOBAL`（11 条）/ `WORKSPACE`（51 条）action 路由表、`dispatchGlobalAction`/`dispatchWorkspaceAction`（写路由先 `validateActionPayload`）、`createAgentStore`/`createGraphStore` |
| `tools.ts` | 48 个原生工具（表驱动 + 角色门禁 `when`）、4 个协议 Skill、6 条命令、5 个 Hook、`buildDiagnostics`（含 `clientErrors`）、`registerAutomation` |
| `commands.ts` | 6 条 `/piline-*` 斜杠命令（/piline-run、tasks、workflows、pause、resume、stop） |
| `routes.ts` | 10 条 JSON 路由 + `/api/piline/events/v2` SSE（帧 `{rev, scopes?}`，无 scopes 时客户端回退全量）；写 `writeOk` 按 scope 推 `['workspace']` 或 `['global','globalDesign']`；请求体可选 `clientErrors` |
| `src/host/service.ts` | `PilineService` 组合根/薄门面（StoreManager + State + ChangeBus + runtime），`noteChange(scopes)`→ChangeBus |
| `src/host/plugin.ts` | DSH `inject`/`apply` 入口，装配 routes/automation/prompt-section 并做 disposer 回滚 |
| `src/host/prompt-section.ts` | `piline/project-context` 系统提示注入（order 4000）：项目提示词 + Agent 提示词 + 任务/环节协议 |
| `src/host/skills.ts` | 4 个内建协议 Skill 原文（piline / piline-l1 / piline-node / piline-lifecycle） |
| `src/host/dispatch.ts` | Outbox 巡检：`sweepOnce`、`sweepExpiredAsks`、派工投递/L1 死信 owner.unavailable、`createDispatcher`（1.5s，unref）；再导出 repo 原语 |
| `src/host/routes.ts`、`tools.ts` | 1 行兼容 re-export（供旧测试路径）；**新代码直接 import `transport/*`** |

### 2.5 `src/shared/`（15 文件）— 双端唯一真身

| 文件 | 职责 |
|---|---|
| `contracts.ts` | 核心视图/枚举类型（Task/Node/Graph/Agent/Session 等）、`READONLY_WORKSPACE_ACTIONS`(13)/`READONLY_GLOBAL_ACTIONS`(2)、`isReadonlyAction`；会话 key 唯一真源 `sessionKeyOf`/`sessionKeyBase`（T015） |
| `action-contracts.ts` | 62 条 action 的 payload 规格表 + `validateActionPayload`、`ActionPayload`/`ActionBody` 类型 |
| `status.ts` | 任务/节点/会话状态词表、显示状态派生 `deriveNodeDisplayStatus`、`LEGACY_TASK_VIEW_STATUS`（旧 UI 名唯一映射）、标签 |
| `wf-validate.ts` | 工作流 DAG 校验 `validateGraphDefinition`、配置告警、节点技能/模型解析 |
| `wf-coords.ts` / `canvas-fit.ts` | 工作流节点坐标布局/弧线；任务画布自适应与排版 |
| `owned-skills.ts` | 归属 Skill 校验/上传解析/四来源筛选/统计 |
| `l1-owner.ts` | L1 归属与节点 Agent 解析（`l1OwnerOf`/`resolveNodeAgent`） |
| `task-filter.ts` | 任务筛选/zen 模式/状态集规范 |
| `task-view.ts` | 任务列 cell 视图常量（`PRIORITY_COLOR_KEYS` 等） |
| `ask-batch.ts` | 提问选项解析/组编号（`parseStoredOptions`、`batchLabel` 类纯逻辑） |
| `bounded-map.ts` | 全仓唯一 `BoundedMap`（host change-bus 与 client store 共用） |
| `diff-lines.ts` | 行级 diff 纯函数 |
| `time-format.ts` / `ui-format.ts` | 时间格式化/相对时间；`pad2`/`metaJoin`/`pluralText`/断点 |

### 2.6 `src/client/`（65 TS/TSX + 6 CSS）— 一个概念一个模块

| 目录 | 文件与职责 |
|---|---|
| `index.tsx` | 65 行入口：注册 DSH slots、自动打开侧栏、挂载 Workspace/Global 面板 |
| `store/` | `store-core.ts`（scope 缓存 `cache`/`cacheFor`、`selectRefreshTargets`、change 帧、`BoundedMap` 再导出）；`piline-store.tsx`（`usePiline`/`usePilineState`/`load`/`refreshLoadedScopes`；三个单点 hook：点外关闭 `useOutsideClose`、尺寸观察 `useResize`、外部 store 订阅 `useStoreSync`）；`sse.tsx`（EventSource + watchdog + rev）；`api.tsx`（`call`/`queryAction`/`postAction` 读写分离）；`client-errors.ts`（错误环形缓冲 → 随写 action body.clientErrors 上报）；`prefs.tsx`（本地偏好）；`theme.tsx`；`decision-bus.tsx` |
| `bridge/` | `autoOpen.ts`（自动打开侧栏状态）、`composer.tsx`（输入框/启动任务）、`overlay.tsx`（overlay slot 适配）、`resource.tsx`（`openAgentSession` 跳会话） |
| `components/` | `FormKit`（编辑面字段：Field/TextInput/TextArea/Select/SearchPick/Chips/RowList/Section…）、`FormPrimitives`（Field 已并入 FormKit；保留 FilterBar/EmptyState/SectionHead/LiveBadge/ThemeButton/Toast）、`Modal`（含 ConfirmButton/PromptDialog）、`FlowCanvasCore`、`PromptEditor`、`SkillConfigDialog`、`AssetFields`、`ColumnOrderEditor`、`Avatar`、`Icons`、`icon-base`、`TaskCells`、`SlotGuard` |
| `features/tasks/` | `TaskWorkspace`（左树右主区/拖动分隔）、`TasksView`、`PipelineView`、`pipelineLayout`、`TaskDetailDrawer`、`NewTaskDialog`、`StatusFilterMenu`、`WorkspaceFiles`、`ZenButton` |
| `features/workflows/` | `WorkflowWorkspace`（库+模板+导入导出+编辑器切换）、`WorkflowEditor`、`WorkflowCanvas`、`WorkflowInspector`、`useWorkflowDraft`、`SessionManageModal`（会话行/名称/模型选择器）、`AgentPicker` |
| `features/agents/` | `AgentPage`、`AgentProfile`、`AgentCard`、`AgentTree`、`AgentChat`、`agentChatLogic`、`treeFilter`、`treeSort` |
| `features/gate/` | `DecisionPanel`（待决策统一弹框）、`DecisionInbox`（提醒卡/卡片派生） |
| `features/skills/` / `features/settings/` | `SkillsPage`（四来源统计/筛选/预览）；`WorkspaceSettingsPage`（任务列/项目设置等） |
| `features/shells/` | `PanelShell`（外壳/页签/toast）、`WorkspacePanel`（5 tab + 任务抽屉）、`GlobalPanel`（全局模板/Agent） |
| `lib/` | `format.tsx`（显示格式化/状态徽章/任务排序等；`graphSessionKeyOf` 薄转调 `shared` 的 `sessionKeyOf`）、`task-format.ts`（任务展示纯函数） |
| `i18n/index.tsx` | `tr()`/`useLang`；字典正本 `docs/i18n-dictionary-v1.json`（构建期内联，**zh/en 成对**） |
| `styles/` | 6 份：`tokens.css`（--pl-*/--dsw-* 令牌）、`primitives.css`、`tasks.css`、`workflow.css`、`agents-skills.css`、`settings-gate.css`；新增样式先找令牌/合并进现有薄层，不新增第 7 份 |

### 2.7 `src/host` 之外的资产

- `db/workspace/schema.sql`（v31 终态）、`db/global/schema.sql`（v24 终态）、增量 `db/{workspace,global}/0NN_*.sql`、`db/verify.mjs`（五维门禁）。
- `scripts/build.mjs`（重建 `lib/`）、`scripts/gen-file-icons.mjs`、`scripts/export-presets.mjs`。
- `tests/{unit,protocol,integration,client,fixtures}`；`docs/`（ARCHITECTURE、DETAIL、automation-protocol、runtime-protocol-v1、i18n-dictionary-v1.json、design/）；`presets/`、`assets/`、`locale/`。

## 3. 数据设计（工作区 v31 / 全局 v24）

- **工作区 24 表**：元数据 3（`workspace_meta`、`schema_migrations`、`workspace_settings`）；工作区设计 8（`agents`、`agent_skills`、`graphs`、`graph_versions`、`graph_sessions`、`graph_nodes`、`graph_edges`、`node_assignments`）；任务运行时 5（`tasks`、`nodes`、`node_edges`、`node_runs`、`node_leases`）；协作与事件 4（`human_asks`、`agent_consults`、`task_notices`、`task_events`）；产物与审计 2（`task_artifacts`、`agent_tool_audit`）；会话与调度 2（`agent_sessions`、`dispatches`）。
- **全局 13 表**：元数据（`global_meta`、`schema_migrations`、`global_settings`）+ 8 张 `global_*` 同构设计表 + 规范化 Skill 包（`skill_packages`、`skill_package_files`）。
- **工作区约束**：`db/workspace/schema.sql` 终态 **24 表 · 39 索引 · 28 触发器**；全局 `db/global/schema.sql` **13 表 · 9 索引 · 22 触发器**。全部 `STRICT`；收紧 CHECK / UNIQUE / FK；发布版本行/节点/边/指派不可变触发器。
- **迁移**：`db/workspace/031_drop_unused_columns.sql`（T014 S5）删了 4 个零引用列：`agent_skills.source_root`、`agent_skills.validated_at`、`tasks.source_session_id`、`task_artifacts.created_by_agent_id`（表数 24 不变）；`WORKSPACE_SCHEMA_VERSION = 31`。**此后 schema 变动仍按「schema.sql 终态 + 新迁移 + migrator 常量 + db/verify.mjs 计数/探针」四处同步**。
- **会话模型**：`agent_sessions` 一行 = 一个会话（L1/L2/solo；status planned/running/idle/closed/failed；`session_key` × `graph_version` 绑定；`archived_at` 只作显示归档标记）。L0 主对话不入表；任务 L1 走顶层会话；V29/V30 修缮。
- **状态机**：任务 5 态 `not_started/running/paused/completed/terminated`（`status` 字段），显示态由 `deriveNodeDisplayStatus` 派生（见 `shared/status.ts` 词表）；节点 DB 状态 `not_started/running/blocked/completed`；返工边 `max_iterations` + `cause_id` 幂等。
- **门禁**：`node db/verify.mjs` → 五维 82 行 PASS：①双路径 schema 等价（v1/v15/v17/v24/v26/v28/v29/v30→v31）；②两库约束/触发器反向探针；③零重复 B-Tree 索引；④9/9 热查询走索引（EQP，零意外 SCAN）；⑤迁移步骤回滚/续跑 + rework 因果 outbox。

## 4. 关键机制（写代码前必须知道）

### 4.1 一次写 action 的全链路

`client postAction` → `POST /api/piline/action` → `routes.actionRoute`（记 clientErrors、`isReadonlyAction` 判定读写）→ `dispatchWorkspaceAction`（写路由 `validateActionPayload`，失败 `PilineError('action/invalid',…,400)`）→ `service.action` → `transport/actions.ts` 路由表 → `domain/*`（事务 `withImmediateTx`，调 `repo/*`）→ 返回最新 `state`；`routes.writeOk` 调 `service.noteChange(scopes)` 推 rev。只读 action 不推 rev、不发 SSE（`READONLY_*_ACTIONS`）。

### 4.2 SSE / 多页同步（C1）

- 服务端：`ChangeBus.noteChange({scopes})` → SSE 帧 `{rev, scopes?}`（无 scopes = 旧宿主兼容 → 客户端全量回退）。
- 客户端：`store-core.selectRefreshTargets(entries, frame)` 按 `frame.scopes` 过滤、按 `c.rev < frame.rev` 去重；`refreshLoadedScopesCore(frame)` 只为受影响 scope 调 loader；`piline-store.tsx` 把 loader/通道 handler 接上；`sse.tsx` 负责 EventSource、心跳/watchdog、可见性回刷（无帧 → 全量）。
- **别退回**：`refreshLoadedScopes()` 无参调用 = 全量（仅重连/可见性/无帧回退）；新增写路径务必传正确 scope（workspace 写 `['workspace']`；global 写 `['global','globalDesign']`）。

### 4.3 action / tool / 命令 / hooks

- **62 条 action** = GLOBAL 11 + WORKSPACE 51（去重 51 个名字）；只读白名单 13(workspace) + 2(global)。action 表在 `transport/actions.ts`，入参规格在 `shared/action-contracts.ts`（一一对应，有守卫）。
- **48 原生工具**：`transport/tools.ts` 的 `runtimeSpecs`/`scopedTools` 表驱动；角色门禁 `when: visibleFor(...)`（L0/L1/L2），handler 内再验角色；写工具调用后 `noteChange`。
- **6 条命令**：`transport/commands.ts`；**5 个 Hook**：`registerAutomation` 里 `on()`（provider-added / subagent.start/end / agent.status / tools.result）。
- 新增 tool/action：同步改 `shared/contracts.ts` 的只读白名单（如果是只读）、`shared/action-contracts.ts` 规格、`tests/integration/action-contracts.test.mjs` 守卫与 `automation.test.mjs`。

### 4.4 诊断与失败可见（B2）

- `transport/tools.buildDiagnostics(service, sessionId)` → `{tools,skills,commands,promptSection,runtime,clientErrors,…}`；客户端错误经 `client/store/client-errors.ts` 的环形缓冲，随任意写 action 的 JSON body `clientErrors` 上报，`service.recordClientErrors` 收进上限 50 条，`piline.diagnostics` 只读读出。
- 约定：预期忽略的 `catch` 写 `/* ignore: <理由> */`；其余必须记录或上报（`tests/client/failure-visibility.test.mjs` 守卫 `catch {}` 计数=0）。

### 4.5 Outbox / 派工 / 提示词

- `dispatch.ts`：`createDispatcher` 每 1.5s `sweepExpiredAsks` → `sweepOnce`（取 pending due ≤10，发送，失败指数退避、5 次 dead；L1 死信写一次 `owner.unavailable` 事件）→ `recoverCrashedL2` → `sweepSpawnL2`。
- 顶层 L1 会话投递：`domain/l1-session.ts` 的 `followupTopLevelSession` / `promptTopLevelSession`（Agent 消息优先，回落会话消息）；其余走 `subagents.sendMessage`。L2 派生与续派在 `domain/l2-spawn.ts`。
- 提示词四层：`prompt-section.ts` 注入「项目提示词 + Agent 提示词 + 任务说明与环节协议 + 环节提示词」（标题常量在 `domain/task-layout.ts`）；`task-engine.ts` 组装 `taskMissionPrompt` / `layerPrompt` 等；`prompt-repo.ts` 提供绑定/节点查询。
- Skill 四来源与统计：`domain/skills-config.ts` + `shared/owned-skills.ts`；工作区归属 Skill 落 `.agents/skills/<name>/`（`piline_skill_save`/`piline_skill_delete`）。

### 4.6 客户端状态

- `store/api.tsx`：`queryAction` 不走缓存/revision（只读）；`postAction` 成功把响应 data 合并进对应 scope 缓存、`adoptRevision(res.rev)`、`announceChange({rev, scopes})`。
- `store-core.ts` 是 store 的纯底层（无 React），可直接用 `strip-types` 导入做单测；`piline-store.tsx` 只做 hook/loader 绑定，`sse.tsx` 只做连接。
- `BoundedMap` 只在 `shared/bounded-map.ts`（host change-bus 与 client store 共用）；状态映射只在 `shared/status.ts`（`task-repo.statusOf` 复用它）。

## 5. 改什么去哪里（写代码从这里下手）

| 你要做的事 | 去哪里改（按顺序） | 还要跑/看 |
|---|---|---|
| 加/改一条 action | ① `src/host/transport/actions.ts` 路由表 ② `src/shared/action-contracts.ts` payload 规格 ③ 只读则 `shared/contracts.ts` 白名单 ④ 领域实现 `domain/*` + SQL `repo/*-repo.ts` | `action-contracts`/`action-validation` 守卫 + `automation.test` |
| 加/改原生 tool 或斜杠命令 | `src/host/transport/tools.ts`（runtimeSpecs/scopedTools）或 `commands.ts`；service 加薄委托 | `automation.test`、`tools-scope.test`、`tool-schema-items.test`、`strict-ctx-sim.test` |
| 加/改 HTTP 路由或 SSE 帧 | `src/host/transport/routes.ts`；帧字段变更同步 `client/store/store-core.ts`/`sse.tsx` | `routes.test`、`refresh-granularity.test`、`wave0-regression.test` |
| 加/改 domain 规则 | `src/host/domain/<域>.ts`；SQL 只写 `repo/<域>-repo.ts`（新函数） | `import-graph.test`、`sql-boundary.test`、相关 protocol/integration 套件 |
| 加/改数据库表/列/迁移 | ① `db/{workspace,global}/schema.sql` 终态 ② 新 `db/workspace/03N_*.sql`（或 global 0NN）③ `core/migrator.ts` 版本常量 ④ `db/verify.mjs` 表/列/索引/触发器计数与探针 ⑤ 夹具/回填 | `node db/verify.mjs`、迁移三步断言（单头/可回滚/可重跑）、`db.test` |
| 改任务状态/流转 | `src/shared/status.ts` 词表 + `domain/task-engine.ts` 状态机 + `repo/task-engine-repo.ts` 的 SQL | `node-display-status`、`attention-flags`、`pause-freeze`、`human-gate-rework` |
| 加/改任务或工作流字段 | `shared/contracts.ts` 类型 → `domain/*` 校验/写入 → `repo/*` 查询/水合 → 前端所在 feature | `task-table`、`graph-partial-update`、`wave2-architecture`（state 查询数守卫） |
| 加页面/弹窗/交互 | `src/client/features/<域>/<组件>.tsx`；公共组件进 `src/client/components/`；样式进对应域 CSS 或 `primitives.css`（只用 `--pl-*` 令牌，禁新增 CSS 文件）；文案进 `docs/i18n-dictionary-v1.json`（zh/en 成对，`tr('key')`） | `tests/client/*`（18 套）、typo/token/i18n 守卫、R4 ego 走查 |
| 改 SSE/写后刷新 | `store-core.ts`（selectRefreshTargets/refreshLoadedScopesCore）→ `piline-store.tsx` 的 `refreshLoadedScopes`/loader 接线 → `sse.tsx` 的 onmessage | `tests/client/refresh-granularity.test.mjs`、`wave0-regression` P0-4a/4b |
| 改提示词/协议 Skill | 内建 Skill 原文 `src/host/skills.ts`；注入 `prompt-section.ts`；分层常量 `domain/task-layout.ts` | `prompt-layering.test`、`rp-*` 协议套件 |
| 加/改 Skill 管理 | `domain/skills-config.ts` + `repo/skills-repo.ts` + `shared/owned-skills.ts`；前端 `features/skills/SkillsPage.tsx`、`components/SkillConfigDialog.tsx` | `skill-read`、`skill-scope`、`skills-stats`、`owned-skills` |
| 改 outbox/派工/会话 | `repo/dispatch-repo.ts`（原语）+ `dispatch.ts`（巡检）+ `domain/l1-session.ts`/`l2-spawn.ts` + `repo/session-repo.ts` | `dispatch-source`、`agent-messaging`、`e2e-flow`、`lifecycle-nodes` |
| 改主题/字号/间距 | 只改 `src/client/styles/tokens.css` 的 `--pl-*` 令牌；样式重排进对应域 CSS | `typography.test`、`tests/client/*-ui` |
| 改双语文案 | 只改 `docs/i18n-dictionary-v1.json`（zh/en 成对） | `tests/client/i18n.test.mjs` |
| 加测试/守卫 | 纯函数 `tests/unit/`；真实 SQLite/服务 `tests/integration/`；协议 `tests/protocol/`；前端/产物 `tests/client/`；公共准备 `tests/fixtures/` | 守卫改动须做反向探针；只增不删、不改宽断言 |
| 改架构/模块边界 | 本文件 + `AGENTS.md`（仅入口/硬约束）；架构变更先在 `docs/design/<题>.md` 定稿 | 文档数字守卫 `tests/integration/architecture-doc.test.mjs` |

**写新代码的默认落点**

- 需要 SQL → `src/host/repo/<域>-repo.ts`；需要业务逻辑 → `src/host/domain/<域>.ts`；接入口 → `transport/*`；跨端类型/纯函数 → `src/shared/*`；界面 → `src/client/features/<域>/`；组件 → `components/`；状态/API → `store/*`。
- **不要再建**：`src/host/` 新兼容垫片（老垫片已删）；第 7 份 CSS；第二份 `BoundedMap`/状态词表/`Field`/`statusOf`；host/client 各一份的契约；`any` 新别名（现存 `SqlRow=any` 是唯一登记在册的边界别名，新增前先问架构）。

## 6. 构建、门禁与验证

```sh
export PATH="/opt/homebrew/bin:$PATH"
npx tsc --noEmit                 # 门禁 1：strict 0 error
node scripts/build.mjs           # 门禁 2：重建 lib/（Host ESM + Client bundle）
node --test tests/*/*.test.mjs   # 门禁 3：全量测试（跑 lib/，必须先 build）
node db/verify.mjs               # 门禁 4：双库五维不变量 ALL PASS
node --test --experimental-test-coverage tests/*/*.test.mjs   # 覆盖率（当前基线 lines≥95 / branches≥80 / functions≥93）
```

- **改源码必须重建 `lib/` 并一起提交**（`lib/` 入仓；R11）。改守卫必须做反向探针：注入违规→红→还原→绿。禁止放宽断言/白名单/skip。
- **本轮（T015）收口实测**：`src` 130 文件（124 TS/TSX + 6 CSS），SLOC 12,118（基线 12,217，−99，−0.8%）；全量测试 704 pass / 0 fail / 0 skipped（`node --test tests/*/*.test.mjs`；S1 守卫校准退役 186 条源码形状断言并删除 19 个纯形状测试文件，行为/契约守卫保留）；覆盖率 lines 95.31 / branches 82.46 / functions 93.15；verify ALL PASS；`: any` 1,514、`as any` 27（棘轮 ≤1891/≤28）；`.prepare(` 仅在 repo+core；函数节点 3,368（基线 3,398）。
- **T015 实际交付**：测试守卫校准（47 文件/294 条源码形状断言逐条归类：97 留/11 改写/186 退役）；公共 hook 单点化（`useOutsideClose`/`useResize`/`useStoreSync`）；会话 key 规则下沉 `shared/contracts.ts`；删零引用导出 `InlineColumnList`；A4 三个重复查询包装合并（−3）；CSS 合并 60 条重复规则 + 删 10 个确死类（−82）。
- **已知边界/债务**（T014/T015 人已接受，后续专项）：T015 减重目标未达（12,217 → 12,118，−0.8%；原 ≤8,540 与修订 ≤11,700 均未达，Geeson T015-6 裁决按实数收口）；可行性审计估余下结构性可减仅约 280–690 行；`SqlRow=any` 动态行别名仍属 any；`client/store` 的 SSE/刷新路径只做 scope 级粒度，任务级投影 `loadScopedTaskState` 仍只在 host 侧用；`: any` 仍 1,514；跨文件 CSS 同 body 30 组未并（级联顺序风险）。
- **延伸阅读**：`docs/DETAIL.md`（归属 Skill 等细节）、`docs/automation-protocol.md`（action/tool/协议）、`docs/runtime-protocol-v1.md`（RP v1）、`docs/i18n-dictionary-v1.json`（双语正本）；`docs/design/*.md` 是历史设计稿（实现以代码+本文件为准）。
