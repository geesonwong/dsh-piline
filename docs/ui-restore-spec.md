# PiLine DSH 插件 UI 逐屏还原规格

> 基线：`dsh-plugin/design/interaction-prototype.html`（交互稿 v0.8）。
> 施工对象：`dsh-plugin/client.js`（React slots 实现，约 1550 行）。
> 用户拍板：按原型逐屏还原插件 UI；顶部「任务 / 工作流 / Agent」由当前内嵌 tab 形态改为**标签页形态**；底层 Host 逻辑（`dsh-plugin/src/host/*`）与 SSE 协议一律不动。
> 本文档是施工 subagent 的唯一输入，自包含；判据均为可核对的行为级条目。

---

## 0. 全局约束（先读）

1. **只动 client.js（及其 CSS 字符串）**。Host service/tools/routes、SSE 事件协议（`/api/piline/events/v2` rev 推送 + `postAction` 写后回读 + BroadcastChannel `piline:changed`）、`task.run`（含 `task.start` fallback）绑定、`usePiline`/`useStoreTick` 数据层、`Modal`/`SlotGuard`/`Toast`/`Prompt` 通用件全部不动。
2. 所有配色一律走现有 `--dsw-alias-*` 令牌（client.js 已如此），**不得**把原型的 `--bg/--panel/--accent` 等硬编码 hex 搬进来；原型色只作视觉参照，映射关系见 §2。
3. slot 入口清单（现已在 `apply(ctx)` 注册，全部保留）：
   - `main#piline` → `GlobalPanel`（全局共享库，左栏入口）
   - `sidebar.panellist#piline` → `Icon`
   - `sidebar.right.pane.tab#piline.workspace`（compact）+ `…tab.title` → `WorkspaceSidebar`
   - `conversation.session.header.utilities#piline-open` → 顶栏「PiLine」按钮（开右侧栏）
   - `conversation.view#piline` → `WorkspaceView`（全宽工作区视图）
4. 插件没有自己的整页顶栏：`main#piline` 与 `conversation.view` 都由 DSH 壳提供页头，插件内部只能渲染「品牌条 + 标签页」作为内容第一行（现状 `.pl-head` 即此）。原型 56px `topbar` 降级为这条内嵌头（见 §1）。
5. 术语对齐数据层字段：状态值是 `todo/running/blocked/done/terminated`（`STATUS_LABEL` 映射中文）；原型里的 `GRAPHS/TASKS/AGENTS` mock 一律换成 `state.graphs/tasks/agents` 真数据。

### 原型设计令牌 → DSH 令牌映射（施工统一口径）

| 原型令牌 | 用途 | DSH 替代 |
|---|---|---|
| `--bg` | 页面底 | `var(--dsw-alias-bg-base)`（.pl-root 现用） |
| `--panel` / `--panel-2` | 卡片 / 次级面 | `--dsw-alias-bg-layer-1` / `--dsw-alias-bg-layer-2` |
| `--line` / `--line-strong` | 边框 | `--dsw-alias-border-l1` / `--dsw-alias-border-l2` |
| `--text` / `--muted` / `--faint` | 文字三级 | `--dsw-alias-label-primary` / `-secondary` / 边框色代 faint |
| `--accent` / `--accent-soft` | 主色 | `--dsw-alias-brand-primary`（soft 用 color-mix 8–12%） |
| `--green/--amber/--red` | 状态 | `--dsw-alias-state-success/warn/error-primary` |
| `--shadow` / `--radius` | 阴影圆角 | 现行 `.pl-card` 的轻阴影 / 12px（原型 9px，保留现行 12px 即可，不逐像素还原） |

主题切换不靠插件自管 `data-theme`，沿用现有 `useThemeModeHost(ctx)`（host theme service，light/dark/system）。

---

## 1. 导航壳（标签页形态）

### 现状

`WorkspacePanel` 内已有 `.pl-tabs`（任务 / 工作流 / Agent），形态是「圆角容器内的分段按钮」。原型形态是 topbar 里的裸标签（`border:0; background:transparent`，选中态 `accent-soft` 底 + 主色字）。用户拍板：**改为标签页形态**。

### 目标结构

`.pl-head` 保留：品牌（pl-mark + PiLine + 副题）→ **标签页** → spacer → LiveBadge → ThemeSeg → workspace 名 → 刷新按钮。

标签页规格（替换现 `.pl-tabs` 样式）：

- 容器：`display:flex; gap:2px; margin:0 10px;`（无外框、无底色——与原型 `.tabs` 一致）。
- 每个 tab：`border:0; background:transparent; color:label-secondary; padding:6px 11px; border-radius:8px; font-size:12.5px; cursor:pointer`；hover = `bg-layer-2` 底 + label-primary 字。
- 当前态（`.on`）：`background: color-mix(in srgb, brand-primary 10%, transparent)`（≈ accent-soft）、`color: brand-primary`、`font-weight:650`。
- 语义保留现有 a11y：容器 `role="tablist"`，tab `role="tab"` + `aria-selected`。
- tab 项固定三个：`任务` / `工作流` / `Agent`（对应 `tasks / workflows / agents`，与现 key 一致）。

### 切换行为（保持现有语义）

- 点 tab：`setTab(key)`；`setDetail(null)`、`setCanvasTaskId(null)`；切到 workflows 且无选中图时预选第一张图；切 tab 关闭抽屉/编辑态（对齐原型 `closeDrawer()` 行为——若 detail/editTask/dialog 打开则一并收起）。

### 验收判据（导航壳）

1. 三枚标签裸排在品牌右侧，无容器边框底色；点击「工作流」后该 tab 有淡主色底 + 主色字 + 加粗，其余两枚为灰字透明底（DOM：`button[role=tab].on`）。
2. 切换 tab 后前一屏的抽屉（TaskDetail）与内嵌画布（TaskCanvas）不再残留。
3. 亮色与暗色主题下当前态均由 brand 令牌着色，无硬编码色值（grep client.js 无新增 hex 色即可核对）。

---

## 2. 逐屏对照表

| # | 原型屏 | 目标 slot | 需要改什么 | 宿主约束 / 降级 |
|---|---|---|---|---|
| P1 | 任务页（表格：工作流分组行 → 任务行 → 环节行；工具条：全部/进行中、展开折叠、聚焦、新建） | `conversation.view` 全宽 = `WorkspaceView`；`sidebar.right.pane.tab` compact 同屏 | ① 品牌条改窄、放标签页（§1）；② 任务表列结构、行样式按 §3 调；③ 工具条按 §3 顺序排；④ 「启动」「确认」「完成」按钮沿用现有 act（不动 Host） | compact 侧栏放不下 4 列表格：保留现 `.compact` 收窄列（隐藏工作流链接/收窄 padding），不另做移动版布局 |
| P2 | 任务工作流实例画布（独立屏：返回条 + 实例画布 + 图例 + 「实例快照」说明） | `conversation.view` 内嵌于任务页 | 现为「行内展开 TaskCanvas」；改为与原型一致：点「工作流视图」在任务列表上方渲染整块实例画布区（band + canvas + legend + 快照说明行），再次点击收起 | 原型是整页替换视图；slot 内降级为「列表上方的可收起区块」，避免引入第二层路由状态。理由：slot 无 URL/路由能力，整页替换会让 SSE 刷新与 tab 切换状态管理复杂化且无收益 |
| P3 | 任务/环节详情抽屉（右侧 392px drawer：kv 表 + 事件时间线 + 动作区） | 复用现 `.pl-drawer`（fixed overlay） | TaskDetail 按 §4 丰富：kv 双列字段、环节 chip 行、事件时间线（数据源见 §4 降级说明）、动作区补「打开会话」「催办」 | 「打开会话」→ `ctx.uiWorkspace.openSession(leaderSessionId)`（已有能力）；「催办」Host 无对应 action → 降级：按钮隐藏，不留死按钮 |
| P4 | 工作流图库（gcard 网格 + 「通过对话新建」虚线卡）+ 编辑器（左 Agent 池 / 中画布 / 右 Inspector） | `conversation.view` 的 workflows tab | §5：图库改为网格卡片态，点卡片进编辑态（`graphView: gallery ↔ editor` 的本地 state 切换）；编辑器按原型三栏 | Agent 池拖拽派工 → 降级为点击填入（现实现已是点击，保留）。理由：DSH 壳页面对 HTML5 DnD 无拦截风险但收益低、触屏不可用；点击语义等价。画布节点拖动（`gmove` 手柄）保留为 Inspector x/y 数字输入的补充，可不做（现有实现即 x/y 输入，够用） |
| P5 | Agent 页（tier 分组卡片网格 + 详情编辑屏 + 节点使用清单）+ Agent 运行树 | `conversation.view` 的 agents tab | §6：卡片按 tier 分组（L1/L2/both/human）；点卡片进详情态（本地 state，非 modal）；补「被这些节点使用」清单；顶部保留 AgentTree | Skills 存在性校验（原型称「缺失标红阻止发布」）依赖 Host graph.publish 校验，UI 只做展示；不放 UI 侧红标（避免与 Host 判定不一致） |
| P6 | 全局共享库（main#piline：实例卡 + 全局设置 + 工作区列表 + 共享工作流 + 共享 Agent） | `main#piline` = `GlobalPanel` | §7：视觉按原型「共享库」章节统一为 gcard 网格 + 只读画布；头部沿用 GlobalPanel 现有头（品牌 + LiveBadge + Theme） | 全局定义只读语义是现有业务（复制到工作区才能编辑），保留；不改成原型那种可编辑草稿流 |
| P7 | 主题切换 | `WorkspacePanel`/`GlobalPanel` 头部 | 原型为单个 ◐ toggle；DSH 主题是 host service 且有 system 档 → 保留现 `ThemeSeg` 三段（自动/亮/暗），仅视觉微调对齐原型 seg 样式 | **降级**：不做单键 toggle。理由：丢 system 档且 host service 本就三态；三段 seg 已是拍板允许的等价物 |
| P8 | 顶栏铃铛（人工闸门红点 + 点击跳转待确认环节） | WorkspacePanel 头部 | 在 LiveBadge 旁加「待确认」入口：`state.tasks` 中存在 `reason==='human'`/blocked human 节点时显示红点小按钮，点击 → 切 tasks tab + 打开该节点所属任务详情抽屉 | 原型铃铛是全局提醒；slot 内降级为 PiLine 视图内入口。理由：DSH 全局铃铛区无插件 slot，不可注入 |

「不改」清单（施工红线，逐条列出防止越界）：

- `dsh-plugin/src/host/*` 全部：service、tools（`task.run/task.start/task.create/task.complete/task.terminate/graph.*/agent.*`）、routes（`/api/piline/state|global|action|events/v2|import|export` 及 global 变体）。
- SSE 协议：rev 帧、`adoptRevision`、写后 `postAction` 安装新状态、BroadcastChannel。
- `task.run` 绑定与 `task.start` fallback（`runTask`）。
- 数据层 `usePiline/useStoreTick/load/call/pathFor`、`SlotGuard`、`Modal`、`Prompt`、`Toast`、`useThemeModeHost`。
- slot 注册名与 key（§0 第 3 条清单）。

---

## 3. 任务页（P1）

### 结构（对齐原型 `renderTasks`）

1. 工具条 `.pl-toolbar`（顺序同原型 subbar）：`全部 / 进行中` seg → spacer → `全部展开` `全部折叠` → `聚焦 Focus` 按钮（现 `.pl-focus` 样式已对齐原型，保留）→ `新建任务` primary。
2. 表格 `.pl-card > table.pl-table`，表头四列：`任务 / 环节`(60%) `负责人`(17%) `更新时间`(11%) `状态`(12%)（宽比例对原型微调，现实现 50/22/17/11，可改可不改，以紧凑不溢出为准）。
3. 行三层级：
   - **工作流分组行** `.pl-wf`：▾ chev + 图名 + `N 个任务`；点击 chev 折叠该组（现实现已对齐）。
   - **任务行** `.pl-task`：chev + `pl-id` 徽标 + P 徽标 + cycle 徽标 + 标题（点击开详情抽屉）+ progress stepper（每环节一根 9×4 圆角色条：done=success/running=brand/blocked=warn/todo=line）+ `done/total` 计数 + 状态图标；行尾保留「编辑」「详情」mini 按钮（原型没有，但现有功能，保留不删）与「工作流视图」链接。
   - **环节行** `.pl-node`：序号圈（done/cur/blk 着色）+ 名称 + `人工`/`起点`/`终点` chip + 负责人（头像+名+L1 tier 徽标）+ 人工节点未完成时「确认」按钮、agent 节点 running/blocked/ready 时「完成」按钮（沿用 `task.complete`，不动）+ 时间 + 状态。
4. 聚焦（Focus on）：环节行只显示 `isReady || running || blocked`；聚焦关：全部环节。
5. 空态文案：进行中过滤无结果 =「没有进行中的任务」；全部无任务 = 现有引导文案。

### 验收判据

1. 任务行显示 stepper：含 6 个 normal 节点、2 done 1 running 的任务，呈现 6 根色条（绿×2、主色×1、灰×3）+ `2/6` 计数（DOM 可数 `td .pl-flex > i` 元素并比对 class）。
2. 点「聚焦」后，非 ready/running/blocked 的环节行从表格消失；再点恢复全部。
3. 点任务标题打开详情抽屉；点「工作流视图」在列表上方出现实例画布区（§3.5），再点收起。
4. 「全部折叠」后所有任务环节行消失、任务行保留；「全部展开」恢复。

### 3.5 任务工作流实例画布（P2）

- 区块结构（对齐原型 `renderTaskWorkflow` + 现 `TaskCanvas` 合并）：`pl-instance-band`（displayId 徽标 + 标题 + 状态 + progress + 优先级 + cycle + 更新时间 + 「收起画布」）→ `pl-canvas-wrap`（实例 Canvas：节点卡按状态着底色，marker 圆形 Start/End，返工边琥珀虚线 + `返工 ≤N` 标签）→ `pl-canvas-foot`（CanvasLegend 五态 + 说明行）→ 尾注「实例快照 · 不随模板变化」。
- 判据：
  1. 打开后画布内 marker 节点为 44px 圆形（`div.pl-gnode.marker` 存在 2 个：start/end），普通节点 120px 卡片。
  2. 含返工边的图渲染 `path.pl-gedge.loop`（琥珀虚线）且带 `返工 ≤N` 文本（来自 `e.maxIterations`）。
  3. done 节点底色偏绿、running 偏主色、blocked 偏琥珀（class `is-done/is-run/is-block` 可查）。

---

## 4. 任务 / 环节详情抽屉（P3）

现 `TaskDetail` 基础上按原型 `openDrawer` 丰富：

- 头部：kicker 行（`displayId · graphName`）→ 标题 → meta 行（状态 + 优先级 + cycle + 更新时间）。
- 「查看流程画布」折叠区（现有，保留）。
- **kv 字段区**（新增，对齐原型 task drawer）：状态、负责人、Graph、Root Session（`task.rootSession`，无则 —）、当前环节、完成进度 `N/M 环节`、更新时间。字段缺数据的显示 —，不隐藏行。
- **环节 chip 行**（新增）：每节点一枚 chip（`序号 名称 · 状态`；marker 显示 S/E；done=绿、blocked=琥珀）。
- **事件时间线**：原型 mock 了每状态的事件序列。Host 状态里没有独立事件流 → **降级**：由节点状态推导单行事件（blocked=「等待人工确认」、done=「完成」、running=「开始执行」、todo=「等待前序环节完成」），时间用 `n.updatedAt`。不伪造多条历史。
- 动作区（原型语义 + 现有能力合并）：`启动任务`（todo 时）/ human 阻塞节点「确认通过」/ 编辑 / 关闭 / 终止（二次确认，现实现已保留）/ 「打开会话」→ `ctx.uiWorkspace.openSession`（需把 sessionId 传入 TaskDetail；WorkspacePanel 已有 ctx）。「催办」无 Host action → 不渲染。

### 判据

1. 打开抽屉可见 kv 区至少 7 行字段，缺失字段显示「—」而非空行。
2. human 节点处于 blocked 的任务，其节点行与抽屉动作区都出现「确认」/「确认通过」；点击后该节点变 done、后继 flow 入边全完成的节点自动变 running（数据由 Host 返回的新 state 驱动）。
3. Esc 或点遮罩关闭抽屉；抽屉开着时收到其他写入，出现「数据在其他来源有更新」提示条（现 dataMoved 机制，保留）。

---

## 5. 工作流页（P4）

### 图库态（gallery）

- 头部：`工作流` 标题 + 副题「Graph 是模板；任务在创建时钉住版本」→ 右侧 `新建工作流` primary + `导入工作流`。
- 网格 `.pl-grid`（minmax 260px）：每图一卡（gcard）：图名 + 状态徽标（已发布 vN / 草稿 · 基于 vN）+ 描述 + meta 行（`N 个节点 · M 条返工边 · 默认 L1 <agent> · 更新时间`）+ foot（`K 个任务` + 「编辑」按钮）。
- 末尾虚线卡「＋ 通过对话新建 / 和 Agent 说清流程，先生成草稿，再局部编辑」——现实现用 modal 表单新建（graph.create），保留现有行为，虚线卡点击打开该 modal（文案改为「新建工作流」，不误导为对话生成）。
- 共享库图卡带 `共享库` 徽标 + 「复制到本工作区」按钮（现实现已有，保留）。

### 编辑态（editor）——本地 state `editing` 切换，替换现「内嵌编辑」形态

- 顶部编辑条：`← 工作流` 返回 + `图名 vN` + 状态徽标 + spacer + `+ 环节` / `撤销` / `重做` / `保存草稿` / `发布 vN+1`。
  - 撤销/重做：Host 无历史栈 → **降级**：前端 draft 内存栈（编辑态内 undo/redo JSON 快照），退出编辑丢弃；不做跨会话持久化。
- 三栏：左 `agent-pool`（190px：AGENT 池标题 + 提示「点击填入选中环节；一个 Agent 可指多个节点」+ 全体 agent 行，含 tier 徽标）→ 中画布（可编辑模式显示 prompt 预览 + x/y 角标）→ 右 `inspector`（300px）。
- Inspector 四态（原型 defaultInspector/nodeInspector/endInspector/edgeInspector，现实现已大体有，补齐差异）：
  - 默认态：图名/描述编辑 + 默认 L1 选择（`defaultL1AgentId`）+ 校验清单静态行（Start 1 / End 1 / 返工有上限 / Agent 节点有指派 / 提示词已写——由 draft 数据实时计算 ✓/✗）+ `+ 环节`。
  - 节点态：名称、执行类型（Agent/人工）、指派（指定 Agent / L1 自带）、提示词、x/y、出边列表（点击选中边）、添加出边（目标下拉 + 添加）、应用即改 draft（现状已是即时双向绑定，等价）、删除环节。
  - End 态：名称 + outcome（success/cancel/abort）。
  - 边态：起点/终点/类型（flow/返工）；返工必填 guardJson + 最大次数，缺一项保存时 toast 报错（原型 `rework 需要 guard 与 max_iterations` 文案保留）。
- 保存 = `graph.save`（versionId、含 withLayout 回写坐标）；发布 = `graph.publish`。已发布图在图库点「编辑」时自动走 `graph.newDraft` 开新版本草稿（原型 openEditor 的 published→draft 克隆语义，Host 已提供该 action，复用）。

### 判据

1. 图库卡片显示节点数与返工边数，且与 `graph.nodes.length` / edges 过滤 rework 的计数一致。
2. 点已发布图的「编辑」后，头部状态徽标变为「草稿 · 基于 v(N-1)」且版本号 +1（由 graph.newDraft 返回的新 state 驱动）。
3. 编辑态右侧默认态的校验清单随 draft 实时变化：删除唯一 End 节点不可行（删除按钮对 marker 节点无效 / 不渲染），添加第二个 End 后清单 ✗。
4. 边选为返工但 guardJson 为空时点保存，出现含「rework 需要 guard 与 max_iterations」语义的 toast 且不提交。
5. 「撤销」能把最近一次节点/边修改回退到上一快照（编辑态内验证）。

---

## 6. Agent 页（P5）

- 顶部保留 `AgentTree`（Agent 运行树，实时绑定；点击行 openSession——现有实现保留）。
- 工具条：tier 分组不设过滤器（原型是四组分区渲染）；spacer + `新建 Agent`。
- **分组网格**：按 `L1 → L2 → both → human` 四个 section-label 分区，每区内 agent 卡网格（minmax 240px）。卡：大头像 + 名称 + tier 徽标 + 角色 + meta（`N 个 Skill` / `M 个节点使用` / model mono）。真人卡 `readonly`（底色 layer-2、微降不透明度）。
- **点卡进详情态**（本地 state `agentEdit`，替代现 Modal 编辑——Modal 版保留给「新建」）：
  - 返回条 `← Agent` + 名称 + tier 徽标 + 保存按钮。
  - 左卡：头像编辑（DiceBear seed + 「换一个」随机 + seed 显示）、名称、角色、tier（human 隐藏）、model、头像颜色（`avatarColor`，human 禁用）、基础提示词、Skills chip 区（×移除 + 添加输入；human 无 Skills 区，显示「真人不可配置 Skills」）。
  - 右卡：「被这些节点使用」清单（遍历 state.graphs 节点的 `agentId`）+ 运行语义说明（L1 可作负责人/专家；L2 由 L1 在任务内派生；同人可负多节点——静态文案，对齐原型）。
  - 保存走现有 `agent.save`；「新建虚拟 Agent」仍走现 AgentDrawer Modal（`agent.create`，workspace scope）。
- 共享 Agent 区（`shared:` 前缀）在本地卡片网格之后单独分区「共享 Agent 库」，卡带 `共享库` 徽标，动作：编辑（全局）/ 复制到本工作区（现实现已有，保留并入新分区样式）。
- 本地实例表（pl-instance-row）保留在页尾。

### 判据

1. 四个 tier 分区按 L1/L2/both/human 顺序渲染；无成员的分区不出现标题。
2. 点非 human 卡进详情态；真人卡进详情后名称/角色/model/颜色均 disabled，且无 Skills 区。
3. 详情态右卡「被这些节点使用」列出该 agent 在所有图内被引用的 `图名 / 节点名`；未被引用显示「还未被任何节点使用」。
4. 详情内移除一枚 skill chip 后点保存，卡片网格中该 agent 的 skill 数同步减一（由 agent.save 返回 state 驱动）。

---

## 7. 全局共享库（P6，main#piline）

现 `GlobalPanel` 已含全部信息分区，视觉对齐原型即可：

- 头部：品牌（副题「DSH · 全局配置与共享库」）+ spacer + LiveBadge + ThemeSeg + profileDir + 刷新。
- 三卡横排（`.pl-global-grid`）：实例（插件版本/schema/instanceId/全局库路径）、全局设置 kv、工作区列表（标题 + path + 会话数）。保持现结构，样式统一 12px 圆角卡片。
- 「共享工作流」区：section-head（标题 + 「全局定义只读；复制到工作区后才可编辑」 + 新建/导入）→ 左 280px 图卡列表 + 右只读画布（Canvas instance:false）+ foot 动作（发布/开新草稿/导出/复制到工作区——现实现已有，保留）。
- 「共享 Agent」区：section-head + 卡网格（随机头像 / 复制到工作区 / 编辑（全局））。
- 尾注保留。

### 判据

1. `main#piline` 渲染完整三卡 + 两区，与 `sidebar.right` 工作区视图数据互不污染（global 用 `/api/piline/global`，workspace 用 `/api/piline/state`——现 usePiline scope 机制，不改）。
2. 共享图卡点选后右侧画布切换为该图；「复制到工作区」成功后 toast 出现且对应工作区视图（conversation.view）的图库出现 `共享库` 来源副本（`graph.copyGlobal` 返回的 workspace state 驱动）。
3. 全局画布无「编辑」按钮（只读语义）；工作区共享副本（`shared:` id）的「编辑」按钮 disabled。

---

## 8. 主题与提醒（P7 / P8）

- ThemeSeg（自动/亮/暗）保留，样式对齐原型 seg：容器 layer-2 底 + 边框圆角 8px padding 2px，当前项 layer-1 底加粗。判据：点「暗色」后 host 主题切暗、`.pl-theme button.on` 移到暗色项。
- 「待确认」铃铛位：WorkspacePanel 头部（LiveBadge 旁）。`tasks` 中任一任务存在 blocked 的 human 节点（或节点 `reason==='human'`，以 Host 字段为准）→ 显示带红点圆点的 icon 按钮（title=「N 个待确认环节」）。点击：切 tasks tab → 打开该任务详情抽屉并滚动到该节点 chip。无待确认 → 不渲染按钮。
- 判据：造一个 human blocked 任务后按钮出现且红点可见；点击后抽屉打开且 kicker 为该任务 displayId；全部确认后按钮消失。

---

## 9. 施工顺序建议（给 dev subagent）

1. §1 导航壳标签化（最小 diff，先行可验）。
2. §3 任务页表格 + §3.5 实例画布区块。
3. §4 抽屉丰富（kv + chip 行 + 推导时间线 + openSession）。
4. §5 工作流 gallery/editor 两态重构。
5. §6 Agent 分组 + 详情态。
6. §7 全局库视觉 + §8 铃铛。
每步完成后在 DSH 桌面端（:54400）`conversation.view` 与 `main#piline` 双入口人工过一遍对应判据；改动只落在 client.js 三个 CSS 字符串与组件函数，禁止触碰 §2「不改」清单。
