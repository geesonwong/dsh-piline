# dsh-piline v0.5 垂直能力切片架构重构（设计与落地对照）

> **状态**：已落地收口并合入 `v0.4.0`（2026-12-16，合并 `05dd2d7`；Geeson 拍板 D1-A / D2-A / D3-A + 硬约束「零既有功能损失」）
> **来源分支**：`refactor/v05-vertical-arch`（切自 `v0.4.0` `9946acd`）
> **收口实测读数**（合并时 `node scripts/arch-metrics.mjs`）：
> - `src/` 文件数：**130 → 100**（**−23.1%**，94 TS/TSX + 6 CSS）
> - `src/` SLOC：**12,214 → 11,295**（**−919 / −7.52%**；零功能损失 + 保留 `.piline/config/` 镜像 + 不压行三重约束下达成的纯结构减重）
> - 平均行长：**83.3 → 84.1 字符/行**（≤ 85.0 红线通过）
> - `: any` 计数：**1,519 → 156**（**−89.7%**，棘轮收紧至 ≤ 180）；`as any`：**27 → 25**（棘轮收紧至 ≤ 26）
> - **四道门禁**：`tsc --noEmit` 0 error、`build.mjs` OK、`tests/*/*.test.mjs` **720/720 PASS**、`db/verify.mjs` **ALL PASS**。

---

## 1. 最终落地架构

### 1.1 Host 分层

| 层 | 最终位置 | 职责 |
|---|---|---|
| **Core 底座（7 文件）** | `src/host/core/`：`db.ts`、`migrator.ts`、`store-manager.ts`、`paths.ts`、`lock.ts`、`change-bus.ts`、`errors.ts` | 基础设施 + 泛型 `table()` SQLite 原语 + 迁移 + 不可变 `WorkspaceContext`；不向上依赖 |
| **4 聚合根 Repository + `sql-types.ts`** | `src/host/repo/`：`design-repo.ts`（双作用域 Agent / Graph / Version / Node / Edge / Assignment / Session + Skill 拥有者查询）、`execution-repo.ts`（Task / Node / Edge / Run / Lease / Artifact / 统一水合）、`session-repo.ts`（`agent_sessions` 唯一真身：L1/L2/Solo + `dispatches` outbox）、`collab-repo.ts`（`human_asks` / `agent_consults` / `task_notices` / `task_events` / `settings` / `audit`） | **全仓唯一允许 `.prepare(` 的数据层（另加 core 底座）**；`SqlDb` / `SqlRow` 集中在 `sql-types.ts`；每张表归属单一 repo |
| **Domain 垂直切片（12 文件）** | `src/host/domain/`：`agent.ts`、`agent-chat.ts`、`workflow.ts`、`task-engine.ts`、`task-layout.ts`、`session.ts`、`l1-session.ts`、`l2-spawn.ts`、`interaction.ts`、`skills-config.ts`、`dispatch-message.ts`、`state.ts` | 纯业务规则；禁止 `.prepare(`；L1 与 Solo 顶层会话共用 `openTopLevelSession` |
| **Transport** | `src/host/transport/`：`actions.ts`、`tools.ts`、`routes.ts`、`commands.ts` | 62 条 action、48 个原生工具、6 条斜杠命令；只解析参数与委托 |
| **组合根与门面** | `src/host/service.ts` + `plugin.ts` | 装配 StoreManager / ChangeBus；`service.ts`（224 行）只做薄委托 |

**与立稿方案的差异**：原计划的 `skills-repo.ts` 未单独成文件，Skill 拥有者/引用统计并入 `design-repo.ts`；原计划的 `operations.ts` 统一 Operation Registry 未落地——action 路由仍在 `transport/actions.ts`，入参规格与只读白名单仍由 `shared/action-contracts.ts` 单点维护；原计划的 `core/host-session.ts` 未单独成文件，合流落到 `domain/l1-session.ts` 与 `domain/agent-chat.ts` 的 `openTopLevelSession`。

### 1.2 Shared 层净化（7 文件）

`src/shared/` 只留真正双端共享的契约与纯算法：`contracts.ts`、`action-contracts.ts`、`status.ts`、`wf-validate.ts`、`owned-skills.ts`、`ask-batch.ts`、`bounded-map.ts`。

原 8 个仅前端使用的纯逻辑文件迁入 `src/client/lib/`，实际落地为 `canvas-math.ts`、`task-logic.ts`、`text-utils.ts`（另 `format.tsx` / `types.ts` 为原就属于 Client 的类型与格式辅助）；不另设 `format-utils.ts` / `l1-owner.ts`。

### 1.3 Client 统一底座

- **`PilinePanelContext`**（`src/client/store/panel-context.tsx`）：集中承载 `scope / sessionId / state / agents / act / busy / toast / ctx`，并给出统一的 `useAsyncAction`。
- **公共组件合一**：双画布几何/节点外壳合流至 `components/FlowCanvasCore.tsx`；`SearchableCombo` 并入 `components/FormKit.tsx`；`TemplateModal` 并入 `components/Modal.tsx`；Skill 行/会话行等小件就近上提到对应组件与 `SkillConfigDialog.tsx`。原计划的独立 `MasterDetailShell` / `TemplatePickerModal` 未单独成文件。
- **清理**：移除未挂载的 `PromptSection`、已关闭的模型编辑残余与死 CSS；`useWorkflowDraft` 的正则映射改表驱动。静态 import 环 SCC=0。

---

## 2. 里程碑与验收差距

- 12 笔里程碑提交（`c8143b8` → `396acd3`）后以 `--no-ff` 合入 `v0.4.0`（`05dd2d7`）；四道门禁全绿，`db/verify.mjs` ALL PASS（EQP 9/9）。
- **未达成项**：立稿目标 `SLOC ≤ 9,771（−20%）` 没有达到，实际为 **11,295（−7.52%）**。在「零功能损失 + 保留 `.piline/config/` 镜像 + 不压行（avgLineLen ≤ 85）」三重硬约束下，纯结构重构的收益到此；后续若要继续减重，须经人拍板裁剪历史功能或退役绑定源码结构的集成测试直调入口。诚实记录见 [docs/engineering/architecture.md](../ARCHITECTURE.md#5-改什么去哪里)。
- 已达成：文件数 **−23.1%**、`: any` **−89.7%**、`as any` **−7.4%**、import 图 SCC 0、SQL 边界守卫通过、720/720 测试。
