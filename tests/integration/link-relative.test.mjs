import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';

test('link.open 相对路径：工作区内走宿主；工作区外走系统；缺工作区根被拒', async () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-rel-'));
  const ws = join(root, 'ws'); mkdirSync(join(ws, 'docs'), { recursive: true }); writeFileSync(join(root, 'outside.txt'), 'x');
  writeFileSync(join(ws, 'docs', 'README.md'), 'x');
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  const svc = newTestService(ctx, {}, {});
  try {
    const inWs = await svc.globalAction({ type: 'link.open', payload: { kind: 'file', path: 'docs/README.md', workspacePath: ws } });
    assert.equal(inWs.channel, 'dsh'); assert.ok(inWs.path.startsWith(ws));
    const out = await svc.globalAction({ type: 'link.open', payload: { kind: 'file', path: '../outside.txt', workspacePath: ws } });
    assert.equal(out.channel, 'system');
    assert.throws(() => svc.globalAction({ type: 'link.open', payload: { kind: 'file', path: 'docs/x.md', workspacePath: '' } }), /workspacePath|相对路径/);
    assert.throws(() => svc.globalAction({ type: 'link.open', payload: { kind: 'file', path: 'docs/none.md', workspacePath: ws } }), /文件不存在/);
  } finally { try { svc.close(); } catch {} rmSync(root, { recursive: true, force: true }); }
});
