# dsh-piline 入口索引（站点 IA）

- 最后更新：2026-12-22（T017 启用）
- 本仓是 DSH 插件，没有 URL 路由；「路由」列用**面板／视图标识**。页面的长期不变量见对应页面卡，规则见 `docs/specs/DESIGN.md`。
- 只在新增、删除、改名、改挂载时更新本文件。所有路径相对项目根，须真实存在（由门禁 `docs-links` 核对）。

## 页面清单

| 编号 | 页面 | 面板／视图标识 | 入口文件 | 页面卡 | 准入 | 状态 |
|---|---|---|---|---|---|---|
| 01 | 任务 | `tab=tasks`（工作区面板） | `src/client/features/tasks/TasksView.tsx`（`TaskWorkspace`；流水线视图 `src/client/features/tasks/PipelineView.tsx`；详情抽屉 `src/client/features/tasks/TaskDetailDrawer.tsx`） | [01-tasks](../pages/01-tasks.card.md) | DSH 宿主内可见；依赖当前会话所属工作区 | active |
| 02 | 工作流 | `tab=workflows`（工作区面板与全局面板各挂一次） | `src/client/features/workflows/WorkflowWorkspace.tsx` | [02-workflows](../pages/02-workflows.card.md) | DSH 宿主内可见；全局面板操作共享模板，工作区面板操作本工作区实例 | active |
| 03 | Agent | `tab=agents`（工作区面板与全局面板各挂一次） | `src/client/features/agents/AgentPage.tsx` | [03-agents](../pages/03-agents.card.md) | 同上 | active |
| 04 | Skill | `tab=skills`（工作区面板与全局面板各挂一次） | `src/client/features/skills/SkillsPage.tsx` | [04-skills](../pages/04-skills.card.md) | 同上 | active |
| 05 | 设置 | `tab=settings`（工作区面板与全局面板各挂一次） | `src/client/features/settings/WorkspaceSettingsPage.tsx`（工作区）；全局面板内联于 `src/client/features/shells/GlobalPanel.tsx` | [05-settings](../pages/05-settings.card.md) | DSH 宿主内可见 | active |
| 06 | 待决策（闸门） | 任务页顶部 `DecisionPanel` 与底部停靠栏 `InboxDock` | `src/client/features/gate/DecisionPanel.tsx`、`src/client/features/gate/InboxDock.tsx`（取值逻辑 `src/client/features/gate/gateEvidence.ts`） | [06-gate](../pages/06-gate.card.md) | DSH 宿主内可见；只有被指派的人机协作环节才出现裁决卡 | active |

面板壳：工作区面板 `src/client/features/shells/WorkspacePanel.tsx`（挂为宿主侧栏），全局面板 `src/client/features/shells/GlobalPanel.tsx`（挂宿主 `main` 槽位）；公共壳件 `src/client/features/shells/PanelShell.tsx`；挂载入口 `src/client/index.tsx`。

## 宿主挂载位（T022 新增）

| 挂载点 | 宿主槽位 | 入口文件 | 说明 |
|---|---|---|---|
| 聊天区右上角「待决策」按钮 | `conversation.session.header.utilities`（id `piline.inbox`） | `src/client/features/gate/ChatInboxButton.tsx` | 仅 PiLine 会话且有待决策时显示；角标＝卡片数；点击弹最新一张 |
| 全屏决策弹框 | `shell.overlay`（id `piline.fullscreenDecision`） | 同上（`FullscreenDecisionMount`） | 遮罩盖住整个 DSH；与插件页共用 `DecisionPanel` |

## 斜杠命令（6 条）

来源：`src/host/transport/commands.ts`。命令只在**新开的会话**里可见。

| 命令 | 作用 |
|---|---|
| `/piline-run` | 启动任务：`/piline-run <工作流名> <需求一句话>`，先做启动前校验 |
| `/piline-tasks` | 列出运行中与待人工决策的任务 |
| `/piline-workflows` | 列出可用工作流及已发布版本号 |
| `/piline-pause` | 暂停任务，参数为任务编号或任务 id |
| `/piline-resume` | 恢复已暂停的任务 |
| `/piline-stop` | 终止任务（危险）：60 秒内执行两次才终止 |

## HTTP 路由（8 条）

来源：`src/host/transport/routes.ts`。另有两条 action 路由（`/api/piline/action`、`/api/piline/global/action`）与一条事件流（`/api/piline/events/v2`），写操作统一走 action 路由。

全局只读 action：`skills.stats`、`skill.read`、`link.open`（T020 链接打开）、`host.addresses`（T024 本机地址候选）；写操作统一走 `/api/piline/action`（须带 `sessionId`，T024 起缺失即 `workspace/unresolved`）。

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/api/piline/state` | 工作区状态（须带 `sessionId`） |
| GET | `/api/piline/catalog` | 工作区目录数据 |
| GET | `/api/piline/global/state` | 全局设计状态 |
| GET | `/api/piline/global` | 全局运行状态 |
| GET | `/api/piline/global/export` | 导出全局工作流 |
| GET | `/api/piline/export` | 导出工作区工作流 |
| POST | `/api/piline/global/import` | 导入全局工作流 |
| POST | `/api/piline/import` | 导入工作区工作流 |

## 已退休

| 编号 | 页面 | 原因／日期 |
|---|---|---|
| — | 聊天侧闸门提示条、`piline_gate` Action Card、宿主提问控件 | v0.4.0 删除，不再开发（`AGENTS.md` §3） |
