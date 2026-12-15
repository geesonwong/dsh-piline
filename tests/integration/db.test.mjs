import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withImmediateTx, readSchemaVersion, backupDatabase } from '../../lib/host/core/db.js';
import { openDatabase } from '../../lib/host/core/db.js';
import { openWorkspaceDatabase } from '../../lib/host/core/paths.js';

function tmp() { return mkdtempSync(join(tmpdir(), 'piline-db-')); }

test('opens WAL database with foreign keys and busy timeout', () => {
  const root = tmp();
  try {
    const db = openDatabase(join(root, 'piline.db'));
    assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
    assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
    assert.equal(db.prepare('PRAGMA busy_timeout').get().timeout, 5000);
    db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('withImmediateTx commits and rolls back', () => {
  const root = tmp();
  try {
    const db = openDatabase(join(root, 'piline.db'));
    db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
    withImmediateTx(db, d => d.prepare('INSERT INTO t (id,value) VALUES (1,?)').run('kept'));
    assert.throws(() => withImmediateTx(db, d => {
      d.prepare('INSERT INTO t (id,value) VALUES (2,?)').run('rolled back');
      throw new Error('boom');
    }), /boom/);
    assert.equal(db.prepare('SELECT count(*) n FROM t').get().n, 1);
    db.close();
  } catch (e) {
    // Intentionally assert via a separate try below for the rollback case.
    throw e;
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('withImmediateTx rethrows and keeps the transaction closed', () => {
  const root = tmp();
  try {
    const db = openDatabase(join(root, 'piline.db'));
    db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY)');
    assert.throws(() => withImmediateTx(db, d => {
      d.prepare('INSERT INTO t (id) VALUES (1)').run();
      throw new Error('rollback-me');
    }), /rollback-me/);
    assert.equal(db.prepare('SELECT count(*) n FROM t').get().n, 0);
    db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('reads schema version from workspace_meta and global_meta', () => {
  const root = tmp();
  try {
    const db = openDatabase(join(root, 'piline.db'));
    db.exec('CREATE TABLE workspace_meta (id INTEGER PRIMARY KEY, schema_version INTEGER NOT NULL)');
    db.prepare('INSERT INTO workspace_meta (id,schema_version) VALUES (1,3)').run();
    assert.equal(readSchemaVersion(db, 'workspace_meta'), 3);
    assert.throws(() => readSchemaVersion(db, 'not_a_table'), /unsupported meta table/);
    db.close();
    const gdb = openDatabase(join(root, 'global.db'));
    gdb.exec('CREATE TABLE global_meta (id INTEGER PRIMARY KEY, schema_version INTEGER NOT NULL)');
    gdb.prepare('INSERT INTO global_meta (id,schema_version) VALUES (1,1)').run();
    assert.equal(readSchemaVersion(gdb, 'global_meta'), 1);
    gdb.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('backupDatabase writes a readable copy', () => {
  const root = tmp();
  try {
    const db = openDatabase(join(root, 'piline.db'));
    db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY)');
    db.prepare('INSERT INTO t (id) VALUES (1)').run();
    const target = join(root, 'backup', 'copy.db');
    backupDatabase(db, target);
    assert.equal(existsSync(target), true);
    const copy = openDatabase(target, { readOnly: true });
    assert.equal(copy.prepare('SELECT count(*) n FROM t').get().n, 1);
    copy.close();
    db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('openWorkspaceDatabase creates the .piline/db path', () => {
  const root = tmp();
  try {
    const db = openWorkspaceDatabase(root);
    assert.equal(existsSync(join(root, '.piline', 'db', 'piline.db')), true);
    assert.equal(existsSync(join(root, '.piline', '.gitignore')), true);
    db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});
