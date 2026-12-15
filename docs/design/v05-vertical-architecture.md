# dsh-piline v0.5 垂直能力切片架构重构方案

> **状态**：实施中（2026-12-16，Geeson 拍板 D1-A / D2-A / D3-A + 硬约束「零既有功能损失」）  
> **分支**：`refactor/v05-vertical-arch`（切自 `v0.4.0` `9946acd`）  
> **验收硬指标**（`node scripts/arch-metrics.mjs`）：
> - `src/` SLOC：基线 **12,214** → 目标 **≤ 9,771**（降幅 ≥ 20%）
> - 平均行长：基线 **83.3** → 红线 **≤ 85.0 字符/行**（严禁靠压行刷减重）
> - 文件数：基线 **130** → 目标 **≤ 75**
> - `: any` 计数：基线 **1,514** → 目标显著下降
> - **零功能损失**：全部 10 条 HTTP 路由、62 条 Action、48 个原生 Tool、6 条斜杠命令、SSE 增量推送、5 个工作区页签 + 4 个全局页签、L1/L2/Solo 会话与崩溃恢复、人工裁决/提问成组/咨询/通知、Skill 四来源、配置导入导出、双库迁移链（工作区 v31 / 全局 v24）100% 保留并通过四道门禁。

---

## 1. 架构范式转换：从水平四层到「内核 + 5 聚合根存储 + 能力切片 + 统一命令总线」

### 1.1 Host 后端目标结构

| 层 | 目录/文件 | 职责与边界 |
|---|---|---|
| **Core 底座** | `src/host/core/`（`db.ts` 含泛型 `TableStore`、`migrator.ts`、`store-manager.ts`、`paths.ts`、`lock.ts`、`change-bus.ts`、`errors.ts`、`host-session.ts`） | 基础设施 + 统一 SQLite 原语 + 统一顶层会话创建/发消息（L1 与 Solo 合流）。不向上依赖 |
| **5 聚合根 Repository** | `src/host/repo/`：仅保留 **5 个实体存储 + `sql-types.ts`**：<br>1. `design-repo.ts`（双作用域 Agent / Graph / Version / Node / Edge / Assignment / Session）<br>2. `execution-repo.ts`（Task / Node / Edge / Run / Lease / Artifact / 统一水合）<br>3. `session-repo.ts`（`agent_sessions` 唯一真身：L1/L2/Solo + `dispatches` outbox）<br>4. `collab-repo.ts`（`human_asks` / `agent_consults` / `task_notices` / `task_events` / `settings` / `audit`）<br>5. `skills-repo.ts`（Skill 拥有者/引用统计与查询） | **全仓唯一允许 `.prepare(` 的数据层（加 core 底座）**；用 `TableStore` 消灭 128 个单行壳与 28 组重复 SQL；每张表归属单一 repo |
| **Domain 垂直切片** | `src/host/domain/`：`design.ts`（或保留 `agent.ts`+`workflow.ts` 清晰拆块）、`task-engine.ts`（表驱动状态机 + 外置提示模板）、`session.ts`（含 L2 spawn/恢复）、`interaction.ts`、`skills-config.ts`、`dispatch-message.ts`、`state.ts` | 纯业务规则，禁 `.prepare(`；剥离重复代码与过时补丁 |
| **统一 Operation Registry** | `src/host/operations.ts` + `src/shared/action-contracts.ts` | **单一真身**定义操作元数据（scope / readonly / input schema / roles / handler），自动驱动 HTTP Action 路由、入参校验、只读白名单、部分双作用域 Tool 绑定 |
| **Thin Transport & Facade** | `src/host/transport/`（`actions.ts` / `tools.ts` / `routes.ts` / `commands.ts`）+ `src/host/service.ts` | `service.ts` 砍掉 22 个零引用方法与重复转发；`actions.ts` / `tools.ts` 合并双作用域 Store 样板 |

### 1.2 Shared 层净化
- `src/shared/` **只留真正双端共享的契约与纯算法**（`contracts.ts`、`action-contracts.ts`、`status.ts`、`wf-validate.ts`、`owned-skills.ts`、`ask-batch.ts`、`bounded-map.ts`）。
- 8 个仅前端使用的纯逻辑文件迁入 `src/client/lib/` 并合并为高内聚模块（`canvas-math.ts`、`task-logic.ts`、`format-utils.ts`、`l1-owner.ts`）。

### 1.3 Client 前端统一底座
- **`PilinePanelContext`**（`src/client/store/panel-context.tsx`）：集中承载 `scope / sessionId / state / agents / act / query / busy / toast / ctx`，消除 4 层 Props Drilling 与散落的裸 `postAction`。
- **公共组件合一**：
  - `SearchableCombo`：合并 `SessionModelPicker` 与 `AgentCombo`；
  - `FlowGraph`：合并 `TaskFlowCanvas` 与 `WorkflowCanvas` 共用几何、边线、箭头、节点外壳；
  - `FormKit` + `FormPrimitives` 合一为 `components/FormKit.tsx`（去重导出）；
  - `MasterDetailShell` / `TemplatePickerModal`：抽取 `WorkflowWorkspace` / `AgentPage` / `SkillsPage` 重复主从与模板弹框结构。
- **清理已关闭入口死代码与 CSS 重复**：移除未挂载的 `PromptSection`、已关闭的模型编辑残余、`useWorkflowDraft` 冗长正则映射改为表驱动、合并 CSS 跨文件同体规则。

---

## 2. 六大里程碑（严格串行门禁，每里程碑独立提交）

| 里程碑 | 范围 | 预计 SLOC 净减 | 门禁验收 |
|---|---|---:|---|
| **M0** | 设计文档 + `scripts/arch-metrics.mjs` + `refactor/v05-vertical-arch` 分支 | 0 | 4 门禁基线全绿（720 tests PASS） |
| **M1** | `core/db.ts` 泛型 `TableStore` + 14 repo → 5 聚合根 repo + 合并 `loadWorkspaceSnapshot`/`loadScopedTaskState` | −450 ～ −550 | `tsc` + `build` + 720 tests + `verify` + `avgLen≤85` |
| **M2** | `operations.ts` 统一能力注册表 + 瘦身 `service.ts` / `actions.ts` / `tools.ts` / `action-contracts.ts` + 删 2 个 1 行 re-export | −300 ～ −380 | 全量 4 门禁 + `action-contracts` / `action-validation` / `tools-scope` |
| **M3** | `core/host-session.ts` 合流 L1/Solo + `task-engine` 状态机表驱动化 + 精简 `dispatch-message` / `l2-spawn` / `skills-config` / `workflow` / `migrator` 冗余样板（零功能损失） | −480 ～ −620 | 全量 4 门禁 + 全部 RP protocol 套件 |
| **M4** | Client `PilinePanelContext` + `SearchableCombo` + `FlowGraph` + `FormKit` 合一 + `MasterDetailShell` + 8 假 shared 归位 + `autoOpen`/`pipelineLayout`/`useWorkflowDraft` 精简 + 死 UI/CSS 收敛 | −1,150 ～ −1,450 | 全量 4 门禁 + 全部 client/unit 测试 + `client-bundle` |
| **M5** | 零引用导出清理 + `: any` 收敛 + 守卫升级（表归属守卫/反向探针）+ 同步 `docs/ARCHITECTURE.md` & `AGENTS.md` | −150 ～ −250 | **SLOC ≤ 9,771（≥20% 降幅）+ avgLen ≤ 85 + 4 门禁全绿** |
