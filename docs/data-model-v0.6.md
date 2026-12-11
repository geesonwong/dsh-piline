# PiLine 数据模型 v0.6（SQLite）

> 状态：评审修订稿；取代 v0.5 的对应设计。
> 对应 PRD：v0.8（D1 C 单 End；D2 A 完整编辑器；v0.8 存储拆分 + 交互修订：任务页三级分组、竖向图、左侧 Agent 池、Agent/人工节点约束）。
> 目标库：`<workspace>/.piline/piline.db`，SQLite 3（WAL）。

## 0. v0.6 修订摘要

| 评审项 | 修订 |
|---|---|
| P0-1 rework | 正向就绪只看 `flow` 入边；rework 触发重置 + `iteration+1`；`node_edges.current_iterations` 边级计数 |
| P0-2 编辑器 | 发布版本进入编辑器先克隆 `version+1` 草稿；完整增删节点/边、End outcome、rework guard |
| P0-3 L1 | `graph_versions.default_l1_agent_id` + `tasks.l1_agent_id`；`agent_instances.is_task_owner`；L1-X 团队实例 `task_id=NULL` |
| P0-4 外键 | 所有外键显式 `ON DELETE`；循环引用 `DEFERRABLE INITIALLY DEFERRED` |
| P0-5 通信/审计 | `agent_messages` 支持 L0/跨 Task/L1-X；`events`/`task_artifacts` 增加实例 ID |
| P0-6 面板/库 | 工作区绑定 DSH 当前 workspace（无下拉）；库路径锚定 workspaceRegistry 主根，worktree 归一 |
| P0-7 DSH API | L1-X 用 `rootOf(caller)`；人工操作走 rootAgent/prompt；重启先 resume root |
| P0-8 End | **只允许一个 End**；marker End 在所有 flow 入边完成后自动完成；Task 完成即冻结 |

## 1. 约定

- ID：TEXT，ULID/UUIDv7，应用生成。
- 时间：INTEGER，Unix 毫秒。
- 布尔：INTEGER 0/1。
- 枚举：TEXT + CHECK。
- JSON：TEXT，列名 `_json`。
- `PRAGMA foreign_keys=ON; journal_mode=WAL; busy_timeout=5000;`。
- 单写连接；长事务禁止；迁移前备份。
- 软删：`agents.deleted_at`、`graphs.archived_at`；`tasks.closed_at` 是业务关闭。
- 唯一性：软删表用部分唯一索引。
- **MVP 只支持 L1/L2 两层**；L3 后置。
- **MVP 只支持 flow / rework 两类边**；condition 后置。

## 2. 表

### 2.1 meta / settings

`meta`：`id INTEGER PK CHECK(id=1)`、`schema_version INTEGER`、`workspace_id TEXT NOT NULL`、`workspace_path TEXT`、`instance_id TEXT`、`next_task_seq INTEGER NOT NULL DEFAULT 1`、`created_at`、`updated_at`。

`settings`：`key TEXT PK`、`value TEXT`、`updated_at`。**（未落地——v0.8 起拆两库后，工作区库长期没有 settings 表；首个工作区级 KV 落地见下方 `workspace_settings`，全局插件偏好用 global 库 `global_settings`。）**

### 2.1.1 workspace_settings（v14，2026-12-09：项目提示词 阶段 1）

`workspace_settings`：`key TEXT PRIMARY KEY NOT NULL`、`value TEXT NOT NULL`、`updated_at INTEGER NOT NULL DEFAULT 毫秒时间戳`，整表 `STRICT`；无外键、无新索引（key 主键即索引）。迁移：`db/workspace/014_workspace_settings.sql`，`SCHEMA_VERSION` 13→14。 **v15（2026-12-09 返修）**：`events.subject_kind` CHECK 增加 `'workspace'`（工作区级事件归属，如 `workspace.prompt.save`；旧版只能错标 `'task'`）。SQLite 不能原地改 CHECK，`db/workspace/015_events_workspace_subject.sql` 按 12 步重建 `events`（该表无任何表引用、无触发器；重建后原样恢复 `ix_events_task`/`ix_events_node`，表/索引/触发器计数不变），`SCHEMA_VERSION` 14→15。

- **键与语义**：首个键 `project_prompt`＝本项目「项目提示词」原文（相当于项目 AGENTS.md 宪法；不包 JSON）。空串或缺行都表示「未配置」。
- **校验（Host 服务层 `normalizeProjectPrompt`）**：必须是字符串；长度上限 131072 字符（UTF-16 计长），超出抛 `PilineError('workspace.prompt/invalid', …, 400)`；允许空串（清除）；纯空白视为空串；除纯空白外不 trim 内文、原样落库。
- **读写**：`service.projectPrompt()`（未配置返回 ''）；`service.setProjectPrompt(p)`（空串删行、非空 upsert，写一条 `events` 记录 type=`workspace.prompt.save`，note 只写字符数不写正文）；`state()` 新增 `workspaceSettings: { projectPrompt, projectPromptChars }`；action `workspace.prompt.save {sessionId, payload:{prompt}}` 走 UI 写路径并返回最新 state；L0 工具 `piline_workspace_prompt_get`（只读）/`piline_workspace_prompt_update`（写入，经 auditWrite）。
- 运行时三层提示词顺序（阶段 2 接线）：**项目提示词 → Agent 提示词（`agents.base_prompt`，统一读取口径 `agentBasePrompt(row)`）→ 环节提示词**；本阶段只落地第一层存储，不接线。

`next_task_seq` 在 `BEGIN IMMEDIATE` 内 `UPDATE ... RETURNING` 生成 `T01`；禁止 COUNT/MAX。

### 2.2 graphs / graph_versions / graph_nodes / graph_edges / node_assignments

`graphs`：`id`、`workspace_id`、`key`、`name`、`description`、`created_at`、`updated_at`、`archived_at`；`UNIQUE(workspace_id,key)`。

`graph_versions`：`id`、`graph_id`、`version`、`status(draft/published)`、`based_on_version_id`、`default_l1_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT`、`created_at`、`published_at`、`published_by`。
- `UNIQUE(graph_id,version)`；`UNIQUE(graph_id) WHERE status='draft'`；`CHECK(status IN ('draft','published'))`。
- `based_on_version_id` `ON DELETE SET NULL`。
- 发布后版本、节点、边、assignment、默认 L1 均不可变。

`graph_nodes`：`id`、`graph_version_id`、`key`、`name`、`kind(marker/agent/human；**agent = Agent 节点**，human = 人工节点)`、`node_role(start/end/normal)`、`position`、`layout_x`、`layout_y`、`prompt`、`outcome`、`config_json`。
- `UNIQUE(graph_version_id,key)`；`UNIQUE(graph_version_id,key,kind)`（供 assignment 复合外键使用）。
- `CHECK(node_role IN ('start','end','normal'))`；`CHECK(outcome IS NULL OR outcome IN ('success','cancel','abort'))`。
- `UNIQUE(graph_version_id) WHERE node_role='start'`。
- `UNIQUE(graph_version_id) WHERE node_role='end'`。
- Start/End 必须 `kind='marker'`；普通节点 `kind IN ('agent','human')`；表级 CHECK：`(node_role IN ('start','end') AND kind='marker') OR (node_role='normal' AND kind IN ('agent','human'))`。Start 无入边，End 无出边；End 的 `outcome` 可为 success/cancel/abort。

`graph_edges`：`id`、`graph_version_id`、`from_key`、`to_key`、`kind(flow/rework)`、`guard_json`、`max_iterations`、`label`。
- `UNIQUE(graph_version_id,from_key,to_key,kind)`；`CHECK(from_key<>to_key)`；`CHECK(kind IN ('flow','rework'))`。
- 复合外键：`(graph_version_id,from_key)` 与 `(graph_version_id,to_key)` 分别引用 `graph_nodes(graph_version_id,key)`，`ON DELETE CASCADE ON UPDATE CASCADE`；否则删草稿节点会留孤儿边。
- rework 必须有 `guard_json` 与 `max_iterations`；表级 CHECK：`(kind='flow' AND max_iterations IS NULL) OR (kind='rework' AND guard_json IS NOT NULL AND length(trim(guard_json))>0 AND max_iterations IS NOT NULL AND max_iterations>=1)`；Start 无入边，End 无出边。

`node_assignments`：`id`、`graph_version_id`、`node_key`、`node_kind(agent/human)`、`assignee_kind(l1_owner/agent/human)`、`agent_id`、`agent_snapshot_json`。
- `UNIQUE(graph_version_id,node_key)`；`CHECK(node_kind IN ('agent','human'))`。
- `l1_owner` 时 `agent_id` 为空；`agent`/`human` 非空。
- **复合外键（锁定类型联动）**：`(graph_version_id,node_key,node_kind) REFERENCES graph_nodes(graph_version_id,key,kind) ON DELETE CASCADE ON UPDATE CASCADE`；`node_kind` 只允许 `agent/human`，`marker` 无法建 assignment。
- 表级 CHECK：`(node_kind='agent' AND assignee_kind IN ('l1_owner','agent')) OR (node_kind='human' AND assignee_kind='human')`；`(assignee_kind='l1_owner' AND agent_id IS NULL) OR (assignee_kind IN ('agent','human') AND agent_id IS NOT NULL)`。
- `agent_id` 引用 `agents(id) ON DELETE RESTRICT`；触发器再校验 `agents.kind` 与 `node_kind` 一致（防真人塞进 Agent 节点）。
- 发布时把 Agent 的 name/display_name/role/tier/model/avatar_color/avatar_seed/base_prompt/skills 快照到 `agent_snapshot_json`，避免 Agent 后改/软删影响已发布图。
- Start/End 不建 assignment。

### 2.3 agents / agent_skills

`agents` 定义**抽象角色**（auditor/architect/developer/designer/researcher），不定义 designer1/designer2 这类同角色多编号；运行时 L1/L2 实例另表。

`agents`：`id`、`workspace_id`、`kind(agent/human)`、`tier(L1/L2/both/human)`、`name`、`display_name`、`role`、`avatar_color`、`avatar_seed TEXT NOT NULL DEFAULT 'default' CHECK(length(avatar_seed) BETWEEN 1 AND 64)`、`base_prompt`、`model`、`deleted_at`、`created_at`、`updated_at`。
- `UNIQUE(workspace_id,name) WHERE deleted_at IS NULL`。
- 真人是 `kind='human'`、`tier='human'` 的固定行。
- `avatar_seed` 迁移/新建时由应用生成随机串并回填；`DEFAULT 'default'` 只做 NOT NULL 兜底，不用于新 Agent 的最终值。
- 表级 CHECK：`(kind='human' AND tier='human') OR (kind='agent' AND tier IN ('L1','L2','both'))`。
- 被未归档 Graph 的 published/draft 或未完成 Task 引用时禁止软删；否则报“先替换引用”。

`agent_skills`：`id`、`agent_id`、`skill_key`、`source_root`、`path`、`required`、`status(valid/missing/unchecked)`、`validated_at`；`UNIQUE(agent_id,skill_key)`。
- 扫描以 DSH `ctx.skills.list({cwd})` 为权威，文件系统扫描只做补充；避免把 bundled/runtime Skill 误判 missing。

### 2.4 tasks

`tasks`：`id`、`workspace_id`、`display_id`、`root_session_id`、`source_session_id`、`graph_id`、`graph_version_id`、`title`、`description`、`l1_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT`、`l1_agent_instance_id TEXT NULL REFERENCES agent_instances(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED`、`status`、`status_reason`、`completed_end_node_id TEXT NULL REFERENCES nodes(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED`、`outcome TEXT NULL`、`created_at`、`updated_at`、`closed_at`。
- `UNIQUE(workspace_id,display_id)`；`CHECK(status IN ('not_started','running','blocked','completed','terminated'))`；`CHECK(outcome IS NULL OR outcome IN ('success','cancel','abort'))`。
- `l1_agent_id` 来自 `graph_versions.default_l1_agent_id`，`task_create` 可覆盖。
- `completed_end_node_id` 只记录唯一 End；Task 完成条件由 End 状态推导。
- `status`：not_started/running/blocked/completed/terminated。
- **`note`（v12，任务详情抽屉 U2）**：`TEXT NOT NULL DEFAULT '{}'`，JSON **单层** KV 对象，值一律为**纯字符串**（不加 updatedBy/updatedAt 之类元数据，D1=A）；键 ≤64 字符且只允许 `[A-Za-z0-9_.-]`，单值 ≤4KB，总量 ≤32KB，键数 ≤200（校验在 Host 服务层，SQL 不做 CHECK）。语义：任务关联的 Agent 之间传递/共同维护的记录（量化目标、验收条件、Spec、环节产出指针……）；工作流自行约定写哪些 key、读哪些 key。读写：任务查询/详情返回解析后的对象（解析失败一律降级 `{}`，不抛错）；action `task.note.set {sessionId, taskId, patch}` 合并写入、`patch` 值为 `null` 表示删键，返回写后完整 note；`task.note.get` 只读。迁移：`db/workspace/012_task_note.sql`。
- 索引：`(root_session_id,status)`、`(graph_id)`。

### 2.5 nodes

`nodes`：`id`、`task_id`、`display_id`、`template_node_key`、`name`、`kind(marker/agent/human；agent=Agent 节点，human=人工节点)`、`node_role(start/end/normal)`、`status`、`is_ready INTEGER NOT NULL DEFAULT 0`、`assignee_agent_id`、`assignee_agent_instance_id`、`prompt`、`blocked_reason`、`layout_x`、`layout_y`、`outcome`、`created_at`、`updated_at`。
- **没有 `parent_node_id`**；Node 只有 `node_edges`。
- `UNIQUE(task_id,display_id)`。
- `UNIQUE(task_id) WHERE node_role='start'`。
- `UNIQUE(task_id) WHERE node_role='end'`。
- 一个 Node 至多一个 `assignee_agent_instance_id`；一个 L2 可指多个 Node。
- Start/End 必须 `kind='marker'` 且无 assignee；普通节点 `kind IN ('agent','human')`。表级 CHECK：`(node_role IN ('start','end') AND kind='marker' AND assignee_agent_id IS NULL AND assignee_agent_instance_id IS NULL) OR (node_role='normal' AND kind IN ('agent','human'))`。
- **`l1_owner` 实例化解析**：`task_create` 时把模板 `assignee_kind='l1_owner'` 解析为 `tasks.l1_agent_id` / `l1_agent_instance_id`，写入 `nodes.assignee_*`；`nodes` 不存 `assignee_kind`，非空 assignee 即已指派。
- `CHECK(status IN ('not_started','running','blocked','completed'))`；`CHECK(is_ready IN (0,1) AND (status='not_started' OR is_ready=0))`；`CHECK((status='blocked' AND blocked_reason IS NOT NULL AND blocked_reason IN ('human','external','failed')) OR (status<>'blocked' AND blocked_reason IS NULL))`。
- `blocked_reason`：human/external/failed；**“等待依赖”不算 blocked**，用 `is_ready=0/1` 区分。
- `is_ready` 由 reconcile 维护：`status='not_started'` 且所有 flow 入边源节点 completed → 1。
- 冻结：Task completed/terminated 后拒绝新 run/就绪派发。

### 2.6 node_edges

`node_edges`：`id`、`task_id`、`from_node_id`、`to_node_id`、`kind(flow/rework)`、`guard_json`、`max_iterations`、`current_iterations INTEGER NOT NULL DEFAULT 0`、`label`、`created_at`。
- `UNIQUE(task_id,from_node_id,to_node_id,kind)`；`CHECK(from_node_id<>to_node_id)`；`CHECK(kind IN ('flow','rework'))`。
- rework 必须有 guard 与 max；`guard_json` 只是**展示/说明**，Host 不对自然语言做求值。
- **rework 触发必须显式**：`task_complete(node_id, rework_edge_id?, reason?)` 传入 `rework_edge_id` 时，Host 校验该边是当前节点的 `rework` 出边且 `current_iterations < max_iterations`，然后递增 `current_iterations` 并执行回跳；不传则走 `flow`。
- 表级 CHECK：`current_iterations>=0 AND (max_iterations IS NULL OR current_iterations<=max_iterations)`；`(kind='flow' AND max_iterations IS NULL) OR (kind='rework' AND guard_json IS NOT NULL AND length(trim(guard_json))>0 AND max_iterations>=1)`。
- `current_iterations` 由触发 rework 的事务递增，达到 max 置 blocked；与 `node_runs.iteration` 解耦。
- Start 无入边；End 无出边；端点同 Task。

### 2.7 agent_instances

`agent_instances`：`id`、`workspace_id`、`root_session_id`、`task_id`、`agent_id`、`parent_agent_instance_id`、`kind(L1/L2)`、`is_task_owner INTEGER NOT NULL DEFAULT 0`、`role`、`depth`、`seq`、`runtime_name`、`display_name`、`path`、`session_id`、`status`、`spawned_at`、`closed_at`。
- `UNIQUE(root_session_id,path)`、`UNIQUE(root_session_id,runtime_name)`、`UNIQUE(session_id) WHERE session_id IS NOT NULL`。
- `UNIQUE(task_id) WHERE is_task_owner=1 AND task_id IS NOT NULL`。
- 表级 CHECK：`(kind='L1' AND depth=1 AND parent_agent_instance_id IS NULL AND ((is_task_owner=1 AND task_id IS NOT NULL) OR (is_task_owner=0 AND task_id IS NULL))) OR (kind='L2' AND depth=2 AND is_task_owner=0 AND task_id IS NOT NULL AND parent_agent_instance_id IS NOT NULL)`。
- **Task L1 owner**：`kind='L1'`、`is_task_owner=1`、`task_id=task`、`parent=NULL`、`depth=1`；一 Task 一个。
- **L1-X 专家**：`kind='L1'`、`is_task_owner=0`、`task_id=NULL`、`parent=NULL`、`depth=1`；同 L0 跨 Task 复用。
- **L2**：`kind='L2'`、`is_task_owner=0`、`task_id=task`、`parent` 指向 L1（owner 或团队专家）、`depth=2`；一个 L2 可接多个 Node。
- Node 的 `assignee_agent_instance_id` 与 Task 的 `root_session_id` 必须一致。
- L1-X 派生：DSH `startActivation.parent = ctx.subagents.rootOf(caller)`；否则会变成 depth 2。

### 2.8 node_runs

`node_runs`：`id`、`node_id`、`agent_instance_id`、`iteration`、`status`、`started_at`、`ended_at`、`prompt_snapshot`、`skills_snapshot`、`result_json`、`created_at`。
- `UNIQUE(node_id,iteration)`；`UNIQUE(node_id) WHERE status='running'`。
- `CHECK(iteration>=1)`；`CHECK(status IN ('running','completed','failed','aborted'))`。
- 人执行时 `agent_instance_id` 为空。
- **iteration 规则**：不论正向就绪还是 rework 重入，新建 run 一律取 `COALESCE((SELECT MAX(iteration) FROM node_runs WHERE node_id=:node_id),0)+1`；这是节点级单调序号，与 `node_edges.current_iterations`（边级触发次数）解耦。
- rework 重入时原 run 保留；新 run 是节点第 N+1 次执行。

### 2.9 events / reminders / task_artifacts / agent_messages

`events`：`id`、`task_id`、`node_id`、`run_id`、`subject_kind(task/node/run/task_agent/agent)`、`type`、`from_status`、`to_status`、`actor_agent_id`（角色/真人）、`actor_agent_instance_id`（具体实例）、`note`、`created_at`。
- 人操作：`actor_agent_id` 填 `agents.kind='human'` 的 Geeson 行，实例为空。
- Agent 操作：两个都填；会话级追溯用实例。

`reminders`：`id`、`task_id`、`node_id`、`kind`、`due_at`、`sent_at`、`acknowledged_at`、`created_at`。

`task_artifacts`：`id`、`task_id`、`node_id`、`kind`、`title`、`value`、`created_by_agent_id`、`created_by_agent_instance_id`、`created_at`。

`agent_messages`：`id`、`root_session_id TEXT NOT NULL`、`task_id TEXT NULL`、`node_id TEXT NULL`、`from_kind(agent_instance/l0/human)`、`from_agent_instance_id TEXT NULL`、`from_session_id TEXT NULL`、`from_agent_id TEXT NULL`、`to_kind`、`to_agent_instance_id TEXT NULL`、`to_session_id TEXT NULL`、`to_agent_id TEXT NULL`、`kind(report/ask/escalate/notify)`、`summary`、`created_at`。
- 表级 CHECK（发送方）：`(from_kind='agent_instance' AND from_agent_instance_id IS NOT NULL) OR (from_kind='l0' AND from_session_id IS NOT NULL AND from_agent_instance_id IS NULL) OR (from_kind='human' AND from_agent_id IS NOT NULL AND from_agent_instance_id IS NULL)`；接收方同构。
- 支持 L2→L0（to_kind='l0'）、L2→L1-X（to instance，task_id 可空）、跨 Task 同 L0。
- 不存全文；原文在 DSH 会话日志。
- 索引：`(task_id,created_at)`、`(root_session_id,created_at)`、`(from_agent_instance_id)`、`(to_agent_instance_id)`。

## 3. 外键与删除

| 子表 | 列 | 动作 |
|---|---|---|
| graph_nodes/edges/assignments | graph_version_id | CASCADE（只允许删草稿） |
| graph_versions | based_on_version_id | SET NULL |
| tasks | l1_agent_instance_id | SET NULL DEFERRABLE |
| tasks | completed_end_node_id | SET NULL DEFERRABLE |
| nodes | task_id | CASCADE |
| nodes | assignee_agent_id | RESTRICT |
| nodes | assignee_agent_instance_id | SET NULL |
| node_edges | task_id | CASCADE |
| node_runs | node_id | CASCADE |
| node_runs | agent_instance_id | SET NULL |
| agent_instances | task_id | CASCADE（L2）；L1-X 为 NULL |
| agent_instances | parent_agent_instance_id | SET NULL |
| events | task_id | CASCADE |
| events | node_id/run_id/actor_instance | SET NULL |
| reminders | task_id | CASCADE |
| task_artifacts | task_id | CASCADE |
| agent_messages | task_id | SET NULL |
| agent_messages | from/to instance | SET NULL |
| agent_skills | agent_id | CASCADE |
| graphs / agents | 被引用 | RESTRICT（防误硬删） |

- 业务表不硬删；上面的 CASCADE 只服务测试/草稿清理。
- 循环 FK 用 `DEFERRABLE INITIALLY DEFERRED`；插入顺序：task → L1 instance → update task。

## 4. 索引

```sql
CREATE UNIQUE INDEX ux_graphs_key ON graphs(workspace_id,key);
CREATE UNIQUE INDEX ux_gv ON graph_versions(graph_id,version);
CREATE UNIQUE INDEX ux_gv_draft ON graph_versions(graph_id) WHERE status='draft';
CREATE UNIQUE INDEX ux_gn_key ON graph_nodes(graph_version_id,key);
CREATE UNIQUE INDEX ux_gn_key_kind ON graph_nodes(graph_version_id,key,kind);
CREATE UNIQUE INDEX ux_gn_start ON graph_nodes(graph_version_id) WHERE node_role='start';
CREATE UNIQUE INDEX ux_gn_end ON graph_nodes(graph_version_id) WHERE node_role='end';
CREATE UNIQUE INDEX ux_ge ON graph_edges(graph_version_id,from_key,to_key,kind);
CREATE UNIQUE INDEX ux_na ON node_assignments(graph_version_id,node_key);
CREATE UNIQUE INDEX ux_agents_name ON agents(workspace_id,name) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX ux_agent_skills ON agent_skills(agent_id,skill_key);
CREATE UNIQUE INDEX ux_tasks_display ON tasks(workspace_id,display_id);
CREATE INDEX ix_tasks_root ON tasks(root_session_id,status);
CREATE INDEX ix_tasks_graph ON tasks(graph_id,graph_version_id,status);
CREATE UNIQUE INDEX ux_nodes_display ON nodes(task_id,display_id);
CREATE UNIQUE INDEX ux_nodes_start ON nodes(task_id) WHERE node_role='start';
CREATE UNIQUE INDEX ux_nodes_end ON nodes(task_id) WHERE node_role='end';
CREATE INDEX ix_nodes_task_status ON nodes(task_id,status);
CREATE INDEX ix_nodes_ready ON nodes(task_id,is_ready) WHERE status='not_started';
CREATE INDEX ix_nodes_assignee ON nodes(assignee_agent_instance_id);
CREATE UNIQUE INDEX ux_ne ON node_edges(task_id,from_node_id,to_node_id,kind);
CREATE UNIQUE INDEX ux_ai_path ON agent_instances(root_session_id,path);
CREATE UNIQUE INDEX ux_ai_runtime ON agent_instances(root_session_id,runtime_name);
CREATE UNIQUE INDEX ux_ai_session ON agent_instances(session_id) WHERE session_id IS NOT NULL;
CREATE UNIQUE INDEX ux_ai_owner ON agent_instances(task_id) WHERE is_task_owner=1 AND task_id IS NOT NULL;
CREATE INDEX ix_ai_task ON agent_instances(task_id);
CREATE INDEX ix_ai_parent ON agent_instances(parent_agent_instance_id);
CREATE UNIQUE INDEX ux_run_iter ON node_runs(node_id,iteration);
CREATE UNIQUE INDEX ux_run_active ON node_runs(node_id) WHERE status='running';
CREATE INDEX ix_events_task ON events(task_id,created_at);
CREATE INDEX ix_events_node ON events(node_id,created_at) WHERE node_id IS NOT NULL;
CREATE INDEX ix_reminders_due ON reminders(due_at) WHERE acknowledged_at IS NULL;
CREATE INDEX ix_artifacts_task ON task_artifacts(task_id);
CREATE INDEX ix_messages_task ON agent_messages(task_id,created_at);
CREATE INDEX ix_messages_root ON agent_messages(root_session_id,created_at);
CREATE INDEX ix_messages_from ON agent_messages(from_agent_instance_id) WHERE from_agent_instance_id IS NOT NULL;
CREATE INDEX ix_messages_to ON agent_messages(to_agent_instance_id) WHERE to_agent_instance_id IS NOT NULL;
```

## 5. 状态机

### 5.1 Node

- `not_started`（`is_ready=0/1`）→ `running` → `completed`。
- `running` → `blocked`（human/external/failed）→ `running` / `completed`。
- 同一 iteration 内 completed 不可重复认领；rework 重置是唯一例外。
- **rework 触发**：源 Node 负责人调用 `task_complete(node_id, rework_edge_id, reason)` 显式指定回边；Host 不解析 `guard_json` 自然语言。校验边属于该源 Node、`kind='rework'`、`current_iterations < max_iterations`；然后：
  - 目标 Node、回跳路径中间 Node、源 Node 统一置 `status='not_started'`，清 `blocked_reason`；
  - `node_edges.current_iterations += 1`；
  - **不直接插 running run、不直接置 running**；由 `reconcile` 重算目标 `is_ready=1` 并通知负责人调用 `task_run_start`，避免与 `ux_run_active` 撞；
  - 新 run 的 `iteration = MAX(iteration)+1`（节点级）。
- `is_ready` 只由 flow 入边计算；rework 不参与首次就绪。

### 5.2 Task

- `not_started`：无 running，所有 Node not_started。
- `running`：至少一个 Node running。
- `blocked`：无 running，且至少一个 Node blocked（human/external/failed）。
- `completed`：唯一 End completed 且无 running。
- `terminated`：人工关闭（`task_terminate(task_id, outcome='cancel'|'abort', reason)`，直接写 `tasks.outcome`，不等 End）。
- 正常完成：唯一 End completed 且无 running；`tasks.outcome = End.outcome`（默认 success）。
- 完成/终止后冻结：拒绝 task_run_start、就绪通知、新 run；终止时清理 running/blocked 子节点与未确认 reminders。
- `completed_end_node_id` 记录 End；`outcome` 记录正常完成或中途终止的结果。

### 5.3 End

- Start：实例化时自动 completed。
- End：`kind='marker'` 且所有 flow 入边源节点 completed 时，reconcile 自动 completed。
- 只有一个 End；Start/End 都有部分唯一索引。
- End 完成 → Task completed（无 running）；冻结其余 Node。
- 不存在多 End 条件分支；备选结果用 End.outcome。

## 6. DSH 与技术约束

- **库路径**：以 `workspaceRegistry` 注册的 workspace 根为准；不用裸 `session.cwd`。若会话在 `.worktrees/slot-*`，用 `git rev-parse --git-common-dir` 归一到主仓库根，确保同一 workspace 一个 `.piline/piline.db`。
- **面板**：`main` 是 root scope，无 session 绑定；不提供工作区下拉，绑定 DSH 当前 workspace；打开库时校验 `meta.workspace_id` 与 workspaceRegistry 当前 ID 一致，不一致告警/迁移。
- **单连接**：Host 进程内按 `realpath(dbPath)` 维护单例 `DatabaseSync`；跨进程/升级用 `BEGIN IMMEDIATE` 抢写锁，迁移前 `backup()`。
- **L1-X 派生**：`startActivation.parent = ctx.subagents.rootOf(caller)`；L2 用 L1 作 parent。
- **人工确认/催办**：无 `sender: Agent`；先 `ctx.agents.resume(rootSessionId)` 拿 rootAgent，再用 `rootAgent` 作 sender 或 `ctx.subagents.prompt`。
- **重启恢复**：插件加载时先 `resume(rootSessionId)`，再 reconcile/sendMessage。
- **会话跳转**：`ctx.uiWorkspace.openSession(sessionId | SubagentAddress)`；打开后如未切回 conversation，补 `ctx.layout.selectPanel(null)`；归档先 unarchive；人是负责人无 session。
- **Skills**：以 `ctx.skills.list({cwd})` 为权威；缺失硬阻塞发布/启动。
- **SQLite**：`node:sqlite DatabaseSync`；每个 `new DatabaseSync()` 连接在事务外先跑 `PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;`。`foreign_keys` 是连接级，漏设会让 CASCADE/RESTRICT/DEFERRED 静默失效。
- **事务**：统一 `withImmediateTx(db, fn)`：`BEGIN IMMEDIATE` → `try fn()` → `COMMIT`；`catch` 必须显式 `ROLLBACK` 再抛。`DatabaseSync` 不会自动回滚，裸 `BEGIN` 抛异常会把连接卡在未提交事务。
- **循环 FK**：`tasks.l1_agent_instance_id` ↔ `agent_instances.task_id` 的 `DEFERRABLE INITIALLY DEFERRED` 只在显式事务的 `COMMIT` 时校验；`task → L1 instance → update task` 必须在同一个 `withImmediateTx` 内，不能 autocommit 分三条。
- **DDL 触发器**：发布版本不可变（`graph_versions`/`graph_nodes`/`graph_edges`/`node_assignments` 的 `BEFORE UPDATE/DELETE` 拒绝 published）；`node_assignments` 的 agent 类型一致；`node_edges` 同 Task 且 from≠End/to≠Start；`nodes` 的 assignee 类型与 kind 一致。

## 7. 迁移

1. 创建 `.piline/`、`logs/`、`backup/`；`.git/info/exclude` 追加 `.piline/`。
2. 打开库设 PRAGMA。
3. 按 `meta.schema_version` 事务迁移。
4. 初始化 Geeson、默认 settings、`next_task_seq=1`。
5. 升级前备份，保留 5 份。

## 8. 仍待确认

1. End 的 `outcome` 枚举（success/cancel/abort）是否够用。
2. L1-X 团队实例是否允许跨 Task 复用；当前允许（`task_id=NULL`）。
3. `agent_snapshot_json` 字段边界：已定包含 name/display_name/role/tier/model/avatar_color/avatar_seed/base_prompt/skills。
4. 面板默认工作区：已定不提供下拉，绑定 DSH 当前 workspace。
5. 事件 `from_status/to_status` 的域校验放在应用层还是触发器。
