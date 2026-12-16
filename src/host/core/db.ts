// Host SQLite primitives: open, immediate tx, schema version, backup, WAL-safe VACUUM adoption, insertRow, table.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

type Db = any;
import type { Row } from '../../shared/action-contracts.js';
export type { Row };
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
const ident = (s: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)) throw new Error(`invalid SQL identifier: ${s}`);
  return s;
};
export function insertRow(tx: Db, name: string, row: Row, orIgnore = false) {
  const keys = Object.keys(row).filter(k => row[k] !== undefined);
  return tx.prepare(`${orIgnore ? 'INSERT OR IGNORE INTO' : 'INSERT INTO'} ${ident(name)} (${keys.map(ident).join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map(k => row[k]));
}
/* 微型查询底座：单表参数化读写，消灭 repo 里的单行 SELECT/UPDATE/DELETE 薄壳。 */
export function table(db: Db, name: string) {
  const t = ident(name), get = (sql: string, ...p: unknown[]) => db.prepare(sql).get(...p);
  const setClause = (fields: Row) => {
    const keys = Object.keys(fields).filter(k => fields[k] !== undefined);
    if (!keys.length) throw new Error('patch requires at least one field');
    return { keys, sql: keys.map(k => `${ident(k)}=?`).join(',') };
  };
  const update = (where: string, fields: Row, params: unknown[]) => { const s = setClause(fields); return db.prepare(`UPDATE ${t} SET ${s.sql} WHERE ${where}`).run(...s.keys.map(k => fields[k]), ...params); };
  return {
    byId: (id: unknown) => get(`SELECT * FROM ${t} WHERE id=?`, id),
    findOne: (where = '1=1', ...p: unknown[]) => get(`SELECT * FROM ${t} WHERE ${where}`, ...p),
    findAll: (where = '1=1', ...p: unknown[]) => db.prepare(`SELECT * FROM ${t} WHERE ${where}`).all(...p),
    exists: (where = '1=1', ...p: unknown[]) => !!get(`SELECT 1 FROM ${t} WHERE ${where}`, ...p),
    count: (where = '1=1', ...p: unknown[]) => Number(get(`SELECT count(*) n FROM ${t} WHERE ${where}`, ...p)?.n || 0),
    insert: (row: Row, orIgnore = false) => insertRow(db, t, row, orIgnore),
    patch: (id: unknown, fields: Row) => update('id=?', fields, [id]),
    patchWhere: (where: string, fields: Row, ...p: unknown[]) => update(where, fields, p),
    delById: (id: unknown) => db.prepare(`DELETE FROM ${t} WHERE id=?`).run(id),
    delWhere: (where: string, ...p: unknown[]) => db.prepare(`DELETE FROM ${t} WHERE ${where}`).run(...p),
  };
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
