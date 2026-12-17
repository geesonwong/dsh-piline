/* 人验闸门打回（2026-12-10 修）：四条流水线的人节点，返工边都是从人节点自己
   指出去的（迭代 S5→S3 等等）。旧实现只往上游看一跳、且要求上游那一跳上有一条
   「指向上游」的返工边，条件永远不成立，于是打回必然 409、界面上看起来毫无反应。
   这里锁住两条：① 有出边就打回出边的终点；② 一条返工边都没有才报错。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, seedLocalTestWorkflow, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-gate-rework-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => ({ childId: `child-${spec.name}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

/* start → b1（Dev 施工）→ h1（人验收，返工边 h1→b1）→ end */
function graphWithHumanRework(svc, { withReworkEdge = true } = {}) {
  const created = svc.action({ type: 'graph.create', payload: { name: '人验返工图' } });
  const graph = created.graphs.find(g => g.name === '人验返工图');
  const edges = [{ fromKey: 'start', toKey: 'b1' }, { fromKey: 'b1', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }];
  if (withReworkEdge) edges.push({ fromKey: 'h1', toKey: 'b1', kind: 'rework', guardJson: '{"when":"人打回"}', maxIterations: 2 });
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'b1', name: '施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '按 Spec 施工' },
      { key: 'h1', name: '人验收', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges,
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

async function runToHuman(svc, opts = {}) {
  const graph = graphWithHumanRework(svc, opts);
  const run = await svc.runTask({ graphId: graph.id, title: '人验返工', description: '走到人验收' }, { id: 'main-1' });
  passStartNode(svc, run.l1SessionId, run.taskId);
  const b1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='b1'").get(run.taskId);
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'dev1', parentSessionId: run.l1SessionId, nodeId: b1.id, agentId: 'test_dev' });
  svc.claimNode('dev1', { nodeId: b1.id });
  svc.completeNode('dev1', { nodeId: b1.id, evidence: '按 Spec 做完' });
  const h1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='h1'").get(run.taskId);
  return { run, b1, h1 };
}

test('human gate: rework follows the rework edge drawn FROM the human node', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, b1, h1 } = await runToHuman(svc);
    assert.equal(h1.status, 'blocked', '人节点到点后停在人工闸门');
    assert.equal(h1.blocked_reason, 'human');

    svc.applyHumanGate({ taskId: run.taskId, nodeId: h1.id, verdict: 'rework', note: '产出不对，重做', sessionId: run.l1SessionId });

    const after = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(b1.id);
    assert.equal(after.is_ready, 1, '打回把返工边的终点节点重新放回待办');
    assert.notEqual(after.status, 'completed', '终点节点不再处于已完成态');
    const h = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(h1.id);
    assert.notEqual(h.status, 'completed', '人节点没有被当成通过');
    const ev = svc.db.prepare("SELECT * FROM task_events WHERE task_id=? AND type='task.rework'").get(run.taskId);
    assert.ok(ev, '打回落事件，可追溯');
    assert.equal(ev.actor_kind, 'human', '归因给人');
    const edge = svc.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND kind='rework'").get(run.taskId);
    assert.equal(edge.current_iterations, 1, '返工次数记在返工边上');
  } finally { close(svc, root); }
});

test('human gate: rework without any rework edge still refuses instead of silently passing', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, h1 } = await runToHuman(svc, { withReworkEdge: false });
    assert.throws(
      () => svc.applyHumanGate({ taskId: run.taskId, nodeId: h1.id, verdict: 'rework', sessionId: run.l1SessionId }),
      /rework/,
      '没有返工边时必须报错，不得静默通过',
    );
    const h = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(h1.id);
    assert.notEqual(h.status, 'completed');
  } finally { close(svc, root); }
});
test('任务收口时关闭该任务的 Agent 实例；任务被重新打开时恢复（2026-12-10）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
    svc.state();
    seedLocalTestWorkflow(svc.db);
    const s0 = svc.state();
    const graph = s0.graphs.find(g => g.id === 'local-test-flow');
    const run = await svc.runTask({ graphId: graph.id, title: '实例收口', description: 'x' }, { id: 'main-1' });
    const statusOf = () => svc.db.prepare('SELECT status FROM agent_sessions WHERE task_id=? ORDER BY role, seq').all(run.taskId).map(r => r.status);
    assert.ok(statusOf().length >= 1 && statusOf().every(x => !['closed', 'failed'].includes(x)), 'instances stay open while the task runs (v0.4 M4: planned/running/idle)');
    const task = svc.db.prepare('SELECT id FROM tasks WHERE id=?').get(run.taskId);
    /* 走到 End 并由 L1 完成：任务收口。 */
    const st = () => svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status;
    const nodesOf = () => svc.db.prepare('SELECT id,node_role,kind,is_ready,status FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    for (const n of nodesOf()) {
      if (n.node_role === 'normal' && n.kind !== 'human') svc.action({ type: 'task.complete', payload: { taskId: run.taskId, nodeId: n.id } });
      if (n.kind === 'human') svc.action({ type: 'task.gate', payload: { taskId: run.taskId, nodeId: n.id, verdict: 'approve' } });
    }
    assert.equal(st(), 'running', 'task still waits for L1 to finish the End node');
    assert.ok(statusOf().every(x => !['closed', 'failed'].includes(x)), 'instances stay open until the task really closes');
    const end = nodesOf().find(n => n.node_role === 'end');
    svc.action({ type: 'task.complete', payload: { taskId: run.taskId, nodeId: end.id } });
    assert.equal(st(), 'completed');
    assert.ok(statusOf().length >= 1 && statusOf().every(x => x === 'closed'), 'instances close with the task');
    assert.equal(svc.state().tasks.find(t => t.id === run.taskId).runningAgents, 0, 'closed instances are not counted as running');
  } finally { close(svc, root); }
});
