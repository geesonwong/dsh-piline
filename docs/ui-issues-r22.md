# PiLine 插件 UI 问题总账（第 22 轮走查 + Geeson 补充）

- 日期：2026-12-08
- 取证方式：DSH Web GUI `http://127.0.0.1:54400`，右栏 PiLine 面板**默认停靠 382px**，ego-browser 实测 DOM / 几何读数（截图见 `tmp/ui-v2-verify/r22-01..05.png`）
- 取证样本：任务页、工作流页、Agent 页；任务详情 T006（Terminated，S9）、T004（Terminated，8 节点行）、T001（Done）
- 说明：Lead 无法读图，所有结论均来自 DOM 读数（宽高、坐标、溢出、scrollTop、scrollWidth>clientWidth、computed style），截图仅作人工复核用

## 0. 批次划分

| 批次 | 范围 | 条目 | 状态 |
|---|---|---|---|
| B1 | 任务详情侧边栏（抽屉）全部 | U1–U9 + U10（Geeson 补充）+ D1–D9（走查） | **已完成**（subagent B1 + Lead 复验补丁） |
| B2 | 任务列表页 + 全局壳 | T1–T6、G1–G4 | **已完成**（subagent B2 + Lead 复验） |
| B3 | 工作流页 + Agent 页 | W1–W6、A1–A4 | 待讨论 |

并行约束：B1 与 B2 都改 `src/client/index.ts`，按**代码区域**切分——B1 只动抽屉相关区域（`FitToBox`/`Drawer`/`pl-drawer-*`/`pl-ws-*`/`pl-attrs`/`pl-ext`/`pl-dyn` 及其 CSS），B2 只动任务列表与工具栏区域（`pl-task-*`/`pl-group-head`/`pl-tc-*`/`pl-zen*`/`pl-subrow` 及其 CSS）。禁止跨区改动，冲突由 Lead 合并。

## 1. 批次 1：任务详情侧边栏

### U1 基础属性组宽度过大
- 现象：每个属性单元固定 `min-width:104px`，382px 宽下两列占 208+20=228，右侧空 92px，既不满铺也不居中。
- 定位：`src/client/index.ts` `.pl-attr{min-width:104px}`（约 L341），`attr(k,v)` 生成单元（约 L4573）。
- 要求：最小宽度调到能容纳「Created / Updated / Progress」等最长 label 的紧凑值（建议 76–84px），列数随宽度自适应，右边缘对齐容器。

### U2 用 Task Note 取代「扩展字段」（结构性改动）
- 现象：现在「Extended fields」直接把 10 个库字段摊在正文（`id` UUID、`graphId`、`graphVersionId`、`l1AgentId=auditor`、`outcome=cancel`、`revision=12`、`tempDir` 绝对路径），437px 高，把「动态」推到首屏外。
- Geeson 定义：任务笔记 = 单层 KV Map，存在数据库的 JSON 扩展字段里，供任务关联的 Agent 之间传递/共同维护记录（量化目标、验收条件、Spec、环节产出……）。工作流自行约定写哪些 key、读哪些 key；节点产出目标可以是「填某个字段」或「交付某个文件」。
- 数据层：`tasks` 表新增 `note TEXT NOT NULL DEFAULT '{}'`（JSON object，单层，值一律字符串）；`SCHEMA_VERSION` 11 → 12；`db/migrations/012_task_note.sql`（`ALTER TABLE tasks ADD COLUMN note ...`）；`db/schema.sql` 同步；新建库与升级库两条路都要过。
- 服务层：`tasks` 读写带上 `note`；新增 action `task.note.get` / `task.note.set`（合并写入，`null` 删除该 key）；`task.list`/`task.get` 返回 note。
- 界面：标签页内第四段「任务笔记 / Task Note」替换原「Extended fields」；KV 列表 + 「新增字段 / 编辑 / 删除」；值支持多行；空态引导一句（例：还没有笔记，可记录目标、验收条件或 Spec）。
- 约束：key ≤ 64 字符、只允许 `[A-Za-z0-9_.-]`；单值 ≤ 4KB；整体 ≤ 32KB；写入非法即拒绝并回显原因。
- 不做（留待后续 RP 迭代）：工作流声明 key 的 schema、「节点产出目标 = 字段」的运行时语义、Note 变更写进 Dynamics 之外的审计流。

### U3 抽屉头部过挤
- 现状：页头高 93px（T001）/129px（T006）不一致；第一行塞 ID + `· 工作流 v4` + 状态胶囊 + `Edit` + `Open session` + `⋯`；第二行 `auditor` + `Current node：6 S9 人验`（中英混排、全角冒号、`6` 为内部序号）。
- 要求：加间距、分三行（标识行 / 标题行 / 元信息行），`Current node` 文案本地化并去掉内部序号，状态胶囊与按钮分组留白，两个任务高度一致。

### U4 工作空间：大小与时间粘连
- 现象：`.pl-ws-row` 内「大小」与「时间」两列只有 3–4px 间隙，视觉粘连（实测 size 右边缘与 time 左边缘紧贴）。
- 要求：两列固定宽度 + 右对齐 + ≥10px 间距；时间列右边缘严格对齐（当前稳定在 1301，需保持）。

### U5 动态：末尾时间无最小宽度被挤压
- 现象：`.pl-dyn-row` 中 `.pl-dyn-ev` 用 `flex:1 1 auto` 省略号截断，右侧时间无 `min-width`，长事件文本把时间挤变形。
- 要求：时间元素 `flex:0 0 auto; min-width:56px; text-align:right; white-space:nowrap`；事件文本保留省略号。

### U6 工作空间文件夹展开图标奇怪
- 现象：目录行用的是自绘 `FolderGlyph`，展开/收起两态差异不明显、形状被质疑。
- 要求：换成明确的折叠箭头（chevron，旋转 90° 表示展开）+ 单色文件夹图标；展开状态与列表页 `pl-chev-btn` 保持一致的交互热区（≥24×24）。

### U7 节点流程画布不居中、无自动布局
- 现象（硬故障）：`.pl-fit-inner{left:50%;transform-origin:top center}` + `scale` → 内容整体右移。实测容器 962–1290，内容 1202–1371（右溢 81px），节点 1234–1308 全挤在右边缘，左侧空 ≈272px。
- 要求：内容在容器内水平+垂直居中（`left:50%` 必须配 `translateX(-50%) scale(s)`，或改 `inset:0;margin:auto` + `transform-origin:center`）；缩放下限/上限（建议 min 0.35）；画布内容自动布局——同一列纵向排列、列间水平分层，节点间距统一，避免所有节点挤在一条竖线；图例文字不得截断。

### U8 基本信息标签页的信息层级
- 要求（Geeson 逐条）：① 描述段无标题、正文常规字号；② 第二段标题「基础属性」；③ 第三段「任务笔记 / Task Note」；④ 第四段「动态」。四个段标题统一字体、字号加大、更显眼；标题与正文之间加一条浅分割线；「动态」段与上方「任务笔记」之间增加间距。

### U9 工作空间文件打开方式（需调研 → 已在附录 B 完成）
- 要求：右键菜单与双击都支持「在 DSH 里打开」；装了 DSH 文件编辑插件时用它打开；未装时回退到系统默认程序 / VS Code（若本机存在）。
- 实现口径见附录 B。

### U10 「复制相对路径」基准错误（Geeson 2026-12-08 补充）
- 现状：右键复制出来是相对任务目录的 `_ego-skill.md`。
- 正确：相对整个工作区根目录，例如 `dsh-piline/iTYUedwS/_ego-skill.md`；路径条「复制路径」与右键「复制相对路径」同一基准；「复制绝对路径」不变；「加入输入框」的 chip 仍显示文件名，但引用文本用工作区相对路径。

### D 系列（走查补充，与 U 重复的合并）
| 编号 | 问题 | 处置 |
|---|---|---|
| D1 | 画布右移裁切（硬故障） | 并入 U7 |
| D2 | 图例 102px 挤底、提示文字截断 | 并入 U7 |
| D3 | 扩展字段暴露库字段 | 由 U2 取代 |
| D4 | 属性单元宽 104 右侧空 92 | 并入 U1 |
| D5 | `None` 英文占位词上界面 | B1 一并改为 `—`（空值统一 `—`） |
| D6 | 动态混内部事件码 `node.complete` | B1：事件码给本地化文案（未知码保留原文但降级为等宽小字） |
| D7 | 页头拥挤/高度不一致 | 并入 U3 |
| D8 | 工作空间路径行塞排序+复制+刷新、无列头 | 并入 U4：路径行只留路径与刷新；排序移到列表上方独立一行并带列头 `名称 / 大小 / 修改时间` |
| D9 | 目录显示 `0 items`、名称列宽跳动 | U4 一并：目录行不显示 `0 items`（>0 才显示数量），名称列固定宽度、超长省略 |

> 编号说明：下文表格里的 `D1–D9`（走查条目）与「决策 D1–D6」（2026-12-08 拍板）是两套独立编号，引用时请带「决策」二字。

## 1.1 决策记录（2026-12-08 Geeson 拍板）

| 编号 | 决策 | 结论 |
|---|---|---|
| D1 | Task Note 值形态 | **A：纯字符串**，不加 `{text,updatedAt,updatedBy}` 元数据 |
| D2 | B2 范围 | **C：T1–T6 + G1 窄宽专属布局全做**（发布前尽量提高完成度，宁可改动大也不留半成品） |
| D3 | 双击默认通道 | **B：VS Code → DSH 文件编辑 → 系统默认程序** |
| Q1 | 列表卡片密度 | **两行化**：行 1 标题 + 状态 + 时间；行 2 工作流 · 当前节点 · 负责人 + 进度；其余信息进详情 |
| D4 | `Zen` 的中文名 | **C：保持英文 `Zen`**（产品术语，不翻译；G2 中「Zen 未翻译」一条作废） |
| D5 | 时间格式 | **更正（2026-12-08）：显示用友好相对时间**（刚刚 / N 分钟前 / N 小时前 / 昨天 HH:mm / N 天前 / 更早回退绝对），**绝对时间只在 hover**；绝对格式同年不带年份（`12-08 11:17`），跨年才带 `YYYY-`。共享实现：`src/shared/time-format.ts`（Lead 已交 + 6 条测试，两端禁止另写） |
| D6 | 展开/折叠按钮 | **A：改纯图标**，`title` 说明，工具栏压一行 |


## 1.2 Lead 复验结果（2026-12-08）

门禁（Lead 亲自复跑）：`tsc` 0 错 / `build` OK（client 481.5kb）/ `node --test tests/` **230/230 pass** / `db verify` ALL PASS / i18n 字典 601 与内嵌副本 deepEqual。

| 项 | 结果 | 读数 |
|---|---|---|
| note 迁移（真库副本） | ✅ | v11→v12，`note TEXT NOT NULL DEFAULT '{}'`，6 条任务全部回填 `{}` |
| `file.open` 越权校验 | ✅ | realpath 前缀 + 符号链接逃逸拒绝 + 非 darwin 明确拒绝 |
| T1 列表可滚 | ✅ | 展开全部后 `sh=2749 / ch=798`，`scrollTop=600` 回读 600，滚到底末卡 `bottom−容器底=−6` |
| Q1 两行卡 | ✅ | 卡高 60px（目标 56–62），一屏 13 张 |
| 时间（更正口径） | ✅ | 中文 `8 小时前` / 英文 `8 hours ago`，`title=12-08 11:19`；顶部同步时间 `刚刚` |
| Zen 空态 | ✅ | 「No blocked or running nodes」+ `Show all tasks` / `Exit Zen`；`Zen` 中英皆英文 |
| U1 属性宽 | ✅ | `min-width:80px`，3 列铺满，右缘贴容器 |
| U3 页头 | ✅ | T001/T006 高度均 158px；`Current node · S9 人验` 无内部序号 |
| U4 工作空间 | ✅ | 列头 `Name/Size/Modified`；名称 1019–1137、大小右缘 1215、时间右缘 1301（间隙 20px） |
| U5 动态时间 | ✅ | 时间列 `min-width:56px` 右对齐，事件文本省略号 |
| U9 打开文件 | ✅（部分） | 右键 6 项：`Open in DSH / Open in VS Code(disabled) / Reveal in Finder / Copy relative path / Copy absolute path / Add to input`；本机无 VS Code → 置灰，回退链符合 D3=B |
| U10 复制相对路径 | ✅ | 代码基准 = `state.workspace.path`（`dsh-piline/<任务目录>/...`） |
| G3 品牌图标 | ✅ | 页头 16px SVG，compact 只图标 |

**Lead 发现并现场修正的两条偏差**（施工方自报达标、实测未达标）：

1. **段标题字号没变大**：`.pl-gsec` 原为 `--pl-font-sm`(11.5px) 与正文同号，只有字重与分割线。改为 token `--pl-font-sec:13px`（避免 typography 守卫红），实测 13px/700/1px 分割线，正文 11.5px，层级成立。
2. **画布「居中」但内容被裁 41%**：8 节点线性流水线被排成一条横线（内容约 2071px 宽），`contain` 到 0.35 下限后左右各裁 235px，节点仅剩 20px。改为**按容器形态选方向**（窄高→竖排）+ **竖排按宽度收敛并纵向滚动**（`FitToBox mode='width'`）+ **行高按层自适应**。实测：8 行 1 列、`scale=1`、节点宽 120px、`sh=1074/ch=568` 可滚、图例常显。

**仍需 Geeson 重启后才能真验**（host 侧改动）：`task.note.get/set` 写入链路、`file.open` 三通道真实打开、真实库 v11→v12 升级链（迁移 SQL 已在副本上验过）。


## 1.3 第 22 轮追加（2026-12-08 Geeson 现场 5 条，Lead 已改并复验）

| 编号 | 要求 | 结果（实测） |
|---|---|---|
| U11 | 打开文件不再考虑 VS Code，右键只要有「在 DSH 打开」 | 菜单 5 项（无 VS Code）；probe `{dsh,system}`；双击 DSH→系统 |
| U12 | 节点流程画布必须一律竖向（此前改错了） | 8 节点实测 **8 行 1 列**，`FitToBox mode='width'`，可纵向滚动 |
| U13 | 工作空间文件夹展开态图标不完整 | 换 folder-open 完整轮廓（24 格缩放），两态渲染框均 16×16 |
| U14 | 任务表编号列太宽，缩到 3/5 | `col.pl-ttc-id` 78px → **47px**，宽屏实测 47px |
| U15 | 展开/折叠按钮换样式；「列」改名「显示」 | 双箭头图标（下＝展开/上＝折叠）；按钮文案 **显示 / Display** |

## 1.4 第 22 轮收尾（2026-12-08 夜间，重启后真机验证）

| 项 | 结果 | 证据 |
|---|---|---|
| 真库升级链 | ✅ | `.dsh/dsh-piline/piline.db` schema_version **12**、`note TEXT NOT NULL DEFAULT '{}'`、重启自动备份 `piline-2026-12-08T11-56-13-126Z.db` |
| `task.note.set/get` | ✅ | T06 写入 6 个键（goal/spec/ac/ac2/ac3/ac4），DB 内容 `{"goal":"登录成功率 ≥ 99.5%…","spec":"work/s5-spec.md",…}`，抽屉内渲染为 KV 行 |
| `file.open` | ✅（菜单/校验） | 右键 5 项；本机未装 VS Code 已被移除，不再置灰项 |
| ZEN 按钮 | ✅ | 文字 `ZEN`、无前置圆点、`letter-spacing 1.38px`、选中靠高亮 |
| 展开/折叠图标 | ✅ | 方向语义（外扩/收拢）双箭头，已替换两轮旧图标 |

**本次复验抓到的真故障（已修）**：保存任务笔记后整个面板被打进崩溃边界，报
`Cannot read properties of undefined (reading 'find')`。根因＝`postAction` 无条件
`c.state = res.data`，而 `task.note.set` 只返回 `{taskId, note}`，state 由此丢掉
`tasks/graphs/...`。修法＝所有 state 写入统一走 `normalizeState`（缺数组字段沿用旧值 +
warn），并加固 `agentById` 对非数组入参的兜底。回归测试：`no raw state assignment may remain`。

## 1.5 第 23 轮（2026-12-08 夜间）

| 项 | 决定/结果 |
|---|---|
| 任务目录命名 | **已是新规则**：`ensureTaskDir` 生成 `dsh-piline/<YYMMDD>-T<三位>`（如 `261208-T006`），日期取任务创建日（北京时间），编号取 displayId 数字位；旧任务沿用原 `temp_dir` 不回迁（Geeson 认可）。测试：`automation.test.mjs` 断言 `\d{6}-T\d{3,}`，`e2e-flow` 的 l2Prompt 同式。 |
| Task Note 变 Tool | 新增 `piline_note`（L1/L2）：`get` / `set`（null 删键）/ `delete`；复用 Host `taskNoteSet` 校验；无作者时间（D1=A）。文件：`src/host/tools.ts`、`src/host/service.ts`（`agentNote`）、`tests/note-tool.test.mjs`。**需重启 DSH 才出现在工具列表**。 |
| B3 范围 | D10=A 全做；D11=A（Agent 卡压缩到 ≤56px + 短 id 区分同名）；工作流卡只留 名字/描述/任务数/更新时间；脏数据不清洗。已派 subagent `pages-b3`。 |

## 1.6 B3 复验（2026-12-08 夜间，Lead）

门禁复跑：`tsc` 0 / `build` OK（482.3kb）/ **240/240 pass** / `db verify` ALL PASS / i18n 606 键 deepEqual。

| 项 | 读数 |
|---|---|
| W1 工作流页可滚 | `.pl-page-workflows` `overflow-y:auto`，382px 下 `sh=917 / ch=834`，滚到底预览底边贴容器底；1300px 宽屏 body 栅格 `943.5px + 320px`，无需滚动 |
| S1 卡面四要素 | 实测卡内文本 = `名称 | 描述 | 5 个任务 · 更新 N 小时前`，badges=0 |
| W2/W3 预览去重 | 预览只剩 `编辑/导出/归档` + `默认 L1` + 节点单行摘要（开始/筛选与澄清/人工评审/完成 + 机器/人类），无 prompt 正文 |
| A1/D11A 密度 | 18 卡全部 **36px**，一屏 23 张，页面总高 sh=1010 |
| A2 短 id | 实测 `1f0035 / 1ce383 / 311765 / 2d848b / 056367 / 418af1`，`title` 为完整 UUID |
| 复数 | `1 个任务 / 5 个任务`、`1 个 Skill / 0 个 Skill`、`被 0 个节点使用` |

**Lead 抓到的两处残余缺陷（已修）**：

1. **Agent 卡横向溢出**：382px 下 4 张卡 `scrollWidth 356/384 > clientWidth 347`，右侧内容被裁。修法：`.facts` 允许收缩（`flex:0 1 auto; overflow:hidden`）、`.pill` 收到 `max-width:120px`、窄档隐藏复制按钮与来源微标签（`title` 仍可看）。复验：18 卡 `overflow=0`。
2. **短 id 取到名字碎片**：种子 Agent 的 `id` 就是名字（`architect`），原实现取后 6 位得到 `hitect`，看起来像名字被抄重复。修法：只有 UUID/长 id 才取后 6 位，否则不渲染短 id。测试同步改为断言 `uuidish` 分支。

**留待后续（不阻塞）**：`workflows.nodeCount/reworkCount/taskCount` 仍有编辑器引用、`meta.combos` 注释未更新；`.pl-wf-dot` / `.pl-wf-badges` 已成死 CSS；共享 Agent 卡「复制到工作区」在极长模型名下仍需观察。

## 1.7 第 24 轮（2026-12-08 深夜，Agent 卡回退 + 重启复验）

| 项 | 结论 |
|---|---|
| **Agent 卡单行化被否** | Geeson：「改成一行还叫卡片吗」，要求恢复原样。Lead 判定：为追密度牺牲卡片语义是过度压缩。**已恢复两段式**：头 40px 头像 + 名称/角色，第二行事实胶囊；实测卡高 **85px**、18 卡、`overflow=0`、页面 1892px。**保留**本轮真实改进：短 id（仅 UUID）、未配置模型弱化、单复数复用、窄档不溢出。 |
| 守卫测试 | `wt-round23` 的 A1 断言从「高度 ≤56」改为「结构＝两段式且不得再设高度上限」，并把误删的 A3（no-model 弱标签）用例补回。 |
| `piline_note` | 重启后 `piline.diagnostics` 实测 `tools` 列表含 **piline_note**（与 piline_task_get 等同列）。 |
| `/piline-*` 斜杠命令 | 诊断 `commands: []` —— **重启后仍未注册**，与 `wt-cmd` 遗留一致，需另轮修复。 |

## 1.8 第 25 轮（2026-12-08 晚，Geeson 现场 4 条）

| 项 | 处置 | 实测 |
|---|---|---|
| Agent 卡再改 | 头像改 grid 固定左上角（不再随内容浮动）、名称放大到 14px/700、角色独立一行；**删掉 6 位随机码与「独有/全局」字眼**（退到 `title`） | 卡高 88px；头像 `top` == 身份列 `top`；`hasSid=false`、`hasSrc=false`、`overflow=0` |
| 笔记操作按钮 | 默认 `opacity:0`，`:hover`/`:focus-within` 淡入，按钮组贴该行最右 | 未悬停 6 行全 `opacity 0`；悬停后 `opacity 1`，`actsRight=1302 == rowRight=1302` |
| 属性文案 | `创建时间→创建`、`Cycle→版本`、空值 `不设置→-` | label 实测 `模块/优先级/版本/创建/更新/进度`，空值 `-` |
| `/piline-*` 命令 | Geeson 实测 `/` 菜单可见 `piline`/`piline-l1`/`piline-node` —— 那是 **Skill**，不是斜杠命令（诊断 `commands` 仍为空、`skills` 3 条）。结论：功能可用，命令注册不再作为缺陷跟进。 | — |

## 1.9 第 26 轮：自查（2026-12-08 晚，Geeson 要求「检查遗漏与改错的地方」）

**发现并修正的三处**

| # | 类型 | 内容 |
|---|---|---|
| 1 | 改错（我自己引入） | 上一轮为修 L1 派生直接读 `ctx.subagents`，但宿主插件 ctx 是**严格代理**：未在 `inject` 声明的属性读取即抛，异常发生在 activation 的 automation 步 → 整个插件卸载、所有 `/api/piline/*` 变 404。已修：`inject` 补 `subagents/agents/userQuestions`，`tools.ts` 全走 `safeGet`（try/catch），并加「严格代理不得炸激活」回归测试。 |
| 2 | 遗漏（死代码） | 短码与「独有/全局」从卡片移除后，`agentShortId()`、`AGENT_CARD_HEIGHT`、`.pl-agent-card .sid`、`.src-tag` 及其窄档规则成为死代码，已全部删除。 |
| 3 | 改错（影响面） | 把 `tasks.notSet` 直接改成 `-`，连带把**优先级下拉的空选项**也改成了破折号。已拆分为 `tasks.emptyValue`（`-`，仅属性/当前节点/路径回退）与 `tasks.notSet`（`不设置`/`Not set`，下拉用）。 |

**更正上一轮的错误结论**

- 我曾断言「L1 不派生的根因是 `ctx.get('subagents')` 拿不到」——**不成立**。真实原因：HTTP `task.run` 没有 live caller agent（`runtime.agents.get(sessionId)` 取不到），代码因此走 `l1Pending` 分支。`ctx.subagents` 直读确实是 bug，但那是我上一轮引入的激活崩溃，不是 L1 不派生的原因。
- 工具路径实测通过：`piline_run` → `l1SessionId=f79a37b6…`、`provider=spawn`、`l1Pending=false`。

**冒烟结果（T007）**

| 检查点 | 预期 | 实测 |
|---|---|---|
| 任务目录 | `dsh-piline/261208-T007` + marker | ✅ 目录与 `.piline-task.json` 均生成 |
| L1 派生 | 出现 `aud-t007` 实例 + session | ✅ instance active、session `f79a37b6…` |
| 节点领取 | `定目标` running + 租约 | ✅ claim 返回 lease，未被拒 `node/for-l2` |
| Note 写入 | goal/ac 两键落库 | ✅ `note={"goal":…,"ac":…}`，Note→UI→DB 一致 |
| 文件落盘 | 任务目录内 `note-check.txt` | ✅ 280B，内容与 Note 两键逐字一致 |
| 收尾 | 三节点 done、task completed | ✅ `status=completed`、`revision=5`、`outcome=success`；事件链 5 条完整 |


## 1.10 面板启动口径：对照实验结论（2026-12-08 深夜）

**一句话**：不是「面板不能派生 L1」，而是「**派生必须挂在一个正在运行的会话下**」。

| 变量 | 会话状态 | `agents.get(sessionId)` | HTTP `task.run` 结果 |
|---|---|---|---|
| A（早期实验） | 面板所在会话空闲 | 取不到 | `l1Pending=true`，reason「没有可用的 live 调用者或 subagent 服务」 |
| B（T008 探针） | 会话正在跑一轮对话（live） | 取得到 | `l1Pending=false`、`l1SessionId=3472fb28…`、`provider=spawn`；L1 `aud-t008` 起并跑完 → `status=completed`、revision 5 |
| C（工具路径 T007） | 会话内 `piline_run`（天然有 `exec.agent`） | — | `l1Pending=false`、`l1SessionId=f79a37b6…`、全链路完成 |

**因此三条路都可行**，差别只在「谁当父 Agent」：
1. 会话里说一句 → 模型调 `piline_run`（现在就能用）；
2. 点面板「开始」→ **只有当那个会话此刻在跑** 才成；
3. 想让「空闲时点按钮」也成，就得让面板先把会话唤醒（往输入框预填一条启动指令是最低成本的做法），或等 DSH 上游支持无父派生。

## 2. 批次 2：任务列表页 + 全局（范围已确认 C）

现状读数（修复前基准，修完必须给出对照）：

| 编号 | 严重度 | 问题 | 读数/证据 |
|---|---|---|---|
| T1 | 硬故障 | 任务组被 flex 压扁，卡片溢出裁切，`scrollTop` 恒为 0 → T005/T003/T002 与 T001 大部分永久不可见 | 内容需 ≈1290px；`.pl-task-main` `scrollHeight = clientHeight = 803`；组框 485.5/174.25 对卡片 502+102×4 / 298；末卡底边 1084 > 面板底 956 |
| T2 | 中 | 卡片 meta 与组头重复（`迭代流水线 · — · auditor`） | `—` 为无当前节点占位 |
| T3 | 中 | Zen 过滤为空时只有一行开发者口吻说明，无引导/退出 | `Zen: only blocked and running nodes`（`Zen` 一词保留英文） |
| T4 | 中 | 搜索框 150px，右侧空 160px | 行宽 310 |
| T5 | 轻 | `⋯` 菜单只有 `Search` 一项，与可见搜索框重复 | 菜单 170×41 |
| T6 | 轻 | 相对时间只有「7h ago」，无绝对时间 | 列表与抽屉 |
| G1 | 中 | 窄宽度无专属布局，5 段元信息横排挤在 353px | Agents / Workflows 尤甚 |
| G2 | 中 | 中英混排；`Zen` 未翻译；单复数未处理（`1 tasks`、`1 rework edges`、`used by 1 nodes`） | i18n 字典 543 条 |
| G3 | 轻 | 面板内部无品牌标识（`.pl-brand` display:none），图标只在页签与插件卡 | 页签 `PiLine` 带 svg ✅ |
| G4 | 轻 | 相对时间与绝对时间偏好不符（抽屉 Created/Updated 同） | 建议悬停显示绝对、正文用绝对日期 |

### B2 施工口径（逐条）

**T1 列表可滚（硬故障）**
- 根因：`.pl-tv` 是列向 flex 容器且 `flex:1 1 0%`，组是 flex item 默认 `flex-shrink:1`，内容超 803 时整组被压缩（`overflow:hidden` 裁掉卡片），溢出又没有进入 `.pl-task-main` 的 `scrollHeight`。
- 修法：滚动容器与 flex 收缩分离——`.pl-tv` 或每个 `.pl-task-group` 显式 `flex:0 0 auto`，`.pl-task-main` 保持 `overflow:auto`，`scrollHeight` 必须真实大于 `clientHeight`。
- 验收读数：382px 下 `scrollHeight ≈ 内容总高（≥1200）`、`clientHeight = 803`、`scrollTop=600` 后回读 ≥600、滚到底时最后一张卡完整可见（`bottom ≤ 容器底`）。
- 保留 Expand / Collapse all 功能，展开 T004（8 子行）后不得再撑坏布局。

**Q1 卡片两行化（密度）**
- 行 1：标题（超长省略）+ 状态胶囊 + 时间（右对齐）；行 2：`工作流 · 当前节点 · 负责人` + 进度 `n/m`（右对齐）。
- 目标高度：常态 56–62px（原 102px），382px 一屏可见 ≥11 张。
- 展开态追加节点子行（保持现有 `pl-subrow` 但同步两行化的间距）。

**T2 meta 去重**
- 卡片已按工作流分组时，行 2 不再重复工作流名；无当前节点时**整项省略**（不再出现 `—` 与多余 `·`）。

**T3 Zen 空态**
- 空态给：一句说明 + 「显示全部任务」按钮（退出过滤）+ 「退出 Zen」按钮；文案去掉开发者口吻（`Zen: only blocked and running nodes` 删除或改为面向用户的一句话）。
- `Zen` 本身也要给中文名（见 G2）。

**T4 搜索框满宽**：输入框 `flex:1 1 auto` 占满行宽，右侧不留空。

**T5 `⋯` 菜单**：要么补齐真实入口（建议只保留确有功能的项），要么整块删除——**只有一项且与可见搜索框重复就删**。

**T6 + G4 时间格式（统一）**
- 全插件（列表、抽屉 Created/Updated、动态、工作空间文件时间）统一走 `src/shared/time-format.ts`：**显示友好相对时间**（刚刚 / N 分钟前 / N 小时前 / 昨天 HH:mm / N 天前 / 更早回退绝对），**`title` 显示绝对时间**（同年 `12-08 11:17`，跨年带年份）。
- 该模块由 Lead 提供（含 6 条测试），B1/B2 都只调用不重写；i18n key `time.*` 由 B2 统一新增。

**G1 窄宽专属布局（382px 档）**
- 窄档重排：列表区左右 padding 从 12px 收到 8px；工具栏两行压缩为一行（Expand/Collapse 改图标按钮 + `⋯`/新建）；组头与卡片左边缘严格对齐（差值 0）；元信息在窄档按优先级截断（负责人 → 工作流，先省略低优先项）。
- 断点定义写进规格：`narrow`（<520px）/ `medium`（520–760）/ `wide`（>760），不再只靠字号缩放。

**G2 中英混排与单复数**
- 补齐 i18n：`Zen`、`Own/Draft/Published/Global`、`nodes/rework edges/Ready to publish/used by`、`None`、`Current node`、`Terminated/Done` 等；
- 复数规则函数化（`1 task / 5 tasks`、`1 rework edge / 2 rework edges`、`used by 1 node / used by 3 nodes`），中英各一套；
- 字典与内嵌副本同步，`meta.totals` 随之更新。

**G3 面板内品牌标识**
- 窄档在页头最左显示 16px PiLine 图标（点击无操作或有提示），`wide` 档显示「图标 + PiLine」；不占用任务页可用高度。

## 3. 批次 3：工作流页 + Agent 页（待讨论后开工）

| 编号 | 严重度 | 问题 | 读数/证据 |
|---|---|---|---|
| W1 | 严重 | 迁移页 1089px 高塞 918px 面板，页面自身不滚动，预览卡默认在视口外 | 预览卡 y 778–1214 |
| W2 | 中 | 预览卡重复列表卡信息，且 `Edit/Export/Archive` 只在预览里有 | 预览头 323×57 |
| W3 | 中 | 预览把 4 个节点完整描述铺开 212px，像说明文档 | `.pl-wf-nodes` 323×212 |
| W4 | 中 | 单复数问题 | `1 tasks` |
| W5 | 轻 | Draft 卡同时显示「✓ Ready to publish」，语义冲突 | — |
| W6 | 轻 | 测试脏数据（`s` / `tasr`） | 第 3 张卡 |
| A1 | 严重 | 18 卡 ×97px = 2316px，一屏 7 张，每卡仅 5 个短事实 | page 2316 / 面板 918 |
| A2 | 中 | 同名 Agent 无法区分（auditor×2、researcher×3、architect×2），无 id/工作区标识 | — |
| A3 | 中 | 4 张卡默认挂 `No model configured` 胶囊，像告警无指引 | — |
| A4 | 轻 | `used by 1 nodes` 单复数 | — |

## 附录 A：Task Note 设计（本批实现口径）

```jsonc
// tasks.note 存储形态（单层 KV，值一律字符串）
{
  "goal.quantitative": "登录成功率 ≥ 99.5%，P95 ≤ 300ms",
  "acceptance": "见 AC-01..AC-05",
  "spec": "work/s5-spec.md",
  "node.s6.output": "work/s6-impl.md"
}
```

- 单层，禁止嵌套对象/数组；值为字符串（需要结构化内容时写文件，Note 只放指针）。
- 键命名建议（不强制，供工作流约定）：`goal.*` / `ac.*` / `spec` / `node.<nodeKey>.*` / `decision.*`。
- 写入语义：`task.note.set {sessionId, taskId, patch: {k: v|null}}`，`null` 删除键；返回写入后的完整 note。
- 越界保护：key 长度/字符集、单值 4KB、总量 32KB、键数 ≤ 200。
- 显示：`任务笔记 / Task Note` 段，KV 行内可看键与值，长值折行；提供编辑入口（对话框或行内编辑），保存走同一 action。
- 与 Dynamics 的关系：本批不写审计事件；后续 RP 迭代再决定是否记录 `note.set` 事件。

## 附录 B：打开文件的调研结论（U9）

**三条通道**

1. **在 DSH 文件编辑器中打开（首选）**
   - DSH 核心 client 提供了侧栏导航：`ctx.get('sidebarRight').openResource(address, options?)`（`@deepseek-ai/dsh-client-ui-sidebar-right` `src/client/service.ts:251`）。
   - 地址形如 `dsh-resource://file/absolute/<路径各段 percent-encode>`；相对路径需会话 id，走 `dsh-resource://file/session/...`。该类型由已安装的 `dsh-vscode-mode`（面板名「文件编辑」）认领（`lib/client.js` 的 `buildFileAddress`）。
   - **若没有插件认领该地址，`openResource` 会抛异常**，必须 try/catch 后回退。
2. **VS Code（本机装了才可用）**
   - URL scheme：`vscode://file/<绝对路径>`（macOS/Windows/Linux 通用）；Cursor 为 `cursor://file/...`，VSCodium 为 `vscodium://file/...`。
   - host 侧可探测：`/Applications/Visual Studio Code.app` 是否存在、`which code`、`/Applications/Cursor.app`。
3. **系统默认程序**
   - host 侧 `child_process.spawn('open', [abs])`（macOS）/ `start`（Windows）/ `xdg-open`（Linux）。任何机器都能用，零依赖。

**建议实现（本批采用）**
- host action `file.open {sessionId, path, mode}`：
  - `mode='auto'` → 返回 `{channels:[{id:'dsh',address}, {id:'vscode',available}, {id:'system'}]}`，由 client 依次尝试；
  - `mode='system'` → host 直接 spawn（Finder/默认应用）。
- client 侧顺序：`dsh` → try `openResource`；抛错 → `vscode:`（若 available）→ `system`。
- 右键菜单项文案：`在 DSH 中打开`、`在 VS Code 中打开`（不可用时置灰并 title 说明原因）、`在访达中显示`；双击默认走 `auto`。
- 安全：只允许任务工作区内的路径（realpath 前缀校验，沿用 `task.dir` 的越权拒绝逻辑）。

## 附录 C：验收口径（Lead 复核）

- 门禁：`npx tsc --noEmit` 0；`node scripts/build.mjs` OK；`node --test tests/` 全绿；`node db/verify.mjs` ALL PASS；i18n 字典与内嵌副本一致（`meta.totals` 同步）。
- 必含新测试：note 迁移幂等 + 长度/越界拒绝 + 删除键；`file.open` 的路径越权拒绝；画布居中（纯函数：给定容器/内容尺寸算出 scale 与偏移，断言左右留白差 ≤1px）。
- 真机取证（Lead 复验）：382px 与放大后各一次，含抽屉三个页签、Note 增删改、文件打开三条通道（dsh / vscode 可用性 / system）、动态时间不被挤压、画布左右留白差、段标题与分割线几何。
- 文档：`docs/interaction-spec-v1.md` 追加 §6.18（本轮 12 条 R 规则）；`docs/data-model-v0.6.md` 补 `tasks.note`。
