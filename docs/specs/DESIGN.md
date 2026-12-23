# dsh-piline 设计宪法（DESIGN.md）

> 最后更新：2026-12-22　事实来源：`AGENTS.md` §5、`src/client/styles/tokens.css`、`tests/client/typography.test.mjs`、`docs/engineering/design/v050-task-page-rework.md` 的拍板小节
> 值真源：`src/client/styles/tokens.css`（本文件不复制数值；形态为**规则型**）
> 法源顺序：项目 `AGENTS.md` ＞ 本文件 ＞ 组件注释 ＞ 页面样式
> 本文件只收录有出处的规则（T017 反向提炼，未新造设计）；出处写在每条末尾的括号里。

## 0. 执行守则

- 动任何界面前先读本文件与入口索引；冲突按法源顺序。（`kit-docs` design-md §0）
- 改设计：先改本文件与令牌真源 → 同步组件与实现 → 跑 `npm run gate`。（`AGENTS.md` §5-R10；`kit-docs` design-md §0）
- 页面级行为不写进本文件，写进该页的页面卡或当次变更的变更简报。（`kit-docs` design-md §0）
- 新条款必须对应一次真实事故或明确的设计决定；没有出处不进宪法。（`kit-docs` design-md 硬规则）

## 1. 品牌与视觉基调

- 界面跟随宿主主题：颜色一律取自宿主别名 `--dsw-alias-*` 或由其派生的 `--pl-*` 令牌，不另造一套脱离主题的配色。（`tokens.css` 两个主题块均以 `--dsw-alias-*` 定义）
- 「变浅」用更浅的实色表达，不用不透明度；悬停时恢复正常样式。（v0.5 调整轮 4 拍板 D8）
- 运行中的环节用暖色（宿主警示色派生）标识，与终态、未开始区分。（`tokens.css` 的 `--pl-track-running`、`--pl-track-current`）
- 动效克制：过渡只用时长令牌，不做无信息量的装饰动画。（`tokens.css` 按钮过渡规则只引用 `--pl-dur-1`）

## 2. 令牌与角色

| 令牌 | 角色／何时用 | 禁止 |
|---|---|---|
| `--pl-font-*` | 全部字号：正文、控件、标题、徽标 | 令牌块之外写任何字号字面量（`AGENTS.md` §5-R10；`typography.test.mjs`「no hardcoded font-size outside the token block」） |
| `--pl-space-*`、`--pl-radius-*`、`--pl-shadow-*` | 间距、圆角、阴影 | 页面里写同义的字面值（`AGENTS.md` §5-R10） |
| `--pl-pri-p0-*` … `--pl-pri-p4-*` | 任务优先级底色与字色；两主题取相同固定色值，不用透明度 | 在页面样式里重写优先级配色（v0.5 调整轮 25 拍板第 1 条） |
| `--pl-scope-own`、`--pl-scope-global` | 工作区自有与全局共享的区分色条 | 另写第二套作用域色（`typography.test.mjs`「scope color-bar tokens and agent card bar」） |
| `--pl-node-agent`、`--pl-node-human`、`--pl-node-collab` | 节点类别色 | （同上，`tokens.css`） |
| `--pl-dur-*` | 过渡与反馈时长 | 页面里写毫秒字面值（`AGENTS.md` §5-R10） |
| 十六进制色值 | 只允许出现在令牌层 `tokens.css`；例外（Geeson 2026-12-22 T022-20 确认）：① 用户可选的头像色板数据，以字面量集中在单一数据模块 `src/client/lib/avatar-palette.ts`；② `tokens.css` 内按主题定义的字面令牌（如 `--pl-tl-bubble-*`、`--pl-tl-hue-*`、`--pl-badge-fg`）——两类例外均集中在令牌层/数据层，不散落到组件 | 出现在任何组件样式或生成物里（`tokens.css`「调整 37 定稿」注释；`runner-clips-assets.test.mjs` ①） |
| 决策弹框宽度 | `min(类型上限, 挂载容器内宽 − 32px)` 且 ≥`min(360px, 容器内宽 − 32px)`；上限：询问/受阻 840、等待 1230；容器＝插件页面板矩形或全屏视口，各自居中（T022 §8 C-37） | 写死单一容器或只按视口取宽 |

- 字号令牌的个数与取值以 `tokens.css` 的令牌块为准；改令牌先改令牌源，排版守卫会核。（`typography.test.mjs`「seven font tokens are defined with exact values」）
- 行高写成字面比例，不引用自身。（`typography.test.mjs`「line-height is a literal, not a self-reference」）

## 3. 布局与响应式

- 根容器 `.pl-root` 是纵向弹性列，自身不滚动；各页 `.pl-page` 占满剩余高度并在内部滚动，且必须带 `min-width: 0` 与 `min-height: 0`，否则横向内容会撑破面板。（`tokens.css` 的 `.pl-root`、`.pl-page` 规则）
- 窄宽态（`.pl-root.narrow`）下多栏布局取消为单列，各栏不再内部滚动，由外层统一滚动。（`tokens.css` 的 `.pl-root.narrow` 规则）
- 紧凑态（`.pl-root.compact`）用于侧栏形态：收窄内边距，隐藏品牌副标题与部分次要信息。（`tokens.css` 的 `.pl-root.compact` 规则）
- 字体使用系统字体栈，不引入网络字体。（`tokens.css` 的 `.pl-root` 与 `.pl-overlay-host` 的 `font` 声明）

## 4. 组件白名单与使用规约

| 场景 | 必须使用 | 禁止 |
|---|---|---|
| 浮层（弹窗、菜单、抽屉） | 面板壳的 `overlays` 挂载点，且只挂有真实内容的节点 | 空 Fragment 挂载；自建全屏容器（`AGENTS.md` §5-R7） |
| 点外关闭 | `piline-store.tsx` 的 `useOutsideClose` | 再写一份 `addEventListener(...contains)`（`AGENTS.md` §5-R16） |
| 尺寸监听 | `useResize` | 另写 `ResizeObserver` 回退（`AGENTS.md` §5-R16） |
| 外部 store 订阅 | `useStoreSync` | 另写 `listeners.add` ＋强制刷新（`AGENTS.md` §5-R16） |
| React 引用 | 全包唯一的 `require('react')` 入口，组件写 Classic JSX | 第二处 `require('react')`（`AGENTS.md` §5-R8） |
| 按钮与控件字号 | 全局控件规则里的字号令牌 | 页面级选择器覆盖按钮或小按钮的字号、高度（`typography.test.mjs`「no page-level control size overrides」） |
| 浮层内控件 | 与面板同一条控件字体规则 | 浮层宿主不设基础字体（`typography.test.mjs`「panel and overlay share one control font」「overlay host carries the base font」） |
| 内联字号 | `fontSize: 'var(--pl-font-*)'` | 内联写数值（`typography.test.mjs`「inline fontSize uses tokens only」） |
| 状态词 | `src/shared/status.ts` 的枚举与词表边界 | 在客户端或共享代码里拿旧状态名字面量比较（`status-wordbook.test.mjs`；`AGENTS.md` §5-R5） |
| 样式表 | 现有的按域拆分的样式表 | 新增全局样式表（`AGENTS.md` §1「CSS」） |
| 一级分组标题（详情页、表单的分节标题） | `.pl-gsec`：`--pl-font-lg` / 700、左侧 3px 竖条，同一页所有一级分组共用一条规则 | 各页另写一套小号分组标题，或同一页给个别分组单独改字号、上下距（T018） |

## 5. 状态与反馈

- 用户可见文案只走 i18n 字典，中英成对；界面统一写 `Skill`／`Skills`。（`AGENTS.md` §5-R9）
- 查询类动作不推进修订号、不发全量刷新帧，避免每次刷新触发整页重载。（`AGENTS.md` §5-R2；`wave0-regression.test.mjs` P0-4a）
- 失败必须可见：不允许无解释的空 `catch`；预期忽略处写明理由注释。（`architecture.md`「诊断与失败可见」；`failure-visibility.test.mjs` ST-10）
- 跨工作区的请求不得串库：库访问只认当前工作区上下文。（`AGENTS.md` §5-R3）
- 键盘焦点必须有可见焦点环；按钮按下有轻微明度反馈。（`tokens.css` 的 `:focus-visible` 与 `:active` 规则）
- 加载用骨架行占位，不留空白面板。（`tokens.css` 的 `.pl-skel-row` 规则）

## 6. 动效与交互

- 过渡时长只用 `--pl-dur-1`、`--pl-dur-2` 两档。（`tokens.css` 令牌块）
- 系统开启「减少动态效果」时，抽屉与骨架关闭动画；状态图标的动效保留。（`tokens.css` 文件尾按 Geeson D2＝B 的规则）
- 悬停命中以鼠标真实落点所在的最上层卡片为准。（v0.5 调整轮 6 第 3 条）
- 展开态升起、回落时沉回，减少动态效果下不过渡。（v0.5 调整轮 8 拍板第 1 条）
- 涉及观感的新组件，先出可在浏览器实看的样张，经人选定后再进代码；不凭描述直接实现。（v0.5 调整轮 5 第 1 条及「环节卡片定版」拍板）
- 小人等素材生成物不手改；参数固化在生成结果里，要改就重新生成。（`AGENTS.md` §2 `scripts/` 行；v0.5 小人迁移拍板「调速」）

## 7. 文案、可访问性与表单

- 界面语言中英成对，缺键显示原始 key 即为缺陷。（`AGENTS.md` §5-R9）
- 文案中不出现中文「技能」，统一写 `Skill`。（`AGENTS.md` §5-R9）
- 状态词只在一处边界做新旧名称映射，其余代码只用枚举值。（`status-wordbook.test.mjs`「legacy boundary maps…」）
- 任务耗时用复合单位显示（如同时、分、秒组合），不只取整到单一单位。（v0.5 调整轮 9 拍板第 4 条）
- 表单与对话的必填、类型校验在入口统一执行，不在各页面各写一份。（`architecture.md` §1.1「action 入口校验」；`action-contracts.test.mjs` ST-13a）
- 准入：本插件无登录概念，面板在 DSH 宿主内可见；工作区面板依赖当前会话所属的工作区。（`AGENTS.md` §0「是什么」）

## 8. 禁区与变更流程

- 严禁：硬编码色值与字号（R10）；空 Fragment 挂浮层（R7）；第二处 `require('react')`（R8）；中英文案不成对或出现「技能」（R9）；重复实现点外关闭、尺寸监听、store 订阅（R16）；恢复已删除的聊天侧闸门能力或已关闭的界面入口（`AGENTS.md` §3 两条拍板）。
- 严禁在页面样式里写优先级配色；优先级色只经 `--pl-pri-*` 令牌。（v0.5 调整轮 25 拍板第 1 条）
- 改设计：先改本文件 → 同步令牌真源与组件 → 跑 `npm run gate`（含排版守卫）；涉及观感的先出样张。（`AGENTS.md` §5-R10；v0.5 调整轮 5）
- 本文件只写全站规则；页面不变量写页面卡，入口映射写入口索引 `docs/specs/ia/_SITE-IA.md`。（`kit-docs` §3）
