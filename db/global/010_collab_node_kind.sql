-- PiLine global migration v9 -> v10: add the 'collab' (人机协作) node kind to
-- the shared-workflow design tables. Identifier + validation only; collab
-- 运行时语义另案 — the engine keeps treating collab nodes like agent nodes.
-- The design tables are normally created idempotently from design.sql, but
-- existing global.db files already carry the old CHECK constraints, so the
-- affected tables are rebuilt here. Triggers whose bodies read the rebuilt
-- tables are dropped first (schema reparse during the gap would fail);
-- the endpoint guards AND the published-immutability triggers are recreated
-- below in this file (no empty window). MUST run with PRAGMA foreign_keys=OFF
-- (the lifecycle runner sets it; dropping graph_nodes while its dependents'
-- FKs are ON would fail).

DROP TRIGGER IF EXISTS trg_global_endpoint_edge_ins;  -- body reads global_graph_nodes
DROP TRIGGER IF EXISTS trg_global_endpoint_edge_upd;  -- body reads global_graph_nodes
DROP TRIGGER IF EXISTS trg_global_gn_published_upd;
DROP TRIGGER IF EXISTS trg_global_gn_published_del;
DROP TRIGGER IF EXISTS trg_global_na_published_upd;
DROP TRIGGER IF EXISTS trg_global_na_published_del;


CREATE TABLE global_graph_nodes_v10 (
  id               TEXT PRIMARY KEY NOT NULL,
  graph_version_id TEXT NOT NULL,
  key              TEXT NOT NULL,
  name             TEXT NOT NULL,
  kind             TEXT NOT NULL CHECK (kind IN ('marker','agent','human','collab')),
  node_role        TEXT NOT NULL DEFAULT 'normal' CHECK (node_role IN ('start','end','normal')),
  layout_x         REAL NOT NULL DEFAULT 0,
  layout_y         REAL NOT NULL DEFAULT 0,
  prompt           TEXT NOT NULL DEFAULT '',
  outcome          TEXT,
  config_json      TEXT NOT NULL DEFAULT '{}',
  skills_json      TEXT NOT NULL DEFAULT '[]',
  models_json      TEXT NOT NULL DEFAULT '[]',
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  CHECK ((node_role IN ('start','end') AND kind='marker') OR (node_role='normal' AND kind IN ('agent','human','collab')))
) STRICT;

INSERT INTO global_graph_nodes_v10 (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,created_at,updated_at)
  SELECT id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,created_at,updated_at FROM global_graph_nodes;
DROP TABLE global_graph_nodes;
ALTER TABLE global_graph_nodes_v10 RENAME TO global_graph_nodes;

CREATE UNIQUE INDEX IF NOT EXISTS uq_global_graph_nodes_key_kind ON global_graph_nodes(graph_version_id, key, kind);
CREATE INDEX IF NOT EXISTS idx_global_graph_nodes_version ON global_graph_nodes(graph_version_id, node_role);
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gn_start ON global_graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gn_end ON global_graph_nodes(graph_version_id) WHERE node_role = 'end';

CREATE TABLE global_node_assignments_v10 (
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
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, node_key, node_kind) REFERENCES global_graph_nodes(graph_version_id, key, kind) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  CHECK ((node_kind = 'agent' AND assignee_kind IN ('l1_owner','agent')) OR (node_kind = 'human' AND assignee_kind = 'human') OR (node_kind = 'collab' AND assignee_kind = 'agent')),
  CHECK ((assignee_kind = 'l1_owner' AND agent_id IS NULL) OR (assignee_kind IN ('agent','human') AND agent_id IS NOT NULL))
) STRICT;

INSERT INTO global_node_assignments_v10 (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json,created_at,updated_at)
  SELECT id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json,created_at,updated_at FROM global_node_assignments;
DROP TABLE global_node_assignments;
ALTER TABLE global_node_assignments_v10 RENAME TO global_node_assignments;

CREATE INDEX IF NOT EXISTS idx_global_assignments_version ON global_node_assignments(graph_version_id);

-- Same collab-aware guard as design.sql: an agent-kind Agent satisfies both
-- 'agent' and 'collab' node kinds.
DROP TRIGGER IF EXISTS trg_global_assign_kind_ins;
CREATE TRIGGER IF NOT EXISTS trg_global_assign_kind_ins
BEFORE INSERT ON global_node_assignments
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;


DROP TRIGGER IF EXISTS trg_global_assign_kind_upd;
CREATE TRIGGER IF NOT EXISTS trg_global_assign_kind_upd
BEFORE UPDATE OF node_kind, assignee_kind, agent_id ON global_node_assignments
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

-- recreated endpoint guards (same shape as design.sql)
CREATE TRIGGER IF NOT EXISTS trg_global_endpoint_edge_ins
BEFORE INSERT ON global_graph_edges
WHEN NEW.from_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'end')
  OR NEW.to_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'start')
BEGIN SELECT RAISE(ABORT, 'global edge cannot leave End or enter Start'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_endpoint_edge_upd
BEFORE UPDATE OF from_key, to_key ON global_graph_edges
WHEN NEW.from_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'end')
  OR NEW.to_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'start')
BEGIN SELECT RAISE(ABORT, 'global edge cannot leave End or enter Start'); END;


-- recreated published-immutability guards (same shape as design.sql)
CREATE TRIGGER IF NOT EXISTS trg_global_gn_published_upd
BEFORE UPDATE ON global_graph_nodes
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_gn_published_del
BEFORE DELETE ON global_graph_nodes
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_na_published_upd
BEFORE UPDATE ON global_node_assignments
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_na_published_del
BEFORE DELETE ON global_node_assignments
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;
