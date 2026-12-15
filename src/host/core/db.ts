// Host SQLite primitives: open, immediate tx, schema version, backup, WAL-safe VACUUM adoption, and insertRow.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const META_TABLES = new Set(['global_meta', 'workspace_meta']);
const rmQuiet = (p: string) => { try { if (existsSync(p)) unlinkSync(p); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };

export function openDatabase(dbPath: string, { readOnly = false }: { readOnly?: boolean } = {}) {
  if (typeof dbPath !== 'string' || !dbPath.trim()) throw new Error('dbPath is required');
  if (!readOnly && dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath, { readOnly });
  db.exec('PRAGMA busy_timeout=5000');
  if (!readOnly) db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL');
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}
export function withImmediateTx<T>(db: any, fn: (tx: any) => T): T {
  if (typeof fn !== 'function') throw new Error('transaction body is required');
  db.exec('BEGIN IMMEDIATE');
  try { const result = fn(db); db.exec('COMMIT'); return result; }
  catch (error) { try { db.exec('ROLLBACK'); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } throw error; }
}
export function readSchemaVersion(db: any, table = 'workspace_meta'): number | null {
  if (!META_TABLES.has(table)) throw new Error(`unsupported meta table: ${table}`);
  const row = db.prepare(`SELECT schema_version FROM ${table} WHERE id = 1`).get();
  return row ? Number(row.schema_version) : null;
}
export function backupDatabase(db: any, targetPath: string): string {
  if (typeof targetPath !== 'string' || !targetPath.trim()) throw new Error('targetPath is required');
  mkdirSync(dirname(targetPath), { recursive: true });
  db.prepare('VACUUM INTO ?').run(targetPath);
  return targetPath;
}
export function insertRow(tx: any, table: string, row: Record<string, any>, orIgnore = false) {
  const keys = Object.keys(row).filter(k => row[k] !== undefined);
  return tx.prepare(`${orIgnore ? 'INSERT OR IGNORE INTO' : 'INSERT INTO'} ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map(k => row[k]));
}
function tryVacuumCopy(legacyPath: string, tmpPath: string): boolean {
  for (const readOnly of [false, true]) {
    let src: any = null;
    try {
      src = new DatabaseSync(legacyPath, { readOnly });
      src.exec('PRAGMA busy_timeout=5000');
      src.prepare('VACUUM INTO ?').run(tmpPath);
      src.close(); src = null;
      const check = new DatabaseSync(tmpPath, { readOnly: true });
      try { if (check.prepare('PRAGMA quick_check').get()?.quick_check === 'ok') return true; } finally { check.close(); }
      rmQuiet(tmpPath);
    } catch { try { src?.close(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } rmQuiet(tmpPath); }
  }
  return false;
}
export function safeVacuumAdopt(legacyPath: string, targetPath: string): { ok: boolean; verified: boolean; method: 'vacuum' | 'copy' | 'none' } {
  mkdirSync(dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.adopt-${process.pid}-${Date.now()}.tmp`;
  try {
    if (tryVacuumCopy(legacyPath, tmpPath)) { renameSync(tmpPath, targetPath); return { ok: true, verified: existsSync(targetPath), method: 'vacuum' }; }
    const suffixes = ['', ...['-wal', '-shm'].filter(s => existsSync(legacyPath + s))];
    for (const s of suffixes) copyFileSync(legacyPath + s, targetPath + s);
    return { ok: true, verified: suffixes.every(s => existsSync(targetPath + s) && readFileSync(legacyPath + s).equals(readFileSync(targetPath + s))), method: 'copy' };
  } catch { rmQuiet(tmpPath); return { ok: false, verified: false, method: 'none' }; }
}

/* v0.4.0 S5（T014）：host/db.ts 垫片删除；openGlobalDatabase/openWorkspaceDatabase 移至 core/paths.ts。 */
