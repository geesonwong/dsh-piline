// Legacy database adoption: copy-only migration from the pre-.piline layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { adoptLegacyDatabase, legacyWorkspaceDbPath, legacyGlobalDbPath, resolveGlobalDbPath, resolveWorkspaceDbPath } from '../../lib/host/core/paths.js';

function tmp() { return mkdtempSync(join(tmpdir(), 'piline-adopt-')); }

test('legacy db is copied into the new location, verified, then removed (2026-12-10)', () => {
  const root = tmp();
  try {
    const legacy = join(root, '.dsh', 'dsh-piline', 'piline.db');
    const target = join(root, '.piline', 'db', 'piline.db');
    mkdirSync(join(root, '.dsh', 'dsh-piline'), { recursive: true });
    const db = new DatabaseSync(legacy);
    db.exec('CREATE TABLE t (v TEXT)');
    db.prepare('INSERT INTO t VALUES (?)').run('hello');
    db.close();

    const result = adoptLegacyDatabase(legacy, target);
    assert.deepEqual(result, { adopted: true, from: legacy, to: target });
    assert.ok(existsSync(target), 'new db exists');
    assert.ok(!existsSync(legacy), 'legacy db removed after a verified copy');
    assert.ok(!existsSync(join(root, '.dsh')), 'emptied legacy dirs pruned');

    const copy = new DatabaseSync(target);
    const row = copy.prepare('SELECT v FROM t').get();
    copy.close();
    assert.equal(row.v, 'hello', 'data readable in the adopted copy');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('existing target is never overwritten', () => {
  const root = tmp();
  try {
    const legacy = join(root, '.dsh', 'dsh-piline', 'piline.db');
    const target = join(root, '.piline', 'db', 'piline.db');
    mkdirSync(join(root, '.dsh', 'dsh-piline'), { recursive: true });
    mkdirSync(join(root, '.piline', 'db'), { recursive: true });
    const legacyDb = new DatabaseSync(legacy);
    legacyDb.exec('CREATE TABLE t (v TEXT)');
    legacyDb.prepare('INSERT INTO t VALUES (?)').run('legacy');
    legacyDb.close();
    const targetDb = new DatabaseSync(target);
    targetDb.exec('CREATE TABLE t (v TEXT)');
    targetDb.prepare('INSERT INTO t VALUES (?)').run('current');
    targetDb.close();

    const result = adoptLegacyDatabase(legacy, target);
    assert.deepEqual(result, { adopted: false });
    const check = new DatabaseSync(target);
    const row = check.prepare('SELECT v FROM t').get();
    check.close();
    assert.equal(row.v, 'current', 'target content untouched');
    assert.ok(existsSync(legacy), 'legacy file untouched');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('nothing anywhere: adopted=false, no dirs created', () => {
  const root = tmp();
  try {
    const result = adoptLegacyDatabase(join(root, '.dsh', 'dsh-piline', 'piline.db'), join(root, '.piline', 'db', 'piline.db'));
    assert.deepEqual(result, { adopted: false });
    assert.ok(!existsSync(join(root, '.piline', 'db')), 'target dir not created');
    assert.ok(!existsSync(join(root, '.dsh')), 'legacy dir not created');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('legacy path resolvers point at the old layout', () => {
  const root = tmp();
  try {
    assert.equal(legacyWorkspaceDbPath(root), join(root, '.dsh', 'dsh-piline', 'piline.db'));
    const ctx = { profileContext: { dir: join(root, 'profile') } };
    assert.equal(legacyGlobalDbPath(ctx), join(root, 'profile', 'dsh-piline', 'global.db'));
    assert.equal(resolveGlobalDbPath(ctx), join(root, 'profile', '.piline', 'db', 'global.db'));
    assert.equal(resolveWorkspaceDbPath(root), join(root, '.piline', 'db', 'piline.db'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('lifecycle open adopts a legacy workspace db before ensureDatabase', async () => {
  const { openWorkspaceLifecycle } = await import('../../lib/host/core/migrator.js');
  const root = tmp();
  try {
    const legacy = join(root, '.dsh', 'dsh-piline', 'piline.db');
    mkdirSync(join(root, '.dsh', 'dsh-piline'), { recursive: true });
    const db = new DatabaseSync(legacy);
    db.exec('CREATE TABLE t (v TEXT)');
    db.prepare('INSERT INTO t VALUES (?)').run('adopted');
    db.close();

    const here = new URL('../..', import.meta.url).pathname;
    const opened = openWorkspaceLifecycle(root, join(here, 'db/workspace/schema.sql'), undefined, {
      paths: { resolveWorkspaceDbPath, legacyWorkspaceDbPath, adoptLegacyDatabase },
      workspaceId: 'ws-adopt',
    });
    assert.ok(existsSync(join(root, '.piline', 'db', 'piline.db')), 'adopted db in new location');
    const row = opened.db.prepare('SELECT v FROM t').get();
    opened.db.close();
    assert.equal(row.v, 'adopted');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
