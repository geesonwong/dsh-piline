# PiLine DSH 插件任务页连续施工报告（A–G 全量）

> 施工时间：2026-12-07 12:53–13:15（北京时间）
> 施工者：fix-agent（唯一一棒，无中途交接）
> 写域：`dsh-plugin/client.js`、`dsh-plugin/src/host/service.mjs`、`dsh-plugin/src/host/tree.mjs`、本报告
> 验证：`node --check` ×3 全过；测试 53/53 全绿（数量不变）；`db/verify.mjs` **ALL PASS**；ego-browser 实机自检（Space `piline-tmp3`，已 finish 销毁）
> 截图：`design/verify-taskfix-*.png`

## A. 入口调整

| 项 | 改动 | 验证 |
|---|---|---|
| 删 conversation.view | 注册整体移除（client.js 尾部留注释行） | grep `slots.inject` = 5 处（=原 5 处−1：tab+title 算一个入口共 4 个入口）；页面实测主区 tablist = `[对话,轨迹,编队]`，无 PiLine 标签 |
| 右上角按钮改 SVG | `conversation.session.header.utilities` 文本「PiLine」→ `h(Icon,{size:16})`，保留 aria-label/title | 实测按钮 `textContent=""`、`hasSvg:true`（16px currentColor），悬停 title 保留 |

## B. 面板内「＋ 添加入口」多开

- 面板头部工具组新增「＋ 添加入口」按钮（aria-haspopup/aria-expanded），弹出 `role=menu` 菜单：任务列表／工作流／Agent／全局库／具体任务（列 `state.tasks` 前 12 条）。
- 选中后顶部生成 entry chips 栏（`role=tablist`，chip `role=tab` + aria-selected，关闭钮 aria-label）。每个 entry 记忆自己的 tab/graphId，切换时把当前视图回写给让位的 entry；全局库 entry 在面板内渲染 GlobalPanel。
- 持久化：localStorage `piline.panel.entries.v1`（list+active），刷新恢复。
- Esc 关菜单（EscapeCatch 组件）。**未伪造宿主 tab**（按查证结论，仅面板内多开）。
- 实测：连开「任务」「工作流」两枚 chip，切换后视图正确（gallery ↔ table）、`on` 态正确、localStorage 写入正确；关闭 chip 正常。

## C. 实时徽标

- `LiveBadge` 重写：组件内 `useTick(1000)`（卸载清理 interval）；文案 `实时 · <age>更新` / `离线 · 最后更新 <age>`；age = <5s「刚刚」/ <60s「N 秒前」/ <60min「N 分钟前」/ 否则 HH:MM；`notify()` 每次数据更新即重置 `cache.updatedAt` → 归零重新计时。
- 修复连带 bug：`ageText` 对 ISO 字符串未解析（NaN → 恒显 HH:MM），已改为先 `new Date(...).getTime()`。
- 实测：数据 touch 后读三次 `实时 · 刚刚更新 → 实时 · 6 秒前更新`（每秒走字 ✓）。截图 `verify-taskfix-taskpage-764.png`（显示「实时 · 24 秒前更新」）。
- 徽标仅保留两处头部（工作区面板 + 全局面板，两块不同面板各一块；工作流页无独立副本）。

## D. 任务页布局重做

- **三档宽度**：`TasksView` 挂 `ResizeObserver` 在 `.pl-task-main` 实测（≥700 `pl-w` / 520–700 `pl-m` / <520 `pl-n`）；列宽全部由 `colgroup` 控制（修复 tbody 首行 colspan 干扰分栏的坑）。
- **表头** `white-space:nowrap`；`.pl-card{overflow-x:auto}` 兜底（`pl-table` 窄档 `min-width:320px`，极窄面板横向滚动不裁切）；实测 764/534/370/190 四种主区宽度均无意外滚动（`scrollWidth == clientWidth`）。
- **任务行单行**：chev+T01+P2+标题(省略号)+stepper+操作；中/窄档操作自动降级为图标（✎/ⓘ/▦，title 保留）、窄档 P2 徽标与 stepper 隐藏、更新时间折行到标题下副信息（`flex-basis:100%`）。三档实测所有按钮 `inTd && elementFromPoint 命中`（764 档 4/4，370 档 3/3，190 档 3/3 全 true）。修复过程中发现并消除了 TasksView 与 TaskWorkspace 双层 `.pl-task-main` 嵌套导致的 stale 副本（曾致 hit-test 失败）。
- **工作流视图**：按原型恢复整页实例视图——点「流程」整面板切到实例画布（band 唯一按钮「← 任务」），列表隐藏；实测 `bandShown:true, backBtn:["← 任务"], tableGone:true, nodes:4`，点「← 任务」列表恢复。截图 `verify-taskfix-workflow-full.png`。
- **Agent 树**：宽 230→190px，顶部「« 收起」可折叠（localStorage `piline.task.rail`），折叠后主区 534→694px 实测拿回宽度，» 展开恢复。默认展开不折叠。
- **新建任务**：从工具条 primary 降级为头部工具组 ghost 按钮（仅任务视图显示）；工具条顺序 = seg 全部/进行中 → spacer → 全部展开/折叠 → 聚焦（与原型一致）。
- **分组头**：保留工作流名 + N 个任务（实测「开发 1 个任务」）。

## E. 详情抽屉

- `.pl-root{position:relative}` + `.pl-drawer{position:absolute;inset:0}`：抽屉收进面板内部，实测 drawer rect == .pl-root rect（935–1698），`contained:true`，不再覆盖宿主右栏以外区域；面板宽 `min(392px,92%)` 实测 392。
- 遮罩恢复 `pointer-events:auto`，点遮罩关闭（实测 click mask → open:false）、Esc 关闭（实测 ✓）。
- **S/E 分行**：「环节」行只列业务节点（实测 chips `[1,2]`），新增「起止」行列 S/E marker（实测 `["S","E"]`），marker 淡化（`.pl-chip-node.marker` opacity .7）。
- **空值文案**：Root Session 无值 → 「未绑定」（hover「任务尚未启动或未记录」）；负责人→未指派 / Graph→未关联工作流 / 当前环节→未开始；破折号全删（实测 kv 表 `Root Session: 未绑定`）。
- **动作分级**：右侧 spacer 后「编辑」+「终止任务」；终止常态即 danger 红（computed color `rgb(156,68,54)`、`danger` class），二次确认「确认终止？」保留。截图 `verify-taskfix-drawer.png`。

## F. Agent 树真实嵌套

- **F1 service.mjs `onSubagentStart`**：父字段兼容多形态（`parentSessionId/parentId/parent(string|{sessionId,id})/agent.parentSessionId/session.parentSessionId`）；绑定从「仅 L1 父」扩为**任意已绑定父**，子角色按父推导（L0→L1，L1→L2，其余→L2）。schema 已有 `parent_session_id`，**零迁移**。
- **F2 tree.mjs**：新增 4.5 兜底派生——无父的 L1 挂任务根 L0；无父的 L2 挂同任务 L1（多 L1 时按 `node_leases` 的 node 归属匹配，否则首个 L1）；孤儿仍保根不丢弃。序列化新增 `taskTitle`（分组标题用）。
- **F3 客户端**：ID 胶囊只在 `fallback && 无 label && 名称另有来源` 时显示（名称=id 前 8 位不再重复）；递归渲染层级线（`.child` 左缩进+border-left）。
- **F4 过滤与分组**：树顶「仅本任务」（默认开，过滤 taskId=null 噪声）+「仅活跃」（默认关，status=running）；按任务分组的可折叠分区（`▾ T01 N`）。
- **实机验证**：当前库无绑定，按预案临时造 L1（挂运行中 L0 `56484ee9…`）+ L2（挂 L1）测试行，reload 后 DOM 实测 L1 缩进 960 / L2 `child` 缩进 971 且带层级线、分组「T01 1」；「仅活跃」开启后 idle 行全部隐藏 ✓；rail 宽 190 实测。**测试行已删除**（agent_sessions 回归 0 行）。截图 `verify-taskfix-tree-nested.png`。

## G. 头部精简

- 路径 pill「piline」（`.pl-workspace`）与常驻「刷新」按钮删除；出错态仍保留「重试」（error 分支原有）。全局面板刷新未动（不在本单范围）。
- 头部两段：左 = 品牌+tabs 一行；右 = `.pl-tools` 组（实时徽标/待确认铃铛/主题/新建任务/＋添加入口），`flex-wrap:wrap` 窄时整体换行不重叠（截图确认）。

## 自检原始输出关键行

```
/opt/homebrew/bin/node --check client.js / tree.mjs / service.mjs → ALL_SYNTAX_OK
ℹ tests 53  ℹ pass 53  ℹ fail 0        （改动前后数量不变）
db/verify.mjs → PASS control-plane tables / ALL PASS
浏览器：console errors: []（error/console.error/pageerror 挂钩后跑 tab 循环+抽屉+聚焦交互）
```

## 截图索引（design/）

- `verify-taskfix-taskpage-764.png` — 764px 任务页终态（头部/工具组/190 树/单行任务/状态列完整）
- `verify-taskfix-workflow-full.png` — 工作流视图整页实例画布（← 任务）
- `verify-taskfix-drawer.png` — 抽屉（S/E 分行、danger 终止）
- `verify-taskfix-tree-nested.png` — Agent 树 L0→L1→L2 嵌套 + 过滤/分组

## 未完成 / 降级项

- 无阻断未完成项。轻微降级两处（窄档空间权衡）：① pl-n 档 P2 优先级徽标与 stepper 隐藏（详情抽屉与画布仍可见）；② 极窄面板（主区 <~340px，宿主把右栏压到 ~230px 的病态场景）靠 `pl-table min-width:320px` 横向滚动兜底。
- 实时徽标「每秒走字」在数据 >60 分钟未更新时按规格显示 HH:MM（不逐秒变化），属规格内行为而非缺陷。

## 遗留风险

- T01 的 `updatedAt` 在验证中被 touch（cycle 置 v0.4 又还原为 ''，标题/描述同值写），数据语义无变化但更新时间已刷新；`agent_sessions` 临时测试行已物理删除并核 0 行。
- 全局面板（main#piline）头部未做同等精简（本单 G 只提任务面板头部）；如需一致可另开小卡。
- 插件改动已随热更新生效（本轮回验全部看到新 UI），无需 Lead 执行 set_plugin；如终验仍见旧 UI 再走 set_plugin。

## 终验补修（Lead 四条外观缺陷，2026-12-07 13:13–13:20）

> Space `piline-tmp4`，764/560/420 三档（1698/1100/940 视口模拟）逐项复验；Console 零报错。截图 `verify-taskfix2-task-764/560/420.png`、`verify-taskfix2-canvas.png`。

**D1 树空态与对齐**
- `AgentTree` 过滤后 0 行渲染 `.pl-tree-empty`：「本任务暂无运行中的 Agent」+「任务启动后 L1/L2 会挂在这里」；`treeData` 全空时 TaskWorkspace 也渲染同款空树卡片（不再只剩过滤条浮片）。
- 对齐与撑满：`.pl-task-layout{align-items:stretch}`、`.pl-task-main/.pl-tv` 改 flex column、`.pl-card{flex:1}`、树 `flex:1`；rail 原 `position:sticky top:12px` 改 `relative top:0`（消除 12px 错位），`padding-top:41px` 使树卡片顶≈表格卡片顶。实测：treeTop 131 / cardTop 134（3px 边框差）、树随列高撑满。

**D2 列宽截断**
- 更新时间列改短格式 `timeCellShort`（刚刚/Nm/Nh/Nd/月-日，完整时间在 title）：实测 764 档显示「5h/15h/14h」，`timeClipped:false`。
- 负责人列：`owner()` 名称给 `.pl-owner-name{min-width:34px}`、徽标 `flex:none`；mid 档 c2 定宽 88px。实测 764 档 `ownerText:"auditor"`（34px 可见）+ L1 徽标 23px 同时在场；窄档徽标隐藏（空间不足的降级，文本保留）。
- 行内按钮：`.pl-flex > button{flex:none}` 不可压缩；节点名 `.pl-node-name` 可收缩省略。实测节点行「完成/确认」按钮 `scrollWidth<=clientWidth`（clipped:false）。
- 三档逐列 `scrollWidth <= clientWidth`：764（532/532）无溢出；560/420 档按设计走 `min-width:320px` 横向滚动兜底（320/188、320/252），无内容被裁。

**D3 画布节点溢出**
- `.pl-gnode{overflow:hidden}` + `gname/gagent` 允许换行：实测「2 人工评审」节点 h=81（换行撑高），遍历节点全部子元素 `spill:[]`（无元素越过卡片右/下边界）；人工 chip 与 Geeson 头像均收进卡内。截图 `verify-taskfix2-canvas.png`。

**D4 头部工具层次**
- 徽标与工具之间加竖线分隔 `.pl-vdiv`（1px border 色竖线 + 3px 边距）。
- 主题三段恢复胶囊观感：当前项 `background:brand 12% 混合` + `inset 1px brand 40%` 描边 + 品牌色文字（computed bg color(srgb 0.869,0.904,0.878)）。
- 新建任务保持 `.pl-button.ghost` 且强制可见描边。
- 窄头部（root 实测 <620px，ResizeObserver）：主题与新建任务收进「⋯」溢出菜单（aria-label 更多工具 + role=menu，含 ThemeSeg 与新建任务项，Esc 可关）。764 档 root≈701px 不触发，仍为平铺形态。

补修自检：`node --check` 过、测试 53/53 全绿、db verify 不涉及（client-only）。Space `piline-tmp4` 已 finish 销毁。

## 终验补修 2（Lead D2 打回：标题优先重排 + 逐元素验收口径，2026-12-07 13:20–13:28）

> Space `piline-tmp5`（已销毁）。改动：任务行「标题优先」重排 + 验收口径改为逐元素 `scrollWidth <= clientWidth`。

**做法**
1. 任务行重排：`.pl-title{flex:1 1 auto;min-width:96px}`；宽档（≥700）保持全平铺（P2/cycle/启动/流程/编辑/详情）；**中/窄档把 P2 徽标、cycle、流程/编辑/详情收进「⋯」溢出菜单**（菜单 `position:fixed` 在面板外层渲染，避开 td overflow:hidden 裁切；菜单首行 meta 显示「优先级 P2 中 · 0/2 环节」，item 含工作流视图/编辑/详情/启动，Esc 可关，实测 `inViewport:true`）。
2. 负责人：mid 档去头像只留名称+徽标（`.pl-m/.pl-n td .pl-owner-avatar{display:none}`），c2 定宽 96px、`.pl-owner-name{min-width:44px}`；窄档 c2 68px。
3. 树空态排版：`.pl-tree h4` 允许换行（line-height 1.4，实测标题 2 行 31px）、空态文案 11px、内边距收窄。

**逐元素读数（验收口径 = scrollWidth ≤ clientWidth）**

| 档位（主区宽） | .pl-title | .pl-owner-name | L1 徽标 | 时间 cell | 节点行按钮 | 卡片溢出 |
|---|---|---|---|---|---|---|
| 764（534px） | w=100 scroll=100 ✅ 完整「PiLine 任务面板」无省略 | 「auditor」44=44 ✅ | 23px 在场 ✅ | 「5h」✅ | 完成/确认 ✅ | 532/532 ✅ |
| 560（190px） | 134=134 ✅ | 44=44 ✅（徽标按窄档规则隐藏） | — | ✅ | ✅ | 320/188 横滚兜底（设计内） |
| 420（254px） | 134=134 ✅ | 44=44 ✅ | — | ✅ | ✅ | 320/252 横滚兜底（设计内） |

**截图**：`verify-taskfix3-task-764/560/420.png`、`verify-taskfix3-menu.png`（⋯ 菜单展开态）。
**自检**：`node --check` 过、测试 53/53 全绿、Console 零报错（三 tab 循环挂钩）。Space piline-tmp5 已 finish 销毁。

## 终验补修 3（Lead 收口项：节点行负责人 + 树空态标题，2026-12-07 13:24–13:28）

> Space `piline-tmp6`（已销毁）。

**做法**：节点行负责人采用 **B 方案（头像 + title 全名，不放文本）**——`nodeOwnerOf` 改渲染 `.pl-owner-mark`（title/aria-label = 完整名称，如 auditor / Geeson）+ L1 徽标，动作按钮排在其后互不挤压；树标题缩短为单行「Agent 运行树」（nowrap+ellipsis，实测 h=15px 单行）；空态文案合并为一句「暂无运行中的 Agent，任务启动后 L1/L2 会挂在这里」（11px，190px 内自然换行约 2 行）。

**764 档逐元素读数（scrollWidth ≤ clientWidth 口径）**

| 元素 | 读数 | 判定 |
|---|---|---|
| .pl-title | w=100，scroll=client | ✅ 完整「PiLine 任务面板」 |
| 任务行 .pl-owner-name | 「auditor」44=44 + 徽标 23px | ✅ |
| 时间 cell | 「5h」 | ✅ |
| 节点行 1（筛选与澄清）owner mark | title=auditor，mark right ≤ cell right ✅；「完成」按钮 ✅ | ✅ |
| 节点行 2（人工评审）owner mark | title=Geeson，markInCell ✅；「确认」按钮 ✅ | ✅ |
| 卡片溢出 | 532/532 | ✅ |
| 树 h4 | 「Agent 运行树」单行 h=15px | ✅ |

**截图**：`verify-taskfix4-task-764.png`。**自检**：`node --check` 过、测试 53/53 全绿、Console 零报错。Space piline-tmp6 已 finish 销毁。

## 终验补修 4（Lead 收口项：头像容器塌 0 + 断网兜底，2026-12-07 13:26–13:30）

> Space `piline-tmp7`（已销毁）。

**根因**：节点行 mark 复用了任务行的 `.pl-owner-avatar` 包装类，被 mid 档「隐藏头像」既定规则误伤 → 节点行头像 display:none（rect 0×0）。

**做法**
1. 节点行头像改用独立类 `.pl-owner-mark-avatar{display:inline-flex;flex:none}`，不受任务行降级规则影响；`.pl-owner-mark{min-width:18px}`；`.pl-avatar` 加 `min-width:18px` 固定 18×18。
2. 断网兜底：img onError → `.pl-avatar-fallback`（首字母圆形，背景 brand 12% 混合 + 品牌字色，替代原 seed 随机色）。
3. 两种隐藏场景已分开：任务行 mid 档 `.pl-owner-avatar{display:none}` 保留（既定降级）；节点行 mark 头像真实可见。

**读数**
- 在线：节点行 2 个头像 18×18、img loaded naturalWidth=150、visible=true；任务行头像 w=0 系设计内隐藏（display:none）。
- 断网（CDN 拦截 dicebear）：节点行头像 18×18、首字母「A」/「G」、`pl-avatar-fallback` 生效、bg=color(srgb 0.869,0.904,0.878)、color=rgb(14,110,99)。
- Console 零报错。

**截图**：`verify-taskfix5-task-764.png`（在线）、`verify-taskfix5-offline.png`（断网兜底）。**自检**：`node --check` 过、测试 53/53 全绿。Space piline-tmp7 已 finish 销毁。
