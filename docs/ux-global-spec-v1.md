# PiLine DSH 插件 · 全局 UX 规格 v1：主题 / 实时 / 双语

- 日期：2026-12-07
- 状态：**draft**（待 Geeson 确认；确认后为实现正典）
- 范围：PiLine DSH 插件客户端（`src/client/index.ts`）与 Host 服务（`src/host/service.ts`、`src/host/routes.ts`）
- 权威：本文件约束主题切换、实时通道与界面语言三个横切面；页面级交互仍以 `interaction-spec-v1.md`、`workflow-spec-v1.md` 为准，冲突时页面规格优先于本文，主题/实时/双语例外条款以本文为准。
- 基线：`src/client/index.ts` inventory snapshot 2026-12-07 20:29（workflow-build 施工中，行号引用以快照为锚，合并后允许漂移）。
- 词汇：SW＝全局页（工作流/Agent/设置），WT/WW/WA＝工作区任务/工作流/Agent；「Host」＝DSH 插件 Host 进程；「插件局部」＝仅 PiLine 自有 DOM（`.pl-root`、`.pl-overlay-host`）。

---

## 0. 现状代码事实（2026-12-07 20:29 快照）

以下为本规格三条设计线的实测依据，行号为快照锚点：

| # | 事实 | 位置 |
|---|---|---|
| F1 | 主题三按钮 `自动/亮色/暗色`（`ThemeSeg`），点击经 `theme.pick(id)` 调 `ctx.theme?.setTheme?.(id)`，改的是 **DSH 全局主题** | index.ts:1305-1313, 1151, 3076-3082 |
| F2 | 插件样式只挂在两个自有根：`.pl-root`（面板）与 `.pl-overlay-host`（`shell.overlay` 浮层宿主，`position:fixed; inset:0; z-index:80`）；CSS 头部注释明令「颜色一律继续走 `--dsw-alias-*`，禁止新增硬编码色值」 | index.ts CSS L13-14, L206-207 |
| F3 | 页头右侧为 `实时状态 + 主题三档 + 返回会话` | interaction-spec-v1.md §1.2 |
| F4 | SSE：客户端 `ensureStream()` 连 `/api/piline/events/v2`，`onmessage` 解析 `{rev}`，`rev > lastRev` 才对每个已加载 scope 静默拉取一次；`onerror` 只把 `phase` 置 `reconnecting`，**无应用层看门狗、无 lastEventAt** | index.ts:983-1004 |
| F5 | 服务端每连接：立即发一帧 `{rev}`，订阅 `noteChange` 广播，每 15s（`PILINE_SSE_PING_MS` 可配）写 **`: ping` 注释帧**——注释帧不触发客户端 `onmessage`，客户端不可见 | routes.ts:136-168 |
| F6 | `onAgentStatus(payload)` 只写内存 `dshActivity`（running/idle + 时间戳），**不调 `noteChange()`**——Agent 起停不产生推送 | service.ts:1320-1324 |
| F7 | `noteChange()` = `revision += 1` 并广播全部 SSE 订阅；调用点含 `completeNode`、`onSubagentStart/End`、`claimNode`、`putArtifact`、`applyHumanGate`、`auditWrite` 等——Agent 完成、节点完成都会刷新；**仅 Agent running/idle 状态变化不会** | service.ts:941,1091,1133,1152,1169,1235,1284,1315,1341-1349 |
| F8 | 「N 前」来自 `notify(scope)` 的 `cache[scope].updatedAt = now`——它是**最后一次成功同步/写入的年龄**，不是心跳年龄；`LiveBadge` 文案 `实时 · {age}更新` / `离线 · 最后更新 {age}`，tooltip「SSE 已连接，任何写入自动更新」 | index.ts:934-937, 1255-1260, 1295-1303 |
| F9 | `visibilitychange` 静默刷新只挂在 `WorkspacePanel`（仅 workspace scope）；GlobalPanel 没有 | index.ts:1353-1357 |
| F10 | 写动作走 `postAction`：写响应自带 post-commit `rev`，写页安装数据并 `adoptRevision` 跳过自身 SSE 回声；另有 `BroadcastChannel('piline:changed')` 通知兄弟标签拉取 | index.ts:938-944, 972-975, 1008-1026 |
| F11 | 编辑保护：`draftOpen`（对话框/编辑器打开）期间外部更新到达时显示「数据在其他来源有更新（当前编辑内容未受影响）+ 查看最新」提示条，不静默覆盖表单；本地草稿存 React state，静默 reload 只更新缓存、不关闭对话框 | index.ts:1048-1054, 1358-1362, 1455-1456 |
| F12 | 界面文案全部硬编码中文；唯一双语资产是插件注册元数据 `locale/zh.json` / `en.json`（各 3 条 meta）；无语言持久化、无运行时字典 | locale/*.json |
| F13 | localStorage 既有 key 先例：`piline.task.rail` | index.ts:1605-1608 |
| F14 | 文案盘点：`src/client/index.ts` 含 404 条唯一中文字符串字面量（含注释过滤后）；清单见 `docs/i18n-dictionary-v1.json` | 本规格 §3 |

---

## 1. 主题：插件局部三态循环

### 1.1 决策

主题按钮只影响 PiLine 插件自身（面板 + 全屏浮层），**禁止**再调用 `ctx.theme.setTheme()` 改 DSH 全局。三按钮改为**单按钮三态循环**。

### 1.2 按钮形态

| 项 | 规格 |
|---|---|
| 形态 | 单按钮，循环顺序 `自动 → 亮色 → 暗色 → 自动`，点击前进一格 |
| 按钮内容 | 图标 + 短文字：`自动`（半亮半暗圆）/ `亮色`（太阳）/ `暗色`（月亮）；420px 侧栏内可只留图标，`title` 兜底 |
| aria-label | `主题：{当前态}，点击切换`（英态 `Theme: {mode}, click to switch`）；`aria-pressed` 不适用循环按钮，改用 `aria-live="polite"` 反馈切换结果 |
| 位置 | 沿用现页头右侧槽位（interaction-spec §1.2）：全局页头右侧（实时徽标旁）、工作区紧凑页头同位；`< 620px` 收进「更多工具」菜单顶部，保持循环单按钮形态 |
| 状态可见性 | 当前态用主色描边（`.pl-theme.on` 同语义），循环项不需要展开列表 |

### 1.3 实现

1. **禁止清单**：删除 `useThemeModeHost.pick` 对 `ctx.theme?.setTheme?.` 的调用（index.ts:1151、3080 两处）；`ctx.theme` 注入保留可读（用于展示 Host 当前主题参考值），不写。
2. **挂载点**：主题状态写入 `data-pl-theme="auto|light|dark"`，同时加在 `.pl-root` 与 `.pl-overlay-host` 两个根上（F2）。浮层挂在 `.pl-overlay-host`（`shell.overlay` 全窗口变体，workflow editor 使用）与面板内 `.pl-ov-scope` 回落容器，两者都从最近祖先读变量。
3. **auto 解析**：`auto` 时以 `matchMedia('(prefers-color-scheme: dark)')` 解析为 light/dark 再应用；监听 `change` 事件，系统切换时立即跟随。实际落到 CSS 的值只有 `light|dark` 两种：实现时对根元素写 `data-pl-theme-resolved`（或直接把 auto 展开写 light/dark），CSS 选择器只认解析值，避免 CSS 侧猜 `auto`。
4. **持久化**：`localStorage['piline.theme']` ∈ `auto|light|dark`，默认 `auto`；读写 try/catch（隐私模式兜底），键名沿用 `piline.*` 前缀惯例（F13）。
5. **作用域隔离**：变量覆盖只声明在 `[data-pl-theme="light|dark"]` 作用域下；DSH 壳与其余插件 DOM 不在这些选择器内，天然不受影响。不修改 `:root`、不注入全局 style 覆盖。

### 1.4 Token 覆盖表

只覆盖插件用到的 12 个 alias 令牌（即 CSS 中实际出现的全部 `--dsw-alias-*`，含 `-primary` 后缀实名）。值为 2026-12-07 Host 当前实测：

| Token（CSS 实名） | light | dark |
|---|---|---|
| `--dsw-alias-bg-base` | `#e9e9e9` | `#1e1c1b` |
| `--dsw-alias-bg-layer-1` | `#faf7f1` | `#262322` |
| `--dsw-alias-bg-layer-2` | `#f3efe7` | `#2a2725` |
| `--dsw-alias-border-l1` | `rgba(61,55,48,.12)` | `rgba(207,199,189,.1)` |
| `--dsw-alias-border-l2` | `rgba(61,55,48,.16)` | `rgba(207,199,189,.14)` |
| `--dsw-alias-brand-primary` | `#0e6e63` | `#6db3a3` |
| `--dsw-alias-label-primary` | `#3d3730` | `#cfc7bd` |
| `--dsw-alias-label-secondary` | `#5a5348` | `#b0a89c` |
| `--dsw-alias-state-error-primary` | `#9c4436` | `#c76f5e` |
| `--dsw-alias-state-idle-primary` | `#857d70` | `#948d83` |
| `--dsw-alias-state-success-primary` | `#4e7a4e` | `#84b489` |
| `--dsw-alias-state-warn-primary` | `#a97323` | `#d3a765` |

- 覆盖写法：`[data-pl-theme="light"]{ --dsw-alias-bg-base: #e9e9e9; … }` 与 `[data-pl-theme="dark"]{ … }` 两个块，置于插件样式表头部、原注释之后；`--pl-*` 尺寸/字号/阴影令牌不分主题，不覆盖。
- `auto` 解析为 light/dark 后套用同一张表；Host 全局主题本身不再被读取作为插件底色依据。
- 说明：DSH 外部区域（对话流、Host 壳、其他插件）保持 Host 自己的主题不变；插件内外可短暂不一致（Host 亮 + 插件暗），这是本设计的预期行为。

### 1.5 验收

1. Host 全局亮色主题下：插件切 `暗色` → 插件面板与浮层变暗，对话流与 Host 壳保持亮色；切回后还原。
2. Host 全局暗色主题下：插件切 `亮色` 同样只影响插件。
3. 刷新页面后主题保持上次选择；`auto` 跟随系统实时变化（系统切换 ≤1s 内生效）。
4. 全屏 workflow editor（`shell.overlay` 全窗口变体）与面板内回落浮层同样生效；Esc 退出后浮层根上的主题属性随卸载清理，不影响面板。
5. 代码中不存在对 `ctx.theme.setTheme` 的调用（grep 0 命中）。

---

## 2. 实时：推送补全 + 客户端看门狗

### 2.1 现状链路（代码事实即 F4–F11）

当前为 SSE 推送、非轮询：任何 Host 写入 → `noteChange()` → revision+1 → SSE 广播 `{rev}` → 客户端按 scope 静默拉取；写动作另有写响应回填与 BroadcastChannel 兜底。徽标「N 前」是 `updatedAt`（最后一次成功同步/变更）的年龄（F8），随 `useTick(1000)` 每秒自然增长，**不是心跳年龄**。Agent 完成（`onSubagentEnd`）与任务节点完成（`completeNode`）都触发 `noteChange`，能刷新；`onAgentStatus` 的 running/idle 变化不触发（F6/F7）。15 秒心跳是注释帧，客户端事件流上看不见（F5）。

### 2.2 设计

| # | 改动 | 端 | 规格 |
|---|---|---|---|
| R1 | `onAgentStatus` 节流推送 | Host | running/idle 变化后以 **1s 滑动窗口节流**调 `noteChange()`（同一 Agent 1s 内多次翻转只推一次）；纯状态帧不携带载荷，客户端照常按 scope 拉取。500ms–1s 取 1s，避免 L2 高频起停打满 SSE |
| R2 | 心跳可被客户端识别 | Host | `: ping` 注释帧改为数据帧 `data: {"t":"heartbeat","rev":<currentRevision>}`（15s 不变，`PILINE_SSE_PING_MS` 语义保留）。客户端 `onmessage` 收到后**只更新 lastEventAt，不触发拉取**（`rev <= lastRev` 分支已天然跳过） |
| R3 | 客户端看门狗 | Client | `onmessage` 每帧记录 `sseState.lastEventAt = Date.now()`（含心跳）；每 5s 检查：`now - lastEventAt > 45_000` → `stream.close()` 重建 EventSource，成功 open 后静默拉取全部已加载 scope 一次（补拉断线期遗漏）。45s ≈ 3 个心跳周期，容忍单帧抖动 |
| R4 | 静默 reload 不清草稿 | Client | 看门狗补拉与 visibilitychange 刷新一律走现有 silent 拉取（只更新缓存）；`draftOpen` 期间不自动应用表单域重置，沿用 F11 的「数据在其他来源有更新」提示条，由用户点「查看最新」决定 |
| R5 | 页面可见性刷新 | Client | `visibilitychange` 监听从 WorkspacePanel 提升为插件全局 effect：可见时对全部已加载 scope 静默拉取一次（不再只刷 workspace） |
| R6 | 徽标语义 | Client | 徽标改为「最后同步」语义（见 2.3），`phase` 增加三态映射：`open→live`、`reconnecting→reconnect`、其余（`idle/closed`）→`offline`；看门狗重建期间显式置 `reconnecting` |
| R7 | 断线观感 | Client | 断线期徽标「重连中/离线」；EventSource 内建重连（连接层）与 R3 看门狗（应用层半开）双层兜底；补拉成功后徽标回「实时 · 最后同步 刚刚」 |

### 2.3 徽标文案

| 连接态 | 中文 | 英文 |
|---|---|---|
| open | `实时 · 最后同步 {age}` | `Live · synced {age}` |
| reconnecting | `重连中 · 最后同步 {age}` | `Reconnecting · synced {age}` |
| 离线/closed | `离线 · 最后同步 {age}` | `Offline · synced {age}` |
| 无同步记录 | `实时` / `离线` | `Live` / `Offline` |

- `{age}` 沿用相对时间词汇（刚刚 / N 秒前 / N 分钟前 / N 小时前…），双语见字典 `time.*`。
- tooltip：`已连接：任何写入自动同步；左侧时间为最后一次同步时间` / `连接中断：正在自动重连，恢复后补拉期间的数据` / `未连接：数据暂停自动同步，点击「刷新」手动拉取`；徽标可点击手动触发一次全 scope 静默刷新。
- 明确不再使用「更新」一词指代同步状态（避免与任务/工作流的 `updatedAt` 混淆）；数据行内的「更新 N 前」（任务卡、工作流元信息）保留原语义不动。

### 2.4 验收

1. 无写入静置 3 分钟：徽标年龄自然增长，期间每 ≤15s 有心跳帧到达（DevTools EventStream 可见 `{"t":"heartbeat"}`），连接不重建。
2. 任意写入（UI/Agent 工具/外部 HTTP 任一）后 ≤1s 页面数据刷新、徽标回「刚刚」。
3. Agent running/idle 变化 ≤2s 内刷新（R1 节流后仍远快于现状的「不刷新」）；1s 内多次翻转只产生一次拉取（Network 面板计数）。
4. 断线模拟：暂停 Host SSE（或杀连接）→ 45s 内自动重建并补拉；期间徽标显示「重连中 · 最后同步 …」。
5. 切后台 ≥1 分钟再切回：≤1s 内数据刷新（R5）。
6. 编辑对话框/任务编辑器打开时后台写入到达：草稿内容不变，提示条出现，点「查看最新」才应用；静默 reload/看门狗补拉不清表单。
7. `window.__pilineSse` 增加 `lastEventAt` 与重建计数，供验证工具读取。

---

## 3. 双语：中文默认 + 英文切换

### 3.1 决策

- 形态：**单按钮** `中文 / EN`，点击在 zh ↔ en 间切换；当前语言高亮对应一侧。默认中文。
- 持久化：`localStorage['piline.lang']` ∈ `zh|en`，默认 `zh`；读写 try/catch。
- 生效：切换后整页即时重渲染（语言值入插件级 context/store，所有文案经 `t()` 取值），无需刷新页面；刷新后保持。
- 按钮位置：页头右侧，主题按钮旁；工作区紧凑头同位；`< 620px` 收进「更多工具」菜单。按钮本体两种语言下均显示 `中文 / EN`（自带双语形态，不翻译自身）。

### 3.2 API

- `t(key, vars?)`：查当前语言字典；`vars` 以 `{name}` 占位替换（如 `t('tasks.groupCount', { n: 3 })` → `3 个任务`）。缺占位变量时保留 `{name}` 字面量并 `console.warn`。
- 键命名空间：`nav.*`、`common.*`、`tasks.*`、`agents.*`、`workflows.*`、`settings.*`、`empty.*`、`toast.*`、`validation.*`、`time.*`、`theme.*`、`live.*`、`gate.*`、`guard.*`、`canvas.*`、`lang.*`；完整清单见 `docs/i18n-dictionary-v1.json`（该文件为唯一字典正本，实现以它为准生成/内嵌）。
- 复数：不做复数变位（中英都用 `{n}` 平铺形态，英文接受 `1 tasks` 类极小代价，避免引入复数规则引擎）；相对时间秒/分/时同样平铺。
- 回退：缺失 key → 显示 key 对应**中文**值（zh 兜底）+ `console.warn('[piline:i18n] missing key', key)`，warn 仅开发环境输出（以 `process.env.NODE_ENV !== 'production'` 或等价插件内开关判定）。

### 3.3 覆盖范围与例外

| 类别 | 处理 |
|---|---|
| 静态 UI 全量 | 导航/页头/标签、按钮、空态、表单标签与占位、校验文案、toast、tooltip、相对时间、主题/语言按钮、任务页、工作流页（按 `workflow-spec-v1.md`）、Agent 页、设置页、共享页、人工闸门卡片、错误兜底——全部走字典 |
| 动态数据 | Agent 名/显示名、任务标题/编号（`#123`）、工作流名/版本号、节点名、模型名、Skill 名、工作区名、Cycle 名——**不翻译**，原样插值 |
| Host 错误 | 常见 `code` 做映射（见下表），映射命中用本地化文案；未知 code/message **保留 Host 原文**直接展示（原文可能是英文或中文，不强行翻译） |
| 日期/相对时间 | 英文格式 `3m ago` / `Yesterday 14:05` / `Mon 14:05`；中文保持 `3 分钟前` / `昨天 14:05` / `周一 14:05`；绝对日期遵循宿主 locale |

Host 错误映射表（`error/code → key`，实施时如有新增 code 同步扩充）：

| code | key | en 文案方向 |
|---|---|---|
| `graph/name`、`agent/name` | `validation.requiredField` | 名称不能为空 |
| `graph/not-found`、`version/not-found`、`task/not-found`、`node/not-found`、`agent/not-found` | `error.notFound` | 目标不存在，可能已被删除 |
| `version/published` | `error.versionPublished` | 已发布版本不可改；已为你开新草稿 |
| `graph/unpublished` | `error.notPublished` | 该工作流还没有已发布版本 |
| `graph/edge`、`import/edge`、`import/endpoints`、`import/key`、`import/nodes`、`import/format` | `error.graphInvalid` | 工作流定义不合法：{message}（message 保留原文） |
| `graph/assignment`、`actor/role` | `error.assignment` | 指派不合法：目标必须是可用的 Agent/真人 |
| `task/closed`、`plugin/closed`、`node/done`、`node/human-gate` | `error.stateConflict` | 当前状态不允许此操作 |
| `task/invalid`、`action/missing`、`action/unknown` | `error.actionUnsupported` | 当前 Host 版本不支持该操作 |
| `workspace/session`、`bind/unknown-child` | `error.session` | 会话绑定失败，请重试 |
| 其余/未知 | （无映射） | 保留原文 |

### 3.4 字典正本

`docs/i18n-dictionary-v1.json`：结构 `{ meta, zh: {key:…}, en: {key:…} }`，zh/en 键集合必须一致（校验脚本或 CI diff 保证）。该文件同时承担：key 清单、数量统计、快照声明（2026-12-07 20:29）与「待 workflow 合并复核」标注。实现侧由它生成 TS 常量或运行时 import，禁止在组件里出现裸中文字符串（除动态数据与兜底原文）。

### 3.5 验收

1. 六个页面（任务/工作流/Agent/设置/共享全局/人工闸门卡片）逐一 zh↔en 切换，全部静态文案跟随变化，无刷新即生效。
2. 刷新后语言保持；默认（无 key）为中文。
3. 英文态下 grep 插件渲染 DOM 无中文残留——例外仅限：动态数据（Agent/任务/工作流名）、未映射 Host 错误原文、`中文 / EN` 按钮自身。
4. 英文不溢出 420px 侧栏：页头按钮组、任务行、校验清单、Inspector 表单在 420px 宽度下无横向滚动；长英文标签用既有省略规则。
5. 任一 key 缺失时界面回退中文且不白屏；开发环境 console 有 warn。

---

## 4. 实施顺序与并行冲突

代码集成必须等 workflow-build 释放 `src/client/index.ts`（它正在改工作流页与壳）；期间本规格与字典可先行定稿。

| 批次 | 内容 | 触碰文件 | 风险 |
|---|---|---|---|
| B1 主题 | 单按钮循环、`data-pl-theme`、token 覆盖块、localStorage、删 `setTheme` 调用 | `src/client/index.ts`（ThemeSeg/useThemeModeHost/CSS 头部） | 低：纯插件局部 |
| B2 实时 | R1/R2（Host）+ R3–R7（Client） | `src/host/service.ts`、`src/host/routes.ts`、`src/client/index.ts`（sseState/LiveBadge/全局 effect） | 中：跨端协议变更（心跳帧），需 Client/Host 同版发布 |
| B3 双语 | 字典接入、`t()`、全量文案替换、Host 错误映射 | `src/client/index.ts`（全文件文案）+ 新增 i18n 模块；`docs/i18n-dictionary-v1.json` 为数据源 | 中：替换面最广，放最后做，避免与 B1/B2 的文案改动互撞 |

- 冲突规避：B2 的 Host 侧（service/routes）不与 B1/B3 冲突，可并行先行；`src/client/index.ts` 三个批次串行做，禁两工位同改。
- B2 协议兼容：Client 旧版收到 `{"t":"heartbeat"}` 会因 `rev` 非数字被现有 995 行守卫丢弃——天然向后兼容；先发 Host 后发 Client 不炸，反之 Client 新版对注释帧也兼容（仅收不到 lastEventAt，退化为旧行为）。
- 验收基线沿用工作流页口径：`pnpm typecheck`、`pnpm build`、测试全绿、`db verify`（本规格不涉库，B2 后复跑即可）。

---

## 5. 不做

- 不改 DSH 全局主题：`ctx.theme.setTheme` 调用清零，Host 主题服务不被插件写入。
- 不引入 i18n 框架（react-i18next 等）：`t()` 自实现约 30 行。
- 不做 RTL：中英均为 LTR。
- 不做服务端持久化语言/主题：localStorage 足够（单用户本地插件）。
- 不做工作流文案之外的新页面文案设计：字典只收录既有与 workflow-spec 已定的文案。
- 不做复数变位、不做时区转换（沿用宿主本地时间）。

---

## 6. 一句话

**主题只管插件自己，实时靠心跳与看门狗兜底，语言一个按钮全页换；字典一个正本，三层改动按 主题 → 实时 → 双语 串行合入。**
