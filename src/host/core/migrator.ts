// Dual-database independent migration engine (Global DB + Workspace DB).
// Commits each migration atomically with exact fileVersion in schema_migrations
// and *_meta, validates foreign keys BEFORE COMMIT, and closes db on error.

import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { backupDatabase, openDatabase, readSchemaVersion, withImmediateTx } from './db.js';
import { prepareGlobalDbPath, prepareWorkspaceDbPath } from './paths.js';

export const GLOBAL_SCHEMA_VERSION = 18;
export const WORKSPACE_SCHEMA_VERSION = 18;
export const SCHEMA_VERSION = WORKSPACE_SCHEMA_VERSION;

const MIGRATIONS_DDL = `CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY NOT NULL, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL
) STRICT;`;

const GLOBAL_COL_REPAIRS: Array<[number, string, string, string]> = [
  [3, 'global_agents', 'models_json', "TEXT NOT NULL DEFAULT '[]'"],
  [6, 'global_graph_nodes', 'skills_json', "TEXT NOT NULL DEFAULT '[]'"],
  [6, 'global_graph_nodes', 'models_json', "TEXT NOT NULL DEFAULT '[]'"],
  [17, 'global_agents', 'owned_skills_json', "TEXT NOT NULL DEFAULT '[]'"],
  [17, 'global_graph_nodes', 'owned_skills_json', "TEXT NOT NULL DEFAULT '[]'"],
];

const sha256Short = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const tableExists = (db: any, name: string) => Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name));
const hasColumn = (db: any, table: string, col: string) =>
  tableExists(db, table) && db.prepare(`PRAGMA table_info(${table})`).all().some((r: any) => r.name === col);

export function pruneBackups(backupDir: string, keep = 5): string[] {
  if (!existsSync(backupDir)) return [];
  const remove = readdirSync(backupDir).filter(n => n.endsWith('.db')).sort().slice(0, Math.max(0, readdirSync(backupDir).filter(n => n.endsWith('.db')).length - keep));
  for (const name of remove) {
    try { unlinkSync(join(backupDir, name)); } catch {}
  }
  return remove;
}

export function backupWithRotation(db: any, dataDir: string, keep = 5): string {
  const backupDir = join(dataDir, 'backup');
  const target = join(backupDir, `piline-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
  backupDatabase(db, target);
  pruneBackups(backupDir, keep);
  return target;
}

function recordMigration(tx: any, version: number, name: string, checksum: string, meta?: string) {
  tx.exec(MIGRATIONS_DDL);
  tx.prepare('INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)')
    .run(version, name, checksum, Date.now());
  if (meta) tx.prepare(`UPDATE ${meta} SET schema_version=?, updated_at=? WHERE id=1`).run(version, Date.now());
}

export function syncGlobalSkillPackages(tx: any): number {
  if (!tableExists(tx, 'skill_packages') || !tableExists(tx, 'skill_package_files')) return 0;
  let synced = 0;
  const now = Date.now();
  const insFile = tx.prepare('INSERT INTO skill_package_files (package_id, rel_path, content, is_binary) VALUES (?,?,?,0)');
  for (const tbl of ['global_agents', 'global_graph_nodes']) {
    if (!hasColumn(tx, tbl, 'owned_skills_json')) continue;
    for (const row of tx.prepare(`SELECT owned_skills_json FROM ${tbl} WHERE owned_skills_json IS NOT NULL AND owned_skills_json <> '[]'`).all()) {
      let list: any;
      try { list = JSON.parse(String(row.owned_skills_json || '[]')); } catch { continue; }
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        const name = typeof item?.name === 'string' ? item.name.trim() : '';
        if (!name || !item?.files || typeof item.files !== 'object' || Array.isArray(item.files)) continue;
        const entries = Object.entries(item.files)
          .filter(([rel, c]) => typeof rel === 'string' && rel.trim() !== '' && typeof c === 'string')
          .sort(([a], [b]) => a.localeCompare(b));
        if (!entries.length) continue;
        const fm = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(String(entries.find(([r]) => r === 'SKILL.md')?.[1] || '').replace(/\r\n/g, '\n'));
        const dm = fm && /^description\s*:\s*(.*)$/m.exec(fm[1]);
        const desc = dm ? dm[1].trim().replace(/^['"]|['"]$/g, '').slice(0, 500) : '';
        const hash = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
        const prev = tx.prepare('SELECT id, content_hash FROM skill_packages WHERE name=?').get(name);
        if (prev?.content_hash === hash) continue;
        const pkgId = prev?.id || randomUUID();
        if (prev) {
          tx.prepare('UPDATE skill_packages SET description=?, content_hash=?, updated_at=? WHERE id=?').run(desc, hash, now, pkgId);
          tx.prepare('DELETE FROM skill_package_files WHERE package_id=?').run(pkgId);
        } else {
          tx.prepare('INSERT INTO skill_packages (id, name, description, content_hash, created_at, updated_at) VALUES (?,?,?,?,?,?)').run(pkgId, name, desc, hash, now, now);
        }
        for (const [rel, content] of entries) insFile.run(pkgId, rel, String(content));
        synced++;
      }
    }
  }
  return synced;
}

function preflightGlobal(db: any, current: number, schemaPath: string) {
  let effectiveCurrent = current;
  let createdDesignTables = false;
  withImmediateTx(db, tx => {
    tx.exec(MIGRATIONS_DDL);
    if (!tx.prepare('SELECT 1 FROM schema_migrations LIMIT 1').get()) {
      tx.prepare('INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)').run(current, 'legacy_baseline', '', Date.now());
    }
    if (!tableExists(tx, 'global_agents')) {
      const schemaSql = readFileSync(schemaPath, 'utf8');
      tx.exec(schemaSql);
      createdDesignTables = true;
      effectiveCurrent = GLOBAL_SCHEMA_VERSION;
      recordMigration(tx, GLOBAL_SCHEMA_VERSION, 'preflight_v18_design_tables', sha256Short(schemaSql), 'global_meta');
      return;
    }
    for (const [minVer, tbl, col, def] of GLOBAL_COL_REPAIRS) {
      if (current >= minVer && tableExists(tx, tbl) && !hasColumn(tx, tbl, col)) {
        tx.exec(`ALTER TABLE ${tbl} ADD COLUMN ${col} ${def}`);
      }
    }
    if (current >= 12 && tableExists(tx, 'global_graph_nodes') && !hasColumn(tx, 'global_graph_nodes', 'sort_order')) {
      tx.exec('ALTER TABLE global_graph_nodes ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
      tx.exec('DROP TRIGGER IF EXISTS trg_global_gn_published_upd');
      tx.exec(`WITH ranked AS (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY graph_version_id ORDER BY (node_role = 'start') DESC, layout_y, layout_x, rowid) - 1 AS rn
        FROM global_graph_nodes
      ) UPDATE global_graph_nodes SET sort_order = (SELECT rn FROM ranked WHERE ranked.id = global_graph_nodes.id);`);
    }
  });
  return { effectiveCurrent, createdDesignTables };
}

function legacyGlobalStepApplied(tx: any, ver: number): boolean {
  if (ver === 12) return hasColumn(tx, 'global_graph_nodes', 'sort_order');
  const cols = GLOBAL_COL_REPAIRS.filter(([v]) => v === ver);
  return cols.length > 0 && cols.every(([, tbl, col]) => hasColumn(tx, tbl, col));
}

export function ensureDatabase(dbPath: string, {
  kind, schemaPath, seedPath, migrationsDir, instanceId, workspaceId, workspacePath, pluginVersion = '0.9.0', keepBackups = 5,
}: any = {}) {
  if (kind !== 'global' && kind !== 'workspace') throw new Error('kind must be global or workspace');
  if (!schemaPath) throw new Error('schemaPath is required');
  const target = kind === 'global' ? GLOBAL_SCHEMA_VERSION : WORKSPACE_SCHEMA_VERSION;
  const meta = kind === 'global' ? 'global_meta' : 'workspace_meta';
  const db = openDatabase(dbPath);
  try {
    if (!tableExists(db, meta)) {
      const sql = readFileSync(schemaPath, 'utf8');
      withImmediateTx(db, tx => {
        tx.exec(sql);
        if (kind === 'global') {
          tx.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,?,?,?)').run(target, instanceId || 'local', pluginVersion);
        } else {
          tx.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,?,?,?,1)').run(target, workspaceId || basename(workspacePath || dirname(dbPath)), workspacePath || dirname(dbPath));
        }
        recordMigration(tx, target, '000_schema_init', sha256Short(sql));
        if (seedPath && existsSync(seedPath)) tx.exec(readFileSync(seedPath, 'utf8'));
      });
      return { db, created: true, schemaVersion: target };
    }
    const current = readSchemaVersion(db, meta) ?? 0;
    if (current > target) throw new Error(`database schema ${current} is newer than this plugin (${target})`);
    if (current === target) return { db, created: false, schemaVersion: target };
    if (dbPath !== ':memory:') backupWithRotation(db, dirname(dbPath), keepBackups);

    const fkOn = Number(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys) !== 0;
    if (fkOn) db.exec('PRAGMA foreign_keys=OFF');
    let effective = current;
    let createdDesign = false;
    try {
      if (kind === 'global') {
        const pre = preflightGlobal(db, current, schemaPath);
        effective = pre.effectiveCurrent;
        createdDesign = pre.createdDesignTables;
      } else {
        withImmediateTx(db, tx => {
          tx.exec(MIGRATIONS_DDL);
          if (!tx.prepare('SELECT 1 FROM schema_migrations LIMIT 1').get()) {
            tx.prepare('INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)').run(current, 'legacy_baseline', '', Date.now());
          }
        });
      }
      const dir = migrationsDir || dirname(schemaPath);
      const files = existsSync(dir)
        ? readdirSync(dir)
            .filter(n => /^\d+_.*\.sql$/.test(n))
            .map(name => ({ name, version: Number((/^(\d+)_/.exec(name) || [])[1] || 0) }))
            .filter(e => e.version > effective && e.version <= target)
            .sort((a, b) => a.version - b.version || a.name.localeCompare(b.name))
        : [];
      for (const entry of files) {
        const sql = readFileSync(join(dir, entry.name), 'utf8');
        withImmediateTx(db, tx => {
          if (!(kind === 'global' && entry.version < 18 && legacyGlobalStepApplied(tx, entry.version))) tx.exec(sql);
          if (kind === 'global' && entry.version === 18) syncGlobalSkillPackages(tx);
          recordMigration(tx, entry.version, entry.name, sha256Short(sql), meta);
          if (fkOn) {
            const violations = tx.prepare('PRAGMA foreign_key_check').all();
            if (violations.length > 0) throw new Error(`migration ${entry.name} left ${violations.length} foreign key violation(s)`);
          }
        });
      }
      if (kind === 'global' && createdDesign && seedPath && existsSync(seedPath)) {
        withImmediateTx(db, tx => tx.exec(readFileSync(seedPath, 'utf8')));
      }
    } finally {
      if (fkOn) { try { db.exec('PRAGMA foreign_keys=ON'); } catch {} }
    }
    return { db, created: false, schemaVersion: readSchemaVersion(db, meta) ?? target };
  } catch (error) {
    try { db.close(); } catch {}
    throw error;
  }
}

export const openGlobalLifecycle = (ctx: any, schemaPath: string, opts: any = {}) =>
  ensureDatabase((opts.paths?.prepareGlobalDbPath || prepareGlobalDbPath)(ctx), { ...opts, kind: 'global', schemaPath });

export const openWorkspaceLifecycle = (workspaceRoot: string, schemaPath: string, seedPath?: string, opts: any = {}) =>
  ensureDatabase((opts.paths?.prepareWorkspaceDbPath || prepareWorkspaceDbPath)(workspaceRoot), {
    ...opts, kind: 'workspace', schemaPath, seedPath, workspacePath: workspaceRoot, workspaceId: opts.workspaceId || basename(workspaceRoot),
  });
