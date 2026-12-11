# PiLine 数据模型（v0.5 · SQLite）

> **已被 `data-model-v0.6.md` 取代**（2026-12-06 评审修订；v0.6 修 P0/P1，单 End、L1 默认、外键、通信表等）。本文件仅留历史。
> **增量（2026-12-09，v14）**：工作区库新增 `workspace_settings`（STRICT KV；键 `project_prompt`＝项目提示词原文）。详见 `data-model-v0.6.md` §2.1.1 与 `runtime-protocol-v1.md`「项目提示词」节；本文件其余内容仍是历史稿。

> 状态：设计草案，待独立评审后落 DDL。
> 对应 PRD：`business/产品/PiLine插件-PRD.md` v0.5。
> 对应交互稿：`dsh-plugin/design/interaction-prototype.html` v0.4。
> 目标库：`<workspace>/.piline/piline.db`，SQLite 3（WAL）。

---

## 1. 约定

- **ID**：`TEXT`，应用层生成 ULID / UUIDv7；不用 SQLite 自增做业务主键。
- **时间**：`INTEGER`，Unix 毫秒 UTC；UI 转本地时区。
- **布尔**：`INTEGER` 0/1，列名带 `is_` 或语义明确。
- **枚举**：`TEXT` + `CHECK`；SQLite 无原生 enum。
- **JSON**：`TEXT`，列名带 `_json`；仅用于 guard、config、快照等半结构化字段。
- **外键**：连接时 `PRAGMA foreign_keys = ON`；业务删除一律软删，硬删仅限草稿/测试库。
- **软删**：`agents.deleted_at`、`graphs.archived_at`；`tasks.closed_at` 是业务关闭，不是软删。
- **唯一性**：软删表用部分唯一索引 `WHERE deleted_at IS NULL`。
- **写并发**：单写连接；`busy_timeout=5000`；WAL；长事务禁止。
- **迁移**：`meta.schema_version`，迁移前备份 `piline.db`。

---

## 2. 关系总览

```
graphs 1─n graph_versions 1─n graph_nodes
                        1─n graph_edges
                        1─n node_assignments
agents 1─n agent_skills
tasks 1─n nodes 1─n node_edges
            1─n node_runs
tasks 1─n agent_instances（L1/L2；L1-X 的 task_id 可空）
tasks 1─n task_artifacts
tasks 1─n events
tasks 1─n reminders
tasks 1─n agent_messages
```

- **Task 是唯一容器**；Nodes 平级，只有依赖边，没有 `parent_node_id`。
- **Node 有且只有一个 Start**；End 可以多个；Start/End 用 `node_role` 标记。
- **Agent 层级**是 L0 → L1 → L2；与 Node 的平级关系无关。
- **一个工作区多个 L0**：`tasks.root_session_id` 区分不同 subagent tree。

---

## 3. 表定义

### 3.1 `meta`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | INTEGER | PK, CHECK(id = 1) | 单行 |
| `schema_version` | INTEGER | NOT NULL | 迁移版本 |
| `workspace_path` | TEXT | NOT NULL | 绝对路径 |
| `instance_id` | TEXT | NOT NULL | 安装实例 |
| `created_at` | INTEGER | NOT NULL | |
| `updated_at` | INTEGER | NOT NULL | |

### 3.2 `settings`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `key` | TEXT | PK | |
| `value` | TEXT | NOT NULL | JSON 或标量 |
| `updated_at` | INTEGER | NOT NULL | |

### 3.3 `graphs`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `workspace_id` | TEXT | NOT NULL | DSH 工作区 |
| `key` | TEXT | NOT NULL | 稳定 key |
| `name` | TEXT | NOT NULL | 显示名 |
| `description` | TEXT | NOT NULL DEFAULT '' | |
| `created_at` | INTEGER | NOT NULL | |
| `updated_at` | INTEGER | NOT NULL | |
| `archived_at` | INTEGER | NULL | 软删 |

- `UNIQUE(workspace_id, key)`；归档后 key 不复用，避免引用歧义。

### 3.4 `graph_versions`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `graph_id` | TEXT | NOT NULL, FK graphs(id) | |
| `version` | INTEGER | NOT NULL, >0 | 从 1 递增 |
| `status` | TEXT | NOT NULL, CHECK IN ('draft','published') | |
| `based_on_version_id` | TEXT | NULL, FK graph_versions(id) | 草稿基线 |
| `created_at` | INTEGER | NOT NULL | |
| `published_at` | INTEGER | NULL | 发布时写 |
| `published_by` | TEXT | NULL | 人/会话 |

- `UNIQUE(graph_id, version)`。
- 部分唯一：`UNIQUE(graph_id) WHERE status='draft'`，每图最多一个草稿。
- 发布后整行不可变；改版 = 新草稿 → 新版本。

### 3.5 `graph_nodes`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `graph_version_id` | TEXT | NOT NULL, FK graph_versions(id) ON DELETE CASCADE | |
| `key` | TEXT | NOT NULL | 版本内稳定 key |
| `name` | TEXT | NOT NULL | |
| `kind` | TEXT | NOT NULL, CHECK IN ('marker','task','human') | marker 用于纯 Start/End |
| `node_role` | TEXT | NOT NULL DEFAULT 'normal', CHECK IN ('start','end','normal') | |
| `sort_order` | INTEGER | NOT NULL DEFAULT 0 | 显式节点顺序：保存时＝提交数组下标（0,1,2…），读取一律 `ORDER BY sort_order, id`；横向布局下 `layout_y/created_at` 无法定序（v16 迁移回填存量） |
| `position` | INTEGER | NOT NULL DEFAULT 0 | 展示排序 |
| `layout_x` | INTEGER | NOT NULL DEFAULT 0 | |
| `layout_y` | INTEGER | NOT NULL DEFAULT 0 | |
| `prompt` | TEXT | NOT NULL DEFAULT '' | 启动提示词 |
| `outcome` | TEXT | NULL | End 的结果标签，如 success/cancel |
| `config_json` | TEXT | NOT NULL DEFAULT '{}' | 预留 |

- `UNIQUE(graph_version_id, key)`。
- 部分唯一：`UNIQUE(graph_version_id) WHERE node_role='start'`，保证一个 Start。
- 发布校验：至少一个 `node_role='end'`；Start 无入边；End 无出边；所有节点从 Start 可达。
- Start/End 的 `kind='marker'` 时 `node_assignments` 不建行。

### 3.6 `graph_edges`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `graph_version_id` | TEXT | NOT NULL, FK graph_versions(id) ON DELETE CASCADE | |
| `from_key` | TEXT | NOT NULL | graph_nodes.key |
| `to_key` | TEXT | NOT NULL | graph_nodes.key |
| `kind` | TEXT | NOT NULL DEFAULT 'flow', CHECK IN ('flow','rework','condition') | |
| `guard_json` | TEXT | NULL | 条件；rework 必填 |
| `max_iterations` | INTEGER | NULL, >0 | rework 必填 |
| `label` | TEXT | NULL | |

- `UNIQUE(graph_version_id, from_key, to_key, kind)`。
- `CHECK(from_key <> to_key)`。
- rework 必须 `guard_json IS NOT NULL AND max_iterations IS NOT NULL`（应用校验，SQLite CHECK 可写简化式）。
- Start 不允许入边；End 不允许出边（应用校验）。

### 3.7 `node_assignments`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `graph_version_id` | TEXT | NOT NULL, FK graph_versions(id) ON DELETE CASCADE | |
| `node_key` | TEXT | NOT NULL | |
| `assignee_kind` | TEXT | NOT NULL, CHECK IN ('l1_owner','agent','human') | |
| `agent_id` | TEXT | NULL, FK agents(id) | l1_owner 时为空 |

- `UNIQUE(graph_version_id, node_key)`：一个 Node 一个指派。
- `CHECK`：`assignee_kind='l1_owner' AND agent_id IS NULL` 或 `assignee_kind IN ('agent','human') AND agent_id IS NOT NULL`。
- `l1_owner` 在运行期解析为该 Task 的 L1 `agent_instance`；`agent` 可指 L1 专家或 L2；`human` 指真人。
- Start/End 不建 assignment。

### 3.8 `agents`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `workspace_id` | TEXT | NOT NULL | |
| `kind` | TEXT | NOT NULL, CHECK IN ('agent','human') | |
| `tier` | TEXT | NOT NULL, CHECK IN ('L1','L2','both','human') | 展示/筛选；不硬限制 |
| `name` | TEXT | NOT NULL | 运行时名基础 |
| `display_name` | TEXT | NOT NULL | UI 名 |
| `role` | TEXT | NOT NULL DEFAULT '' | 架构师/开发/调研等 |
| `avatar_color` | TEXT | NOT NULL DEFAULT '#475569' | |
| `base_prompt` | TEXT | NOT NULL DEFAULT '' | |
| `model` | TEXT | NULL | 可选模型 |
| `created_at` | INTEGER | NOT NULL | |
| `updated_at` | INTEGER | NOT NULL | |
| `deleted_at` | INTEGER | NULL | 软删 |

- 部分唯一：`UNIQUE(workspace_id, name) WHERE deleted_at IS NULL`。
- 真人行：`kind='human'`、`tier='human'`、`base_prompt=''`、无 skills。
- `tier` 只是角色标签；Node 指派不因 tier 被数据库阻断。

### 3.9 `agent_skills`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `agent_id` | TEXT | NOT NULL, FK agents(id) ON DELETE CASCADE | |
| `skill_key` | TEXT | NOT NULL | |
| `source_root` | TEXT | NOT NULL | ~/.agents/skills 等 |
| `path` | TEXT | NOT NULL | 绝对/工作区相对 |
| `required` | INTEGER | NOT NULL DEFAULT 1 | |
| `status` | TEXT | NOT NULL DEFAULT 'unchecked', CHECK IN ('valid','missing','unchecked') | |
| `validated_at` | INTEGER | NULL | |

- `UNIQUE(agent_id, skill_key)`。

### 3.10 `tasks`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `workspace_id` | TEXT | NOT NULL | |
| `display_id` | TEXT | NOT NULL | T01 |
| `root_session_id` | TEXT | NOT NULL | L0 会话 |
| `source_session_id` | TEXT | NOT NULL | 发起会话 |
| `graph_id` | TEXT | NOT NULL, FK graphs(id) | |
| `graph_version_id` | TEXT | NOT NULL, FK graph_versions(id) | 钉住版本 |
| `title` | TEXT | NOT NULL | |
| `description` | TEXT | NOT NULL DEFAULT '' | 共享空间上下文 |
| `l1_agent_instance_id` | TEXT | NULL, FK agent_instances(id) | Task L1 owner |
| `status` | TEXT | NOT NULL DEFAULT 'not_started', CHECK IN ('not_started','running','blocked','completed','terminated') | 派生缓存 |
| `status_reason` | TEXT | NULL | |
| `completed_end_node_id` | TEXT | NULL, FK nodes(id) | 哪个 End 结束 |
| `priority` | INTEGER | NOT NULL DEFAULT 2, CHECK 0..4 | P0–P4（v2 自动化） |
| `cycle` | TEXT | NOT NULL DEFAULT '' | Cycle 名称快照（v2） |
| `module` | TEXT | NOT NULL DEFAULT '' | 模块标签（v11，空串＝未归属模块） |
| `temp_dir` | TEXT | NOT NULL DEFAULT '' | 任务共享临时目录（v2） |
| `revision` | INTEGER | NOT NULL DEFAULT 1, CHECK ≥1 | 乐观锁版本（v2） |
| `archived_at` | INTEGER | NULL | 归档软删（v2） |
| `created_at` | INTEGER | NOT NULL | |
| `updated_at` | INTEGER | NOT NULL | |
| `closed_at` | INTEGER | NULL | 人工关闭 |

- `UNIQUE(workspace_id, display_id)`。
- `ix_tasks_root_status(root_session_id, status)`、`ix_tasks_graph(graph_id)`。
- `l1_agent_instance_id` 与 `agent_instances.task_id` 是循环 FK；插入顺序：task → L1 instance → update task；FK 用 `DEFERRABLE INITIALLY DEFERRED` 或先 NULL。
- `completed_end_node_id` 必须属于同一 task（应用校验；SQLite 无法跨表 CHECK）。

### 3.11 `nodes`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `task_id` | TEXT | NOT NULL, FK tasks(id) | 唯一容器 |
| `display_id` | TEXT | NOT NULL | N1..Nn / S / E |
| `template_node_key` | TEXT | NULL | 来自 graph_nodes.key |
| `name` | TEXT | NOT NULL | |
| `kind` | TEXT | NOT NULL, CHECK IN ('marker','task','human') | |
| `node_role` | TEXT | NOT NULL DEFAULT 'normal', CHECK IN ('start','end','normal') | |
| `status` | TEXT | NOT NULL DEFAULT 'not_started', CHECK IN ('not_started','running','blocked','completed') | |
| `assignee_agent_id` | TEXT | NULL, FK agents(id) | 计划负责人/真人 |
| `assignee_agent_instance_id` | TEXT | NULL, FK agent_instances(id) | 实际 L1/L2 实例 |
| `prompt` | TEXT | NOT NULL DEFAULT '' | 实例快照 |
| `blocked_reason` | TEXT | NULL | |
| `layout_x` | INTEGER | NOT NULL DEFAULT 0 | 实例快照 |
| `layout_y` | INTEGER | NOT NULL DEFAULT 0 | |
| `outcome` | TEXT | NULL | End 结果 |
| `created_at` | INTEGER | NOT NULL | |
| `updated_at` | INTEGER | NOT NULL | |

- **没有 `parent_node_id`**。
- `UNIQUE(task_id, display_id)`。
- 部分唯一：`UNIQUE(task_id) WHERE node_role='start'`。
- `ix_nodes_task_status(task_id, status)`、`ix_nodes_assignee_instance(assignee_agent_instance_id)`。
- 一个 Node 至多一个 `assignee_agent_instance_id`；一个 L2 可指多个 Node。
- Start/End `kind='marker'` 时两个 assignee 均为空；End 若 `kind='human'` 可指真人。
- 应用校验：Start 无入边、End 无出边、至少一个 End、所有 Node 可达。

### 3.12 `node_edges`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `task_id` | TEXT | NOT NULL, FK tasks(id) | |
| `from_node_id` | TEXT | NOT NULL, FK nodes(id) | |
| `to_node_id` | TEXT | NOT NULL, FK nodes(id) | |
| `kind` | TEXT | NOT NULL DEFAULT 'flow', CHECK IN ('flow','rework','condition') | |
| `guard_json` | TEXT | NULL | rework 必填 |
| `max_iterations` | INTEGER | NULL, >0 | rework 必填 |
| `label` | TEXT | NULL | |
| `created_at` | INTEGER | NOT NULL | |

- `UNIQUE(task_id, from_node_id, to_node_id, kind)`。
- `CHECK(from_node_id <> to_node_id)`。
- `ix_node_edges_task(task_id)`。
- 应用校验：Start 无入边、End 无出边；rework 有 guard 与上限。
- 跨 Task 的边不允许（端点必须同 task；应用校验）。

### 3.13 `agent_instances`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `workspace_id` | TEXT | NOT NULL | |
| `root_session_id` | TEXT | NOT NULL | 所属 L0 树 |
| `task_id` | TEXT | NULL, FK tasks(id) | L1-X 专家可为空 |
| `agent_id` | TEXT | NOT NULL, FK agents(id) | 角色配置 |
| `parent_agent_instance_id` | TEXT | NULL, FK agent_instances(id) | L2 指向 L1 |
| `kind` | TEXT | NOT NULL, CHECK IN ('L1','L2') | |
| `role` | TEXT | NOT NULL DEFAULT '' | 负责人/架构师/开发等 |
| `depth` | INTEGER | NOT NULL, >=1 | L1=1, L2=2 |
| `seq` | INTEGER | NOT NULL, >=1 | 同父下序号 |
| `runtime_name` | TEXT | NOT NULL | l2-c4 |
| `display_name` | TEXT | NOT NULL | L2-C4 |
| `path` | TEXT | NOT NULL | l1-c/l2-c4 |
| `session_id` | TEXT | NULL | DSH SessionId |
| `status` | TEXT | NOT NULL DEFAULT 'spawned', CHECK IN ('spawned','active','idle','closed') | |
| `spawned_at` | INTEGER | NOT NULL | |
| `closed_at` | INTEGER | NULL | |

- `UNIQUE(root_session_id, path)`。
- `UNIQUE(root_session_id, runtime_name)`。
- 部分唯一：`UNIQUE(session_id) WHERE session_id IS NOT NULL`。
- 部分唯一：`UNIQUE(task_id) WHERE kind='L1' AND task_id IS NOT NULL`（一个 Task 一个 L1 owner）。
- `ix_agent_instances_task(task_id)`、`ix_agent_instances_parent(parent_agent_instance_id)`。
- L1-X 专家：`task_id IS NULL`、`kind='L1'`、`depth=1`、`parent_agent_instance_id IS NULL`；可服务同一 L0 下多个 Task。
- L2：`task_id` 必填、`parent_agent_instance_id` 指向 L1、`depth=2`；`role` 可为开发/调研等。
- `parent_agent_instance_id` 的 `root_session_id` 必须与子一致（应用校验）。
- `tasks.l1_agent_instance_id` 指向 `kind='L1' AND task_id=task` 的实例。

### 3.14 `node_runs`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `node_id` | TEXT | NOT NULL, FK nodes(id) | |
| `agent_instance_id` | TEXT | NULL, FK agent_instances(id) | 人执行时为空 |
| `iteration` | INTEGER | NOT NULL DEFAULT 1, >=1 | 环的圈数 |
| `status` | TEXT | NOT NULL DEFAULT 'running', CHECK IN ('running','completed','blocked','failed') | |
| `started_at` | INTEGER | NOT NULL | |
| `ended_at` | INTEGER | NULL | |
| `prompt_snapshot` | TEXT | NOT NULL DEFAULT '' | |
| `skills_snapshot` | TEXT | NOT NULL DEFAULT '[]' | JSON |
| `result_json` | TEXT | NOT NULL DEFAULT '{}' | |
| `created_at` | INTEGER | NOT NULL | |

- `UNIQUE(node_id, iteration)`。
- 部分唯一：`UNIQUE(node_id) WHERE status='running'`（一个 Node 同时一个活跃 run）。
- `ix_node_runs_agent(agent_instance_id)`。

### 3.15 `events`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `task_id` | TEXT | NOT NULL, FK tasks(id) | |
| `node_id` | TEXT | NULL, FK nodes(id) | |
| `run_id` | TEXT | NULL, FK node_runs(id) | |
| `type` | TEXT | NOT NULL | status_changed/assigned/gate... |
| `from_status` | TEXT | NULL | |
| `to_status` | TEXT | NULL | |
| `actor_agent_id` | TEXT | NULL, FK agents(id) | |
| `note` | TEXT | NOT NULL DEFAULT '' | |
| `created_at` | INTEGER | NOT NULL | |

- `ix_events_task_created(task_id, created_at)`。

### 3.16 `reminders`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `task_id` | TEXT | NOT NULL, FK tasks(id) | |
| `node_id` | TEXT | NULL, FK nodes(id) | |
| `kind` | TEXT | NOT NULL | gate/blocked/stale |
| `due_at` | INTEGER | NOT NULL | |
| `sent_at` | INTEGER | NULL | |
| `acknowledged_at` | INTEGER | NULL | |
| `created_at` | INTEGER | NOT NULL | |

- `ix_reminders_due(due_at) WHERE acknowledged_at IS NULL`。

### 3.17 `task_artifacts`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `task_id` | TEXT | NOT NULL, FK tasks(id) | |
| `node_id` | TEXT | NULL, FK nodes(id) | |
| `kind` | TEXT | NOT NULL | link/file/note |
| `title` | TEXT | NOT NULL | |
| `value` | TEXT | NOT NULL | URL/路径/文本 |
| `created_by_agent_id` | TEXT | NULL, FK agents(id) | |
| `created_at` | INTEGER | NOT NULL | |

- `ix_task_artifacts_task(task_id)`。

### 3.18 `agent_messages`

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK | |
| `task_id` | TEXT | NOT NULL, FK tasks(id) | |
| `from_agent_instance_id` | TEXT | NOT NULL, FK agent_instances(id) | |
| `to_agent_instance_id` | TEXT | NOT NULL, FK agent_instances(id) | |
| `node_id` | TEXT | NULL, FK nodes(id) | |
| `kind` | TEXT | NOT NULL DEFAULT 'report' | report/ask/escalate/notify |
| `summary` | TEXT | NOT NULL | 摘要；原文在 DSH 会话日志 |
| `created_at` | INTEGER | NOT NULL | |

- `ix_agent_messages_task(task_id, created_at)`。
- 不存全文；全文以 DSH session 为准。

---

## 4. 索引清单

```sql
CREATE UNIQUE INDEX ux_meta_single ON meta(id);
CREATE UNIQUE INDEX ux_graphs_key ON graphs(workspace_id, key);
CREATE UNIQUE INDEX ux_graph_versions ON graph_versions(graph_id, version);
CREATE UNIQUE INDEX ux_graph_draft ON graph_versions(graph_id) WHERE status = 'draft';
CREATE UNIQUE INDEX ux_graph_nodes_key ON graph_nodes(graph_version_id, key);
CREATE UNIQUE INDEX ux_graph_start ON graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_graph_edges ON graph_edges(graph_version_id, from_key, to_key, kind);
CREATE UNIQUE INDEX ux_node_assignments ON node_assignments(graph_version_id, node_key);
CREATE UNIQUE INDEX ux_agents_name ON agents(workspace_id, name) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX ux_agent_skills ON agent_skills(agent_id, skill_key);
CREATE UNIQUE INDEX ux_tasks_display ON tasks(workspace_id, display_id);
CREATE INDEX ix_tasks_root_status ON tasks(root_session_id, status);
CREATE INDEX ix_tasks_graph ON tasks(graph_id);
CREATE UNIQUE INDEX ux_nodes_display ON nodes(task_id, display_id);
CREATE UNIQUE INDEX ux_node_start ON nodes(task_id) WHERE node_role = 'start';
CREATE INDEX ix_nodes_task_status ON nodes(task_id, status);
CREATE INDEX ix_nodes_assignee_instance ON nodes(assignee_agent_instance_id);
CREATE UNIQUE INDEX ux_node_edges ON node_edges(task_id, from_node_id, to_node_id, kind);
CREATE INDEX ix_node_edges_task ON node_edges(task_id);
CREATE UNIQUE INDEX ux_agent_path ON agent_instances(root_session_id, path);
CREATE UNIQUE INDEX ux_agent_runtime ON agent_instances(root_session_id, runtime_name);
CREATE UNIQUE INDEX ux_agent_session ON agent_instances(session_id) WHERE session_id IS NOT NULL;
CREATE UNIQUE INDEX ux_task_l1 ON agent_instances(task_id) WHERE kind = 'L1' AND task_id IS NOT NULL;
CREATE INDEX ix_agent_task ON agent_instances(task_id);
CREATE INDEX ix_agent_parent ON agent_instances(parent_agent_instance_id);
CREATE UNIQUE INDEX ux_node_run_iter ON node_runs(node_id, iteration);
CREATE UNIQUE INDEX ux_node_run_active ON node_runs(node_id) WHERE status = 'running';
CREATE INDEX ix_node_runs_agent ON node_runs(agent_instance_id);
CREATE INDEX ix_events_task ON events(task_id, created_at);
CREATE INDEX ix_reminders_due ON reminders(due_at) WHERE acknowledged_at IS NULL;
CREATE INDEX ix_task_artifacts_task ON task_artifacts(task_id);
CREATE INDEX ix_agent_messages_task ON agent_messages(task_id, created_at);
```

---

## 5. 不变量与校验

### 5.1 Graph 版本

- 草稿可编辑；发布后所有 `graph_versions`、`graph_nodes`、`graph_edges`、`node_assignments` 行不可变。
- 每图最多一个草稿（部分唯一索引）。
- 恰好一个 Start；至少一个 End；Start 无入边；End 无出边；所有 Node 从 Start 可达。
- rework 边必须有 `guard_json` 与 `max_iterations`；无界环拒绝。
- 每个非 Start/End Node 必须有 assignment；`l1_owner` 的 `agent_id` 为空；`agent`/`human` 非空。
- 缺 Skill 的 Agent 阻止发布/启动。

### 5.2 Task 与 Node

- Task 钉住 `graph_version_id`；实例化时复制 Node 与 Edge；后续模板改版不影响。
- Node 无 parent；Node 之间只有 `node_edges`。
- 每个 Task 恰好一个 Start；至少一个 End；Start 自动完成；End 无出边。
- 任一 End 完成且无活跃 run → Task `completed`；写 `completed_end_node_id`。
- 一个 Node 同时最多一个 `status='running'` 的 run。
- 完成 Node 不可再认领；状态变更与事件同事务。
- 父 Node 不存在；没有“父完成前子完成”的规则。

### 5.3 Task 状态

| 状态 | 条件 |
|---|---|
| `terminated` | `closed_at IS NOT NULL` |
| `completed` | 任一 End `completed` 且该 Task 无 `running` run |
| `running` | 至少一个 Node `running` |
| `blocked` | 无 `running`，且至少一个 Node `blocked` |
| `not_started` | 其余 |

- `tasks.status` 是缓存；`reconcile` 重算并写事件。
- `completed_end_node_id` 指向实际完成的 End；多个 End 是备选结果。

### 5.4 Agent 层级

- L0 = `tasks.root_session_id`；不是表行；一个工作区多个 L0。
- L1 owner：`kind='L1'`、`task_id=task`、`parent=NULL`、`depth=1`；一 Task 一个。
- L1-X 专家：`kind='L1'`、`task_id=NULL`、`parent=NULL`、`depth=1`；可服务同 L0 多个 Task。
- L2：`kind='L2'`、`task_id=task`、`parent=L1`、`depth=2`；一个 L2 可接多个 Node。
- L3 可选：`depth=parent.depth+1`；`path` 唯一。
- `agent_instances` 的 `root_session_id` 必须与父/子一致；跨 L0 不允许。
- `nodes.assignee_agent_instance_id` 指向的实例必须属于同一 `root_session_id`（应用校验）。
- `agents.tier` 是标签，不阻断指派；`node_assignments.assignee_kind` 决定解析方式。

### 5.5 通信

- DSH `send_message` 同树可用；跨 L0 不可。
- 本期不做硬策略；插件注入目录；`agent_messages` 记元数据。
- L2 可直发 L1-X/L0/其他 L2（同 L0）；不强制经 L1。
- 跨 L0 用人工/面板转发；`agent_messages` 不跨树。

### 5.6 会话跳转

- `agent_instances.session_id` 对应 DSH SessionId。
- 客户端调用 `ctx.uiWorkspace.openSession(sessionId | SubagentAddress)`。
- 归档先 `unarchiveSession`；缺失提示；人是负责人时无会话。

---

## 6. 迁移与初始化

1. 创建目录 `.piline/`、`logs/`、`backup/`；写 `.gitignore`；`.git/info/exclude` 追加 `.piline/`。
2. 打开 `piline.db`：`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;`。
3. 按 `meta.schema_version` 顺序迁移；每步事务。
4. 初始化 Geeson 真人行、默认 settings、默认 Graph（可选）。
5. 升级前备份 `piline.db` 到 `backup/`，保留 5 份。

---

## 7. 待评审问题

1. 多个 End 的语义：当前为“任一完成”；若需要“全部完成”，建议汇合为一个 End，而不是加 AND 语义。
2. Start/End 是否在任务表显示：PRD 默认显示；可折叠。
3. L1-X 的 `task_id=NULL` 是否足够；是否需要 `team_id` 或 `scope` 字段。
4. 跨 L0 的人工/面板转发是否进入 MVP。
5. SQLite 单写连接下的多窗口并发策略。
6. `agent_messages` 只存摘要是否足够；是否需要全文（会与 DSH 日志重复）。
7. `node_assignments.assignee_kind='l1_owner'` 是否要允许“指定某个 L1 角色”；当前同时支持 `agent`。
8. `nodes.assignee_agent_id` 与 `assignee_agent_instance_id` 是否都必要；保留是为了展示计划负责人 vs 实际实例。

---

## 8. `task.dir` — 任务工作空间目录树（只读）

- **action**：`task.dir`；payload `{ taskId: string, path?: string, depth?: number }`。
- `path` 为相对任务目录（`tasks.temp_dir`）的子路径，缺省＝任务目录根；必须是相对路径。
- `depth` 为展开深度，默认 3，夹在 1..5。

**出参**：`{ taskId, root, rel, entries, truncated, total, reason? }`

- `root`＝任务目录绝对路径；`rel`＝回显的相对路径；`entries`＝条目数组；`total`＝已计入条目数。
- 条目：`{ name, kind: 'dir'|'file', size, mtime }`；目录带 `children`（递归展开，受 depth 限制），文件不带。
- `mtime` 为 ISO 字符串。排序：目录在前、同类按名字码点升序（不依赖 locale）。

**上限**：总条目上限 500；超出置 `truncated: true` 并停止展开（不报错）。跳过 `.git`、`node_modules`、`.DS_Store`。

**拒绝条件（PilineError，HTTP 4xx）**：

- `path` 为绝对路径，或解析后（含符号链接 realpath）越出任务目录 → `task.dir/path`，400。
- 本 action 只读：不创建目录、不写文件；任务不存在、`temp_dir` 为空或目录缺失时不抛错，返回 `entries: []` 并附 `reason` 说明。
