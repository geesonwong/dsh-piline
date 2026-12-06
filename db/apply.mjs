#!/usr/bin/env node
// Create or inspect the v1 SINGLE-DB PROTOTYPE (DEPRECATED).
// v0.8 splits global and workspace DBs; see ../docs/storage-layout-v0.8.md.
// Usage:
//   node db/apply.mjs --db <path> --workspace-id <id> --workspace-path <abs> --instance-id <id>
// The caller must already have normalized the workspace root (never a .worktrees/slot-* path).

import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = args[i + 1];
  if (!next || next.startsWith('--')) throw new Error(`missing value for ${a}`);
  opt[key] = next;
  i++;
}
for (const k of ['db', 'workspace-id', 'workspace-path', 'instance-id']) {
  if (!opt[k]) throw new Error(`missing --${k}`);
}

const dbPath = resolve(opt.db);
const schema = readFileSync(`${here}/schema.sql`, 'utf8');
const seed = readFileSync(`${here}/seed.sql`, 'utf8');
mkdirSync(dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
try {
  db.exec('PRAGMA journal_mode=WAL');
  db.exec('PRAGMA synchronous=NORMAL');
  db.exec('PRAGMA foreign_keys=ON');
  db.exec('PRAGMA busy_timeout=5000');

  const hasMeta = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='meta'").get();
  if (hasMeta) {
    const row = db.prepare('SELECT schema_version FROM meta WHERE id=1').get();
    console.log(`existing database: schema_version=${row?.schema_version ?? 'missing'}; no migration applied`);
    process.exitCode = 0;
  } else {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(schema);
      db.prepare('INSERT INTO meta (id,schema_version,workspace_id,workspace_path,instance_id) VALUES (1,1,?,?,?)')
        .run(opt['workspace-id'], resolve(opt['workspace-path']), opt['instance-id']);
      db.exec(seed);
      db.exec('COMMIT');
      console.log(`created ${dbPath} (schema_version=1)`);
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch {}
      throw e;
    }
  }
} finally {
  db.close();
}
