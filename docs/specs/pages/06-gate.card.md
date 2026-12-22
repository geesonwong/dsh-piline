# 待决策（闸门）（页面卡）

- 页面标识：`gate`
- 路由：任务页顶部 `DecisionPanel` 与底部停靠栏 `InboxDock`
- 入口文件：`src/client/features/gate/DecisionPanel.tsx`、`src/client/features/gate/InboxDock.tsx`
- 最后更新：2026-12-22（T018）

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

## 跨页关系

- 挂在任务页（01）；裁决结果驱动任务的环节状态。

## 相关代码与测试

- `src/client/features/gate/gateEvidence.ts`、`src/client/features/gate/decisionMessage.ts`
- `tests/client/inbox-blocked-card.test.mjs`、`tests/client/decision-markdown.test.mjs`、`tests/unit/decision-message.test.mjs`、`tests/integration/human-gate-rework.test.mjs`
- 门禁：`npm run gate`
