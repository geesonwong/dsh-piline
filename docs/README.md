# docs/ · 长期文档地图（dsh-piline）

> 布局遵循全局 skill `kit-docs`。`docs/` 只放任务结束后仍需保留的内容；任务期内的 Task Note 与临时目录由各环节 Skill 管理。
> 目录正典（新文件放哪）见 [docs/engineering/repo-layout.md](docs/engineering/repo-layout.md)。

## 四域

| 目录 | 装什么 | 谁写 |
|---|---|---|
| `docs/product/` | `backlog-pool.md` 需求池、`detail.md` 功能与归属 Skill 细节、`requirements/<任务号>.md` 需求文档（一任务一份）、`releases/vX.Y.Z.md` 版本文档与发布纪实（一版一份） | 需求池谁发现谁追加；需求文档由迭代 S1 写；版本文档由发布工作流开版建、后续环节接力续写 |
| `docs/specs/` | 已启用（T017）：`DESIGN.md` 设计宪法、`ia/_SITE-IA.md` 入口索引、`pages/*.card.md` 页面卡（每页一份） | 做出设计决定的环节：先改 `DESIGN.md` 与令牌真源，再改实现；页面长期不变量变时改页面卡；只在新增、删除、改名时改入口索引 |
| `docs/engineering/` | `architecture.md` 架构通读、`repo-layout.md` 目录正典、`gates.md` 门禁全表、`tech-debt.md` 技术债台账、`automation-protocol.md` 自动化控制面、`runtime-protocol-v1.md` 运行时协议、`design/<主题>.md` 专题设计方案 | 架构正典由架构负责人维护；台账谁发现谁追加（只追加）；改门禁先改 `gates/gates.yaml` 再同步 `gates.md` |
| `docs/quality/` | 任务整体报告，落 `reports/<任务号>.md` | 任务负责人在全部工作与验收完成后写（`piline-final-report`） |

## 全局关键文件

| 路径 | 是什么 | 谁写 |
|---|---|---|
| `docs/README.md` | 本文件，文档地图 | 项目负责人；目录或关键文件变化时同步 |
| `docs/decisions.md` | 全局重要决策记录，只追加（日期 · 决策人 · 决策 · 理由） | 谁见证谁追加；只收用户拍板或影响全局的决策 |
| `docs/product/backlog-pool.md` | 需求池，只保留尚未建卡的 todo | 谁发现谁追加；建卡或修复后删行 |
| `docs/product/releases/` | 版本文档与发布纪实，一版一份 | 发布工作流 |
| `docs/specs/DESIGN.md` | 设计宪法（规则型；值真源是 `src/client/styles/tokens.css`） | 做出设计决定的环节 |
| `docs/specs/ia/_SITE-IA.md` | 入口索引：面板、斜杠命令、HTTP 路由 → 入口文件 | 页面或入口增删改名时 |
| `docs/engineering/architecture.md` | 架构正典与二次开发速查 | 架构负责人 |
| `docs/engineering/repo-layout.md` | 目录正典与仓根白名单 | 改一、二层目录前先改它 |
| `docs/engineering/gates.md` | 门禁全表、跑法与存量守卫盘点 | 改门禁的环节；登记源是 `gates/gates.yaml` |
| `docs/engineering/tech-debt.md` | 技术债台账，只追加 | 谁发现谁追加 |

## 项目专有资产

- `docs/i18n-dictionary-v1.json`：双语文案唯一正本，前端直引、构建期内联；属运行期数据放在 `docs/` 根，是已登记的例外（见目录正典）。
- `docs/engineering/design/`：专题设计方案（已落地与在做），项目自定专题目录；文档头写明状态。

## 纪律

- 写长期文档前先读 `kit-docs`；同一个文件只留一个正本，改就直接改原文。
- 命令类事实只住一处：门禁命令只在 `gates/gates.yaml`，其余文档写指针。
- 任务整体报告由 `piline-final-report` 写入 `docs/quality/reports/<任务号>.md`；收尾前确认关键结论已写全。
- 长期文档的路径引用使用相对项目根的路径；改路径同步本文件与 `AGENTS.md`。
