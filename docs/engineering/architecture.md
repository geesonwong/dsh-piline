# dsh-piline 架构正典（Architecture）

> 适用：`v0.4.0` 当前代码线（v0.5 架构重构已于 2026-12-16 合入）。**工作区 SQLite schema v34 / 全局 v25**。
> 这是唯一一份架构正本；`AGENTS.md` 只放开发入口与硬约束，不重复本文明细。
> 读法：**先看 §1 的硬边界 → 在 §2 找到你要改的模块 → 用 §4/§5 的「改什么去哪里」落手 → 按 §6 的门禁交付。**

## 1. 总览与硬边界

### 1.1 分层与依赖方向

| 层 | 位置 | 能做 | 不能做（自动守卫会红） |
|---|---|---|---|
| 共享契约 | `src/shared/**` | 双端共用纯 TS：状态词表、契约、校验、几何、时间、动作入参规格 | 不得 import `host/**` 或 `client/**`；零 Node/DOM 依赖 |
| 核心底座 | `src/host/core/**` | SQLite 连接/事务、迁移、锁、路径、错误、ChangeBus、WorkspaceContext | 不得 import repo/domain/transport；**允许 `.prepare(`**（db.ts / migrator.ts / store-manager.ts） |
| 数据访问 | `src/host/repo/**` | **全仓除 core 外唯一允许 `.prepare(` 的地方**：全部 SQL、行映射、批量水合 | 不得 import domain/transport/根模块（repo 不得向上） |
| 领域规则 | `src/host/domain/**` | 业务规则、状态机、提示词拼装、事务编排；收 `WorkspaceContext`/`tx` | **禁 `.prepare(`**；**禁 `node:child_process` 与 `spawn`/`spawnSync`**（T023，系统打开下沉到 `host/platform/`）；不直接 `process.env` 之外的 I/O 约定照旧（任务目录除外） |
| 平台适配 | `src/host/platform/**` | 宿主机器的系统调用（当前只有「用系统默认程序打开」：同步等待 / 分离不等待两种） | 不得 import `repo/`、`domain/`、`transport/` 与 host 根模块（只依赖 `core/`）；**禁 `.prepare(`**；不含业务判定 |
| 接入层 | `src/host/transport/**` | <!-- gen:tools:start -->48<!-- gen:tools:end --> 原生工具、<!-- gen:actions-total:start -->66<!-- gen:actions-total:end --> 条 action 路由、6 条命令、HTTP/SSE 路由；只解析参数与委托 | **禁 `.prepare(`**；不得直接写 SQL |
| 组合根 | `src/host/service.ts` + `plugin.ts` | 装配 StoreManager/ChangeBus/注册路由工具；`PilineService` 薄门面 | 不得写业务规则或 SQL（原 1 处 `.prepare(` 已收口） |
| 调度与提示 | `src/host/dispatch.ts`、`prompt-section.ts` | outbox 巡检 sweep、三层提示词注入（只调 repo/domain） | 禁 `.prepare(` |
| 前端 | `src/client/**` | Classic React TSX 一文件一模块、<!-- gen:src-css:start -->6<!-- gen:src-css:end --> 份 CSS、store/bridge/features | 不 import `src/host/**`；只 import `src/shared/**` |

**自动守卫**：新增/修改后必跑；全仓守卫清单、每条守什么、成文依据与守它的测试文件，只在 `docs/engineering/gates.md` 附录 C 的守卫规则索引表维护，本文件不另列清单。横切规则的条款正文见 §1.2、§1.3 与 `AGENTS.md` §5。

### 1.2 不再回头的约定

1. **SQL 只住 repo（加 core 三件底座豁免）**：业务查询一律 `src/host/repo/*-repo.ts`；`repo/sql-types.ts` 定义 `SqlDb`（连接/事务入参）与 `SqlRow`（动态行别名，语义=any，集中在这一处）。domain 需要新查询 → 在 repo 加函数。
2. **依赖单向、无环**：`core → repo → domain → transport ← service/plugin`；`src` 相对 import 图无环（SCC>1 = 0），`repo` 不向上 import，`core` 不 import repo/domain/transport；`dispatch.ts` 只做巡检，outbox/修订号原语（`enqueueDispatch`/`recordRevision`/`normalizeActorKind`）收口在 `repo/session-repo.ts`；任务列/提示层原语在 `domain/task-layout.ts`，不再从 `task-engine.ts` 借。`any` 棘轮：`: any` ≤180、`as any` ≤26，只降不升。
3. **不可变 `WorkspaceContext`**：跨 `await` 的库访问必须用 `wctx.db`（或传入 `tx`），禁 `this.db`/模块级可变状态；多工作区并发不串库。
4. **事务 + Outbox 因果幂等**：写操作在 `withImmediateTx(db, tx => …)` 内完成状态变更、`task_events`（seq=revision）与 `dispatches`（`dedupe_key` 含 `cause_id`）入队；失败重试/死信/ask 过期由 `dispatch.ts` 的 1.5s 巡检驱动。
5. **双库同构**：全局模板库（`global.db` v25，13 表）与工作区库（`piline.db` v34，22 表）设计表同构，`repo/design-repo.ts` 用 `SCOPE_TABLES['global'|'workspace']` 一套逻辑；全局资产只读模板，实例化才落工作区并写 `origin_template_*`。
6. **双端唯一契约**：视图/枚举在 `src/shared/contracts.ts` + `status.ts`；action 入参规格在 `src/shared/action-contracts.ts`（`ACTION_PAYLOAD_SCHEMAS`，host 入口和类型都用它）；任何类型/常量不在 host/client 各写一份。会话 key 生成只有 `shared/contracts.ts` 的 `sessionKeyOf`/`sessionKeyBase` 一份（`client/lib/format.tsx` 的 `graphSessionKeyOf` 是转调，`host/repo/design-repo.ts` 是再导出）。
7. **前端公共交互单点（T015）**：点外关闭只用 `client/store/piline-store.tsx` 的 `useOutsideClose`；元素尺寸观察（ResizeObserver + window resize 回退）只用 `useResize`；外部 store 订阅只用 `useStoreSync`。新代码不得再手写 `addEventListener('pointerdown'…)`/`typeof ResizeObserver`/`listeners.add(fn)+force` 那一套。（T023：`useOutsideClose` 增加 `escape` / `resize` 两个默认关闭的可选项；`domain` 的系统调用下沉到 `host/platform/`，`domain` 禁 `node:child_process`。）
8. **action 路由两条硬要求**：每条 action 路由在共享契约表都有 payload 规格（规格表无幽灵条目）；写路由（当前 47 条）入口校验缺必填/错类型一律 `action/invalid` 400。

### 1.3 守卫规则成文条款（横切规则正本）

下表是只在测试里执行的横切规则条款；守它的测试头注释「依据」必须指回本表的规则名或所属条款，不得只在注释里自述。规则要改先改本表，再改测试。

| 规则名 | 条款 | 守它的测试 |
|---|---|---|
| hooks-order | 组件与自定义 hook 的 hooks 必须在函数体首个 `return` 之前调用完；首个 `return` 之后不得再调用 hook（提前返回导致 hooks 数量前后不一致） | `tests/client/hooks-order.test.mjs` |
| autoOpen-bundle | 派生会话自动打开侧栏：插件入口在 `ctx.effect` 内「创建 `createAutoOpenSidebar` → `observe()` → 返回 dispose」；注册的标签 kind（`pilineWorkspace`）与 `openTabIn` 传入的 kind 同源，不得传标签 id（`piline.workspace`） | `tests/client/autoOpen-bundle.test.mjs` |
| decision-markdown | 决策卡的 question / detail / verdict / reason / 忽略确认说明一律经 `renderMarkdown`（DOMPurify 净化）渲染为 HTML，不得裸文本输出；`.pl-dp-bg` 不得 `pre-wrap`，纯文本翻译用 `.pre` 的 `pre-line` | `tests/client/decision-markdown.test.mjs` |
| inbox-blocked-card | 决策面板取值只经 `gateSummary` / `noteRows` / `blockedReason` / `gateChoices` 纯函数；不得直接读 Task Note 固定键，不得用中文文案正则识别受阻；最终确认卡按节点类型分叉（`collab` 只有「完成／补充意见」，`human` 的打回受选择集控制） | `tests/client/inbox-blocked-card.test.mjs` |
| task-start-bridge | 启动任务按钮直达 Host：`runTask` 调 `task.run`，仅当返回 Unknown action 才回退 `task.start`；不得把启动指令回填输入框（`appendToComposer` 只供路径引用） | `tests/client/task-start-bridge.test.mjs` |
| output-layout | 任务提示词（L1/L2 共用）、直接对话 SOLO_NOTE，以及 `piline_ask_user` / `piline_note` / `piline_notify_user` / `piline_node_complete` 的工具自述，必须同时要求 Markdown、真实换行、分点三项排版 | `tests/integration/output-layout.test.mjs` |
| tool-schema-items | 已注册工具 `parameters` 里任何 `type:'array'` 必须带 `items`（递归判定） | `tests/integration/tool-schema-items.test.mjs` |
| seed-guard | 两库 `seed.sql` 不得出现旧看板体系的词；工作区种子 Agent 只有真人 Boss 一行，全局种子零行；v1 单库原型文件（`db/schema.sql`、`db/seed.sql`、`db/apply.mjs`）不得回来 | `tests/integration/seed-guard.test.mjs` |
| tools-scope | Agent / Workflow 工具的作用域只用可选参数 `scope`（枚举 `workspace` / `global`，省略＝`workspace`）声明，并带中文说明；不得另设 `*_global` / `shared_*` 第二套全局工具面 | `tests/integration/tools-scope.test.mjs` |
| failure-visibility（ST-12） | 失败必须可见：`src/**` 中含 `console.*` 的源文件数 ≥16，只增不减 | `tests/client/failure-visibility.test.mjs` |
| uniform-text-render（T024） | ① 附录 A（2026-12-22 L1 冻结）B 类 7 锚点必须接线；② `.tsx` 引用用户文本字段（body/description/question/verdict/reason/note/brief/prompt 的成员访问或解构）必须走 `renderMarkdown`、入口组件 `PromptField`，或列入守卫白名单（16 条逐条带理由：附录 A C 类／编辑态／纯数据与桥接文件）；`dangerouslySetInnerHTML` 而 0 处 `renderMarkdown` 一律违规。已知边界：字符串标记抓不住改名/间接封装，运行时兜底归 S4 逐位置实走 | `tests/client/unified-text-render.test.mjs` |
| arch-docs-fresh（d2） | 两份入口文档（本文件与 `AGENTS.md`）里可机械实测的计数（源文件数、schema 版本与表/索引/触发器数、action 路由数、只读白名单数、原生工具数、`service.ts`/`index.tsx` 行数）只允许写在 `<!-- gen:<id>:start -->…<!-- gen:<id>:end -->` 生成区块内，数值由 `scripts/gen-arch-counts.mjs` 从源码实测；手写数字回潮（区块外出现同类计数或区块值漂移）由门禁 `arch-docs-fresh` 抓红 | `tests/integration/architecture-doc.test.mjs`、`gates/node/tests/arch-docs-fresh.test.mjs` |

## 2. 代码地图（在哪找代码）

> 现行实测（生成区块，`node scripts/gen-arch-counts.mjs --check` 守卫）：src 全量 <!-- gen:src-ts:start -->119<!-- gen:src-ts:end --> 个 TS/TSX ＋ <!-- gen:src-css:start -->6<!-- gen:src-css:end --> 份 CSS（生成物 `runner-clips.ts`/`file-icons.ts` 计入文件数）。

### 2.1 `src/host/core/`（7 文件）— 底座

| 文件 | 职责 |
|---|---|
| `db.ts` | `openDatabase`（WAL + foreign_keys=ON + busy_timeout）、`withImmediateTx`、`insertRow`、泛型单表底座 `table(db, name)`、`readSchemaVersion`、备份；`db.prepare` 原语 |
| `migrator.ts` | 双库独立迁移引擎 `ensureDatabase`、preflight 老库修复、`GLOBAL_SCHEMA_VERSION=24` / `WORKSPACE_SCHEMA_VERSION=31`、自动热备轮换 |
| `store-manager.ts` | 多工作区连接/锁池、`WorkspaceContext` 不可变快照、`resolveWorkspace` 路由 |
| `paths.ts` | Profile/工作区数据目录、canonicalPath、老路径收编、`openGlobalDatabase`/`openWorkspaceDatabase` 薄封装 |
| `lock.ts` | 目录锁 `acquireLock` + inode/token 双校验的僵死锁回收 |
| `change-bus.ts` | `noteChange(scopes?)` 版本号递增 + 订阅；`lastChangeMeta.scopes` 供 SSE 帧 |
| `errors.ts` | `PilineError(code,message,status)`、`mustGet`、`assertCond` |

### 2.2 `src/host/repo/`（5 文件：4 聚合根 Repository + `sql-types.ts`）— 唯一 SQL 归属地

| 文件 | 职责（归属表与导出） |
|---|---|
| `design-repo.ts` | 双作用域设计表与跨表 Skill 拥有者查询（agents/agent_skills/graphs/graph_versions/graph_nodes/graph_edges/node_assignments/graph_sessions）：读写、草稿差量保存、版本快照、导出、引用计数、`SCOPE_TABLES`、`scopeOwnerRows`/`nodeSkillRowsOf`/`publishedNodePromptOf`、`agentSlugExpr`/`inClause` |
| `execution-repo.ts` | 任务执行聚合根（tasks/nodes/node_edges/node_runs/node_leases/task_artifacts）：统一 `loadWorkspaceSnapshot`（O(1) 批量水合）与 `loadScopedTaskState`、关注标记/暂停态派生、`resolveTaskRef`、`insertArtifact` |
| `session-repo.ts` | 会话与派发聚合根（`agent_sessions` 与 `dispatches` 唯一归属地）：L1/L2/Solo 会话读写、L2 派生/崩溃恢复查询、outbox 写入与事件修订号（`enqueueDispatch`/`recordRevision`/`normalizeActorKind`） |
| `collab-repo.ts` | 人机协作与设置聚合根（`task_requests` 请求表（`requestsOf(kind)` 按类型限定）/`task_events`/`workspace_settings`/`agent_tool_audit`）：提问成组、咨询、通知、事件、KV 设置（含 chat model/effort 前缀存取）、工具审计；`execution-repo.ts` 另含任务「动态」时间线的只读取数（`listTaskTimeline` / `timelineCounts`，action `task.timeline`） |
| `sql-types.ts` | `SqlDb`、`SqlStatement`、`SqlRow`（=any 的动态行边界别名） |

### 2.3 `src/host/domain/`（12 文件）— 规则（禁 SQL、禁系统调用）

| 文件 | 职责 |
|---|---|
| `task-fields.ts` | 任务字段校验与补丁：`pickTaskPatch`、`normalize*`、`applyTaskPatchDomain`、`updateTaskFieldsDomain` |
| `task-prompts.ts` | 任务临时目录与提示词拼装：`ensureTaskDir`、`taskTempPrompt`、`taskMissionPrompt`、`layeredPrompt`、`l1ProtocolLines`、`l2HandoffLines` |
| `task-skills.ts` | 运行时解析与 Skill 预检：`agentRuntimeRow`、`effectiveNodeRuntime`、`sessionModelOf`、`pendingSkillsFor*`、`assertTaskSkillsAvailableDomain` |
| `node-advance.ts` | 节点推进与派发：`advanceReadyNodes`、`reconcileTasks`、`dispatchForTargets`、`nodeReadyPayload`、`blockNodeForHuman`、`resolveContinuableProvider` |
| `task-lifecycle.ts` | 任务生命周期：创建/升级/启动/运行/完成/受阻解除/终止/暂停恢复/返工/人工闸门 |
| `task-actions.ts` | 执行者侧操作：`claimNodeDomain`、`completeNodeDomain`、`blockNodeDomain`、`getTaskForAgentDomain`、任务笔记/工件/任务目录 |
| `task-engine.ts` | 纯 re-export 门面：`service.ts`/`actions.ts` 以 `import * as Task` 聚合引用，无逻辑 |
| `task-layout.ts` | 任务列定义、提示层标题常量、任务目录根与 `assertInsideTaskDir`、`normalizeTaskColumns`、`promptLayers`、`withSep`（不再被任务域转出口） |
| `workflow.ts` | 工作流 CRUD/草稿保存/发布预检与发布/导出导入/模板实例化/配置镜像导入 |
| `agent.ts` | 双作用域 Agent CRUD、引用删除守卫、模板直用拦截、实例句柄命名 |
| `session.ts` | 会话角色判定/鉴权 `requireTaskActorInDb`、`bindL2Domain`、subagent/agent 回调、Agent 树数据 `buildAgentTreeFromContext`（供 `piline_agent_tree` 工具与自动打开会话判定，任务页不再渲染树） |
| `interaction.ts` | 提问成组（ask/batch answer/expire）、告知、咨询、人工裁决 `runHumanGate`、`answerBatchFromChatDomain` |
| `skills-config.ts` | 四来源 Skill 扫描/统计/读取、工作区 Skill 原子保存/删除守卫、项目提示词/任务列配置、任务目录浏览/系统打开 |
| `l1-session.ts` | 顶层 L1 会话的打开/续发/归档/取消与 `liveAgentOfSession`；`canOpenTopLevelL1`、`isTopLevelL1` |
| `l2-spawn.ts` | 子代理派生、崩溃恢复 `recoverCrashedL2`、`sweepSpawnL2` |
| `agent-chat.ts` | Agent 直接对话（solo）：`startAgentChatDomain`、模型/强度解析、聊天列表与预览 |
| `dispatch-message.ts` | 派工单正文格式：人读在上、机读 `envelope` 在下 |
| `state.ts` | `buildWorkspaceState`：把 workspace snapshot + shared 投影 + agent 树组装为 state（只读） |

### 2.3b `src/host/platform/`（1 文件）— 系统调用（T023 新增）

| 文件 | 职责 |
|---|---|
| `open-with-system.ts` | 全 host 唯一引入 `node:child_process` 的模块：`openWithSystemSync`（等待结果，平台不支持抛 `link.open/unsupported`、失败抛 `link.open/failed`）与 `openWithSystemDetached`（macOS `open` 分离进程，不等待、不检查失败）。协议、路径、可执行类型拦截等判定仍留在 `domain/skills-config.ts`（`openLinkDomain` / `fileOpenDomain`） |

### 2.4 `src/host/transport/`（4 文件）+ 根模块 — 接入与装配

| 文件 | 职责 |
|---|---|
| `actions.ts` | `GLOBAL`（<!-- gen:actions-global:start -->13<!-- gen:actions-global:end --> 条）/ `WORKSPACE`（<!-- gen:actions-workspace:start -->53<!-- gen:actions-workspace:end --> 条）action 路由表、`dispatchGlobalAction`/`dispatchWorkspaceAction`（写路由先 `validateActionPayload`）、`createAgentStore`/`createGraphStore` |
| `tools.ts` | <!-- gen:tools:start -->48<!-- gen:tools:end --> 个原生工具（表驱动 + 角色门禁 `when`）、4 个协议 Skill、6 条命令、5 个 Hook、`buildDiagnostics`（含 `clientErrors`）、`registerAutomation` |
| `commands.ts` | 6 条 `/piline-*` 斜杠命令（/piline-run、tasks、workflows、pause、resume、stop） |
| `routes.ts` | 10 条 JSON 路由 + `/api/piline/assets/runner/` 静态片段路由（GET/HEAD，6 个外部片段各一条精确路由，白名单来自 `src/shared/runner-assets.ts`，其余 404）+ `/api/piline/events/v2` SSE（帧 `{rev, scopes?}`，无 scopes 时客户端回退全量）；写 `writeOk` 按 scope 推 `['workspace']` 或 `['global','globalDesign']`；请求体可选 `clientErrors` |
| `src/host/service.ts` | `PilineService` 组合根/薄门面（StoreManager + State + ChangeBus + runtime），`noteChange(scopes)`→ChangeBus |
| `src/host/plugin.ts` | DSH `inject`/`apply` 入口，装配 routes/automation/prompt-section 并做 disposer 回滚 |
| `src/host/prompt-section.ts` | `piline/project-context` 系统提示注入（order 4000）：项目提示词 + Agent 提示词 + 任务/环节协议 |
| `src/host/skills.ts` | 4 个内建协议 Skill 原文（piline / piline-l1 / piline-node / piline-lifecycle） |
| `src/host/dispatch.ts` | Outbox 巡检：`sweepOnce`、`sweepExpiredAsks`、派工投递/L1 死信 owner.unavailable、`createDispatcher`（1.5s，unref）；再导出 repo 原语 |
| `src/host/routes.ts`、`tools.ts` | 1 行兼容 re-export（供旧测试路径）；**新代码直接 import `transport/*`** |

### 2.5 `src/shared/`（8 文件）— 真正双端共享唯一真身

| 文件 | 职责 |
|---|---|
| `contracts.ts` | 核心枚举/任务列常量 + 会话 key 唯一真源 `sessionKeyOf`/`sessionKeyBase` + 再导出只读白名单 |
| `action-contracts.ts` | <!-- gen:actions-total:start -->66<!-- gen:actions-total:end --> 条 action 的 payload 规格表、`READONLY_WORKSPACE_ACTIONS`(<!-- gen:readonly-ws:start -->14<!-- gen:readonly-ws:end -->)/`READONLY_GLOBAL_ACTIONS`(<!-- gen:readonly-g:start -->4<!-- gen:readonly-g:end -->)、`isReadonlyAction`、`validateActionPayload`、`ActionPayload`/`ActionBody` |
| `status.ts` | 任务/节点/会话状态词表、显示状态派生 `deriveNodeDisplayStatus`、`LEGACY_TASK_VIEW_STATUS`（旧 UI 名唯一映射）、标签 |
| `wf-validate.ts` | 工作流 DAG 校验 `validateGraphDefinition`、配置告警、节点技能/模型解析 |
| `owned-skills.ts` | 归属 Skill 校验/上传解析/四来源筛选/统计 |
| `ask-batch.ts` | 提问选项解析/组编号（`parseStoredOptions`、`batchLabel` 类纯逻辑） |
| `bounded-map.ts` | 全仓唯一 `BoundedMap`（host change-bus 与 client store 共用） |
| `runner-assets.ts` | Runner 外部片段清单唯一真身：六个外部片段名（4 个调度动作 + summit/meditate 两个终态循环）、资产文件名与静态路由路径 helper（内联的 run 不在清单）；Host 路由白名单与 Client 片段源同源 |

### 2.6 `src/client/`（<!-- gen:client-ts:start -->65<!-- gen:client-ts:end --> TS/TSX + <!-- gen:client-css:start -->6<!-- gen:client-css:end --> CSS）— 统一底座与高内聚域模块

| 目录 | 文件与职责 |
|---|---|
| `index.tsx` | 入口：注册 DSH slots、SlotGuard、自动打开侧栏、挂载 Workspace/Global 面板 |
| `store/` | `store-core.ts`（scope 缓存、`selectRefreshTargets`、change 帧）；`piline-store.tsx`（`usePiline`/`load`/`refreshLoadedScopes` + 三单点 hook `useOutsideClose`/`useResize`/`useStoreSync`）；`panel-context.tsx`（`PanelProvider`/`usePanel`/`useAsyncAction`，消除多层 Props Drilling）；`sse.tsx`；`api.tsx`；`client-errors.ts`；`prefs.tsx`；`theme.tsx`；`decision-bus.tsx` |
| `bridge/` | `autoOpen.ts`（自动打开侧栏状态机）、`overlay.tsx`（overlay slot 适配）、`resource.tsx`（`openAgentSession`/composer/剪贴板） |
| `components/` | `FormKit`（合并原 FormPrimitives/SearchableCombo/PromptField：所有表单字段与通用控件）；`Modal`（含 ConfirmButton/PromptDialog/TemplateModal）；`FlowCanvasCore`（双画布共享 `CanvasArrows`/`CanvasEdgeLayer`/`CanvasNodeFrame`/`TaskFlowCanvas`/`FitToBox`）；`SkillConfigDialog`（双栏共享 `SkillRow`）；`ColumnOrderEditor`；`Avatar`（含 `TaskCells`）；`Icons` |
| `features/tasks/` | `TasksView`（含 TaskWorkspace/StatusFilterMenu）、`NodeTrack`（环节卡片跑道：默认状态 32px 紧凑条 = 序号块 + 小一号环节名、两态摆正，悬停/聚焦/置顶为展示状态 = 头像替换序号块 + 完整五行内容，掀卡动效 `pl-track-flip`/`pl-track-flip-back` 只在过渡中途倾斜、层级等离开动画结束回落；进入展示状态把所在行滚到可见；三色跑道格子/分格进度条/跑道小人容器）、`RunnerClip`（墨笔小人片段层：奔跑循环内联、6 个外部片段按需取、交叉淡入、停帧、离开视口暂停；`useInViewport` 在 `store/piline-store.tsx`）、`PipelineView`、`pipelineLayout`、`TaskDetailDrawer`（含 WorkspaceFiles）、`NewTaskDialog`（与 SessionManageModal 共用 `SessionGridRow`） |
| `features/workflows/` | `WorkflowWorkspace`（共享 `WorkflowCard`/`TemplateModal`）、`WorkflowEditor`（含 AgentPicker）、`WorkflowCanvas`、`WorkflowInspector`（声明式 `FieldControl`）、`useWorkflowDraft`（规则表校验）、`SessionManageModal`（复用 `SearchableCombo`） |
| `features/agents/` | `AgentPage`（含 AgentCard/AgentProfile/TemplateModal）、`AgentChat`、`agentChatLogic`（Agent 树与 Solo 入口已取消） |
| `features/gate/` | `DecisionPanel`（含 `decisionCards` 与 `DecisionInbox`） |
| `features/skills/` / `features/settings/` | `SkillsPage`；`WorkspaceSettingsPage`（已移除未挂载死代码 PromptSection） |
| `features/shells/` | `PanelShell`（含 LangButton 与 `PanelProvider` 挂载）、`WorkspacePanel`、`GlobalPanel` |
| `lib/` | `types.ts`（核心前端视图类型）；`format.tsx`（显示格式化）；7 个零依赖纯逻辑 ESM 模块：`canvas-math.ts`、`task-logic.ts`、`text-utils.ts`、`node-track.ts`、`runner-moves.ts`（动作调度、任务状态→片段状态、片段资源/加载归约、容器类名）、`inbox-dock.ts`（待决策停靠栏：分类映射、计数与细栏文案、筛选叠加、高度钳制、偏好读写）； |
| `runner-clips.ts` | 生成物（`scripts/gen-runner-clips.mjs`，勿手改）：内联的奔跑循环、站姿帧与欢呼腾空帧，色值全部为令牌 |
| `i18n/index.tsx` | `tr()`/`useLang`（零 UI 依赖，无环）；字典正本 `docs/i18n-dictionary-v1.json` |
| `styles/` | 6 份：`tokens.css`、`primitives.css`、`tasks.css`、`workflow.css`、`agents-skills.css`、`settings-gate.css` |

### 2.7 `src/host` 之外的资产

- `db/workspace/schema.sql`（v34 终态）、`db/global/schema.sql`（v25 终态）、增量 `db/{workspace,global}/0NN_*.sql`、`db/verify.mjs`（五维门禁）。
- `scripts/build.mjs`（重建 `lib/`）、`scripts/gen-file-icons.mjs`、`scripts/gen-runner-clips.mjs`（墨笔小人素材后处理，`npm run gen:runner`）、`scripts/export-presets.mjs`。
- `gates/`（T017）：`gates.yaml` 门禁唯一登记源、`run.mjs` 唯一运行器（`npm run gate`）、`githooks/pre-commit` 提交钩子、`node/` 检查器（`repo-shape`、`docs-links`）及其自测；不含业务规则。目录正典见 `docs/engineering/repo-layout.md`。
- `tests/{unit,protocol,integration,client,fixtures}`；`docs/`（地图见 `docs/README.md`；设计宪法与入口索引在 `docs/specs/`；任务整体报告在 `docs/quality/reports/`；`design/` 为历史设计稿）；`presets/`、`assets/`（`file-icons/` 图标源；`runner/` 墨笔小人 6 个外部片段 SVG（4 个调度动作 + summit/meditate），经 `GET /api/piline/assets/runner/<name>.svg` 白名单静态路由按需取，长缓存）、`locale/`。

## 3. 数据设计（<!-- gen:versions:start -->工作区 v34 / 全局 v25<!-- gen:versions:end -->）

- **工作区 22 表**：元数据 3（`workspace_meta`、`schema_migrations`、`workspace_settings`）；工作区设计 8（`agents`、`agent_skills`、`graphs`、`graph_versions`、`graph_sessions`、`graph_nodes`、`graph_edges`、`node_assignments`）；任务运行时 5（`tasks`、`nodes`、`node_edges`、`node_runs`、`node_leases`）；协作与事件 2（`task_requests` 请求表（v33，取代通知 / 提问 / 互问三表，`kind` = notice / ask / consult）、`task_events`）；产物与审计 2（`task_artifacts`、`agent_tool_audit`）；会话与调度 2（`agent_sessions`、`dispatches`）。
- **全局 13 表**：元数据（`global_meta`、`schema_migrations`、`global_settings`）+ 8 张 `global_*` 同构设计表 + 规范化 Skill 包（`skill_packages`、`skill_package_files`）。
- **工作区约束**：`db/workspace/schema.sql` 终态 **<!-- gen:ws-counts:start -->22 表 · 37 索引 · 28 触发器<!-- gen:ws-counts:end -->**；全局 `db/global/schema.sql` **<!-- gen:g-counts:start -->13 表 · 9 索引 · 22 触发器<!-- gen:g-counts:end -->**。全部 `STRICT`；收紧 CHECK / UNIQUE / FK；发布版本行/节点/边/指派不可变触发器。
- **迁移**：`db/workspace/032_drop_agent_role.sql` 与 `db/global/025_drop_agent_role.sql`（调整 18）删除 `agents.role` / `global_agents.role` 两列，其余列与数据不变；`WORKSPACE_SCHEMA_VERSION = 32`、`GLOBAL_SCHEMA_VERSION = 25`。此前 `db/workspace/031_drop_unused_columns.sql`（T014 S5）删了 4 个零引用列：`agent_skills.source_root`、`agent_skills.validated_at`、`tasks.source_session_id`、`task_artifacts.created_by_agent_id`（表数 24 不变）。**此后 schema 变动仍按「schema.sql 终态 + 新迁移 + migrator 常量 + db/verify.mjs 计数/探针」四处同步**。 工作区 `034_clone_agent_merge.sql`（v34，纯数据迁移，表结构不变）：早期复制残留的 `clone:agent:<uuid>` 机器 Agent 行，凡恰有一个现行副本行（裸 uuid 或 `origin_template_id` 命中）的，九处引用改指副本行、旧行软删；副本行名字头像不改，零个或多个目标保持原样，`clone:agent:<名字>` 真人行不碰（Geeson 2026-12-24 拍板）。
- **会话模型**：`agent_sessions` 一行 = 一个会话（L1/L2/solo；status planned/running/idle/closed/failed；`session_key` × `graph_version` 绑定；`archived_at` 只作显示归档标记）。L0 主对话不入表；任务 L1 走顶层会话；V29/V30 修缮。
- **状态机**：任务 5 态 `not_started/running/paused/completed/terminated`（`status` 字段），显示态由 `deriveNodeDisplayStatus` 派生（见 `shared/status.ts` 词表）；节点 DB 状态 `not_started/running/blocked/completed`；返工边 `max_iterations` + `cause_id` 幂等。
- **门禁**：`node db/verify.mjs` → 五维 PASS：①双路径 schema 等价（工作区 v1/v15/v17/v24/v26/v28/v29/v31/v33→v34，全局 v1/v10/v15/v17/v24→v25）；②两库约束/触发器反向探针；③零重复 B-Tree 索引；④10/10 热查询走索引（EQP，零意外 SCAN）；⑤迁移步骤回滚/续跑 + rework 因果 outbox。

## 4. 关键机制（写代码前必须知道）

### 4.1 一次写 action 的全链路

`client postAction` → `POST /api/piline/action` → `routes.actionRoute`（记 clientErrors、`isReadonlyAction` 判定读写）→ `dispatchWorkspaceAction`（写路由 `validateActionPayload`，失败 `PilineError('action/invalid',…,400)`）→ `service.action` → `transport/actions.ts` 路由表 → `domain/*`（事务 `withImmediateTx`，调 `repo/*`）→ 返回最新 `state`；`routes.writeOk` 调 `service.noteChange(scopes)` 推 rev。只读 action 不推 rev、不发 SSE（`READONLY_*_ACTIONS`）。

### 4.2 SSE / 多页同步（C1）

- 服务端：`ChangeBus.noteChange({scopes})` → SSE 帧 `{rev, scopes?}`（无 scopes = 旧宿主兼容 → 客户端全量回退）。
- 客户端：`store-core.selectRefreshTargets(entries, frame)` 按 `frame.scopes` 过滤、按 `c.rev < frame.rev` 去重；`refreshLoadedScopesCore(frame)` 只为受影响 scope 调 loader；`piline-store.tsx` 把 loader/通道 handler 接上；`sse.tsx` 负责 EventSource、心跳/watchdog、可见性回刷（无帧 → 全量）。
- **别退回**：`refreshLoadedScopes()` 无参调用 = 全量（仅重连/可见性/无帧回退）；新增写路径务必传正确 scope（workspace 写 `['workspace']`；global 写 `['global','globalDesign']`）。

### 4.3 action / tool / 命令 / hooks

- **<!-- gen:actions-total:start -->66<!-- gen:actions-total:end --> 条 action** = GLOBAL <!-- gen:actions-global:start -->13<!-- gen:actions-global:end --> + WORKSPACE <!-- gen:actions-workspace:start -->53<!-- gen:actions-workspace:end -->；只读白名单 <!-- gen:readonly-ws:start -->14<!-- gen:readonly-ws:end -->(workspace) + <!-- gen:readonly-g:start -->4<!-- gen:readonly-g:end -->(global)（T020 `link.open`、T024 `host.addresses` 本机地址候选）。action 表在 `transport/actions.ts`，入参规格在 `shared/action-contracts.ts`（一一对应，有守卫）。
- `link.open`（`host/domain/skills-config.ts` 的 `openLinkDomain`）：Markdown 链接的打开动作，不读写库、不推 revision；网址走系统浏览器，文件按工作区内外分宿主编辑器 / 系统默认程序；可执行类扩展名（`LINK_BLOCKED_EXTENSIONS`）不走系统默认程序，返回 `link.open/blocked-type`。
- **48 原生工具**：`transport/tools.ts` 的 `runtimeSpecs`/`scopedTools` 表驱动；角色门禁 `when: visibleFor(...)`（L0/L1/L2），handler 内再验角色；写工具调用后 `noteChange`。
- **6 条命令**：`transport/commands.ts`；**5 个 Hook**：`registerAutomation` 里 `on()`（provider-added / subagent.start/end / agent.status / tools.result）。
- 新增 tool/action：同步改 `shared/contracts.ts` 的只读白名单（如果是只读）、`shared/action-contracts.ts` 规格、`tests/integration/action-contracts.test.mjs` 守卫与 `automation.test.mjs`。

### 4.4 诊断与失败可见（B2）

- `transport/tools.buildDiagnostics(service, sessionId)` → `{tools,skills,commands,promptSection,runtime,clientErrors,…}`；客户端错误经 `client/store/client-errors.ts` 的环形缓冲，随任意写 action 的 JSON body `clientErrors` 上报，`service.recordClientErrors` 收进上限 50 条，`piline.diagnostics` 只读读出。
- 约定：预期忽略的 `catch` 写 `/* ignore: <理由> */`；其余必须记录或上报（`tests/client/failure-visibility.test.mjs` 守卫 `catch {}` 计数=0）。

### 4.5 Outbox / 派工 / 提示词

- `dispatch.ts`：`createDispatcher` 每 1.5s `sweepExpiredAsks` → `sweepOnce`（取 pending due ≤10，发送，失败指数退避、5 次 dead；L1 死信写一次 `owner.unavailable` 事件）→ `recoverCrashedL2` → `sweepSpawnL2`。
- 顶层 L1 会话投递：`domain/l1-session.ts` 的 `followupTopLevelSession` / `promptTopLevelSession`（Agent 消息优先，回落会话消息）；其余走 `subagents.sendMessage`。L2 派生与续派在 `domain/l2-spawn.ts`。
- 提示词四层：`prompt-section.ts` 注入「项目提示词 + Agent 提示词 + 任务说明与环节协议 + 环节提示词」（标题常量在 `domain/task-layout.ts`）；`task-prompts.ts` 组装 `taskMissionPrompt` / `layeredPrompt` 等；`prompt-repo.ts` 提供绑定/节点查询。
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
| 改任务状态/流转 | `src/shared/status.ts` 词表 + `domain/task-lifecycle.ts` 状态机 + `repo/execution-repo.ts` 的 SQL | `node-display-status`、`attention-flags`、`pause-freeze`、`human-gate-rework` |
| 加/改任务或工作流字段 | `shared/contracts.ts` 类型 → `domain/*` 校验/写入 → `repo/*` 查询/水合 → 前端所在 feature | `task-table`、`graph-partial-update`、`wave2-architecture`（state 查询数守卫） |
| 加页面/弹窗/交互 | `src/client/features/<域>/<组件>.tsx`；公共组件进 `src/client/components/`；样式进对应域 CSS 或 `primitives.css`（只用 `--pl-*` 令牌，禁新增 CSS 文件）；文案进 `docs/i18n-dictionary-v1.json`（zh/en 成对，`tr('key')`） | `tests/client/*`（18 套）、typo/token/i18n 守卫、R4 ego 走查 |
| 改 SSE/写后刷新 | `store-core.ts`（selectRefreshTargets/refreshLoadedScopesCore）→ `piline-store.tsx` 的 `refreshLoadedScopes`/loader 接线 → `sse.tsx` 的 onmessage | `tests/client/refresh-granularity.test.mjs`、`wave0-regression` P0-4a/4b |
| 改提示词/协议 Skill | 内建 Skill 原文 `src/host/skills.ts`；注入 `prompt-section.ts`；分层常量 `domain/task-layout.ts` | `prompt-layering.test`、`rp-*` 协议套件 |
| 加/改 Skill 管理 | `domain/skills-config.ts` + `repo/design-repo.ts` + `shared/owned-skills.ts`；前端 `features/skills/SkillsPage.tsx`、`components/SkillConfigDialog.tsx` | `skill-read`、`skill-scope`、`skills-stats`、`owned-skills` |
| 改 outbox/派工/会话 | `repo/session-repo.ts`（outbox 与会话唯一原语）+ `dispatch.ts`（巡检）+ `domain/l1-session.ts`/`l2-spawn.ts` | `dispatch-source`、`agent-messaging`、`e2e-flow`、`lifecycle-nodes` |
| 改主题/字号/间距 | 只改 `src/client/styles/tokens.css` 的 `--pl-*` 令牌；样式重排进对应域 CSS | `typography.test`、`tests/client/*-ui` |
| 改双语文案 | 只改 `docs/i18n-dictionary-v1.json`（zh/en 成对） | `tests/client/i18n.test.mjs` |
| 加测试/守卫 | 纯函数 `tests/unit/`；真实 SQLite/服务 `tests/integration/`；协议 `tests/protocol/`；前端/产物 `tests/client/`；公共准备 `tests/fixtures/` | 守卫改动须做反向探针；只增不删、不改宽断言 |
| 改架构/模块边界 | 本文件 + `AGENTS.md`（仅入口/硬约束）；架构变更先在 `docs/engineering/design/<题>.md` 定稿 | 文档数字守卫 `tests/integration/architecture-doc.test.mjs` |

**写新代码的默认落点**

- 需要 SQL → `src/host/repo/<域>-repo.ts`；需要业务逻辑 → `src/host/domain/<域>.ts`；接入口 → `transport/*`；跨端类型/纯函数 → `src/shared/*`；界面 → `src/client/features/<域>/`；组件 → `components/`；状态/API → `store/*`。
- **不要再建**：`src/host/` 新兼容垫片（老垫片已删）；第 7 份 CSS；第二份 `BoundedMap`/状态词表/`Field`/`statusOf`；host/client 各一份的契约；`any` 新别名（现存 `SqlRow=any` 是唯一登记在册的边界别名，新增前先问架构）。

## 6. 构建、门禁与验证

```sh
npm run gate   # 类型检查 → 构建 → 全量测试 → 双库五维不变量（ALL PASS）→ 门禁自检；登记源 gates/gates.yaml，说明见 docs/engineering/gates.md
node --test --experimental-test-coverage tests/*/*.test.mjs   # 覆盖率（当前基线 lines≥95 / branches≥80 / functions≥93）
```

- **改源码必须重建 `lib/`**（`lib/` 不入库，gitignored 磁盘保留；commit 档门禁 `lib-fresh` 拦住没重建的提交；R11）。改守卫必须做反向探针：注入违规→红→还原→绿。禁止放宽断言/白名单/skip。
- **本轮（v0.5 架构重构，`refactor/v05-vertical-arch`）收口实测**：`src` **102 文件**（96 TS/TSX + 6 CSS，较基线 130 文件 **−21.5%**），**SLOC 11,295**（基线 12,214，**−919 / −7.52%**），**avgLineLen 84.1**（≤85.0 可读性红线通过）；全量测试 **720 pass / 0 fail / 0 skipped**（经门禁 `tests`）；门禁 `db-verify` ALL PASS（EQP 9/9）；**`: any` 1,519 → 156（−89.7%，棘轮收紧至 ≤180）**、`as any` 27 → 25（棘轮收紧至 ≤26）；`import-graph` SCC=0；`.prepare(` 仅在 4 聚合根 repo + core。
- **v0.5 实际交付**：① `core/db.ts` 泛型 `table()` 底座 + 14 薄壳 repo 收口为 **4 个聚合根 Repository + `sql-types.ts`**（5 文件；repo SLOC −33.75%）；② 只读 action 白名单收口至 `shared/action-contracts.ts` 单一真身 + 删 27 个冗余 service 转发方法 + `service/tools/commands/plugin/host/domain` 几乎全量清零 `: any`；③ 合流 L1/Solo 顶层会话 `openTopLevelSession`、表驱动 `dispatch-message`/`status`/`wfValidate`、合并任务推进/受阻清理公共骨架；④ 净化 8 个假 shared 迁回 `client/lib/`、合并 18 个碎片文件、引入 `PilinePanelContext`/`useAsyncAction`、合流双画布 `FlowCanvasCore` 与 `SearchableCombo`/`SkillRow`/`SessionGridRow`/`TemplateModal`。
- **已知边界/债务（诚实记录）**：在「零功能损失 + 保留 `.piline/config/` 镜像 + 不压行（avgLineLen ≤ 85）」三重硬约束下，SLOC 实降 **−7.52%（−919 行）**，未触及原 −20% 目标（差额主要来自 63 条 action/48 个 tool 字面量与测试直调接口、`.piline/config/` 镜像、及既有 83+ 字符高密度基线）；后续若要继续减重，需经人拍板裁剪历史功能（如 `.piline/config/` 镜像）或退役 84 个绑定源码结构的集成测试直调入口。
- **快照说明**：以上「本轮收口实测」为 v0.5 合入 `05dd2d7` 时的读数；2026-12-16 Agents 页 UI 修复后 `node scripts/arch-metrics.mjs` 为 **SLOC 11,293（−7.54%）**、测试 **721/721 PASS**，其余读数不变。2026-12-18 v0.5 任务页改造（`feat/v050-task-page`）调整 9 后为 **`src` 102 文件（96 TS/TSX + 6 CSS）、SLOC 11,658、avgLineLen 81.9、`: any` 142、`as any` 22**；调整 11 后为 **`src` 103 文件（97 TS/TSX + 6 CSS）、SLOC 11,940、avgLineLen 81、`: any` 142、`as any` 22**；调整 13 后为 **`src` 103 文件（97 TS/TSX + 6 CSS）、SLOC 11,968、avgLineLen 81、`: any` 142、`as any` 22**；调整 14 后为 **`src` 103 文件（97 TS/TSX + 6 CSS）、SLOC 12,019、avgLineLen 81.1、`: any` 142、`as any` 22，测试 770 pass**；文件数桩随之为 97。2026-12-18 调整 15（墨笔小人阶段一：素材生成、片段调度、`RunnerClip`、静态片段路由）后为 **`src` 105 文件（99 TS/TSX + 6 CSS）、SLOC 12,201、`: any` 142、`as any` 22，测试 781 pass**（`avgLineLen 97.2` 是被生成物 `runner-clips.ts` 的超长行抬高的读数，剔除该文件约 80）；文件数桩随之为 99。同日阶段二（接入 `NodeTrack`、退役 `runner-poses.ts` 与旧小人样式、`arch-metrics` **已排除生成物** `runner-clips.ts`/`file-icons.ts` 并单列 `generatedFiles`）后为 **`src` 104 文件（98 TS/TSX + 6 CSS，含 2 个生成物）、SLOC 11,812（已排除生成物）、avgLineLen 80.8（已排除生成物）、`: any` 142、`as any` 22，测试 776 pass**；文件数桩随之为 98。 2026-12-18 调整 23（待决策卡片迁到页面底部停靠栏：`InboxDock` 组件 ＋ `lib/inbox-dock.ts` 纯逻辑）后为 **`src` 106 文件（100 TS/TSX + 6 CSS，含 2 个生成物）、SLOC 11,994、avgLineLen 80.9、`: any` 142、`as any` 22，测试 817 pass**；文件数桩随之为 100。 同日调整 24（环节卡片会话跳转缺陷修正、停靠栏细栏加粗到 36 且整条可点、筛选并成一行、卡片流式排列）后为 **SLOC 12,016、avgLineLen 80.9、`: any` 142、`as any` 22，测试 823 pass**，文件数不变。 同日调整 25（环节卡片默认状态减半为 32px 进度条、只留头像与环节名，展示状态才展开完整内容）后为 **SLOC 12,018、avgLineLen 80.9、`: any` 142、`as any` 22，测试 829 pass**，文件数不变。 同日调整 26（默认状态改为序号块＋小一号环节名、三边等距；展示去序号前缀；掀卡动效；末行展开滚动到可见）后为 **SLOC 12,045、avgLineLen 80.9、`: any` 142、`as any` 22，测试 833 pass**，文件数不变。 同日调整 27 与收尾（两态摆正、过渡绕行倾斜、序号块等距、底栏拖拽方向与状态筛选菜单修正、新增最终口径守卫）后为 **SLOC 12,047、avgLineLen 80.9、`: any` 142、`as any` 22，测试 836 pass**，文件数不变。 2026-12-18 v0.5.1 局部重构（A 轨道运行时收口：`NodeTrack` 拆分 `useTrackRunner`、7 组 CSS↔TS 常量改为运行时读 computed style + fallback 守卫、状态词表与减少动态统一；B 任务列表层：`buildTaskGroups` 纯逻辑、`StatusFilterMenu` 独立、共享 `openAgentSessionWithToast` 修复负责人打开失败静默；C 任务页测试 17 文件合并为 4 套件 + 共享 Chromium fixture，1663→1084 行、79 tests 保留；D Runner 外部片段清单收口至 `src/shared/runner-assets.ts`、`arch-metrics` 基线改 `legacy*` 标注）后为 **`src` 109 文件（103 TS/TSX + 6 CSS，含 2 个生成物）、SLOC 12,238、avgLineLen 80.7、`: any` 145、`as any` 23，测试 858 pass**；文件数桩随之为 103。2026-12-21 决策卡通用化新增 `host/domain/agent-preset.ts`（agent preset 配置化）与 `client/features/gate/gateEvidence.ts`（裁决证据 / 通用备注行 / 受阻原因的纯逻辑）后为 **111 文件（105 TS/TSX + 6 CSS）**；再抽出 `shared/note-key.ts`（Task Note 键名规则双端同源）后为 **112 文件（107 TS/TSX + 6 CSS）**，文件数桩随之为 106。 2026-12-22 T023 技术债重构（TD-T020-01：链接打开的系统调用下沉到 `host/platform/open-with-system.ts`）后为 **114 文件（108 TS/TSX + 6 CSS）**；文件数桩随之为 108。 2026-12-22 T022 M1 新增 `client/lib/avatar-palette.ts`、M6 新增 `client/features/gate/ChatInboxButton.tsx`，与 T023 合并后为 **115 文件（111 TS/TSX + 6 CSS）**；文件数桩随之为 111。2026-12-23 S3 把 1029 行的 `host/domain/task-engine.ts` 按职责拆分为 task-fields / task-prompts / task-skills / node-advance / task-lifecycle / task-actions 六个模块（原文件保留为纯 re-export 门面）后为 **`src` 117 TS/TSX + 6 CSS**；文件数桩随之为 117。
- **延伸阅读**：`docs/product/detail.md`（归属 Skill 等细节）、`docs/engineering/automation-protocol.md`（action/tool/协议）、`docs/engineering/runtime-protocol-v1.md`（RP v1）、`docs/i18n-dictionary-v1.json`（双语正本）；`docs/engineering/repo-layout.md`（目录正典）、`docs/engineering/gates.md`（门禁全表，登记源是 `gates/gates.yaml`）、`docs/engineering/tech-debt.md`（技术债台账）；`docs/specs/DESIGN.md`（设计宪法，值真源 `tokens.css`）、`docs/specs/ia/_SITE-IA.md`（入口索引）、`docs/specs/pages/*.card.md`（页面卡）；`docs/engineering/design/*.md` 是历史设计稿（实现以代码+本文件为准）。
