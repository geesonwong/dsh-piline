// Host SQLite runtime primitives. The DDL remains in dsh-plugin/db/*; this module
// opens a database with the project PRAGMAs, runs explicit write transactions, reads
// schema versions, and creates a backup. Migration/runner wiring comes next.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ensureWorkspaceDataDir, prepareGlobalDbPath, prepareWorkspaceDbPath } from './paths.js';

export function openDatabase(dbPath, { readOnly = false } = {}) {
  if (typeof dbPath !== 'string' || dbPath.trim() === '') throw new Error('dbPath is required');
  if (!readOnly) mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath, { readOnly });
  db.exec('PRAGMA busy_timeout=5000');
  if (!readOnly) {
    db.exec('PRAGMA journal_mode=WAL');
    db.exec('PRAGMA synchronous=NORMAL');
  }
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}

export function withImmediateTx(db, fn) {
  if (typeof fn !== 'function') throw new Error('transaction body is required');
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* preserve the original error */ }
    throw error;
  }
}

const META_TABLES = new Set(['global_meta', 'workspace_meta']);

export function readSchemaVersion(db, table = 'workspace_meta') {
  if (!META_TABLES.has(table)) throw new Error(`unsupported meta table: ${table}`);
  const row = db.prepare(`SELECT schema_version FROM ${table} WHERE id = 1`).get();
  return row ? Number(row.schema_version) : null;
}

export function backupDatabase(db, targetPath) {
  if (typeof targetPath !== 'string' || targetPath.trim() === '') throw new Error('targetPath is required');
  mkdirSync(dirname(targetPath), { recursive: true });
  db.prepare('VACUUM INTO ?').run(targetPath);
  return targetPath;
}

export function openGlobalDatabase(ctx, env = process.env, home = undefined) {
  /* 目录收口：老库还在 <profile>/dsh-piline/，新库在 <profile>/.piline/。
     这里在开库之前把老库复制过去（老文件保留），否则新库会被建成空库、
     存量全局 Agent 与工作流看起来全部消失。 */
  return openDatabase(prepareGlobalDbPath(ctx, env, home));
}

export function openWorkspaceDatabase(workspaceRoot) {
  ensureWorkspaceDataDir(workspaceRoot);
  /* 同上：<ws>/.dsh/dsh-piline/piline.db → <ws>/.piline/piline.db，复制不删。 */
  return openDatabase(prepareWorkspaceDbPath(workspaceRoot));
}
