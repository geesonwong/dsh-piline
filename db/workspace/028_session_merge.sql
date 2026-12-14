-- PiLine workspace migration v27 -> v28 (v0.4.0 M4: 会话表合并).
-- 1) 新表 agent_sessions_new = 正本 §6.2 的 17 列；约束：
--    UNIQUE(workspace_id, runtime_name) / UNIQUE(task_id, session_key) /
--    UNIQUE(session_id) WHERE session_id IS NOT NULL（ux_ai_session）/
--    CHECK((role='L1' AND parent_session_id IS NULL AND is_task_owner=1 AND task_id IS NOT NULL)
--       OR (role='L2' AND is_task_owner=0 AND task_id IS NOT NULL))
--    FK：task_id→tasks CASCADE、agent_id→agents RESTRICT。
-- 2) 从 agent_instances 拷入全部行（36 列 → 17 列；kind→role；status active→idle(有 session_id) / planned；
--    closed→closed；failed→failed；parent_session_id 由 parent_agent_instance_id 查对应实例的 session_id；
--    last_active_at = COALESCE(绑定表 updated_at, spawned_at)）。
-- 3) 用 session_id 把旧 agent_sessions 里 role IN ('L1','L2') 的行并进来：
--    status 映射 active→running / completed→closed / 其余原样；last_active_at 取 updated_at；
--    parent_session_id 只在 L2 且原为空时补（L1 受 CHECK 约束必须为 NULL）；role='L0' 丢弃（Q1）。
--    旧绑定中找不到对应实例的行（历史重复绑定 / 无实例）在新模型里没有可合并的会话行，丢弃。
-- 2b) 迁移期真实状态校正：暂停中的任务不可能有在跑的会话。现网 v26 的暂停任务是
--    tasks.status='blocked' + status_reason='paused'（027 升格为 paused）；旧绑定表里
--    这些任务的 L1/L2 绑定可能仍是 active，按第 3 步会映射成 running，导致界面把暂停任务
--    误显示为「暂停中·收尾中」。故在合并后把「所属任务 status='paused'」的 running
--    会话行校正为 idle（只改迁移结果，不改表结构；运行中/已完成任务的映射不受影响）。
-- 4) 删旧表 agent_instances / agent_sessions，新表改名 agent_sessions。
-- 5) 改名列并重建受影响的表（SQLite 改 CHECK/FK 目标须重建）：
--    nodes.assignee_agent_instance_id → assignee_session_id
--    tasks.l1_agent_instance_id → l1_session_id
--    node_runs.agent_instance_id → session_id
--    task_events.actor_agent_instance_id → actor_session_id（原 actor_session 保留 DSH 会话串）
--    task_artifacts.created_by_agent_instance_id → created_by_session_id
--    human_asks.actor_agent_instance_id → actor_session_id；原 actor_session_id（DSH）→ actor_runtime_session_id
--    agent_consults.from/target_agent_instance_id → from/target_session_id；原 *_session_id（DSH）→ *_runtime_session_id
--    task_notices.actor_agent_instance_id → actor_session_id；原 actor_session_id（DSH）→ actor_runtime_session_id
--    上述 *_session_id 列均指向 agent_sessions(id)。
-- 外键参照 tasks 的子表由迁移器 ensureDatabase 在事务外 PRAGMA foreign_keys=OFF 后重建，并在 COMMIT 前 foreign_key_check。
-- 整文件在 withImmediateTx 单事务执行，任一步失败整步回滚。

-- ===== 1: 新 agent_sessions_new =====
CREATE TABLE agent_sessions_new (
  id                TEXT PRIMARY KEY NOT NULL,
  workspace_id      TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  task_id           TEXT NOT NULL,
  session_key       TEXT,
  role              TEXT NOT NULL CHECK (role IN ('L1','L2')),
  parent_session_id TEXT,
  agent_id          TEXT,
  session_id        TEXT,
  status            TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','running','idle','closed','failed')),
  last_active_at    INTEGER,
  model             TEXT NOT NULL DEFAULT '',
  display_name      TEXT NOT NULL DEFAULT '',
  runtime_name      TEXT NOT NULL CHECK (length(trim(runtime_name)) > 0),
  seq               INTEGER NOT NULL DEFAULT 0 CHECK (seq >= 0),
  is_task_owner     INTEGER NOT NULL DEFAULT 0 CHECK (is_task_owner IN (0,1)),
  spawned_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  closed_at         INTEGER,
  UNIQUE (workspace_id, runtime_name),
  UNIQUE (task_id, session_key),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  CHECK ((role = 'L1' AND parent_session_id IS NULL AND is_task_owner = 1 AND task_id IS NOT NULL) OR (role = 'L2' AND is_task_owner = 0 AND task_id IS NOT NULL))
) STRICT;

INSERT INTO agent_sessions_new (
  id, workspace_id, task_id, session_key, role, parent_session_id, agent_id, session_id, status,
  last_active_at, model, display_name, runtime_name, seq, is_task_owner, spawned_at, closed_at
)
SELECT
  ai.id, ai.workspace_id, ai.task_id, ai.session_key, ai.kind,
  (SELECT p.session_id FROM agent_instances p WHERE p.id = ai.parent_agent_instance_id),
  ai.agent_id, ai.session_id,
  CASE ai.status WHEN 'active' THEN CASE WHEN ai.session_id IS NOT NULL THEN 'idle' ELSE 'planned' END
                 WHEN 'closed' THEN 'closed' WHEN 'failed' THEN 'failed' ELSE 'planned' END,
  COALESCE((SELECT s.updated_at FROM agent_sessions s WHERE s.session_id = ai.session_id AND s.role IN ('L1','L2') LIMIT 1), ai.spawned_at),
  ai.model, ai.display_name, ai.runtime_name, ai.seq, ai.is_task_owner, ai.spawned_at, ai.closed_at
FROM agent_instances ai;

-- ===== 2: 把旧绑定表的 L1/L2 行并进来 =====
UPDATE agent_sessions_new
SET status = (
      SELECT CASE b.status WHEN 'active' THEN 'running' WHEN 'completed' THEN 'closed' ELSE b.status END
      FROM agent_sessions b
      WHERE b.session_id = agent_sessions_new.session_id AND b.role IN ('L1','L2') LIMIT 1
    ),
    last_active_at = COALESCE((
      SELECT b.updated_at FROM agent_sessions b
      WHERE b.session_id = agent_sessions_new.session_id AND b.role IN ('L1','L2') LIMIT 1
    ), last_active_at),
    parent_session_id = CASE WHEN role = 'L2' THEN COALESCE(parent_session_id, (
      SELECT b.parent_session_id FROM agent_sessions b
      WHERE b.session_id = agent_sessions_new.session_id AND b.role IN ('L1','L2') LIMIT 1
    )) ELSE NULL END
WHERE EXISTS (
  SELECT 1 FROM agent_sessions b
  WHERE b.session_id = agent_sessions_new.session_id AND b.role IN ('L1','L2')
);

-- ===== 2b: 暂停任务的会话状态校正 =====
-- 暂停中的任务不可能有在跑的会话：旧绑定 active → running 的映射对这些暂停任务是过时的。
-- 必须在 027（把 blocked+status_reason='paused' 升格为 paused）之后执行，故此处按 tasks.status='paused' 判断。
UPDATE agent_sessions_new
SET status = 'idle'
WHERE status = 'running'
  AND task_id IN (SELECT id FROM tasks WHERE status = 'paused');

-- ===== 3: 换表 =====
DROP TABLE agent_sessions;
DROP TABLE agent_instances;
ALTER TABLE agent_sessions_new RENAME TO agent_sessions;

CREATE UNIQUE INDEX ux_ai_session ON agent_sessions(session_id) WHERE session_id IS NOT NULL;
CREATE UNIQUE INDEX ux_ai_owner ON agent_sessions(task_id) WHERE is_task_owner = 1 AND task_id IS NOT NULL;
CREATE INDEX ix_ai_task ON agent_sessions(task_id);
CREATE INDEX ix_agent_sessions_task ON agent_sessions(task_id, role);
CREATE INDEX ix_agent_sessions_parent ON agent_sessions(parent_session_id);

-- ===== 4: tasks 重建（l1_agent_instance_id → l1_session_id） =====
CREATE TABLE tasks_new (
  id                    TEXT PRIMARY KEY NOT NULL,
  workspace_id          TEXT NOT NULL,
  display_id            TEXT NOT NULL,
  root_session_id       TEXT NOT NULL,
  source_session_id     TEXT NOT NULL DEFAULT '',
  graph_id              TEXT NOT NULL,
  graph_version_id      TEXT NOT NULL,
  title                 TEXT NOT NULL CHECK (length(trim(title)) > 0),
  description           TEXT NOT NULL DEFAULT '',
  l1_agent_id           TEXT NOT NULL,
  l1_session_id         TEXT,
  status                TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','running','paused','completed','terminated')),
  status_reason         TEXT,
  completed_end_node_id TEXT,
  outcome               TEXT CHECK (outcome IS NULL OR outcome IN ('success','cancel','abort')),
  created_at            INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at            INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  closed_at             INTEGER,
  priority              INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 0 AND 4),
  cycle                 TEXT NOT NULL DEFAULT '',
  module                TEXT NOT NULL DEFAULT '',
  temp_dir              TEXT NOT NULL DEFAULT '',
  note                  TEXT NOT NULL DEFAULT '{}',
  revision              INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  archived_at           INTEGER,
  UNIQUE (workspace_id, display_id),
  FOREIGN KEY (graph_id) REFERENCES graphs(id) ON DELETE RESTRICT,
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE RESTRICT,
  FOREIGN KEY (l1_agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  FOREIGN KEY (l1_session_id) REFERENCES agent_sessions(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (completed_end_node_id) REFERENCES nodes(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED
) STRICT;

INSERT INTO tasks_new (
  id, workspace_id, display_id, root_session_id, source_session_id, graph_id, graph_version_id,
  title, description, l1_agent_id, l1_session_id, status, status_reason, completed_end_node_id,
  outcome, created_at, updated_at, closed_at, priority, cycle, module, temp_dir, note, revision, archived_at
)
SELECT
  id, workspace_id, display_id, root_session_id, source_session_id, graph_id, graph_version_id,
  title, description, l1_agent_id, l1_agent_instance_id, status, status_reason, completed_end_node_id,
  outcome, created_at, updated_at, closed_at, priority, cycle, module, temp_dir, note, revision, archived_at
FROM tasks;

DROP TABLE tasks;
ALTER TABLE tasks_new RENAME TO tasks;

CREATE INDEX ix_tasks_root ON tasks(root_session_id, status);
CREATE INDEX ix_tasks_graph ON tasks(graph_id, graph_version_id, status);
CREATE INDEX ix_tasks_active ON tasks(archived_at, created_at DESC);
CREATE INDEX ix_tasks_l1 ON tasks(l1_agent_id);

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

-- ===== 5: nodes 重建（assignee_agent_instance_id → assignee_session_id） =====
CREATE TABLE nodes_new (
  id                         TEXT PRIMARY KEY NOT NULL,
  task_id                    TEXT NOT NULL,
  display_id                 TEXT NOT NULL,
  template_node_key          TEXT,
  name                       TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind                       TEXT NOT NULL CHECK (kind IN ('marker','agent','human','collab')),
  node_role                  TEXT NOT NULL DEFAULT 'normal' CHECK (node_role IN ('start','end','normal')),
  status                     TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','running','blocked','completed')),
  is_ready                   INTEGER NOT NULL DEFAULT 0 CHECK (is_ready IN (0,1) AND (status = 'not_started' OR is_ready = 0)),
  assignee_agent_id          TEXT,
  assignee_session_id        TEXT,
  prompt                     TEXT NOT NULL DEFAULT '',
  skills_json                TEXT NOT NULL DEFAULT '[]',
  blocked_reason             TEXT,
  layout_x                   REAL NOT NULL DEFAULT 0,
  layout_y                   REAL NOT NULL DEFAULT 0,
  outcome                    TEXT CHECK (outcome IS NULL OR outcome IN ('success','cancel','abort')),
  created_at                 INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at                 INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (task_id, display_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (assignee_agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  FOREIGN KEY (assignee_session_id) REFERENCES agent_sessions(id) ON DELETE SET NULL,
  CHECK ((node_role IN ('start','end') AND kind = 'marker' AND assignee_agent_id IS NULL AND assignee_session_id IS NULL) OR (node_role = 'normal' AND kind IN ('agent','human','collab'))),
  CHECK ((status = 'blocked' AND blocked_reason IS NOT NULL AND blocked_reason IN ('human','external','failed')) OR (status <> 'blocked' AND blocked_reason IS NULL))
) STRICT;

INSERT INTO nodes_new (
  id, task_id, display_id, template_node_key, name, kind, node_role, status, is_ready,
  assignee_agent_id, assignee_session_id, prompt, skills_json, blocked_reason,
  layout_x, layout_y, outcome, created_at, updated_at
)
SELECT
  id, task_id, display_id, template_node_key, name, kind, node_role, status, is_ready,
  assignee_agent_id, assignee_agent_instance_id, prompt, skills_json, blocked_reason,
  layout_x, layout_y, outcome, created_at, updated_at
FROM nodes;

-- 重建 nodes 会短暂删表；先摘掉引用 nodes 的跨表触发器（重建 nodes 后原样恢复）。
DROP TRIGGER IF EXISTS trg_ne_same_task_ins;
DROP TRIGGER IF EXISTS trg_ne_same_task_upd;
DROP TABLE nodes;
ALTER TABLE nodes_new RENAME TO nodes;

CREATE UNIQUE INDEX ux_nodes_start ON nodes(task_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_nodes_end ON nodes(task_id) WHERE node_role = 'end';
CREATE INDEX ix_nodes_task_status ON nodes(task_id, status);
CREATE INDEX ix_nodes_ready ON nodes(task_id, is_ready) WHERE status = 'not_started';
CREATE INDEX ix_nodes_assignee ON nodes(assignee_session_id);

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

-- ===== 6: node_runs 重建（agent_instance_id → session_id） =====
CREATE TABLE node_runs_new (
  id                TEXT PRIMARY KEY NOT NULL,
  node_id           TEXT NOT NULL,
  session_id        TEXT,
  iteration         INTEGER NOT NULL CHECK (iteration >= 1),
  status            TEXT NOT NULL CHECK (status IN ('running','completed','failed','aborted')),
  started_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  ended_at          INTEGER,
  prompt_snapshot   TEXT NOT NULL DEFAULT '',
  skills_snapshot   TEXT NOT NULL DEFAULT '{}',
  result_json       TEXT NOT NULL DEFAULT '{}',
  created_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (node_id, iteration),
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE,
  FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE SET NULL
) STRICT;

INSERT INTO node_runs_new (id, node_id, session_id, iteration, status, started_at, ended_at, prompt_snapshot, skills_snapshot, result_json, created_at)
SELECT id, node_id, agent_instance_id, iteration, status, started_at, ended_at, prompt_snapshot, skills_snapshot, result_json, created_at
FROM node_runs;

DROP TABLE node_runs;
ALTER TABLE node_runs_new RENAME TO node_runs;
CREATE UNIQUE INDEX ux_run_active ON node_runs(node_id) WHERE status = 'running';

-- ===== 7: task_events 重建（actor_agent_instance_id → actor_session_id） =====
CREATE TABLE task_events_new (
  id                      TEXT PRIMARY KEY NOT NULL,
  task_id                 TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  seq                     INTEGER NOT NULL DEFAULT 0,
  node_id                 TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  run_id                  TEXT REFERENCES node_runs(id) ON DELETE SET NULL,
  subject_kind            TEXT NOT NULL CHECK (subject_kind IN ('task','node','run','task_agent','agent','workspace')),
  type                    TEXT NOT NULL,
  from_status             TEXT,
  to_status               TEXT,
  actor_agent_id          TEXT REFERENCES agents(id) ON DELETE SET NULL,
  actor_session_id        TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  actor_session           TEXT,
  actor_kind              TEXT CHECK (actor_kind IS NULL OR actor_kind IN ('agent','human','l0','engine','system')),
  note                    TEXT NOT NULL DEFAULT '',
  payload_json            TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload_json)),
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO task_events_new (
  id, task_id, seq, node_id, run_id, subject_kind, type, from_status, to_status,
  actor_agent_id, actor_session_id, actor_session, actor_kind, note, payload_json, created_at
)
SELECT
  id, task_id, seq, node_id, run_id, subject_kind, type, from_status, to_status,
  actor_agent_id, actor_agent_instance_id, actor_session, actor_kind, note, payload_json, created_at
FROM task_events;

DROP TABLE task_events;
ALTER TABLE task_events_new RENAME TO task_events;
CREATE INDEX ix_task_events_task ON task_events(task_id, created_at);
CREATE INDEX ix_task_events_seq ON task_events(task_id, seq);
CREATE INDEX ix_task_events_node ON task_events(node_id, created_at) WHERE node_id IS NOT NULL;

-- ===== 8: task_artifacts 重建（created_by_agent_instance_id → created_by_session_id） =====
CREATE TABLE task_artifacts_new (
  id                     TEXT PRIMARY KEY NOT NULL,
  task_id                TEXT NOT NULL,
  node_id                TEXT,
  kind                   TEXT NOT NULL,
  title                  TEXT NOT NULL DEFAULT '',
  value                  TEXT NOT NULL,
  created_by_agent_id    TEXT,
  created_by_session_id  TEXT,
  created_at             INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_session_id) REFERENCES agent_sessions(id) ON DELETE SET NULL
) STRICT;

INSERT INTO task_artifacts_new (id, task_id, node_id, kind, title, value, created_by_agent_id, created_by_session_id, created_at)
SELECT id, task_id, node_id, kind, title, value, created_by_agent_id, created_by_agent_instance_id, created_at
FROM task_artifacts;

DROP TABLE task_artifacts;
ALTER TABLE task_artifacts_new RENAME TO task_artifacts;
CREATE INDEX ix_artifacts_task ON task_artifacts(task_id);

-- ===== 9: human_asks 重建（actor_agent_instance_id → actor_session_id；旧 actor_session_id → actor_runtime_session_id） =====
CREATE TABLE human_asks_new (
  id                       TEXT PRIMARY KEY NOT NULL,
  root_session_id          TEXT NOT NULL,
  task_id                  TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  node_id                  TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  actor_agent_id           TEXT REFERENCES agents(id) ON DELETE SET NULL,
  actor_session_id         TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  actor_runtime_session_id TEXT,
  question                 TEXT NOT NULL,
  detail                   TEXT NOT NULL DEFAULT '',
  options_json             TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(options_json)),
  multi                    INTEGER NOT NULL DEFAULT 0 CHECK (multi IN (0,1)),
  batch_id                 TEXT NOT NULL DEFAULT '',
  seq                      INTEGER NOT NULL DEFAULT 0,
  status                   TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered','expired')),
  answer                   TEXT,
  answered_at              INTEGER,
  answered_by_session      TEXT,
  timeout_at               INTEGER,
  created_at               INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO human_asks_new (
  id, root_session_id, task_id, node_id, actor_agent_id, actor_session_id, actor_runtime_session_id,
  question, detail, options_json, multi, batch_id, seq, status, answer, answered_at, answered_by_session, timeout_at, created_at
)
SELECT
  id, root_session_id, task_id, node_id, actor_agent_id, actor_agent_instance_id, actor_session_id,
  question, detail, options_json, multi, batch_id, seq, status, answer, answered_at, answered_by_session, timeout_at, created_at
FROM human_asks;

DROP TABLE human_asks;
ALTER TABLE human_asks_new RENAME TO human_asks;
CREATE INDEX ix_human_asks_task ON human_asks(task_id, created_at DESC);
CREATE INDEX ix_human_asks_open ON human_asks(status, created_at DESC);
CREATE INDEX ix_human_asks_timeout ON human_asks(status, timeout_at) WHERE status = 'pending' AND timeout_at IS NOT NULL;

-- ===== 10: agent_consults 重建 =====
CREATE TABLE agent_consults_new (
  id                        TEXT PRIMARY KEY NOT NULL,
  root_session_id           TEXT NOT NULL,
  task_id                   TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  from_node_id              TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  from_agent_id             TEXT REFERENCES agents(id) ON DELETE SET NULL,
  from_session_id           TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  from_runtime_session_id   TEXT,
  target_node_id            TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  target_agent_id           TEXT REFERENCES agents(id) ON DELETE SET NULL,
  target_session_id         TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  target_runtime_session_id TEXT,
  question                  TEXT NOT NULL,
  status                    TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','replied','unroutable')),
  reply_text                TEXT,
  replied_at                INTEGER,
  created_at                INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO agent_consults_new (
  id, root_session_id, task_id, from_node_id, from_agent_id, from_session_id, from_runtime_session_id,
  target_node_id, target_agent_id, target_session_id, target_runtime_session_id,
  question, status, reply_text, replied_at, created_at
)
SELECT
  id, root_session_id, task_id, from_node_id, from_agent_id, from_agent_instance_id, from_session_id,
  target_node_id, target_agent_id, target_agent_instance_id, target_session_id,
  question, status, reply_text, replied_at, created_at
FROM agent_consults;

DROP TABLE agent_consults;
ALTER TABLE agent_consults_new RENAME TO agent_consults;
CREATE INDEX ix_agent_consults_task ON agent_consults(task_id, created_at DESC);
CREATE INDEX ix_agent_consults_target_session ON agent_consults(target_runtime_session_id);
CREATE INDEX ix_agent_consults_route ON agent_consults(task_id, from_session_id, target_node_id, status);

-- ===== 11: task_notices 重建 =====
CREATE TABLE task_notices_new (
  id                       TEXT PRIMARY KEY NOT NULL,
  root_session_id          TEXT NOT NULL,
  task_id                  TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  node_id                  TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  actor_agent_id           TEXT REFERENCES agents(id) ON DELETE SET NULL,
  actor_session_id         TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  actor_runtime_session_id TEXT,
  kind                     TEXT NOT NULL CHECK (kind IN ('notify','escalate','report')),
  level                    TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error')),
  title                    TEXT NOT NULL,
  body                     TEXT NOT NULL DEFAULT '',
  created_at               INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO task_notices_new (
  id, root_session_id, task_id, node_id, actor_agent_id, actor_session_id, actor_runtime_session_id,
  kind, level, title, body, created_at
)
SELECT
  id, root_session_id, task_id, node_id, actor_agent_id, actor_agent_instance_id, actor_session_id,
  kind, level, title, body, created_at
FROM task_notices;

DROP TABLE task_notices;
ALTER TABLE task_notices_new RENAME TO task_notices;
CREATE INDEX ix_task_notices_task ON task_notices(task_id, created_at DESC);
