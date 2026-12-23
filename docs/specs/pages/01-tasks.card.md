# 任务（页面卡）

- 页面标识：`tasks`
- 路由：工作区面板 `tab=tasks`
- 入口文件：`src/client/features/tasks/TasksView.tsx`
- 最后更新：2026-12-23（T025）

## 定位

为任务负责人与协作者解决「哪些任务在跑、卡在哪个环节、轮到我做什么」。

## 准入与出入

- 谁能进：DSH 宿主内可见；依赖当前会话所属工作区。
- 从哪来：宿主侧栏的 PiLine 面板；`/piline-tasks` 命令的提示。
- 离开去：任务详情抽屉（看环节、文件、Task Note）；工作流页（点任务所属工作流）；抽屉「节点流程」环节卡与负责人浮层直达对应会话。
- 不包含：人工裁决的提交入口（在 06 待决策）。

## 长期不变量

- 耗时口径：一个环节的耗时＝从开始到结束总共消耗的时间；未完成算到现在，没开工不显示。（v0.5 调整轮 4 拍板 D7、调整轮 9）
- 耗时用复合单位显示。（`docs/specs/DESIGN.md` §7）
- 点任务行空白＝单行选中（再点同一行收起，点别行转移），选中行底边出细跑道、小人叠加行上，不增行、不改变列表行高；等待人打坐、完成插旗、其余奔跑；小人矩形与编号／标题／进度／负责人四格文字矩形交集为 0；点标题／编号／负责人／进度不触发行选中。（T025，验收契约 `.piline/tasks/261222-T025/验收/T025.md` §1 AC-1/AC-4/AC-5、§0.3 D-S2-3）
- 任务列表底部不再预留展开行空白：最后一行紧贴容器底（常规间距 ≤12px），原「保证展开后显示完整」的 134px 预留已删（T025 T1 Geeson 2026-12-23 定不保留；跟进提交 `ec9d1a5` / `db0b631`）。
- 查询类刷新不触发整页重载。（`AGENTS.md` §5-R2）
- 任务列表默认按工作流分组、分组模式与筛选按工作区记住：缺省按工作流正序；分组模式、组间方向与状态／版本／模块／优先级四项筛选按工作区记住（偏好键 `piline.wt.<工作区 id>`），不影响其他工作区。从没切换过的用户打开任务页，看到的样子与引入筛选分组前一致。（T020，2026-12-22 Geeson 定稿）
- 筛选先于分组：四项筛选与搜索词在所有分组模式下生效。（T020）
- 筛选或搜索生效时组一律展开，命中筛选的任务不因组折叠而隐藏；仅当「状态、版本、模块、优先级任一有选中值，或搜索词非空」时生效，全部清空后回到用户原有折叠偏好。（T020，2026-12-22 Geeson 确认）
- 分组为「无」时不显示组标题、任务平铺；倒序只反转组的先后，「未填写」组恒排最后；看板视图不显示「分组」按钮，也不受分组模式影响。（T020）
- 测试锚点（验收契约 `.piline/tasks/261222-T020/验收/T020.md` §0.3）：`tasks-filter-{cycle,module,priority}` 及 `-menu`、`tasks-filter-option`、`tasks-group-button`、`tasks-group-menu`、`tasks-group-sort`、`tasks-group-option`、`tasks-group-head`、`tasks-task-row`、`tasks-empty-clear`、`tasks-view-board`、`tasks-view-list`。（T020）
- 任务描述与 Task Note 的值按 Markdown 渲染，渲染容器不叠加 `pre-wrap`（叠了会把标签间换行再显示一次）。（T018）
- 宽表任务行前没有三角展开列（任务编号是第一列）；点行内空白仍可展开／收起，点任务标题仍是打开详情侧栏。（T022；窄屏三角展开控件已随 T025 取消）
- 宽表行内每一格内容上下居中：格内直接子元素统一 `vertical-align:middle`，同格与同行偏差 ≤1.5px。（T022）
- 点任务行「进度」＝打开抽屉并切到「节点流程」页签，同时更新页签记忆；点标题打开抽屉走记忆页签，从未点过进度的会话走基线默认页签。（T025 D-S2-1，验收契约 §0.3）
- 抽屉「节点流程」页签＝纵向环节卡（无画布、无流程图），左侧状态圆点之间 2px 竖线贯通（已完成段为绿，圆点中心与竖线中心 x 偏差 0、两端间隙 ≤1px），圆点与环节名首行对齐；每卡 52px 头像、序号、环节名、状态、负责人、两栏时间（耗时／开始／完成，缺失不占位）、说明至多 3 行；当前环节强调条落在卡片盒内（不占位、不超出卡片、不使内容偏移），`aria-current="step"` 唯一；卡片悬停上浮 3px 带投影。（T025，验收契约 §1 AC-3；2026-12-23 跟进修正圆点/连线/强调条）
- 任务列表与抽屉的 T025 跟进口径（2026-12-23 Geeson 目视反馈，提交 `db0b631`）：完成任务的插旗小人在任意帧都落在行内（右缘 ≤ 行右缘，距面板右缘 ≥16px）；选中任务行时小人从跑道左端奔跑入场 800ms 后切回姿势稳态（减少动态下直接到位）；待决策卡片悬停上浮 2px（减少动态无过渡）；任务编号列行左缘到编号按钮 12px（表头同起点，列宽 60px，列宽总和＝表宽）；动态页签普通气泡右边距 28px、预警气泡通栏左右对称。
- T025 跟进第二批（2026-12-23，提交 `d0d1332`）：任务列表宽表的状态字段可点——打开任务侧边栏并激活「动态」页签（保存页签记忆，外观无框无底色）；任务详情抽屉头部的升级按钮点击后展示差异预览（替换/新增/删除/保留清单＋确认升级/取消），确认前不落库；动态页签里已作答的提问不再显示状态行（分隔线＋「已回答」），待回答/过期仍显示。
- 任务信息编辑弹框（任务详情抽屉头部的编辑按钮）除标题/优先级/版本/描述外，还列出任务各会话的默认模型：会话运行时实例尚未创建（`agent_sessions.session_id` 为空）时可选择/修改模型（留空沿用默认），保存随 `task.update.sessionModels` 写入实例；已创建会话只显示当前模型与「会话已创建」标记，不提供可编辑控件，服务端同样拒绝（`task/session-model-locked` 409）。（T025 跟进 2026-12-23）
- 负责人字段悬停约 1 秒或点击出会话浮层（L1 会话＋已开工环节会话），点条目直达聊天窗口；Esc／点外关闭；浮层打开期间行空白点击只关浮层不选中。（T025，验收契约 §1 AC-6）
- 任务详情侧栏的「点外关闭」限定在插件页作用域：点 DSH 会话区／输入框／左栏不收；决策弹框及其遮罩（`.pl-overlay-host`）算内部；面板内空白、关闭按钮、Esc、点其他任务照常收。（T022，修复台账 TD-T018-03）
- 测试锚点（验收契约 `.piline/tasks/261222-T025/验收/T025.md` §0.2）：`tasks-task-row`（带 `data-task-id`、`aria-selected`、`data-node-count`、`data-current-index`）、`tasks-row-track`、`tasks-row-runner`（`data-node-index`、`data-pose`）、`tasks-progress-button`、`tasks-drawer`、`tasks-drawer-tab`（`data-key`）、`tasks-flow-list`、`tasks-flow-card`（`data-index`，当前环节 `aria-current="step"`）、`tasks-flow-arrow`、`tasks-owner-button`、`tasks-owner-popover`、`tasks-owner-session`（`data-session-id`）、`tasks-task-cell`、`pl-dyn-error`、`pl-dyn-timeline`。（T025）
- 「动态」页签取数必须带会话号（`sessionId`）——不带会落到注册清单第一个工作区，任务必 not-found。（T022，修复台账 TD-T019-04 场景）
- 分组行在筛选/搜索生效时默认展开但可手动折叠（再点恢复），筛选/搜索条件变化后回到默认展开；未筛选时沿用 T020 默认。（T022 §9.A C-42）
- 动态页签消息＝头像左列（头像上、名字下 `pl-dyn-avatar`/`pl-dyn-name`）＋气泡右；meta 行（类型标签＋对象＋环节名＋时间，`pl-dyn-meta`）在气泡外上方，气泡内不再出现标签/对象/时间；气泡第一行＝标题/一行摘要，默认折叠，`pl-dyn-msg-expand` 原地展开／收起（`aria-expanded` 挂 `pl-dyn-msg`，无二级折叠）；对象规则：面向人 `@你`、互问 `@被问 Agent` 带小头像、裁决/无接收方不写。（T022 §9.B C-43）
- 交付与裁决拆成两条独立消息（`data-kind="delivery"`/`"verdict"`，交付在前裁决在后）；裁决发送者＝工作区 human 记录（真实头像/名字），回答/回复署名同用 human 记录显示名。（T022 §9.B C-43.1）
- 动态 v3 布局（T022 §13 C-47，原型 dynamic-ux-v3）：Talk A＝左列 30px 圆头像＋名字（12/600）悬空，顶边＝气泡顶边，气泡左缘距容器左 ≤62px；Talk B＝气泡上方 meta 行（左缘＝气泡左缘），默认右对齐「类型＋时间」，hover/focus 左侧出「@对象（14px 圆头像）＋环节」；人类对象写 `@Geeson`＋头像（不再 `@你`），裁决 B 行 hover 只显环节；引擎通知/预警无头像气泡（noside）保持。Talk C＝气泡：标题 14/650（折叠单行省略、展开完整）→ 1px 分割线（仅正文存在）→ 正文 12.5；类型浅底、圆角 12、padding 8×12、间距 22。Talk D＝有回复时 C 下方独立气泡、始终显示、默认折叠（标题＋「回答于 HH:MM」＋展开链），缩进 24px、24px 圆头像＋名字、圆角 10、与 C 同字体规格、展开独立；回复者：互问＝被问对象、提问＝工作区 human。展开/收起为无边框文字链「展开全文 ▾／收起 ▴」（11.5px，默认 muted、hover 品牌色＋下划线）；高度缓动 0.28s cubic-bezier(.4,0,.2,1)（grid-template-rows 0fr→1fr）；系统事件折叠胶囊与明细行居中。通知/预警：标题＋正文→标题→分割线→正文→展开；只有标题→完整显示无分割线/展开；只有正文→正文直接显示。
- 动态排版（T022 §11 C-45）：消息间距 22px；头像 30px、名字 12.5px/600 居中其下（列 52px）；气泡 padding 8/12、radius 12，按类型加很浅色相底（`--pl-tl-hue-*` 令牌，9% 混入层底、20% 混入边框，warn 11%）；类型标签统一轻样式同色相（高 16、10.5px、radius 4），warn 不再实底；正文 12.5px、meta 11.5px；只有存在折叠后未显示的内容才渲染展开按钮（短裁决/短交付/同文正文直接全文）。
- 动态消息行无外壳（无边框/底色/左色条/内边距/max-width），只有气泡有框；meta 行纯文本；头像列 48px、名字字号 xs 不截断；交付类型标签固定「交付」（`tasks.tl.tagDelivery`），「等人确认」只在等待态以状态行出现；裁决摘要与动作标签同文时不重复渲染。（T022 §10 C-44.3–C-44.6）
- 任务详情抽屉头部只有图标按钮：升级（带新版本小圆点、提示含版本号）、编辑、打开会话、终止；悬停提示取自可访问名称；没有「更多」菜单。（T018）
- 终止任务须两次点击：第一次进入「确认终止？」，2.5 秒无操作复原；已结束任务的终止按钮禁用。（T018）
- 动态是任务协作消息的唯一时间线：通知、提问与回答、互问与回复、交付与裁决、引擎预警、系统事件只在任务详情抽屉的「动态」页签里按旧→新成流；其他位置不再出现第二条时间线（基本信息里的旧动态清单已删）。动态只读——不发消息、不作答，回答与裁决仍走待决策卡（「去回答」「去裁决」直达对应卡片）。（v0.7 T019，Geeson 2026-12-22）
- 动态的取数是只读查询（action `task.timeline`），不推版本号、不触发全量重载，取数次数不随消息条数增长。（`AGENTS.md` §5-R2、R12）

## 跨页关系

- 插件内凡向用户展示文本的位置（任务描述、Task Note、动态时间线、决策面板、待决策卡、Skill 预览、提示词预览——契约附录 A 冻结清单），路径与网址都可直接点击打开；相对路径（`docs/README.md`、`./x`、`../y`）按当前工作区根解析：解析后仍在工作区内走宿主编辑器，落在外走系统默认程序；代码块内不识别；Markdown 链接写法里 href 带空格也可识别。守卫 `tests/client/unified-text-render.test.mjs` 保证新组件必须走统一渲染入口。（T024 M4/RQ-T024-1）
- Markdown 区域（任务描述、Task Note 等）里的网址与文件链接点击直接打开：网址用系统浏览器；文件在工作区内走宿主编辑器，否则用系统默认程序。可执行或会再打开任意地址的类型（`command`、`tool`、`inetloc`、`url`、`webloc`、`fileloc`、`terminal`、`workflow`、`action`、`jar`、`pkg`、`mpkg`、`scpt`，不分大小写）不走系统默认程序，改为提示「不支持打开此类文件」。（T020 C-30，2026-12-22 Geeson 确认）

- 待决策（06）挂在本页顶部与底部。
- 环节卡片承载打开会话的能力，Agent 树已取消。（v0.5 调整轮 2）

## 相关代码与测试

- `tests/client/task-list-page.test.mjs`、`tests/unit/task-filter.test.mjs`、`tests/unit/task-groups.test.mjs`、`tests/unit/pipeline-layout.test.mjs`、`tests/unit/node-track.test.mjs`、`tests/unit/runner-clips-assets.test.mjs`、`tests/unit/row-track.test.mjs`
- T025 任务行跑道与选中：`src/client/features/tasks/RowTrack.tsx`、`src/client/lib/row-track.ts`；`tests/client/task-row-track.test.mjs`、`tests/client/css-var-defs.test.mjs`
- T025 抽屉节点流程与负责人浮层：`tests/client/task-drawer-flow.test.mjs`、`tests/client/task-owner-popover.test.mjs`、`tests/client/task-session-open.test.mjs`、`tests/client/task-list-table.test.mjs`、`tests/client/task-page-typography-runner.test.mjs`
- 任务详情「动态」：`src/client/features/tasks/TaskTimeline.tsx`；`tests/client/task-timeline.test.mjs`
- 门禁：`npm run gate`
