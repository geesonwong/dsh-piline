# v0.6 基础机制优化（运行停滞与受阻卡分离）

> 状态：**进行中**（2026-12-18，分支 `v0.6.0`；第一批：运行停滞自动换会话 + 询问/受阻配对防护）。
> 范围：dsh-piline v0.6.0。口径来源：Geeson 2026-12-18 对受阻卡产品边界与“询问卡 + 受阻卡成对出现”的确认。

## 1. 问题

- “执行者两次停下未交付”原先被引擎直接标为受阻，生成一张没有人工动作的受阻卡；用户必须点“解除”，但点完只是让同一个 Agent 再跑一次。
- Agent 发问后、人还没回答时，旧数据/异常路径可能让同一环节同时出现询问卡和受阻卡。
- 2026-12-17 至 12-18 的 Creess / dsh-piline 记录里共 19 次 `node.block`：8 次为引擎“两次停下未交付”自动受阻，11 次为执行者主动 `piline_node_block`；当前无阻塞节点。

## 2. 第一批改造

### 2.1 运行停滞不再直接转人工受阻

- `src/host/domain/session.ts`：L2 正常结束回合但环节仍未交付时，仍先在同一会话内自动催办 2 次；第 3 次停下不再直接 `blockNodeForHuman`。
- 改为 `autoRespawnStalledNode`：关闭本轮运行记录、释放租约、环节回到 `not_started/is_ready=1`、实例 `session_id` 置空并回到 `planned`，由 L2 巡检用**同一个 Agent** 自动派生新会话接手；新会话使用唯一名字（由 `node.respawn` 事件触发重试命名）。
- 每次自动换会话写 `node.respawn`（payload `auto:true`）和一条 `notify/warn` 通知；不写受阻事件、不出受阻卡。人工操作者也无需点任何东西。
- 同一环节最多自动换会话 2 次（`PILINE_L2_AUTO_RESPAWN_MAX`，默认 2）；仍反复停下才回到受阻卡，此时给的是“已自动更换会话仍失败”的真实运行异常，供人决定改派/终止。
- 续做次数按最近一次 `node.respawn` / `node.resolve` / `node.reassign` 之后重新计数，避免一次受阻解除后每停一次立刻再次受阻。

### 2.2 询问卡与受阻卡不再成对

- 后端 `onSubagentEndDomain`：该环节有 `pending/expired` 提问时不催办、不计数、不自动受阻；`blockNodeDomain` 也拒绝在未答提问期间标受阻。
- 前端 `DecisionPanel.decisionCards` 增加配对防护：按 `taskId:nodeId` 收集当前未答/过期提问，若该环节已有提问卡，跳过它的受阻卡。即使旧数据里节点已是 `blocked`，也不会同时显示两张卡。
- `piline_node_block` 工具描述收紧：只用于规则外确实做不下去；等待回答/裁决必须用 `piline_ask_user`。

## 3. 验收

- `tests/integration/agent-messaging.test.mjs`：两次催办后第 3 次停下自动换会话、不出 `node.block`/受阻通知、新 L2 绑定同一实例并收到派工；等回答期间不催办/不受阻。
- `tests/client/inbox-blocked-card.test.mjs`：同一环节存在未答/过期提问时，受阻卡被跳过。
- 另需覆盖反向探针、四道门禁与热重载。

## 4. 下一步候选（未落地）

- 真正有外部依赖的受阻卡：卡片上直接给出人工动作与“需要你做什么”；
- 运行异常的任务级可视化（重试/换会话/死信）；
- 明确单任务并发策略与工作流版本升级策略。
