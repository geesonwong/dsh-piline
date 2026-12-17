/* piline_note（Task Note 的 Agent 入口）：注册形态 + 与 Host 校验的复用关系。
   2026-12-08 Geeson：Task Note 必须做成 Tool 给 Agent 用；不记录作者/时间。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-note-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}

test('agentNote rejects a session that is not bound to a task', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    let code = '';
    try { svc.agentNote('unbound-session', { action: 'get' }); } catch (e) { code = e.code || e.message; }
    /* 未绑定的会话在这里会先撞 workspace/session（会话不在本工作区），
       绑定但无 Task 的会话才会撞 actor/*；两者都必须是明确错误而非静默成功。 */
    assert.ok(/actor|task|bound|session/i.test(String(code)), `expected an actor/task/session error, got: ${code}`);
  } finally {
    try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  }
});
