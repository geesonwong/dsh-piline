/* 真人固化（v0.3.0 M2，2026-12-12 Geeson）：真人是全局唯一内置角色。
   覆盖：agent.delete 对 kind='human' 的 Agent 以 agent/human-fixed 拒绝（confirm 前后都不放行）；
   拒绝后库中真人行仍存活、state() 里仍可见；普通 Agent 删除不受影响。
   UI 侧（AgentProfile 真人不渲染删除按钮）由 tests/client/v030-entry-guards.test.mjs 守卫。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-agent-human-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function seedHuman(svc, id = 'the-human') {
  svc.db.prepare(`INSERT INTO agents (id,workspace_id,kind,name,display_name,role) VALUES (?,?,'human',?,?,?)`)
    .run(id, svc.workspaceId, id, id, '真人裁决');
  return id;
}

test('agent.delete 拒绝删除真人（agent/human-fixed），库中行与 state() 可见性保持', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const humanId = seedHuman(svc);
    const inState = () => svc.state('main-1').agents.find((a) => a.id === humanId);
    assert.ok(inState(), 'seeded human is visible in state()');

    // 无 confirm：真人也不进入「请确认」两步流程，直接以固化错误码拒绝
    const e1 = (() => { try { svc.action({ sessionId: 'main-1', type: 'agent.delete', payload: { agentId: humanId } }); } catch (e) { return e; } })();
    assert.equal(e1?.code, 'agent/human-fixed');
    // 带 confirm 同样拒绝
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.delete', payload: { agentId: humanId, confirm: true } }),
      (e) => e.code === 'agent/human-fixed' && e.status === 409, 'human delete refused with agent/human-fixed');
    assert.ok(e1.message.includes('真人是内置角色，不能删除'), 'readable zh message');

    // 库中行仍存活、state() 仍可见
    const row = svc.db.prepare('SELECT deleted_at FROM agents WHERE id=?').get(humanId);
    assert.equal(row.deleted_at, null, 'human row stays alive in db');
    assert.ok(inState(), 'human still visible in state() after the refused delete');

    // 全局 scope 的真人同样拒绝（fake human inserted into global table）
    svc.global.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role) VALUES (?, 'human', 'g-human', 'g-human', '真人裁决')`).run('g-human');
    assert.throws(() => svc.globalAction({ type: 'agent.delete', payload: { agentId: 'g-human', confirm: true } }),
      (e) => e.code === 'agent/human-fixed', 'global human delete refused too');
  } finally { close(svc, root); }
});

test('agent.delete 对普通 Agent 仍可用（真人固化不影响既有删除链路）', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const plainId = seedPlain(svc);
    const r = svc.action({ sessionId: 'main-1', type: 'agent.delete', payload: { agentId: plainId, confirm: true } });
    assert.ok(r && !r.confirmationNeeded, 'plain agent delete goes through');
    assert.ok(svc.db.prepare('SELECT deleted_at FROM agents WHERE id=?').get(plainId).deleted_at, 'plain agent soft-deleted');
    function seedPlain(s) {
      const id = 'plain-agent';
      s.db.prepare(`INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES (?,?,'agent',?,?)`).run(id, s.workspaceId, id, id);
      return id;
    }
  } finally { close(svc, root); }
});
