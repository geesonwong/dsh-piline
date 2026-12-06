#!/usr/bin/env node
// Create or inspect one PiLine workspace SQLite.
// Usage: node db/apply-workspace.mjs --db <ws>/.dsh/dsh-piline/piline.db --workspace-id <id> --workspace-path <abs>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) continue;
  const next = args[i + 1];
  if (!next || next.startsWith('--')) throw new Error(`missing value for ${a}`);
  opt[a.slice(2)] = next; i++;
}
for (const k of ['db', 'workspace-id', 'workspace-path']) if (!opt[k]) throw new Error(`missing --${k}`);
const dbPath = resolve(opt.db);
const workspacePath = resolve(opt['workspace-path']);
const schema = readFileSync(`${here}/workspace/schema.sql`, 'utf8');
const seed = readFileSync(`${here}/workspace/seed.sql`, 'utf8');
const dataDir = dirname(dbPath);
mkdirSync(dataDir, { recursive: true });
const ignore = `${dataDir}/.gitignore`;
if (!existsSync(ignore)) writeFileSync(ignore, '*\n');

const db = new DatabaseSync(dbPath);
try {
  db.exec('PRAGMA journal_mode=WAL');
  db.exec('PRAGMA synchronous=NORMAL');
  db.exec('PRAGMA foreign_keys=ON');
  db.exec('PRAGMA busy_timeout=5000');
  const hasMeta = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='workspace_meta'").get();
  if (hasMeta) {
    const row = db.prepare('SELECT schema_version, workspace_id FROM workspace_meta WHERE id=1').get();
    console.log(`existing workspace database: schema_version=${row?.schema_version ?? 'missing'} workspace=${row?.workspace_id ?? 'missing'}; no migration applied`);
  } else {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(schema);
      db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)')
        .run(opt['workspace-id'], workspacePath);
      db.exec(seed);
      db.exec('COMMIT');
      console.log(`created ${dbPath} (workspace schema_version=1)`);
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch {}
      throw e;
    }
  }
} finally { db.close(); }
