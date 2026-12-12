-- PiLine workspace migration v17 -> v18 (D1=A restructure).
-- Brings every legacy workspace database (v1..v17 upgraded sequentially) to
-- 100% structural equivalence with db/workspace/schema.sql:
--   1. Drops dead table reminders.
--   2. Drops all 13 redundant B-Tree indexes duplicating inline UNIQUE constraints.
--   3. Adds template lineage columns on agents/graphs, draft_revision/updated_at
--      on graph_versions (via rebuild to preserve expression DEFAULT), and cause_id
--      on dispatches.
--   4. Splits agent_messages -> human_asks + agent_consults + task_notices losslessly
--      and drops agent_messages.
--   5. Merges events + task_revisions -> task_events losslessly and drops old tables.
--   6. Installs all hot/covering indexes.
-- MUST run with PRAGMA foreign_keys=OFF inside BEGIN IMMEDIATE (migrator guarantees this).

-- 0. Reconcile pre-existing historic orphan rows (left by legacy manual deletes
--    with PRAGMA foreign_keys=OFF) strictly following schema ON DELETE CASCADE/SET NULL.
DELETE FROM nodes WHERE task_id NOT IN (SELECT id FROM tasks);
DELETE FROM node_edges WHERE task_id NOT IN (SELECT id FROM tasks) OR from_node_id NOT IN (SELECT id FROM nodes) OR to_node_id NOT IN (SELECT id FROM nodes);
DELETE FROM agent_instances WHERE task_id IS NOT NULL AND task_id NOT IN (SELECT id FROM tasks);
UPDATE agent_instances SET parent_agent_instance_id = NULL WHERE parent_agent_instance_id IS NOT NULL AND parent_agent_instance_id NOT IN (SELECT id FROM agent_instances);
UPDATE nodes SET assignee_agent_instance_id = NULL WHERE assignee_agent_instance_id IS NOT NULL AND assignee_agent_instance_id NOT IN (SELECT id FROM agent_instances);
UPDATE tasks SET l1_agent_instance_id = NULL WHERE l1_agent_instance_id IS NOT NULL AND l1_agent_instance_id NOT IN (SELECT id FROM agent_instances);
UPDATE tasks SET completed_end_node_id = NULL WHERE completed_end_node_id IS NOT NULL AND completed_end_node_id NOT IN (SELECT id FROM nodes);
DELETE FROM node_runs WHERE node_id NOT IN (SELECT id FROM nodes);
UPDATE node_runs SET agent_instance_id = NULL WHERE agent_instance_id IS NOT NULL AND agent_instance_id NOT IN (SELECT id FROM agent_instances);
DELETE FROM node_leases WHERE task_id NOT IN (SELECT id FROM tasks) OR node_id NOT IN (SELECT id FROM nodes);
DELETE FROM dispatches WHERE task_id NOT IN (SELECT id FROM tasks);
UPDATE dispatches SET node_id = NULL WHERE node_id IS NOT NULL AND node_id NOT IN (SELECT id FROM nodes);
DELETE FROM task_artifacts WHERE task_id NOT IN (SELECT id FROM tasks);
UPDATE task_artifacts SET node_id = NULL WHERE node_id IS NOT NULL AND node_id NOT IN (SELECT id FROM nodes);
UPDATE task_artifacts SET created_by_agent_instance_id = NULL WHERE created_by_agent_instance_id IS NOT NULL AND created_by_agent_instance_id NOT IN (SELECT id FROM agent_instances);
DELETE FROM agent_sessions WHERE task_id IS NOT NULL AND task_id NOT IN (SELECT id FROM tasks);
UPDATE agent_sessions SET node_id = NULL WHERE node_id IS NOT NULL AND node_id NOT IN (SELECT id FROM nodes);
UPDATE agent_sessions SET agent_instance_id = NULL WHERE agent_instance_id IS NOT NULL AND agent_instance_id NOT IN (SELECT id FROM agent_instances);
UPDATE agent_sessions SET agent_id = NULL WHERE agent_id IS NOT NULL AND agent_id NOT IN (SELECT id FROM agents);

-- 1. Drop dead table reminders
DROP TABLE IF EXISTS reminders;

-- 2. Drop all 13 redundant UNIQUE indexes (covered by inline UNIQUE constraints)
DROP INDEX IF EXISTS ux_agent_skills;
DROP INDEX IF EXISTS ux_graphs_key;
DROP INDEX IF EXISTS ux_gv;
DROP INDEX IF EXISTS ux_gn_key;
DROP INDEX IF EXISTS ux_gn_key_kind;
DROP INDEX IF EXISTS ux_ge;
DROP INDEX IF EXISTS ux_na;
DROP INDEX IF EXISTS ux_tasks_display;
DROP INDEX IF EXISTS ux_nodes_display;
DROP INDEX IF EXISTS ux_ai_path;
DROP INDEX IF EXISTS ux_ai_runtime;
DROP INDEX IF EXISTS ux_ne;
DROP INDEX IF EXISTS ux_run_iter;

-- 3. Template lineage columns + dispatches.cause_id
ALTER TABLE agents ADD COLUMN origin_template_id TEXT;
ALTER TABLE agents ADD COLUMN origin_synced_at INTEGER;

ALTER TABLE graphs ADD COLUMN origin_template_id TEXT;
ALTER TABLE graphs ADD COLUMN origin_template_version INTEGER;
ALTER TABLE graphs ADD COLUMN origin_synced_at INTEGER;

ALTER TABLE dispatches ADD COLUMN cause_id TEXT;

-- 4. Rebuild graph_versions (+ draft_revision, + updated_at with expression DEFAULT)
DROP TRIGGER IF EXISTS trg_gv_default_l1_ins;
DROP TRIGGER IF EXISTS trg_gv_default_l1_upd;
DROP TRIGGER IF EXISTS trg_gv_published_upd;
DROP TRIGGER IF EXISTS trg_gv_published_del;
DROP TRIGGER IF EXISTS trg_tasks_graph_version_ins;
DROP TRIGGER IF EXISTS trg_tasks_graph_version_upd;
DROP TRIGGER IF EXISTS trg_gn_published_ins;
DROP TRIGGER IF EXISTS trg_gn_published_upd;
DROP TRIGGER IF EXISTS trg_gn_published_del;
DROP TRIGGER IF EXISTS trg_ge_published_ins;
DROP TRIGGER IF EXISTS trg_ge_published_upd;
DROP TRIGGER IF EXISTS trg_ge_published_del;
DROP TRIGGER IF EXISTS trg_na_published_ins;
DROP TRIGGER IF EXISTS trg_na_published_upd;
DROP TRIGGER IF EXISTS trg_na_published_del;
DROP INDEX IF EXISTS ux_gv_draft;
DROP INDEX IF EXISTS ix_gv_default_l1;

CREATE TABLE graph_versions_v18 (
  id                  TEXT PRIMARY KEY NOT NULL,
  graph_id            TEXT NOT NULL,
  version             INTEGER NOT NULL CHECK (version >= 1),
  status              TEXT NOT NULL CHECK (status IN ('draft','published')),
  based_on_version_id TEXT,
  default_l1_agent_id TEXT NOT NULL,
  draft_revision      INTEGER NOT NULL DEFAULT 1 CHECK (draft_revision >= 1),
  created_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  published_at        INTEGER,
  published_by        TEXT,
  UNIQUE (graph_id, version),
  FOREIGN KEY (graph_id) REFERENCES graphs(id) ON DELETE CASCADE,
  FOREIGN KEY (based_on_version_id) REFERENCES graph_versions(id) ON DELETE SET NULL,
  FOREIGN KEY (default_l1_agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  CHECK ((status = 'draft' AND published_at IS NULL) OR (status = 'published' AND published_at IS NOT NULL))
) STRICT;

INSERT INTO graph_versions_v18
  (id, graph_id, version, status, based_on_version_id, default_l1_agent_id, draft_revision, created_at, updated_at, published_at, published_by)
SELECT
  id, graph_id, version, status, based_on_version_id, default_l1_agent_id,
  1, created_at, COALESCE(published_at, created_at), published_at, published_by
FROM graph_versions;

DROP TABLE graph_versions;
ALTER TABLE graph_versions_v18 RENAME TO graph_versions;

CREATE UNIQUE INDEX ux_gv_draft ON graph_versions(graph_id) WHERE status = 'draft';
CREATE INDEX ix_gv_default_l1 ON graph_versions(default_l1_agent_id);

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

-- 5. Split agent_messages -> human_asks + agent_consults + task_notices
CREATE TABLE human_asks (
  id                      TEXT PRIMARY KEY NOT NULL,
  root_session_id         TEXT NOT NULL,
  task_id                 TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  node_id                 TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  actor_agent_id          TEXT REFERENCES agents(id) ON DELETE SET NULL,
  actor_agent_instance_id TEXT REFERENCES agent_instances(id) ON DELETE SET NULL,
  actor_session_id        TEXT,
  question                TEXT NOT NULL,
  options_json            TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(options_json)),
  multi                   INTEGER NOT NULL DEFAULT 0 CHECK (multi IN (0,1)),
  status                  TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered','expired')),
  answer                  TEXT,
  answered_at             INTEGER,
  answered_by_session     TEXT,
  timeout_at              INTEGER,
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO human_asks
  (id, root_session_id, task_id, node_id, actor_agent_id, actor_agent_instance_id, actor_session_id,
   question, options_json, multi, status, answer, answered_at, answered_by_session, timeout_at, created_at)
SELECT
  m.id,
  m.root_session_id,
  CASE WHEN m.task_id IN (SELECT id FROM tasks) THEN m.task_id ELSE NULL END,
  CASE WHEN m.node_id IN (SELECT id FROM nodes) THEN m.node_id ELSE NULL END,
  COALESCE(
    CASE WHEN m.from_agent_id IN (SELECT id FROM agents) THEN m.from_agent_id ELSE NULL END,
    (SELECT agent_id FROM agent_instances WHERE id = m.from_agent_instance_id)
  ),
  CASE WHEN m.from_agent_instance_id IN (SELECT id FROM agent_instances) THEN m.from_agent_instance_id ELSE NULL END,
  COALESCE(m.from_session_id, (SELECT session_id FROM agent_instances WHERE id = m.from_agent_instance_id)),
  m.summary,
  CASE WHEN m.options_json IS NOT NULL AND json_valid(m.options_json) THEN m.options_json ELSE '[]' END,
  CASE WHEN m.multi IN (0,1) THEN m.multi ELSE 0 END,
  CASE WHEN m.status IN ('pending','answered','expired') THEN m.status ELSE 'pending' END,
  m.answer,
  m.answered_at,
  m.answered_by_session,
  m.timeout_at,
  m.created_at
FROM agent_messages m
WHERE m.kind = 'ask';

CREATE TABLE agent_consults (
  id                       TEXT PRIMARY KEY NOT NULL,
  root_session_id          TEXT NOT NULL,
  task_id                  TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  from_node_id             TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  from_agent_id            TEXT REFERENCES agents(id) ON DELETE SET NULL,
  from_agent_instance_id   TEXT REFERENCES agent_instances(id) ON DELETE SET NULL,
  from_session_id          TEXT,
  target_node_id           TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  target_agent_id          TEXT REFERENCES agents(id) ON DELETE SET NULL,
  target_agent_instance_id TEXT REFERENCES agent_instances(id) ON DELETE SET NULL,
  target_session_id        TEXT,
  question                 TEXT NOT NULL,
  status                   TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','replied','unroutable')),
  reply_text               TEXT,
  replied_at               INTEGER,
  created_at               INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO agent_consults
  (id, root_session_id, task_id, from_node_id, from_agent_id, from_agent_instance_id, from_session_id,
   target_node_id, target_agent_id, target_agent_instance_id, target_session_id,
   question, status, reply_text, replied_at, created_at)
SELECT
  m.id,
  m.root_session_id,
  CASE WHEN m.task_id IN (SELECT id FROM tasks) THEN m.task_id ELSE NULL END,
  CASE WHEN m.node_id IN (SELECT id FROM nodes) THEN m.node_id ELSE NULL END,
  COALESCE(
    CASE WHEN m.from_agent_id IN (SELECT id FROM agents) THEN m.from_agent_id ELSE NULL END,
    (SELECT agent_id FROM agent_instances WHERE id = m.from_agent_instance_id)
  ),
  CASE WHEN m.from_agent_instance_id IN (SELECT id FROM agent_instances) THEN m.from_agent_instance_id ELSE NULL END,
  COALESCE(m.from_session_id, (SELECT session_id FROM agent_instances WHERE id = m.from_agent_instance_id)),
  CASE WHEN m.target_node_id IN (SELECT id FROM nodes) THEN m.target_node_id ELSE NULL END,
  COALESCE(
    CASE WHEN m.to_agent_id IN (SELECT id FROM agents) THEN m.to_agent_id ELSE NULL END,
    (SELECT agent_id FROM agent_instances WHERE id = m.to_agent_instance_id)
  ),
  CASE WHEN m.to_agent_instance_id IN (SELECT id FROM agent_instances) THEN m.to_agent_instance_id ELSE NULL END,
  m.target_session_id,
  m.summary,
  CASE WHEN m.status IN ('pending','replied','unroutable') THEN m.status ELSE 'pending' END,
  COALESCE(
    m.reply_text,
    (SELECT r.summary FROM agent_messages r WHERE r.reply_to_message_id = m.id AND r.kind = 'consult_reply' ORDER BY r.created_at DESC LIMIT 1)
  ),
  COALESCE(
    m.replied_at,
    (SELECT r.created_at FROM agent_messages r WHERE r.reply_to_message_id = m.id AND r.kind = 'consult_reply' ORDER BY r.created_at DESC LIMIT 1)
  ),
  m.created_at
FROM agent_messages m
WHERE m.kind = 'consult';

CREATE TABLE task_notices (
  id                      TEXT PRIMARY KEY NOT NULL,
  root_session_id         TEXT NOT NULL,
  task_id                 TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  node_id                 TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  actor_agent_id          TEXT REFERENCES agents(id) ON DELETE SET NULL,
  actor_agent_instance_id TEXT REFERENCES agent_instances(id) ON DELETE SET NULL,
  actor_session_id        TEXT,
  kind                    TEXT NOT NULL CHECK (kind IN ('notify','escalate','report')),
  level                   TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error')),
  title                   TEXT NOT NULL,
  body                    TEXT NOT NULL DEFAULT '',
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO task_notices
  (id, root_session_id, task_id, node_id, actor_agent_id, actor_agent_instance_id, actor_session_id,
   kind, level, title, body, created_at)
SELECT
  m.id,
  m.root_session_id,
  CASE WHEN m.task_id IN (SELECT id FROM tasks) THEN m.task_id ELSE NULL END,
  CASE WHEN m.node_id IN (SELECT id FROM nodes) THEN m.node_id ELSE NULL END,
  COALESCE(
    CASE WHEN m.from_agent_id IN (SELECT id FROM agents) THEN m.from_agent_id ELSE NULL END,
    (SELECT agent_id FROM agent_instances WHERE id = m.from_agent_instance_id)
  ),
  CASE WHEN m.from_agent_instance_id IN (SELECT id FROM agent_instances) THEN m.from_agent_instance_id ELSE NULL END,
  COALESCE(m.from_session_id, (SELECT session_id FROM agent_instances WHERE id = m.from_agent_instance_id)),
  m.kind,
  CASE
    WHEN m.options_json IS NOT NULL AND json_valid(m.options_json) AND json_extract(m.options_json, '$.level') IN ('info','warn','error')
      THEN json_extract(m.options_json, '$.level')
    WHEN m.kind = 'escalate' THEN 'warn'
    ELSE 'info'
  END,
  m.summary,
  CASE
    WHEN m.options_json IS NOT NULL AND json_valid(m.options_json) AND typeof(json_extract(m.options_json, '$.body')) = 'text'
      THEN json_extract(m.options_json, '$.body')
    ELSE ''
  END,
  m.created_at
FROM agent_messages m
WHERE m.kind IN ('notify','escalate','report');

DROP TABLE agent_messages;

-- 6. Merge events + task_revisions -> task_events
CREATE TABLE task_events (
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
  actor_agent_instance_id TEXT REFERENCES agent_instances(id) ON DELETE SET NULL,
  actor_session           TEXT,
  actor_kind              TEXT CHECK (actor_kind IS NULL OR actor_kind IN ('agent','human','l0','engine','system')),
  note                    TEXT NOT NULL DEFAULT '',
  payload_json            TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload_json)),
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO task_events
  (id, task_id, seq, node_id, run_id, subject_kind, type, from_status, to_status,
   actor_agent_id, actor_agent_instance_id, actor_session, actor_kind, note, payload_json, created_at)
SELECT
  e.id,
  CASE WHEN e.task_id IN (SELECT id FROM tasks) THEN e.task_id ELSE NULL END,
  0,
  CASE WHEN e.node_id IN (SELECT id FROM nodes) THEN e.node_id ELSE NULL END,
  CASE WHEN e.run_id IN (SELECT id FROM node_runs) THEN e.run_id ELSE NULL END,
  CASE WHEN e.subject_kind IN ('task','node','run','task_agent','agent','workspace') THEN e.subject_kind ELSE 'task' END,
  e.type,
  e.from_status,
  e.to_status,
  CASE WHEN e.actor_agent_id IN (SELECT id FROM agents) THEN e.actor_agent_id ELSE NULL END,
  CASE WHEN e.actor_agent_instance_id IN (SELECT id FROM agent_instances) THEN e.actor_agent_instance_id ELSE NULL END,
  e.actor_session,
  CASE
    WHEN e.actor_kind = 'ui' THEN 'human'
    WHEN e.actor_kind IN ('agent','human','l0','engine','system') THEN e.actor_kind
    ELSE NULL
  END,
  e.note,
  '{}',
  e.created_at
FROM events e;

INSERT INTO task_events
  (id, task_id, seq, node_id, run_id, subject_kind, type, from_status, to_status,
   actor_agent_id, actor_agent_instance_id, actor_session, actor_kind, note, payload_json, created_at)
SELECT
  CASE WHEN EXISTS (SELECT 1 FROM task_events te WHERE te.id = tr.id) THEN 'rev-' || tr.id ELSE tr.id END,
  CASE WHEN tr.task_id IN (SELECT id FROM tasks) THEN tr.task_id ELSE NULL END,
  tr.revision,
  NULL,
  NULL,
  'task',
  tr.event_type,
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  'engine',
  '',
  CASE WHEN tr.payload_json IS NOT NULL AND json_valid(tr.payload_json) THEN tr.payload_json ELSE '{}' END,
  tr.created_at
FROM task_revisions tr;

DROP TABLE events;
DROP TABLE task_revisions;

-- 7. Upgrade & install all hot/covering indexes
DROP INDEX IF EXISTS ix_dispatches_due;

CREATE INDEX ix_tasks_active ON tasks(archived_at, created_at DESC);
CREATE INDEX ix_tasks_l1 ON tasks(l1_agent_id);
CREATE INDEX ix_node_edges_incoming ON node_edges(task_id, to_node_id, kind, from_node_id);
CREATE INDEX ix_task_events_task ON task_events(task_id, created_at);
CREATE INDEX ix_task_events_seq ON task_events(task_id, seq);
CREATE INDEX ix_task_events_node ON task_events(node_id, created_at) WHERE node_id IS NOT NULL;
CREATE INDEX ix_human_asks_task ON human_asks(task_id, created_at DESC);
CREATE INDEX ix_human_asks_open ON human_asks(status, created_at DESC);
CREATE INDEX ix_human_asks_timeout ON human_asks(status, timeout_at) WHERE status = 'pending' AND timeout_at IS NOT NULL;
CREATE INDEX ix_agent_consults_task ON agent_consults(task_id, created_at DESC);
CREATE INDEX ix_agent_consults_target_session ON agent_consults(target_session_id);
CREATE INDEX ix_agent_consults_route ON agent_consults(task_id, from_agent_instance_id, target_node_id, status);
CREATE INDEX ix_task_notices_task ON task_notices(task_id, created_at DESC);
CREATE INDEX ix_agent_sessions_node ON agent_sessions(node_id, bound_at DESC);
CREATE INDEX ix_dispatches_due ON dispatches(state, next_at, created_at);
CREATE INDEX ix_dispatches_task_state ON dispatches(task_id, state);
