# T022 M2 · 四条工作流「需求池／技术债」落账核查报告

- 核查人：Larry（Dev，S3 执行者）· 2026-12-22
- 范围：`.agents/skills/` 下 21 个环节 Skill（迭代 5、重构 5、发布 5、立项 6）。实测目录数 = 21（`ls` 见 §5），与契约 §7 口径一致。
- 结论先行：改前只有迭代 S1/S3/S4/S5 与两条 R5 有落账要求；本次补齐 17 个文件的缺口，备份与逐文件清单见 §4。

## 1 落账矩阵（谁 · 什么时机 · 写哪本账）

记号：`TD` = `docs/engineering/tech-debt.md`（技术债台账）；`BP` = `docs/product/backlog-pool.md`（需求池）。「—」= 该环节不产生这两类记录（不写），理由随行注明。

### 迭代（sprint）

| 环节 | 谁 | 时机 | 账 | 改前 | 本次 |
|---|---|---|---|---|---|
| S1 需求讨论 | Luna（PM） | 接题读台账选题；对谈冒出的新需求进需求池、范围外技术债进台账 | TD＋BP | 已有（§对谈铁律 32–34 行） | 未改 |
| S2 架构拆解 | Neo（Aud） | 拆解、写 case、切里程碑期间发现即记，报审前核对 | TD＋BP | **缺** | 补（文末「落账」节） |
| S3 分批开发 | Larry（Dev） | 施工中发现随手记（findings 四分法同批） | TD＋BP | TD 已有；BP 缺（只留 findings） | 补 BP（§5 潜在需求行 ＋ 记发现规则） |
| S4 共同验收 | Neo（Aud） | 验收分流（第 6 步）时逐条落账 | TD＋BP | TD 已有；BP 缺 | 补 BP（非阻塞技术债节前一行） |
| S5 最终收口 | Neo（Aud，L1） | 合并前后各核一遍台账随分支提交；整体报告写 TD 编号 | TD | 已有 | 未改 |

### 重构（refactor）

| 环节 | 谁 | 时机 | 账 | 改前 | 本次 |
|---|---|---|---|---|---|
| R1 诊断定范围 | Mike（Arch） | 全局扫描／深挖发现即记（技术债最大来源） | TD＋BP | **缺** | 补（「落账」节） |
| R2 写任务书 | Mike | 写任务书与提取门禁变更期间 | TD＋BP | **缺** | 补 |
| R3 逐阶段重构 | Larry | 逐阶段施工发现随手记，报架构师确认时核对 | TD＋BP | **缺** | 补 |
| R4 整体验收 | Mike | 验收分流时逐条落账，报告只引编号 | TD＋BP | **缺** | 补 |
| R5 最终收口 | Mike | 合并前核对台账随分支提交；整体报告写 TD 编号 | TD | 已有（步骤 2/7） | 未改 |

### 发布（release）

| 环节 | 谁 | 时机 | 账 | 改前 | 本次 |
|---|---|---|---|---|---|
| R1 开发前准备 | Tom | 摸底与定版本内容期间；发布期不顺手修 | TD＋BP | **缺** | 补 |
| R2b 快速修复 | Larry | 热修现场「本次不修」的发现即记，只记不改 | TD＋BP | **缺** | 补 |
| R3 发布准备与确认 | Tom | 预检核到的问题即记（预检报告留过程、台账留长期） | TD＋BP | **缺** | 补 |
| R4 发布上线 | Tom | 上线各步迁移/冒烟发现的遗留问题收尾即记 | TD＋BP | **缺** | 补 |
| R5 最终收口 | Tom | 写发布纪实与整体报告时写遗留 TD 编号 | TD | 已有（步骤 6） | 未改 |

### 立项（genesis）

| 环节 | 谁 | 时机 | 账 | 改前 | 本次 |
|---|---|---|---|---|---|
| G1 场域与蓝图 | PM（Luna） | 对谈与写蓝图期间；范围外想法先进需求池候选 | TD＋BP | **缺** | 补 |
| G2 架构与底座 | Larry | 定架构与底座期间 | TD＋BP | **缺** | 补 |
| G3 立项评审 | Neo | 冷眼审查发现即记；阻塞随审查意见、非阻塞落账 | TD＋BP | **缺** | 补 |
| G4 骨架落地 | Larry | 搭骨架期间随手记 | TD＋BP | **缺** | 补 |
| G5 立项验收 | Neo | 冷启动验真发现即记，报告只引编号 | TD＋BP | **缺** | 补 |
| G6 首批任务 | PM（Luna） | 拆完首批任务后把范围外想法记入需求池候选区 | BP | 写了「backlog 候选区」但没说谁写、写哪个文件 | 补全（点名 Luna ＋ BP 路径） |

## 2 缺口与补法（逐条对账）

| 缺口（需求 2.2 摸底表） | 补在哪个文件哪一节 | 形态 |
|---|---|---|
| 迭代 S2 没写 | `sprint-s2-defining/SKILL.md` 文末「## 落账：需求池与技术债」节 | 追加 3 条：谁/时机、TD 规则、BP 规则 |
| 迭代 S3 新需求没进需求池 | `sprint-s3-building/SKILL.md` §5「潜在需求」行 ＋ 产出表 | 行内补 BP 去向 |
| 迭代 S4 新需求没进需求池 | `sprint-s4-verifying/SKILL.md` 「非阻塞技术债的记法」节前 | 追加 1 条 BP 去向 |
| 重构 R1–R4 全缺 | 各 `refactor-r{1..4}-*/SKILL.md` 文末「落账」节 | 同 S2 形态，谁/时机按环节写 |
| 发布 R1–R4（含 R2b）全缺 | 各 `release-r{1,2b,3,4}-*/SKILL.md` 文末「落账」节 | 同上 |
| 立项 G1–G5 全缺 | 各 `genesis-g{1..5}-*/SKILL.md` 文末「落账」节 | 同上 |
| 立项 G6 没说谁写、写哪个文件 | `genesis-g6-splitting/SKILL.md` 「不越界」条（第 69 行） | 就地改写：点名 PM（Luna）＋ BP 路径 |

补法原则：只补缺口，不统一写法，不加长期守卫（需求 2.2，Geeson 定）。

## 3 范围外（未改）

`piline-final-report`、`piline-l1`、`piline-lifecycle`、`piline-node` 4 个通用 Skill 不属于四条工作流：列为「范围外，未改」。`diff -rq` 备份目录与现目录，这 4 个目录零差异（`GENERIC_UNTOUCHED`）。

## 4 备份与逐文件改动清单

- 备份路径：`.piline/tasks/261222-T022/evidence/skills-backup-20261222-132932/`
- 备份时间：2026-12-22 13:29:32（早于首次改动 13:29:4x）
- 备份文件数：52（`find -type f | wc -l`）；改动后现目录文件数：52（只改内容，不增删文件）
- 改动文件清单（17 个，`diff -rq` 实测）：

```
genesis-g1-scoping/SKILL.md    genesis-g2-architecture/SKILL.md
genesis-g3-reviewing/SKILL.md  genesis-g4-scaffolding/SKILL.md
genesis-g5-verifying/SKILL.md  genesis-g6-splitting/SKILL.md
refactor-r1-diagnosing/SKILL.md    refactor-r2-tasking/SKILL.md
refactor-r3-building/SKILL.md      refactor-r4-verifying/SKILL.md
release-r1-setup/SKILL.md          release-r2b-hotfix/SKILL.md
release-r3-preflight/SKILL.md      release-r4-deploy/SKILL.md
sprint-s2-defining/SKILL.md        sprint-s3-building/SKILL.md
sprint-s4-verifying/SKILL.md
```

- 回滚：`cp -R <备份>/<skill 名>/SKILL.md .agents/skills/<skill 名>/SKILL.md`，或整目录 `rsync -a --delete <备份>/ .agents/skills/`。

## 5 待证项结论（需求第 6 节两条）

1. **环节 Skill 是否另有模板来源、同步方向**：结论——全局库确有 21 个同名镜像（`~/.dsh/profiles/web/.piline/db/global.db` 的 `skill_packages`，实测 21 行），但内容**滞后**于工作区文件：`sprint-s2/s3`、`refactor-r1` 的工作区副本已含较新的 `piline_consult` 写法括注而库内镜像没有（`diff` 实测，13:30）。判断：现行同步方向是「工作区文件 → 库内镜像」（经 skill 保存入口写库），日常运行（技能目录扫描）读的是磁盘目录；**未见库反向覆盖工作区文件的路径**。影响：本次就地改文件即为生效改动；库内镜像不构成覆盖风险。取证命令：`sqlite3 -readonly ~/.dsh/profiles/web/.piline/db/global.db "select count(*) from skill_packages where name like 'sprint%' or …"` ＋ `diff <(sqlite3 …content) .agents/skills/<name>/SKILL.md`。
2. **原始状态（改前）各环节已有落账要求清单**：`grep -n "backlog-pool\|tech-debt\|需求池\|技术债"` 全目录扫描，命中 5 个文件（`piline-final-report`、`sprint-s1/s3/s4/s5`）＋ 2 条 R5 步骤行；其余 16 个环节 Skill 零命中。原始逐条输出见备份目录同轮取证（§1「改前」列即按此填）。

## 6 不做的事

- 不为「环节 Skill 必须含落账要求」加长期守卫（T022-1 第 12 题，Geeson 定）。
- 不强求各环节写法统一；不动 4 个通用 Skill。
