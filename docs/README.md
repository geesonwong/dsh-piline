# docs/ · 长期文档地图（dsh-piline）

> 布局遵循全局 skill `kit-docs`。`docs/` 只放任务结束后仍需保留的内容；任务期内的 Task Note 与临时目录由各环节 Skill 管理。

## 四域

| 目录 | 装什么 |
|---|---|
| `docs/product/` | `backlog-pool.md` 需求池、`detail.md` 功能与归属 Skill 细节、`releases/vX.Y.Z.md` 版本文档与发布纪实 |
| `docs/specs/` | 设计宪法与页面规格；当前尚未启用，若建立设计宪法落 `docs/specs/DESIGN.md` |
| `docs/engineering/` | `architecture.md` 架构通读、`tech-debt.md` 技术债台账、`automation-protocol.md` 自动化控制面与派发协议、`runtime-protocol-v1.md` 运行时协作协议、`design/<主题>.md` 专题设计方案 |
| `docs/quality/` | 任务整体报告，落 `reports/<任务号>.md` |

## 全局关键文件

- `docs/README.md`：本文件，文档地图。
- `docs/decisions.md`：全局重要决策记录，只追加（日期 · 决策人 · 决策 · 理由）。
- `docs/product/backlog-pool.md`：需求池，只保留尚未建卡的 todo。
- `docs/engineering/architecture.md`：架构正典与二次开发速查。
- `docs/engineering/tech-debt.md`：技术债台账。
- `docs/product/releases/v0.4.0.md`：当前版本文档；后续版本一版一份。

## 项目专有资产

- `docs/i18n-dictionary-v1.json`：双语文案唯一正本，前端直引、构建期内联；属运行期数据，不按一般长期文档迁移。
- `docs/engineering/design/`：已落地的设计方案与状态机配套图（项目自定专题目录）。

## 纪律

- 写长期文档前先读 `kit-docs`；同一个文件只留一个正本，改就直接改原文。
- 任务整体报告由 `piline-final-report` 写入 `docs/quality/reports/<任务号>.md`；收尾前确认关键结论已写全。
- 长期文档的路径引用使用相对项目根的路径；改路径同步本文件与 `AGENTS.md`。
