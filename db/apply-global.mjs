#!/usr/bin/env node
// Create or inspect the PiLine global SQLite (one per DSH profile).
// Usage: node db/apply-global.mjs --db <path> --instance-id <id> [--plugin-version 0.8.0]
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
  const next = args[i + 1];
  if (!next || next.startsWith('--')) throw new Error(`missing value for ${a}`);
  opt[a.slice(2)] = next; i++;
}
for (const k of ['db', 'instance-id']) if (!opt[k]) throw new Error(`missing --${k}`);
const dbPath = resolve(opt.db);
const schema = readFileSync(`${here}/global/schema.sql`, 'utf8');
mkdirSync(dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
try {
  db.exec('PRAGMA journal_mode=WAL');
  db.exec('PRAGMA synchronous=NORMAL');
  db.exec('PRAGMA foreign_keys=ON');
  db.exec('PRAGMA busy_timeout=5000');
  const hasMeta = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='global_meta'").get();
  if (hasMeta) {
    const row = db.prepare('SELECT schema_version, instance_id FROM global_meta WHERE id=1').get();
    console.log(`existing global database: schema_version=${row?.schema_version ?? 'missing'} instance=${row?.instance_id ?? 'missing'}; no migration applied`);
  } else {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(schema);
      db.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,1,?,?)')
        .run(opt['instance-id'], opt['plugin-version'] || '0.8.0');
      db.exec('COMMIT');
      console.log(`created ${dbPath} (global schema_version=1)`);
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch {}
      throw e;
    }
  }
} finally { db.close(); }
