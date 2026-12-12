-- PiLine SQLite global schema v21 (v20 + 021_graph_sessions: 会话成为设计层一等实体；global_node_assignments.session_key 由迁移回填)
-- One file per DSH profile at $DSH_PROFILE_DIR/.piline/db/global.db.
-- Combines plugin-level metadata/settings, shared template design tables
-- (global_agents / global_graphs / ...), normalized skill_packages, and
-- migration tracking (schema_migrations).

CREATE TABLE IF NOT EXISTS global_meta (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  instance_id    TEXT NOT NULL CHECK (length(trim(instance_id)) > 0),
  plugin_version TEXT NOT NULL CHECK (length(trim(plugin_version)) > 0),
  created_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY NOT NULL,
  name       TEXT NOT NULL,
  checksum   TEXT NOT NULL,
  applied_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS global_settings (
  key        TEXT PRIMARY KEY NOT NULL CHECK (length(trim(key)) > 0),
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

-- ===== Shared template design tables =====

CREATE TABLE global_agents (
  id                TEXT PRIMARY KEY NOT NULL,
  kind              TEXT NOT NULL CHECK (kind IN ('agent','human')),
  name              TEXT NOT NULL CHECK (length(trim(name)) > 0),
  display_name      TEXT NOT NULL DEFAULT '',
  role              TEXT NOT NULL DEFAULT '',
  avatar_color      TEXT NOT NULL DEFAULT '#475569',
  avatar_seed       TEXT NOT NULL DEFAULT 'default' CHECK (length(avatar_seed) BETWEEN 1 AND 64),
  base_prompt       TEXT NOT NULL DEFAULT '',
  model             TEXT NOT NULL DEFAULT '',
  models_json       TEXT NOT NULL DEFAULT '[]',
  owned_skills_json TEXT NOT NULL DEFAULT '[]',
  deleted_at        INTEGER,
  created_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE global_agent_skills (
  id         TEXT PRIMARY KEY NOT NULL,
  agent_id   TEXT NOT NULL,
  skill_key  TEXT NOT NULL,
  required   INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0,1)),
  created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (agent_id, skill_key),
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE global_graphs (
  id          TEXT PRIMARY KEY NOT NULL,
  key         TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  archived_at INTEGER
) STRICT;

CREATE TABLE global_graph_versions (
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

CREATE TABLE global_graph_nodes (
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

CREATE TABLE global_graph_edges (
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

CREATE TABLE global_node_assignments (
  id                  TEXT PRIMARY KEY NOT NULL,
  graph_version_id    TEXT NOT NULL,
  node_key            TEXT NOT NULL,
  node_kind           TEXT NOT NULL CHECK (node_kind IN ('agent','human','collab')),
  assignee_kind       TEXT NOT NULL CHECK (assignee_kind IN ('l1_owner','agent','human')),
  agent_id            TEXT,
  session_key        TEXT,
  agent_snapshot_json TEXT NOT NULL DEFAULT '{}',
  created_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at          INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, node_key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, node_key, node_kind) REFERENCES global_graph_nodes(graph_version_id, key, kind) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  CHECK ((node_kind = 'agent' AND assignee_kind IN ('l1_owner','agent')) OR (node_kind = 'human' AND assignee_kind = 'human') OR (node_kind = 'collab' AND assignee_kind = 'agent')),
  CHECK ((assignee_kind = 'l1_owner' AND agent_id IS NULL) OR (assignee_kind = 'agent' AND agent_id IS NOT NULL) OR (assignee_kind = 'human' AND agent_id IS NULL))
) STRICT;

-- ===== Graph sessions (v21): 会话是实体，Agent 是会话的属性 =====
-- global_node_assignments.session_key 由 021 迁移回填，v21 起由迁移保证非空。
CREATE TABLE global_graph_sessions (
  id               TEXT PRIMARY KEY NOT NULL,
  graph_version_id TEXT NOT NULL,
  key              TEXT NOT NULL CHECK (length(trim(key)) BETWEEN 1 AND 64),
  name             TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind             TEXT NOT NULL CHECK (kind IN ('agent','human','l1_owner')),
  agent_id         TEXT,
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  -- v20 起全局 human 指派 agent_id 为 NULL（真人不在全局库），human 会话也允许 agent_id 为空。
  CHECK ((kind = 'l1_owner' AND agent_id IS NULL) OR (kind = 'agent' AND agent_id IS NOT NULL) OR (kind = 'human'))
) STRICT;

CREATE TRIGGER trg_global_gs_published_ins
BEFORE INSERT ON global_graph_sessions
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global graph_version is immutable');
END;

CREATE TRIGGER trg_global_gs_published_upd
BEFORE UPDATE ON global_graph_sessions
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global graph_version is immutable');
END;

CREATE TRIGGER trg_global_gs_published_del
BEFORE DELETE ON global_graph_sessions
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global graph_version is immutable');
END;

CREATE INDEX ix_global_gna_session ON global_node_assignments(graph_version_id, session_key);

-- ===== Normalized skill packages (v18) =====

CREATE TABLE skill_packages (
  id           TEXT PRIMARY KEY NOT NULL,
  name         TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
  description  TEXT NOT NULL DEFAULT '',
  content_hash TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE skill_package_files (
  package_id TEXT NOT NULL REFERENCES skill_packages(id) ON DELETE CASCADE,
  rel_path   TEXT NOT NULL CHECK (length(trim(rel_path)) > 0),
  content    TEXT NOT NULL,
  is_binary  INTEGER NOT NULL DEFAULT 0 CHECK (is_binary IN (0,1)),
  PRIMARY KEY (package_id, rel_path)
) STRICT;

-- ===== Indexes (zero duplicate column lists) =====

CREATE UNIQUE INDEX ux_global_agents_name ON global_agents(name) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX ux_global_gv_draft ON global_graph_versions(graph_id) WHERE status = 'draft';
CREATE INDEX ix_global_gv_default_l1 ON global_graph_versions(default_l1_agent_id);
CREATE UNIQUE INDEX uq_global_graph_nodes_key_kind ON global_graph_nodes(graph_version_id, key, kind);
CREATE INDEX idx_global_graph_nodes_version ON global_graph_nodes(graph_version_id, node_role);
CREATE UNIQUE INDEX ux_global_gn_start ON global_graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX ux_global_gn_end ON global_graph_nodes(graph_version_id) WHERE node_role = 'end';
CREATE INDEX ix_global_na_agent ON global_node_assignments(agent_id);

-- ===== Triggers (symmetric with workspace design guards) =====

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

-- Published immutability (all columns & INSERT/UPDATE/DELETE)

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
