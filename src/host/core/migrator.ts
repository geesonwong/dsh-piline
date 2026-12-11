// Dual-database independent migration engine (Global DB + Workspace DB).
// Every migration step commits atomically with its exact file version recorded
// in both `schema_migrations` and `global_meta`/`workspace_meta`, runs
// PRAGMA foreign_key_check BEFORE COMMIT, and closes the handle on failure.

import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { backupDatabase, openDatabase, readSchemaVersion, withImmediateTx } from './db.js';
import { prepareGlobalDbPath, prepareWorkspaceDbPath } from './paths.js';

export const GLOBAL_SCHEMA_VERSION = 18;
export const WORKSPACE_SCHEMA_VERSION = 18;
export const SCHEMA_VERSION = WORKSPACE_SCHEMA_VERSION;

const SCHEMA_MIGRATIONS_DDL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY NOT NULL,
  name       TEXT NOT NULL,
  checksum   TEXT NOT NULL,
  applied_at INTEGER NOT NULL
) STRICT;
`;

/* Legacy v17 global design baseline used ONLY by pre-flight recovery when an
   ancient 2-table global.db (global_meta + global_settings only) is upgraded.
   018_v2_restructure.sql immediately reshapes these tables to the exact v18
   structure matching db/global/schema.sql. */
const LEGACY_GLOBAL_DESIGN_V17_SQL = `
CREATE TABLE IF NOT EXISTS global_agents (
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

CREATE TABLE IF NOT EXISTS global_agent_skills (
  id         TEXT PRIMARY KEY NOT NULL,
  agent_id   TEXT NOT NULL,
  skill_key  TEXT NOT NULL,
  required   INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0,1)),
  created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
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
  id                TEXT PRIMARY KEY NOT NULL,
  graph_version_id  TEXT NOT NULL,
  key               TEXT NOT NULL,
  name              TEXT NOT NULL,
  kind              TEXT NOT NULL CHECK (kind IN ('marker','agent','human','collab')),
  node_role         TEXT NOT NULL DEFAULT 'normal' CHECK (node_role IN ('start','end','normal')),
  layout_x          REAL NOT NULL DEFAULT 0,
  layout_y          REAL NOT NULL DEFAULT 0,
  prompt            TEXT NOT NULL DEFAULT '',
  outcome           TEXT,
  config_json       TEXT NOT NULL DEFAULT '{}',
  skills_json       TEXT NOT NULL DEFAULT '[]',
  models_json       TEXT NOT NULL DEFAULT '[]',
  owned_skills_json TEXT NOT NULL DEFAULT '[]',
  created_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  sort_order        INTEGER NOT NULL DEFAULT 0,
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
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT
) STRICT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_global_graph_nodes_key_kind ON global_graph_nodes(graph_version_id, key, kind);
`;

export function pruneBackups(backupDir: string, keep = 5): string[] {
  if (!existsSync(backupDir)) return [];
  const files = readdirSync(backupDir).filter(name => name.endsWith('.db')).sort();
  const remove = files.slice(0, Math.max(0, files.length - keep));
  for (const name of remove) { try { unlinkSync(join(backupDir, name)); } catch {} }
  return remove;
}

export function backupWithRotation(db: any, dataDir: string, keep = 5): string {
  const backupDir = join(dataDir, 'backup');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = join(backupDir, `piline-${stamp}.db`);
  backupDatabase(db, target);
  pruneBackups(backupDir, keep);
  return target;
}

function sha256Short(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function tableExists(db: any, name: string): boolean {
  return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name));
}

function hasColumn(db: any, table: string, column: string): boolean {
  if (!tableExists(db, table)) return false;
  const rows = db.prepare(`PRAGMA table_info(${table})`).all();
  return rows.some((r: any) => r.name === column);
}

function metaTable(kind: 'global' | 'workspace'): string {
  return kind === 'global' ? 'global_meta' : 'workspace_meta';
}

function targetVersionOf(kind: 'global' | 'workspace'): number {
  return kind === 'global' ? GLOBAL_SCHEMA_VERSION : WORKSPACE_SCHEMA_VERSION;
}

function extractSkillDescription(skillMd: string): string {
  const text = String(skillMd || '').replace(/\r\n/g, '\n');
  const fm = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  if (!fm) return '';
  const m = /^description\s*:\s*(.*)$/m.exec(fm[1]);
  if (!m) return '';
  return m[1].trim().replace(/^['"]|['"]$/g, '').slice(0, 500);
}

/* Extract embedded skill packages from legacy global_agents.owned_skills_json
   and global_graph_nodes.owned_skills_json into normalized skill_packages +
   skill_package_files tables. Idempotent; runs inside the v18 migration tx. */
export function syncGlobalSkillPackages(tx: any): number {
  if (!tableExists(tx, 'skill_packages') || !tableExists(tx, 'skill_package_files')) return 0;
  const sources: string[] = [];
  if (hasColumn(tx, 'global_agents', 'owned_skills_json')) {
    for (const row of tx.prepare("SELECT owned_skills_json FROM global_agents WHERE owned_skills_json IS NOT NULL AND owned_skills_json <> '[]'").all()) {
      sources.push(String(row.owned_skills_json || '[]'));
    }
  }
  if (hasColumn(tx, 'global_graph_nodes', 'owned_skills_json')) {
    for (const row of tx.prepare("SELECT owned_skills_json FROM global_graph_nodes WHERE owned_skills_json IS NOT NULL AND owned_skills_json <> '[]'").all()) {
      sources.push(String(row.owned_skills_json || '[]'));
    }
  }
  let synced = 0;
  const now = Date.now();
  for (const raw of sources) {
    let list: any;
    try { list = JSON.parse(raw); } catch { continue; }
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const name = typeof item?.name === 'string' ? item.name.trim() : '';
      const filesObj = item?.files;
      if (!name || !filesObj || typeof filesObj !== 'object' || Array.isArray(filesObj)) continue;
      const entries = Object.entries(filesObj)
        .filter(([rel, content]) => typeof rel === 'string' && rel.trim() !== '' && typeof content === 'string')
        .sort(([a], [b]) => a.localeCompare(b));
      if (!entries.length) continue;
      const skillMd = entries.find(([rel]) => rel === 'SKILL.md')?.[1] || '';
      const description = extractSkillDescription(String(skillMd));
      const contentHash = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
      const existing = tx.prepare('SELECT id, content_hash FROM skill_packages WHERE name=?').get(name);
      if (existing && existing.content_hash === contentHash) continue;
      const pkgId = existing?.id || randomUUID();
      if (existing) {
        tx.prepare('UPDATE skill_packages SET description=?, content_hash=?, updated_at=? WHERE id=?')
          .run(description, contentHash, now, pkgId);
        tx.prepare('DELETE FROM skill_package_files WHERE package_id=?').run(pkgId);
      } else {
        tx.prepare('INSERT INTO skill_packages (id, name, description, content_hash, created_at, updated_at) VALUES (?,?,?,?,?,?)')
          .run(pkgId, name, description, contentHash, now, now);
      }
      const insertFile = tx.prepare('INSERT INTO skill_package_files (package_id, rel_path, content, is_binary) VALUES (?,?,?,0)');
      for (const [relPath, content] of entries) {
        insertFile.run(pkgId, relPath, String(content));
      }
      synced += 1;
    }
  }
  return synced;
}

/* Idempotent pre-flight repair for legacy global databases (v1-v17) before
   running cumulative migrations:
   1. Ancient 2-table global DB (missing global_agents) -> create v17 design
      tables and advance baseline to 17 so 018 reshapes cleanly.
   2. v13-v16 DBs that skipped 012_node_sort_order due to legacy version bump
      -> add missing sort_order and backfill deterministically by rowid order.
   3. Any DB missing owned_skills_json or earlier columns despite a newer
      schema_version -> repair missing columns idempotently. */
function preflightGlobal(db: any, current: number): { effectiveCurrent: number; createdDesignTables: boolean } {
  let effectiveCurrent = current;
  let createdDesignTables = false;

  withImmediateTx(db, tx => {
    tx.exec(SCHEMA_MIGRATIONS_DDL);
    const hasBaseline = tx.prepare('SELECT 1 FROM schema_migrations LIMIT 1').get();
    if (!hasBaseline) {
      tx.prepare('INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
        .run(current, 'legacy_baseline', '', Date.now());
    }

    if (!tableExists(tx, 'global_agents')) {
      tx.exec(LEGACY_GLOBAL_DESIGN_V17_SQL);
      createdDesignTables = true;
      if (effectiveCurrent < 17) {
        effectiveCurrent = 17;
        tx.prepare('INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
          .run(17, 'preflight_v17_design_tables', sha256Short(LEGACY_GLOBAL_DESIGN_V17_SQL), Date.now());
        tx.prepare("UPDATE global_meta SET schema_version=17, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1").run();
      }
      return;
    }

    if (current >= 3 && !hasColumn(tx, 'global_agents', 'models_json')) {
      tx.exec("ALTER TABLE global_agents ADD COLUMN models_json TEXT NOT NULL DEFAULT '[]'");
    }
    if (current >= 6 && tableExists(tx, 'global_graph_nodes')) {
      if (!hasColumn(tx, 'global_graph_nodes', 'skills_json')) {
        tx.exec("ALTER TABLE global_graph_nodes ADD COLUMN skills_json TEXT NOT NULL DEFAULT '[]'");
      }
      if (!hasColumn(tx, 'global_graph_nodes', 'models_json')) {
        tx.exec("ALTER TABLE global_graph_nodes ADD COLUMN models_json TEXT NOT NULL DEFAULT '[]'");
      }
    }
    if (current >= 12 && tableExists(tx, 'global_graph_nodes') && !hasColumn(tx, 'global_graph_nodes', 'sort_order')) {
      tx.exec('ALTER TABLE global_graph_nodes ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
      tx.exec('DROP TRIGGER IF EXISTS trg_global_gn_published_upd');
      tx.exec(`
        WITH ranked AS (
          SELECT id, ROW_NUMBER() OVER (
            PARTITION BY graph_version_id
            ORDER BY (node_role = 'start') DESC, layout_y, layout_x, rowid
          ) - 1 AS rn
          FROM global_graph_nodes
        )
        UPDATE global_graph_nodes
           SET sort_order = (SELECT rn FROM ranked WHERE ranked.id = global_graph_nodes.id);
      `);
      tx.exec(`
        CREATE TRIGGER IF NOT EXISTS trg_global_gn_published_upd
        BEFORE UPDATE ON global_graph_nodes
        WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
        BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;
      `);
    }
    if (current >= 17) {
      if (!hasColumn(tx, 'global_agents', 'owned_skills_json')) {
        tx.exec("ALTER TABLE global_agents ADD COLUMN owned_skills_json TEXT NOT NULL DEFAULT '[]'");
      }
      if (tableExists(tx, 'global_graph_nodes') && !hasColumn(tx, 'global_graph_nodes', 'owned_skills_json')) {
        tx.exec("ALTER TABLE global_graph_nodes ADD COLUMN owned_skills_json TEXT NOT NULL DEFAULT '[]'");
      }
    }
  });

  return { effectiveCurrent, createdDesignTables };
}

/* Check whether a historical global ADD COLUMN migration (< v18) was already
   satisfied by an earlier design.sql creation so re-running does not crash on
   duplicate column names. */
function isLegacyGlobalStepAlreadyApplied(tx: any, fileVersion: number): boolean {
  if (fileVersion === 3) return hasColumn(tx, 'global_agents', 'models_json');
  if (fileVersion === 6) return hasColumn(tx, 'global_graph_nodes', 'skills_json') && hasColumn(tx, 'global_graph_nodes', 'models_json');
  if (fileVersion === 12) return hasColumn(tx, 'global_graph_nodes', 'sort_order');
  if (fileVersion === 17) return hasColumn(tx, 'global_agents', 'owned_skills_json') && hasColumn(tx, 'global_graph_nodes', 'owned_skills_json');
  return false;
}

export function ensureDatabase(dbPath: string, {
  kind, schemaPath, seedPath, migrationsDir, instanceId, workspaceId, workspacePath,
  pluginVersion = '0.9.0', keepBackups = 5,
}: any = {}) {
  if (kind !== 'global' && kind !== 'workspace') throw new Error('kind must be global or workspace');
  if (!schemaPath) throw new Error('schemaPath is required');

  const targetVersion = targetVersionOf(kind);
  const meta = metaTable(kind);
  const db = openDatabase(dbPath);

  try {
    if (!tableExists(db, meta)) {
      const schemaSql = readFileSync(schemaPath, 'utf8');
      withImmediateTx(db, tx => {
        tx.exec(schemaSql);
        if (kind === 'global') {
          tx.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,?,?,?)')
            .run(targetVersion, instanceId || 'local', pluginVersion);
        } else {
          tx.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,?,?,?,1)')
            .run(targetVersion, workspaceId || basename(workspacePath || dirname(dbPath)), workspacePath || dirname(dbPath));
        }
        tx.exec(SCHEMA_MIGRATIONS_DDL);
        tx.prepare('INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
          .run(targetVersion, '000_schema_init', sha256Short(schemaSql), Date.now());
        if (seedPath && existsSync(seedPath)) {
          tx.exec(readFileSync(seedPath, 'utf8'));
        }
      });
      return { db, created: true, schemaVersion: targetVersion };
    }

    const current = readSchemaVersion(db, meta) ?? 0;
    if (current > targetVersion) {
      throw new Error(`database schema ${current} is newer than this plugin (${targetVersion})`);
    }
    if (current === targetVersion) {
      return { db, created: false, schemaVersion: targetVersion };
    }

    // Upgrade legacy database (current < targetVersion).
    if (dbPath !== ':memory:') {
      backupWithRotation(db, dirname(dbPath), keepBackups);
    }

    const fkOn = Number(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys) !== 0;
    if (fkOn) db.exec('PRAGMA foreign_keys=OFF');

    let effectiveCurrent = current;
    let createdGlobalDesign = false;

    try {
      if (kind === 'global') {
        const pre = preflightGlobal(db, current);
        effectiveCurrent = pre.effectiveCurrent;
        createdGlobalDesign = pre.createdDesignTables;
      } else {
        withImmediateTx(db, tx => {
          tx.exec(SCHEMA_MIGRATIONS_DDL);
          const hasBaseline = tx.prepare('SELECT 1 FROM schema_migrations LIMIT 1').get();
          if (!hasBaseline) {
            tx.prepare('INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
              .run(current, 'legacy_baseline', '', Date.now());
          }
        });
      }

      const dir = migrationsDir || dirname(schemaPath);
      const files = existsSync(dir)
        ? readdirSync(dir)
            .filter(n => /^\d+_.*\.sql$/.test(n))
            .map(name => ({ name, version: Number((/^(\d+)_/.exec(name) || [])[1] || 0) }))
            .filter(entry => entry.version > effectiveCurrent && entry.version <= targetVersion)
            .sort((a, b) => a.version - b.version || a.name.localeCompare(b.name))
        : [];

      for (const entry of files) {
        const sql = readFileSync(join(dir, entry.name), 'utf8');
        const checksum = sha256Short(sql);
        withImmediateTx(db, tx => {
          const skipLegacyAdd = kind === 'global' && entry.version < 18 && isLegacyGlobalStepAlreadyApplied(tx, entry.version);
          if (!skipLegacyAdd) {
            tx.exec(sql);
          }
          if (kind === 'global' && entry.version === 18) {
            syncGlobalSkillPackages(tx);
          }
          tx.exec(SCHEMA_MIGRATIONS_DDL);
          tx.prepare('INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
            .run(entry.version, entry.name, checksum, Date.now());
          tx.prepare(`UPDATE ${meta} SET schema_version=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1`)
            .run(entry.version);
          if (fkOn) {
            // Verify foreign-key integrity BEFORE committing so any violation
            // rolls back the entire migration step cleanly.
            const violations = tx.prepare('PRAGMA foreign_key_check').all();
            if (violations.length > 0) {
              throw new Error(`migration ${entry.name} left ${violations.length} foreign key violation(s)`);
            }
          }
        });
      }

      if (kind === 'global' && createdGlobalDesign && seedPath && existsSync(seedPath)) {
        withImmediateTx(db, tx => {
          tx.exec(readFileSync(seedPath, 'utf8'));
        });
      }
    } finally {
      if (fkOn) {
        try { db.exec('PRAGMA foreign_keys=ON'); } catch {}
      }
    }

    const finalVersion = readSchemaVersion(db, meta) ?? targetVersion;
    return { db, created: false, schemaVersion: finalVersion };
  } catch (error) {
    try { db.close(); } catch {}
    throw error;
  }
}

export function openGlobalLifecycle(ctx: any, schemaPath: string, opts: any = {}) {
  const prepare = opts.paths?.prepareGlobalDbPath || prepareGlobalDbPath;
  const dbPath = prepare(ctx);
  return ensureDatabase(dbPath, { ...opts, kind: 'global', schemaPath });
}

export function openWorkspaceLifecycle(workspaceRoot: string, schemaPath: string, seedPath?: string, opts: any = {}) {
  const prepare = opts.paths?.prepareWorkspaceDbPath || prepareWorkspaceDbPath;
  const dbPath = prepare(workspaceRoot);
  return ensureDatabase(dbPath, {
    ...opts,
    kind: 'workspace',
    schemaPath,
    seedPath,
    workspacePath: workspaceRoot,
    workspaceId: opts.workspaceId || basename(workspaceRoot),
  });
}
