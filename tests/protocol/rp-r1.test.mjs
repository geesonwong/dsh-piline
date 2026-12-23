// RP R1 (runtime-protocol-v1.md §13 R1): four behaviors over the REAL
// PilineService + a fake DSH subagent transport, following the
// node-runtime/e2e-flow test style.
//   1. Attempt model: every claim opens a NEW node_runs row (iteration max+1).
//   2. piline_node_complete verdict='reject' = rework (failed run, target
//      ready, edge counter +1, node.rework dispatch to L1).
//   3. Reject without a rework edge is refused, state unchanged.
//   4. Reject past max_iterations fails the run, blocks the task, notifies L0.
//   5. Termination notifies every live instance once; re-terminate dedupes.
//   6. Human gate operations write events with actor_kind='human' and a
//      non-empty actor_session.

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-rp-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
  const calls = { activations: 0 };
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations += 1;
        return { childId: `child-${calls.activations}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

/* start → n1 (l1_owner) → n2 (agent, developer) → end, with a rework edge
   n2 → n1 (maxIterations configurable via reworkMax). */
function publishReworkGraph(svc, { reworkMax = 1 } = {}) {
  const created = svc.action({ type: 'graph.create', payload: { name: 'RP打回流' } });
  const graph = created.graphs.find(g => g.name === 'RP打回流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '方案定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '定义方案' },
      { key: 'n2', name: '验收实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '实现并自测' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [
      { fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' },
      { fromKey: 'n2', toKey: 'n1', kind: 'rework', guardJson: '{"on":"reject"}', maxIterations: reworkMax },
    ],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

function bindL2(svc, taskId, l1Session, node) {
  svc.bindTaskSession({ taskId, role: 'L2', sessionId: 'dev1', parentSessionId: l1Session, nodeId: node.id, agentId: 'test_dev' });
  return 'dev1';
}

const consultRowHelper = null;

async function startTaskOn(svc, graph, title) {
  const run = await svc.runTask({ graphId: graph.id, title, description: `${title} 正文` }, { id: 'main-1' });
  assert.equal(run.l1Pending, false);
  /* 2026-12-08：开始节点由任务负责人执行；业务节点在 S 完成之后才就绪。 */
  passStartNode(svc, run.l1SessionId, run.taskId);
  const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
  return { run, l1: run.l1SessionId, n1: nodes.find(n => n.template_node_key === 'n1'), n2: nodes.find(n => n.template_node_key === 'n2') };
}

const runsOf = (svc, nodeId) => svc.db.prepare('SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration').all(nodeId);

test('attempt model: two claims on the same node open two node_runs rows, iterations 1 and 2, snapshots kept', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishReworkGraph(svc);
    const { run, l1, n1 } = await startTaskOn(svc, graph, '尝试模型');

    svc.claimNode(l1, { nodeId: n1.id });
    let runs = runsOf(svc, n1.id);
    assert.equal(runs.length, 1);
    assert.equal(runs[0].iteration, 1);
    assert.equal(runs[0].status, 'running');
    assert.ok(runs[0].prompt_snapshot.length > 0, 'prompt snapshot captured');
    assert.ok(JSON.parse(runs[0].skills_snapshot).length >= 0);
    const firstPrompt = runs[0].prompt_snapshot;

    svc.claimNode(l1, { nodeId: n1.id });
    runs = runsOf(svc, n1.id);
    assert.equal(runs.length, 2, 'a second claim never reuses the old row');
    assert.deepEqual(runs.map(r => r.iteration), [1, 2]);
    assert.equal(runs[0].prompt_snapshot, firstPrompt, 'row 1 snapshot untouched');
    assert.equal(runs[1].status, 'running', 'row 2 is the live attempt');
    assert.equal(run.taskId ? 0 : 1, 0);
  } finally { close(svc, root); }
});

test('reject: current run failed with the verdict, target node ready with its rework reason, edge +1', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishReworkGraph(svc);
    const { run, l1, n1, n2 } = await startTaskOn(svc, graph, '合法打回');
    const dev1 = bindL2(svc, run.taskId, l1, n2);
    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: '方案 v1 已写入 notes/' });
    svc.claimNode(dev1, { nodeId: n2.id });
    const result = svc.completeNode(dev1, {
      nodeId: n2.id, evidence: '实现自测记录',
      verdict: 'reject', reason: '缺登录失败锁定策略', targetNodeKey: 'n1',
    });
    assert.equal(result.rejected, true);

    const failed = runsOf(svc, n2.id).find(r => r.iteration === 1);
    assert.equal(failed.status, 'failed');
    const verdictJson = JSON.parse(failed.result_json);
    assert.equal(verdictJson.verdict, 'reject');
    assert.equal(verdictJson.reason, '缺登录失败锁定策略');
    assert.ok(verdictJson.by, 'reject result carries the caller identity');

    const n1Row = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(n1.id);
    assert.equal(n1Row.status, 'not_started', 'target node back to ready');
    assert.equal(n1Row.is_ready, 1);
    const edge = svc.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(run.taskId, n2.id, n1.id);
    assert.equal(edge.current_iterations, 1);

    /* v0.4.0 消息机制：不再有 node.rework 给 L1；原因跟着被打回环节自己的 node.ready 走。 */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='node.rework'").get(run.taskId).n, 0, 'no node.rework dispatch');
    const ready = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' AND state IN ('pending','sent') ORDER BY rowid DESC LIMIT 1").get(run.taskId, n1.id);
    const payload = JSON.parse(ready.payload_json);
    assert.equal(payload.rework?.reworkReason, '缺登录失败锁定策略', 'the re-executing agent sees why it was sent back');
    assert.equal(payload.rework?.reworkIteration, 1);
    assert.equal(payload.nodeName, '方案定义');
    assert.equal(ready.target_session_id, svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(n1.assignee_session_id)?.session_id, 'the rework dispatch goes to whoever owns the target node (the worker path), never to a relay');
    const n2Row = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(n2.id);
    assert.equal(n2Row.status, 'not_started', 'rejecting node waits for the target to finish again');
  } finally { close(svc, root); }
});

test('reject to a node without a rework edge: refused, nothing changed', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishReworkGraph(svc);
    const { run, l1, n1 } = await startTaskOn(svc, graph, '非法打回');
    svc.claimNode(l1, { nodeId: n1.id });
    assert.throws(() => svc.completeNode(l1, {
      nodeId: n1.id, evidence: 'x', verdict: 'reject', reason: '想打回', targetNodeKey: 'n2',
    }), /rework|边/);
    const node = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(n1.id);
    assert.equal(node.status, 'running', 'state unchanged');
    const edges = svc.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND kind='rework'").all(run.taskId);
    assert.equal(edges.every(e => e.current_iterations === 0), true, 'no counter moved');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='node.rework'").get(run.taskId).n, 0);
    assert.equal(runsOf(svc, n1.id).every(r => r.status === 'running'), true, 'no run marked failed');
  } finally { close(svc, root); }
});

test('reject cannot borrow another node rework edge: C to B without a drawn C-B edge is refused, nothing changes', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    // start -> A -> B -> C -> end, with a rework edge A -> B only.
    const created = svc.action({ type: 'graph.create', payload: { name: '借边流' } });
    const graph = created.graphs.find(g => g.name === '借边流');
    svc.action({ type: 'graph.save', payload: {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'a', name: 'A', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'A' },
        { key: 'b', name: 'B', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'B' },
        { key: 'c', name: 'C', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'C' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [
        { fromKey: 'start', toKey: 'a' }, { fromKey: 'a', toKey: 'b' }, { fromKey: 'b', toKey: 'c' }, { fromKey: 'c', toKey: 'end' },
        { fromKey: 'a', toKey: 'b', kind: 'rework', guardJson: '{"on":"reject"}', maxIterations: 2 },
      ],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
    const run = await svc.runTask({ graphId: graph.id, title: '借边任务', description: '借边任务正文' }, { id: 'main-1' });
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const byKey = k => nodes.find(n => n.template_node_key === k);
    svc.claimNode(l1, { nodeId: byKey('a').id });
    svc.completeNode(l1, { nodeId: byKey('a').id, evidence: 'A done' });
    const devB = 'dev-b';
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: devB, parentSessionId: l1, nodeId: byKey('b').id, agentId: 'test_dev' });
    svc.claimNode(devB, { nodeId: byKey('b').id });
    svc.completeNode(devB, { nodeId: byKey('b').id, evidence: 'B done' });
    const devC = 'dev-c';
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: devC, parentSessionId: l1, nodeId: byKey('c').id, agentId: 'test_dev' });
    // C is claimed (lease held) but NOT completed: completing it would finish
    // the task (C is the last node before End), and a closed task would mask
    // the rework/edge error with task/closed.
    svc.claimNode(devC, { nodeId: byKey('c').id });

    const before = {
      nodes: svc.db.prepare('SELECT id,status,is_ready,blocked_reason FROM nodes WHERE task_id=? ORDER BY id').all(run.taskId),
      edges: svc.db.prepare('SELECT id,current_iterations FROM node_edges WHERE task_id=? ORDER BY id').all(run.taskId),
      runs: svc.db.prepare('SELECT id,status,result_json FROM node_runs ORDER BY id').all(),
      dispatches: svc.db.prepare("SELECT id,type,state FROM dispatches WHERE task_id=? ORDER BY id").all(run.taskId),
    };

    // C has NO drawn rework edge to B (only A does): borrowing must be refused.
    assert.throws(() => svc.completeNode(devC, {
      nodeId: byKey('c').id, evidence: 'x', verdict: 'reject', reason: '借边打回', targetNodeKey: 'b',
    }), /rework|边/);

    const after = {
      nodes: svc.db.prepare('SELECT id,status,is_ready,blocked_reason FROM nodes WHERE task_id=? ORDER BY id').all(run.taskId),
      edges: svc.db.prepare('SELECT id,current_iterations FROM node_edges WHERE task_id=? ORDER BY id').all(run.taskId),
      runs: svc.db.prepare('SELECT id,status,result_json FROM node_runs ORDER BY id').all(),
      dispatches: svc.db.prepare("SELECT id,type,state FROM dispatches WHERE task_id=? ORDER BY id").all(run.taskId),
    };
    assert.deepEqual(after, before, 'nodes/edges/runs/dispatches all untouched');
  } finally { close(svc, root); }
});

test('reject past max_iterations: run failed, node blocked, task state untouched (D14), L0 notified once', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishReworkGraph(svc, { reworkMax: 1 });
    const { run, l1, n1, n2 } = await startTaskOn(svc, graph, '超限打回');
    const dev1 = bindL2(svc, run.taskId, l1, n2);
    // First rework consumes the single allowed iteration.
    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: '方案 v1' });
    svc.claimNode(dev1, { nodeId: n2.id });
    svc.completeNode(dev1, { nodeId: n2.id, evidence: 'v1', verdict: 'reject', reason: 'r1', targetNodeKey: 'n1' });
    // Redo the target so n2 becomes claimable again.
    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: '方案 v2' });
    svc.claimNode(dev1, { nodeId: n2.id });
    const result = svc.completeNode(dev1, { nodeId: n2.id, evidence: 'v2', verdict: 'reject', reason: 'r2', targetNodeKey: 'n1' });
    assert.equal(result.blocked, true);

    const failed = runsOf(svc, n2.id).find(r => r.iteration === 2);
    assert.equal(failed.status, 'failed');
    assert.equal(JSON.parse(failed.result_json).verdict, 'reject');
    const task = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(run.taskId);
    assert.equal(task.status, 'running', '打回超限不再改任务状态（D14）');
    assert.equal(task.status_reason, null, '不再写 status_reason 锁定任务');
    const n2After = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(n2.id);
    assert.equal(n2After.blocked_reason, 'failed', 'node blocked_reason uses the allowed vocabulary');
    const rejectEvent = svc.db.prepare("SELECT payload_json FROM task_events WHERE task_id=? AND node_id=? AND type='node.reject' ORDER BY created_at DESC, rowid DESC LIMIT 1").get(run.taskId, n2.id);
    assert.equal(JSON.parse(rejectEvent.payload_json).limitExceeded, true, 'M3 可识别的打回超限事件');
    /* E2E-2: the L0-facing notice is an escalate message, not a dead dispatch. */
    const notice = svc.db.prepare("SELECT * FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(notice, 'escalate notice written');
    assert.ok(notice.title.includes('打回超限'));
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_role='L0'").get(run.taskId).n, 0, 'no dead L0 dispatch');
    const edge = svc.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='rework'").get(run.taskId, n2.id);
    assert.equal(edge.current_iterations, 1, 'the over-limit reject does not bump the counter');
  } finally { close(svc, root); }
});

test('terminate: one task.terminated per live instance; re-terminate adds none', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishReworkGraph(svc);
    const { run, l1 } = await startTaskOn(svc, graph, '终止通知');
    // Bring a second live instance (the pre-created developer L2) online.
    const l2Instance = svc.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId);
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'l2-live', parentSessionId: l1, agentId: l2Instance.agent_id, agentInstanceId: l2Instance.id });
    svc.db.prepare("UPDATE agent_sessions SET session_id='l2-live', status='running' WHERE id=?").run(l2Instance.id);

    svc.terminateTask({ taskId: run.taskId, actorSession: 'main-1', actorKind: 'human' });
    let notices = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='task.terminated'").all(run.taskId);
    assert.equal(notices.length, 2, 'L1 + live L2 each get one notice');
    assert.deepEqual(notices.map(n => n.target_session_id).sort(), ['l2-live', l1].sort());
    for (const n of notices) {
      const payload = JSON.parse(n.payload_json);
      assert.equal(payload.taskTitle, '终止通知');
      assert.equal(payload.terminatedBy, 'user');
      assert.equal(n.actor_session, 'main-1', 'termination dispatch carries the initiating session');
    }

    svc.terminateTask({ taskId: run.taskId, actorSession: 'main-1', actorKind: 'human' });
    notices = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='task.terminated'").all(run.taskId);
    assert.equal(notices.length, 2, 're-terminating a closed task never re-enqueues');
    const task = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(run.taskId);
    assert.equal(task.status, 'terminated');
  } finally { close(svc, root); }
});

test('human gate operations leave events with actor_kind=human and a non-empty actor_session', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    // approve + rework through the gate on a graph with a human node.
    const created = svc.action({ type: 'graph.create', payload: { name: '人工闸门留痕' } });
    const graph = created.graphs.find(g => g.name === '人工闸门留痕');
    svc.action({ type: 'graph.save', payload: {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '方案', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '方案' },
        { key: 'h', name: '人审', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [
        { fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'h' }, { fromKey: 'h', toKey: 'end' },
        { fromKey: 'h', toKey: 'n1', kind: 'rework', guardJson: '{"on":"reject"}', maxIterations: 2 },
      ],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });

    // approve on task A; rework on task B (approve would finish the task).
    const a = await startTaskOn(svc, graph, '留痕通过');
    const hA = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='h'").get(a.run.taskId);
    svc.claimNode(a.l1, { nodeId: a.n1.id });
    svc.completeNode(a.l1, { nodeId: a.n1.id, evidence: '方案就绪' });
    svc.applyHumanGate({ taskId: a.run.taskId, nodeId: hA.id, verdict: 'approve', sessionId: 'ui-session-1' });
    let ev = svc.db.prepare("SELECT * FROM task_events WHERE task_id=? AND type='node.complete' ORDER BY created_at DESC LIMIT 1").get(a.run.taskId);
    assert.equal(ev.actor_kind, 'human');
    assert.equal(ev.actor_session, 'ui-session-1');

    // rework verdict: n1 goes back, the gate event is attributed too.
    const b = await startTaskOn(svc, graph, '留痕打回');
    const hB = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='h'").get(b.run.taskId);
    svc.claimNode(b.l1, { nodeId: b.n1.id });
    svc.completeNode(b.l1, { nodeId: b.n1.id, evidence: '方案 v2' });
    svc.applyHumanGate({ taskId: b.run.taskId, nodeId: hB.id, verdict: 'rework', sessionId: 'ui-session-1', note: '范围写窄了' });
    ev = svc.db.prepare("SELECT * FROM task_events WHERE task_id=? AND type='task.rework' ORDER BY created_at DESC LIMIT 1").get(b.run.taskId);
    assert.equal(ev.actor_kind, 'human');
    assert.ok(ev.actor_session, 'rework event carries the operator session');

    // abort verdict on task C: task.terminate attributed as well.
    const run2 = await svc.runTask({ graphId: graph.id, title: '留痕终止', description: '留痕终止正文' }, { id: 'main-1' });
    svc.applyHumanGate({ taskId: run2.taskId, nodeId: svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND kind='human'").get(run2.taskId).id, verdict: 'abort', sessionId: 'ui-session-2' });
    ev = svc.db.prepare("SELECT * FROM task_events WHERE task_id=? AND type='task.terminate'").get(run2.taskId);
    assert.equal(ev.actor_kind, 'human');
    assert.equal(ev.actor_session, 'ui-session-2');
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run2.taskId).status, 'terminated');
  } finally { close(svc, root); }
});
