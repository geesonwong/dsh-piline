# 技术债台账（dsh-piline）

> **用途**：本仓库所有迭代任务发现、但不在当前任务范围内处理的技术债，统一追加到这里。
> **性质**：跨任务共享、长期保留的台账，**不是** Task Note，也**不是**任务临时目录的 `findings.md`。
> **写入方式**：在工作树里直接改本文件（仓库路径 `docs/engineering/tech-debt.md`，不要另建台账），随本任务分支做**仅文档提交**（不改业务代码）；收口环节（迭代 S5／重构 R5／发布 R5）合入集成分支时一并带入。台账不删除、不清空。

## 一、什么时候记

- **记这里**：真实存在、但不在当前任务范围（或写域）内，当前不修也不影响本任务验收的技术债。
- **不记这里**：
  - 当前任务内必须修的技术问题 / bug → 照常修复或返工，并记 `<TaskDir>/findings.md`；不能拿「记技术债」逃避。
  - 纯新需求（新功能、新行为、新体验）→ 产品待办，不混入技术债。
  - 与契约不一致的偏离 → 记 `<TaskDir>/findings.md` 的偏离节。
- 发现环节：S1 需求共创、S3 里程碑施工、S4 全面验收都会追加；S1 接题 / 摸底时先读本文件，本轮若从台账选题，必须在需求中引用原 TD 编号及完成后的状态去向。

## 二、怎么写

### 编号

- 标题格式：`## TD-<任务号>-<两位序号> · <一句话标题>`，例如 `## TD-T015-01 · 整表扫描在数据量大时变慢`。
- **取下一个序号**：在仓库根目录执行 `grep -n '^## TD-<任务号>-' docs/engineering/tech-debt.md`（把 `<任务号>` 换成自己的任务号，如 `T016`），取已有最大序号 +1，两位补零；查不到就从 `01` 开始。
- 任务号唯一，不同任务各用各的号段，互不冲突；不要写到别人的任务号段里。代码块里的「示例」不计入序号。

### 条目字段

每条在标题下写这些行（**建议**可省略，其余必填）：

```markdown
## TD-Txxx-01 · 示例：整表扫描在数据量大时变慢

- **发现于**：Txxx · S3 里程碑施工 · 2026-12-16
- **位置**：`src/.../xxx.ts` · `functionName`（尽量精确到路径 / 符号）
- **现象**：这个位置有什么问题（一句话说清）
- **影响**：会在什么场景下造成什么问题（性能 / 可维护性 / 正确性）
- **证据**：可复跑的命令、读数、日志或文档路径
- **建议**：可选；怎么修或立什么项
- **状态**：待评估
```

- 状态四选一：`待评估`、`已立项 Txxx`、`已修复 Txxx@commit`、`不处理 + 原因`。
- **长分析不写进条目**：写到独立文档（如 `docs/engineering/design/...` 或 `<TaskDir>/...`），条目只留摘要与文档路径。

### 追加与更新

- **只追加，不改他人内容**：新条目追加到文件末尾「当前条目」节下；不改写、不删除别人写的条目。
- **同一位置、同一现象已有条目** → 不另起编号，直接在原条目下追加证据或状态。
- **状态变化**：在原条目下追加一行更新记录，不覆盖原「状态」行。例如：

```markdown
- **更新 2026-12-17**：状态：待评估 → 已立项 T017（T017 需求文档引用 TD-Txxx-01）
```

- 合入时若与他人的追加冲突：两边条目都保留，按仓库冲突规则处理，绝不删除他人条目换合并。

## 三、当前条目

暂无（新条目按上面的格式追加在本节下方）。

## TD-T017-01 · 8 个测试文件以版本号命名，违反 tests/README 约定

- **发现于**：T017 · R1 诊断 · 2026-12-22
- **位置**：`tests/client/`、`tests/integration/` · 文件名
- **现象**：`tests/README.md` 约定测试文件不用任务号、轮次号、版本号命名；实测 8 个文件以 `v20-`…`v25-`、`v030-m10-` 命名。
- **影响**：成文规范被破坏；按版本号命名无法从文件名看出守什么。
- **证据**：`ls tests/*/*.test.mjs | grep -E 'v0|v[0-9]'` → `tests/client/v030-m10-session-model-ui.test.mjs`、`tests/integration/v20-global-cleanup.test.mjs`、`tests/integration/v21-graph-sessions.test.mjs`、`tests/integration/v22-session-names.test.mjs`、`tests/integration/v23-stale-pointer.test.mjs`、`tests/integration/v24-human-clone-save.test.mjs`、`tests/integration/v24-session-model.test.mjs`、`tests/integration/v25-task-session-models.test.mjs`。
- **建议**：另立任务统一改名（改名动测试文件，不在 T017 写域）。
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@a656be3（9 个文件 git mv 改名，旧名引用同步）

## TD-T017-02 · 多条存量守卫的规则没有成文依据，只在测试注释里自述

- **发现于**：T017 · R3 存量守卫盘点 · 2026-12-22
- **位置**：`tests/client/`、`tests/integration/`、`tests/unit/` · 下列测试文件的头注释
- **现象**：盘点 34 个含守卫的文件里，下列文件的**核心规则**在 `AGENTS.md`、`docs/engineering/architecture.md`、`runtime-protocol-v1.md` 中查不到条款：`hooks-order`（React #300）、`autoOpen-bundle`（标签 id/kind 同源）、`decision-markdown`（决策卡必走 renderMarkdown）、`inbox-blocked-card`（界面不绑定工作流数据）、`task-start-bridge`（`runTask` 直达 `task.run`）、`output-layout`（提示词与工具自述必带排版要求）、`tool-schema-items` 的数组参数必带 `items`、`seed-guard`（种子清理口径）、`tools-scope`（scope 枚举与中文说明）、`failure-visibility` 的 ST-12。
- **影响**：规则只住在测试里；测试被删或改时无人能判断是否违背成文规范，`kit-gate`「先有规则依据再加门禁」无从核对。
- **证据**：`docs/engineering/gates.md` 附录 C 依据列中写「无成文依据（仅注释自述）」的行；逐条复核方法：在 `AGENTS.md` 与 `docs/engineering/` 下检索该规则关键词。
- **建议**：另立任务把这些规则补进 `AGENTS.md` §5 或 `architecture.md` §1.1（文档改动，不动测试）。
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@f522989、e8e53fe（10 条成文进 architecture.md §1.3，附录 C 与测试头注释指回条款）

## TD-T017-03 · architecture.md 的自动守卫清单不全

- **发现于**：T017 · R3 存量守卫盘点 · 2026-12-22
- **位置**：`docs/engineering/architecture.md:22-28` · 「自动守卫」清单
- **现象**：清单只列 6 个测试文件；盘点出含守卫的文件有 34 个（是 17＋部分 17）。不在清单里的有 `architecture-doc`、`agent-role-removal`、`typography`、`status-wordbook`、`runner-clips-assets`、`strict-ctx-sim`、`tool-schema-items`、`attention-flags` 等。
- **影响**：读者按清单找「哪条红线由谁守」会漏；清单与实际不符。
- **证据**：`grep -n '自动守卫' docs/engineering/architecture.md` 后逐行数文件名（6 个）；对照 `docs/engineering/gates.md` 附录 C。
- **建议**：另立文档任务把清单改为指向 `gates.md` 附录 C 的目录级指针，避免两处维护（`architecture.md` §1.1 不在 T017 写域）。
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@f522989（清单改为指向 gates.md 附录 C 的一处指针）

## TD-T017-04 · 测试文件名与头注释自称「守卫」但实为行为测试

- **发现于**：T017 · R3 存量守卫盘点 · 2026-12-22
- **位置**：`tests/integration/template-guard.test.mjs`（文件头自称「源级守卫②」「产物文案⑤」，全文 5 条都是运行时功能行为）；另 28 个文件头注释里的「守卫」只是措辞
- **现象**：按名字或注释找守卫会找到行为测试；真正的守卫反而不在名字里（如 `architecture-doc`、`import-graph`）。
- **影响**：守卫清单无法按命名检索，只能靠盘点。
- **证据**：`docs/engineering/gates.md` 附录 C 结论为「否」的 28 行。
- **建议**：改名动测试文件，不在 T017 写域；可与 TD-T017-01 的改名任务合并处理。
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@a656be3（改名 global-template-start-checks，头注释改为行为测试说明）

## TD-T017-05 · typography 守卫头注释引用的排版规范文档不存在

- **发现于**：T017 · R3 P4 施工 · 2026-12-22
- **位置**：`tests/client/typography.test.mjs:1` · 文件头注释
- **现象**：头注释写「排版守卫（`docs/typography-spec-v1.md` §4.5，2026-12-07）」，但该文档在仓里不存在；守卫依据的实际文档是 `AGENTS.md` §5-R10 与 `docs/specs/DESIGN.md` §2。
- **影响**：按注释去找规范会落空；守卫的规则出处只能靠注释自述（与 TD-T017-02 同类）。
- **证据**：`sed -n 1p tests/client/typography.test.mjs` 含 `docs/typography-spec-v1.md`；`ls docs/typography-spec-v1.md` → `No such file or directory`；`grep -rn 'typography-spec-v1' docs AGENTS.md README.md` → 0 命中。
- **建议**：改测试文件头注释的指针（动测试文件，不在 T017 写域），可与 TD-T017-01、TD-T017-04 合并处理。
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@c46f11c（改指 AGENTS.md §5-R10 与 docs/specs/DESIGN.md §2）

## TD-T020-01 · 链接打开的宿主逻辑落在域层并带系统调用副作用

- **发现于**：T020 · S4 共同验收 · 2026-12-22
- **位置**：`src/host/domain/skills-config.ts` · `openLinkDomain`、`openWithSystemDefault`（`node:child_process` 的 `spawnSync`）
- **现象**：Markdown 链接打开的宿主判定与系统调用写在 Skills 配置的域模块里；域层出现 `child_process` 系统副作用，且与 Skills 配置无关。
- **影响**：与 `docs/engineering/architecture.md`「domain 只调 repo」的分层口径不符；链接逻辑藏在无关模块，后续维护与测试定位成本高。不违 `AGENTS.md` §5 红线（无 `.prepare(`，门禁绿）。
- **证据**：`git show 2040be0 -- src/host/domain/skills-config.ts`；`grep -n 'child_process\|openLinkDomain' src/host/domain/skills-config.ts`。
- **建议**：另立重构卡把链接打开迁到独立模块并下沉系统调用；S3 说明原因是源文件数守卫写死 106（`tests/integration/architecture-doc.test.mjs`），迁移时要同步该计数。
- **状态**：待评估
- **更新**：2026-12-22 由 T023 · R3 P2 处理：系统调用下沉到 `src/host/platform/open-with-system.ts`（`openWithSystemSync` 同步等待、`openWithSystemDetached` 不等待），`openWithSystemDefault` 删除；口径勘误：原条目只点 `spawnSync` 1 处，实测 domain 层共 2 处调用（`fileOpenDomain` 的 `spawn('open')` 一并迁出）。守卫：`import-graph.test.mjs` ST-07（M1）与 ST-02 的 platform 规则（M2）。
- **状态（2026-12-22 更新）**：已处理（T023 P2）

## TD-T020-02 · 字典总数写死在 5 个测试文件，每新增一键要同步十余条断言

- **发现于**：T020 · S3 M1 与 S4 小修 · 2026-12-22
- **位置**：`tests/client/agent-tree-row-ui.test.mjs`、`task-page-card-layout.test.mjs`、`task-page-card-state.test.mjs`、`task-page-list-dock.test.mjs`（`assert.equal(dict.meta.totals.*, 1060)` 共 10 条）；`tests/client/task-list-page.test.mjs`（新增键清单）
- **现象**：同一个事实「字典键总数」被重复写死；T020 两次改字典（1059、1060）都要改这 5 个文件。
- **影响**：加文案必改测试，且容易漏（S2 盘点只列出 2 个文件，S3 实测要改 5 个）。
- **证据**：`git grep -n "1060" -- tests/`；契约 `.piline/tasks/261222-T020/验收/T020.md` 补正记录（2026-12-22 G1 清单由 2 个文件补全到 5 个）。
- **建议**：保留一处定稿值断言，其余改为「与 `meta.totals` 和实测键数一致」的相对断言；改动须单独一笔并做反向探针，不在 T020 范围。
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@491ba2b（定稿值只留 agent-tree-row-ui 一处，其余改相对断言；甲/乙/丙三探针留证）
- **更新 2026-12-23（彻底解决）**：定稿值断言连同变更历史注释一并删除（`2ed47bf`）；全仓唯一权威断言收拢到 `tests/client/i18n.test.mjs`「dictionary: zh and en key sets are identical and totals match meta」（zh/en 键集合一致 ＋ 与 `meta.totals` 相符的相对断言），其余文件 8 处重复的 totals 断言删除；`grep -rn "meta.totals" tests/` 实测只剩 `i18n.test.mjs` 一处。原四个位置文件已按主题拆分改名（agent-tree-row-ui → `session-status-tone`；task-page-card-layout / task-page-card-state → `task-track-*` 五件；task-page-list-dock → `task-inbox-dock` / `task-list-table` / `task-session-open`），新增字典键不再需要改任何测试。

## TD-T020-03 · 两份测试用文件 URL 反推仓根，路径含非 ASCII 字符时直接报文件不存在

- **发现于**：T020 · S4 隔离探针 · 2026-12-22
- **位置**：`tests/client/task-list-page.test.mjs`、`tests/integration/architecture-doc.test.mjs`
- **现象**：在路径含中文的目录（`.piline/tasks/261222-T020/日志/probe-src`）下运行时，两份测试报 `ENOENT … %E6%97%A5%E5%BF%97/probe-src/docs/…`；换到纯 ASCII 路径 `/tmp/t020-probe-src` 后通过。
- **影响**：仓目录路径一旦含中文或空格，这两份守卫失效并误报「文件不存在」，看起来像文档被删。
- **证据**：`.piline/tasks/261222-T020/日志/s4-guards-baseline.log` 首次运行（中文路径，`fail 2`，两处 `ENOENT … %E6%97%A5%E5%BF%97`）；同日志后续 ASCII 路径 `89 pass / 0 fail`。
- **建议**：反推仓根时对路径做 `decodeURIComponent`（或改用 `fileURLToPath` 后再解码），不在 T020 范围。
- **状态**：待评估（原条目漏写状态行，S1 据台账规则补记）
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@3162a82（改用 fileURLToPath；含中文与空格路径探针红绿留证）

## TD-T018-01 · primitives.css 里抽屉「更多」菜单的选择器片段成为死代码

- **发现于**：T018 · S3 M2 施工 · 2026-12-22
- **位置**：`src/client/styles/primitives.css` · 4 条规则里的 `.pl-drawer-menu .pl-mi` 选择器片段（基础样式、`:hover`、`:disabled`、`.danger`）
- **现象**：T018 删除了任务详情抽屉的「更多」菜单（`.pl-drawer-menu`），这 4 处选择器片段不再命中任何元素。
- **影响**：死样式；读样式的人会误以为菜单仍在。
- **证据**：`grep -rn "pl-drawer-menu" src/client --include=*.tsx --include=*.ts` → 0 命中；`grep -rc "pl-drawer-menu" src/client/styles/primitives.css` → 4。
- **建议**：删这 4 处片段（`primitives.css` 不在 T018 写域，未动）。
- **状态**：待评估
- **更新**：2026-12-22 由 T023 · R3 P3 处理：删除 `primitives.css` 里 4 处 `.pl-drawer-menu .pl-mi` 选择器片段（`.danger`、`:disabled`、基础、`:hover`），同规则其余选择器保留；`grep -c pl-drawer-menu src/client/styles/primitives.css` → 0。
- **状态（2026-12-22 更新）**：已处理（T023 P3）

## TD-T018-02 · `taskFlowLayout` 在客户端已无调用，只剩单测在用

- **发现于**：T018 · S3 M3 施工 · 2026-12-22
- **位置**：`src/client/lib/canvas-math.ts` · `taskFlowLayout`
- **现象**：抽屉「节点流程」页改用工作流页的排法（`wfLayout`）后，客户端没有调用方；只有 `tests/unit/canvas-orientation.test.mjs`（8 处）与 `tests/integration/task-drawer-core.test.mjs`（4 处）在测它。
- **影响**：多维护一套布局算法与 12 处只测它自己的用例；后来者可能误以为它仍是在用的抽屉排法。
- **证据**：`grep -rc "taskFlowLayout" src tests` 只命中 `canvas-math.ts`（定义）、`TaskDetailDrawer.tsx`（1 处，注释里说明已不用）与上述两个测试文件；`grep -c "taskFlowLayout" lib/client.js` → 0（已被构建摇掉）。
- **建议**：确认无外部调用方后，连同两处单测一起删除。`canvas-math.ts` 在 T018 写域内，但删导出超出「收口与小调整」的范围，未擅动。
- **状态**：待评估
- **更新**：2026-12-22 由 T023 · R3 P3 处理：删除 `canvas-math.ts` 的 `taskFlowLayout` 与只测它的 6 个用例（`tests/unit/canvas-orientation.test.mjs` 整文件 5 个、`task-drawer-core.test.mjs` 的 `#208` 1 个），`TaskDetailDrawer.tsx:190` 注释去掉提法；`grep -rn "taskFlowLayout" src tests lib/client.js` → 0。
- **状态（2026-12-22 更新）**：已处理（T023 P3）

## TD-T018-03 · 决策弹框盖在任务抽屉上时，点弹框会触发抽屉的「点外关闭」

- **发现于**：T018 · S4 共同验收取证 · 2026-12-22
- **位置**：`src/client/features/tasks/TaskDetailDrawer.tsx` 的点外关闭（`useOutsideClose`）与 `src/client/features/gate/DecisionPanel.tsx` 的弹框层叠关系
- **现象**：任务详情抽屉打开时，从底部「待决策」停靠栏点开任一决策弹框，随后在弹框内按下鼠标（选项、按钮、空白处），底层抽屉随即关闭；弹框本身不受影响。
- **影响**：人想「看着任务详情做裁决」时被弹走，得重新打开抽屉；改前（`2365c7f` 基线构建）即可复现，不是 T018 引入。
- **证据**：`.piline/tasks/261222-T018/截图/before-drawer-T011-text-buttons.png`（基线构建，T011 抽屉打开）→ 打开 T016 裁决弹框后抽屉消失（`before-dlg-wide-770.png`）；S3 装载页自测亦复现（`harness/log-m4act-after.txt`）。
- **建议**：抽屉的点外关闭把弹框容器（及其 overlay 挂载点）视为「内部」，或在弹框打开期间暂停抽屉的点外关闭。
- **状态**：已修复 T022（第一层 `b7ca555`：点外关闭 ignore 限定 `.pl-root, .pl-overlay-host`；彻底修复 `82dee0c`：面板内决策弹框挂在 `.pl-root` 子树而非 `.pl-overlay-host`，`ignoreClose` 增加浮层类名单 `.pl-overlay-host, .pl-ov-scope, .pl-modal`；守卫见 `tests/client/task-list-table.test.mjs`（原 task-page-list-dock，2026-12-23 拆分改名）调用形态断言 ＋ R16 反向断言，引用更新见 S4 第 5 轮报告 §七）

## TD-T019-01 · WorkspaceFiles 残留 any 兜底与自写点外关闭

- **发现于**：T019 · S1 需求摸底 · 2026-12-22
- **位置**：`src/client/features/tasks/TaskDetailDrawer.tsx` · `WorkspaceFiles` 组件（`useState<any>` 三处；右键菜单关闭自挂 `window` 的 `click` / `resize` / `keydown` 监听）
- **现象**：数据、菜单、排序状态用 `any`；菜单点外关闭没有走 `useOutsideClose`，自己 `addEventListener`。
- **影响**：违反「禁 `any` 兜底」与 R16（前端公共交互单点）；类型漂移不报错，重复实现与漂移风险回来。
- **证据**：`grep -n "useState<any>" src/client/features/tasks/TaskDetailDrawer.tsx` → 3 处；`grep -n "window.addEventListener('click'" src/client/features/tasks/TaskDetailDrawer.tsx` → 1 处。
- **建议**：另立杂务清理；T018、T019 都在改同文件，待两任务合入后再动，避免叠加冲突。
- **状态**：待评估
- **更新**：2026-12-22 由 T023 · R3 P4 处理：`data` / `menu` 两处 `useState<any>` 改为显式 `WsTree` / `WsMenu` 类型；右键菜单的点外 / Escape / resize 关闭改走 `useOutsideClose`（新增默认关闭的 `escape` / `resize` 选项，指针事件用 `click`），自挂的 window click/resize/keydown 监听删除。
- **状态（2026-12-22 更新）**：已处理（T023 P4）

## TD-T019-02 · `piline_consult` 标题必填的调用规程没有同步进环节 Skill

- **发现于**：T019 · S3 分批开发 · 2026-12-22
- **位置**：主检出 `.agents/skills/` 下 13 个 SKILL.md（`sprint-s1~s5`、`sprint-s3-building` 的 B 模式问询、`refactor-r1~r5` 及 `refactor-r4-verifying/references/goal-check.md`、`release-r1-setup`）里写着 `piline_consult` 的旧用法
- **现象**：v0.7 起 `piline_consult` 的 `title` 必填（需求 D12），这些 Skill 仍只教「question + note」，Agent 照 Skill 调用会被拒（`consult/title`，400）
- **影响**：所有在跑任务的即时行为；与本仓 `src/host/transport/tools.ts` 的参数说明不一致
- **证据**：`grep -rln "piline_consult" /Volumes/WorkSpace/CodeProjects/dsh-piline/.agents/skills` → 13 个文件；`git -C /Volumes/WorkSpace/CodeProjects/dsh-piline ls-files .agents` → 0（被 `.gitignore` 忽略，不在本仓跟踪）
- **建议**：这批 Skill 是各任务共用的活文件，不在 T019 写域，也未随分支提交；需 Geeson 另行安排统一改写（每处补「先写标题、详情写正文」），L1 已单独立项上报
- **处置**：2026-12-22 Geeson 授权 Neo 直接改写。已改 12 个文件（11 个 SKILL.md 主干里教「怎么发 consult」的位置各补一句写法，`refactor-r3-building/references/report-to-l1.md` 的四行报告模板加 `title` 行并注明缺标题会被拒）；front matter 未动；`sprint-s1-shaping` 本人不发 consult，未改。改前备份在 `.piline/skill-backups/20261222-consult-title/`。
- **状态**：已处理（2026-12-22）

## TD-T019-03 · 全仓没有通用的硬编码色值守卫

- **发现于**：T019 · S3 分批开发 · 2026-12-22（验收契约 C-28 断言 3 补正记录 3）
- **位置**：`tests/client/typography.test.mjs`（排版守卫）；`tests/unit/runner-clips-assets.test.mjs`、`tests/client/task-inbox-dock.test.mjs`（原 task-page-list-dock，2026-12-23 拆分改名；只查各自局部块的 hex）
- **现象**：排版守卫只查字号（`font-size: Npx`、10/11px 字面量、页面级控件覆盖），不查色值；在 `src/client/styles/tasks.css` 新增块里写 `color:#123456`，`node --test tests/client/typography.test.mjs` 仍 8 pass / 0 fail
- **影响**：R10「样式只用 `--pl-*` 令牌」里的色值部分只能靠人眼与一次性 grep，长期门禁不覆盖
- **证据**：`.piline/tasks/261222-T019/S3/m5-evidence/c28-probe.log`（注入色值，rc=0）、`c28-fontsize-probe.log`（同位置注入 `font-size:13px`，红并点名 `8339: .pl-tl-probe{font-size:13px}`）
- **建议**：另立门禁变更条目，做全局色值守卫（扫描 `src/client/styles/*.css` 中令牌块以外的 `#rgb/a`、`rgb()`、`hsl()` 字面量，放行既有存量或按文件逐步清零）；T019 门禁变更清单 G1–G3 不含此项，未自行新增
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@6dddca5（css-color-literal 门禁＋19 行基线冻结）＋c25a95e（中文路径入口修复，C-9b）

## TD-T019-04 · 不带会话号的工作区 action 会落到某个默认工作区

- **发现于**：T019 · S4 共同验收 · 2026-12-22
- **位置**：`src/host/service.ts` 的 `action()`（经 `storeManager.resolveWorkspace(ctx, sessionId)`）；本任务新增的只读 action `task.timeline` 沿用同一入口
- **现象**：请求体不带 `sessionId` 调 `task.timeline`，仍返回 200 与某个工作区的数据；在只登记了一个工作区的隔离宿主里返回的就是该工作区的 50 条消息
- **影响**：多工作区并存的宿主上，漏带会话号的调用方会读到另一个工作区的数据（R3 的串库风险在入口处没有被拒）；现有客户端都带会话号，日常不触发
- **证据**：`.piline/tasks/261222-T019/S4/m345-review/c10-c12-full.out` 末行「不带 sessionId: ok items=50」
- **建议**：另立条目评估：会话号为空时是拒绝（`workspace/unresolved`）还是要求显式传工作区；需先盘清哪些调用方会不带会话号（斜杠命令、外部 HTTP），再定是否加守卫
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@5dc8da4（工作区 action 无 sessionId 拒绝 workspace/unresolved，落点 routes.ts，Neo 批准偏离入 decisions）

## TD-T020-04 · AGENTS.md「只改 Client 刷新页面即生效」与实测不符

- **发现于**：T020 · S4 共同验收 · 2026-12-22
- **位置**：`AGENTS.md` §1「让改动生效（热重载，不重启）」；`gs-dsh-restart` §0 同口径
- **现象**：客户端包由宿主在读入内存后经 `/plugins/??…,dsh-piline/client.js&rev=<rev>` 组合下发；只改 `lib/client.js` 后刷新页面，拿到的仍是旧包（实测无新锚点），`rev` 不变；必须 `set_plugin` 关→开才换包。
- **影响**：按文档只刷新会误判「改动没生效」或「改动丢了」，在宿主里验到旧界面。
- **证据**：`.piline/tasks/261222-T020/日志/s4-relink-c6.txt`（11:14 改软链后刷新，页面 `tasks-group-button` 数 0；`fetch` 组合 URL 取回的包 `hasGroupButton:false`）；同一软链指向下 `set_plugin` 关→开后包变为含新锚点（`s4-merged-*`）。
- **建议**：改文档口径为「改 Client 也需要热重载（关→开）后才对新刷新的页面生效」（动 `AGENTS.md` 与系统 skill，不在 T020 写域）。
- **状态**：待评估
- **更新 2026-12-22**：状态：待评估 → 已立项 T024（T024 需求文档 `docs/product/requirements/T024.md` 引用本条）
- **更新 2026-12-22**：状态：已立项 T024 → 已修复 T024@5c476a0（AGENTS.md §1、§8 第 5 步）＋仓外 gs-dsh-restart 由 L1 经 Geeson 授权（T024-5 选 A）覆盖完成（覆盖前与备份逐字节核对，现文件与备份差 2 行即口径行），闭环

## TD-T022-01 · 头像相关组件里残留硬编码色值，违反 R10

- **发现于**：T022 · S1 需求摸底 · 2026-12-22
- **位置**：`src/client/components/Avatar.tsx`（首字母兜底的文字色）；`src/client/features/workflows/SessionManageModal.tsx`（三处默认底色）；`src/client/styles/primitives.css`（`.pl-avatar`、`.pl-avatar-fallback` 的白底与文字色）
- **现象**：头像兜底与默认底色直接写了十六进制色值，没有走 `--pl-*` 令牌；台账 TD-T019-03 已记「全仓没有通用硬编码色值守卫」，所以长期门禁抓不到。
- **影响**：主题切换时这些位置不变色；与 `AGENTS.md` §5-R10「样式只用 `--pl-*` 令牌」不符。
- **证据**：`grep -n "#0f172a" src/client/components/Avatar.tsx src/client/styles/primitives.css`；`grep -n "#475569" src/client/features/workflows/SessionManageModal.tsx`（3 处）。
- **建议**：T022 第 2.1 项换头像风格时会动 `Avatar.tsx` 与底色表，可顺带评估把这几处改为令牌；`SessionManageModal.tsx` 与 `primitives.css` 不在 T022 必改范围，未动。
- **状态**：待评估

## TD-T023-01 · 入口文档的源文件数与守卫桩漂移

- **发现于**：T023 · R1 诊断 · 2026-12-22
- **位置**：`AGENTS.md` §1（写「100 个 TS/TSX」）与 `docs/engineering/architecture.md` 快照说明（写「桩 106」）
- **现象**：源文件数守卫（`architecture-doc.test.mjs`）与实测在 P2 前为 107，两处文档分别为 100 / 106；P2 新增 `host/platform/` 后实测与桩为 108。
- **影响**：新 Agent 按文档建立的心智数与守卫不一致，改文件时误判桩值。
- **建议**：文档以守卫桩为唯一事实；每次动桩同步两处。
- **更新**：2026-12-22 由 T023 处理：`AGENTS.md` §1 更正为 108（P4）；`architecture.md` 快照行追加 108（P2）。
- **更新**：2026-12-23 由 d2/doc-merge 彻底解决：两份入口文档的可机械实测计数全部改为 `<!-- gen:<id>:start/end -->` 生成区块，由 `scripts/gen-arch-counts.mjs` 从源码实测（`--check` 比对漂移），守卫升级为门禁 `arch-docs-fresh`（commit 档）＋ `tests/integration/architecture-doc.test.mjs` 不再写死数字；计数只经生成区块改写，同类手写数字回潮即红。证据：`node gates/run.mjs --gate arch-docs-fresh` PASS；反向探针（改错 `architecture.md` gen:tools → 红 → 脚本复原 → 绿）。
- **状态（2026-12-23 更新）**：已修复 d2@refactor/doc-merge（生成区块 + 门禁 arch-docs-fresh）

## TD-T023-02 · 全仓仍有约 10 处 `useState<any>` 兜底（TaskDetailDrawer 之外）

- **发现于**：T023 · R1 诊断 · 2026-12-22
- **位置**：`src/client/**` 多个组件（TaskDetailDrawer 的 2 处已由 T023 P4 收口）
- **现象**：`useState<any>` 不在 ST-04 的 `:\s*any` 统计口径内（无冒号），现有棘轮看不见它。
- **影响**：字段漂移不报错，与「禁 any 兜底」的 §1 约定不符。
- **建议**：另立卡逐个收成显式类型；可先把 `useState<any>` 纳入棘轮统计口径再收紧。
- **状态**：待评估

## TD-T023-03 · 右键菜单行为锁在没有 headless Chromium 的机器上会静默跳过

- **发现于**：T023 · R4 验收 · 2026-12-22
- **位置**：`tests/client/workspace-files-menu.test.mjs:228`（沿用 `tests/client/helpers/task-page-fixture.mjs` 的「未找到 headless Chromium 即 skip」规则）
- **现象**：本机有 Chromium，全量读数 skipped 0；换一台没装 headless Chromium 的机器，C-1～C-6 这把行为锁会整条 skip，门禁仍绿。
- **影响**：P4 改过的点外关闭机制在那类机器上失去自动回归保护，且没有任何提示。
- **建议**：行为锁类用例缺渲染器时显式 fail（同文件对 `react-dom` 缺失已是显式 fail），或在门禁汇总里把 skipped>0 当告警。
- **状态**：待评估

## TD-T023-04 · `useOutsideClose` 传入 `ignore` 后不再检查「点在内部」

- **发现于**：T023 · R4 验收（C-8 取证）· 2026-12-22
- **位置**：`src/client/store/piline-store.tsx` 的 `useOutsideClose`：`if (ignore ? ignore(t) : ref?.current?.contains(t)) return;`
- **现象**：只要调用方传了 `ignore`，容器内的点击是否「在里面」完全由调用方的 `ignore` 决定，hook 自己不再做 `contains` 判断。T023 未改这段逻辑（基线与现版行为逐项相同）。
- **影响**：新调用方容易以为「内部自动不算点外」，漏写内部判断就会点里面也关闭。现有 2 处传 `ignore` 的调用方各自写对了。
- **建议**：另立小卡评估是否把 `contains` 与 `ignore` 改成「任一命中即忽略」，改前需逐个核对现有调用方语义。
## TD-T024-01 · 门禁检查器的入口判断用未解码 pathname，中文与空格路径下静默通过（存量 2 处）

- **发现于**：T024 · S3 M3 复核（Neo）· 2026-12-22
- **位置**：`gates/node/docs-links.mjs:62`、`gates/node/repo-shape.mjs:59`
- **现象**：入口比较用 `resolve(process.argv[1]) === new URL(import.meta.url).pathname`；检出路径含中文或空格时 `pathname` 是 percent-encoded、与解码后的 `argv[1]` 不相等，`main()` 不执行，检查器零输出退出码 0，运行器汇总显示 PASS（kit-gate §3-8 不允许静默通过）。
- **影响**：仓放在含中文/空格路径下时，这两条守卫空转且无提示。
- **证据**：`.piline/tasks/261222-T024/evidence/M3-review/preexisting-chinese-path.txt`；同类缺陷在 `css-color-literal` 上已由 T024 修复（`c25a95e`，改用 `fileURLToPath`）。
- **建议**：两处入口比较改 `fileURLToPath(import.meta.url)`，并各补一条中文路径前提回归自测。
- **状态**：待评估

## TD-T024-02 · css-color-literal 的色值正则会把 `mask: url(#abc)` 类 SVG 片段引用误报为色值

- **发现于**：T024 · S3 M3 复核（Neo）· 2026-12-22
- **位置**：`gates/node/css-color-literal.mjs` 的 COLOR 正则（`#[0-9a-fA-F]{3,8}\b`）
- **现象**：`url(#fragment)` 形态的 SVG 片段引用（clip-path／mask）会被当成十六进制色值命中；当前 5 份样式表没有这类写法，不影响现有基线，但后续引入即误报。
- **建议**：命中前剔除 `url(#…)` 片段引用，或在自测里加反例。
- **状态**：待评估

## TD-T024-03 · `workspace-files-menu.test.mjs` 硬读仓根 `node_modules`，git worktree 无依赖时整条测试失败

- **发现于**：T024 · S4 验收 · 2026-12-23
- **位置**：`tests/client/workspace-files-menu.test.mjs:182-183`
- **现象**：测试用 `join(ROOT, 'node_modules/react/umd/react.production.min.js')` 与 react-dom 对应文件硬读仓根 `node_modules`；git worktree 检出不含 `node_modules`，直接 `ENOENT` 失败。
- **影响**：S4 在独立复核 worktree 跑全量测试时需临时建 `node_modules` 目录＋两条软链才能通过（未入库）；其他 worktree／CI 无依赖时同样会红。
- **证据**：`.piline/tasks/261222-T024/evidence/S4/td-t024-03-node-modules-required.log`（干净 worktree 跑该文件：2 条，1 pass / 1 fail，ENOENT）。
- **建议**：测试改为从 `import.meta.resolve('react/umd/...')` 或 `createRequire(import.meta.url).resolve(...)` 解析依赖路径，避免依赖 cwd/worktree 的 `node_modules` 目录形态。
- **状态**：待评估

## TD-T024-04 · T020 无空格绝对路径尾部贴着中文标点/括号时会把后缀吞进 href

- **发现于**：T024 · S4 页面取证 · 2026-12-23
- **位置**：`src/client/lib/text-utils.ts` 的 `BARE_PATH_RE` / `stripTrailingPunct`（T020 遗留的裸绝对路径识别）
- **现象**：T002 时间线 ask 选项标签「按候选三件存 /Volumes/Backup/dsh-piline/v0.4.0/（推荐）」经统一渲染后生成链接，href 为 `/Volumes/Backup/dsh-piline/v0.4.0/%EF%BC%88%E6%8E%A8%E8%8D%90`，把中文全角括号与「推荐」吞进了路径。
- **影响**：C-15c 冻结口径下「不含空格的绝对路径维持 T020 既有行为」，T024 未改该行为；T024 把选项标签接入统一渲染后，这类历史选项会显示错误链接，点开可能定位不到原路径。
- **证据**：`.piline/tasks/261222-T024/evidence/S4/c14-b5-T002.json`（页面真实 DOM 的链接文字与 href）。
- **建议**：另立卡统一「无空格绝对路径在中文标点/括号处收尾」的口径，并回归 T020 的路径剥离测试。
- **状态**：待评估

## TD-T024-05 · 在不同深度的检出构建 `lib/client.js`，依赖来源注释不同，主检出构建后产物变脏

- **发现于**：T024 · S5 收口 · 2026-12-23
- **位置**：`scripts/build.mjs` 打包 `lib/client.js` 时的依赖来源注释（esbuild 为 `marked` / `dompurify` 写入的 `node_modules` 相对路径）
- **现象**：任务工作树构建出的 `lib/client.js` 注释为 `// ../../../../node_modules/.pnpm/marked@18.4.1/...` / `// ../../../../node_modules/.pnpm/dompurify@3.5.1/...`；在集成分支主检出再次构建为 `// node_modules/.pnpm/...`，S5 跑完全量门禁后 `lib/client.js` 出现 2 行差异（已还原）。
- **影响**：同源码在不同深度检出构建出的入仓产物不同，合并后在主检出跑构建会改脏 `lib/client.js`；有把构建差异误提交的风险。
- **证据**：`.piline/tasks/261222-T024/日志/S5-build-lib-diff.txt`（S5 在集成分支 `npm run gate` 后 `git diff -- lib/client.js` 原文）；S4 Task Note「S-基线门禁」也记录过干净检出 build 后 `lib/client.js` 显示已修改。
- **建议**：构建时固定/剥离第三方依赖的路径注释（或对依赖 sources 设固定别名），保证跨检出的 `lib/` 可复现；另补一条产物可复现探针。
- **证据（已解决，2026-12-23 d1-lib-untrack）**：`scripts/build.mjs` 构建后把 `lib/client.js` 里来源注释第一个 `node_modules/` 之前的任意前缀（相对层级或软链解析出的绝对真身路径）剥掉，归一为 `// node_modules/`；带前缀注释为 0；同源码在两个不同绝对位置的检出构建的 `lib/client.js` sha256 一致（`bedff131…`）；`tests/client/client-bundle.test.mjs` 断言锁「不存在带前缀的依赖来源注释」。
- **状态**：已解决
