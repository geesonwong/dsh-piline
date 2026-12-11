-- PiLine SQLite workspace schema v2
-- One file per canonical workspace at <workspace>/.piline/piline.db.
-- Global meta/settings live in the separate $DSH_PROFILE_DIR/.piline/global.db.
-- Apply inside one explicit write transaction after PRAGMA foreign_keys=ON and WAL.
-- v2 (automation protocol): tasks gains priority/cycle/temp_dir/revision/archived_at;
-- new control-plane tables agent_sessions/node_leases/dispatches/task_revisions/agent_tool_audit.
-- v11 (WT 任务表): tasks gains module (TEXT NOT NULL DEFAULT '', 空串=未归属模块).
-- v12 (任务详情抽屉 U2): tasks gains note (TEXT NOT NULL DEFAULT '{}', JSON 单层 KV).
-- v14 (项目提示词 阶段1): new workspace_settings (工作区设置 KV, key/value TEXT, STRICT);
--      键 project_prompt 存项目提示词原文，空串/缺行 = 未配置（服务层语义）。
-- v15: events.subject_kind CHECK gains 'workspace' (工作区级事件, 如 workspace.prompt.save).
-- v17: agents / graph_nodes gain owned_skills_json (归属技能; JSON 数组, 模板存全文, 工作区副本只记名字).

CREATE TABLE workspace_meta (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  workspace_id   TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  workspace_path TEXT NOT NULL CHECK (length(trim(workspace_path)) > 0),
  next_task_seq  INTEGER NOT NULL DEFAULT 1 CHECK (next_task_seq >= 1),
  created_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE workspace_settings (
  key        TEXT PRIMARY KEY NOT NULL,
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE agents (
  id           TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  kind         TEXT NOT NULL CHECK (kind IN ('agent','human')),
  name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
  display_name TEXT NOT NULL DEFAULT '',
  role         TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#475569',
  avatar_seed  TEXT NOT NULL DEFAULT 'default' CHECK (length(avatar_seed) BETWEEN 1 AND 64),
  base_prompt  TEXT NOT NULL DEFAULT '',
  model        TEXT NOT NULL DEFAULT '',
  models_json  TEXT NOT NULL DEFAULT '[]',
  -- v17: 归属技能（模板里含 SKILL.md 全文；工作区副本只记名字）。
  owned_skills_json TEXT NOT NULL DEFAULT '[]',
  deleted_at   INTEGER,
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE agent_skills (
  id           TEXT PRIMARY KEY NOT NULL,
  agent_id     TEXT NOT NULL,
  skill_key    TEXT NOT NULL CHECK (length(trim(skill_key)) > 0),
  source_root  TEXT NOT NULL DEFAULT '',
  path         TEXT NOT NULL DEFAULT '',
  required     INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0,1)),
  status       TEXT NOT NULL DEFAULT 'unchecked' CHECK (status IN ('valid','missing','unchecked')),
  validated_at INTEGER,
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (agent_id, skill_key),
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE graphs (
  id           TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  key          TEXT NOT NULL CHECK (length(trim(key)) > 0),
  name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description  TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  archived_at  INTEGER,
  UNIQUE (workspace_id, key)
) STRICT;

CREATE TABLE graph_versions (
  id                  TEXT PRIMARY KEY NOT NULL,
  graph_id            TEXT NOT NULL,
  version             INTEGER NOT NULL CHECK (version >= 1),
  status              TEXT NOT NULL CHECK (status IN ('draft','published')),
  based_on_version_id TEXT,
  default_l1_agent_id TEXT NOT NULL,
  created_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  published_at        INTEGER,
  published_by        TEXT,
  UNIQUE (graph_id, version),
  FOREIGN KEY (graph_id) REFERENCES graphs(id) ON DELETE CASCADE,
  FOREIGN KEY (based_on_version_id) REFERENCES graph_versions(id) ON DELETE SET NULL,
  FOREIGN KEY (default_l1_agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  CHECK ((status = 'draft' AND published_at IS NULL) OR (status = 'published' AND published_at IS NOT NULL))
) STRICT;

CREATE TABLE graph_nodes (
  id               TEXT PRIMARY KEY NOT NULL,
  graph_version_id TEXT NOT NULL,
  key              TEXT NOT NULL CHECK (length(trim(key)) > 0),
  name             TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind             TEXT NOT NULL CHECK (kind IN ('marker','agent','human','collab')),
  node_role        TEXT NOT NULL DEFAULT 'normal' CHECK (node_role IN ('start','end','normal')),
  position         TEXT NOT NULL DEFAULT '',
  layout_x         REAL NOT NULL DEFAULT 0,
  layout_y         REAL NOT NULL DEFAULT 0,
  prompt           TEXT NOT NULL DEFAULT '',
  outcome          TEXT CHECK (outcome IS NULL OR outcome IN ('success','cancel','abort')),
  config_json      TEXT NOT NULL DEFAULT '{}',
  skills_json      TEXT NOT NULL DEFAULT '[]',
  models_json      TEXT NOT NULL DEFAULT '[]',
  -- v17: 节点自己的归属技能（模板里含 SKILL.md 全文；工作区副本只记名字）。
  owned_skills_json TEXT NOT NULL DEFAULT '[]',
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  /* 显式节点顺序：保存时按提交数组下标写入，读取一律 ORDER BY sort_order, id。
     横向布局时 layout_y/created_at 无法定序（同毫秒），旧表达式排序会把 End 抬到第二位。 */
  sort_order       INTEGER NOT NULL DEFAULT 0,
  UNIQUE (graph_version_id, key),
  UNIQUE (graph_version_id, key, kind),
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE CASCADE,
  CHECK ((node_role IN ('start','end') AND kind = 'marker') OR (node_role = 'normal' AND kind IN ('agent','human','collab')))
) STRICT;

CREATE TABLE graph_edges (
  id               TEXT PRIMARY KEY NOT NULL,
  graph_version_id TEXT NOT NULL,
  from_key         TEXT NOT NULL,
  to_key           TEXT NOT NULL,
  kind             TEXT NOT NULL DEFAULT 'flow' CHECK (kind IN ('flow','rework')),
  guard_json       TEXT,
  max_iterations   INTEGER CHECK (max_iterations IS NULL OR max_iterations >= 1),
  label            TEXT NOT NULL DEFAULT '',
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, from_key, to_key, kind),
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, from_key) REFERENCES graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (graph_version_id, to_key) REFERENCES graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
  CHECK (from_key <> to_key),
  CHECK ((kind = 'flow' AND max_iterations IS NULL) OR (kind = 'rework' AND guard_json IS NOT NULL AND length(trim(guard_json)) > 0 AND max_iterations IS NOT NULL AND max_iterations >= 1))
) STRICT;

CREATE TABLE node_assignments (
  id                 TEXT PRIMARY KEY NOT NULL,
  graph_version_id   TEXT NOT NULL,
  node_key           TEXT NOT NULL,
  node_kind          TEXT NOT NULL CHECK (node_kind IN ('agent','human','collab')),
  assignee_kind      TEXT NOT NULL CHECK (assignee_kind IN ('l1_owner','agent','human')),
  agent_id           TEXT,
  agent_snapshot_json TEXT NOT NULL DEFAULT '{}',
  created_at         INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at         INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, node_key),
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, node_key, node_kind) REFERENCES graph_nodes(graph_version_id, key, kind) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  CHECK ((node_kind = 'agent' AND assignee_kind IN ('l1_owner','agent')) OR (node_kind = 'human' AND assignee_kind = 'human') OR (node_kind = 'collab' AND assignee_kind = 'agent')),
  CHECK ((assignee_kind = 'l1_owner' AND agent_id IS NULL) OR (assignee_kind IN ('agent','human') AND agent_id IS NOT NULL))
) STRICT;

CREATE TABLE tasks (
  id                     TEXT PRIMARY KEY NOT NULL,
  workspace_id           TEXT NOT NULL,
  display_id             TEXT NOT NULL,
  root_session_id        TEXT NOT NULL,
  source_session_id      TEXT NOT NULL DEFAULT '',
  graph_id               TEXT NOT NULL,
  graph_version_id       TEXT NOT NULL,
  title                  TEXT NOT NULL CHECK (length(trim(title)) > 0),
  description            TEXT NOT NULL DEFAULT '',
  l1_agent_id            TEXT NOT NULL,
  l1_agent_instance_id   TEXT,
  status                 TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','running','blocked','completed','terminated')),
  status_reason          TEXT,
  completed_end_node_id  TEXT,
  outcome                TEXT CHECK (outcome IS NULL OR outcome IN ('success','cancel','abort')),
  created_at             INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at             INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  closed_at              INTEGER,
  priority               INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 0 AND 4),
  cycle                  TEXT NOT NULL DEFAULT '',
  module                 TEXT NOT NULL DEFAULT '',
  temp_dir               TEXT NOT NULL DEFAULT '',
  -- v12 (任务详情抽屉 U2): tasks gains note (JSON object TEXT, 单层 KV, 值一律字符串).
  note                   TEXT NOT NULL DEFAULT '{}',
  revision               INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  archived_at            INTEGER,
  UNIQUE (workspace_id, display_id),
  FOREIGN KEY (graph_id) REFERENCES graphs(id) ON DELETE RESTRICT,
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE RESTRICT,
  FOREIGN KEY (l1_agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  FOREIGN KEY (l1_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (completed_end_node_id) REFERENCES nodes(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED
) STRICT;

CREATE TABLE nodes (
  id                       TEXT PRIMARY KEY NOT NULL,
  task_id                  TEXT NOT NULL,
  display_id               TEXT NOT NULL,
  template_node_key        TEXT,
  name                     TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind                     TEXT NOT NULL CHECK (kind IN ('marker','agent','human','collab')),
  node_role                TEXT NOT NULL DEFAULT 'normal' CHECK (node_role IN ('start','end','normal')),
  status                   TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','running','blocked','completed')),
  is_ready                 INTEGER NOT NULL DEFAULT 0 CHECK (is_ready IN (0,1) AND (status = 'not_started' OR is_ready = 0)),
  assignee_agent_id        TEXT,
  assignee_agent_instance_id TEXT,
  prompt                   TEXT NOT NULL DEFAULT '',
  skills_json              TEXT NOT NULL DEFAULT '[]',
  blocked_reason           TEXT,
  layout_x                 REAL NOT NULL DEFAULT 0,
  layout_y                 REAL NOT NULL DEFAULT 0,
  outcome                  TEXT CHECK (outcome IS NULL OR outcome IN ('success','cancel','abort')),
  created_at               INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at               INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (task_id, display_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (assignee_agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  FOREIGN KEY (assignee_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL,
  CHECK ((node_role IN ('start','end') AND kind = 'marker' AND assignee_agent_id IS NULL AND assignee_agent_instance_id IS NULL) OR (node_role = 'normal' AND kind IN ('agent','human','collab'))),
  CHECK ((status = 'blocked' AND blocked_reason IS NOT NULL AND blocked_reason IN ('human','external','failed')) OR (status <> 'blocked' AND blocked_reason IS NULL))
) STRICT;

CREATE TABLE agent_instances (
  id                      TEXT PRIMARY KEY NOT NULL,
  workspace_id            TEXT NOT NULL,
  root_session_id         TEXT NOT NULL,
  task_id                 TEXT,
  agent_id                TEXT NOT NULL,
  parent_agent_instance_id TEXT,
  kind                    TEXT NOT NULL CHECK (kind IN ('L1','L2')),
  is_task_owner           INTEGER NOT NULL DEFAULT 0 CHECK (is_task_owner IN (0,1)),
  role                    TEXT NOT NULL DEFAULT '',
  depth                   INTEGER NOT NULL CHECK (depth IN (1,2)),
  seq                     INTEGER NOT NULL DEFAULT 0 CHECK (seq >= 0),
  runtime_name            TEXT NOT NULL CHECK (length(trim(runtime_name)) > 0),
  display_name            TEXT NOT NULL DEFAULT '',
  path                    TEXT NOT NULL CHECK (length(trim(path)) > 0),
  session_id              TEXT,
  status                  TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','failed')),
  spawned_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  closed_at               INTEGER,
  UNIQUE (root_session_id, path),
  UNIQUE (root_session_id, runtime_name),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  FOREIGN KEY (parent_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL,
  CHECK ((kind = 'L1' AND depth = 1 AND parent_agent_instance_id IS NULL AND ((is_task_owner = 1 AND task_id IS NOT NULL) OR (is_task_owner = 0 AND task_id IS NULL))) OR (kind = 'L2' AND depth = 2 AND is_task_owner = 0 AND task_id IS NOT NULL AND parent_agent_instance_id IS NOT NULL))
) STRICT;

CREATE TABLE node_edges (
  id                 TEXT PRIMARY KEY NOT NULL,
  task_id            TEXT NOT NULL,
  from_node_id       TEXT NOT NULL,
  to_node_id         TEXT NOT NULL,
  kind               TEXT NOT NULL DEFAULT 'flow' CHECK (kind IN ('flow','rework')),
  guard_json         TEXT,
  max_iterations     INTEGER CHECK (max_iterations IS NULL OR max_iterations >= 1),
  current_iterations INTEGER NOT NULL DEFAULT 0 CHECK (current_iterations >= 0 AND (max_iterations IS NULL OR current_iterations <= max_iterations)),
  label              TEXT NOT NULL DEFAULT '',
  created_at         INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (task_id, from_node_id, to_node_id, kind),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (from_node_id) REFERENCES nodes(id) ON DELETE CASCADE,
  FOREIGN KEY (to_node_id) REFERENCES nodes(id) ON DELETE CASCADE,
  CHECK (from_node_id <> to_node_id),
  CHECK ((kind = 'flow' AND max_iterations IS NULL) OR (kind = 'rework' AND guard_json IS NOT NULL AND length(trim(guard_json)) > 0 AND max_iterations IS NOT NULL AND max_iterations >= 1))
) STRICT;

CREATE TABLE node_runs (
  id                 TEXT PRIMARY KEY NOT NULL,
  node_id            TEXT NOT NULL,
  agent_instance_id  TEXT,
  iteration          INTEGER NOT NULL CHECK (iteration >= 1),
  status             TEXT NOT NULL CHECK (status IN ('running','completed','failed','aborted')),
  started_at         INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  ended_at           INTEGER,
  prompt_snapshot    TEXT NOT NULL DEFAULT '',
  skills_snapshot    TEXT NOT NULL DEFAULT '{}',
  result_json        TEXT NOT NULL DEFAULT '{}',
  created_at         INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (node_id, iteration),
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE events (
  id                      TEXT PRIMARY KEY NOT NULL,
  task_id                 TEXT,
  node_id                 TEXT,
  run_id                  TEXT,
  subject_kind            TEXT NOT NULL CHECK (subject_kind IN ('task','node','run','task_agent','agent','workspace')),
  type                    TEXT NOT NULL,
  from_status             TEXT,
  to_status               TEXT,
  actor_agent_id          TEXT,
  actor_agent_instance_id TEXT,
  actor_session           TEXT,
  actor_kind              TEXT,
  note                    TEXT NOT NULL DEFAULT '',
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (run_id) REFERENCES node_runs(id) ON DELETE SET NULL,
  FOREIGN KEY (actor_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  FOREIGN KEY (actor_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE reminders (
  id              TEXT PRIMARY KEY NOT NULL,
  task_id         TEXT NOT NULL,
  node_id         TEXT,
  kind            TEXT NOT NULL,
  due_at          INTEGER NOT NULL,
  sent_at         INTEGER,
  acknowledged_at INTEGER,
  created_at      INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE task_artifacts (
  id                           TEXT PRIMARY KEY NOT NULL,
  task_id                      TEXT NOT NULL,
  node_id                      TEXT,
  kind                         TEXT NOT NULL,
  title                        TEXT NOT NULL DEFAULT '',
  value                        TEXT NOT NULL,
  created_by_agent_id          TEXT,
  created_by_agent_instance_id TEXT,
  created_at                   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE agent_messages (
  id                      TEXT PRIMARY KEY NOT NULL,
  root_session_id         TEXT NOT NULL,
  task_id                 TEXT,
  node_id                 TEXT,
  from_kind               TEXT NOT NULL CHECK (from_kind IN ('agent_instance','l0','human')),
  from_agent_instance_id  TEXT,
  from_session_id         TEXT,
  from_agent_id           TEXT,
  to_kind                 TEXT NOT NULL CHECK (to_kind IN ('agent_instance','l0','human')),
  to_agent_instance_id    TEXT,
  to_session_id           TEXT,
  to_agent_id             TEXT,
  kind                    TEXT NOT NULL CHECK (kind IN ('report','ask','escalate','notify','consult','consult_reply')),
  summary                 TEXT NOT NULL DEFAULT '',
  options_json            TEXT,
  multi                   INTEGER NOT NULL DEFAULT 0,
  answer                  TEXT,
  answered_at             INTEGER,
  answered_by_session     TEXT,
  timeout_at              INTEGER,
  status                  TEXT,
  reply_to_message_id     TEXT,
  target_node_id          TEXT,
  target_session_id       TEXT,
  reply_text              TEXT,
  replied_at              INTEGER,
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (from_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL,
  FOREIGN KEY (from_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  FOREIGN KEY (to_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL,
  FOREIGN KEY (to_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  CHECK ((from_kind = 'agent_instance' AND from_agent_instance_id IS NOT NULL AND from_session_id IS NULL AND from_agent_id IS NULL) OR (from_kind = 'l0' AND from_session_id IS NOT NULL AND from_agent_instance_id IS NULL AND from_agent_id IS NULL) OR (from_kind = 'human' AND from_agent_id IS NOT NULL AND from_agent_instance_id IS NULL AND from_session_id IS NULL)),
  CHECK ((to_kind = 'agent_instance' AND to_agent_instance_id IS NOT NULL AND to_session_id IS NULL AND to_agent_id IS NULL) OR (to_kind = 'l0' AND to_session_id IS NOT NULL AND to_agent_instance_id IS NULL AND to_agent_id IS NULL) OR (to_kind = 'human' AND to_agent_id IS NOT NULL AND to_agent_instance_id IS NULL AND to_session_id IS NULL))
) STRICT;

-- ===== Automation control plane (v2) =====
CREATE TABLE agent_sessions (
  id                TEXT PRIMARY KEY NOT NULL,
  workspace_id      TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  task_id           TEXT,
  node_id           TEXT,
  role              TEXT NOT NULL CHECK (role IN ('L0','L1','L2')),
  session_id        TEXT NOT NULL UNIQUE CHECK (length(trim(session_id)) > 0),
  parent_session_id TEXT,
  agent_id          TEXT,
  agent_instance_id TEXT,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','idle','closed','failed','completed')),
  bound_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  FOREIGN KEY (agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE node_leases (
  id          TEXT PRIMARY KEY NOT NULL,
  task_id     TEXT NOT NULL,
  node_id     TEXT NOT NULL UNIQUE,
  session_id  TEXT NOT NULL CHECK (length(trim(session_id)) > 0),
  acquired_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  expires_at  INTEGER NOT NULL,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE dispatches (
  id                TEXT PRIMARY KEY NOT NULL,
  task_id           TEXT NOT NULL,
  node_id           TEXT,
  target_session_id TEXT NOT NULL CHECK (length(trim(target_session_id)) > 0),
  target_role       TEXT NOT NULL CHECK (target_role IN ('L0','L1','L2')),
  type              TEXT NOT NULL CHECK (length(trim(type)) > 0),
  payload_json      TEXT NOT NULL DEFAULT '{}',
  dedupe_key        TEXT NOT NULL UNIQUE,
  state             TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sent','acked','dead')),
  attempts          INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_at           INTEGER NOT NULL DEFAULT 0,
  sent_at           INTEGER,
  last_error        TEXT NOT NULL DEFAULT '',
  actor_session     TEXT,
  created_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE task_revisions (
  id           TEXT PRIMARY KEY NOT NULL,
  task_id      TEXT NOT NULL,
  revision     INTEGER NOT NULL CHECK (revision >= 1),
  event_type   TEXT NOT NULL CHECK (length(trim(event_type)) > 0),
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE agent_tool_audit (
  id         TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL DEFAULT '',
  role       TEXT NOT NULL DEFAULT '',
  tool       TEXT NOT NULL CHECK (length(trim(tool)) > 0),
  args_json  TEXT NOT NULL DEFAULT '{}',
  ok         INTEGER NOT NULL CHECK (ok IN (0,1)),
  error      TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

-- ===== Indexes =====
CREATE UNIQUE INDEX ux_graphs_key ON graphs(workspace_id, key);
CREATE UNIQUE INDEX ux_gv ON graph_versions(graph_id, version);
CREATE UNIQUE INDEX ux_gv_draft ON graph_versions(graph_id) WHERE status = 'draft';
CREATE UNIQUE INDEX ux_gn_key ON graph_nodes(graph_version_id, key);
CREATE UNIQUE INDEX ux_gn_key_kind ON graph_nodes(graph_version_id, key, kind);
CREATE UNIQUE INDEX ux_gn_start ON graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_gn_end ON graph_nodes(graph_version_id) WHERE node_role = 'end';
CREATE UNIQUE INDEX ux_ge ON graph_edges(graph_version_id, from_key, to_key, kind);
CREATE UNIQUE INDEX ux_na ON node_assignments(graph_version_id, node_key);
CREATE INDEX ix_na_agent ON node_assignments(agent_id);
CREATE UNIQUE INDEX ux_agents_name ON agents(workspace_id, name) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX ux_agent_skills ON agent_skills(agent_id, skill_key);
CREATE UNIQUE INDEX ux_tasks_display ON tasks(workspace_id, display_id);
CREATE INDEX ix_tasks_root ON tasks(root_session_id, status);
CREATE INDEX ix_tasks_graph ON tasks(graph_id, graph_version_id, status);
CREATE UNIQUE INDEX ux_nodes_display ON nodes(task_id, display_id);
CREATE UNIQUE INDEX ux_nodes_start ON nodes(task_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_nodes_end ON nodes(task_id) WHERE node_role = 'end';
CREATE INDEX ix_nodes_task_status ON nodes(task_id, status);
CREATE INDEX ix_nodes_ready ON nodes(task_id, is_ready) WHERE status = 'not_started';
CREATE INDEX ix_nodes_assignee ON nodes(assignee_agent_instance_id);
CREATE UNIQUE INDEX ux_ne ON node_edges(task_id, from_node_id, to_node_id, kind);
CREATE UNIQUE INDEX ux_ai_path ON agent_instances(root_session_id, path);
CREATE UNIQUE INDEX ux_ai_runtime ON agent_instances(root_session_id, runtime_name);
CREATE UNIQUE INDEX ux_ai_session ON agent_instances(session_id) WHERE session_id IS NOT NULL;
CREATE UNIQUE INDEX ux_ai_owner ON agent_instances(task_id) WHERE is_task_owner = 1 AND task_id IS NOT NULL;
CREATE INDEX ix_ai_task ON agent_instances(task_id);
CREATE INDEX ix_ai_parent ON agent_instances(parent_agent_instance_id);
CREATE UNIQUE INDEX ux_run_iter ON node_runs(node_id, iteration);
CREATE UNIQUE INDEX ux_run_active ON node_runs(node_id) WHERE status = 'running';
CREATE INDEX ix_events_task ON events(task_id, created_at);
CREATE INDEX ix_events_node ON events(node_id, created_at) WHERE node_id IS NOT NULL;
CREATE INDEX ix_reminders_due ON reminders(due_at) WHERE acknowledged_at IS NULL;
CREATE INDEX ix_artifacts_task ON task_artifacts(task_id);
CREATE INDEX ix_messages_task ON agent_messages(task_id, created_at);
CREATE INDEX ix_messages_root ON agent_messages(root_session_id, created_at);
CREATE INDEX ix_messages_from ON agent_messages(from_agent_instance_id) WHERE from_agent_instance_id IS NOT NULL;
CREATE INDEX ix_messages_to ON agent_messages(to_agent_instance_id) WHERE to_agent_instance_id IS NOT NULL;
CREATE INDEX ix_agent_sessions_task ON agent_sessions(task_id, role);
CREATE INDEX ix_agent_sessions_parent ON agent_sessions(parent_session_id);
CREATE INDEX ix_dispatches_due ON dispatches(state, next_at);
CREATE INDEX ix_task_revisions ON task_revisions(task_id, revision);
CREATE INDEX ix_audit_time ON agent_tool_audit(created_at);

-- ===== Cross-table triggers =====
CREATE TRIGGER trg_na_agent_kind_ins
BEFORE INSERT ON node_assignments
FOR EACH ROW WHEN NEW.agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'node_assignments: agent kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.agent_id) IS NOT NEW.node_kind
    AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM agents WHERE id = NEW.agent_id) = 'agent');
END;

CREATE TRIGGER trg_na_agent_kind_upd
BEFORE UPDATE OF agent_id, node_kind ON node_assignments
FOR EACH ROW WHEN NEW.agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'node_assignments: agent kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.agent_id) IS NOT NEW.node_kind
    AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM agents WHERE id = NEW.agent_id) = 'agent');
END;

CREATE TRIGGER trg_nodes_assignee_kind_ins
BEFORE INSERT ON nodes
FOR EACH ROW WHEN NEW.assignee_agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'nodes: assignee kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.assignee_agent_id) IS NOT NEW.kind
    AND NOT (NEW.kind = 'collab' AND (SELECT kind FROM agents WHERE id = NEW.assignee_agent_id) = 'agent');
END;

CREATE TRIGGER trg_nodes_assignee_kind_upd
BEFORE UPDATE OF assignee_agent_id, kind ON nodes
FOR EACH ROW WHEN NEW.assignee_agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'nodes: assignee kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.assignee_agent_id) IS NOT NEW.kind
    AND NOT (NEW.kind = 'collab' AND (SELECT kind FROM agents WHERE id = NEW.assignee_agent_id) = 'agent');
END;

CREATE TRIGGER trg_tasks_l1_kind_ins
BEFORE INSERT ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_tasks_l1_kind_upd
BEFORE UPDATE OF l1_agent_id ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_gv_default_l1_ins
BEFORE INSERT ON graph_versions
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'graph_versions: default_l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.default_l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_gv_default_l1_upd
BEFORE UPDATE OF default_l1_agent_id ON graph_versions
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'graph_versions: default_l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.default_l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_tasks_graph_version_ins
BEFORE INSERT ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: graph_version must be published and belong to graph')
  WHERE NOT EXISTS (SELECT 1 FROM graph_versions WHERE id = NEW.graph_version_id AND graph_id = NEW.graph_id AND status = 'published');
END;

CREATE TRIGGER trg_tasks_graph_version_upd
BEFORE UPDATE OF graph_id, graph_version_id ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: graph_version must be published and belong to graph')
  WHERE NOT EXISTS (SELECT 1 FROM graph_versions WHERE id = NEW.graph_version_id AND graph_id = NEW.graph_id AND status = 'published');
END;

CREATE TRIGGER trg_ge_endpoints_ins
BEFORE INSERT ON graph_edges
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'graph_edges: cannot leave End or enter Start')
  WHERE EXISTS (SELECT 1 FROM graph_nodes WHERE graph_version_id = NEW.graph_version_id AND key = NEW.from_key AND node_role = 'end')
     OR EXISTS (SELECT 1 FROM graph_nodes WHERE graph_version_id = NEW.graph_version_id AND key = NEW.to_key AND node_role = 'start');
END;

CREATE TRIGGER trg_ge_endpoints_upd
BEFORE UPDATE OF graph_version_id, from_key, to_key ON graph_edges
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'graph_edges: cannot leave End or enter Start')
  WHERE EXISTS (SELECT 1 FROM graph_nodes WHERE graph_version_id = NEW.graph_version_id AND key = NEW.from_key AND node_role = 'end')
     OR EXISTS (SELECT 1 FROM graph_nodes WHERE graph_version_id = NEW.graph_version_id AND key = NEW.to_key AND node_role = 'start');
END;

CREATE TRIGGER trg_ne_same_task_ins
BEFORE INSERT ON node_edges
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'node_edges: endpoints must be in same task and not end/start')
  WHERE NOT EXISTS (
    SELECT 1 FROM nodes f JOIN nodes t ON t.id = NEW.to_node_id
    WHERE f.id = NEW.from_node_id AND f.task_id = NEW.task_id AND t.task_id = NEW.task_id
      AND f.node_role <> 'end' AND t.node_role <> 'start'
  );
END;

CREATE TRIGGER trg_ne_same_task_upd
BEFORE UPDATE OF task_id, from_node_id, to_node_id ON node_edges
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'node_edges: endpoints must be in same task and not end/start')
  WHERE NOT EXISTS (
    SELECT 1 FROM nodes f JOIN nodes t ON t.id = NEW.to_node_id
    WHERE f.id = NEW.from_node_id AND f.task_id = NEW.task_id AND t.task_id = NEW.task_id
      AND f.node_role <> 'end' AND t.node_role <> 'start'
  );
END;

-- ===== Published graph immutability =====
CREATE TRIGGER trg_gv_published_upd
BEFORE UPDATE ON graph_versions
FOR EACH ROW WHEN OLD.status = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_gv_published_del
BEFORE DELETE ON graph_versions
FOR EACH ROW WHEN OLD.status = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_gn_published_ins
BEFORE INSERT ON graph_nodes
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_gn_published_upd
BEFORE UPDATE ON graph_nodes
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_gn_published_del
BEFORE DELETE ON graph_nodes
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_ge_published_ins
BEFORE INSERT ON graph_edges
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_ge_published_upd
BEFORE UPDATE ON graph_edges
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_ge_published_del
BEFORE DELETE ON graph_edges
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_na_published_ins
BEFORE INSERT ON node_assignments
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_na_published_upd
BEFORE UPDATE ON node_assignments
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_na_published_del
BEFORE DELETE ON node_assignments
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;
