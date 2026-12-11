// Build genuine historical SQLite snapshots (Workspace v1..v17, Global v1/v10/v13/v15/v16/v17)
// from real migration files so upgrade tests exercise authentic legacy schemas.

import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const WS_DIR = join(ROOT, 'db/workspace');

const GLOBAL_BASE_V1 = `
CREATE TABLE global_meta (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  instance_id    TEXT NOT NULL CHECK (length(trim(instance_id)) > 0),
  plugin_version TEXT NOT NULL CHECK (length(trim(plugin_version)) > 0),
  created_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE global_settings (
  key        TEXT PRIMARY KEY NOT NULL CHECK (length(trim(key)) > 0),
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;
`;

function globalDesignSnapshotSql({ includeSortOrder = true, includeOwnedSkills = true } = {}) {
  return `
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
  ${includeOwnedSkills ? "owned_skills_json TEXT NOT NULL DEFAULT '[]'," : ''}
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
  ${includeOwnedSkills ? "owned_skills_json TEXT NOT NULL DEFAULT '[]'," : ''}
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
  ${includeSortOrder ? ', sort_order INTEGER NOT NULL DEFAULT 0' : ''},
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
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gv_draft ON global_graph_versions(graph_id) WHERE status = 'draft';
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gn_start ON global_graph_nodes(graph_version_id) WHERE node_role = 'start';
CREATE UNIQUE INDEX IF NOT EXISTS ux_global_gn_end ON global_graph_nodes(graph_version_id) WHERE node_role = 'end';
`;
}

export function createLegacyWorkspaceDb(dbPath, targetVersion, workspaceId = 'ws-legacy', workspacePath = '/tmp/ws-legacy') {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(join(WS_DIR, 'schema-v1.sql'), 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)')
    .run(workspaceId, workspacePath);
  const files = readdirSync(WS_DIR)
    .filter(n => /^\d+_.*\.sql$/.test(n))
    .map(name => ({ name, version: Number((/^(\d+)_/.exec(name) || [])[1] || 0) }))
    .filter(e => e.version > 1 && e.version <= targetVersion)
    .sort((a, b) => a.version - b.version);
  for (const f of files) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(readFileSync(join(WS_DIR, f.name), 'utf8'));
      db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(f.version);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch {}
      db.close();
      throw err;
    }
  }
  db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(targetVersion);
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}

export function createLegacyGlobalDb(dbPath, targetVersion, { withDesign = true, skipSortOrder = false, instanceId = 'test' } = {}) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(GLOBAL_BASE_V1);
  db.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,?,?,?)')
    .run(targetVersion, instanceId, '0.9.0');
  if (withDesign) {
    const includeSortOrder = targetVersion >= 12 && !skipSortOrder;
    const includeOwnedSkills = targetVersion >= 17;
    db.exec(globalDesignSnapshotSql({ includeSortOrder, includeOwnedSkills }));
  }
  return db;
}
