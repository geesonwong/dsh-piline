-- PiLine global design schema. Shared workflows and agents are profile-wide;
-- workspace copies are materialized on demand and never edit these rows.

CREATE TABLE IF NOT EXISTS global_agents (
  id           TEXT PRIMARY KEY NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('agent','human')),
  name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
  display_name TEXT NOT NULL DEFAULT '',
  role         TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#475569',
  avatar_seed  TEXT NOT NULL DEFAULT 'default' CHECK (length(avatar_seed) BETWEEN 1 AND 64),
  base_prompt  TEXT NOT NULL DEFAULT '',
  model        TEXT NOT NULL DEFAULT '',
  models_json  TEXT NOT NULL DEFAULT '[]',
  owned_skills_json TEXT NOT NULL DEFAULT '[]',
  deleted_at   INTEGER,
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE IF NOT EXISTS global_agent_skills (
  id           TEXT PRIMARY KEY NOT NULL,
  agent_id     TEXT NOT NULL,
  skill_key    TEXT NOT NULL,
  required     INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0,1)),
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (agent_id, skill_key),
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE IF NOT EXISTS global_graphs (
  id          TEXT PRIMARY KEY NOT NULL,
  key         TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  archived_at INTEGER
) STRICT;

CREATE TABLE IF NOT EXISTS global_graph_versions (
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
  FOREIGN KEY (graph_id) REFERENCES global_graphs(id) ON DELETE CASCADE,
  FOREIGN KEY (default_l1_agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  CHECK ((status='draft' AND published_at IS NULL) OR (status='published' AND published_at IS NOT NULL))
) STRICT;

CREATE TABLE IF NOT EXISTS global_graph_nodes (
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
  owned_skills_json TEXT NOT NULL DEFAULT '[]',
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  /* 显式节点顺序：保存时按提交数组下标写入，读取一律 ORDER BY sort_order, id。 */
  sort_order       INTEGER NOT NULL DEFAULT 0,
  UNIQUE (graph_version_id, key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  CHECK ((node_role IN ('start','end') AND kind='marker') OR (node_role='normal' AND kind IN ('agent','human','collab')))
) STRICT;

CREATE TABLE IF NOT EXISTS global_graph_edges (
  id               TEXT PRIMARY KEY NOT NULL,
  graph_version_id TEXT NOT NULL,
  from_key         TEXT NOT NULL,
  to_key           TEXT NOT NULL,
  kind             TEXT NOT NULL DEFAULT 'flow' CHECK (kind IN ('flow','rework')),
  guard_json       TEXT,
  max_iterations   INTEGER,
  label            TEXT NOT NULL DEFAULT '',
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, from_key, to_key, kind),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, from_key) REFERENCES global_graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (graph_version_id, to_key) REFERENCES global_graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
  CHECK (from_key <> to_key)
) STRICT;

CREATE TABLE IF NOT EXISTS global_node_assignments (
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
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT
) STRICT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_global_graph_nodes_key_kind ON global_graph_nodes(graph_version_id, key, kind);
CREATE INDEX IF NOT EXISTS idx_global_graph_versions_graph ON global_graph_versions(graph_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_global_graph_nodes_version ON global_graph_nodes(graph_version_id, node_role);
CREATE INDEX IF NOT EXISTS idx_global_assignments_version ON global_node_assignments(graph_version_id);

-- Runtime guards for databases created before the richer constraints existed.
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gv_draft ON global_graph_versions(graph_id) WHERE status = 'draft';
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gn_start ON global_graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gn_end ON global_graph_nodes(graph_version_id) WHERE node_role = 'end';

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

CREATE TRIGGER IF NOT EXISTS trg_global_rework_ins
BEFORE INSERT ON global_graph_edges
WHEN NEW.kind = 'rework' AND (NEW.guard_json IS NULL OR length(trim(NEW.guard_json)) = 0 OR NEW.max_iterations IS NULL OR NEW.max_iterations < 1)
BEGIN SELECT RAISE(ABORT, 'global rework edge needs guard and max_iterations'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_rework_upd
BEFORE UPDATE OF kind, guard_json, max_iterations ON global_graph_edges
WHEN NEW.kind = 'rework' AND (NEW.guard_json IS NULL OR length(trim(NEW.guard_json)) = 0 OR NEW.max_iterations IS NULL OR NEW.max_iterations < 1)
BEGIN SELECT RAISE(ABORT, 'global rework edge needs guard and max_iterations'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_assign_kind_ins
BEFORE INSERT ON global_node_assignments
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_assign_kind_upd
BEFORE UPDATE OF node_kind, assignee_kind, agent_id ON global_node_assignments
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_gv_published_upd
BEFORE UPDATE ON global_graph_versions
WHEN OLD.status = 'published'
  AND (NEW.status <> 'published' OR NEW.version <> OLD.version OR NEW.graph_id <> OLD.graph_id OR NEW.default_l1_agent_id <> OLD.default_l1_agent_id)
BEGIN SELECT RAISE(ABORT, 'published global graph_version is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_gv_published_del
BEFORE DELETE ON global_graph_versions
WHEN OLD.status = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_version is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_gn_published_upd
BEFORE UPDATE ON global_graph_nodes
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_gn_published_del
BEFORE DELETE ON global_graph_nodes
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_ge_published_upd
BEFORE UPDATE ON global_graph_edges
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_edge is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_ge_published_del
BEFORE DELETE ON global_graph_edges
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_edge is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_na_published_upd
BEFORE UPDATE ON global_node_assignments
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_global_na_published_del
BEFORE DELETE ON global_node_assignments
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;
