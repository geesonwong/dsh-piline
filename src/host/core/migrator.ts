// Dual-database independent migration engine (Global DB + Workspace DB).
// Every migration step commits atomically with its exact file version recorded
// in `schema_migrations` and `global_meta`/`workspace_meta`, runs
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

const sha256Short = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const tableExists = (db: any, name: string) => Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name));
const hasColumn = (db: any, table: string, col: string) => tableExists(db, table) && db.prepare(`PRAGMA table_info(${table})`).all().some((r: any) => r.name === col);
const metaTable = (kind: 'global' | 'workspace') => (kind === 'global' ? 'global_meta' : 'workspace_meta');
const targetVersionOf = (kind: 'global' | 'workspace') => (kind === 'global' ? GLOBAL_SCHEMA_VERSION : WORKSPACE_SCHEMA_VERSION);

function extractSkillDescription(skillMd: string): string {
  const fm = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(String(skillMd || '').replace(/\r\n/g, '\n'));
  const m = fm && /^description\s*:\s*(.*)$/m.exec(fm[1]);
  return m ? m[1].trim().replace(/^['"]|['"]$/g, '').slice(0, 500) : '';
}

/* Extract embedded skill packages from global_agents/global_graph_nodes into
   normalized skill_packages + skill_package_files. Idempotent. */
export function syncGlobalSkillPackages(tx: any): number {
  if (!tableExists(tx, 'skill_packages') || !tableExists(tx, 'skill_package_files')) return 0;
  const sources: string[] = [];
  for (const tbl of ['global_agents', 'global_graph_nodes']) {
    if (!hasColumn(tx, tbl, 'owned_skills_json')) continue;
    for (const row of tx.prepare(`SELECT owned_skills_json FROM ${tbl} WHERE owned_skills_json IS NOT NULL AND owned_skills_json <> '[]'`).all()) {
      sources.push(String(row.owned_skills_json || '[]'));
    }
  }
  let synced = 0;
  const now = Date.now();
  const insFile = tx.prepare('INSERT INTO skill_package_files (package_id, rel_path, content, is_binary) VALUES (?,?,?,0)');
  for (const raw of sources) {
    let list: any;
    try { list = JSON.parse(raw); } catch { continue; }
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const name = typeof item?.name === 'string' ? item.name.trim() : '';
      const filesObj = item?.files;
      if (!name || !filesObj || typeof filesObj !== 'object' || Array.isArray(filesObj)) continue;
      const entries = Object.entries(filesObj)
        .filter(([rel, c]) => typeof rel === 'string' && rel.trim() !== '' && typeof c === 'string')
        .sort(([a], [b]) => a.localeCompare(b));
      if (!entries.length) continue;
      const description = extractSkillDescription(String(entries.find(([rel]) => rel === 'SKILL.md')?.[1] || ''));
      const contentHash = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
      const existing = tx.prepare('SELECT id, content_hash FROM skill_packages WHERE name=?').get(name);
      if (existing && existing.content_hash === contentHash) continue;
      const pkgId = existing?.id || randomUUID();
      if (existing) {
        tx.prepare('UPDATE skill_packages SET description=?, content_hash=?, updated_at=? WHERE id=?').run(description, contentHash, now, pkgId);
        tx.prepare('DELETE FROM skill_package_files WHERE package_id=?').run(pkgId);
      } else {
        tx.prepare('INSERT INTO skill_packages (id, name, description, content_hash, created_at, updated_at) VALUES (?,?,?,?,?,?)')
          .run(pkgId, name, description, contentHash, now, now);
      }
      for (const [relPath, content] of entries) insFile.run(pkgId, relPath, String(content));
      synced += 1;
    }
  }
  return synced;
}

function preflightGlobal(db: any, current: number, schemaPath: string): { effectiveCurrent: number; createdDesignTables: boolean } {
  let effectiveCurrent = current;
  let createdDesignTables = false;

  withImmediateTx(db, tx => {
    tx.exec(SCHEMA_MIGRATIONS_DDL);
    if (!tx.prepare('SELECT 1 FROM schema_migrations LIMIT 1').get()) {
      tx.prepare('INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
        .run(current, 'legacy_baseline', '', Date.now());
    }
    if (!tableExists(tx, 'global_agents')) {
      // Ancient 2-table global.db: initialize full v18 design tables directly from schemaPath.
      const schemaSql = readFileSync(schemaPath, 'utf8');
      tx.exec(schemaSql);
      createdDesignTables = true;
      effectiveCurrent = GLOBAL_SCHEMA_VERSION;
      tx.prepare('INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
        .run(GLOBAL_SCHEMA_VERSION, 'preflight_v18_design_tables', sha256Short(schemaSql), Date.now());
      tx.prepare("UPDATE global_meta SET schema_version=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1")
        .run(GLOBAL_SCHEMA_VERSION);
      return;
    }
    if (current >= 3 && !hasColumn(tx, 'global_agents', 'models_json')) {
      tx.exec("ALTER TABLE global_agents ADD COLUMN models_json TEXT NOT NULL DEFAULT '[]'");
    }
    if (current >= 6 && tableExists(tx, 'global_graph_nodes')) {
      if (!hasColumn(tx, 'global_graph_nodes', 'skills_json')) tx.exec("ALTER TABLE global_graph_nodes ADD COLUMN skills_json TEXT NOT NULL DEFAULT '[]'");
      if (!hasColumn(tx, 'global_graph_nodes', 'models_json')) tx.exec("ALTER TABLE global_graph_nodes ADD COLUMN models_json TEXT NOT NULL DEFAULT '[]'");
    }
    if (current >= 12 && tableExists(tx, 'global_graph_nodes') && !hasColumn(tx, 'global_graph_nodes', 'sort_order')) {
      tx.exec('ALTER TABLE global_graph_nodes ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
      tx.exec('DROP TRIGGER IF EXISTS trg_global_gn_published_upd');
      tx.exec(`WITH ranked AS (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY graph_version_id ORDER BY (node_role = 'start') DESC, layout_y, layout_x, rowid) - 1 AS rn
        FROM global_graph_nodes
      ) UPDATE global_graph_nodes SET sort_order = (SELECT rn FROM ranked WHERE ranked.id = global_graph_nodes.id);`);
    }
    if (current >= 17) {
      if (!hasColumn(tx, 'global_agents', 'owned_skills_json')) tx.exec("ALTER TABLE global_agents ADD COLUMN owned_skills_json TEXT NOT NULL DEFAULT '[]'");
      if (tableExists(tx, 'global_graph_nodes') && !hasColumn(tx, 'global_graph_nodes', 'owned_skills_json')) {
        tx.exec("ALTER TABLE global_graph_nodes ADD COLUMN owned_skills_json TEXT NOT NULL DEFAULT '[]'");
      }
    }
  });

  return { effectiveCurrent, createdDesignTables };
}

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
        if (seedPath && existsSync(seedPath)) tx.exec(readFileSync(seedPath, 'utf8'));
      });
      return { db, created: true, schemaVersion: targetVersion };
    }

    const current = readSchemaVersion(db, meta) ?? 0;
    if (current > targetVersion) throw new Error(`database schema ${current} is newer than this plugin (${targetVersion})`);
    if (current === targetVersion) return { db, created: false, schemaVersion: targetVersion };

    if (dbPath !== ':memory:') backupWithRotation(db, dirname(dbPath), keepBackups);

    const fkOn = Number(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys) !== 0;
    if (fkOn) db.exec('PRAGMA foreign_keys=OFF');

    let effectiveCurrent = current;
    let createdGlobalDesign = false;

    try {
      if (kind === 'global') {
        const pre = preflightGlobal(db, current, schemaPath);
        effectiveCurrent = pre.effectiveCurrent;
        createdGlobalDesign = pre.createdDesignTables;
      } else {
        withImmediateTx(db, tx => {
          tx.exec(SCHEMA_MIGRATIONS_DDL);
          if (!tx.prepare('SELECT 1 FROM schema_migrations LIMIT 1').get()) {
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
          if (!(kind === 'global' && entry.version < 18 && isLegacyGlobalStepAlreadyApplied(tx, entry.version))) {
            tx.exec(sql);
          }
          if (kind === 'global' && entry.version === 18) syncGlobalSkillPackages(tx);
          tx.exec(SCHEMA_MIGRATIONS_DDL);
          tx.prepare('INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
            .run(entry.version, entry.name, checksum, Date.now());
          tx.prepare(`UPDATE ${meta} SET schema_version=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1`)
            .run(entry.version);
          if (fkOn) {
            const violations = tx.prepare('PRAGMA foreign_key_check').all();
            if (violations.length > 0) throw new Error(`migration ${entry.name} left ${violations.length} foreign key violation(s)`);
          }
        });
      }

      if (kind === 'global' && createdGlobalDesign && seedPath && existsSync(seedPath)) {
        withImmediateTx(db, tx => { tx.exec(readFileSync(seedPath, 'utf8')); });
      }
    } finally {
      if (fkOn) { try { db.exec('PRAGMA foreign_keys=ON'); } catch {} }
    }

    return { db, created: false, schemaVersion: readSchemaVersion(db, meta) ?? targetVersion };
  } catch (error) {
    try { db.close(); } catch {}
    throw error;
  }
}

export function openGlobalLifecycle(ctx: any, schemaPath: string, opts: any = {}) {
  const prepare = opts.paths?.prepareGlobalDbPath || prepareGlobalDbPath;
  return ensureDatabase(prepare(ctx), { ...opts, kind: 'global', schemaPath });
}

export function openWorkspaceLifecycle(workspaceRoot: string, schemaPath: string, seedPath?: string, opts: any = {}) {
  const prepare = opts.paths?.prepareWorkspaceDbPath || prepareWorkspaceDbPath;
  return ensureDatabase(prepare(workspaceRoot), {
    ...opts, kind: 'workspace', schemaPath, seedPath,
    workspacePath: workspaceRoot, workspaceId: opts.workspaceId || basename(workspaceRoot),
  });
}
