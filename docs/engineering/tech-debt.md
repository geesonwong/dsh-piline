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

## TD-T017-02 · 多条存量守卫的规则没有成文依据，只在测试注释里自述

- **发现于**：T017 · R3 存量守卫盘点 · 2026-12-22
- **位置**：`tests/client/`、`tests/integration/`、`tests/unit/` · 下列测试文件的头注释
- **现象**：盘点 34 个含守卫的文件里，下列文件的**核心规则**在 `AGENTS.md`、`docs/engineering/architecture.md`、`runtime-protocol-v1.md` 中查不到条款：`hooks-order`（React #300）、`autoOpen-bundle`（标签 id/kind 同源）、`decision-markdown`（决策卡必走 renderMarkdown）、`inbox-blocked-card`（界面不绑定工作流数据）、`task-start-bridge`（`runTask` 直达 `task.run`）、`output-layout`（提示词与工具自述必带排版要求）、`tool-schema-items` 的数组参数必带 `items`、`seed-guard`（种子清理口径）、`tools-scope`（scope 枚举与中文说明）、`failure-visibility` 的 ST-12。
- **影响**：规则只住在测试里；测试被删或改时无人能判断是否违背成文规范，`kit-gate`「先有规则依据再加门禁」无从核对。
- **证据**：`docs/engineering/gates.md` 附录 C 依据列中写「无成文依据（仅注释自述）」的行；逐条复核方法：在 `AGENTS.md` 与 `docs/engineering/` 下检索该规则关键词。
- **建议**：另立任务把这些规则补进 `AGENTS.md` §5 或 `architecture.md` §1.1（文档改动，不动测试）。
- **状态**：待评估

## TD-T017-03 · architecture.md 的自动守卫清单不全

- **发现于**：T017 · R3 存量守卫盘点 · 2026-12-22
- **位置**：`docs/engineering/architecture.md:22-28` · 「自动守卫」清单
- **现象**：清单只列 6 个测试文件；盘点出含守卫的文件有 34 个（是 17＋部分 17）。不在清单里的有 `architecture-doc`、`agent-role-removal`、`typography`、`status-wordbook`、`runner-clips-assets`、`strict-ctx-sim`、`tool-schema-items`、`attention-flags` 等。
- **影响**：读者按清单找「哪条红线由谁守」会漏；清单与实际不符。
- **证据**：`grep -n '自动守卫' docs/engineering/architecture.md` 后逐行数文件名（6 个）；对照 `docs/engineering/gates.md` 附录 C。
- **建议**：另立文档任务把清单改为指向 `gates.md` 附录 C 的目录级指针，避免两处维护（`architecture.md` §1.1 不在 T017 写域）。
- **状态**：待评估

## TD-T017-04 · 测试文件名与头注释自称「守卫」但实为行为测试

- **发现于**：T017 · R3 存量守卫盘点 · 2026-12-22
- **位置**：`tests/integration/template-guard.test.mjs`（文件头自称「源级守卫②」「产物文案⑤」，全文 5 条都是运行时功能行为）；另 28 个文件头注释里的「守卫」只是措辞
- **现象**：按名字或注释找守卫会找到行为测试；真正的守卫反而不在名字里（如 `architecture-doc`、`import-graph`）。
- **影响**：守卫清单无法按命名检索，只能靠盘点。
- **证据**：`docs/engineering/gates.md` 附录 C 结论为「否」的 28 行。
- **建议**：改名动测试文件，不在 T017 写域；可与 TD-T017-01 的改名任务合并处理。
- **状态**：待评估

## TD-T017-05 · typography 守卫头注释引用的排版规范文档不存在

- **发现于**：T017 · R3 P4 施工 · 2026-12-22
- **位置**：`tests/client/typography.test.mjs:1` · 文件头注释
- **现象**：头注释写「排版守卫（`docs/typography-spec-v1.md` §4.5，2026-12-07）」，但该文档在仓里不存在；守卫依据的实际文档是 `AGENTS.md` §5-R10 与 `docs/specs/DESIGN.md` §2。
- **影响**：按注释去找规范会落空；守卫的规则出处只能靠注释自述（与 TD-T017-02 同类）。
- **证据**：`sed -n 1p tests/client/typography.test.mjs` 含 `docs/typography-spec-v1.md`；`ls docs/typography-spec-v1.md` → `No such file or directory`；`grep -rn 'typography-spec-v1' docs AGENTS.md README.md` → 0 命中。
- **建议**：改测试文件头注释的指针（动测试文件，不在 T017 写域），可与 TD-T017-01、TD-T017-04 合并处理。
- **状态**：待评估

## TD-T020-01 · 链接打开的宿主逻辑落在域层并带系统调用副作用

- **发现于**：T020 · S4 共同验收 · 2026-12-22
- **位置**：`src/host/domain/skills-config.ts` · `openLinkDomain`、`openWithSystemDefault`（`node:child_process` 的 `spawnSync`）
- **现象**：Markdown 链接打开的宿主判定与系统调用写在 Skills 配置的域模块里；域层出现 `child_process` 系统副作用，且与 Skills 配置无关。
- **影响**：与 `docs/engineering/architecture.md`「domain 只调 repo」的分层口径不符；链接逻辑藏在无关模块，后续维护与测试定位成本高。不违 `AGENTS.md` §5 红线（无 `.prepare(`，门禁绿）。
- **证据**：`git show 2040be0 -- src/host/domain/skills-config.ts`；`grep -n 'child_process\|openLinkDomain' src/host/domain/skills-config.ts`。
- **建议**：另立重构卡把链接打开迁到独立模块并下沉系统调用；S3 说明原因是源文件数守卫写死 106（`tests/integration/architecture-doc.test.mjs`），迁移时要同步该计数。
- **状态**：待评估

## TD-T020-02 · 字典总数写死在 5 个测试文件，每新增一键要同步十余条断言

- **发现于**：T020 · S3 M1 与 S4 小修 · 2026-12-22
- **位置**：`tests/client/agent-tree-row-ui.test.mjs`、`task-page-card-layout.test.mjs`、`task-page-card-state.test.mjs`、`task-page-list-dock.test.mjs`（`assert.equal(dict.meta.totals.*, 1060)` 共 10 条）；`tests/client/task-list-page.test.mjs`（新增键清单）
- **现象**：同一个事实「字典键总数」被重复写死；T020 两次改字典（1059、1060）都要改这 5 个文件。
- **影响**：加文案必改测试，且容易漏（S2 盘点只列出 2 个文件，S3 实测要改 5 个）。
- **证据**：`git grep -n "1060" -- tests/`；契约 `.piline/tasks/261222-T020/验收/T020.md` 补正记录（2026-12-22 G1 清单由 2 个文件补全到 5 个）。
- **建议**：保留一处定稿值断言，其余改为「与 `meta.totals` 和实测键数一致」的相对断言；改动须单独一笔并做反向探针，不在 T020 范围。
- **状态**：待评估

## TD-T020-03 · 两份测试用文件 URL 反推仓根，路径含非 ASCII 字符时直接报文件不存在

- **发现于**：T020 · S4 隔离探针 · 2026-12-22
- **位置**：`tests/client/task-list-page.test.mjs`、`tests/integration/architecture-doc.test.mjs`
- **现象**：在路径含中文的目录（`.piline/tasks/261222-T020/日志/probe-src`）下运行时，两份测试报 `ENOENT … %E6%97%A5%E5%BF%97/probe-src/docs/…`；换到纯 ASCII 路径 `/tmp/t020-probe-src` 后通过。
- **影响**：仓目录路径一旦含中文或空格，这两份守卫失效并误报「文件不存在」，看起来像文档被删。
- **证据**：`.piline/tasks/261222-T020/日志/s4-guards-baseline.log` 首次运行（中文路径，`fail 2`，两处 `ENOENT … %E6%97%A5%E5%BF%97`）；同日志后续 ASCII 路径 `89 pass / 0 fail`。
- **建议**：反推仓根时对路径做 `decodeURIComponent`（或改用 `fileURLToPath` 后再解码），不在 T020 范围。
- **状态**：待评估
