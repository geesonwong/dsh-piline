# dsh-piline 门禁全表

> 唯一登记源：`gates/gates.yaml`；唯一运行器：`node gates/run.mjs`。改门禁先改登记源并重新生成 `gates/README.md`，再同步本文件。
> 机器可读门禁表见 `gates/README.md`（由 `--generate-readme` 生成，`--validate` 核对同源）。
> 本文件只做说明，登记以 `gates.yaml` 为准；存量守卫盘点见文末附录（T017 P3 盘点，只读，未改任何测试文件）。

## 1. 分档

| 档 | 何时跑 | 包含 | 耗时 |
|---|---|---|---|
| commit | 每次提交前。提交钩子自动跑 `--staged` | `typecheck` → `gates-selftest`（仅 `gates/**`）→ `lib-fresh`（仅构建输入面）→ `repo-shape` → `docs-links`（登记顺序，按暂存路径选路） | 约 2–3 秒；时间盒 30 秒 |
| push | 合入集成分支前（S5／R5 收口、发布预检） | commit 档全部 ＋ `build` → `tests` → `db-verify`（全量） | 约 40 秒 |
| release | 发布预检 | 含 push 档全部（后续可登记发布/环境类检查） | 同 push |

三档是**累积**的（commit ⊆ push ⊆ release）：`--tier <档>` 跑该档及更低档全部门禁。提交钩子只跑 commit 档的秒级检查；构建、全量测试与双库校验放在合入点由收口环节跑全量。`--staged` 只选 commit 档。

## 2. 门禁登记表

与 `gates.yaml` 一致（9 条），顺序即执行顺序。机器可读版本见 `gates/README.md`（由 `--generate-readme` 生成）。

| ID | 档 | 标题 | 触发面 | 命令 | 自测 | 判据 |
|---|---|---|---|---|---|---|
| `typecheck` | commit | strict 类型检查 | `**` | `npx tsc --noEmit` | 同命令 | 退出 0，0 error |
| `build` | push | 重建 `lib/` | `**` | `node scripts/build.mjs` | 同命令 | 退出 0 |
| `lib-fresh` | commit | `lib/` 产物新鲜度 | `src/**`、`scripts/build.mjs`、`package.json`、`tsconfig.json`、`docs/i18n-dictionary-v1.json` | `node gates/node/lib-fresh.mjs` | `node --test gates/node/tests/lib-fresh.test.mjs` | 退出 0；戳缺失／不可读／与输入哈希不一致即红并提示「先跑 node scripts/build.mjs」。`lib/` 已不入库（gitignored，磁盘保留），门禁重算 `scripts/build-inputs.mjs` 的输入哈希与 `lib/.build-stamp.json` 比对，毫秒级、不构建 |
| `tests` | push | 全量测试（读 `lib/`，含全部存量守卫） | `**` | `node --test tests/*/*.test.mjs` | 同命令 | 退出 0；0 fail |
| `db-verify` | push | 双库五维不变量 | `**` | `node db/verify.mjs` | 同命令 | 退出 0；`ALL PASS` |
| `gates-selftest` | commit | 运行器与检查器自测 | `gates/**` | `node --test gates/node/tests/*.test.mjs` | 同命令 | 退出 0；0 fail |
| `repo-shape` | commit | 仓根一级条目在目录正典白名单内 | `**` | `node gates/node/repo-shape.mjs` | `node --test gates/node/tests/repo-shape.test.mjs` | 退出 0；白名单外 0 个 |
| `docs-links` | commit | 入口索引类文档的仓内路径存在 | `docs/README.md`、`docs/specs/ia/**` | `node gates/node/docs-links.mjs` | `node --test gates/node/tests/docs-links.test.mjs` | 退出 0；不存在 0 个 |
| `css-color-literal` | commit | 非令牌样式表硬编码色值基线 | `src/client/styles/**`、`gates/**` | `node gates/node/css-color-literal.mjs` | `node --test gates/node/tests/css-color-literal.test.mjs` | 退出 0；5 份样式表现值≤基线 12/3/2/1/1，超出红并点名「文件:行」；基线在 `gates.yaml` waivers，只减不增，低于基线明示可下调 |
| `arch-docs-fresh` | commit | 入口文档生成计数区块与源码实测一致（d2/doc-merge，2026-12-23） | `AGENTS.md`、`docs/engineering/architecture.md`、`src/**`、`db/**` | `node gates/node/arch-docs-fresh.mjs` | `node --test gates/node/tests/arch-docs-fresh.test.mjs` | 退出 0；两份入口文档全部 `gen:` 区块与 `scripts/gen-arch-counts.mjs` 实测一致，漂移红并点名「文档 · gen:<id> · 文档值 ≠ 实测值」；文档计数只经生成区块改写，禁手写数字回潮 |

- 前四条的 `test` 字段与 `check` 相同：它们本身就是可复跑的检查，没有更底层的自测层；「会红」由反向探针证明（见 §5 与任务目录证据）。
- 脚本入口 `npm run gate` ＝ `node gates/run.mjs --tier push`（全量，含 commit 档；`package.json` 只保留这一个门禁脚本）。
- 两个新守卫的检查器入口只做读参数、打印、退出码；规则是纯函数（`rule()`），自测只测纯函数与解析函数。扫描到 0 条、白名单解析为空一律判空转（退出 2），不静默通过。
- `repo-shape` 解析 `docs/engineering/repo-layout.md`「三、红线」里的固定锚点行「仓根只允许（一级条目白名单）」，该行格式勿改；gitignored 的条目不计。`docs-links` 只扫以 `docs/`、`src/`、`gates/`、`tests/`、`scripts/`、`db/` 开头的仓内路径与 `./`、`../` 相对链接，含 `*`、`<`、`{` 的示意路径不扫。
- 存量守卫不单独登记：它们是 `tests` 门禁的一部分，清单见附录 A。

## 3. 运行方式

```sh
npm run gate                        # 全量（push 档，含 commit 档：类型检查、构建、全量测试、双库校验与守卫）
node gates/run.mjs --gate tests     # 定向：只跑一条
node gates/run.mjs --staged         # 按暂存路径选 commit 档（提交钩子用）
node gates/run.mjs --validate       # 校验登记文件
node gates/run.mjs --generate-readme # 由登记源生成 gates/README.md
```

- 退出码：0 全绿；1 有门禁失败；2 用法错误或登记不可读。
- 每条门禁的完整输出写入 `<仓根>/.piline/gate-logs/<时间>-<id>.log`（不入仓；可用 `GATES_LOG_DIR` 改位置）；终端只打末尾读数。
- 失败即停，不跑后续门禁；失败的门禁全量打印输出，不截断。
- 空过明示：暂存区为空、暂存路径未命中任何触发面、`--gate` 指向未登记 id，一律非 0 退出并写明原因。

### 提交钩子

- 钩子文件 `gates/githooks/pre-commit` 已入库且可执行；只调 `node gates/run.mjs --staged` 并透传退出码，不含规则。
- 钩子只跑 commit 档的秒级门禁（`typecheck`、`gates-selftest`（仅 `gates/**`）、`lib-fresh`（仅构建输入面）、`repo-shape`、`docs-links`）；**构建、全量测试与双库校验（push 档）不随每次提交跑**，在合入集成分支前（收口环节／发布预检）由 `npm run gate` 跑全量。施工中改了源码必须先 `node scripts/build.mjs` 重建（R11）；commit 档门禁 `lib-fresh` 重算输入哈希与 `lib/.build-stamp.json` 比对，没重建的提交会被钩子拦住（`lib/` 已不入库，门禁毫秒级、不在钩子里构建）。
- 钩子里的 `node` 只从 `PATH` 找；找不到时按序把 `/opt/homebrew/bin`、`/usr/local/bin` 加进 `PATH` 再找；仍找不到则打印「钩子找不到 node，请设 PATH 或经授权用 --no-verify 并在提交说明留痕」并退出 2，**不静默放行**。不写机器专属的绝对 `node` 路径，不提供跳过开关。
- 设置 `core.hooksPath` 后，必须在一个**真实终端**里做一次提交验证钩子确实在跑（看退出码与输出）；DSH 沙箱的 `PATH` 可能不含 `node`，沙箱内验证不作数。
- 装法（仓库级配置，T017 R5 合并后在仓根设置一次）：`git config core.hooksPath gates/githooks`。核对：`git config --get core.hooksPath` 应输出 `gates/githooks`。
- 跳过只在人有明确授权时用 `git commit --no-verify`，并在提交说明写明被跳过的检查与原因；钩子本身不提供跳过开关。

**已知限制**：`core.hooksPath` 是仓库级配置（写在共享的 `.git/config`），钩子路径相对各检出的根目录解析。下列 7 个旧工作树的分支上没有 `gates/` 目录，钩子文件不存在，它们的提交**静默不经钩子**，不报错也不提示：

- `.piline/tasks/261213-T003/worktree`
- `.piline/tasks/261213-T004/worktree`
- `.piline/tasks/261213-T005/worktree`
- `.piline/tasks/261213-T006/worktree`
- `.piline/tasks/261213-T007/worktree`
- `.piline/tasks/261215-T014/worktree`
- `.piline/tasks/261215-T015/worktree`

在这些工作树里提交前须手动跑所在分支已有的检查；合入集成分支时由收口环节跑全量兜底。

## 4. 豁免 / 白名单

`css-color-literal` 的 5 条存量基线（`primitives.css` 12／`tasks.css` 3／`workflow.css` 2／`agents-skills.css` 1／`settings-gate.css` 1，合计 19 行）：T024-1 基线冻结（Geeson 2026-12-22），只减不增，低于基线时守卫明示可下调；每条带 `reason`，`rule` 字段须含「基线 N 行」。其余无豁免；新增豁免必须出现在 diff 里可评审。`--validate` 会拦缺字段或指向未登记门禁的豁免。

## 5. 反向探针要求

改守卫或门禁体系本身时，按 `kit-gate` 六步留证：选最小违规 → 先证触发（扫到的条数不为 0）→ 注入并跑、红且点名到探针 → 还原 → 复跑复绿且 `git status --porcelain` 零残留 → 证据落 `.piline/tasks/<任务号>/R3/probes/`。

- 探针文件名带 `__mut_probe` 标识；只跑被测的那条门禁（`--gate <id>`）。
- 两种探针成对：能红（注入违规会报）＋没漏（换写法或位置仍会报）。
- 各门禁的探针手法：

| 门禁 | 探针手法 |
|---|---|
| `typecheck` | 放一个类型错误的 `.ts`（如 `const n: number = "x"`）到 `src/` |
| `build` | 在任一 `src/` 文件首行加一句指向不存在模块的 import |
| `tests` | 放一个必败测试到 `tests/unit/`；存量守卫按其头注释的手法注入 |
| `db-verify` | 临时移走一个迁移文件 |
| `gates-selftest`（运行器） | 从 `gates.yaml` 删一条的 `test` 字段 → `--validate` 退出 2 并点名 |
| 钩子 | 暂存一个类型错误文件 → `sh gates/githooks/pre-commit` 非 0 并点名 `typecheck` |
| `repo-shape` | 仓根新建白名单外一级目录；没漏探针换成白名单外一级文件 |
| `lib-fresh` | 临时改一个 `src/` 文件 → 红、点名该文件并提示重建；还原并重建 → 复绿（2026-12-23 实测，见本行） |
| `docs-links` | 在 `docs/README.md` 写一个不存在的路径；没漏探针写进入口索引表格单元 |
| `css-color-literal` | 在非令牌样式表加一行 `color:#ff0000;` → 红并点名「文件:行」；盲区探针换 `rgb()/hsl()/#AABBCC80` 与其他文件；反向：`tokens.css` 与令牌块内的字面量不报；基线探针加 2 行红、删 1 行绿并提示可下调 |
| `arch-docs-fresh` | 手改 `architecture.md` 某个 `gen:` 区块里的数字 → 红并点名该 id 与两侧数值；跑 `node scripts/gen-arch-counts.mjs` 复原 → 复绿 |

## 6. 新增 / 修改门禁步骤

1. 先有成文依据（`AGENTS.md` 红线或成文规范）；没有先补规矩，不加门禁。
2. 定档与触发面：属于 commit／push／release 哪档，关心哪些路径。
3. 在 `gates/gates.yaml` 登记或修改 7 字段条目（`id`／`title`／`tier`／`trigger`／`check`／`test`／`doc`）。
4. 检查器放 `gates/node/`（入口只做读参数、打印、退出码），自测放 `gates/node/tests/`：正例、反例、空过各 ≥1。
5. 做反向探针（能红＋没漏），证据落任务目录。
6. `node gates/run.mjs --generate-readme` → `--validate` → 同步本文件 §2 与 `AGENTS.md`。

红了先分诊：在未改动的基线上单跑同一条，基线也红是陈旧断言或既有问题，基线绿是本次引入的回归。禁止改断言、加豁免、裸跳过换绿。

## 附录 A · 存量守卫盘点（T017 P3，只读盘点）

- 范围：`grep -lE '守卫|guard' tests/*/*.test.mjs` 命中的 62 个文件（全仓 135 个测试文件）。
- 结论：**是 17、部分 17、否 28、待证 0**。「是」＝含扫描或不变量断言的守卫；「部分」＝守卫与行为用例混在一个文件（写明守卫条数）；「否」＝行为测试，文件里的「守卫／guard」只是措辞。
- 界线：断言对象是源码文本／AST、`schema.sql`、构建产物、字典、文档数字、迁移链结构、工具 schema 形状等**横切规则或不变量**的算守卫；断言某个功能按规格该有的表现（含修过 bug 的回归、运行时守门逻辑）的算行为测试。文件名与头注释自称不算依据。
- 依据列写成文出处；「无成文依据（仅注释自述）」的规则只在测试注释里，见台账 TD-T017-02。
- 本盘点未改、未搬、未改名任何测试文件；测试名为用例声明原文（模板用例名为展开后的写法）。

## 附录 B · 读数记录格式

每条检查一行，四项齐全，未跑或不适用的也列出并写原因：

`| 命令 | 退出码 | 实数 | 结论 |`

- 命令：可粘贴复跑的原文（定向用 `--gate <id>`，全量用 `npm run gate`）。
- 退出码：进程退出码原文。
- 实数：通过／失败／跳过的个数与关键读数（如 `tests 893 pass / 0 fail`、`ALL PASS`、耗时秒数）；不写「都过了」。
- 结论：过／不过；skip 必须带原因与授权来源。

示例：

| 命令 | 退出码 | 实数 | 结论 |
|---|---|---|---|
| `npm run gate` | 0 | 7/7 PASS；tsc 0 error、build OK、tests 893 pass 0 fail、verify ALL PASS、selftest 31 pass 0 fail、repo-shape 白名单外 0 个、docs-links 扫到 45 条不存在 0 个；约 8 秒 | 过 |
| `node gates/run.mjs --validate` | 0 | gates=5 waivers=0 | 过 |

## 附录 C · 盘点表（62 行）

| 文件 | 结论 | 守什么 | 依据 | 测试名 |
|---|---|---|---|---|
| tests/client/agent-chat-ui.test.mjs | 否 | 测 Agent 直接对话纯函数行为：agentRef 归一、入参、状态词、模型记忆、强度选项、提示词预览（头注释自称「守卫」，但 7 条全是 lib 纯函数行为断言，仅顺带查状态词字典键可解析） | `tests/README.md` client/ 行；AGENTS §5-R9（仅状态词键一处） | `chat logic: agentRef 归一——工作区自有 Agent 用 id，共享 Agent 用 shared:agent:<id>（两种页面写法同键）`；`chat logic: 思考强度只来自宿主目录里该模型声明的 reasoning.efforts——没声明就是 null，绝不自己编档位` |
| tests/client/session-status-tone.test.mjs（原 agent-tree-row-ui，2026-12-23 拆分改名） | 是 | 会话状态色调映射；已删的 Agent 树键不得复活、会话状态词键必须保留（字典总数唯一权威断言在 `i18n.test.mjs`，本文件不再重复） | AGENTS §5-R9「用户可见文案只走 i18n 字典，zh/en 成对」；`tests/README.md` client/ 行「i18n 字典」 | `status icon ①: statusTone maps the five session states to distinct tone classes…`；`tree-only dictionary keys are gone; session status labels stay for shared status maps` |
| tests/client/autoOpen-bundle.test.mjs | 是 | 构建产物 `lib/client.js`：标签 id/kind 同源、`openTabIn` 只收 kind、`createAutoOpenSidebar` 接进 `ctx.effect` 且 `observe()`（2026-12-15 真机缺陷回归） | `docs/engineering/architecture.md` §1.3 守卫规则成文条款「autoOpen-bundle」 | `auto open bundle: 标签 id（piline.workspace）与 kind（pilineWorkspace）两个字串都在，且 TAB_KIND 解析为 kind 而非 id`；`auto open bundle: openTabIn 的两条调用路径都在，传的都是 kind 而不是 id`；`auto open bundle: 注册的标签类型 id 是 TAB_ID、kind 是 TAB_KIND——注册 kind 与调用 kind 同源`；`auto open bundle: 插件入口把 createAutoOpenSidebar 接进 ctx.effect —— 创建后 observe()，并返回 dispose` |
| tests/client/decision-markdown.test.mjs | 是 | 源码＋CSS＋产物：决策卡 question/detail/verdict/reason/忽略说明必须走 `renderMarkdown`；`.pl-dp-bg` 不得 `pre-wrap`；产物里渲染调用未被 tree-shake | `docs/engineering/architecture.md` §1.3 守卫规则成文条款「decision-markdown」 | `决策卡：question / detail / verdict / reason / 忽略确认说明都走 renderMarkdown + dangerouslySetInnerHTML`；`client bundle: Markdown render calls survive bundling (not tree-shaken into plain text)`；`CSS: .pl-dp-bg 不再 pre-wrap；.pre 保留 pre-line 给纯文本翻译` |
| tests/client/failure-visibility.test.mjs | 部分（3/5 条源码扫描，2 条行为） | 扫 `src/**`：无解释裸 `catch {}` = 0、`/* ignore: */` 必带理由、含 `console.*` 的源文件数 ≥16；另 2 条测客户端错误上报行为 | architecture.md §4.4「约定：预期忽略的 `catch` 写 `/* ignore: <理由> */`」；ST-12：`docs/engineering/architecture.md` §1.3 守卫规则成文条款「failure-visibility（ST-12）」 | `ST-10: 无解释的裸 catch {} = 0（每处带 /* ignore: 理由 */ 或 console 记录）`；`ST-10b: 每个空 catch 改写处都带 ignore 理由注释`；`ST-12: 含 console.* 的源文件数 ≥16（B2 让失败可见）` |
| tests/client/hooks-order.test.mjs | 是 | AST 扫全部 `.tsx`：函数体首个 return 之后不得再调 hooks（React #300 事故回归） | `docs/engineering/architecture.md` §1.3 守卫规则成文条款「hooks-order」；`tests/README.md` client/ 行「前端源码结构」 | `hooks 顺序：任何函数体的第一个 return 之后不得再调用 hooks（React #300 静态守卫）` |
| tests/client/inbox-blocked-card.test.mjs | 是 | `DecisionPanel.tsx` 源码探针：必须经 `gateSummary/noteRows/blockedReason/gateChoices` 纯函数取值；不得直读 Task Note 固定键、不得用中文正则识别受阻；collab/human 分支结构；字典成对 | AGENTS §5-R9（字典成对部分）；`docs/engineering/architecture.md` §1.3 守卫规则成文条款「inbox-blocked-card」 | `裁决弹框经纯函数取值：结论 = gateSummary(events, nodeId, prompt)，备注 = noteRows(note)，受阻原因 = blockedReason(notices, nodeId, n)；全空给明确提示`；`界面不绑定工作流数据：面板源码不得直接读 Task Note 的固定键（中英皆然），不得用中文文案正则识别或裁剪受阻`；`最终确认卡按节点类型分叉：collab 只渲染「完成 / 补充意见」两选项；human 的打回行受选择集控制；collab 分支内不得出现打回与终止`；`无 flow 人工裁决卡：每条 rework 边按边标签直接列成 A/B 选项，终止为下一项；备注可选，不再「打回 → 选目标」两段式`；`v0.6 配对防护：同一环节有未答/过期提问时，决策面板不派生受阻卡` 等 6 个 |
| tests/client/refresh-granularity.test.mjs | 否 | 测 `store-core` 刷新粒度行为：写后只刷受影响 scope、同 rev 去重、BC 帧透传、重连补刷规则（头注释自称守卫；仅末条用例含 2 句 `sse.tsx`/`DecisionPanel.tsx` 源码探针） | 无成文依据（注释自述 T014 S3 C1 ST-08/09） | `ST-08a: workspace 写后（帧 scopes=[workspace] rev=5）只刷 workspace，global/globalDesign 不刷（全量 GET = 0）`；`ST-09: 同一 rev 经 SSE 与 BroadcastChannel 先后到达，重复刷新 ≤1 轮（rev 去重后第二轮 0 次）` |
| tests/client/session-archive-ui.test.mjs | 否 | 测 `isArchived` 纯函数行为（头注释自称守卫） | 无成文依据（仅注释自述） | `v30 isArchived: archivedAt null / undefined means not archived; any non-null marker means archived` |
| tests/client/task-drawer-files.test.mjs | 部分（1/2 条字典扫描，1 条行为） | 字典：文件浏览器 12 个键 zh/en 存在且非空；另一条测 `file-icons.ts` 图标纯函数行为 | AGENTS §5-R9「zh/en 成对」；`tests/README.md` client/ 行 | `round-21 strings exist in both languages` |
| tests/client/task-drawer-tabs.test.mjs | 是 | 字典：任务抽屉页签 11 个键 zh/en 存在且非空（文件只剩这一条） | AGENTS §5-R9「zh/en 成对」；`tests/README.md` client/ 行 | `round-20 strings exist in both languages` |
| tests/client/task-list-page.test.mjs | 部分（1/3 条字典扫描，2 条行为） | 字典：7 个键存在、`common.none` 定稿文案（键数与 `meta.totals` 的重复断言已于 2026-12-23 删除，权威断言在 `i18n.test.mjs`）；另两条测 `pluralText`、`taskBreakpoint` 行为 | AGENTS §5-R9；`tests/README.md` client/ 行 | `G2: new dictionary keys present` |
| tests/client/task-start-bridge.test.mjs | 部分（1/3 条源码＋字典探针，2 条行为） | `bridge/resource.tsx` 与全客户端源码：`runTask` 直达 `task.run`、不得再调 `appendToComposer`、已删 i18n 键不得被引用且字典里不存在 | AGENTS §5-R9（字典部分）；`docs/engineering/architecture.md` §1.3 守卫规则成文条款「task-start-bridge」 | `旧 Composer 回填路径已移除：不再引用已删 i18n 键；appendToComposer 仍供路径引用使用` |
| tests/client/task-view-logic.test.mjs | 否 | 测 `priorityColorKey` 纯函数行为（头注释自称守卫） | 无成文依据（仅注释自述） | `priorityColorKey maps P0..P4 to p0..p4 and rejects everything else` |
| tests/client/typography.test.mjs | 是 | 客户端源码/CSS：7 个字号令牌精确值、行高不自引用、令牌块外零硬编码字号、无页面级控件覆盖、内联 fontSize 只走令牌、作用域色条令牌 | AGENTS §5-R10「样式只用 --pl-* 令牌，禁硬编码色值与字号」；AGENTS §3「受 `tests/client/typography.test.mjs` 守卫」；`tests/README.md` client/ 行「排版令牌」 | `typography: seven font tokens are defined with exact values`；`typography: line-height is a literal, not a self-reference`；`typography: no hardcoded font-size outside the token block`；`typography: no page-level control size overrides`；`typography: panel and overlay share one control font`；`typography: inline fontSize uses tokens only` 等 8 个 |
| tests/client/node-agent-resolve.test.mjs | 否 | 测 `resolveNodeAgent` 纯函数行为（换负责人后实时返回新 Agent） | 无成文依据（仅注释自述） | `M10 B6: 换负责人后画布节点视图函数实时返回新 Agent（含 l1_owner 与 sessionKey=l1）` |
| tests/client/workflow-agent-pages.test.mjs | 部分（源码形状＋字典，同一用例内夹少量行为） | `WorkflowWorkspace.tsx`/`useWorkflowDraft.tsx` 源码形状（校验接收 scope、删除前取预览、testid 存在、按钮不禁用）＋字典成对与英文定稿文案 | AGENTS §5-R9（字典部分）；源码形状部分无成文依据（注释自述 v0.6） | `W4: pluralText is the single plural source in both pages (0/1/2/5 asserted)` |
| tests/protocol/rp-n1.test.mjs | 否 | 真实 `PilineService`＋假传输层的协议行为：bind 按 name 解析、claim 归因、consult/ask 投递、未绑定报 `actor/no-instance`、L1 自领 | `tests/README.md` protocol/ 行「真实 PilineService ＋ 假 DSH 传输层，逐条对应 runtime-protocol-v1.md」 | `bound L2 full chain: bind by agent NAME lands the session on the instance; claim/consult/ask all attribute correctly`；`unbound session calling consult/ask_user/notify_user gets actor/no-instance, never a DB CHECK error` |
| tests/protocol/rp-r1.test.mjs | 否 | 协议 R1 行为：attempt 模型、reject 打回、借边拒绝、超限、终止通知去重、人工闸门留痕 | `tests/README.md` protocol/ 行；runtime-protocol-v1.md §13 R1（文件头注释引用） | `attempt model: two claims on the same node open two node_runs rows, iterations 1 and 2, snapshots kept`；`reject: current run failed with the verdict, target node ready with its rework reason, edge +1` |
| tests/protocol/rp-r4.test.mjs | 否 | 协议行为：工具注册目录（运行时读数，非源码扫描）、回合结束分类、收件箱补答、L1 抢占守门、终止收口 | `tests/README.md` protocol/ 行 | `registered tools include consult/ask/notify and the full piline_* catalogue`；`claim guard: L1 claiming an agent-assigned node is refused; l1_owner is fine` |
| tests/integration/action-contracts.test.mjs | 是 | 静态读 `src/host/transport/actions.ts` 的 GLOBAL/WORKSPACE 路由表与 `src/shared/action-contracts.ts` 规格表：路由数 11/52、每条路由有规格、规格表无幽灵条目 | `AGENTS §5-R5`「action 入参规格在 `src/shared/action-contracts.ts`，Host/Client 同源导入」；`architecture.md §1.2-8`「每条 action 路由在共享契约表都有 payload 规格」 | `ST-13a: 路由 63 条（GLOBAL 11 + WORKSPACE 52），每条在共享契约表都有 payload 规格`；`ST-13b: 共享契约表条目 = 去重后的路由名全集（无幽灵条目）`；`ST-16 反向探针对象: 契约表缺一条路由 → ST-13a 红（此处验证探针工具本身可用）` |
| tests/integration/agent-chat.test.mjs | 部分（3/14 条迁移守卫） | 真实 SQLite 验 v28→v32 升级链保留 L1/L2 行且幂等、029 中途失败整步回滚停在 v28、`agent_sessions` 库层 CHECK 不变量（solo⇔task_id 空；共享/工作区 Agent 恰一个）；其余 11 条是直接对话行为 | `AGENTS §5-R6`「新增迁移三同步…每步原子、失败整步回滚」；`architecture.md §3`「`agent_sessions` 一行 = 一个会话（L1/L2/solo…）」 | `迁移 029：v28 → v29 老库升级保留 L1/L2 行、可重跑幂等、FK 0 残留`；`迁移 029：回滚一步——029 中途失败则整步回滚停在 v28（表结构原样），修复后续跑到位`；`迁移 029 不变量（库层）：solo 行 task_id 必空、L1/L2 行 task_id 必非空、共享 Agent 与工作区 Agent 恰一个` |
| tests/integration/agent-delete-history.test.mjs | 否 | 行为测试：`agent.delete` 的「仍在使用的引用」判定（活动工作流/任务拦，归档/终止后放行，历史行保留，global 同口径）。头注释里的「删除守卫」指运行时引用检查逻辑 | （行为依据）`automation-protocol.md`「删除语义：软删/归档；有引用拒绝硬删」 | `① 活动工作流与活动任务仍阻止删除；归档工作流 + 终止任务后可以删除，历史引用保留`；`④ global scope：未归档共享工作流的引用拦截；归档后可以软删共享 Agent` |
| tests/integration/agent-human-fixed.test.mjs | 否 | 行为测试：`agent.delete` 对 kind='human' 返回 `agent/human-fixed`（工作区/全局、带不带 confirm），普通 Agent 仍可删。注释里的「守卫」指 UI 侧另一文件 | `AGENTS §5-R13`「真人恒为 `human`」（仅作背景；「真人不可删」本身无成文条款，仅注释自述 v0.3.0 M2 拍板） | `agent.delete 拒绝删除真人（agent/human-fixed），库中行与 state() 可见性保持`；`agent.delete 对普通 Agent 仍可用（真人固化不影响既有删除链路）` |
| tests/integration/agent-role-removal.test.mjs | 是 | ①扫两库 `schema.sql` 与新建库：`agents.role`/`global_agents.role` 不存在、其余 14/11 列完整；②TS AST＋SQL 词法扫 `src/**`：Agent 面不得再读写 role（放行 `agent_sessions.role`/`node_role`/ARIA）；③真实 SQLite 验 v31→v32、v24→v25 升级后列消失数据完整、失败整步回滚可续跑 | `architecture.md §3`「`032_drop_agent_role.sql` 与 `025_drop_agent_role.sql`…删除 `agents.role` / `global_agents.role` 两列，其余列与数据不变」；`AGENTS §5-R6`「每步原子、失败整步回滚」 | `(a) 两库终态 schema 不含 agents.role / global_agents.role`；`(b) 源码不再读写 Agent role（限定表/对象；放行 session/node/actor/ARIA role）`；`(c) v31/v24 旧库升级后 role 列消失、其余数据完整、失败整步回滚可续跑` |
| tests/integration/architecture-doc.test.mjs | 是 | 文档守卫：`docs/engineering/architecture.md` 的三节标题与「SQL 只住 repo」句、TS/TSX 与 CSS 文件数、两库表/索引/触发器数、schema 版本（v34/v25）、action 路由数 11/52/63，逐项对源码、`schema.sql`、`migrator.js` 常量实测；并锁 `runner-poses.ts` 不得回来 | `AGENTS §2 db/verify.mjs`「改 schema 必须同步其表/索引/触发器计数」；`architecture.md §3`「24 表 · 39 索引 · 28 触发器／13 表 · 9 索引 · 22 触发器」；`architecture.md §4.3`（action 条数） | `S7 文档守卫：architecture 文件自身存在且含边界/模块地图/找改速查三节`；`S7 文档守卫：源码文件数与 schema 表/索引/触发器计数与实测一致；旧的关节坐标小人已退役`；`S7 文档守卫：schema 版本常量与文档一致（工作区 v32 / 全局 v25）`；`S7 文档守卫：action 路由数 11 / 52（合计 63）与 actions.ts 源码一致` |
| tests/integration/attention-flags.test.mjs | 部分（1/6 条） | 15 任务×4 节点时 `state()` 的 `db.prepare` 次数 ≤28（批量水合无 N+1；v34 起快照带运行诊断，固定多 4 条聚合查询）；其余 5 条是关注标记派生行为 | `AGENTS §5-R12`「状态批量查询走 repo 的批量水合，禁在循环里逐条查」 | `SQL 计数守卫：15 任务 × 4 节点，state() 仍固定查询数（无 N+1，<=25 次 prepare）` |
| tests/integration/automation.test.mjs | 部分（1/9 条） | 真实 SQLite 造 v1 老库→升到当前版本，断言 tasks 新列、v24 删 `agents.model`、旧表退役、新表存在、行保留、重开幂等；其余 8 条是行为（租约权限矩阵、outbox、piline_run、Agent 树、工具门禁、可达性） | `AGENTS §5-R6`「新增迁移三同步」；`architecture.md §3`「迁移」 | `v1 database migrates to the current schema once, keeps rows, and reopens cleanly` |
| tests/integration/collab-feedback.test.mjs | 否 | 行为测试：collab 节点最终卡 feedback 的流转（回就绪、派回原会话、带意见、不计返工、暂停追赶、rework/abort 被拒） | （行为依据）`runtime-protocol-v1.md` 角色表「人机协作 `collab`…人确认才完成」 | `collab feedback（无 rework 边）：节点回到就绪、派回原会话、带补充意见、不计返工；再次交付后 approve 完成`；`collab 最终卡不给打回与终止：rework / abort 被拒；feedback 必填；feedback 不适用于人工节点` |
| tests/integration/gate-generic.test.mjs | 否 | 行为测试：Task Note 键名规则、受阻原因只取结构化 escalate 通知、旧数据兜底、任意 Note 键不影响决策卡输入。注释「组装函数不读 Note 另有源码守卫」指别处的守卫，本文件不含 | 无成文依据（仅注释自述 2026-12-21 拍板；`architecture.md §2.6` 仅登记 `gateEvidence.ts` 为纯逻辑模块） | `② 受阻卡原因只取结构化 escalate 通知；含「受阻」二字的普通通知不命中；通知投影带 kind`；`④ 任意自定义 Note 键不改变决策卡：有/无任意键，受阻卡与重决策卡的数量、原因一致` |
| tests/integration/global-template-copy.test.mjs | 否 | 行为测试：全局模板→工作区实例化（复制/复用、会话模型随复制、真人节点解析、零落库失败、直接用共享 id 被拒）、发布校验、返工上限、导入拒绝危险 node key（运行时输入校验） | （行为依据）`architecture.md §1.2-5`「全局资产只读模板，实例化才落工作区」 | `复制模板到工作区（workflow/agent.instantiate）产生可编辑的工作区定义`；`真人指派节点复制模板：解析成工作区同名真人，不复制真人` |
| tests/integration/human-gate-rework.test.mjs | 否 | 行为测试：人工闸门 rework 沿人节点出边打回并计数、无返工边时报错；任务收口关闭/重开恢复 Agent 实例。是缺陷回归（2026-12-10 修）但锁的是业务流转，不是成文结构规则 | （行为依据）`automation-protocol.md`「校验…human 闸门、返工上限」 | `human gate: rework follows the rework edge drawn FROM the human node`；`human gate: rework without any rework edge still refuses instead of silently passing` |
| tests/integration/import-graph.test.mjs | 是 | 扫 `src/**` 相对 import 图：SCC=0；repo 不向上 import、core 不 import repo/domain/transport；`: any` ≤180、`as any` ≤26 棘轮 | `AGENTS §5-R4`「SQL 只在 repo/＋core/」；`architecture.md §1.2-2`「依赖单向、无环：core → repo → domain → transport」；`architecture.md §1.2-2`「依赖单向、无环…`: any` ≤180、`as any` ≤26，只降不升」；`AGENTS §1`「禁 `any` 兜底」 | `ST-01 src 相对 import 图无环（SCC>1 = 0）`；`ST-02 repo 不向上 import；core 不 import repo/domain/transport`；`ST-04 `: any` 棘轮 ≤180 且 `as any` ≤26（只降不升）` |
| tests/integration/m2-session-runtime.test.mjs | 否 | 行为测试：节点绑定会话后的实例化（同 Agent 两会话两实例、老工作流合并为 1、l1_owner/human 节点、已删 Agent 节点受阻留档）。注释「守卫流/反向探针」只是用例自证判别力 | （行为依据）`AGENTS §5-R14`「节点绑定的是会话（`node_assignments.session_key`）」 | `M2 核心：同 Agent 两会话 → 两实例两节点组；同会话两节点共享同实例；绑定互不串`；`M2 容错：指向已删 Agent 的节点任务能建、不可启动、受阻原因为人留档（不叫醒 L1）` |
| tests/integration/node-order.test.mjs | 否 | 行为测试：节点顺序按 `sort_order` 存取（工作区/全局两条路径）＋ v15→v16 迁移回填顺序正确；末尾 1 条断言顺带确认迁移后发布不可变触发器仍在 | （行为依据）`architecture.md §3`「发布版本行/节点/边/指派不可变触发器」 | `workspace graph: submitted [start,s1,s2,end] reads back in the same order`；`migration v15 -> v16 backfills sort_order on a published legacy graph` |
| tests/integration/output-layout.test.mjs | 是 | 任务提示词（L1/L2）、SOLO_NOTE 与 4 个工具自述必须含「Markdown／真实换行／分点」排版要求，缺一句即红（断言的是运行期文案契约，不是功能行为） | `docs/engineering/architecture.md` §1.3 守卫规则成文条款「output-layout」 | 任务提示词（L1/L2 共用）带输出排版硬要求，并点名 ask_user / note / notify_user / Task Note；直接对话 SOLO_NOTE 也带同样简版排版要求，且层序不变（项目 → Agent → 直接对话）；工具自述：piline_ask_user 的 title/detail/label/description 字段写明排版要求；工具自述：piline_note / piline_notify_user / piline_node_complete 的 description 与关键字段写明 Markdown + 真实换行 |
| tests/integration/pause-freeze.test.mjs | 否 | 暂停冻结的功能行为：暂停时 complete 不推进下游、claim 被拒、resolve 只记不派、恢复后追赶派活、打回超限、崩溃续做 | （行为规格）state-machine-rework.md §3.3「开新活的转移全部冻结」 | 暂停时 complete 不推进下游；恢复后追赶把前置已齐环节置就绪并派活；打回超限：环节标 blocked/failed，任务状态不变（paused 保持暂停），写 limitExceeded 事件 |
| tests/integration/rework-branch.test.mjs | 否 | 引擎打回分支语义的功能行为：打回人工节点进闸门、不自动重新就绪、无 flow 后继不许 approve | （行为规格）automation-protocol.md §4.3「human Node：blocked/human」 | ① 打回目标是人工节点：进入人工闸门（blocked/human、不就绪），人可 approve / rework；打回目标是机器节点时仍是就绪；③ 没有 flow 后继的人工节点：approve 被拒；rework 与 abort 可用；有 flow 后继的人工节点 approve 正常 |
| tests/integration/seed-guard.test.mjs | 部分（4/12 条） | 守卫部分扫 `db/*/seed.sql` 文本（旧体系禁词、只写 Agent 表、工作区恰 1 行真人 Boss、全局 0 行）、种子落库后的行数、v1 原型文件已删除；其余 8 条是「默认负责人兜底／导入导出」功能行为 | `docs/engineering/architecture.md` §1.3 守卫规则成文条款「seed-guard」；AGENTS §5-R13「真人恒为 human」（Boss 行） | 种子文件里不出现旧体系的词；工作区种子只有真人 Boss，全局种子（v20）为空；反向探针：种子副本里塞回一行旧 Agent 或一张旧图，守卫必须红；种子落库后：全局库零 Agent（v20 去真人）、没有任何图；工作区库只有真人 Boss；v1 单库原型（db/schema.sql、db/seed.sql、db/apply.mjs）已删除 |
| tests/integration/sql-boundary.test.mjs | 是 | 扫全部 `src/**/*.ts(x)`，`.prepare(` 只许出现在 `src/host/repo/**`、`src/host/core/**` | AGENTS §5-R4「SQL 只在 repo/＋core/…禁 .prepare(」；architecture.md §1.2-1「SQL 只住 repo」。用例里的 ST-05/06 标签在 5 份规范中查无出处 | ST-05/06 `.prepare(` 只出现在 src/host/repo/** 与 src/host/core/** |
| tests/integration/strict-ctx-sim.test.mjs | 是 | ① `plugin.js` 的 inject 声明含 connection/workspaceRegistry/subagents/agents/systemPrompt 且不含 userQuestions；② 严格 Proxy（读 ctx.root 即抛）下 6 条命令仍全部注册——锁 R1 事故 | AGENTS §5-R1「禁裸读 ctx.root…6 条斜杠命令注册失败」；§3「已删除…宿主提问控件（userQuestions）接线」 | plugin declares subagents/agents in inject and no longer needs userQuestions (B1 removed)；commands registration survives a strict ctx proxy that throws on ctx.root |
| tests/integration/task-table.test.mjs | 部分 | 守卫部分用真实 SQLite 钉结构：`SCHEMA_VERSION === 34`、`tasks.module` 列类型/NOT NULL/默认值、外键完整；其余是 module 字段、列配置、assigneeSessionId 的功能行为 | AGENTS §5-R6「三同步」＋§0/§2「工作区 v32」 | migration 011/012 upgrades to the current schema with the module default |
| tests/integration/global-template-start-checks.test.mjs | 否 | 功能行为：task.start/task.run/graph.publish 的技能存在性校验与 fail-closed、instantiate 两个 action 的接线（T024 已改名并改头注释，不再自称守卫） | （行为测试，不属守卫）tests/README.md integration/ 行 | task.start（面板同步入口）拦缺技能并点名：发布时技能齐，启动前被拿走；面板 action 接线：workflow/agent.instantiate 返回 state + result |
| tests/integration/tool-schema-items.test.mjs | 是 | ① 递归扫描全部已注册工具的 parameters，任何 `type:'array'` 必须带 `items`（锁 Gemini 400 INVALID_ARGUMENT 事故）；② `piline_workflow_update` 的 nodes/sessions/edges 元素定义与落库字段对齐，且 nodes 不再含 models | ① `docs/engineering/architecture.md` §1.3 守卫规则成文条款「tool-schema-items」；② AGENTS §5-R15「Agent 与节点上没有模型字段（v24 起已删列）」 | 全部工具的数组参数都声明 items（Gemini 入参校验兼容）；piline_workflow_update 的 nodes/edges 元素定义与 graph.save 落库字段对齐 |
| tests/integration/tools-scope.test.mjs | 部分（1/12 条） | 守卫部分扫已注册工具定义：16 个 Agent/Workflow 工具都声明 `scope` 枚举 `workspace/global` 与中文说明，且不存在 `*_global`／`shared_*` 第二套工具面；其余 11 条是 scope 全链路功能行为 | `docs/engineering/architecture.md` §1.3 守卫规则成文条款「tools-scope」；architecture.md §2 只写「transport/tools.ts（runtimeSpecs/scopedTools）」 | 16 个 Agent/Workflow 工具都声明了 scope 枚举与中文说明，且没有多出来的第二套全局工具 |
| tests/integration/wave0-regression.test.mjs | 部分（2/7 条） | 守卫部分：P0-3 扫工具注册表——只读工具必须 `write:false`、角色矩阵、不再注入 actionCards；P0-4a 锁「只读 action 不推 rev、不发 SSE」并核 READONLY 白名单登记。其余 P0-1/2/4b/5、P1-6 是 blockNode、terminate、SSE、.gitignore 等功能行为 | AGENTS §5-R2「只读 action 必须登记 READONLY_*_ACTIONS…每次刷新触发 SSE 风暴」；architecture.md §4「只读 action 不推 rev、不发 SSE」 | P0-3: all 10 read-only tools register with write:false, ['L0','L1'] tools allow L1, and actionCards is no longer bound (v0.4.0 B1 removed)；P0-4a: read-only HTTP actions do not bump revision or emit SSE frames; writes still do |
| tests/integration/wave1-core.test.mjs | 部分（2/9 条） | 守卫部分：`WorkspaceContext` 必须 `Object.isFrozen`；多工作区下巡检过期提问只写各自库（锁 R3 串库）。其余是 BoundedMap、ChangeBus、锁、旧库收养、返工派工、v17→v18 迁移修复的功能行为 | architecture.md §1.2-3「不可变 WorkspaceContext…多工作区并发不串库」；AGENTS §5-R3 | canonicalPath & StoreManager unify symlink aliases to one store and immutable context；multi-workspace sweepExpiredAsks expires overdue asks in non-active workspace A while svc.db points to B |
| tests/integration/wave2-architecture.test.mjs | 部分（3/5 条） | 守卫部分：① 跨 await 并发零串库；② `state()` 15 任务×4 节点 ≤28 次 prepare；⑤ 内嵌一条静态扫描 `tools.ts` 零 `.prepare(`（同一条用例另含技能查找与 nodeId 过滤行为）。③④ 是草稿差量保存、模板血缘的功能行为 | AGENTS §5-R12「禁在循环里逐条查」、R3、R4 | 1. Multi-workspace concurrency: interleaved B writes during A awaits never cross-contaminate DBs；2. state() batch query count guard: 15 tasks x 4 nodes stays <= 25 SQL prepares；5. Skill frontmatter-name lookup when dir differs + zero .prepare( in tools.ts + piline_task_get nodeId filter |
| tests/integration/workspace-prompt.test.mjs | 部分（2/11 条） | 守卫部分：真实库建库后 `SCHEMA_VERSION === 34`、`workspace_settings` 列齐且 STRICT；`db/verify.mjs` 在真 schema 上 ALL PASS、临时副本去掉该表必须红（门禁自身的反向探针）。其余是项目提示词读写、L0 角色闸、event() 回归的功能行为 | AGENTS §5-R6「schema.sql 终态＋migrator 版本常量＋db/verify.mjs 计数/探针」；§4「改守卫必须做反向探针」 | fresh database includes workspace_settings (v14) and SCHEMA_VERSION is 32；verify.mjs passes on the real schema and fails when workspace_settings is missing (reverse probe) |
| tests/unit/autoOpen.test.mjs | 否 | 侧栏自动打开纯逻辑的行为：会话判定、宽屏/展开组合、延迟与去重、有限重试、dispose 与竞态（文件头的「守卫」只是措辞） | 无（行为测试） | auto open: isPilineSession 认任务树里同会话 ID 的 L1/L2/solo 节点，以及工作区状态 agentChats 里的 solo 会话；auto open: 面板未 adopt 时 openTabIn 静默空转——按 retryMs 重试，切到 PiLine 页后才停 |
| tests/unit/decision-message.test.mjs | 部分（1/4 条） | 守卫部分读 `docs/i18n-dictionary-v1.json`：6 个新 toast 键 zh/en 成对非空、5 个旧「已完成」页键必须已删；其余 3 条是 `decisionSuccessToast` 纯函数输出 | AGENTS §5-R9「只走 i18n 字典，zh/en 成对」 | v0.5 成功提示：已在别处回答单独提示；新 toast 键齐备，旧「已完成」页专用键已删除 |
| tests/unit/diff-lines.test.mjs | 否 | `diffLines` 纯函数输出：增删行标记、计数自洽、超限退化 | 无（行为测试） | diff-lines: identical text is all equal and has zero counts；diff-lines: counts always match the marked lines |
| tests/unit/dispatch-text.test.mjs | 否 | `formatDispatchText` 纯函数输出：8 种类型标题行、一句人话、机器块 JSON 可往返、不打 undefined | 无（行为测试；runtime-protocol-v1.md 只规定「原因随 payload.rework 走」） | all 8 dispatch types: header + plain-language line + complete round-trippable machine block；ask.answered 把逐题答案放在人读得懂的区域，不只是藏在机器块里（Lead 补：这是 Agent 最需要据此行动的消息） |
| tests/unit/node-track.test.mjs | 否 | 跑道布局与状态着色纯函数：单元格、卡片布局、倾角、小人锚点、耗时格式；末条核状态词映射键 | 无（行为测试） | trackCardLayout: wide container splits evenly and every adjacent pair overlaps at least 20px；runnerAnchor (调整 41 缺陷守卫): ready 格算当前；无当前格时对准就绪/下一未完成/最后环节，不回退第一卡 |
| tests/unit/note-key.test.mjs | 部分（1/2 条） | 守卫部分扫源码：抽屉用 `isNoteKeyValid(k)`、Host 用 `noteKeyError(k)`，两处都不得残留 ASCII 键名正则（键名规则单一真身 `shared/note-key.ts`）；另一条是键名校验纯函数行为 | AGENTS §5-R5「契约…Host/Client 同源导入」；architecture.md §1.2-6「任何类型/常量不在 host/client 各写一份」 | 同源守卫：Host 与任务抽屉都引用 shared/note-key，客户端不得再写 ASCII 键名正则 |
| tests/unit/pipeline-layout.test.mjs | 否 | 流水线视图纯函数：拓扑列序、可选环节判定、列模板来源、任务落列、排序与默认选中 | 无（行为测试） | orderColumns: 按依赖拓扑排序，与给定顺序无关，跳过型分支仍保持主干顺序 1,2,3,4；taskColumnKey: 进行中 / 暂停中落在当前环节列（running → blocked → 待领取，与 taskCurrentNode 同口径） |
| tests/unit/runner-clips-assets.test.mjs | 是 | 守 `lib/` 生成物与 `assets/runner/*.svg`：零裸 HEX 色值、类名/keyframes/id 全带片段前缀、体积上限、与调度常数一致；扫 `RunnerClip.tsx`（仅 1 处 dangerouslySetInnerHTML、不写 innerHTML）、`NodeTrack.tsx`/`build.mjs`（旧关节小人已退役）、`tokens.css`/`tasks.css`（令牌值与旧样式删除）、生成器/共享清单/Client/Host 四处同步 | AGENTS §5-R10「样式只用 --pl-* 令牌，禁硬编码色值」；§2 scripts「gen-runner-clips.mjs…勿手改产物」；architecture.md §2「runner-assets.ts 唯一真身」。⑤⑥ 的源码写法条款无成文依据（仅注释自述） | runner clips ①: the inlined run loop is prefixed, token-coloured and has the expected frames/duration；runner clips ③: the six external clips match the shared manifest, disk assets, scheduler durations and the static-route whitelist；runner clips ④: every static clip class/keyframe/id is namespaced — no two clips share an identifier；runner clips ⑤: RunnerClip only injects clip bodies via dangerouslySetInnerHTML and hoists styles once；runner clips ⑥ (stage 2): NodeTrack renders RunnerClip, the legacy figure and its transition mapping are gone；runner clips ⑦ (stage 2 + 调整 7): container height token is 43px and the old joint-figure styles are gone 等 8 个 |
| tests/unit/skills-page-logic.test.mjs | 否 | 技能统计纯函数：来源归一、筛选与搜索、排序、引用清单剔除主人、来源计数 | 无（行为测试） | skills page: 来源归一——去重、只留合法代号、按 A/B/C/D 排序（多标签叠加 B+C+D）；skills page: 引用清单剔除主人——主人同时出现在 refs 里时被剔除，其余保持原顺序 |
| tests/unit/status-wordbook.test.mjs | 是 | 守状态词表与三处正本一致：词表键集＝枚举集；每个 i18n 键 zh/en 非空；任务/环节状态集＝`schema.sql` 的 CHECK 列；流转表＝设计方案 §3.2/§4.3；扫 `src/client`、`src/shared` 不得拿 todo/done 字面量比较、todo/done 只许在 `status.ts` 边界 | AGENTS §5-R9「zh/en 成对」、R5「枚举在 shared/status.ts」；state-machine-rework.md §3.2「流转」§4.3「转移」；architecture.md §1.2-6 | wordbook: label maps cover exactly the declared status sets；wordbook: every i18n key exists in zh and en with a non-empty value；wordbook: Task status set equals tasks.status CHECK in schema.sql；wordbook: transition tables only use legal states and match the design tables；wordbook: the six known status-word deviations no longer exist；wordbook: legacy boundary maps Host view names to enum values and is the only place that knows todo/done |
| tests/client/unified-text-render.test.mjs | 是 | 统一渲染入口守卫：展示任务描述/Note 值/请求与事件正文/选项/受阻原因的组件必须经 renderMarkdown 或统一入口组件；附录 A 冻结的 7 个 B 类锚点必须接线（T024） | `architecture.md §1.3`「uniform-text-render（T024）」；契约附录 A（L1 冻结） | `uniform-text-render：附录 A 冻结的 B 类锚点全部接线到位`；`引用用户文本字段的源文件必须走 renderMarkdown 或统一入口组件` |
| tests/unit/task-filter.test.mjs | 否 | 任务筛选纯函数：状态多选、未完成快捷项、聚焦、偏好迁移；末条核已删导出不复存在（属重构收口的行为断言，非成文规则） | 无（行为测试） | status multi-select: checked statuses pass, unchecked are hidden; full selection filters nothing；removed zen/focus exports are gone |
| tests/unit/task-groups.test.mjs | 否 | 任务分组排序纯函数：按 graphId 分组、组内 rank、组间受阻优先、不改输入 | 无（行为测试） | taskRank: human-blocked < any-blocked < running < not_started < rest; legacy status names map through taskStatusOf；grouping: by graphId with ungrouped fallback; missing graphName uses the injected label |
| tests/unit/task-list-prefs.test.mjs | 否 | 手风琴偏好、负责人会话解析、归档标记纯函数 | 无（行为测试） | accordion prefs: legacy tasks array keeps its first entry as openTaskId, junk collapses all；ownerSessionIdOf: task l1SessionId wins, otherwise the task owner / L1 instance session is used |

## 附录 D · T023 追记（2026-12-22，技术债重构；只追加，不改 T017 盘点表）

`gates.yaml` 未改；以下守卫都落在 `tests` 门禁内，均经 Geeson 逐条确认（T023-3 / T023-5 / T023-6），反向探针日志见 `.piline/tasks/261222-T023/evidence/`。

| 守卫 | 文件 | 守什么 | 依据 | 探针 |
|---|---|---|---|---|
| M1 | `tests/integration/import-graph.test.mjs` ST-07 | `src/host/domain/**` 不引入 `node:child_process`、不调用 `spawn` / `spawnSync` | `AGENTS §2` domain 行；`architecture.md §1.1` | `evidence/p2/reverse-probe-M1-M2.log` |
| M2 | 同上 ST-02 扩规则 | `src/host/platform/**` 不 import `repo/`、`domain/`、`transport/` 与 host 根模块 | `architecture.md §1.1` 平台适配行 | 同上 |
| M3 | `tests/integration/architecture-doc.test.mjs` | 源文件数桩 107 → 108（数值同步，非放宽） | 同文件既有口径 | 既有 |
| M4 | `tests/client/workspace-files-menu.test.mjs` | 右键菜单 7 条现状行为锁（真实挂载，Chromium 缺席即沿用夹具 skip 规则） | TD-T019-01；R16 | `evidence/p1/reverse-probe-escape.log` |
| M5 | `tests/client/r16-outside-close-guard.test.mjs` | `src/client/**` 无字面量 `addEventListener('click'` 自写点外关闭；豁免 `bridge/resource.tsx`（Markdown 链接捕获委托，T023-6 批准） | `AGENTS §5-R16` | `evidence/p4/reverse-probe-m5-m6.log` |
| M6 | `tests/integration/import-graph.test.mjs` ST-04 | `: any` 棘轮 180 → 148、`as any` 26 → 23（只收紧） | `AGENTS §1` 禁 `any` 兜底 | 同上 |
| M7 | 删 `tests/unit/canvas-orientation.test.mjs`、`task-drawer-core` 的 `#208` | 随死导出 `taskFlowLayout` 删除 6 条只测它的用例 | TD-T018-02 | 删后 grep 0 残留 |
| M8 | `tests/client/primitives-live-rules.test.mjs` | `primitives.css` 中 `.pl-button:disabled`、`.pl-ctxmenu button`、`.pl-ctxmenu button:hover` 三条活规则存在 | TD-T018-01 | `evidence/p3/reverse-probe-m8.log` |

附录 C 的 `import-graph.test.mjs` 行仍写 `≤180 / ≤26`，是 T017 盘点时点的读数；现值以本附录 M6 为准。
