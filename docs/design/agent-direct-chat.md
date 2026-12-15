# Agent 直接对话（不走任务）

> 状态：**已落地**（2026-12-15；第 0 步可行性验证结论为 (a) 能，迁移 029 / Host / Client 已提交）。
> 范围：dsh-piline v0.4.0。口径来源：Geeson 拍板「Agent 直接对话」需求。
> 落地后结论并入 `docs/ARCHITECTURE.md`，本文标为已落地。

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
- 任务页 Agent 树不显示 solo 会话（`buildAgentTreeFromContext` 已按 `task_id IS NOT NULL` 过滤）。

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
