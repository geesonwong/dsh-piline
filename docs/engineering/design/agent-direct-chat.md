# Agent 直接对话（不走任务）

> 状态：**已落地**（2026-12-15；第 0 步可行性验证结论为 (a) 能，迁移 029 / Host / Client 已提交；§6 会话归档 / 迁移 030 同日落地）。
> 范围：dsh-piline v0.4.0。口径来源：Geeson 拍板「Agent 直接对话」需求。
> 落地后结论并入 `docs/engineering/architecture.md`，本文标为已落地。

## 1. 要解决的问题

Geeson 原话：「现在这些 Agent 有些已经在 Skill 里定义好了它能做的一些工作，我希望能直接跟它对话，完成一些简单的单点工作，而不需要走一个完整的流程。」

拍板口径：

- **入口**：Agent 页卡片与详情页加「对话」按钮。
- **会话形态**：独立的**顶层** DSH 会话，和普通会话一样出现在会话列表、长期保留、随时回来接着聊；不是子代理。
- **不选 Skill**：点「对话」直接开聊；Agent 提示词里本来就写着按名字加载技能，它自己按需加载。
- **记录**：进 PiLine 会话表，新增「直接对话」角色、允许不挂任务；Agent 页能看到「最近对话」。
- **模型**：默认宿主默认模型；按钮旁下拉可换，选过的按 Agent 记住。
- **范围**：只有 AI Agent（`kind='agent'`）；「全局共享」里的 Agent 也能直接聊，不用先复制到工作区。

## 2. 第 0 步：可行性验证

问题：插件 Host 侧能否新建一个**顶层** DSH 会话（进会话列表），并指定系统提示词、模型、cwd；Client 侧能否创建后切到该会话并打开 PiLine 侧栏。

**结论：(a) 能。** 逐项依据（宿主版本 0.3.0-alpha.1，源码取自 `app.asar/dsh/`）：

| 需求点 | 宿主能力 | 取自 | 备注 |
|---|---|---|---|
| 新建顶层会话 | `runtime.sessionController.create({ sessionId?, workspaceId? \| cwd?, agentPreset? })` → `{ sessionId, agentPreset? }` | `@deepseek-ai/dsh-api-session-controller` `create()` | 内部调 `ctx.agents.createSession({ cwd, agentPreset, reusable })` 并 `workspace.attachSession`；`workspaceId` 与 `cwd` 二选一。本插件 L1 顶层会话（`l1-session.ts`）已在用，同一接口。 |
| cwd = 工作区 | `create` 的 `cwd = workspace?.path ?? request.cwd ?? defaultCwd` | 同上 | 传 `workspaceId`（工作区有 id）或 `cwd`（工作区路径）。 |
| 系统提示词 | `create` **不收**提示词字段，只收 `agentPreset`（一份 Cordis 插件组合，非自由文本）。可用通道是 `ctx.systemPrompt.section({ name, order, text, interpolate? })` | `@deepseek-ai/dsh-system-prompt` | 本插件**已全局注册** `piline/project-context` 段（`prompt-section.ts`，order 4000）：组装时按 `session.id` 查 `agent_sessions`，注入「项目提示词 → Agent 提示词 →（有任务时）环节提示词」。只认 `session_id`，不看角色。 |
| 系统提示词的持久性 | 段是插件级注册，文本在**每次组装时**从库里重读；会话被唤醒后重新组装仍然生效 | 同上；「未变指令保留在历史中」 | solo 行在发首条消息**之前**落库即可。不采用「把 Agent 提示词塞进首条用户消息」的折中，也不采用运行期注册 preset（preset 一旦开跑即锁定 `agent-preset/locked`，Agent 提示词改了旧会话跟不上，且要为每个 Agent 维护一份完整插件组合）。 |
| 模型 | 会话级 `agent.model.select({ provider, model })`（`sessionController.resolveAgent(sessionId)` → `{ agent }`） | `@deepseek-ai/dsh-agent`「选择模型」 | 选择写入会话日志，恢复时保留。**不用** `sessionController.selectModel`：它成功后会调 `agentDefaultModel.saveSelection`，把所选模型写成**宿主默认**，会连带改掉之后所有新会话的默认模型。 |
| 会话状态 | `agent/status` 事件（`running` / 其余） | `@deepseek-ai/dsh-agent` | 本插件 `onAgentStatusDomain` 已按 `session_id` 更新 `status` / `last_active_at`，不区分角色，solo 行自动覆盖。 |
| Client 切会话 + 开侧栏 | `ctx.uiWorkspace.openSession(sessionId)` + `sidebarRight.openTabIn(sessionId, 'pilineWorkspace')` | `@deepseek-ai/dsh-client-ui-workspace`；本插件 `bridge/resource.tsx` 的 `openAgentSession` | 现成函数，直接复用。`autoOpen` 的 `isPilineSession` 目前只认 L1/L2，需加 `solo`。 |

## 3. 方案

### 3.1 数据（迁移 `029_agent_solo_sessions.sql`）

SQLite 不能原地改 CHECK / NOT NULL，`agent_sessions` 需要**重建表**（新建 → 拷贝 → 删旧 → 改名 → 重建索引）。终态：

- `task_id` 改为可空；去掉表级 `FOREIGN KEY (task_id)`？——**保留**，列可空时 NULL 不参与外键。
- `role` 的 CHECK 增加 `'solo'`。
- 新增可空列 `global_agent_id TEXT`：共享 Agent（全局库）的 id。全局库在另一个数据库文件里无法建外键，且 `agent_id` 仍受 `FOREIGN KEY (agent_id) REFERENCES agents(id)` 约束，所以共享 Agent 不占 `agent_id`。
- 行级 CHECK：
  - `role='L1'`：`parent_session_id IS NULL AND is_task_owner=1 AND task_id IS NOT NULL`
  - `role='L2'`：`is_task_owner=0 AND task_id IS NOT NULL`
  - `role='solo'`：`task_id IS NULL AND parent_session_id IS NULL AND is_task_owner=0 AND session_key IS NULL AND (agent_id 与 global_agent_id 恰有一个非空)`

不变量（`db/verify.mjs` 同步）：solo 行 `task_id` 必为空；L1/L2 行 `task_id` 必非空；`global_agent_id` 只在 solo 行出现且非空时 `agent_id` 必空。

### 3.2 Host

- 写动作 `agent.chat.start`：校验 Agent 存在、`kind='agent'`、未删除 → `sessionController.create` → （有模型则 `agent.model.select`）→ `sessionController.rename` → 落 solo 行 →（有 `message` 则 `sessionController.prompt`）。顺序保证首条消息组装系统提示词时 solo 行已存在。
- 系统提示词：扩展 `prompt-section.ts` 的文本解析——solo 行按 `agent_id` / `global_agent_id` 解析 Agent 基础提示词，并附「直接对话、无任务、按需加载技能、单点工作做完即止」一行。
- 只读动作 `agent.chats`：本工作区 solo 会话列表。
- 模型记忆：`workspace_settings` 键 `agent_chat_model.<agentId>`。
- 共享 Agent：直接读全局库配置，不复制。

### 3.3 Client

- Agent 卡片与详情页：「对话」主按钮 + 模型下拉（默认「默认」）；真人不显示。
- 「最近对话」：列出该 Agent 的 solo 会话，状态词取枚举，点击进入会话。
- 任务页 Agent 树不显示 solo 会话（`buildAgentTreeFromContext` 已按 `task_id IS NOT NULL` 过滤）。**（2026-12-15 二轮已反转为「显示」，见 §5。）**

## 4. 实施记录（2026-12-15）

### 4.1 提交（分支 `v0.4.0`，基线 `69a8a10`）

| 提交 | 层 | 内容 |
|---|---|---|
| `1a3dacd` | 数据 | 迁移 `029_agent_solo_sessions.sql`、`schema.sql` v29、`migrator.ts` 版本常量、`db/verify.mjs` 计数/探针 |
| `7daca79` | Host | `agent.chat.start` / `agent.chats`、`domain/agent-chat.ts`、`repo/agent-chat-repo.ts`、`prompt-section.ts` solo 分支、`state.ts` / `contracts.ts`、`task-repo.ts` 实例过滤、集成测试 12 项 |
| `be1c7fb` | Client | `AgentChat.tsx`、`agentChatLogic.ts`、卡片/详情页/两个面板接线、i18n 12 键、样式、Client 守卫 10 项 |
| fix(client) | Client | autoOpen 认 `agentChats`（见 §4.4 真机发现的缺陷） |
| 文档 | 文档 | 本文 + `ARCHITECTURE.md` 版本与迁移沿革补 v29 |

### 4.2 与第 0 步设想的两处偏差

- **系统提示词不改走 preset**：用已全局注册的 `piline/project-context` 段（插件级、按 session_id 每次组装重读），solo 行先落库再发首条消息。会话唤醒后重新组装仍注入。免去「每个 Agent 一份 preset」与 preset 开跑后锁定（`agent-preset/locked`）导致 Agent 提示词改了旧会话跟不上。
- **不调 `sessionController.selectModel`**：它会顺带 `agentDefaultModel.saveSelection` 把所选模型写成宿主默认。改为 `agent.model.select(...)` 只改本会话。宿主取不到在线 Agent 时不设模型，如实返回 `modelApplied:false`。

### 4.3 未做 / 拿不准

- **关闭 / 失败状态**：宿主顶层会话只发 `agent/status` 的 `running` / `idle` 两种；`subagent/end` 只覆盖子代理。`onAgentStatusDomain` 本就按 `session_id` 更新、不看角色，solo 行的运行中 / 空闲已实测落库；`closed` / `failed` 目前没有事件源会让 solo 行进入（枚举与展示词表已支持），未伪造事件。
- **solo 会话里的任务类工具**：L0 任务类工具对根会话按既有规格「不挂 when、可见但执行期按角色拒绝」，solo 里面也保持可见；`solo` 角色会被 `requireTaskActor` 拒绝。曾试过对 solo 隐藏，撞既有守卫「L0 工具不再挂 when」后撤回，未改既有口径。
- **注册表**：`agent.chat.start` 只接受工作区通道（`/api/piline/action`），全局面板调用时带当前绑定的工作区 sessionId；未绑定工作区时按钮禁用并提示。
- **`agent.chats` 返回形状**：`{ agentChats, agentChatModels }`（与工作区 state 同名），列表在 `agentChats`。

### 4.4 真机验收（`http://127.0.0.1:54400`，ego-browser，热重载，宿主 pid 70710 未变）

| 步骤 | 读数 | 截图 |
|---|---|---|
| 现网库热重载 v28 → v29 | `schema_version=29`；`agent_sessions` 18 列含 `global_agent_id`；38 条 L1/L2 行原样保留；39 个命名索引（含两条 solo 部分索引）；FK 0 违规；自动备份 `piline-2026-12-15T07-36-25-194Z.db` | — |
| 全局面板 Agent 页：5 个共享 Agent 卡片均有「默认」模型下拉 +「对话」按钮 | Mike / Tom / Neo / Larry / Luna | `chat-06-global-agent-recent.png` |
| 点 Mike「对话」 | 新会话出现在 PiLine Plugin 工作区会话列表并选中；标题 `Mike`；solo 行落库 `role=solo, task_id=NULL, global_agent_id=<Mike>, status=idle` | `chat-02-after-start.png` |
| 点 Tom「对话」→ 发消息「请只回复四个字：收到，你好」 | 状态 `running` → 4 秒后 `idle`；回复「收到，你好」；会话列表显示 Tom 刚刚 | `chat-10-reply.png` |
| 确认系统提示词 | 宿主会话日志 `system/message` 的 `piline/project-context` 段（contentIndex 27）以共享 Tom 的 `## Agent 提示词`（operator 全文）开头、以 `## 直接对话` 说明结尾；请求头为宿主默认 `minimax-cn/MiniMax-M3.1-Flash` | — |
| 刷新页面 | 右侧栏自动展开（宽 770），任务页签在 | `chat-04-auto-open-wide.png` |
| 全局 Agent 页「最近对话」 | Tom：`空闲 刚刚 deepseek-v4.1-flash-1017`、`空闲 1 分钟前 默认`；Mike 两条默认 | `chat-12-after-reload.png` |
| 模型记忆 | Tom 选 `bailian-gs/deepseek-v4.1-flash-1017` 再点「对话」：新 solo 行 model 同值；`workspace_settings['agent_chat_model.shared:agent:<tom>']` 同值；刷新后下拉回显 | `chat-11-model-remembered.png` / `chat-12-after-reload.png` |
| 工作区 Agent 页 | Luna/Neo/Larry/Tom 有「对话」；真人 Geeson 无按钮 | `chat-13-workspace-agents.png` |
| 工作区自有 Tom 点「对话」 | 新 solo 行 `agent_id=<工作区 Tom>, global_agent_id=NULL`；最近对话「空闲 刚刚 默认」 | `chat-15-workspace-tom-recent.png` |
| 任务 Agent 树 | 5 条 solo 行存在时 `agentTree.flat` 38 节点、0 个 solo | — |

### 4.5 门禁与反向探针

- 最终门禁读数：`npx tsc --noEmit` 0 error；`node scripts/build.mjs` 通过；`node --test tests/*/*.test.mjs` 778/778；`node db/verify.mjs` ALL PASS（基线 756 套件 + Host 12 + Client 10）。
- Host 反向探针 11 处全部抓红（去真人校验、放过已删除 Agent、改走 `selectModel`、不记模型、行晚于首条消息落库、去掉直接对话说明、共享 Agent 不读全局库、实例列表不过滤 solo、`agent.chats` 不登记只读、全局 id 一律截前缀、solo 行写成 L2）＋ verify 全表不变量探针（绕过 CHECK 插一条 `role='L2'` 且 `task_id` 为空的行 → `violations=1` 抓红）。
- Client 反向探针 13 处抓红（真人显示、走全局通道、状态词写死中文、去掉卡片/详情页入口、全局页不绑工作区会话、共享 Agent 不归一键、未知状态归运行中、autoOpen 不认 solo、硬编码色值、字典 en 缺键、新增第 7 份 CSS）。其中「真人也显示控件」首测因只断言存在一处而漏网，已把守卫加强为两处都须短路后两个方向分别抓红。
- autoOpen 缺陷复核：`isPilineSession` 原只认 `agentTree.flat`，而 solo 按需求不进任务树 → 真机发现右侧栏不自动展开；改为还认 `state.agentChats`；反向探针抓红 1 条，真机刷新后右侧栏自动展开。

## 5. 二轮：思考强度 + 卡片单按钮 / 对话抽屉 + 任务页树显示直接对话（2026-12-15）

Geeson 真机试用后提的两个问题：① 任务页左栏 Agent 树里看不到直接对话会话；② 卡片上「模型下拉 + 对话按钮」并排难看。下文是二轮落地的最终口径（与 §3.3 冲突处以本节为准）。

### 5.1 思考强度的数据来源（结论）

| 问题 | 结论 |
|---|---|
| 插件客户端拿到的 catalog 里有 `reasoning.efforts` 吗 | **原来没有**：`loadCatalog()`（`src/host/domain/skills-config.ts`）只投影 `id/name/description`，而宿主 `LlmModelInfo` 本身不带 reasoning。 |
| 那从哪取 | **宿主进程内同一份 llm 服务**：`ctx.llm.resolveModelInfo(provider, model).reasoning` → `{ efforts: [{ id, name, description? }], defaultEffort? }`。这条路径与 DSH 自己的 `buildModelCatalog`（`@deepseek-ai/dsh-api-settings-controller/lib/types/models.js`，被 `dsh-client-ui-model-selection` 的 `ctx.remote.models.catalog()` 消费）完全一致，不需要另找 HTTP 路由。 |
| 怎么给前端 | `/api/piline/catalog` 的每个模型新增可选字段 `reasoning: { efforts, defaultEffort? }`；取不到 / 没声明 / 单模型解析抛错 → 该模型不出这个字段（其它模型照常）。真机读数：10 provider / 34 模型 / **31 个带 reasoning**。 |
| 前端怎么用 | `chatEffortOptions(catalog, 'provider/model')`：没声明（含模型为空＝宿主默认）返回 `null` → 抽屉**不渲染**思考强度下拉；声明了才渲染，选项 id/name 直接用适配器给的字符串，界面**不自己编「低/中/高」**。记住的强度只在当前模型确实声明该 id 时才回显（`effectiveChatEffort`）。 |
| 怎么落到会话 | 有模型时 `agent.model.select({ provider, model, ...(effort ? { reasoningEffort: effort } : {}) })`。**强度为空就不下发该字段**（适配器默认值与「显式等于默认值」在会话日志里必须可区分）；**始终不用** `sessionController.selectModel`（它会顺带把所选模型写成宿主默认）。 |
| 记忆键 | `workspace_settings`：`agent_chat_model.<agentRef>` 与 `agent_chat_effort.<agentRef>`，`agentRef` ＝ 工作区 Agent id 或 `shared:agent:<id>`；值为 `provider/model` 与适配器 effort 字符串；空串即删除该键（回宿主默认 / 适配器默认）。 |
| 强度与模型的耦合 | 省略两个字段 → 沿用记忆；显式空串 → 清除记忆。模型为空（＝宿主默认）时强度不生效并清掉记忆（默认模型的强度由宿主决定、接口里指定不了）；只有「显式给了强度却没给模型」才 `400 chat/effort-model-required`，避免陈旧强度记忆让「回到默认」失败。强度格式错（含空白、>64 字符）→ `400 chat/effort-invalid`。 |

### 5.2 卡片与对话抽屉

- 卡片与详情页**只剩一个「对话」按钮**，不再有模型下拉；真人无按钮、无抽屉。
- 点按钮 → `AgentPage` 打开右侧抽屉，经 `OverlaySlot` 挂载（`nextOverlayKey()` 稳定 id），**只有打开时才挂**，Esc / 关闭按钮 / 点遮罩都关；关掉后 `.pl-overlay-host` 随之消失（真机读数）。
- 抽屉自上而下：① Agent 显示名（`aria-label`「与 X 直接对话」）② 系统提示词只读块（默认 4 行 + 「展开 / 收起」，`aria-expanded`）③ Skills 胶囊 ④ 模型 + 思考强度两个下拉（强度只在有 efforts 时出现）⑤ 「开启对话」主按钮（busy 期间 `aria-busy`，失败在抽屉内 `role=alert`）。
- 「开启对话」→ `agent.chat.start` → 立刻 `openAgentSession` 切到该会话（AutoOpen 认 solo，右栏自动展开）。

### 5.3 任务页 Agent 树的直接对话根行

- 数据源：`state.agentChats`（Host 已有），**不塞进任务树数据**；`chatTreeRoots()` 补成独立根行，与任务根并列参与同一套排序与筛选。
- 行名定为 **Agent 显示名**；同一 Agent 多次对话各占一行，靠行内追加的**相对时间**与行尾「**对话**」小标区分（不把易变时间拼进名字，避免排序与 aria-label 抖动）。
- 排序：「按最近活跃」两类根一起按 `lastActive` 降序；「按标题」直接对话按显示名参与同一套拼音排序（它有 `label`、没有任务编号），无标题 / 无活跃时间的仍排最后，值相同保持原序。
- 筛选：「全部 / 运行中 / 已完成」对两类行都生效，**直接对话的「已完成」＝会话 `closed` / `failed`**；未勾「显示已完成任务的会话」时已关闭 / 失败的直接对话一并收起。计数按合并后的生效范围算（真机：`全部 (23)` ＝ 23 行，含 7 条直接对话）。
- 点击行 → `openAgentSession(该会话)`；左栏在「只有直接对话、没有任务」时也照常渲染树。
- 悬停卡片对直接对话显示「类型 / Agent」，不再谎报任务或环节。

### 5.4 提交与门禁（二轮）

| 提交 | 层 | 内容 |
|---|---|---|
| Host | 思考强度 + 记忆 + 预览 | `domain/agent-chat.ts`（`resolveChatSelection` / `soloPromptText` / `chatPreviewDomain`）、`repo/agent-chat-repo.ts`（effort 双键 + `chatAgentSkills`）、`domain/skills-config.ts`（catalog 投影 reasoning）、`prompt-section.ts`（改用 `soloPromptText`）、`service.ts` / `transport/actions.ts`（`agent.chat.preview`）、`shared/contracts.ts`（只读登记 + `agentChatEfforts`）、Host 集成测试 4 组 |
| Client | 卡片单按钮 + 抽屉 + 树行 | `AgentChat.tsx`（Button / Drawer / RecentChats）、`agentChatLogic.ts`（effort 选项 / 预览裁剪 / 起对话入参）、`AgentCard` / `AgentProfile` / `AgentPage` / 两个 shell、`AgentTree` + `treeFilter` + `TaskWorkspace`、两份 CSS、i18n 15 键、Client 守卫 7 组 + 单测 3 组 |
| 文档 | 本文 §5 + `ARCHITECTURE.md`（v29 二轮、`workspace_settings` 键、提示词段 solo 分支） | — |

门禁读数：`npx tsc --noEmit` 0 error；`node scripts/build.mjs` 通过；`node --test tests/*/*.test.mjs` **789/789**；`node db/verify.mjs` **ALL PASS**（无迁移，schema 仍 v29）。

### 5.5 真机验收（`http://127.0.0.1:54400`，ego-browser，热重载，宿主 pid 70710 未变，视口 1710×968）

| 步骤 | 读数 | 截图 |
|---|---|---|
| Agent 页卡片 | 每张 AI 卡片 `select` 数 **0**、按钮只有「对话」；真人 Geeson 无按钮；卡片保留「最近对话」行 | `chat2-02-cards.png` |
| 点「对话」 | 抽屉出现：`role=dialog`、`aria-label=与 Luna 直接对话`、标题 `Luna`、分区「系统提示词 / Skills」 | `chat2-03-drawer.png` |
| 提示词只读块 | 4 行（`## Agent 提示词` 开头 + Luna 角色段），有「展开」；点开后 66 行，按钮转「收起」、`aria-expanded=true` | `chat2-03-drawer.png`、`chat2-09-esc-close.png` |
| Skills 胶囊 | 5 个真实 Skill：`kit-cross-handoff`、`kit-gate`、`kit-git-ops`、`kit-ov-canon`、`kit-proto-craft` | `chat2-03-drawer.png` |
| 两个下拉 | 模型＝记住的 `bailian-gs/deepseek-v4.1-flash-1017`；思考强度出现（`默认/Low/High/Max`，来自该模型 reasoning）；选 `High` | `chat2-03-drawer.png` |
| 开启对话 | 抽屉关闭 → 会话切成 `Luna — DeepSeek Harness`；右下模型胶囊 `🐼 GS 百炼 / 🔵 DeepSeek V4.1 Flash` + **High**（＝强度落到本会话选择） | `chat2-04-started.png` |
| 出回复 | 发「请只回复四个字：收到，你好」→ 4 秒内回复「收到，你好」（用量 74.4K tok，16:19） | `chat2-06-reply.png` |
| 任务页 Agent 树 | 新增行「Luna · 刚刚 · **对话** · 空闲」，与任务根并列；筛选「全部 (23)」＝ 23 行（含 7 条直接对话） | `chat2-01-tree.png`、`chat2-07-filter.png` |
| 树行点击 | 点「Tom · 31 分钟前 · 对话」→ 文档标题变 `Tom — DeepSeek Harness`（打开该会话） | `chat2-08-open-from-tree.png` |
| Esc 关抽屉 | 抽屉消失，`.pl-overlay-host` 同时消失（无空遮罩） | `chat2-09-esc-close.png` |

> 截图由本机 ego-browser 现场拍摄，路径 `/tmp/chat2-0*.png`；本次施工模型无读图能力，**像素级目视复核须由具备读图能力的审计者完成**，以上读数均来自可复跑的 DOM/HTTP 读法。

### 5.6 反向探针（二轮，共 18 处，全部抓红后还原复绿）

Client（13）：卡片按钮重新放下拉、强度下拉无条件渲染、抽屉去 `useDialogFocus`（Esc）、预览不限 4 行、抽屉不对真人短路、抽屉无条件进 `OverlaySlot`（空遮罩）、树行去掉「对话」标记、直接对话不吃「显示已完成」收起、左栏只按任务渲染、排序不认直接对话显示名、抽屉样式硬编码色值、树行时间写死字号、英文字典缺 `agents.chat.open`。

Host（5 组 9 处）：`model.select` 不下发强度、强度不落库、省略强度不沿用记忆、非法强度放行、`agent.chat.preview` 漏登记只读、预览另拼一套提示词、catalog 不投影 reasoning、单模型解析失败不隔离、共享 Agent 的 Skills 读错库。

> 附带修掉一处**空转判据**：`tests/client/agent-tree-sidebar.test.mjs` 里 `treeSortPick` 的正则把 `||` 当成了正则或运算，导致「排序不认直接对话显示名」注入后仍绿；已改为 `\|\|` 字面量匹配，注入后立即抓红。

### 5.7 未做 / 拿不准

- **已关闭 / 失败的直接对话仍无事件源**：`closed` / `failed` 的展示与「显示已完成」收起逻辑已实现并有单测，但宿主顶层会话只发 `running` / `idle`，现网目前不会产生这两个状态（与首轮同一结论）。
- **思考强度只在选定具体模型时可选**：「模型＝默认」时不下发强度（默认模型的 effort 由宿主决定，接口里指定不了），因此下拉在该状态下隐藏而不是显示一个假的「默认」。若将来要在「宿主默认」上也能显式指定强度，需要宿主提供「默认模型 + effort」的原子选择接口。
- **抽屉宽度固定 `min(420px,100vw)`**，未做拖拽调宽（任务详情抽屉有，本抽屉按需求只要求「右侧弹出」）。


## 6. 会话归档（v30，2026-12-15）

> 口径来源：Geeson 拍板（Q1 A：行悬停归档图标；Q2 A：筛选勾「显示已归档」；Q3 B：solo / L1 / L2 都可归档）。
> **归档是显示标记，不是状态**：不改 `status` 枚举（`planned / running / idle / closed / failed`），不新增状态词。

### 6.1 口径与实现

| 层 | 实现 |
|---|---|
| 数据 | 迁移 `db/workspace/030_session_archive.sql`：`ALTER TABLE agent_sessions ADD COLUMN archived_at INTEGER CHECK (archived_at IS NULL OR archived_at > 0)`（NULL = 未归档；正整数毫秒时间戳 = 已归档）。`schema.sql` 终态、`migrator.ts` `WORKSPACE_SCHEMA_VERSION = 30`、`db/verify.mjs` 计数 / 列探针 / v29→v30 升级断言 / CHECK 反向探针同步。 |
| Host 写 | 新写动作 `agent.session.archive` / `agent.session.unarchive`，入参 `{ id }` = `agent_sessions.id` 行 id；缺失 id → 400 `session/required`，不存在 → 404 `session/not-found`；`service.ts` 薄委托，域函数 `setSessionArchivedDomain`（`domain/session.ts`）不写 SQL，SQL 在 `repo/agent-chat-repo.ts`。只写 `archived_at = Date.now()` / `NULL`，**不限制角色与状态，不改 status**。两个 action 都是写操作（不登记只读集合，路由按写操作推 `rev`）。 |
| Host 读 | `state.agentTree` 每个节点（`buildAgentTreeFromContext` 序列化，L1 / L2 及嵌套子节点）带 `archivedAt: number \| null`；`state.agentChats` 每条记录与只读动作 `agent.chats` 的返回也带 `archivedAt`（`repo/agent-chat-repo.ts` 的 `listSoloChats` 水合 `s.archived_at`）。`contracts.AgentChatView` 增 `archivedAt`。 |
| 过滤（纯逻辑） | `src/client/features/agents/treeFilter.ts`：`isArchived(node)`（`archivedAt != null`）、`normalizeTreeShowArchived`（只有字面 true 算勾选，旧偏好无字段 → false）、`pruneArchivedRows` / `hasArchivedRows`。`visibleTreeRoots` / `visibleChatRoots` / `countTreeStates` 吃 `showArchived`：已归档且未勾 → 不显示；其余仍按原 `showClosed` 规则；L1 根归档隐藏整棵子树（不渲染父行），L2 子归档只剪掉该子行（父 / 兄弟不受影响），勾选后整棵恢复、各归档行再按自身标记与 `showClosed` 决定；solo 根行（`chatTreeRoots`）映射 `archivedAt` / `sessionRowId` / `role='solo'`。排序在过滤之后（`sortTreeRoots` 仍只排根）。 |
| Client 树 | `AgentTree.tsx`：每行（仅 `role ∈ L1/L2/solo` 且有 `sessionRowId`，真人没有会话行）行尾 `pl-tree-arch` 图标按钮，正常态 `ArchiveIcon` / 已归档态 `UnarchiveIcon`，`aria-label` / `title` 走 `agents.tree.archive` / `agents.tree.unarchive`；`e.stopPropagation()`，原生 `<button type="button">` 支持键盘 Enter；点击 `postAction('workspace', isArchived(t) ? 'agent.session.unarchive' : 'agent.session.archive', { id: sessionRowId }, sessionId)`，成功后 `postAction` 合并返回的完整 state，树自动刷新；失败 `errText` 行内 `role=alert` + toast。已归档行加 `is-archived`（降透明度）与 `agents.tree.archivedBadge` 小标。筛选 `TreeMenu` 的 `checkItems` 区域在「显示已完成任务的会话」旁增加「显示已归档」，绑定 `showArchived` 状态并随树偏好持久化（`saveTreeUi({ ..., showClosed, showArchived })`）；空态在只有归档行被收起时给 `agents.tree.archivedEmpty` / `archivedEmptyHint`。 |
| 最近对话 | `AgentChat.tsx` 的 `AgentRecentChats` 用 `isArchived` 过滤已归档 solo 会话（默认不显示；取消归档在 Agent 树的「显示已归档」视图操作）。 |
| 样式 / 文案 | `tasks.css`（既有 6 份样式表，不新增文件）`.pl-tree-row .pl-tree-arch{display:none}`，仅 `:hover` / `:focus-within` / 自身 `:focus-visible` 显示；只用现有 `--dsw-alias-*` / `--pl-*` 令牌。i18n 6 键成对：`agents.tree.archive` / `unarchive` / `archivedBadge` / `f.showArchived` / `archivedEmpty` / `archivedEmptyHint`，`meta.totals` 1022→1028。 |

### 6.2 测试与取证

- 新增 `tests/integration/session-archive.test.mjs`：v29→v30 老库升级（列 / 行 / status 保留、幂等、FK）/ 回滚一步（注入 030 失败停在 v29、无 column、续跑）；`archive` / `unarchive` 对 solo / L1 / L2 均落 / 清 `archived_at` 且不改 status、非法 / 缺失 id 报错、`agentTree` / `agentChats` / `agent.chats` 读侧带出正确 `archivedAt`。
- `tests/unit/tree-filter.test.mjs` 增 6 组：`normalizeTreeShowArchived` / `isArchived`、L1 根子树与 L2 子行、`showClosed` 叠加、solo 根与最近对话、计数口径、`pruneArchivedRows` / `hasArchivedRows`。
- 新增 `tests/client/session-archive-ui.test.mjs` 5 组：按钮接线与角色白名单 / stopPropagation / postAction / 失败提示、悬停 CSS 与令牌、`显示已归档` 勾选与偏好持久化、i18n 成对与 totals、最近对话过滤；并同步既有 `agent-tree-sidebar` / `agent-chat-ui` guard 锚点。
- `db/verify.mjs`：v30 列探针、`v29→v30` 升级断言、`archived_at` 零 / 负数 / 文本拒绝探针、全表合法值不变量 + `ignore_check_constraints` 反向探针。

### 6.3 提交与门禁（v30）

| 提交 | 层 | 内容 |
|---|---|---|
| `2504f4c` | 数据 | 迁移 030 + `schema.sql` v30 + `migrator.ts` 常量 + `db/verify.mjs` 探针 |
| `0ae611f` | Host | `agent.session.archive` / `unarchive`、`archivedAt` 读侧（树 / 最近对话 / `agent.chats`）、集成测试、既有测试 schema 断言升 30 |
| `8946ae0` | Client | `treeFilter.ts` 归档纯逻辑、`AgentTree.tsx` 行尾归档 / 取消归档 + 筛选勾选、`AgentChat.tsx` 最近对话过滤、图标 / 样式 / i18n、单测与 Client 守卫 |
| (文档) | 文档 | 本节 + `ARCHITECTURE.md` v30 段 / Agent 树口径 |

门禁读数：`npx tsc --noEmit` 0 error；`node scripts/build.mjs` 通过；`node --test tests/*/*.test.mjs` **804/804**；`node db/verify.mjs` **ALL PASS**（工作区 v30）。
反向探针：21 处（DB verify 2、迁移/集成 5、纯逻辑单测 3、Client 守卫 9、既有 guard 锚点 2，见 6.4）全部注入后抓红、还原后复绿。

### 6.4 反向探针清单

| 层 | 注入违规 → 抓红 → 还原复绿 |
|---|---|
| DB verify | ① `schema.sql` 删 `archived_at` 列（verify 列探针红）；② CHECK 放宽为 `>= 0`（`archived_at=0` 未拒绝 → reject 探针红）。 |
| 迁移 / 集成 | ③ `WORKSPACE_SCHEMA_VERSION` 退回 29（版本断言红）；④ unarchive 仍写时间戳（清空断言红）；⑤ archive 顺手改 `status`（不改状态断言红）；⑥ `buildAgentTreeFromContext` 节点 `archivedAt` 恒 null（树读侧红）；⑦ `listSoloChats` 的 `archivedAt` 恒 null（chats 读侧红）。 |
| 纯逻辑单测 | ⑧ `visibleTreeRoots` 恒按 `showArchived=true`（默认隐藏断言红）；⑨ `countTreeStates` 忽略 archived（计数口径红）；⑩ solo 根不映射 `archivedAt`（solo 根断言红）。 |
| Client 守卫 | ⑪ 归档按钮去 `stopPropagation`；⑫ `.pl-tree-arch` 改默认 `display:grid`；⑬ 写错 action 名；⑭ `saveTreeUi` 漏 `showArchived`；⑮ 「显示已归档」`onToggle` 空接；⑯ 最近对话去掉 `isArchived` 过滤；⑰ 归档样式硬编码 `#ff0000`；⑱ 已归档小标无条件渲染；⑲ i18n totals 少 1；⑳ `AgentTree` 漏传 `showArchived` 给 `visibleTreeRoots`（既有 `agent-tree-sidebar` guard）；㉑ 最近对话过滤被删（既有 `agent-chat-ui` guard）。 |

### 6.5 真机验收（2026-12-15，ego-browser，`http://127.0.0.1:54400`，视口 1710×968）

热重载：`plugin_manager set_plugin(target=include:piline, enabled=false)` 与 `enabled=true` 均返回 `application: "applied"`、`warnings: []`；宿主 pid **49094** 未变。现网库开工时只读查得 v29（13 任务、46 条会话 = 13 L1 + 25 L2 + 8 solo）；build 后迁移自动执行（显式热重载前即为 v30，`schema_migrations` 含 029 / 030），生成热备 `piline-2026-12-15T08-37-33-083Z.db`；重载后行数仍 46（13/25/8），`archived_at IS NOT NULL` 为 0。

| 步骤 | DOM / DB 读数 | 截图 |
|---|---|---|
| 初始（默认视图） | 24 行、筛选 `筛选 · 全部 (24)`、`showArchived:false`；所有行 `.pl-tree-arch` computed `display:none`（不占位） | `/tmp/arch-01-before.png` |
| 悬停 solo 行 | `.pl-tree-arch` 变 `display:grid`、label/title=`归档`；点归档后行消失：行数 24→23、`全部 (23)`、solo 行 8→7；文档标题仍 `Neo — DeepSeek Harness`（未触发打开会话）；DB：solo 行 `056f147a…` `archived_at=1797324092980`、`status` 仍 `idle` | `/tmp/arch-02-solo-hover.png`、`/tmp/arch-03-solo-archived.png` |
| 打开筛选面板 | 选项 `全部 (23) / 运行中 (0) / 已完成 (0)`；复选项 `显示已完成任务的会话=false`、`显示已归档=false` | `/tmp/arch-04-filter-menu.png` |
| 勾「显示已归档」 | 面板保持打开，`aria-checked=true`，树偏好写为 `showArchived:true`；树恢复 24 行、`全部 (24)`；归档 solo 行 `Luna … 对话 已归档 空闲` 带 `is-archived`、`已归档` 小标、按钮 label=`取消归档`；悬停该行按钮 `display:grid`、行 `opacity .9` | `/tmp/arch-05-show-archived.png`、`/tmp/arch-06-archived-hover.png` |
| 点「取消归档」 | 行恢复为 `pl-tree-row`（无 `is-archived` / 小标），按钮回 `归档`，行数 24、`全部 (24)`；DB `056f147a…` `archived_at=NULL`、`status=idle` | `/tmp/arch-07-solo-restored.png` |
| L2 子行归档 / 取消归档 | 悬停 `Larry L2 developer 计划中` → `归档` 可见；归档后 24→23 行、`全部 (23)`，父根 `003-v0.4.0-1 …` 仍在；勾「显示已归档」→ 24 行、`Larry L2 developer 已归档 计划中`、`is-archived` + `已归档` + `取消归档`；取消归档 → 无 `is-archived` / 小标、按钮回 `归档`、24 行；DB 归档行归 0 | `/tmp/arch-08-l2-hover.png`、`/tmp/arch-09-l2-archived.png`、`/tmp/arch-10-l2-shown-archived.png`、`/tmp/arch-11-l2-restored.png` |
| L1 根归档（整棵子树） | 归档根 `003-v0.4.0-1 …` → 行数 24→21（根 + 2 个 L2 子行一起消失）、`全部 (21)`；DB L1 行 `925e5459…` `archived_at=1797324208274`、`status=idle`（子行未标归档）；勾「显示已归档」→ 24 行，根 `is-archived` + `已归档` + `取消归档`，其下 2 个子行回来且 `is-archived=false`；悬停取消归档 → 根恢复普通行、24 行、子行原样；DB 归档行归 0 | `/tmp/arch-13-l1-archived.png`、`/tmp/arch-14-l1-shown-archived.png`、`/tmp/arch-15-l1-archived-hover.png`、`/tmp/arch-16-l1-restored.png` |
| 收尾默认视图 | 取消勾选「显示已归档」→ 树偏好 `showArchived:false`；刷新页面后 24 行、`archivedRows=0`、`全部 (24)`，树与测试前一致（13 L1 / 25 L2 / 8 solo，归档 0） | `/tmp/arch-12-final-default.png`、`/tmp/arch-17-final.png` |

> 以上读数为 DOM computed style / 文本 / 数据库只读查询取证；施工模型无读图能力，像素级目视复核可由具备读图能力的审计者按截图复核。

### 6.5 未做 / 拿不准

- 归档不限制会话状态（运行中也可归档）：归档只改显示标记，不影响会话运行与任务调度；Host 不因归档修改任何运行态。
- 「最近对话」没有单独的「显示已归档」开关：按口径「默认不显示」，树筛选勾选只作用于 Agent 树；已归档对话的取消归档入口在树里。
- `agentTree` 仍不包含 solo 行（沿用 v29 口径，solo 行由 `state.agentChats` 补齐），因此 `agentTree.flat` 的 `archivedAt` 覆盖 L1 / L2 / 嵌套 L2；solo 的 `archivedAt` 在 `agentChats` 上。

## 7. 第三轮：卡片右下浮动按钮 + 居中对话弹框（2026-12-16）

Geeson 真机复查提出 4 个问题：① 任务页「模板创建」出现 10 个 Agent 模板（系统内置的 5 个重复两次）；② 「对话」遮罩盖住整个视口，而不是只盖 PiLine 插件页；③ 卡片上的「对话」按钮独占一行、不好看；④ 要求点「对话」改居中弹框，直接展示 Markdown 提示词与 Skills，不再用右侧抽屉。

### 7.1 根因与修复

| 问题 | 根因 | 修复 |
|---|---|---|
| 模板创建 10 个 | `agentById()` 为每个 shared Agent 再挂一个 `clone:agent:<id>` 兼容别名；同一对象在 Map 的 `values()` 里出现两次，`[...map.values()]` 把 11 个 Agent 变成 16 个 → `tplPool` 5 变 10 | 新增 `agentListOf()`：Map 形态按**对象身份**去重（数组原样）；`AgentPage` 与 `WorkflowWorkspace` 的 agents 均改走它；新增回归单测（同一对象挂两键 → 铺平后 1 个） |
| 遮罩盖住整个视口 | 对话浮层经 `OverlaySlot` 挂载在 `.pl-ov-scope`（不在 `.pl-root` 的 DOM 子树里），`scopeRectOf` 只认 `.pl-root` → 找不到回退到 viewport | `scopeRectOf` 的 scope 选择器加入 `.pl-ov-scope`，`Modal` 的 `useScopeRect` hostSelector 同步（不能把 `Modal` 自身的 `.pl-modal-scope` 加进 `closest`，否则量到 0×0 又回退） |
| 按钮独占一行 | `.pl-agent-card > .pl-agent-chat` 是 `grid-column:1 / -1` 的独立 grid 行 | 改为卡片内 `position:absolute; right:10px; bottom:8px`；卡片 `position:relative`，`:has(> .pl-agent-chat)` 的卡片加 `padding-bottom:40px` 留位；按钮做成胶囊并加轻阴影。真人卡无 `:has` 命中、不多留白 |
| 抽屉 → 弹框 | 原 `AgentChatDrawer` 是右侧 `.pl-drawer`；提示词是 `<pre>` 4 行截断 + 展开/收起 | `AgentChatDrawer` → `AgentChatModal`：`<Modal scope wide>`（宽上限 720，高上限沿用 760）；提示词用 `renderMarkdown()` 注入 `.pl-md` 只读 DOM，直接展示全文；Skills 胶囊、模型、思考强度、开启对话、关闭原样保留；删除 `<pre>` 截断与 `expanded` 状态 |

### 7.2 真机验收读数（ego-browser，`http://127.0.0.1:54400`，视口 1710×968，`.pl-root` = 769.5×930）

| 检查 | 读数 |
|---|---|
| 模板创建 | 行数 **10 → 5**（Mike / Tom / Neo / Larry / Luna 各一次）；页内 Agent 卡 6 张（5 个本地 AI + 真人），无重复 |
| 弹框遮罩 | `.pl-modal.pl-modal-scope` 矩形 = `(940.5, 38, 769.5, 930)` = `.pl-root` 矩形（不再 1710×968）；弹框面板宽 **720**、高 760，居中于 `.pl-root` |
| 提示词 | `DIV.pl-md.pl-agent-chat-prompt`，首个元素 `H2`（`## Agent 提示词` 正常渲染）；弹框内 `textarea` 数 = **0** |
| Skills | 5 个胶囊（`kit-cross-handoff` / `kit-db-evolve` / `kit-gate` / `kit-git-ops` / `kit-ov-canon`） |
| 卡片按钮 | 实测 `position:absolute`；右距 11、下距 9、距上一内容 6、与任何内容无重叠；卡片高度 145 → 143 |
| 关闭 | Esc 关闭后弹框与 `.pl-overlay-host` 同时消失；点遮罩、关闭按钮同样关闭 |

门禁：`npx tsc --noEmit` 0 error；`node scripts/build.mjs` OK；`node --test tests/*/*.test.mjs` **721/721 PASS**；`node db/verify.mjs` ALL PASS。
