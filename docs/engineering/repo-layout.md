# dsh-piline 目录正典

> 适用：2026-12-22 起；任何新建／移动一、二级目录先改本文件，再改实际目录并过门禁 `repo-shape`。
> 事实来源：`git ls-files | cut -d/ -f1 | sort -u`（仓根一级条目，2026-12-22 实测 21 项）＋本轮新增 `gates/`。
> 读法：先看「一、目录结构」找位置 → 「二、文件归属表」定新文件落点 → 「三、红线」核对是否越界。

## 一、目录结构

```text
dsh-piline/
├── gates/               # 门禁登记表、唯一运行器、检查器与自测、提交钩子（T017 新增）
│   ├── gates.yaml       # 唯一登记源
│   ├── run.mjs          # 唯一运行器
│   ├── node/            # 检查器（repo-shape / docs-links）与 tests/ 自测
│   └── githooks/        # 提交钩子（pre-commit）
├── .github/             # GitHub Actions 发布工作流（Trusted Publishing，tag v* 自动 npm publish）
│   └── workflows/
│       └── publish.yml
├── src/                 # TypeScript 源码（Host ＋ Client ＋ shared 契约）
│   ├── shared/          # 双端契约：类型、action 白名单、工作流校验
│   ├── host/            # 宿主侧：core / repo / domain / platform / transport ＋ 组合根
│   └── client/          # 前端：features / components / store / bridge / styles
├── lib/                 # 构建产物（lib/index.js、lib/client.js），不入库（gitignored，磁盘保留）
├── db/                  # SQLite 双库：schema 终态、增量迁移、verify.mjs 五维门禁
│   ├── global/          # 全局库（v25）
│   └── workspace/       # 工作区库（v32）
├── docs/                # 长期文档根（四域：product / specs / engineering / quality）
│   ├── product/         # 需求池、功能说明、版本文档与发布纪实
│   ├── specs/           # 设计宪法、入口索引、页面卡（T017 启用）
│   ├── engineering/     # 架构正典、目录正典、门禁全表、技术债台账、协议与专题
│   └── quality/         # 任务整体报告（reports/<任务号>.md）
├── scripts/             # 构建与代码生成脚本（build.mjs 等）
├── tests/               # 全量测试（unit / protocol / integration / client ＋ fixtures）
├── assets/              # 图标与运行小人 SVG 素材
├── locale/              # 随包发布的本地化 JSON
├── presets/             # 预置模板（工作流／Agent 等）
├── .openviking/         # OpenViking 资源索引（入仓）
├── index.js             # 宿主加载入口
├── cordis.patch.yml     # DSH 自动挂载配置
├── package.json         # 包清单与 scripts（门禁入口 `npm run gate`）
├── pnpm-lock.yaml       # 锁文件
├── pnpm-workspace.yaml  # pnpm 工作区配置
├── tsconfig.json        # strict TypeScript 配置
├── AGENTS.md            # 开发指南（入口与硬约束）
├── README.md            # 面向用户的功能说明与安装用法
├── LICENSE              # 许可证
├── icon.svg             # 插件图标
├── screenshots.json     # 插件市场截图清单（相对路径指向 docs/screenshots/）
└── .gitignore           # 忽略规则
```

以下目录不入仓（gitignored），不属长期结构：

- `node_modules/`：依赖。
- `lib/`：构建产物，不入库（gitignored，磁盘保留）；改源码必须重建（`AGENTS.md` §5-R11，门禁 `lib-fresh`）。
- `.piline/`：任务临时目录与任务工作树（`tasks/<任务号>/worktree`）、工作区库 `db/piline.db`。
- `.agents/`：项目级 Agent 与 Skill。
- `.worktrees/`：历史遗留的工作树位置（现约定改用 `.piline/tasks/<任务号>/worktree`）。

## 二、文件归属表

| 新文件类型 | 放哪 | 说明 |
|---|---|---|
| Host／Client／shared 源码 | `src/` | 分层规则见 `AGENTS.md` §2 |
| 构建产物 | `lib/` | 只由 `node scripts/build.mjs` 生成，禁手改 |
| 数据库迁移与 schema | `db/{global,workspace}/` | 三同步见 `AGENTS.md` §5-R6 |
| 测试 | `tests/<layer>/` | 跑 `lib/` 产物，必须先 build；命名见 `tests/README.md` |
| 门禁登记、运行器、检查器、钩子 | `gates/` | 登记源唯一 `gates/gates.yaml`；说明见 `docs/engineering/gates.md` |
| 构建／生成脚本 | `scripts/` | 产物勿手改 |
| 需求池、功能说明、版本文档 | `docs/product/` | 一版一份 `releases/vX.Y.Z.md` |
| 设计宪法、入口索引、页面卡 | `docs/specs/` | `DESIGN.md`、`ia/_SITE-IA.md`、`pages/*.card.md` |
| 架构／目录／门禁／技术债／协议／专题 | `docs/engineering/` | 设计方案进 `design/<主题>.md` |
| 任务整体报告 | `docs/quality/reports/<任务号>.md` | 由 `piline-final-report` 写 |
| 全局重要决策 | `docs/decisions.md` | 只追加 |
| 随包资源 | `assets/`、`locale/`、`presets/`、`icon.svg` | 新增运行时资源须进 `package.json` 的 `files` 白名单 |
| 插件市场截图与清单 | 仓根 `screenshots.json` + `docs/screenshots/` | dsh-market / awesome-dsh-plugin 读仓根 `screenshots.json`（1–8 张，相对路径） |
| 发布工作流 | `.github/workflows/publish.yml` | npm Trusted Publishing（GitHub Actions OIDC）：`v*` tag 触发自动 `npm publish`，无需长期 token |
| 任务期临时文件、Task Note、取证 | `.piline/tasks/<任务号>/` | 不入仓，不进 `docs/` |

### 已批准的例外

| 例外 | 位置 | 依据 |
|---|---|---|
| `docs/i18n-dictionary-v1.json`：运行期文案正本放在 `docs/` 根 | `docs/` | 构建期内联、前端直引；`docs/README.md` 已声明 |
| `lib/`：构建产物不入库 | 仓根 | 改源码必须重建（`AGENTS.md` §5-R11，门禁 `lib-fresh`）；拉取/合并后先构建一次 |

## 三、红线

- **仓根只允许（一级条目白名单）**（本行由门禁 `repo-shape` 解析，反引号逐项列出的格式勿改）：`.gitattributes`、`.github/`、`.gitignore`、`.openviking/`、`AGENTS.md`、`assets/`、`cordis.patch.yml`、`db/`、`docs/`、`gates/`、`icon.svg`、`index.js`、`lib/`、`LICENSE`、`locale/`、`package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`presets/`、`README.md`、`screenshots.json`、`scripts/`、`src/`、`tests/`、`tsconfig.json`。
- **只允许一级目录**：`.openviking/`、`assets/`、`db/`、`docs/`、`gates/`、`lib/`、`locale/`、`presets/`、`scripts/`、`src/`、`tests/`；新目录须走 `docs/decisions.md` 追加决策并同步改本文件与 `repo-shape` 守卫。
- **命名**：文件名小写连字符；固定大写名只允许 `README.md`、`AGENTS.md`、`LICENSE`、`DESIGN.md` 与 `_` 开头的模板／索引；代码文件沿用 TS／mjs 约定。
- **唯一正本**：契约 `src/shared/`；文案 `docs/i18n-dictionary-v1.json`；令牌 `src/client/styles/tokens.css`；门禁登记 `gates/gates.yaml`；架构 `docs/engineering/architecture.md`。
- **禁放**：临时文件、日志、密钥、环境配置、归档、过程性文档（仓根与 `docs/` 根都禁）；第 7 份全局样式表。

## 变更记录

| 日期 | 变更 | 决策 |
|---|---|---|
| 2026-12-22 | 建立目录正典；新增 `gates/`、`docs/specs/`、`docs/quality/` | T017；`docs/decisions.md` 2026-12-22 启用 specs 决策 |
| 2026-12-24 | 新增仓根 `screenshots.json` 与 `docs/screenshots/`（插件市场截图） | `docs/decisions.md` 2026-12-24 v0.7.0 首次对外发布决策 |
| 2026-12-24 | 新增 `.github/workflows/publish.yml`（Trusted Publishing 自动发布） | `docs/decisions.md` 2026-12-24 Trusted Publishing 决策 |
