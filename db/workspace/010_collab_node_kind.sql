-- PiLine workspace migration v9 -> v10: add the 'collab' (人机协作) node kind.
-- Scope: identifier + validation only; collab 运行时语义另案 — the engine keeps
-- treating collab nodes exactly like agent nodes this cycle.
-- SQLite cannot ALTER a CHECK, so graph_nodes / nodes / node_assignments are
-- rebuilt. Triggers whose bodies reference a rebuilt table are dropped before
-- the swap (a schema reparse during the table gap would fail) and recreated
-- after, with collab-aware assignee-kind guards.
-- MUST run with PRAGMA foreign_keys=OFF: the tables reference each other and
-- graph_versions; the lifecycle runner turns FKs off for the migration tx.
-- Running it manually with FKs ON fails on 'published graph_version is
-- immutable' (DELETE triggers fire against rows of the dropped/rebuilt tables).

-- ---------- graph_nodes ----------
DROP TRIGGER IF EXISTS trg_gn_published_ins;
DROP TRIGGER IF EXISTS trg_gn_published_upd;
DROP TRIGGER IF EXISTS trg_gn_published_del;
DROP TRIGGER IF EXISTS trg_ge_endpoints_ins;  -- body reads graph_nodes
DROP TRIGGER IF EXISTS trg_ge_endpoints_upd;  -- body reads graph_nodes
DROP INDEX IF EXISTS ux_gn_key;
DROP INDEX IF EXISTS ux_gn_key_kind;
DROP INDEX IF EXISTS ux_gn_start;
DROP INDEX IF EXISTS ux_gn_end;

CREATE TABLE graph_nodes_v10 (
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
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, key),
  UNIQUE (graph_version_id, key, kind),
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE CASCADE,
  CHECK ((node_role IN ('start','end') AND kind = 'marker') OR (node_role = 'normal' AND kind IN ('agent','human','collab')))
) STRICT;

INSERT INTO graph_nodes_v10 (id,graph_version_id,key,name,kind,node_role,position,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,created_at,updated_at)
  SELECT id,graph_version_id,key,name,kind,node_role,position,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,created_at,updated_at FROM graph_nodes;
DROP TABLE graph_nodes;
ALTER TABLE graph_nodes_v10 RENAME TO graph_nodes;

CREATE UNIQUE INDEX ux_gn_key ON graph_nodes(graph_version_id, key);
CREATE UNIQUE INDEX ux_gn_key_kind ON graph_nodes(graph_version_id, key, kind);
CREATE UNIQUE INDEX ux_gn_start ON graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_gn_end ON graph_nodes(graph_version_id) WHERE node_role = 'end';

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

-- ---------- nodes ----------
DROP TRIGGER IF EXISTS trg_nodes_assignee_kind_ins;
DROP TRIGGER IF EXISTS trg_nodes_assignee_kind_upd;
DROP TRIGGER IF EXISTS trg_ne_same_task_ins;  -- body reads nodes
DROP TRIGGER IF EXISTS trg_ne_same_task_upd;  -- body reads nodes
DROP INDEX IF EXISTS ux_nodes_display;
DROP INDEX IF EXISTS ux_nodes_start;
DROP INDEX IF EXISTS ux_nodes_end;
DROP INDEX IF EXISTS ix_nodes_task_status;
DROP INDEX IF EXISTS ix_nodes_ready;
DROP INDEX IF EXISTS ix_nodes_assignee;

CREATE TABLE nodes_v10 (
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

INSERT INTO nodes_v10 (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,assignee_agent_instance_id,prompt,blocked_reason,layout_x,layout_y,outcome,created_at,updated_at)
  SELECT id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,assignee_agent_instance_id,prompt,blocked_reason,layout_x,layout_y,outcome,created_at,updated_at FROM nodes;
DROP TABLE nodes;
ALTER TABLE nodes_v10 RENAME TO nodes;

CREATE UNIQUE INDEX ux_nodes_display ON nodes(task_id, display_id);
CREATE UNIQUE INDEX ux_nodes_start ON nodes(task_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_nodes_end ON nodes(task_id) WHERE node_role = 'end';
CREATE INDEX ix_nodes_task_status ON nodes(task_id, status);
CREATE INDEX ix_nodes_ready ON nodes(task_id, is_ready) WHERE status = 'not_started';
CREATE INDEX ix_nodes_assignee ON nodes(assignee_agent_instance_id);

-- collab nodes carry a machine assignee: agents.kind='agent' satisfies both
-- 'agent' and 'collab' node kinds; humans stay exclusive to human nodes.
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

-- ---------- node_assignments ----------
DROP TRIGGER IF EXISTS trg_na_agent_kind_ins;
DROP TRIGGER IF EXISTS trg_na_agent_kind_upd;
DROP TRIGGER IF EXISTS trg_na_published_ins;
DROP TRIGGER IF EXISTS trg_na_published_upd;
DROP TRIGGER IF EXISTS trg_na_published_del;
DROP INDEX IF EXISTS ux_na;
DROP INDEX IF EXISTS ix_na_agent;

CREATE TABLE node_assignments_v10 (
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

INSERT INTO node_assignments_v10 (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json,created_at,updated_at)
  SELECT id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json,created_at,updated_at FROM node_assignments;
DROP TABLE node_assignments;
ALTER TABLE node_assignments_v10 RENAME TO node_assignments;

CREATE UNIQUE INDEX ux_na ON node_assignments(graph_version_id, node_key);
CREATE INDEX ix_na_agent ON node_assignments(agent_id);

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

-- ---------- recreated cross-table triggers ----------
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
