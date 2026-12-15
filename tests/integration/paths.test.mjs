import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  resolveProfileDir, resolveGlobalDataDir, resolveGlobalDbPath,
  resolveWorkspaceDataDir, resolveWorkspaceDbPath,
  ensureWorkspaceDataDir, ensureGlobalDataDir, resolvePaths,
} from '../../lib/host/core/paths.js';

test('ctx.profileContext.dir wins over env', () => {
  const dir = resolveProfileDir({ profileContext: { dir: '/tmp/profile-a' } }, { DSH_PROFILE_DIR: '/tmp/env-profile', DSH_HOME: '/tmp/home' }, '/tmp/user');
  assert.equal(dir, '/tmp/profile-a');
});

test('env fallback order: DSH_PROFILE_DIR -> DSH_HOME -> ~/.dsh', () => {
  assert.equal(resolveProfileDir(undefined, { DSH_PROFILE_DIR: '/tmp/p', DSH_HOME: '/tmp/h' }, '/tmp/u'), '/tmp/p');
  assert.equal(resolveProfileDir(undefined, { DSH_HOME: '/tmp/h' }, '/tmp/u'), '/tmp/h');
  assert.equal(resolveProfileDir(undefined, {}, '/tmp/u'), '/tmp/u/.dsh');
});

test('global paths are profile scoped', () => {
  const ctx = { profileContext: { dir: '/tmp/profile-a' } };
  assert.equal(resolveGlobalDataDir(ctx), '/tmp/profile-a/.piline');
  assert.equal(resolveGlobalDbPath(ctx), '/tmp/profile-a/.piline/db/global.db');
});

test('workspace paths are under .piline', () => {
  const root = '/tmp/ws-a';
  assert.equal(resolveWorkspaceDataDir(root), '/tmp/ws-a/.piline');
  assert.equal(resolveWorkspaceDbPath(root), '/tmp/ws-a/.piline/db/piline.db');
  assert.deepEqual(resolvePaths({ profileContext: { dir: '/tmp/p' } }, root), {
    profileDir: '/tmp/p',
    globalDataDir: '/tmp/p/.piline',
    globalDb: '/tmp/p/.piline/db/global.db',
    workspaceDataDir: '/tmp/ws-a/.piline',
    workspaceDb: '/tmp/ws-a/.piline/db/piline.db',
  });
});

test('ensureWorkspaceDataDir writes the .piline .gitignore', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-paths-'));
  try {
    const dir = ensureWorkspaceDataDir(root);
    assert.equal(dir, join(resolve(root), '.piline'));
    assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), '*\n!.gitignore\n!binding.json\n!config/\n!config/**\n');
    writeFileSync(join(dir, '.gitignore'), 'custom\n');
    ensureWorkspaceDataDir(root);
    assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), 'custom\n');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('ensureGlobalDataDir creates only the profile data dir', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-global-'));
  try {
    const dir = ensureGlobalDataDir({ profileContext: { dir: root } });
    assert.equal(dir, join(resolve(root), '.piline'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('missing workspace root is rejected', () => {
  assert.throws(() => resolveWorkspaceDataDir(''), /workspaceRoot is required/);
});
