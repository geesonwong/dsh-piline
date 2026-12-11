// Create/upgrade the two PiLine databases and keep a small backup set.

import { existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { backupDatabase, openDatabase, readSchemaVersion, withImmediateTx } from './db.js';
import { prepareGlobalDbPath, prepareWorkspaceDbPath } from './paths.js';

export const SCHEMA_VERSION = 16;

export function pruneBackups(backupDir, keep = 5) {
  if (!existsSync(backupDir)) return [];
  const files = readdirSync(backupDir).filter(name => name.endsWith('.db')).sort();
  const remove = files.slice(0, Math.max(0, files.length - keep));
  for (const name of remove) { try { unlinkSync(join(backupDir, name)); } catch {} }
  return remove;
}

export function backupWithRotation(db, dataDir, keep = 5) {
  const backupDir = join(dataDir, 'backup');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = join(backupDir, `piline-${stamp}.db`);
  backupDatabase(db, target);
  pruneBackups(backupDir, keep);
  return target;
}

function tableExists(db, name) {
  return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name));
}

function metaTable(kind) { return kind === 'global' ? 'global_meta' : 'workspace_meta'; }

export function ensureDatabase(dbPath, {
  kind, schemaPath, seedPath, migrationsDir, instanceId, workspaceId, workspacePath,
  pluginVersion = '0.9.0', keepBackups = 5,
}: any = {}) {
  if (kind !== 'global' && kind !== 'workspace') throw new Error('kind must be global or workspace');
  if (!schemaPath) throw new Error('schemaPath is required');
  const db = openDatabase(dbPath);
  const meta = metaTable(kind);
  if (!tableExists(db, meta)) {
    withImmediateTx(db, tx => {
      tx.exec(readFileSync(schemaPath, 'utf8'));
      if (kind === 'global') {
        tx.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,?,?,?)')
          .run(SCHEMA_VERSION, instanceId || 'local', pluginVersion);
      } else {
        tx.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,?,?,?,1)')
          .run(SCHEMA_VERSION, workspaceId || basename(workspacePath || dirname(dbPath)), workspacePath || dirname(dbPath));
        if (seedPath) tx.exec(readFileSync(seedPath, 'utf8'));
      }
    });
    return { db, created: true, schemaVersion: SCHEMA_VERSION };
  }
  const current = readSchemaVersion(db, meta);
  if (current > SCHEMA_VERSION) { db.close(); throw new Error(`database schema ${current} is newer than this plugin (${SCHEMA_VERSION})`); }
  if (current < SCHEMA_VERSION) {
    backupWithRotation(db, dirname(dbPath), keepBackups);
    const dir = migrationsDir || dirname(schemaPath);
    const files = existsSync(dir) ? readdirSync(dir).filter(n => /^\d+_.*\.sql$/.test(n)).sort() : [];
    /* Table rebuilds (dropping a CHECK/column) need foreign keys off while the
       old table is dropped and renamed. Re-enable and verify before returning. */
    const fkOn = Number(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys) !== 0;
    if (fkOn) db.exec('PRAGMA foreign_keys=OFF');
    try {
      for (const file of files) {
        /* Migrations are cumulative, not replayable: only run files whose numeric
           prefix is newer than the database's current version. Re-running 002 on
           a v2 database would re-issue ALTER TABLE and fail. */
        const fileVersion = Number((/^(\d+)_/.exec(file) || [])[1] || 0);
        if (fileVersion <= current) continue;
        withImmediateTx(db, tx => {
          tx.exec(readFileSync(join(dir, file), 'utf8'));
          tx.prepare(`UPDATE ${meta} SET schema_version=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1`).run(SCHEMA_VERSION);
        });
      }
    } finally {
      if (fkOn) db.exec('PRAGMA foreign_keys=ON');
    }
    if (fkOn) {
      const violations = db.prepare('PRAGMA foreign_key_check').all();
      if (violations.length) throw new Error(`migration left ${violations.length} foreign key violation(s)`);
    }
  }
  return { db, created: false, schemaVersion: SCHEMA_VERSION };
}

export function openGlobalLifecycle(ctx, schemaPath, opts: any = {}) {
  /* 注入优先、模块默认兜底：prepare* 已经包含「把老库复制到新位置」这一步，
     所以这里不再单独补一次 adopt。 */
  const prepare = opts.paths?.prepareGlobalDbPath || prepareGlobalDbPath;
  const dbPath = prepare(ctx);
  return ensureDatabase(dbPath, { ...opts, kind: 'global', schemaPath });
}

export function openWorkspaceLifecycle(workspaceRoot, schemaPath, seedPath, opts: any = {}) {
  const prepare = opts.paths?.prepareWorkspaceDbPath || prepareWorkspaceDbPath;
  const dbPath = prepare(workspaceRoot);
  return ensureDatabase(dbPath, { ...opts, kind: 'workspace', schemaPath, seedPath, workspacePath: workspaceRoot, workspaceId: opts.workspaceId || basename(workspaceRoot) });
}
