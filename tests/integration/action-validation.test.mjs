// T014 S4 参数化用例（C2：ST-14）：47 条写路由——缺必填 / 错类型 → action/invalid；既有合法 payload 不被入口校验误拒。
// 走真实 PilineService（内存/临时 SQLite 夹具）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService } from '../fixtures/seed-fixture.mjs';

const make = () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-act-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
};

const WRITE_CASES = [
  // GLOBAL 写路由（9 条）
  { scope: 'global', type: 'agent.avatar', good: { agentId: 'nope', seed: 'x' }, bad: { agentId: 'nope', seed: 9 }, badKind: true },
  { scope: 'global', type: 'agent.save', good: { agentId: 'nope' }, bad: {} },
  { scope: 'global', type: 'agent.create', good: { name: 'probe_agent' }, bad: {} },
  { scope: 'global', type: 'agent.delete', good: { agentId: 'nope', confirm: true }, bad: { agentId: 5 } },
  { scope: 'global', type: 'graph.create', good: { name: 'probe graph' }, bad: { name: 5 }, badKind: true },
  { scope: 'global', type: 'graph.newDraft', good: { graphId: 'nope' }, bad: {} },
  { scope: 'global', type: 'graph.save', good: { versionId: 'nope' }, bad: {} },
  { scope: 'global', type: 'graph.publish', good: { versionId: 'nope' }, bad: {} },
  { scope: 'global', type: 'graph.archive', good: { graphId: 'nope', confirm: true }, bad: { graphId: 5 } }, // 缺 graphId 走 domain 既有 400（INV-2 文案不变）
  // WORKSPACE 写路由（38 条）
  { scope: 'workspace', type: 'task.create', good: { graphId: 'nope', title: 'probe' }, bad: { title: 'probe' } },
  { scope: 'workspace', type: 'task.run', good: {}, bad: { taskId: 5 }, badKind: true },
  { scope: 'workspace', type: 'task.start', good: { taskId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'task.update', good: { taskId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'task.note.set', good: { taskId: 'nope', patch: { k: 'v' } }, bad: { taskId: 'nope', patch: 'x' }, badKind: true },
  { scope: 'workspace', type: 'file.open', good: { taskId: 'nope', path: 'x' }, bad: { path: 'x' } },
  { scope: 'workspace', type: 'task.columns.set', good: { taskId: 'nope', columns: ['id'] }, bad: { taskId: 'nope', columns: 5 } },
  { scope: 'workspace', type: 'workspace.prompt.save', good: { prompt: 'x' }, bad: { prompt: 5 }, badKind: true }, // prompt='' 合法（清空），故 required=false
  { scope: 'workspace', type: 'skill.save', good: { files: { 'SKILL.md': '---\nname: probe-skill\n---\nbody' } }, bad: { files: 'x' } }, // name 由 SKILL.md 头推导，不要求入参
  { scope: 'workspace', type: 'skill.delete', good: { name: 'probe-skill' }, bad: {} },
  { scope: 'workspace', type: 'config.import', good: {}, bad: { agents: 5 }, badKind: true },
  { scope: 'workspace', type: 'config.export', good: {}, bad: { agents: 5 }, vacuous: true }, // 无入参路由：任意 payload 不触发校验拒绝（判据的空集满足）
  { scope: 'workspace', type: 'workspace.defaultL1Agent.set', good: {}, bad: { agentId: 5 }, badKind: true },
  { scope: 'workspace', type: 'task.archive', good: { taskId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'task.pause', good: { taskId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'task.resume', good: { taskId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'task.gate', good: { taskId: 'nope', verdict: 'approve' }, bad: { verdict: 'approve' } },
  { scope: 'workspace', type: 'ask.answer', good: { messageId: 'nope', answer: 'x' }, bad: { answer: 'x' } },
  { scope: 'workspace', type: 'ask.batchAnswer', good: { batchId: 'nope', answers: [] }, bad: { batchId: 'nope' } },
  { scope: 'workspace', type: 'task.complete', good: { taskId: 'nope', nodeId: 'nope', evidence: 'x' }, bad: { nodeId: 'nope' } },
  { scope: 'workspace', type: 'task.terminate', good: { taskId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'task.rework', good: { taskId: 'nope', nodeId: 'nope' }, bad: { taskId: 'nope' } },
  { scope: 'workspace', type: 'node.resolveBlocked', good: { taskId: 'nope', action: 'resume' }, bad: { action: 'resume' } },
  { scope: 'workspace', type: 'ask.ignore', good: { batchId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'agent.avatar', good: { agentId: 'nope', seed: 'x' }, bad: {} },
  { scope: 'workspace', type: 'agent.save', good: { agentId: 'nope' }, bad: { agentId: 5 }, badKind: true },
  { scope: 'workspace', type: 'agent.create', good: { name: 'probe_agent2' }, bad: {} },
  { scope: 'workspace', type: 'agent.delete', good: { agentId: 'nope', confirm: true }, bad: { agentId: 5 } },
  { scope: 'workspace', type: 'graph.create', good: { name: 'probe graph 2' }, bad: {} },
  { scope: 'workspace', type: 'graph.save', good: { versionId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'graph.newDraft', good: { graphId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'graph.archive', good: { graphId: 'nope', confirm: true }, bad: { graphId: 5 } },
  { scope: 'workspace', type: 'graph.publish', good: { versionId: 'nope' }, bad: {} },
  { scope: 'workspace', type: 'workflow.instantiate', good: { graphId: 'nope' }, bad: { graphId: 5 }, badKind: true },
  { scope: 'workspace', type: 'agent.chat.start', good: { agentId: 'nope' }, bad: { agentId: 5 }, badKind: true },
  { scope: 'workspace', type: 'agent.session.archive', good: { id: 'nope' }, bad: { id: 5 } },
  { scope: 'workspace', type: 'agent.session.unarchive', good: { id: 'nope' }, bad: { id: 5 } },
  { scope: 'workspace', type: 'agent.instantiate', good: { agentId: 'nope' }, bad: { agentId: 5 }, badKind: true },
];

test('ST-14: 写路由 47 条全部有参数化用例（GLOBAL 9 + WORKSPACE 38）', () => {
  assert.equal(WRITE_CASES.length, 47, `写路由用例数 ${WRITE_CASES.length} 应为 47`);
});

for (const [i, c] of WRITE_CASES.entries()) {
  test(`ST-14[${i + 1}/47] ${c.scope}.${c.type}：缺必填/错类型 → action/invalid；合法 payload 不被校验误拒`, async () => {
    const { root, ctx } = make();
    const svc = newTestService(ctx, {});
    try {
      const run = async (payload) => { try { await (c.scope === 'global' ? svc.globalAction({ type: c.type, payload }) : svc.action({ sessionId: 'main-1', type: c.type, payload })); return null; } catch (e) { return e?.code || String(e?.name || 'error'); } };
      const goodCode = await run(c.good);
      assert.notEqual(goodCode, 'action/invalid', `合法 payload 被入口校验误拒: ${JSON.stringify(c.good)}`);
      const badCode = await run(c.bad);
      if (c.vacuous) assert.notEqual(badCode, 'action/invalid', '无入参路由的空 schema 对任意 payload 均放行（业务层自行处理）');
      else assert.equal(badCode, 'action/invalid', `非法 payload 应被入口校验拒，实测 ${badCode}`);
    } finally { try { svc.close(); } catch {} rmSync(root, { recursive: true, force: true }); }
  });
}
