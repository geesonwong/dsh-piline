# PiLine 运行时协议（Runtime Protocol，简称 RP）v1.0 草案

> 状态：设计稿，未进入实现。日期：2026-12-08。
> 上游：`automation-protocol.md` v0.1（2026-12-06）。本文取代其 §3–§6、§9，其余章节仍有效。
> 术语约定：后文说「RP」即指本文件描述的整套机制。
> 落地形态：**原生 Tools + 1 个 L1 Skill + 3 个 Host 钩子 + 插件 UI**。不用 MCP（12-06 已定）。

## 1. 一句话

**环节由插件推进，人只做决策，Agent 只干活和上报。** 所有状态变化只有一个写入面（插件），Agent 通过 Tool 写，插件通过消息推；每次推进都留一条可追溯的记录。

## 2. 四条原则

| # | 原则 | 含义 |
|---|---|---|
| P1 | 状态真身只有一个 | 插件的 SQLite。聊天记录、Agent 记忆都不是状态 |
| P2 | 推进权在插件 | 节点完成后，插件算下一节点并送达，不靠 L1 记得去通知 |
| P3 | 人只做决策 | 人工环节、轻量提问都由人答；Agent 不得代答 |
| P4 | 一切留痕 | 谁在何时让什么变了，都有记录（含人点的按钮） |

## 3. 角色

| 角色 | 是谁 | 做什么 | 不做什么 |
|---|---|---|---|
| L0 | 工作区主会话（Main Agent） | 对话式管理：创建/修改工作流、Agent、Task；启动任务（在同一工作区新建 L1 会话） | 不参与环节执行；不接收 L1/L2 的自动汇报 |
| L1 | 任务负责人：**同工作区的顶层会话**（v0.4.0 起与主对话平级，不是子代理） | 只执行指派给自己的环节；做完就停 | 不做业务环节、不派生 L2（由引擎代为派生）、不改工作流、不替人决策；不向 L0 转述、汇报 |
| L2 | 环节执行者（subagent） | 做本环节工作、上报完成、发问 | 不改环节状态（只能上报） |
| 人 | Geeson | 人工环节通过/打回、回答轻量提问、终止 | — |
| 插件 | Host 控制平面 | 校验、推进、送达、留痕、界面 | 不做业务判断 |

## 4. 四种消息（核心模型）

这是 RP 的骨架。之前只有「交接」一种，实际需要四种。

| 类型 | 谁发起 | 改环节吗 | 送达 | 界面 |
|---|---|---|---|---|
| 交接 Handoff | L2 上报完成 / 人点通过 | 是，前进 | 插件写 dispatch → 通知下一执行者 | 节点状态变化 |
| 返工 Rework | 验收 Agent 或人打回 | 是，回目标节点 | 插件建新尝试 + dispatch 带打回理由 | 返工角标 |
| 询问 Consult | 执行中 Agent 问另一环节 Agent | **否** | 插件按「环节」路由，回复原路返回 | 环节内通信记录 |
| 问人 Ask | Agent 发起 | 否（当前环节挂起） | 待决策收件箱 + 弹框 | 决策卡 |

另有一类**告知 Notify**（风险提示、进度同步）：单向、不等回复、不改状态。

### 4.1 返工 = 新建一次尝试

**「尝试」不是新概念，就是现有的 `node_runs` 表**：一个节点每被做一次，就多一行。

| 现有字段 | 含义 |
|---|---|
| `iteration` | 第几次做这个环节（1 起） |
| `status` | running / completed / failed / aborted |
| `agent_instance_id` | 这次是谁做的 |
| `prompt_snapshot` / `skills_snapshot` | 这次启动时给它拼的提示词与 Skill |
| `result_json` | 这次上报的完成证据（或打回理由） |

现状：打回时把节点状态改回 ready，但历史上没有稳定地「每次开一行」。RP 收紧为：

1. **每次进入 running 必开一行新 `node_runs`**，`iteration = 上次 + 1`，不允许复用旧行；
2. 打回时，被打回那次尝试标 `failed`，`result_json` 写 `{ verdict: 'reject', reason, by }`；
3. 节点当前状态只表示「现在在哪、等谁」；历史全在 `node_runs`。

**人能得到什么**：验收页看到「方案第 2 版，第 1 版被打回原因：缺登录失败锁定策略」；成本表能按环节统计总 token。

### 4.2 返工规则

| 项 | 规则 |
|---|---|
| 谁能打回 | 人工环节的人；验收类 Agent 环节的执行者（通过 `piline_node_complete` 带 `verdict: 'reject'`） |
| 打回目标 | 只能是工作流里画了 rework 边的目标节点 |
| 上限 | rework 边的 `max_iterations`；超限 → Task blocked，通知 L0 |
| 打回后的执行者 | 同环节 Agent 优先续用原实例（会话还在就 `sendMessage`，不在则新派生） |

## 5. 上下文：三个来源

同一任务下 Agent 的信息来自三处，均已定，这里只写定接口。

| 来源 | 内容 | Agent 怎么拿 |
|---|---|---|
| ① 消息 | L1↔L2、L2↔L2 通信内容 | dispatch 信封 + `piline_node_get` 读询问记录 |
| ② Task 字段 | description 及七栏、优先级、cycle 等 | `piline_task_get`；写走 `piline_task_update` |
| ③ Task 目录 | `<workspace>/.dsh/dsh-piline/<8位码>/`，L1 与全部 L2 可读写 | `piline_task_dir` 返回路径，原生文件工具读写 |

目录结构由 L1 用 Skill 约定，插件不强制。

## 6. 启动一个环节：L2 的三要素

| 要素 | 规则 | 优先级 |
|---|---|---|
| 模型 | 单选 | 节点 `models[0]` > Agent `models[0]` > L1 自身模型 |
| Skill | 并集去重 | 节点 `skills` ∪ Agent `skills` |
| 提示词 | 三段拼接 | Agent 系统提示词 → 节点提示词 → L1 本次补充信息 |

**每次拼装结果写入该次 `node_runs.prompt_snapshot` / `skills_snapshot`**，保留 30 天后由清理任务置空（库不膨胀）。事后能回答「它当时到底看到了什么」。

**交接信封必带**：`iteration`、上一环节产出清单（Task 目录下的文件路径）、本节点历史打回理由。Agent 启动后先读这些。

## 7. Agent → 插件：Tools

全部用 `ctx.tools.register` 原生注册；按调用者绑定角色显示。调用者身份从会话绑定反查，不信任参数里的 taskId。

### 7.1 现有（保留）

| Tool | 调用者 | 说明 |
|---|---|---|
| `piline_task_get` / `piline_task_list` | L1/L2 / L0 | 读任务 |
| `piline_task_update` | L1/L2 | 改内容字段，七栏可写；状态类字段拒绝 |
| `piline_node_claim` | L1/L2 | 领取，开新 `node_runs` |
| `piline_node_complete` | L1/L2 | 上报完成，必须带证据 |
| `piline_node_block` | L1/L2 | 阻塞并通知 L1 |
| `piline_human_gate` | L1 | 人工环节直接裁决（不带 verdict 只返回指引；裁决在 PiLine 插件页「待决策」卡片完成，`piline_human_card` 已于 v0.4.0 删除） |
| `piline_task_dir`、产物读写 | L1/L2 | Task 目录 |
| 工作流 / Agent / 任务管理 Tools | L0 | 对话式管理 |

### 7.2 新增

| Tool | 调用者 | 作用 | 要点 |
|---|---|---|---|
| `piline_node_complete` 扩展 `verdict` | L1/L2 | `pass` / `reject` + `reason` + `targetNodeKey` | reject = 返工，校验 rework 边 |
| `piline_consult` | L1/L2 | 问另一个环节的 Agent，**阻塞等回复** | 参数只要 `targetNodeKey`，不需要知道对方是谁 |
| `piline_ask_user` | L1/L2 | 向人发起一组提问（`questions`，每题 `title`/`detail`/`options[{label,description,recommended}]`） | **立即返回**：Agent 把 `listText` 原样作为回复正文输出后结束回合，不等待、不转述；同任务+环节+发问 Agent 的未答提问自动并成一组（编号如 `T004-1`）；默认超时 24h，超时标 `expired` 仍可补答 |
| `piline_ask_answer` | L1/L2 | 提问的 Agent 把用户在本对话里的回复一次入账 | 只允许发问实例调用；组内每题必须有答案；返回 `receipt`，不向任何 Agent 派发消息 |
| `piline_notify_user` | L1/L2 | 告知式消息，不等回复 | 风险提示、重要进度 |
| `piline_message_read` | L1/L2 | 读本任务/本节点的询问与回复记录 | 上报后被询问时可回看 |

### 7.3 询问路由（`piline_consult` 怎么找到对方）

发起方只给「环节」不给「人」，插件三步路由：

1. 查目标节点最近一次**已完成或有产出**的 `node_runs`，取 `agent_instance_id` → `session_id`；
2. 会话仍在线 → `subagents.sendMessage` 投递；不在线 → 通知 L1「需续派该环节实例」；
3. 回复通过 `piline_consult_reply`（对方调用）写回，插件把答案作为原调用的结果返回给发起方。

约束：仅限同一 Task（D2 已定）；目标节点必须有过产出；同一节点同时最多 1 个未答询问；**同一 Agent 在本任务共用一个 L2 实例及其会话（workflow-spec §8.3.3），路由永远指向该实例的存活会话**。

**可行性说明**：DSH 的 `subagents.sendMessage` 是现成能力（dispatch 已在用），阻塞等待靠 `ctx.userQuestions` 之外的异步挂起实现不了——**所以 `piline_consult` 分两步**：调用后立即返回 `consultId`（状态 pending），答案到达后由插件给发起方推一条 dispatch，发起方在下一步拿到答案。Agent 侧由 Skill 规定「发问后可继续做不依赖答案的部分，需要答案时调 `piline_consult_get`」。这是与「阻塞」的唯一折中，原因见 §12。

## 8. 插件 → Agent：推送

> **v0.4.0 Pi Agent 消息机制**：引擎把 L1 当**工人**，不再当**中介**。发给 L1 的只剩它自己环节的 `node.ready` / `task.nearing-end`；
> `node.progress`、`requires:'L2'`、`agent.exited`、`node.human-gate`、`node.blocked`、`node.rework`、`node.needsInstance` 七类「调度员」消息全部删除。
> L2 正常回合停下但环节未完成时，引擎让**同一个 L2 会话**继续（最多 2 次，仍停则标受阻交给人），不另派。
> 设计与依据见 [docs/engineering/design/pi-agent-messaging.md](design/pi-agent-messaging.md)。

| 事件 | 接收者 | dispatch 类型 |
|---|---|---|
| 节点就绪 | 该节点执行者；**没有在线会话时由引擎代为派生 L2 并直接派活** | `node.ready` |
| 被打回 | 被打回环节的执行者（原因随它自己的派工单走：`payload.rework`） | `node.ready` |
| 执行者受阻 / 人机环节交付 | **不发消息**：写通知并由插件页「待决策」卡片交给人 | — |
| 询问到达 | 目标 Agent | `consult.incoming` |
| 询问已答 | 发起 Agent | `consult.answered` |
| **任务终止** | **全部运行中实例 + L1** | `task.terminated`（**现缺**） |
| 任务完成 | L1 → L0 | `task.completed` |

送达走现有 outbox（`dispatches` 表 + 重试 + 去重），不变。

## 9. 人这一侧

### 9.1 三种入口并存

| 入口 | 形态 | 适用 |
|---|---|---|
| 决策弹框 | 人工环节到达时弹出；含产物清单（可点开）、通过、打回（选原因快捷项 + 文字） | 人在电脑前 |
| **待决策收件箱** | 面板固定列表：全部任务的待人工环节 + 待回答提问，带角标；可关弹框但列表不丢 | 人不在、多任务并行 |
| 聊天卡片 | 聊天流内的操作卡 | 在对话中顺手处理 |

三者操作同一个 `applyHumanGate`，**都记录操作者会话**（现缺口：人工闸门无 actor 留痕）。

### 9.2 人工环节内容

由节点定义约定「产出什么」：PM 文档、原型稿路径等。弹框读 Task 目录里对应路径 + `task_artifacts`，渲染为可点开的清单。

### 9.3 终止

点终止时：若存在运行中实例，确认框写明「该任务有 N 个运行中的 Agent，将通知它们收尾」；确认后给每个实例发 `task.terminated`。

## 10. 对话即管理（L0）

三种启动入口全部支持：

| 入口 | 流程 |
|---|---|
| 面板按钮 | 选工作流 → 填必填 → 启动 |
| Skill 引导 | L0 读 `piline` Skill：`workflow.get` 读表单定义 → 向用户确认必填项 → 摘要 → `piline_run` |
| 斜杠命令 `/piline run <工作流> <需求>` | 同上，意图更明确 |

创建与修改工作流/Agent 同样三入口，底层同一个 Service。L1/L2 看不到管理 Tools。

## 11. 落地清单：最终是什么东西

| 形态 | 名称 | 内容 | 状态 |
|---|---|---|---|
| 原生 Tools | `piline_*`（§7） | Host `tools.ts` 注册 | 13 个已有，新增 5 个 + 1 个扩展 |
| Skill | `piline-l1` | 给 L1：如何读派工单、派生 L2、组装三要素、处理异常、何时上浮 | **新增** |
| Skill | `piline-node` | 给 L2：开工先读什么、如何上报、何时用 consult/ask/notify、完成后必报 L1 | **新增** |
| Skill | `piline` | 给 L0：对话式启动与管理的流程模板 | **新增** |
| 钩子 | `subagent/start` | 自动绑定 L2 实例到节点 | 已有 |
| 钩子 | `subagent/end` | L1 退出 → blocked；L2 退出 → 通知 L1 | 已有 |
| 钩子 | 工具结果审计 | `piline_*` 调用留痕 | 已有 |
| UI | 决策弹框 + 待决策收件箱 + 聊天卡 | 三入口同源 | 弹框/卡片已有，**收件箱新增** |
| 表 | `node_runs`（=尝试） | 已有，收紧为每次必开新行 | 改造 |
| 表 | `agent_messages`（=询问记录） | 已有，新增 `consult` 类型和 `reply_to` | 扩展 |
| 表 | `events` | 人工动作补 `actor_session` | 扩展 |

## 12. 与「理想阻塞」的一处折中（如实说明）

`piline_ask_user` 与 `piline_consult` 都不阻塞（v0.4.0 起提问也不再使用宿主提问控件）：subagent 之间没有「调用后挂起等另一个 agent 回话」的原语。所以询问是「发起即返回 + 答案稍后推送」。对 Agent 的体验差异是：发问后它要么先做别的，要么结束回合等消息。按 R4（禁无上界等待），Skill 规定走前者。

## 12.1 DSH 硬限制（2026-12-08 真机确认）

被其他在线 Agent 持有的子 Agent（即 L2）调用交互提问会被 DSH 拒绝，原文：`human interaction is unavailable while the calling agent is owned by another live agent`。
v0.4.0 起 **L1 与 L2 的 `piline_ask_user` 走同一条路**：工具把整组题登记入库并立即返回回复正文清单，Agent 原样输出后结束回合；用户在该 Agent 的会话里直接回复，由它自己用 `piline_ask_answer` 入账（不惊动 L1/L0）；也可在 PiLine 插件页「待决策」卡片里逐题作答，一次确认后插件以**一条** `ask.answered` 消息把整组答案推给它。

## 12.2 真机复验后的补充约定（2026-12-08）

| 项 | 约定 |
|---|---|
| 回合结束 ≠ 退出 | `subagent/end` 每个回合都会触发；只有 error/refusal/aborted 才把 Task 置为 blocked，正常收尾只记 idle |
| 负责人领取 | 指派给其他 Agent 的节点，L1 领取被拒；指派给 L1 自身 Agent 的节点可领 |
| 发给主会话的通知 | 不走消息（根会话不能给自己发），写入界面通知 |
| 终止收口 | 实例置 closed、清空阻塞原因、清空全部就绪标记，再通知运行中实例 |
| 实例必须有会话 | L1 绑定 L2 时必须带 Agent 标识，否则询问/提问/告知返回 `actor/no-instance` |
| 同 Agent 共用一个 L2 | 同一 Agent 的多个节点共用一条预创建实例；bind 时实例已有存活会话一律复用（`reused:true`），只有实例会话已 closed/failed 才允许重派并更新会话 |

## 13. 分期

| 期 | 内容 | 验收 |
|---|---|---|
| R1 | 尝试模型收紧（每次 claim 开新行）、打回带 verdict、终止通知、人工动作留痕 | T02 场景重跑：打回一次后能看到 iteration 2 与打回理由；终止后 L1 收到通知 |
| R2 | `piline_ask_user`、`piline_ask_answer`、`piline_notify_user`、待决策收件箱 | Agent 登记整组提问并在回复正文输出清单 → 人在该 Agent 会话或插件页作答 → 一次入账，Agent 继续 |
| R3 | `piline_consult` 路由、`agent_messages` 扩展 | 开发节点问定义节点，环节状态不变 |
| R4 | 三个 Skill、L0 斜杠命令、启动前 dry-run 校验 | 对话一句话启动全流程 |
| R5 | 提示词快照保留期清理、环节成本表 | — |

## 14. 本次拍板记录

| 项 | 结论 |
|---|---|
| 决策入口 | 弹框 + 收件箱 + 卡片，三入口并存 |
| 提问类型 | 阻塞式提问与告知式分开 |
| D1 尝试模型 | 采用；实现载体 = `node_runs` |
| D2 横向通信 | 仅同任务内 |
| D3 Skill 排除 | 不做 |
| D4 启动入口 | 三种全支持 |
| Q1 提示词快照 | 落库，保留 30 天 |

## 15. 工作流级生命周期与人机协作节点（2026-12-08 拍板，待实现）

### 15.1 节点类型
节点固定三种类型，画布每个节点必须带类型标识（图标＋语义色，图例说明）；任务表格中的标识另行需求。

| 类型 | kind | 执行者 | 结束判据 |
|---|---|---|---|
| 机器 | `agent` | Agent 独立完成 | Agent 上报 `piline_node_complete` |
| 人类 | `human` | 人独立裁决 | 人在闸门卡/抽屉/收件箱点通过或打回 |
| 人机协作 | `collab` | Agent 与人在该 Agent 的会话里多轮对话 | Agent 认为谈拢后上报，**人确认**才完成；人可随时主动结束环节 |

- 人机协作节点仍必须指派一个 Agent；对话承载就是该 Agent 的会话（人可直接打开任意 L1/L2 会话对话）。Agent 主动弹窗提问的通道对「被其他在线 Agent 持有的子 Agent」不可用，属 DSH 限制；不影响人主动对话。
- 协作节点不设自动超时：无人参与时节点保持等待，并出现在待决策列表。
- 协作节点结束前，Agent 必须把结论写回 Task 描述（`piline_task_update`），作为后续环节输入。

### 15.2 启动与收尾定义：挂在「开始」「结束」节点上
工作流启动时做什么、结束时做什么，定义在该工作流的开始节点与结束节点的配置里，不设全局设置。每处配置分两类：

| 类别 | 内容 | 执行者 |
|---|---|---|
| 执行项 | 勾选式动作清单：创建任务目录（含自定义子目录结构）、创建隔离工作区（基线分支、分支命名规则）、收尾时保留/清理工作区、归档产物、生成总结报告 | **任务负责人（L1）**，插件把清单随派工单交给它并在完成时核验 |
| 交代 | 自由文本，写进派工单 | 任务负责人照办 |

- 开始节点与结束节点都是 L1 执行的步骤：任务启动 → 插件向 L1 发「开始节点就绪」并附上述配置 → L1 逐项执行并 `piline_node_complete` → 流程进入第一个业务节点；最后一个业务节点完成 → 结束节点就绪 → L1 执行收尾清单并上报 → 任务完成。
- **任务目录命名（2026-12-08 拍板，取代 12-06 的 8 位随机码）**：`<workspace>/dsh-piline/<YYMMDD>-T<三位编号>/`，如 `dsh-piline/261210-T008` 表示编号 T008 的任务，日期取任务创建日（北京时间）。任务编号统一三位（`T001`…，满三位后自然进位到四位）。
- **目录内容**：插件只创建任务目录本身与标识文件 `.piline-task.json`，不再预建 `notes/ artifacts/ work/`。目录里放什么由**工作流定义结构**（开始节点配置里的目录结构清单），由**任务自己填充**；工作流未定义结构时目录保持为空。
- 既有任务的目录与编号不回迁，沿用其 `tasks.temp_dir`。
- 插件负责把「执行项」做成可核验的清单（L1 上报时逐项声明完成情况并给证据），不替 L1 执行。

### 15.3 开始/结束节点的 Skill（2026-12-08 拍板，当晚落地）

> 落地状态：`piline-lifecycle` 已注册进 Skill 目录（`src/host/skills.ts`，`LIFECYCLE_SKILL`）。
> 真机 T010 曾暴露缺口——节点声明了该 Skill 但插件没有注册，`skill` 工具返回 unknown，
> L1 只能按 prompt 硬做并把偏差写进 Note。现已在目录里，`rp-r5` / `rp-r7` /
> `lifecycle-nodes` 三处守卫锁定「必须存在且讲到逐项执行与取证」。

- 开始、结束节点支持 Skills 字段；插件内置生命周期 Skill `piline-lifecycle`，默认挂在这两个节点上，内容：如何读取执行项清单、逐项执行、逐项回报证据、如何处理交代文本。
- 执行者是任务负责人；Skill 并集规则与业务节点一致（节点 Skills ∪ 负责人 Agent 的 Skills）。

### 15.4 斜杠命令注册与诊断（2026-12-08）

- **注册改为依赖注入式**：`commands`／`skills`／`tools` 三个宿主服务一律经 `ctx.inject([name], scope => …)` 注册，不再激活时刻快照 `ctx.get(...)`（快照过早会拿到 undefined，导致 `/piline-*` 六命令在 Web GUI 消失）。注册经 `scope.effect(fn, 'piline: command <name>')` 绑定生命周期，防重复与泄漏。宿主 ctx 无 `inject` 时（测试 fake）退回快照注册。
- **失败可见**：任一服务最终不可用时 `console.warn('[piline] <name> service unavailable…')` 一次，不静默跳过。
- **诊断 action**：`POST /api/piline/action`，`{ type: 'piline.diagnostics', payload: {} }` → `{ commands, skills, tools, registeredAt }`；三列只统计**实际注册成功**项（register 成功才记录，非硬编码清单）。
- **会话探针**：同 action 传 `payload: { sessionId }` 时追加 `commandsForSession`＝用该会话真实 Agent 调 `commands.list(agent)` 的名字数组（拿不到 Agent 返回 `error` 原因，不伪造）；另附 `commandsInstanceInfo`（注册落在根实例还是注入实例）。可见性由 **CommandRuntime 实例自身的 ctx** 决定（register 内部 `this.layers.effect(this.ctx, …)`），与调用方 scope 无关——故注册目标一律优先根实例。

### 15.5 开始/结束节点的字段与执行（2026-12-08 落地，Geeson 拍板）

| 项 | 规则 |
|---|---|
| 字段对齐 | 开始/结束节点与业务节点**完全同形**：`prompt`（系统提示词）、`skills`、`models` 三个字段同名同义，图模板（`graph_nodes`）与任务实例（`nodes`）都存，列名一致（`prompt` / `skills_json` / `models_json`）。不再有「marker 只能改名字」的特殊分支。 |
| 执行者 | 开始/结束节点**由任务负责人（L1）执行**：开始节点在任务启动时置 `is_ready=1` 并派工给 L1；L1 `piline_node_claim` → 按 `prompt` 与 `skills` 做启动动作 → `piline_node_complete`；之后第一个业务节点才 `is_ready=1`。结束节点在最后一个业务节点完成后置 `is_ready=1` 并派 `task.nearing-end`；L1 完成 E 之后任务才 `completed`（`completed_end_node_id` 记 E，`outcome` 取 E 的 outcome，缺省 success）。 |
| 权限 | 只有该任务的 L1 可 claim 开始/结束节点；L2 调 `piline_node_claim` 被拒（`node/not-claimable`）。 |
| 派工载荷 | `node.ready` / `task.nearing-end` 的 payload 与业务节点同构：含 `nodeName`、`nodeRole`、`prompt`、`skills`（并集）、`nodeSkills`、`model`、`nodeModels`、`requires`（S/E 为 `L1`）。 |
| 重启对账 | `reconcileTasks` 不再替 L1 收口：只把「入边全部完成」的结束节点置 `is_ready=1` 并留 `task.reconciled` 事件。 |
| 迁移 | schema v13：`nodes` 新增 `skills_json TEXT NOT NULL DEFAULT '[]'`（`db/workspace/013_nodes_skills.sql`）；老任务该列取默认空数组。 |

**真机验证（2026-12-08 23:3x，T010 / T011）**

| 检查点 | 证据 |
|---|---|
| S/E 的 skills 进任务快照 | `node_runs.skills_snapshot`：S 与 E 均为 `["piline-lifecycle"]`，业务节点为 `[]`（未配） |
| S/E 由 L1 执行 | T010/T011 事件链均为 `task.start → claim/complete(S) → claim/complete(1) → claim/complete(E) → task.complete`；E 的事件备注是「收尾节点由任务负责人完成」 |
| prompt 真被执行（不是装饰） | T010/T011 任务目录里出现 `work/` 与 `spec/`——正是 S 的 prompt 第一条；`Note` 三键 `goal/ac/outcome` 齐全（T010 还多一个 `files.at_end`） |
| Skill 可加载 | T011 的 L1 回报「已加载 piline-lifecycle（skill 工具，skill_content 返回成功）」，并在 outcome 里写明「piline-lifecycle Skill 已成功加载」；对比 T010 同一节点报的是「unknown（未安装）」 |
| 收口语义 | 两个任务的结束节点都由 L1 claim→complete，之后任务才 `completed` |

## 16. 项目提示词与三层提示词顺序（2026-12-09，阶段 1 落地）

### 16.1 三层顺序（约定，阶段 2 接线）

运行时给 L1/L2 组装提示词时，固定按以下顺序拼接，每层之间空一行分隔；后层不得覆盖前层：

1. **项目提示词**（本阶段落地存储）：当前工作区（项目目录）一份，相当于项目 AGENTS.md 宪法。
2. **Agent 提示词**：Agent 行的 `base_prompt`，统一读取口径＝共享纯函数 `agentBasePrompt(agentRow)`（service.ts 导出；去首尾空白，空则空串）。阶段 1 只定口径，不改 tasks.ts/dispatch.ts 的现有拼接。
3. **环节提示词**：节点 `prompt`（现有派工载荷已带）。

### 16.2 阶段 1 落地范围（只做数据层）

| 项 | 内容 |
|---|---|
| 存储 | 工作区库新表 `workspace_settings`（STRICT KV，v14 迁移 `db/workspace/014_workspace_settings.sql`）；键 `project_prompt`，值为提示词原文（不包 JSON）；空串/缺行＝未配置 |
| 校验 | `normalizeProjectPrompt`：必须是字符串；上限 131072 字符（UTF-16 计长），超出抛 `PilineError('workspace.prompt/invalid', …, 400)`；允许空串（清除）；纯空白视为空串；除纯空白外不 trim 内文 |
| 服务 | `projectPrompt()`（未配置返回 ''）、`setProjectPrompt(p)`（空串删行、非空 upsert；写 `events` 记录 type=`workspace.prompt.save`、`subject_kind='workspace'`（v15），note 只写字符数不写正文） |
| state | `/api/piline/state` 新增 `workspaceSettings: { projectPrompt, projectPromptChars }` |
| UI action | `workspace.prompt.save`，payload `{ prompt }`，返回最新 state |
| L0 工具 | `piline_workspace_prompt_get`（只读）；`piline_workspace_prompt_update { prompt }`（写入，经 auditWrite；调用前必须向用户展示并确认） |
| 不做 | 注入到运行时（阶段 2 已落地，见 §16.3）、设置页 UI（阶段 3） |

### 16.3 阶段 2：运行时注入（2026-12-09 落地）

三层提示词经两条互补通道注入，分层标题共用 tasks.ts 的一套常量（`## 项目提示词` / `## Agent 提示词`，派工单第 3 层标题 `## 任务说明与环节协议`、分区第 3 层标题 `## 环节提示词`）；空层整层省略，不留空标题，层内文不 trim。

**通道 A：派工单通道（确定性拼接，不依赖宿主服务）**

| 项 | 内容 |
|---|---|
| 纯函数 | `layeredPrompt({ projectPrompt, agentPrompt, task, dir, role, agentName, extraLines })`（tasks.ts 导出；底层 `promptLayers` 也导出供分区复用） |
| L1 启动 prompt | `runTask()` 组 prompt 改走 layeredPrompt：第 2 层＝`agentBasePrompt(l1AgentRow)`，第 3 层＝`l1ProtocolLines()` |
| L2 派工单 | `bindL2()` 返回的 `l2Prompt` 改走 layeredPrompt：第 2 层＝被绑定 Agent 的 `base_prompt`，节点 prompt 保持在 `l2HandoffLines`（第 3 层内） |
| 快照 | `claimNode()` 写 `node_runs.prompt_snapshot` 时记录完整三层文本；Agent 行取领取者绑定行的 `agent_id`（L1 绑定在 runTask 里已带 `task.l1_agent_id`） |
| L1 启动 prompt 落库 | `task_revisions` 一条记录：`event_type='task.l1-start-prompt'`，`payload.prompt` 存实际发出的全文（复用现有表，零迁移） |

**通道 B：系统提示词分区通道（宿主级保证，不依赖 L0/L1 转交）**

| 项 | 内容 |
|---|---|
| 分区名 | `piline/project-context`；`order = 4000`（宿主内置分区占用 -1000…3100 与 5000…10200，4000 落在 MCP_SERVERS 3100 与 TOOLS_SDK 5000 之间的空带） |
| 注册点 | src/host/prompt-section.ts 的 `registerProjectPromptSection(ctx, service)`；plugin.ts `inject` 数组声明 `'systemPrompt'`，宿主无该服务时 try/catch 防御降级（返回 null，不炸插件加载） |
| 判定 | 用会话 `session.header.cwd` 与各已打开工作区路径比对（绝对路径解析后等于根或在其下）；不属于任何 PiLine 工作区 → 返回空串 |
| 层次 | 第 1 层＝该项目提示词；在所有已打开工作区按 `session_id` 查 `agent_sessions` 绑定（禁用 roleOf 等切工作区方法）：查到 → 第 2 层＝绑定 Agent 提示词、第 3 层＝绑定节点 prompt（未绑节点省略）；未绑定 → 只带第 1 层 |
| 插值 | `interpolate: false`——项目/Agent 提示词是用户原文，禁变量插值 |
| 待证 | 空串返回时宿主的实际处理（是否整段省略）未实测，不加占位兜底 |

**E：未绑定身份不许领节点（2026-12-09 拍板）**

| 项 | 内容 |
|---|---|
| 绑定推导 | `bindL2` 未传 `agentId` 时按 `nodeId` 指派自动推导：节点指派给具体 Agent 取该 Agent；`l1_owner` 取任务 `l1_agent_id`；两者都推不出 → `agent/unresolved` 400 |
| 领取闸 | `claimNode` 调用者绑定行 `agent_id` 为空 → `actor/no-agent` 403；L1（runTask 绑定带 agentId）不受影响；「指派给具体 Agent 的节点 L1 不可代领」等既有规则不变 |
