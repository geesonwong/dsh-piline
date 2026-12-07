# PiLine DSH 插件 v0.9 实现报告

日期：2026-12-06  
范围：Geeson 离开电脑前确认的三小时骨架目标  
状态：**可安装、可运行、可走主链路**；真实 DSH Agent 运行时后置。

## 1. 本轮按你的决定实现

- 全局定义：全局页管理共享工作流 / Agent；工作区**只读引用**，可复制成工作区自己的定义。
- 任务来源：工作区可以直接使用全局工作流建任务；任务钉住创建时的版本，全局之后改版不影响已有任务。
- 工作区可见：工作区自己的定义 + 全局共享定义同时出现在工作流和 Agent 列表。
- 入口：左侧 PiLine 是全局管理；对话顶部 PiLine 标签和右侧 Sidebar 的 PiLine 是当前工作区。
- 视觉：继续以 `interaction-prototype.html` 为唯一基线；先骨架和可用，美化后置。

## 2. 已完成

### 2.1 双作用域数据

- 全局库：`$DSH_PROFILE_DIR/dsh-piline/global.db`
  - `global_agents` / `global_agent_skills`
  - `global_graphs` / `global_graph_versions`
  - `global_graph_nodes` / `global_graph_edges` / `global_node_assignments`
- 工作区库：`<workspace>/.dsh/dsh-piline/piline.db`
  - 原有任务 / 工作流 / Agent / 实例表不变。
  - 使用 `clone:` 前缀保存“任务用的隐藏快照”，避免两个 SQLite 文件之间做外键。
- 工作区复制全局定义时产生正常 UUID 的本地定义，可编辑、可发布。
- 工作区工作流可以指派全局 Agent；保存时自动复制到工作区本地，任务仍只用本库。

### 2.2 工作流

- 新建、草稿编辑、保存、发布。
- 发布后不可改；改版自动生成新草稿。
- 节点：Start / End / Agent / 真人；边：flow / rework。
- 工作区直接使用全局工作流创建任务，自动生成版本快照。
- 工作区可复制全局工作流为本地草稿。
- JSON 导出 / 导入；全局和工作区都支持。
- 导入默认生成草稿，key 冲突自动加后缀。

### 2.3 Agent

- 新建、编辑名称、角色、tier、模型、头像种子、基础提示词、Skills。
- 全局 Agent 在全局页编辑；工作区只读，保存动作转成“复制到工作区”。
- 工作区 Agent 页同时显示本地和共享 Agent，并标“共享”。
- 节点分配支持全局 Agent，保存时落本地副本。

### 2.4 任务

- 从已发布工作流建任务；选择器可区分本地工作流和共享工作流。
- 开始任务、完成节点、人工确认、终止任务、返工接口保留。
- 任务详情、节点详情、Focus、展开/折叠、负责人、相对时间与悬停绝对时间。
- 共享工作流创建的任务会显示在对应的“共享研发流程”分组里。

### 2.5 入口

- 左侧边栏 PiLine → 全局设计页（工作流 / Agent；无任务）。
- 对话顶部 PiLine → 工作区完整视图。
- 对话顶部 PiLine 按钮 → 右侧 Sidebar 的紧凑 PiLine 标签。
- 深浅色跟随 DSH 的 `prefers-color-scheme`。

### 2.6 服务接口

- 工作区：`GET /api/piline/state?sessionId=`、`POST /api/piline/action`、`GET /api/piline/export`、`POST /api/piline/import`
- 全局：`GET /api/piline/global/state`、`POST /api/piline/global/action`、`GET /api/piline/global/export`、`POST /api/piline/global/import`
- UI：`GET /api/piline/ui?scope=global|workspace`
- 全局定义不通过工作区接口写入。

## 3. 验证

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --test dsh-plugin/tests/*.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" dsh-plugin/db/verify.mjs
```

结果：

- **53 tests pass / 0 fail**
- `db/verify.mjs` **ALL PASS**
- 插件已加载：Host + Client，`application: applied`
- ego-browser 已登录 DSH 实际页面，走过：
  - 全局页（工作流 / Agent）
  - 对话顶部 PiLine 标签
  - 右栏 PiLine 紧凑页
  - 全局工作流建任务、任务开始/完成
  - 工作区复制全局工作流、复制全局 Agent
  - 全局改版、发布、工作区使用新版本

截图：

- `design/verify-global-dark.png`：全局设计页（深色）
- `design/verify-right-sidebar.png`：对话标签 + 右栏 PiLine
- `design/verify-workspace-tasks.png`：工作区任务
- `design/verify-workspace-graphs.png`：本地 + 共享工作流
- `design/verify-workspace-agents.png`：本地 + 共享 Agent

## 4. 明确未完成 / 后置

- **真实 DSH Agent 运行时**：当前 `agent_instances` 是本地记录，`session_id` 仍为空；没有真正收消息、`send_message`、自动推进、L1-X。
- Remote RPC / 多机同步未接。
- 全局页没有单独的“工作区总览”板块；本轮优先设计能力。
- 全局种子自带一个共享示例工作流，便于首次打开验证；真实使用时可忽略或改版。
- 工作流画布的可视化编辑继续沿用原型交互；细节美化后置。
- Gemini 独立代码审查**尚未发送**，等你确认本报告后再送。

## 5. 建议的下一轮

1. 接 DSH Agent 运行时：L1/L2 真正绑定 session、收消息、推进节点。
2. 把全局共享定义做成可管理的目录（分组、标签、搜索）。
3. 视觉与窄宽细节打磨（全局/工作区/右栏三套密度）。
4. Gemini 独立审查 + 安装包回归。

## 6. Gemini 独立代码审查

- 审查 Agent：`gemini-review-3`（XLUE OpenAI / Gemini 4 Argon，零共享上下文、只读）。
- 原始结论：3 P0 + 9 P1 + 5 P2。
- 已修复全部 P0 与 P1：任务工作流画布崩溃、全局 DDL 约束、跨工作区串库、Agent 种子/提示词映射、Focus 与节点完成、抽屉刷新、返工上限、发布连通性、clone 同步等。
- 修复后：**53 tests pass / 0 fail**，`db/verify.mjs` ALL PASS，EGO 实测任务画布、Agent 详情、右栏与全局页正常。
- 完整审查与修复对照：[code-review-gemini-v0.9.md](./code-review-gemini-v0.9.md)
- 剩余 P2：旧 React 死代码、CLI 验证脚本未加载 global design/seed、state N+1、global seed 启动重跑。

## 7. UI 官方形态与实时更新

- 移除 iframe/HTML 壳，改为 React 组件直接注册到 5 类 DSH slot：`main#piline`、`sidebar.panellist`、`conversation.view`、`conversation.session.header.utilities`、`sidebar.right.pane.tab` / `title`。
- 官方 `ctx.remote`/`wire.view` 对纯 JS 插件不可用（Remote 需生成期 Typert，wire.view 只 fold Session log）；数据层采用 **Host JSON + SSE** 最小替代：
  - `GET /api/piline/events`，`ctx.webServer.register` exact 路由，`auth: 'required'`；
  - 写事务提交后 revision 广播；客户端 EventSource 收到后拉一次 state；
  - 15s heartbeat、peer-abort/socket-close 清理、写响应 rev 跳过自身回声；
  - 无 WebSocket、无 MCP、无轮询。
- 实机验证：零 iframe、五 slot 正常、非 UI 路径写后页面无操作自动更新、跨页签同步、heartbeat 保持。
- 53/53 tests、`db/verify.mjs` ALL PASS。


## 8. 自动化控制面与 Task 模型

- 新增 DB v2：`tasks.priority/cycle/temp_dir/revision/archived_at`，`agent_sessions`、`node_leases`、`dispatches`、`task_revisions`、`agent_tool_audit`；旧库可重复迁移。
- 原生 DSH Tools（无 MCP）：`piline_run`、Task/Node、artifact、Agent 树、Workflow/Agent CRUD、人工闸门；按 `exec.agent.id` 绑定与角色门控。
- 一键启动：`task.run` 通过 `ctx.subagents.startActivation` 从当前 L0 派生真实 continuable L1；实测 L1 调用 `piline_task_get`/`piline_node_claim`。
- dispatch outbox：node 完成后自动投递 L1/下一节点；dedupe、退避、dead-letter；修复了 `sendMessage` 解构丢失 this 的真实缺陷。
- Task 临时目录：`<workspace>/dsh-piline/<8位随机码>/`；L1 prompt 注入目录与协作铁律。
- Action Card：当前 DSH 纯 JS 插件无法创建 Action Card proposal，降级为 `ctx.userQuestions`（选项语义保留）。
- 53/53 tests、`db/verify.mjs` ALL PASS。

## 9. L2 闭环与自定义 Action Card

- L1 启动 prompt 已补齐分工判据、L2 派生/`piline_agent_bind`、human Node 禁代做、`piline_node_complete`、引擎 dispatch。
- 修复 dispatch 时序缺口：L2 instance 预建但无 session 时向 L1 发 `requires='L2'`；bind 后幂等补发 L2 `node.ready`。
- 新增 `tests/e2e-flow.test.mjs`：Start→L1 N1→L2 N2→End，覆盖 dispatch 去重、越权 human、终态停止；**53/53 tests**。
- 自定义 Action Card：Host 注册 `piline_gate` kind + Client Body；proposal 由根会话的 `action-card` fence 产生；L1 通过 `piline_human_card` 请求根会话输出。已探针确认 Client `actionCards` 可用。
- `task.create` 服务端强制 `description`；UI/piline_run 同步。

## 10. 真机 L2 验证

- 合成图 Start→N1(l1_owner)→N2(developer)→End，真实 `task.run` 派生 L1 `aud-t02-ed0e`。
- L1 亲自完成 N1；引擎 dispatch 到 L1，L1 派生 L2 `dev-t02`（session `c83e6291…`），`piline_agent_bind` 绑定 node 成功。
- L2 真实 `piline_node_claim` + `piline_node_complete`；引擎自动完成 End，Task=completed/success。
- 验证后已清理 T02 与测试 L1/L2；工作区仅保留 T01。该真机证据证明 L1→L2→End 引擎链路可用（LLM 执行质量另论）。
