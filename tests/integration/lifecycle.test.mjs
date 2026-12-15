import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { acquireLock } from '../../lib/host/core/lock.js';
import { ensureDatabase, pruneBackups, backupWithRotation, SCHEMA_VERSION } from '../../lib/host/core/migrator.js';

const here = new URL('../..', import.meta.url).pathname;
const globalSchema = join(here, 'db/global/schema.sql');
const workspaceSchema = join(here, 'db/workspace/schema.sql');
const workspaceSeed = join(here, 'db/workspace/seed.sql');
function tmp() { return mkdtempSync(join(tmpdir(), 'piline-life-')); }

test('lock excludes a second owner and releases cleanly', () => {
  const dir = tmp();
  try {
    const first = acquireLock(dir, { timeoutMs: 50 });
    assert.throws(() => acquireLock(dir, { timeoutMs: 50 }), /already open/);
    first.release();
    const second = acquireLock(dir, { timeoutMs: 50 });
    second.release();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('dead owner lock is reclaimed', () => {
  const dir = tmp();
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'piline.lock'), JSON.stringify({ token: 'dead', pid: 99999999, startedAt: Date.now() }));
    const lock = acquireLock(dir, { timeoutMs: 50 });
    lock.release();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('creates global and workspace DBs with workspace seed', () => {
  const root = tmp();
  try {
    const g = ensureDatabase(join(root, 'global.db'), { kind: 'global', schemaPath: globalSchema, instanceId: 'test' });
    assert.equal(g.created, true);
    assert.equal(g.db.prepare('SELECT count(*) n FROM global_meta').get().n, 1);
    g.db.close();
    const w = ensureDatabase(join(root, 'ws.db'), { kind: 'workspace', schemaPath: workspaceSchema, seedPath: workspaceSeed, workspaceId: 'ws', workspacePath: root });
    assert.equal(w.created, true);
    /* 种子算式：1 行＝真人 Boss；机器 Agent 0 个（入门示例走 presets，不写进工作区种子）。 */
    assert.equal(w.db.prepare('SELECT count(*) n FROM agents').get().n, 1);
    assert.deepEqual(w.db.prepare('SELECT id, kind FROM agents').all().map(r => [r.id, r.kind]), [['Boss', 'human']]);
    assert.equal(w.db.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, SCHEMA_VERSION);
    // second open is a no-op
    w.db.close();
    const again = ensureDatabase(join(root, 'ws.db'), { kind: 'workspace', schemaPath: workspaceSchema, seedPath: workspaceSeed, workspaceId: 'ws', workspacePath: root });
    assert.equal(again.created, false);
    again.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('backup rotation keeps the newest five', () => {
  const dir = tmp();
  try {
    mkdirSync(join(dir, 'backup'), { recursive: true });
    for (let i = 0; i < 8; i++) writeFileSync(join(dir, 'backup', `piline-2026-01-0${i}.db`), 'x');
    const removed = pruneBackups(join(dir, 'backup'), 5);
    assert.equal(removed.length, 3);
    assert.equal(readdirSync(join(dir, 'backup')).length, 5);
    assert.equal(existsSync(join(dir, 'backup', 'piline-2026-01-07.db')), true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
