-- PiLine global migration v17 -> v18 (D1=A restructure).
-- Brings every legacy global database to 100% structural equivalence with
-- db/global/schema.sql:
--   1. Drops all old triggers and redundant prefix indexes.
--   2. Rebuilds global_graph_versions (+ based_on_version_id FK, draft_revision, updated_at),
--      global_graph_nodes (canonical column order & checks), global_graph_edges
--      (rework check), global_node_assignments (missing 2 CHECKs).
--   3. Creates skill_packages & skill_package_files (populated by migrator post-hook).
--   4. Recreates exact index set (zero duplicates, + ux_global_agents_name,
--      + ix_global_gv_default_l1, + ix_global_na_agent) and all 19 triggers.
-- MUST run with PRAGMA foreign_keys=OFF inside BEGIN IMMEDIATE (migrator guarantees this).

DROP TRIGGER IF EXISTS trg_global_gv_default_l1_ins;
DROP TRIGGER IF EXISTS trg_global_gv_default_l1_upd;
DROP TRIGGER IF EXISTS trg_global_endpoint_edge_ins;
DROP TRIGGER IF EXISTS trg_global_endpoint_edge_upd;
DROP TRIGGER IF EXISTS trg_global_rework_ins;
DROP TRIGGER IF EXISTS trg_global_rework_upd;
DROP TRIGGER IF EXISTS trg_global_assign_kind_ins;
DROP TRIGGER IF EXISTS trg_global_assign_kind_upd;
DROP TRIGGER IF EXISTS trg_global_gv_published_upd;
DROP TRIGGER IF EXISTS trg_global_gv_published_del;
DROP TRIGGER IF EXISTS trg_global_gn_published_ins;
DROP TRIGGER IF EXISTS trg_global_gn_published_upd;
DROP TRIGGER IF EXISTS trg_global_gn_published_del;
DROP TRIGGER IF EXISTS trg_global_ge_published_ins;
DROP TRIGGER IF EXISTS trg_global_ge_published_upd;
DROP TRIGGER IF EXISTS trg_global_ge_published_del;
DROP TRIGGER IF EXISTS trg_global_na_published_ins;
DROP TRIGGER IF EXISTS trg_global_na_published_upd;
DROP TRIGGER IF EXISTS trg_global_na_published_del;

DROP INDEX IF EXISTS idx_global_graph_versions_graph;
DROP INDEX IF EXISTS idx_global_assignments_version;
DROP INDEX IF EXISTS ux_global_agents_name;
DROP INDEX IF EXISTS ux_global_gv_draft;
DROP INDEX IF EXISTS ix_global_gv_default_l1;
DROP INDEX IF EXISTS uq_global_graph_nodes_key_kind;
DROP INDEX IF EXISTS idx_global_graph_nodes_version;
DROP INDEX IF EXISTS ux_global_gn_start;
DROP INDEX IF EXISTS ux_global_gn_end;
DROP INDEX IF EXISTS ix_global_na_agent;

-- 1. Rebuild global_graph_versions
CREATE TABLE global_graph_versions_v18 (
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
  FOREIGN KEY (graph_id) REFERENCES global_graphs(id) ON DELETE CASCADE,
  FOREIGN KEY (based_on_version_id) REFERENCES global_graph_versions(id) ON DELETE SET NULL,
  FOREIGN KEY (default_l1_agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  CHECK ((status = 'draft' AND published_at IS NULL) OR (status = 'published' AND published_at IS NOT NULL))
) STRICT;

INSERT INTO global_graph_versions_v18
  (id, graph_id, version, status, based_on_version_id, default_l1_agent_id, draft_revision, created_at, updated_at, published_at, published_by)
SELECT
  id, graph_id, version, status,
  CASE WHEN based_on_version_id IN (SELECT id FROM global_graph_versions) THEN based_on_version_id ELSE NULL END,
  default_l1_agent_id, 1, created_at, COALESCE(published_at, created_at), published_at, published_by
FROM global_graph_versions;

DROP TABLE global_graph_versions;
ALTER TABLE global_graph_versions_v18 RENAME TO global_graph_versions;

-- 2. Rebuild global_graph_nodes (canonical columns & checks)
CREATE TABLE global_graph_nodes_v18 (
  id                TEXT PRIMARY KEY NOT NULL,
  graph_version_id  TEXT NOT NULL,
  key               TEXT NOT NULL CHECK (length(trim(key)) > 0),
  name              TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind              TEXT NOT NULL CHECK (kind IN ('marker','agent','human','collab')),
  node_role         TEXT NOT NULL DEFAULT 'normal' CHECK (node_role IN ('start','end','normal')),
  layout_x          REAL NOT NULL DEFAULT 0,
  layout_y          REAL NOT NULL DEFAULT 0,
  prompt            TEXT NOT NULL DEFAULT '',
  outcome           TEXT CHECK (outcome IS NULL OR outcome IN ('success','cancel','abort')),
  config_json       TEXT NOT NULL DEFAULT '{}',
  skills_json       TEXT NOT NULL DEFAULT '[]',
  models_json       TEXT NOT NULL DEFAULT '[]',
  owned_skills_json TEXT NOT NULL DEFAULT '[]',
  created_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  sort_order        INTEGER NOT NULL DEFAULT 0,
  UNIQUE (graph_version_id, key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  CHECK ((node_role IN ('start','end') AND kind = 'marker') OR (node_role = 'normal' AND kind IN ('agent','human','collab')))
) STRICT;

INSERT INTO global_graph_nodes_v18
  (id, graph_version_id, key, name, kind, node_role, layout_x, layout_y, prompt, outcome, config_json, skills_json, models_json, owned_skills_json, created_at, updated_at, sort_order)
SELECT
  id, graph_version_id, key, name, kind, node_role, layout_x, layout_y, prompt,
  CASE WHEN outcome IN ('success','cancel','abort') THEN outcome ELSE NULL END,
  config_json, skills_json, models_json, owned_skills_json, created_at, updated_at, sort_order
FROM global_graph_nodes;

DROP TABLE global_graph_nodes;
ALTER TABLE global_graph_nodes_v18 RENAME TO global_graph_nodes;

-- 3. Rebuild global_graph_edges (rework CHECK parity)
CREATE TABLE global_graph_edges_v18 (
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
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, from_key) REFERENCES global_graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (graph_version_id, to_key) REFERENCES global_graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
  CHECK (from_key <> to_key),
  CHECK ((kind = 'flow' AND max_iterations IS NULL) OR (kind = 'rework' AND guard_json IS NOT NULL AND length(trim(guard_json)) > 0 AND max_iterations IS NOT NULL AND max_iterations >= 1))
) STRICT;

INSERT INTO global_graph_edges_v18
  (id, graph_version_id, from_key, to_key, kind, guard_json, max_iterations, label, created_at)
SELECT
  id, graph_version_id, from_key, to_key, kind,
  CASE WHEN kind = 'rework' AND (guard_json IS NULL OR length(trim(guard_json)) = 0) THEN '{}' ELSE guard_json END,
  CASE WHEN kind = 'flow' THEN NULL WHEN max_iterations IS NULL OR max_iterations < 1 THEN 1 ELSE max_iterations END,
  label, created_at
FROM global_graph_edges;

DROP TABLE global_graph_edges;
ALTER TABLE global_graph_edges_v18 RENAME TO global_graph_edges;

-- 4. Rebuild global_node_assignments (+ missing 2 CHECKs)
CREATE TABLE global_node_assignments_v18 (
  id                  TEXT PRIMARY KEY NOT NULL,
  graph_version_id    TEXT NOT NULL,
  node_key            TEXT NOT NULL,
  node_kind           TEXT NOT NULL CHECK (node_kind IN ('agent','human','collab')),
  assignee_kind       TEXT NOT NULL CHECK (assignee_kind IN ('l1_owner','agent','human')),
  agent_id            TEXT,
  agent_snapshot_json TEXT NOT NULL DEFAULT '{}',
  created_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, node_key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, node_key, node_kind) REFERENCES global_graph_nodes(graph_version_id, key, kind) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  CHECK ((node_kind = 'agent' AND assignee_kind IN ('l1_owner','agent')) OR (node_kind = 'human' AND assignee_kind = 'human') OR (node_kind = 'collab' AND assignee_kind = 'agent')),
  CHECK ((assignee_kind = 'l1_owner' AND agent_id IS NULL) OR (assignee_kind IN ('agent','human') AND agent_id IS NOT NULL))
) STRICT;

INSERT INTO global_node_assignments_v18
  (id, graph_version_id, node_key, node_kind, assignee_kind, agent_id, agent_snapshot_json, created_at, updated_at)
SELECT
  id, graph_version_id, node_key, node_kind, assignee_kind,
  CASE WHEN assignee_kind = 'l1_owner' THEN NULL ELSE agent_id END,
  agent_snapshot_json, created_at, updated_at
FROM global_node_assignments;

DROP TABLE global_node_assignments;
ALTER TABLE global_node_assignments_v18 RENAME TO global_node_assignments;

-- 5. Normalized skill packages
CREATE TABLE IF NOT EXISTS skill_packages (
  id           TEXT PRIMARY KEY NOT NULL,
  name         TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
  description  TEXT NOT NULL DEFAULT '',
  content_hash TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE IF NOT EXISTS skill_package_files (
  package_id TEXT NOT NULL REFERENCES skill_packages(id) ON DELETE CASCADE,
  rel_path   TEXT NOT NULL CHECK (length(trim(rel_path)) > 0),
  content    TEXT NOT NULL,
  is_binary  INTEGER NOT NULL DEFAULT 0 CHECK (is_binary IN (0,1)),
  PRIMARY KEY (package_id, rel_path)
) STRICT;

-- 6. Deduplicate legacy active global_agents names before adding unique index
WITH dup AS (
  SELECT id,
    ROW_NUMBER() OVER (PARTITION BY name ORDER BY created_at ASC, rowid ASC) AS rn
  FROM global_agents
  WHERE deleted_at IS NULL
)
UPDATE global_agents
   SET name = name || '-' || (SELECT rn FROM dup WHERE dup.id = global_agents.id) || '-' || substr(replace(id, '-', ''), 1, 4)
 WHERE id IN (SELECT id FROM dup WHERE rn > 1);

-- 7. Recreate exact indexes
CREATE UNIQUE INDEX ux_global_agents_name ON global_agents(name) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX ux_global_gv_draft ON global_graph_versions(graph_id) WHERE status = 'draft';
CREATE INDEX ix_global_gv_default_l1 ON global_graph_versions(default_l1_agent_id);
CREATE UNIQUE INDEX uq_global_graph_nodes_key_kind ON global_graph_nodes(graph_version_id, key, kind);
CREATE INDEX idx_global_graph_nodes_version ON global_graph_nodes(graph_version_id, node_role);
CREATE UNIQUE INDEX ux_global_gn_start ON global_graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_global_gn_end ON global_graph_nodes(graph_version_id) WHERE node_role = 'end';
CREATE INDEX ix_global_na_agent ON global_node_assignments(agent_id);

-- 7. Recreate all 19 triggers
CREATE TRIGGER trg_global_gv_default_l1_ins
BEFORE INSERT ON global_graph_versions
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'global_graph_versions: default_l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM global_agents WHERE id = NEW.default_l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_global_gv_default_l1_upd
BEFORE UPDATE OF default_l1_agent_id ON global_graph_versions
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'global_graph_versions: default_l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM global_agents WHERE id = NEW.default_l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_global_endpoint_edge_ins
BEFORE INSERT ON global_graph_edges
FOR EACH ROW
WHEN NEW.from_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'end')
  OR NEW.to_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'start')
BEGIN SELECT RAISE(ABORT, 'global edge cannot leave End or enter Start'); END;

CREATE TRIGGER trg_global_endpoint_edge_upd
BEFORE UPDATE OF graph_version_id, from_key, to_key ON global_graph_edges
FOR EACH ROW
WHEN NEW.from_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'end')
  OR NEW.to_key IN (SELECT key FROM global_graph_nodes WHERE graph_version_id = NEW.graph_version_id AND node_role = 'start')
BEGIN SELECT RAISE(ABORT, 'global edge cannot leave End or enter Start'); END;

CREATE TRIGGER trg_global_rework_ins
BEFORE INSERT ON global_graph_edges
FOR EACH ROW
WHEN NEW.kind = 'rework' AND (NEW.guard_json IS NULL OR length(trim(NEW.guard_json)) = 0 OR NEW.max_iterations IS NULL OR NEW.max_iterations < 1)
BEGIN SELECT RAISE(ABORT, 'global rework edge needs guard and max_iterations'); END;

CREATE TRIGGER trg_global_rework_upd
BEFORE UPDATE OF kind, guard_json, max_iterations ON global_graph_edges
FOR EACH ROW
WHEN NEW.kind = 'rework' AND (NEW.guard_json IS NULL OR length(trim(NEW.guard_json)) = 0 OR NEW.max_iterations IS NULL OR NEW.max_iterations < 1)
BEGIN SELECT RAISE(ABORT, 'global rework edge needs guard and max_iterations'); END;

CREATE TRIGGER trg_global_assign_kind_ins
BEFORE INSERT ON global_node_assignments
FOR EACH ROW
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

CREATE TRIGGER trg_global_assign_kind_upd
BEFORE UPDATE OF node_kind, assignee_kind, agent_id ON global_node_assignments
FOR EACH ROW
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

CREATE TRIGGER trg_global_gv_published_upd
BEFORE UPDATE ON global_graph_versions
FOR EACH ROW WHEN OLD.status = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_version is immutable'); END;

CREATE TRIGGER trg_global_gv_published_del
BEFORE DELETE ON global_graph_versions
FOR EACH ROW WHEN OLD.status = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_version is immutable'); END;

CREATE TRIGGER trg_global_gn_published_ins
BEFORE INSERT ON global_graph_nodes
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;

CREATE TRIGGER trg_global_gn_published_upd
BEFORE UPDATE ON global_graph_nodes
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;

CREATE TRIGGER trg_global_gn_published_del
BEFORE DELETE ON global_graph_nodes
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;

CREATE TRIGGER trg_global_ge_published_ins
BEFORE INSERT ON global_graph_edges
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_edge is immutable'); END;

CREATE TRIGGER trg_global_ge_published_upd
BEFORE UPDATE ON global_graph_edges
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_edge is immutable'); END;

CREATE TRIGGER trg_global_ge_published_del
BEFORE DELETE ON global_graph_edges
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_edge is immutable'); END;

CREATE TRIGGER trg_global_na_published_ins
BEFORE INSERT ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;

CREATE TRIGGER trg_global_na_published_upd
BEFORE UPDATE ON global_node_assignments
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;

CREATE TRIGGER trg_global_na_published_del
BEFORE DELETE ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;
