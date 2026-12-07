# PiLine DSH 插件 UI 还原走查 · 缺陷清单

> **修复回验（2026-12-07 11:43–11:52）**：D1–D8 已修复并复验通过（详见表内「修复回验」列）；D3 改判为误报（代码已实现，现场无 owner 实例不渲染，符合规格）；D9 已按裁决由插件修复（GlobalPanel「← 返回会话」）。修复写域仅 `dsh-plugin/client.js`，`node --check` 通过。复验截图 `verify-restore-fix-*.png`。U1–U3 维持无法验证。

> 走查时间：2026-12-07 11:33–11:45（北京时间）
> 取证通道：ego-browser，Space `piline-tmp1`（已销毁）
> 对象：DSH Web GUI http://127.0.0.1:54400（conversation.view 主区 + sidebar.right compact 侧栏 + main#piline 全局面板）
> 对照：`dsh-plugin/docs/ui-restore-spec.md` vs `dsh-plugin/design/interaction-prototype.html`
> 纪律：只取证，未改任何代码与数据（仅截图与本清单）

## 缺陷清单（共 9 条：阻断 1 / 一般 3 / 瑕疵 5，另 3 条无法验证）

| # | 屏 | 判据 | 实测读数 / 证据 | 严重度 | 修复回验（2026-12-07） |
|---|---|---|---|---|---|
| D1 | 任务页（主区 conversation.view） | §3 任务行：标题可见、点标题开详情抽屉 | `.kiGsTW_viewArea .pl-task .pl-title` 宽 **0×18.75px**（不可见不可点）；第一单元格 208px 内 chev(13)+id(31)+pri(23)+stepper(44)+链接(81) 占满，title 被 flex 压缩为 0。侧栏 compact 版正常。截图 `verify-restore-tasks-titlezero.png`。复跑：`document.querySelector('.kiGsTW_viewArea .pl-task .pl-task .pl-title').getBoundingClientRect()` → `{w:0,h:18.75}` | **阻断**（核心交互「点标题开抽屉」主区完全失效） | ✅ 已修复：`.pl-task td` height→min-height、`.pl-task .pl-flex` 加 `flex-wrap:wrap`、`.pl-title` 加 `flex:1 1 auto;min-width:110px`。复验：标题 **116×19px** 可见，坐标点击开抽屉成功（`verify-restore-fix-d1-drawer.png`） |
| D2 | 任务页（主区） | §3 任务行「工作流视图」链接可点 | 链接 rect `{x:728,right:809}`，所属 td right=**761**——链接右半溢出单元格被相邻 td 遮挡，`elementFromPoint(中心)` 命中 TD 而非链接，仅左半 ~33px 可点。复跑：`document.querySelector('.kiGsTW_viewArea .pl-workflow-link').getBoundingClientRect()` vs `link.closest('td').getBoundingClientRect()` | 一般 | ✅ 已修复：新增 `.pl-workflow-link` 基础样式（`flex:none;margin-left:auto` 主色描边链接形态）。复验：linkRight 749 ≤ tdRight 761（insideTd:true），`elementFromPoint(中心)` 命中链接本身 |
| D3 | 详情抽屉 | §4 动作区含「打开会话」（→ openSession） | 抽屉按钮实测仅 `✕ / 查看流程画布 / 关闭 / 编辑 / 终止任务`，无「打开会话」 | 一般 | **改判误报**：代码已实现（client.js TaskDetail `leaderSessionId ? '打开会话' : null`，§4「无会话时不渲染」）；实测 T01 instances=[]（无 isTaskOwner 实例）→ 按规格正确隐藏。有 owner 实例的任务现场待补验（并入 U 类） |
| D4 | 工作流图库 | §5 虚线卡文案「不误导为对话生成」 | 虚线卡标题已改「＋ 新建工作流」，但副题仍为「和 Agent 说清流程，先生成草稿，再局部编辑」 | 瑕疵 | ✅ 已修复：副题改为「定义节点、指派与返工规则，先建草稿再局部编辑」，DOM 实读一致 |
| D5 | 详情抽屉 | §2 P3：右侧 392px drawer | `.pl-drawer-panel` 实测 **440px**（规格 392px） | 瑕疵 | ✅ 已修复：`width:min(392px,100%)`。复验：点主区标题开抽屉实测面板宽 **392px** |
| D6 | 工作流编辑器 | §5 判据 2：进编辑后头部徽标「草稿 · 基于 v(N-1)」 | 发布按钮「发布 v3」（v2+1 ✓），但编辑条内未找到任何含「基于」的徽标文本 | 瑕疵 | ✅ 已修复（仅显示层推导，不臆造字段）：draft 态显示 `草稿 · 基于 v(graph.version-1)`，v1 显示「草稿」。复验：迭代流水线编辑条实测 `迭代流水线 v3 草稿 · 基于 v2` + 发布 v3（`verify-restore-fix-d6-badge.png`） |
| D7 | 任务页（聚焦） | §3 判据 2：聚焦后非 ready/running/blocked 环节行消失 | 聚焦开后仍显示 4 行（S 开始已完成、1 筛选 running、2 人工 ready、E 完成未开始） | 瑕疵 | ✅ 已修复：`focusNode` 加 `n.nodeRole === 'normal'` 前置过滤。复验：聚焦 ON（aria-pressed=true）后行=[1 筛选与澄清, 2 人工评审]，S/E marker 消失（`verify-restore-fix-d7-focus.png`） |
| D8 | 导航壳 | §1 判据 2：切换 tab 收抽屉 | 抽屉开启时为全屏遮罩，主区 `[role=tab]` 被遮罩拦截不可点 | 瑕疵（已裁决按规格改） | ✅ 已修复（lead 裁决）：`.pl-drawer` 遮罩改 `pointer-events:none` 视觉层，`.pl-drawer-panel` 恢复 `pointer-events:auto`，Esc 与 ✕ 保留。复验：抽屉开着时点主区「工作流」tab 成功切换（on=工作流）且抽屉关闭 |
| D9 | 全局入口交互闭环 | —（走查发现，lead 裁决归插件修） | 进全局面板后无法返回会话视图、仅刷新恢复 | 瑕疵（已裁决） | ✅ 已修复：GlobalPanel 头部加「← 返回会话」（`cache.workspace.sessionId` + `ctx.uiWorkspace.openSession`，无 sessionId 不渲染；不改 slot 注册）。复验：全局面板显示按钮，点击后全局面板消失、回到会话 PiLine 任务视图（`verify-restore-fix-d9-back.png`） |

### 无法验证（3 条）

| # | 项 | 原因 |
|---|---|---|
| U1 | §3.5 判据 2：实例画布返工边（`path.pl-gedge.loop` 琥珀虚线 + `返工 ≤N`） | 当前工作区仅 T01 实例，使用「开发」图（0 条返工边）；含 2 条返工边的「迭代流水线」图无实例任务。不造数，留待有返工边实例后复验 |
| U2 | §8 铃铛：「待确认」按钮出现与点击跳转 | 工作区无 human blocked 任务（人工评审节点为「未开始」非 blocked），按钮按规格未渲染 ✓（实测 bell 不存在，符合「无待确认不渲染」）；出现态与跳转无法验证 |
| U3 | §4 判据 2：确认后后继节点自动 running | 需实际点击「确认」写数据，超出取证纪律 |

## 通过项摘要

| 屏 | 结论 | 关键读数 |
|---|---|---|
| 导航壳（§1） | ✅ | tablist `border:none, bg:transparent, gap:2px, margin:0 10px`；当前 tab `bg=brand 10% 透明混合、color=rgb(14,110,99)、fw 650、radius 8px、padding 6px 11px`；非当前灰字透明底；`aria-selected` 正确；切 tab 后抽屉/画布/编辑态无残留（drawer:false/canvas:false/editing:false） |
| 任务页结构（§3） | ✅（除 D1/D2/D7） | 工具条顺序 `全部/进行中 → 全部展开/折叠 → 聚焦 Focus → 新建任务` ✓；三层行（pl-wf/pl-task/pl-node）✓；stepper `i` 条 9×4px、running=brand、todo=border、`0/2` 计数 ✓；环节行含序号圈/人工 chip/头像+L1 徽标/确认/完成按钮 ✓；全部折叠 0 行→展开 2 行 ✓ |
| 实例画布（§3.5） | ✅（除 U1） | band（displayId+标题+状态+0/2+P2+更新时间+收起画布）✓；marker 44px 圆形 ×2（start/end）✓；普通节点 120px ✓；图例五态+说明行 ✓；「实例快照」尾注 ✓；收起后 band 消失 ✓ |
| 详情抽屉（§4） | ✅（除 D3/D5） | kv 7 字段齐（状态/负责人/Graph/Root Session「—」/当前环节/完成进度 N/M/更新时间）✓；环节 chip 行含 S/E marker 与状态着色 ✓；推导事件时间线（开始完成/开始执行/等待前序环节完成）✓；Esc 关闭 ✓ |
| 工作流图库（§5） | ✅（除 D4） | gcard 网格 minmax 291.5px ✓；状态徽标（草稿·v2/已发布 vN）✓；meta「N 个节点 · M 条返工边 · 默认 L1 · 更新时间」✓；共享库徽标+复制到本工作区 ✓；虚线新建卡 ✓（文案瑕疵 D4） |
| 编辑器（§5） | ✅（除 D6） | 编辑条 `← 工作流 / +环节 / 撤销 / 重做 / 保存草稿 / 发布 v3` ✓；左池 190px、右 Inspector 300px ✓；画布 8 节点 ✓；undo/redo 实测 +1→撤销回 8→重做 9 ✓；退出丢弃未保存草稿 ✓ |
| Agent 页（§6） | ✅ | AgentTree 保留（实时绑定、L0 层级+状态）✓；human 分区 1 卡 readonly（底色/降透明度 class `pl-agent readonly`）✓；L1/L2 分区无本地成员不渲染标题（符合「无成员不出现标题」）；详情态：`← Agent` 返回条 ✓、6 个输入全 disabled（真人只读）✓、「真人不可配置 Skills」✓、「被这些节点使用」列 3 项（开发/人工评审、迭代流水线/S3 人审、S9 人验）✓、运行语义说明 ✓ |
| 全局库（§7） | ✅ | 三卡横排（实例 v0.9.0/schema v1/instanceId/全局库路径、全局设置、工作区列表+会话数）✓；共享工作流卡+只读画布（无「编辑」按钮）✓；共享 Agent 区（编辑（全局）/复制到工作区/随机头像）✓ |
| 主题（§8 P7） | ✅ | 三段 自动/亮/暗；暗色 `.pl-root` bg `rgb(30,28,27)`、亮色 `rgb(233,233,233)`；`.on` 随切换移动并回自动 ✓。截图 `verify-restore-theme-dark/light.png` |
| 窄宽 compact（§清单 7） | ✅ | 700px 视口：主区 693px + 侧栏 compact 701px，无横向溢出（scrollW=700=innerW）、表格无裁剪；compact 侧栏按规格隐藏「工作流视图」链接。截图 `verify-restore-narrow.png` |
| Console（§清单 9） | ✅ 干净 | 挂钩 console.error/pageerror/unhandledrejection 后跑完 tab 循环+抽屉+聚焦交互，`window.__errs = []` |

## 截图索引（`dsh-plugin/design/`）

- `verify-restore-tasks.png` 任务页（收起画布后终态）
- `verify-restore-tasks-titlezero.png` D1 证据：主区标题 0 宽现场
- `verify-restore-task-canvas.png` 实例画布
- `verify-restore-drawer.png` 详情抽屉
- `verify-restore-workflow-gallery.png` 工作流图库
- `verify-restore-workflow-editor.png` 编辑器（撤销后）
- `verify-restore-agents.png` / `verify-restore-agent-detail.png` Agent 页与详情态
- `verify-restore-global.png` 全局共享库
- `verify-restore-theme-dark.png` / `verify-restore-theme-light.png` 主题两态
- `verify-restore-narrow.png` 700px 窄宽形态
