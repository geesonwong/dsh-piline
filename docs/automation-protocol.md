# PiLine 双向通信与 Agent 工作流控制协议 v0.1

> 状态：设计稿，未进入协议实现。  
> 日期：2026-12-06  
> 已定方向：D1 SSE（官方 stream 可用时优先官方）；D2 不做 MCP，Tools 用 DSH `ctx.tools.register`；D3 插件按钮直接启动任务并派生 L1；D4 插件与所有 Agent 平等双向通信；D5 L1/L2 都可改 Task 内容和 Task 临时文件区。
> 2026-12-07 补充：Task 目录用 8 位随机字母数字；Task 字段只保留 `priority(0..4)`、`cycle`、`description` 等；不再使用 estimate/start_at/due_at/parent_task_id/card_surface/cycle_id/cycle_name/cycle_description。

## 0. 一句话结论

**插件是确定性的控制平面，Agent 是执行者。**  
Agent 只能通过 Tools 改状态；每次节点完成后，由插件计算并主动推送下一节点，而不是依赖 L1 或 L2 自己判断“下一步该找谁”。插件用 **DSH 原生 Tools + 持久化 dispatch + `ctx.subagents.sendMessage`** 同时完成“被动接收”和“主动推送”。

---

## 1. 第一性原理

1. **唯一状态真身是 Host 的 SQLite 任务库**，不是 Agent 的记忆，也不是聊天记录。
2. **状态迁移必须由插件校验**：谁能完成哪个 Node、人工闸门、返工上限、租约、依赖，全部在 Host 判断。
3. **Agent 不直接写数据库**；只调用 Tools。Tool 是唯一的写入面。
4. **推进权在插件**：Node 完成后，插件计算 ready 集合、决定下一个 Agent、写 dispatch、发消息；L1 不再充当“人工调度器”。
5. **L1 仍是 Task 负责人**：负责判断、派生 L2、处理异常；但“下一节点通知”由插件机械完成，减少 L1 漏发、错发、重复发。
6. **L1/L2 平等通信**：同一 L0 树内，插件可以给任意 L1/L2 发消息，Agent 也可以给插件（通过 Tools）或同树其他 Agent（通过 `send_message`）发消息；跨 L0 默认拒绝。
7. **UI 实时更新走官方 React slot + `wire.view` / Remote stream**；SSE 只作为官方通道不可用时的降级，不用 WebSocket。

---

## 2. 总体架构

```text
┌─────────────────────────────────────────────────────────────┐
│ DSH Web Client                                              │
│  React slots: main#piline / conversation.view / right pane  │
│  Agent tree sidebar / task table / drawer / action cards    │
└──────────────────────────┬──────────────────────────────────┘
                           │ wire.view / Remote stream
┌──────────────────────────▼──────────────────────────────────┐
│ PiLine Host Control Plane                                    │
│  Task/Node state machine · tools · leases · dispatch outbox  │
│  event revision · action cards · agent bindings              │
└───────────────┬──────────────────────────────┬──────────────┘
                │ tools                        │ sendMessage
        ┌───────▼────────┐              ┌──────▼──────────────┐
        │ L1 task owner  │─────────────▶│ L2 node workers     │
        │ (subagent)     │  subagent    │ (subagents)         │
        └───────┬────────┘              └──────┬──────────────┘
                │ tools                        │ tools
                └──────────────┬───────────────┘
                               ▼
                    Task DB / task temp dir
```

- **L0**：工作区里的根会话/main agent；一个工作区可有多个 L0。
- **L1**：Task 负责人；每个 Task 恰好一个 owner。
- **L2**：Node 执行者；由 L1 派生，也可以由插件在已绑定后直接推送。
- **Plugin**：状态机、权限、调度、事件、UI。

---

## 3. 身份、会话与绑定

新增/强化以下绑定：

| 表 | 关键字段 | 作用 |
|---|---|---|
| `agent_sessions` | `task_id, role(L1/L2/L0), session_id, parent_session_id, agent_id, status, lease_until` | 把 DSH 会话绑定到 Task/Node |
| `node_leases` | `task_id, node_id, session_id, acquired_at, expires_at` | 防止两个 Agent 同时做一个 Node |
| `dispatches` | `id, task_id, node_id, target_session_id, type, payload_json, dedupe_key, state, attempts, next_at` | 持久化“必须送达”的消息 |
| `task_revisions` | `task_id, revision, event_type, payload_json, created_at` | UI 增量/全量刷新、审计 |
| `task_artifacts` | 已有表 | Task 公共资料与证据 |

**授权规则**：

- Tool 从 `exec.agent.id` 反查绑定；**不信任调用参数里的 taskId**。
- L2 只能操作自己绑定的 Node；L1 可操作本 Task 的所有 Node，但 human Node 除外。
- Main/L0 只能做工作流、Agent、启动/停止等管理操作，不能替 L1 完成节点。
- 跨 L0 不发消息；同 L0 树内 L1/L2 可直连（D4）。
- 所有 Tool 调用写 `agent_tool_audit`，保留调用者、参数摘要、结果、耗时。

---

## 4. 双向通信协议

### 4.1 方向 A：Agent → 插件（Tools）

所有 Tool 由 Host `ctx.tools.register` 注册；用 `when` 按 session 绑定/角色隐藏，不把管理工具暴露给 L1/L2。

#### Task / Node Tools

| Tool | 调用者 | 作用 | 出现位置 |
|---|---|---|---|
| `piline_task_get` | L1/L2 | 读 Task、当前 Node、ready/blocked、最近证据；不返回整库 | 对话 Tool 调用 |
| `piline_task_list` | L0/L1 | 按工作区/状态/cycle 列 Task；供对话和左栏使用 | 对话 Tool 调用 |
| `piline_node_claim` | L1/L2 | 领取 Node 租约；返回 lease 和下一步 | 对话 Tool 调用 |
| `piline_node_complete` | L1/L2 | 完成 Node，必须带 `evidence`；human Node 拒绝 | 对话 Tool 调用 |
| `piline_node_block` | L1/L2 | 标记 external/failed；human gate 不允许 Agent 代做 | 对话 Tool 调用 |
| `piline_task_update` | L1/L2 | 改 Task 内容/字段；带 `baseRevision` 乐观锁（D5） | 对话 Tool 调用 |
| `piline_node_rework` | L1 | 显式返工到目标 Node；校验 rework 边和 max_iterations | 对话 Tool 调用 |
| `piline_artifact_put/list/delete` | L1/L2 | 写/读/删 Task 公共资料、证据、文件索引 | 对话 Tool 调用 |
| `piline_agent_bind` | L1 | 把派生出的 L2 session 绑定到本 Task/Node | 对话 Tool 调用 |
| `piline_task_dir` | L1/L2 | 返回本 Task 临时目录；创建/校验目录 | 对话 Tool 调用 |
| `piline_ask_user` | L1/L2 | 登记一组提问并立即返回回复正文清单（不等待） | Agent 回复正文 + 插件页「待决策」卡片 |
| `piline_agent_tree` | L0/L1 | 读当前工作区 Agent 树、状态、会话 ID | 对话 Tool 调用 / 左栏数据源 |
| `piline_task_archive` | L0 | 归档/软删 Task；不物理删数据库 | 对话 Tool 调用 / UI |

`piline_task_update` 的字段白名单：

- 可改：`title`、`description`、`background`、`goal`、`scope`、`references`、`acceptance`、`risks`、`spec`、`priority`、`cycle`、`labels`、`module`、`metadata`。
- 不可改：`status`、`outcome`、`current_node`、`l1_agent_id`、`graph_version_id`、`root_session_id`。状态只能由 Node 动作推导。

#### Workflow / Agent 管理 Tools（仅 L0/main）

| Tool | 作用 |
|---|---|
| `piline_workflow_list/get` | 列/读工作流、版本、节点、边 |
| `piline_workflow_create/update` | 新建/编辑草稿；发布后不可变 |
| `piline_workflow_publish` | 发布新版本；做连通性、Start/End、返工参数校验 |
| `piline_workflow_delete` | 软删除/归档；有 Task 引用时拒绝硬删 |
| `piline_workflow_clone/import/export` | 复制、导入、导出 |
| `piline_workflow_validate` | 校验 Start/End、连通性、返工参数、Agent 匹配 |
| `piline_agent_validate` | 校验 L1/L2 档位、角色、skills、模型 |
| `piline_agent_list/get` | 列/读 Agent |
| `piline_agent_create/update/delete` | 新建/编辑/软删 Agent；L1 档位守卫 |
| `piline_run` | 创建 Task、钉版本、启动 L1 |
| `piline_pause/resume/stop` | 暂停/恢复/终止 Task |

**调用者约束**：

- Workflow/Agent 管理工具只在**未绑定 Task 的 L0/main** 可见；L1/L2 看不到。
- `piline_run` 只允许 L0/main 或插件 UI；L1/L2 不能启动新 Task。
- 删除类 Tool 必须先返回确认卡片，用户确认后才执行；不做无确认硬删。

### 4.2 方向 B：插件 → Agent（主动推送）

#### 先解释：dispatches / outbox 是什么

它们不是两个 Agent，也不是额外服务，而是**一张表 + 一个发送循环**：

- **dispatch**：一条“必须送达某 Agent 的消息”记录。
- **outbox**：所有 dispatch 的集合；和业务写入放在同一 SQLite 事务里。
- 为什么需要：数据库提交和 `sendMessage` 不能原子完成。若先提交后进程崩溃，消息会丢，Task 会卡住；outbox 先记录“要发”，再由 dispatcher 重试，保证至少一次送达。
- 去重：`dedupe_key = task_id + node_id + event_type + target_session_id`；同一事件不会重复发。
- 状态：`pending → sent → acked`；失败 `retry`，超过上限 `dead` 并通知 UI。
- 这不是让 Agent 判断；它是**插件确定性地把“下一步”送达**。

#### 消息信封

```json
{
  "protocol": "piline/1",
  "dispatchId": "uuid",
  "type": "node.ready",
  "taskId": "uuid",
  "nodeId": "uuid",
  "revision": 42,
  "actor": "engine",
  "target": { "sessionId": "...", "role": "L1|L2" },
  "payload": { "nodeName": "S6 开发", "requires": "L2|L1|human" },
  "createdAt": 1790000000000
}
```

消息只带**索引**，详情由 `piline_task_get` 读取，避免把整张图塞进会话。

#### Node 完成后的确定性推进

`piline_node_complete` 在一个事务里：

1. 校验调用者、Node、租约、依赖、human 闸门、返工上限；
2. 写 Node 完成、Task 汇总、End 自动完成；
3. 计算 ready 集合；
4. 为 **L1** 和 **下一 Node 的负责 Agent** 各写一条 dispatch；human 则写 UI 通知；
5. 写 `task_revisions`；
6. 提交事务；
7. dispatcher 发送；UI 收到 revision 后刷新。

**L2 完成时**：

- 插件必须收到 L2 的 `piline_node_complete`；
- 插件自动通知 **L1**；
- 插件自动通知 **下一 Node 的负责 Agent**（若已绑定 L2）；若下一 Node 还没有 L2 实例，先通知 L1“需要派生/绑定 L2”；
- 不依赖 L1 自己判断下一 Node 是谁。

**L1 完成时**：

- 插件自动通知下一 Node 的负责 Agent；
- 若下一 Node 就是 L1，Tool 结果里已含 next，不再重复发；
- 若下一 Node 是 human，转 UI 闸门；
- L1 收到“已推进”的轻量事件，不重复执行。

**下一 Node 尚未有 L2 实例时**：

- 引擎发 `node.ready` 给 L1，payload 标 `requires: "L2"`；
- L1 派生 L2 并调用 `piline_bind_agent`（或由插件在 `subagent/start` 时自动绑定）；
- 绑定后引擎再直接给 L2 发 `node.ready`。
- 这样既保持“下一节点负责 Agent”的确定性，也不假设 L2 已存在。

#### 发送方式

- 使用 `ctx.subagents.sendMessage(sender, targetSessionId, content, { signal })`；
- sender 用当前 L0/main（树根）或目标祖先；插件对 L1/L2 一视同仁（D4）；
- idle target 会启动新一轮；running target 排队到下一步；
- **禁止 `wait_agent` 和无上界轮询**；
- 同一 Task 同时只有一个 dispatcher 写发送状态，用 DB 事务/租约串行化。

#### Hooks

| Hook | 用途 |
|---|---|
| `ctx.on('subagent/start')` | 记录 L1/L2 child session，补绑定；不替代显式 Tool |
| `ctx.on('subagent/end')` | 标记 Agent inactive；L1 提前退出则 Task blocked，通知 main |
| `ctx.on('tools/result')` | 审计 `piline_*` 调用，做发送失败/漏报兜底 |
| `ctx.on('agent/status')` | 仅用于 Agent 树 UI 的运行状态，不驱动工作流 |

**不**用 `agent/pre-step` 注入工作流消息；**不**用 `session/event` 全量重扫。

### 4.3 人工闸门与自定义选项卡

- `piline_ask_user`（v0.4.0）：L1/L2 一次调用登记一组题（每题 `title`/`detail`/`options[{label,description,recommended}]`/`multi`），工具立即返回 `listText`；Agent 把它原样作为回复正文输出后结束回合，**不等待、不向 L1/L0 转述**。同任务+环节+发问 Agent 的未答提问自动并成一组（编号如 `T004-1`）。
- `piline_ask_answer`（v0.4.0）：用户在该 Agent 的会话里回复后，由它自己一次入账整组答案并回一行 `receipt`，不派发任何消息。
- 插件页「待决策」卡片：轻询问（A2）与重决策（B2）同款卡片，只写任务/环节/Agent/时间，不展示题目；B2 带警示色发光边缘。点开后逐题作答（单选/多选/文字补充），**每题都有答案才能一次确认**，提交后引擎把整组答案作为一条 `ask.answered` 派发给提问的 Agent。
- `piline_human_gate`：只接受明确裁决（`verdict`）；不带 `verdict` 时返回指引，不弹任何聊天控件。
- 聊天侧闸门提示条、`piline_gate` Action Card 与 `piline_human_card` 已于 v0.4.0 删除（B1 不再开发）。
- 插件任务页的人工 Node 也有「推进」入口；确认后引擎按 4.2 推进。
- Tool 调用 `piline_node_complete` 遇到 human Node 一律拒绝；人工结论只从插件页 UI 进入。

**Action Card 的调用者/出现位置**：

| 场景 | 发起者 | 出现位置 |
|---|---|---|
| 人工评审通过/打回/终止 | 引擎按任务状态出卡 | 插件页「待决策」卡片（B2） |
| Agent 需要用户选路径/范围 | L1/L2 | 该 Agent 的回复正文清单（A1）+ 插件页「待决策」卡片（A2） |
| 删除工作流/Agent 确认 | main/L0 | 聊天内 Action Card |
| 任务启动参数确认 | main/L0 | 聊天内 Action Card |

---

## 5. 工作流与 Agent 的创编

- **只允许 main/L0**：Workflow/Agent 的 create/update/delete 由 L0 Tools 和插件 UI 共用同一个 Service；L1/L2 不可见。
- 工作流编辑仍是「草稿 → 发布版本」；发布后不可变；Task 钉版本。
- Agent 编辑包含 name/display/role/tier/model/prompt/avatar/skills；L1 档位守卫不变。
- 删除默认软删除/归档；被 Task 或 Graph 引用时拒绝硬删。
- 所有删除/发布操作先返回确认卡片；用户确认后执行。
- 对话里可以通过 `piline_workflow_*` / `piline_agent_*` 工具完成；插件 UI 提供同能力表单，不强制走对话。

---

## 6. Task 内容与临时工作区

### 6.1 每个 Task 的临时目录

> **已被取代（2026-12-08）**：本节目录命名与预建子目录的描述被 `runtime-protocol-v1.md` §15.2 取代——目录为 `<YYMMDD>-T<三位编号>/`，插件只建目录与 `.piline-task.json`；任务编号三位（`T001`），旧两位编号（`T06`）按 `T006` 兼容解析。下文保留作历史记录。

路径：

```text
<workspace>/dsh-piline/<8位随机字母数字>/
  .piline-task.json
  notes/
  artifacts/
  work/
```

- 目录名用 8 位随机大小写字母数字，创建时生成，避免 `T01` 撞号。
- 路径写入 `tasks.temp_dir`；创建后不可随意改名。
- 目录创建时写 `.piline-task.json`：taskId、title、graphVersion、L1 session、createdAt。
- 目录加入 `.gitignore`，默认不提交；需要留档时由用户/Agent 显式导出。
- L1/L2 通过 `piline_task_dir` 获取路径；原生文件工具读写；插件只索引 artifacts，不复制整棵目录。
- 安全：路径必须落在该 Task 目录内，拒绝 `..`、绝对路径、符号链接逃逸。
- 清理：默认保留；用户可归档/删除；不做自动 TTL 删除。

### 6.2 必备知识提示词

L1/L2 启动时由插件注入：

```text
你是 PiLine Task <T01> 的 <L1|L2>。
本 Task 的共享临时目录：<workspace>/dsh-piline/<8位随机码>/。
默认在该目录内协作；节点提示词或项目绑定明确要求使用其他目录（如项目仓库、构建目录）时，以该要求为准。
Task 内容、状态、证据必须通过 piline_* Tools 更新，不要直接改数据库。
人工 Node 只能由用户确认，Agent 不得代替。
完成后必须调用 piline_node_complete 提报；不要只在聊天里说“完成了”。
```

---

## 7. 任务页左侧 Agent 树

- 任务页新增左侧栏，展示**当前工作区全部 Agent 树**：
  - L0：工作区根会话/main；
  - L1：Task owner；
  - L2：由 L1 派生；
  - 继续向下递归，支持任意深度。
- 节点显示：显示名、角色、层级、当前 Task/Node、运行状态（running/idle/blocked/completed/failed）。
- 支持展开/折叠；折叠状态本地保存。
- 点击 Agent：打开对应 DSH 会话（`ctx.uiWorkspace.openSession` 或 Host openSession action）。
- 数据来源：DSH `subagents.listDescendants` + `agents`/session 状态 + 插件 `agent_sessions`；不靠扫描聊天记录。
- 实时：官方 wire view / Remote stream；Agent 状态变化与插件 Task 状态合并展示。
- 只显示当前工作区；跨 L0 可见但不允许跨树发消息。

---

## 8. Task 实体字段建议

### 8.1 现有字段

`id, display_id, workspace_id, root_session_id, source_session_id, graph_id, graph_version_id, title, description, l1_agent_id, l1_agent_instance_id, status, status_reason, completed_end_node_id, outcome, created_at, updated_at, closed_at`

### 8.2 建议新增

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `priority` | INTEGER 0..4 | 是 | P0..P4，用户拍板 |
| `cycle` | text | 是 | 单一文本字段，不再拆 cycle_id/name/description |
| `task_type` | `RQ/BUG/TD/CHR/EXE` | 否 | 卡型 |
| `labels` | JSON | 否 | 方向标签等 |
| `module` | text | 否 | 模块归属 |
| `source` | text | 否 | 来源会话/入口 |
| `background` | text | 否 | 背景 |
| `goal` | text | 否 | 目标 |
| `scope` | text | 否 | 范围 |
| `references` | text | 否 | 参考 |
| `acceptance` | text | 否 | 验收 |
| `risks` | text | 否 | 风险与依赖 |
| `spec` | text | 否 | Spec |
| `temp_dir` | text | 是 | `<workspace>/dsh-piline/<8位随机码>/` |
| `revision` | integer | 是 | 乐观锁/增量 |
| `created_by` | text | 否 | 创建者 |
| `metadata` | JSON | 否 | 扩展 |

**明确不做**：`estimate`、`start_at`、`due_at`、`parent_task_id`、`card_surface`、`cycle_id`、`cycle_name`、`cycle_description`。

- `description` 保持必填；七栏内容可以拆列，也可以统一放 `content_json`，UI 按七栏展示。
- `cycle` 是单一文本字段，不建 cycle 实体表，不做 Plane Cycle 同步。
- `status` 仍由 Node 派生，不由 Agent 直接写。

---

## 9. 状态机与确定性

### 9.1 Node

```text
not_started → ready → running → completed
                    ↘ blocked
                    ↘ failed → blocked/rework
```

- `ready` 由依赖边计算；`running` 由 claim/lease；`completed` 必须带证据。
- human Node：`blocked/human`，只能用户确认。
- rework：目标 Node 回 `ready`，边 `current_iterations + 1`，超过 max 置 blocked。

### 9.2 Task

```text
not_started → running → completed
                    ↘ blocked
                    ↘ terminated
```

- End 完成 → completed；人工终止 → terminated。
- completed/terminated 后拒绝新 Node 完成和新 dispatch。

### 9.3 幂等与并发

- 所有写 Tool 接收 `idempotencyKey`；
- Node 完成唯一约束 `(task_id,node_id,completed)`；
- dispatch 唯一 `dedupe_key`；
- 一 Task 一 dispatcher 租约；
- 乐观锁 `baseRevision`。

---

## 10. 失败、恢复与安全

- Host 重启：恢复 leases/outbox；pending dispatch 重发；超过上限 dead-letter。
- L1 提前退出：`subagent/end` → Task blocked → 通知 main；不自动重开 L1，避免双负责人。
- L2 退出：通知 L1；L1 决定续派/换人；插件不自动补 L2。
- 消息重复：dedupe + 幂等 Tool；Agent 收到重复 `node.ready` 时 `piline_node_claim` 会返回 already-claimed。
- 权限：session 绑定、角色矩阵、human 闸门、路径校验、跨 L0 拒绝。
- 审计：tool 调用、dispatch、人工动作、状态迁移全部入库。

---

## 11. UI 实时更新

**已确认的官方边界（2026-12-06，ui-refactor 从安装版源码核对）：**

- 官方 Remote stream 对纯 JS 插件不可用：`ctx.remote.<namespace>` 只挂载 `dsh-api-remotes` 在生成期选定的端点；Typert 描述符需要 ts.Program，纯 JS 插件没有生成管线。
- `wire.view` / sessionProjections 只 fold Session log 事件；PiLine 数据在插件自有 SQLite，且 practices.md 禁止向 Session log 追加自定义事件类型，语义不匹配。
- 因此 **React slot 仍是官方 UI 形态**；数据层采用最小替代，但**不能只用写响应 + BroadcastChannel**，那覆盖不了 Agent Tools/外部 HTTP 写入。

**最终实时方案：**

- React slot 渲染 5 类入口；移除 iframe。
- Host 每次写事务提交后递增 `revision`，通过 `ctx.webServer.register` 的 SSE `/api/piline/events` 广播；`auth: 'required'`，不用 `connection.fetch`（buffered）。
- Client 用 `EventSource` 收到 revision 后拉一次 state；写响应即时重绘和 `BroadcastChannel` 保留作同页签加速。
- 断线重连、heartbeat、`Last-Event-ID`；SSE 不可用时才降级为短轮询；不引入 WebSocket/MCP。
- 编辑态/脏表单只提示，不覆盖；多标签各自订阅。

---

## 12. 实施分期

1. **P0 UI 重构**（已启动 subagent `ui-refactor`，zai/glm-5.3-flash）：React slot + wire view/Remote stream；任务页、全局页、右栏、实时。
2. **P1 控制面**：`piline_run`、L1 启动/绑定、Task/Node Tools、dispatch outbox、human gate。
3. **P2 协作面**：L2 派生/绑定、直接推送、Agent 树左栏、Task 临时目录、Task 字段。
4. **P3 创编面**：Workflow/Agent CRUD Tools、Action Cards、删除确认、导入导出。
5. **P4 加固**：恢复、审计、权限、并发、迁移。

---

## 13. 待确认/待证

1. **Task 目录**：已定 `<workspace>/dsh-piline/<8位随机字母数字>/`，`.gitignore`；不再用日期/显示 ID。
2. **Cycle**：已定单一 `cycle` 文本字段。
3. **Action Card**：曾接入 `piline_gate`（Host kind + Client Body），v0.4.0 随 B1 一并删除。
4. **L2 内容权限**：暂时全面放开（D5），后续再收紧。
5. **Agent 树状态**：L0 来自 DSH agent status；L1/L2 叠加 Task/Node 状态。
6. **删除语义**：软删/归档；有引用拒绝硬删；本次未细化。
7. **L1 continuable**：`ctx.subagents.startActivation` 是否支持可继续 child；不支持则走 main 的 `subagent` 工具。
8. **DSH 页面主题**：Light/Dark/自动三态在插件面板提供；不改宿主全局设置。

---

## 14. 验收清单

- 插件按钮启动 Task → L1 真实 subagent 被创建 → 当前 Node 被 L1 领取。
- L2 完成 Node → 插件自动通知 L1 + 下一 Node Agent；不依赖 L1 判断。
- 人工 Node → 插件页「待决策」卡片/任务页按钮 → 用户确认 → 自动推进。
- 工作流/Agent 只能由 main 创建/修改/删除；L1/L2 看不到管理工具。
- L1/L2 能读写 Task 内容与 `<workspace>/dsh-piline/YYMMDD-Txx/`。
- 任务页左栏显示完整 Agent 树、状态、点击跳会话。
- UI 数据变化实时可见；刷新不丢抽屉/编辑态。
- 40+ 测试、`db/verify.mjs`、EGO 实机验证通过。
