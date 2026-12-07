-- PiLine workspace migration v1 -> v2: automation control plane.
-- Runs once inside BEGIN IMMEDIATE via lifecycle.ensureDatabase when
-- workspace_meta.schema_version < SCHEMA_VERSION. Fresh databases are created
-- directly at v2 from schema.sql and never execute this file.
-- ALTER on a STRICT table: CHECK constraints are allowed and evaluated for
-- new rows only, so legacy rows land on the documented defaults.

ALTER TABLE tasks ADD COLUMN priority INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 0 AND 4);
ALTER TABLE tasks ADD COLUMN cycle TEXT NOT NULL DEFAULT '';
ALTER TABLE tasks ADD COLUMN temp_dir TEXT NOT NULL DEFAULT '';
ALTER TABLE tasks ADD COLUMN revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1);
ALTER TABLE tasks ADD COLUMN archived_at INTEGER;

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

CREATE INDEX ix_agent_sessions_task ON agent_sessions(task_id, role);
CREATE INDEX ix_agent_sessions_parent ON agent_sessions(parent_session_id);
CREATE INDEX ix_dispatches_due ON dispatches(state, next_at);
CREATE INDEX ix_task_revisions ON task_revisions(task_id, revision);
CREATE INDEX ix_audit_time ON agent_tool_audit(created_at);
