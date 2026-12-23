# Agent（页面卡）

- 页面标识：`agents`
- 路由：工作区面板 `tab=agents`；全局面板 `tab=agents`
- 入口文件：`src/client/features/agents/AgentPage.tsx`
- 最后更新：2026-12-22

## 定位

为流程搭建者解决「有哪些 Agent、谁能干什么、怎么和它直接对话」。

## 准入与出入

- 谁能进：DSH 宿主内可见；全局面板管理共享 Agent，工作区面板管理本工作区 Agent。
- 从哪来：面板页签；工作流编辑器里指派环节负责人。
- 离开去：Agent 直接对话（`src/client/features/agents/AgentChat.tsx`）。
- 不包含：给 Agent 或节点配模型（模型属于会话）。

## 长期不变量

- Agent 的 `name` 就是 Slug ID，创建后不可变；真人恒为 `human`。（`AGENTS.md` §5-R13）
- 真人不可删除；「新建真人」与真人删除按钮的界面入口已关闭。（`tests/integration/agent-human-fixed.test.mjs`；`AGENTS.md` §3）
- 模型属于会话，Agent 上没有模型字段。（`AGENTS.md` §5-R15）
- 仍在被活动工作流或活动任务引用的 Agent 不允许删除。（`tests/integration/agent-delete-history.test.mjs`）
- 工作区自有与全局共享用作用域色条区分。（`tests/client/typography.test.mjs`）
- 全站头像一律圆形（`border-radius:50%`，含尺寸内联、big、环节卡、画布、检视等各处；色板色块 `.pl-avatar-swatch` 不是头像，保持圆角方）。（T022 §12 C-46.1）
- 头像图案统一为 DiceBear 11.x `jonna` 风格，所有 Agent 与真人一起换。（T022，`src/client/components/Avatar.tsx`）
- 底色是三套用户可选色板（波普／马卡龙／霓虹，各 8 色共 24 值），取值单点在 `src/client/lib/avatar-palette.ts`；改色先改需求文档 §2.1 再改该模块。（T022）
- 「随机头像」只换头像图案（seed），不改底色；已保存的底色（含色板外旧值）原样显示、不迁移；未手选底色的 Agent 按名字稳定推导出色板内的固定色，不随刷新改变。（T022）
- 编辑态在「换一个」按钮左侧显示头像种子输入框：点「换一个」把随机种子写入输入框；手改输入框字符串会实时更换头像；保存时 `avatarSeed` 随 `agent.save` 一起落库（空值回退为按名称推导）。只读（共享）时不显示。（T025 跟进 `d0d1332`；2026-12-23 按 Geeson 反馈改为输入框）
- 工作区真人沿用旧克隆 id（`clone:agent:Geeson`）时 `agent.save` 必须放行（列表/工作流已有豁免，保存补上）；`clone:`/`shared:` 的机器 Agent 只读判定不变。（T025 跟进 `d0d1332`）
- 色板数据模块是「HEX 只出现在令牌层」的登记例外：色板是用户可选数据，字面量只允许集中在 avatar-palette.ts。（T022，待 Geeson 在 S4 拍板成文）
- 测试锚点：`agent-avatar`、`agent-btn-random-avatar`、`agent-palette`、`agent-palette-group`（data-set=pop/macaron/neon）、`agent-palette-swatch`（data-color=HEX）。（T022）

## 跨页关系

- 被工作流页引用；直接对话与任务共用宿主会话机制。

## 相关代码与测试

- `tests/client/session-status-tone.test.mjs`（原 agent-tree-row-ui，2026-12-23 拆分改名）、`tests/client/agent-chat-ui.test.mjs`、`tests/client/node-agent-resolve.test.mjs`
- 门禁：`npm run gate`
