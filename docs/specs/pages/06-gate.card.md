# 待决策（闸门）（页面卡）

- 页面标识：`gate`
- 路由：任务页顶部 `DecisionPanel` 与底部待决策条 `InboxDock`（T025 起停靠栏外壳移除）
- 入口文件：`src/client/features/gate/DecisionPanel.tsx`、`src/client/features/gate/InboxDock.tsx`
- 最后更新：2026-12-23（T025）

## 定位

为被指派到人机协作环节的人解决「现在要我确认什么、依据是什么、我能选哪些」。

## 准入与出入

- 谁能进：DSH 宿主内可见；只有存在待人裁决的环节时才出现卡片。
- 从哪来：任务页顶部与底部停靠栏；待决策数量在页签上显示角标。
- 离开去：提交裁决后卡片消失；点环节可进任务详情或对应会话。
- 不包含：聊天输入框上方的闸门提示条、`piline_gate` Action Card、宿主提问控件——v0.4.0 已删除。（`AGENTS.md` §3）

## 长期不变量

- 人工裁决只走插件页的待决策卡片。（`AGENTS.md` §3）
- 人机协作（collab）环节的最终确认卡只有「完成」与「补充意见」两个选项，不给打回与终止；人工（human）环节才有打回与终止。（`tests/client/inbox-blocked-card.test.mjs`；`tests/integration/collab-feedback.test.mjs`）
- 补充意见必填并记事件，环节回到就绪并派回原执行会话，不计返工次数。（`tests/integration/collab-feedback.test.mjs`）
- 卡片上的结论、备注、受阻原因只经纯函数从结构化数据取值；界面不直接读 Task Note 的固定键，不用中文文案正则识别受阻。（`tests/client/inbox-blocked-card.test.mjs`；`tests/integration/gate-generic.test.mjs`）
- 同一环节有未答或过期的提问时，不派生受阻卡。（`tests/client/inbox-blocked-card.test.mjs`「v0.6 配对防护」）
- 决策弹框宽度：提问卡与受阻卡 840px、裁决卡 1230px，上限是所在面板内宽减左右各 16px（窄面板自动收窄，不超出面板）；正文文字比控件大一档，按钮、选项行与间距不随弹框放大。（T018）
- 聊天区右上角「待决策」入口：挂宿主 `conversation.session.header.utilities`（「更多操作」之前）；当前会话是 PiLine 会话且有待决策才显示，角标数＝待决策卡数（>99 显示 99+），新决策卡出现时按钮脉冲一下；非 PiLine 会话隐藏；不做左侧栏图标角标。（T022）
- 全屏决策弹框：右上角入口点击弹出最新一张（从新到旧），经宿主 `shell.overlay` 挂载，遮罩盖住整个 DSH 窗口；宽度沿用同一组口径（840／1230px，上限为窗口内宽减左右各 16px），窗口内居中、超高内部滚动；提交后消失，再点出下一张。（T022）
- 两类挂载位置（右上角全屏／插件页内）共用同一份 `DecisionPanel` 代码与同一 CSS 规则（`min(类型上限, 容器内宽−32)` 且 ≥`min(360, 容器内宽−32)`，各自容器内居中、全屏带 PiLine 主题作用域）。（T022 §8 C-37）
- 询问类决策卡默认折叠头部信息（任务名、环节名、决策卡编号，detail-toggle 可展开），默认可见：任务编号、提问 Agent（头像与名字）、第 n／N 题、题目与详情、选项、输入框、按钮；三类弹框统一上下单列结构（T022 §8 C-38）：顶行（号召＋类型色标）→ 信息行（发起 Agent 头像＋名字＋卡编号，询问另有右对齐题号）→ 详情行（任务编号·任务名·环节名，默认折叠）→ 背景模块（询问＝题目＋描述；等待＝流程/交付/提示/备注/决策记录全常显；受阻＝环节名＋原因＋执行者）→ 选择与回应 → 按钮行；行内无 ✕，关闭＝稍后／Esc／点外面。
- 选项去掉圆点／方点标记，只用高亮表示选中；多选题有明显「可多选」提示（`decision-multi-hint`）。（T022）
- 入口按钮为透明底纯图标（无方底），角标实心圆用品牌色白字压图标右上。（T022 §9.A C-24B）
- 详情按钮独占一行、无框带三角（▸，aria-expanded），展开带 max-height 滑动过渡；展开逐项一行带字段标题（任务编号／任务名／环节名），三项与按钮左缘对齐、长文本换行不裁。（T022 §9.A C-38.D / §10 C-44.1）
- 弹框背景分区带区标题与分割线：等待＝环节全览／交付内容／任务备注／决策记录；询问＝标题／内容。（T022 §9.A C-38.B）
- 卡编号为标签样式（边框＋圆角＋内边距）；选项字母放大（micro×3.5）、无框、与两行文案垂直居中，标题/说明两行左对齐，选项行高 ≤58px（无字母选项 44–58px）。（T022 §9.A C-38.T / §10 C-44.2）
- 三类决策卡草稿存浏览器本地存储：询问 `piline.askDraft.v1:<messageId>`、等待/受阻 `piline.gateDraft.v1:<taskId>:<nodeId>`（choice/dest/comment）；稍后／点外／Esc 收起保留、重开恢复；提交成功清掉；决策卡已不存在时丢弃。（T022 §8 C-39）
- 待决策区去壳（T025）：底部停靠栏外壳已移除——折叠细栏、拖高度把手、键盘微调与展开/高度记忆都不存在；有卡时渲染「一行横向卡片（`inbox-row`，真横向滚动、不换行、单卡宽 ≤320px、全局最新在前）＋一行居中筛选按钮（`inbox-filters`，类型＝全部/受阻/重决策/轻询问，任务＝全部任务/各任务）」，无卡时整块不渲染、任务列表占满。（T025，验收契约 `.piline/tasks/261222-T025/验收/T025.md` §1 AC-7/AC-9）
- 待决策卡类型标签固定右上角、与时间同侧，两者 top 距卡顶 ≤12px、标签右缘与时间左缘间距 ≤2px；卡片四行信息（任务／来源／摘要／页脚）不变。（T025，验收契约 §1 AC-8）
- 测试锚点（T025 增补）：`inbox-row`、`inbox-card`（`data-kind`、`data-task-id`、`data-ts`）、`inbox-filters`、`inbox-filter`（`data-group`、`data-value`）。（T025）
- 测试锚点：`chat-inbox-button`、`chat-inbox-badge`、`decision-dialog`、`decision-dialog-head`、`decision-dialog-detail-toggle`、`decision-option`（data-key）、`decision-multi-hint`、`decision-btn-later`。（T022）

## 跨页关系

- 挂在任务页（01）；裁决结果驱动任务的环节状态。

## 相关代码与测试

- `src/client/features/gate/gateEvidence.ts`、`src/client/features/gate/decisionMessage.ts`
- `tests/client/inbox-blocked-card.test.mjs`、`tests/client/decision-markdown.test.mjs`、`tests/unit/decision-message.test.mjs`、`tests/integration/human-gate-rework.test.mjs`
- 门禁：`npm run gate`
