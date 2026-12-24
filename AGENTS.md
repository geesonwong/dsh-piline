# AGENTS.md · dsh-piline 开发指南

> **读者**：接手本仓的 Agent。**目标**：3 分钟内知道这是什么、改哪里、怎么验、踩什么会炸。
> **本文件只写入口与硬约束**；分层架构全景、双库（<!-- gen:versions:start -->工作区 v34 / 全局 v25<!-- gen:versions:end -->）数据模型、<!-- gen:tools:start -->48<!-- gen:tools:end --> 个工具清单与完整「改什么去哪里」速查表见 **[docs/engineering/architecture.md](docs/engineering/architecture.md)**，不在此复述。
> **书写规范**：祈使句 ＋ 判据 ＋ 表格。不写解释、举例、沿革、辩解。

---

## §0 仓库定位

| 项 | 事实 |
|---|---|
| 是什么 | **PiLine 的 DSH 插件**（DeepSeek Harness 插件）。任务编排、工作流、Agent、Skill 与人工闸门，全部跑在本机 SQLite。 |
| 不是什么 | 不是 PiLine 产品主仓（`/Volumes/WorkSpace/CodeProjects/piline`，Python/Vue/PostgreSQL）。**本仓无 Alembic、无 PG、无 Vue**。 |
| 与主仓关系 | 主仓的研发宪法（角色、任务流水线、验收门禁）管**主仓**；本仓只承接其中的提交纪律与门禁思想，不复述角色体系。 |
| 语言 | TypeScript（Host ESM ＋ Client 单文件 Bundle）、SQLite（<!-- gen:versions:start -->工作区 v34 / 全局 v25<!-- gen:versions:end -->）、React（宿主提供的 React，不自带）。 |
| 运行时 | Node.js ≥ 22.5（依赖内置 `node:sqlite`）；DSH `>=0.2.2-rc.5`（已在 0.3.0-alpha.1、0.3.0-rc.4 上运行）。 |
| 数据位置 | 全局库 `<DSH profile>/.piline/db/global.db`；工作区库 `<工作区>/.piline/db/piline.db`。 |

---

## §1 技术栈与构建真相

| 事实 | 说明 |
|---|---|
| 类型系统 | 全仓 `tsconfig.json` **`strict: true`**，<!-- gen:src-ts:start -->119<!-- gen:src-ts:end --> 个 TS/TSX 源文件 0 error（另有 <!-- gen:src-css:start -->6<!-- gen:src-css:end --> 份 CSS）。禁 `any` 兜底、禁 `@ts-ignore`（确需时须在提交说明写明理由）。 |
| 构建 | `node scripts/build.mjs`：清空重建 `lib/`。逐文件编译 `src/shared/**`、`src/host/**`、`src/entry.ts` → `lib/index.js`；用 `single-host-react` 插件打包 `src/client/index.tsx` → `lib/client.js`。 |
| 前端形态 | **Classic JSX**（非 automatic runtime）。全包只允许 **1 次 `require('react')`**，由构建插件保证；新增组件一律 `import React from 'react'` 走同一入口。 |
| CSS | 6 份独立 CSS（`tokens / primitives / tasks / workflow / agents-skills / settings-gate`），由构建脚本以 text loader 内联。禁新增第 7 份全局样式表。 |
| i18n | 唯一字典正本 `docs/i18n-dictionary-v1.json`，前端**直引**（构建期内联），禁复制副本。 |
| 产物 | `lib/` **不入库**（gitignored，磁盘保留）。改源码后必须 `node scripts/build.mjs` 重建，commit 档门禁 `lib-fresh` 会拦住没重建的提交；拉取本变更后先构建一次才有 `lib/`；`prepack` 仍会自动构建。 |
| **让改动生效（热重载，不重启）** | 本仓以 `link:` 装在 DSH `web` profile，改完**默认热重载**，禁动辄重启宿主。判据与步骤：① `node scripts/build.mjs`；② 用 `plugin_manager` 的 `set_plugin` 把插件**关→开**，`target` 必须是 `list_plugins` 给的精确 entryId **`include:piline`**（用包名 `dsh-piline` 报 `unknown-plugin`）；③ 两次都须返回 `application: "applied"`、`warnings: []`，且宿主进程号不变（`launchctl print gui/$(id -u)/nl.geeson.dsh-web-host`）。**核对时 `/api/piline/state` 必须带 `sessionId`**（取该工作区里的会话），否则会解析到别的工作区。**命令类改动只在会话开始时发现**：要**新开一个会话**才看得到，在重载前已打开的会话里看不到——这不是失败。**改 Client 也需热重载后才对新刷新的页面生效**：客户端包按 `rev` 组合下发，只刷新页面取回的还是旧包。**不要**为了热重载把 `link:` 改成拷贝安装，`link:` 本身就能热重载。仍须重启的只有：改 `~/.dsh/AGENTS.md` 读副本、profile 组合之外的东西、或热重载没返回 `applied`。完整做法与事故记录见系统 skill `gs-dsh-restart`；Agent 在沙箱内重启的授权与命令见 `~/.agents/MACHINE.md`「DSH 宿主」。 |
| 依赖 | 运行时零第三方依赖（仅 `node:` 内置 ＋ 宿主注入）；新增任何 npm 依赖须先说明理由与体积影响。 |

---

## §2 目录地图

| 路径 | 职责 | 硬约束 |
|---|---|---|
| `src/shared/` | 双端契约：`contracts.ts`（类型/常量/只读 action 白名单）、`wf-validate.ts`（工作流校验）、`owned-skills.ts` | 双端唯一真身，**禁在 Host 或 Client 各写一份** |
| `src/host/core/` | 底座：`store-manager`（不可变 `WorkspaceContext`）、`db`、`migrator`、`change-bus`、`lock`、`paths`、`errors` | 只被上层依赖；**禁 import repo/domain/transport**；允许 `.prepare(`（底座豁免） |
| `src/host/repo/` | 数据访问（5 个模块：4 聚合根 `design/execution/session/collab-repo.ts` + `sql-types.ts`）。**SQL 只许出现在 repo/ 与 core/（db/migrator/store-manager 三件底座）** | 入参一律 `WorkspaceContext`，禁全局可变状态 |
| `src/host/domain/` | 业务规则：任务域 `task-fields` / `task-prompts` / `task-skills` / `node-advance` / `task-lifecycle` / `task-actions`（`task-engine` 仅为聚合门面）、`workflow`、`agent`、`session`、`interaction`、`state`、`skills-config` | 不写 SQL，只调 repo |
| `src/host/platform/` | 平台适配：宿主机器的系统调用（当前只有 `open-with-system.ts`「用系统默认程序打开」，全 host 唯一引入 `node:child_process` 的地方） | 只依赖 `core/`；**禁 import repo/domain/transport 与根模块**；禁写 `.prepare(`；不含业务判定 |
| `src/host/transport/` | 接入层：`tools.ts`（<!-- gen:tools:start -->48<!-- gen:tools:end --> 个原生工具）、`actions.ts`（HTTP action 路由）、`routes.ts`、`commands.ts`（斜杠命令） | **禁写 `.prepare(`**；只做参数解析与委托 |
| `src/host/service.ts` | 组合根 ＋ 薄门面（<!-- gen:service-lines:start -->235<!-- gen:service-lines:end --> 行）。宿主只认它 | 只做装配与委托，禁写业务逻辑 |
| `src/host/*.ts`（根） | 组合根 plugin/service、调度 dispatch、提示注入 prompt-section、协议 skills + 2 个 1 行 re-export（routes/tools） | 新业务逻辑不要加到根；新模块直接进分层目录 |
| `src/client/` | `index.tsx`（<!-- gen:client-entry-lines:start -->113<!-- gen:client-entry-lines:end --> 行入口）＋ `features/`（tasks/workflows/agents/skills/settings/gate/shells）＋ `components/`（公共组件）＋ `store/`（api、状态缓存、SSE）＋ `bridge/`（宿主桥）＋ `styles/` | 一域一目录；跨域复用上提 `components/` |
| `db/global/`、`db/workspace/` | `schema.sql`（终态）＋ 编号增量迁移（`019_*`…`034_*`；工作区最新 `034_clone_agent_merge.sql`（v34，纯数据迁移；最近一次结构变更为 `032_drop_agent_role.sql`（v32）），全局最新 `025_drop_agent_role.sql`（v25）；会话表见 `021_graph_sessions.sql`，会话默认模型见 `024_session_model.sql`，实例模型见 `025_instance_model.sql`，提问成组见 `026_ask_batches.sql`） | 新增迁移必须同步三处，见 §5-R6 |
| `db/verify.mjs` | 五维数据库不变量门禁 | 改 schema 必须同步其表/索引/触发器计数与 EQP 探针 |
| `scripts/` | `build.mjs`、`gen-file-icons.mjs`、`gen-runner-clips.mjs`（墨笔小人素材 → `src/client/runner-clips.ts` + `assets/runner/*.svg`，勿手改产物）、`export-presets.mjs`、`arch-metrics.mjs` | — |
| `tests/` | 全量测试文件（`tests/*/*.test.mjs`）按 `unit/`（纯函数）、`protocol/`（RP 验收）、`integration/`（真实 SQLite）、`client/`（前端与产物守卫）分类 ＋ `fixtures/` 夹具 | 跑的是 `lib/` 产物，**必须在 build 之后**；约定见 `tests/README.md` |
| `docs/` | 长期文档根（布局遵循 `kit-docs`）：`README.md` 文档地图、`decisions.md` 全局重要决策（只追加）、`product/`（`backlog-pool.md` 需求池、`detail.md` 功能与归属 Skill 说明、`releases/vX.Y.Z.md` 版本文档与发布纪实）、`specs/`（已启用（T017）：`DESIGN.md` 设计宪法、`ia/_SITE-IA.md` 入口索引、`pages/*.card.md` 页面卡）、`engineering/`（`architecture.md` 架构通读、`tech-debt.md` 技术债台账、`automation-protocol.md` 自动化控制面、`runtime-protocol-v1.md` 运行时协议、`repo-layout.md` 目录正典、`gates.md` 门禁全表、`design/<主题>.md` 专题设计方案目录）、`quality/reports/<任务号>.md`（任务整体报告）；`i18n-dictionary-v1.json` 为运行期文案正本保留在 docs 根 | 根目录禁新增过程性/历史性文档；设计稿只进 `docs/engineering/design/`；关于这些文件的书写规范，要参考 `kit-docs` 这个 skill |

---

## §3 修改路径速查（高频 8 条）

完整速查表（含每条必跑验证命令）见 [docs/engineering/architecture.md §5](docs/engineering/architecture.md)。

| 需求 | 改哪里（按顺序） |
|---|---|
| 新增任务字段 | ① `db/workspace/schema.sql` ＋ 新迁移 `db/workspace/03N_*.sql` ＋ `core/migrator.ts` 版本常量 ② `shared/contracts.ts` 的 `TaskView` ＋ `repo/execution-repo.ts` 水合 ③ `domain/task-fields.ts` 的 `pickTaskPatch` |
| 新增原生 Tool | ① `domain/*.ts` 实现方法（收 `WorkspaceContext`）② `service.ts` 加薄委托 ③ `transport/tools.ts` 声明（禁写 SQL） |
| 新增 HTTP 路由 / Action | ① `transport/actions.ts` 登记（`WORKSPACE` 或 `GLOBAL`）② **只读**的必须在 `shared/contracts.ts` 的 `READONLY_*_ACTIONS` 登记 ③ 前端用 `queryAction` / `postAction` |
| 新增数据库迁移 | ① `db/{global,workspace}/schema.sql` 更新终态 ② 新增 `03N_<name>.sql` ③ `core/migrator.ts` 版本常量 ＋ `db/verify.mjs` 计数与探针 |
| 新增前端页面 / 弹窗 | ① `features/<域>/` 建组件 ② `features/shells/WorkspacePanel.tsx` 或 `GlobalPanel.tsx` 挂载 ③ 样式进对应 CSS、文案进 i18n 字典 |
| 改主题 / 字号 / 间距 | 只改 `styles/tokens.css`（`--pl-*` 令牌）；业务域微调进对应 CSS。受 `tests/client/typography.test.mjs` 守卫 |
| 改双语文案 | 只改 `docs/i18n-dictionary-v1.json`（`zh`/`en` 成对），前端 `tr('key', vars)` 引用 |
| 改工作流校验 | `shared/wf-validate.ts`（双端共用）；前端即时标红在 `features/workflows/useWorkflowDraft.tsx` |

> **已删除的聊天侧闸门能力（v0.4.0，2026-12-13 Geeson 拍板，B1 不再开发，勿擅自恢复）**：输入框上方的闸门提示条、`piline_gate` Action Card、`piline_human_card` 工具与宿主提问控件（`userQuestions`）接线。人工裁决只走插件页「待决策」卡片；提问走「回复正文清单 + 本会话作答」。

> **已关闭的界面入口（v0.3.0，2026-12-12 Geeson 拍板，勿擅自恢复）**：设置页「项目提示词」分区、Agent 编辑与环节编辑的「模型」、Agent 列表的「新建真人」、真人的删除按钮。相关实现、字典键、数据字段与 Host 接口全部保留，只关界面入口；恢复须 Geeson 拍板。

---

## §4 四道门禁（提交钩子跑 commit 档，合入点跑全量）

```sh
npm run gate   # = node gates/run.mjs --tier push：按登记顺序跑全量（commit 档 + push 档），失败即停
```

- **唯一登记源与运行器**：四道门禁（类型检查 → 构建 → 全量测试 → 双库不变量）与门禁自检登记在 `gates/gates.yaml`，只由 `node gates/run.mjs` 执行；定向跑法、提交钩子、读数口径与存量守卫清单见 [docs/engineering/gates.md](docs/engineering/gates.md)。
- **提交钩子只跑 commit 档秒级门禁**：`typecheck`、`gates-selftest`（仅 `gates/**`）、`lib-fresh`（仅构建输入面）、`repo-shape`、`docs-links`；`build`／`tests`／`db-verify` 是 push 档，**合入集成分支前（收口环节）必须跑 `npm run gate` 全量**，红不合入。改源码必须先 `node scripts/build.mjs` 重建（R11），没重建的提交会被 `lib-fresh` 拦住。
- **顺序不可颠倒**：测试与数据库门禁读 `lib/` 产物，未 build 的结果无效；运行器按登记顺序执行。
- **失败即停**：禁止用放宽判据、跳过用例、注释守卫换取绿灯；只允许「声明依赖 / 提高判据精度 / 修正判据对象」。
- **改守卫必须做反向探针**：注入一处故意违规，确认守卫抓红，还原后复绿，再提交。

---

## §5 硬红线（踩了必炸，均有事故先例）

| # | 红线 | 事故形态 |
|---|---|---|
| R1 | 宿主 `ctx` 是**严格 Proxy**：取 `root` 一律 `safeGet('root')`，禁裸读 `ctx.root` | 裸读抛错，6 条斜杠命令在严格上下文下全部注册失败 |
| R2 | **只读 action 必须登记** `READONLY_*_ACTIONS`，且响应走只读通道 | 查询被当写操作推 `rev`，每次刷新触发 SSE 全量重载风暴 |
| R3 | 跨 `await` 的库访问只认 `WorkspaceContext`，禁 `this.ws`、禁模块级可变状态 | 多工作区并发时 A 工作区的请求读写 B 工作区的库（串库） |
| R4 | SQL 只在 `repo/` ＋ `core/` 三件底座（db.ts/migrator.ts/store-manager.ts）；domain/transport/service/dispatch/prompt-section 禁 `.prepare(` | 绕过 `WorkspaceContext`，重新引入串库与 N+1 |
| R5 | 契约与枚举在 `src/shared/contracts.ts`、`status.ts`，action 入参规格在 `src/shared/action-contracts.ts`，Host/Client 同源导入 | 双端各写一份，字段漂移且类型检查不报 |
| R6 | 新增迁移**三同步**：`schema.sql` 终态 ＋ `migrator.ts` 版本常量 ＋ `db/verify.mjs` 计数/探针；每步原子、失败整步回滚 | 迁移链断裂、verify 计数漂移、老库升级卡死 |
| R7 | 浮层必须经 `overlays` 且**只有真实内容**；空 Fragment 禁挂载 | 空 div 撑满 100vw×100vh 的透明遮罩，整个 DSH 页面无法点击 |
| R8 | `require('react')` 全包只许 1 次；组件写 Classic JSX | 重复引入导致宿主 React 实例分裂，hooks 报错 |
| R9 | 用户可见文案只走 i18n 字典，`zh`/`en` 成对；界面统一写 `Skill`/`Skills`，禁中文「技能」 | 字典缺键显示原始 key；中英错位 |
| R10 | 样式只用 `--pl-*` 令牌，禁硬编码色值与字号 | 主题切换失效、排版守卫抓红 |
| R11 | `lib/` 是不入库的本地构建产物（gitignored，磁盘保留）：改源码必须重建（`lib-fresh` 门禁拦住没重建的提交），禁手改 `lib/`；拉取/合并本变更后先构建一次才有 `lib/` | 装到 DSH 里跑旧代码或压根没有 lib/ |
| R12 | 状态批量查询走 `repo` 的批量水合，禁在循环里逐条查 | `state()` 退化为约 1000 次 SQL 的 N+1 |
| R13 | Agent 的 `name` 就是 **Slug ID**（`^[a-z0-9_]{1,48}$`），创建后不可变；真人恒为 `human` | 改名会让模板判重、配置镜像与历史归因全部错位；Host 侧 `save` 已忽略 name，禁在 UI 另开改名入口 |
| R14 | 节点绑定的是**会话**（`node_assignments.session_key`），不是 Agent；会话 key 版本内唯一、不可随意改；`l1` 会话固定存在、不可删；保存必须带 `sessions`，否则 Host 会按指派自动重生成并覆盖自定义会话 | 会话错位会让同 Agent 多会话并行、运行时实例化与历史归因全部失真 |
| R15 | **模型属于会话**：工作流默认模型在 `graph_sessions.model`，任务实例化覆盖模型在 `agent_sessions.model`（均单值 `provider/model`，空 = 沿用宿主默认；运行时须成对拆分 `provider` 与 `model`）；Agent 与节点上**没有**模型字段（v24 起已删列） | 把模型挂回 Agent/节点会让同 Agent 多会话无法各配模型，且与运行时取模型的会话口径冲突 |
| R16 | **前端公共交互单点（T015）**：点外关闭只用 `piline-store.tsx` 的 `useOutsideClose`，尺寸/ResizeObserver 回退只用 `useResize`，外部 store 订阅只用 `useStoreSync`；会话 key 只用 `shared/contracts.ts` 的 `sessionKeyOf` | 再写一份 `addEventListener(...contains)` / `typeof ResizeObserver` / `listeners.add+force` / 自算 key，重复实现与漂移回来了 |

---

## §6 文档索引

| 内容 | 位置 |
|---|---|
| 长期文档地图、全局重要决策、需求池 | [docs/README.md](docs/README.md)、[docs/decisions.md](docs/decisions.md)、[docs/product/backlog-pool.md](docs/product/backlog-pool.md) |
| 分层架构全景、双库（<!-- gen:versions:start -->工作区 v34 / 全局 v25<!-- gen:versions:end -->）数据模型、Host 四层与 Client 组件体系、**完整修改速查表** | [docs/engineering/architecture.md](docs/engineering/architecture.md) |
| 归属 Skill、模板复制与四来源统计 | [docs/product/detail.md](docs/product/detail.md) |
| 版本文档与发布纪实（一版一份） | `docs/product/releases/` |
| 自动化控制面与派发协议 | [docs/engineering/automation-protocol.md](docs/engineering/automation-protocol.md) |
| 运行时协作协议 RP v1 | [docs/engineering/runtime-protocol-v1.md](docs/engineering/runtime-protocol-v1.md) |
| 技术债台账、任务整体报告 | [docs/engineering/tech-debt.md](docs/engineering/tech-debt.md)、`docs/quality/reports/<任务号>.md` |
| 设计方案（按题） | `docs/engineering/design/*.md` |
| 目录正典、门禁全表 | `docs/engineering/repo-layout.md`、`docs/engineering/gates.md` |
| 设计宪法（值真源 `src/client/styles/tokens.css`） | [docs/specs/DESIGN.md](docs/specs/DESIGN.md) |
| 入口索引（面板、斜杠命令、HTTP 路由 → 文件） | [docs/specs/ia/_SITE-IA.md](docs/specs/ia/_SITE-IA.md) |
| 双语文案正本 | [docs/i18n-dictionary-v1.json](docs/i18n-dictionary-v1.json) |
| 面向用户的功能说明与安装用法 | [README.md](README.md) |

---

## §7 提交与分支

- 提交形态：`git commit -m "…" -- <pathspec>`。**禁** `git add -A`、`commit -a`、裸 `commit`、`stash`、`reset`、`rebase`。
- 追加型文档（`.gitattributes` 设 `merge=union` 的：`docs/decisions.md`、`docs/engineering/tech-debt.md`）合并时自动并集；驱动依赖本机配置 `git config merge.union.driver union`（不随仓库走），新检出先跑 `npm run setup`。
- 一个提交只做一件事；提交说明首行写 `type(scope): 结论`（`feat` / `fix` / `refactor` / `test` / `docs` / `chore`）。
- 提交前必须四道门禁全绿；提交说明里写清「动了哪一层、门禁读数」。
- 推送、合主干、改版本号、打标签：需 Geeson 明确文字授权。
- 分支：`main` 为发布线；功能与重构在 `refactor/*` 或 `feat/*` 上做，合入用 `--no-ff` 保留阶段语义。

---

## §8 打包与发布

| 步 | 动作 | 命令 / 判据 |
|---|---|---|
| 1 | 定版本 | 改 `package.json` 的 `version`；**需 Geeson 文字授权** |
| 2 | 过门禁 | §4 四道全绿（测试读 `lib/`，必须先 build） |
| 3 | 打包 | `pnpm pack`（`prepack` 钩子自动重建 `lib/`）→ `dsh-piline-<ver>.tgz` |
| 4 | 本地装 | `dsh plugin add ./dsh-piline-<ver>.tgz --profile web`；或 GUI「插件 → 添加插件」选本目录 |
| 5 | 真机验收 | **热重载**（§1「让改动生效」），不要重启；改 Client 也需热重载后才对新刷新的页面生效。侧栏 PiLine 入口、右侧面板、`/piline-*` 命令逐项可见可用（命令要**新开会话**核对） |
| 6 | 发布 | 固定从 `main` 发布：先在 `main` 上打 `v<ver>` tag（发布前，指向本次发布提交），再 push main 与 tag；tag 触发 `.github/workflows/publish.yml`，以 npm Trusted Publishing（OIDC）自动 `npm publish`（无需长期 token）；手动兜底 `npm publish`；**均需授权** |

- 包内容由 `package.json` 的 `files` 白名单决定（`lib`、`db`、`presets`、`locale/*.json`、`docs/*`、`cordis.patch.yml`、`icon.svg`、`index.js`）。新增运行时资源必须加进 `files`，否则装到 profile 里缺文件。
- `engines.dsh` 是宿主版本门（当前 `>=0.2.2-rc.5`）；`dsh.bundle.patch` → `cordis.patch.yml` 负责自动挂载，缺了插件不会出现在宿主。宿主大版本升级后若被跳过，先看 `~/.dsh/bin/dsh-web-host.log` 里的 `skipping profile bundle` 一行。
- 回滚：装回上一版 tgz，或 `dsh plugin remove dsh-piline` 后重装。
- `lib/` 不入库：全新检出/合并后先 `node scripts/build.mjs` 再 pack 或测试；`prepack` 钩子已兜住 pack 这一点。
- 新包名首次 `npm publish` 会先生成 `0.0.0-stage` 占位版，稍后 `latest` 才指向正式版；以 registry 的 `dist-tags.latest` 与 tarball 可下载为准，不以 `+ pkg@ver` 输出为准；占位版发布后 `npm deprecate`。
- npm Trusted Publishing：npm 包 Settings → Trusted publisher 配 GitHub Actions——owner `geesonwong`、repo `dsh-piline`、workflow 文件名 `publish.yml`、允许动作含 `npm publish`；发布后看 Actions「Publish Package」成功且 registry `latest` 正确。改 tag 触发条件/工作流文件名须同步改此配置。新建配置是 Pending validation，须在 2 天内（页面给出的截止时间）经该工作流成功发布一次才转正；过期不能编辑，只能删除重建——尽量在发版前 48 小时内添加或立即验证。
