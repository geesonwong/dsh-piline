// RP R3 (runtime-protocol-v1.md §4 consult, §7.3 routing, dispatcher lazy
// expiry): over the REAL PilineService + fake DSH transport, following
// tests/rp-r1/rp-r2 style.
//   1. Legal consult: pending row, correct target_session_id, consult.incoming
//      dispatch, and NO change to nodes / node_runs / tasks state.
//   2. Cross-task target is refused (target keys resolve only inside the
//      caller's own task).
//   3. Target without a completed attempt is refused.
//   4. Closed routed instance → status=unroutable + node.needsInstance to L1,
//      no consult.incoming.
//   5. Routed session replies → replied + consult.answered to the asker;
//      second reply conflicts; a non-routed session is refused.
//   6. Dispatcher tick expires overdue pending asks (ask.expired to L0).

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { createDispatcher } from '../../lib/host/dispatch.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-rp3-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
  let n = 0;
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        n += 1;
        return { childId: `child-${n}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

/* start → n1 (l1_owner) → n2 (developer) → end. Both nodes get completed
   attempts by the L1 itself, so consults route to the L1 session. */
function publishGraph(svc, name) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '定义' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '实现' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

async function start(svc, title, graph) {
  const run = await svc.runTask({ graphId: (graph || publishGraph(svc, title)).id, title, description: `${title} 正文` }, { id: 'main-1' });
  /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
  passStartNode(svc, run.l1SessionId, run.taskId);
  assert.equal(run.l1Pending, false);
  const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=?').all(run.taskId);
    /* E2E-5: the developer L2 (bound to a live session) claims/completes n2. */
    const l2i = svc.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId);
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'dev1', parentSessionId: run.l1SessionId, agentId: l2i.agent_id, agentInstanceId: l2i.id, nodeId: nodes.find(nd => nd.template_node_key === 'n2').id });
    svc.db.prepare("UPDATE agent_sessions SET session_id='dev1' WHERE id=?").run(l2i.id);
    return {
      run, l1: run.l1SessionId, l2i,
      n1: nodes.find(nd => nd.template_node_key === 'n1'),
      n2: nodes.find(nd => nd.template_node_key === 'n2'),
      completeN2: () => {
        // n1 completes first so n2 becomes ready (flow dependency), then n2.
        svc.claimNode(run.l1SessionId, { nodeId: nodes.find(nd => nd.template_node_key === 'n1').id });
        svc.completeNode(run.l1SessionId, { nodeId: nodes.find(nd => nd.template_node_key === 'n1').id, evidence: 'n1 done' });
        svc.claimNode('dev1', { nodeId: nodes.find(nd => nd.template_node_key === 'n2').id });
        svc.completeNode('dev1', { nodeId: nodes.find(nd => nd.template_node_key === 'n2').id, evidence: 'n2 done' });
      },
    };
}

const consultRow = (svc, id) => svc.db.prepare('SELECT *, node_id from_node_id, actor_session_id from_session_id FROM task_requests WHERE kind=\'consult\' AND id=?').get(id);

test('legal consult: pending row, routed session, consult.incoming queued, zero state change', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const g = publishGraph(svc, '询问合法流');
    const a = await start(svc, '询问合法', g);
    a.completeN2();
    const before = {
      nodes: svc.db.prepare('SELECT id,status,is_ready,blocked_reason FROM nodes WHERE task_id=? ORDER BY id').all(a.run.taskId),
      runs: svc.db.prepare('SELECT id,status,iteration,result_json FROM node_runs ORDER BY id').all(),
      tasks: svc.db.prepare('SELECT id,status,revision,outcome FROM tasks WHERE id=?').all(a.run.taskId),
    };
    const result = svc.consult(a.l1, { title: '问一句', targetNodeKey: 'n2', question: '实现里登录失败有没有锁定？', note: '验收要点' });
    assert.equal(result.status, 'pending');
    const m = consultRow(svc, result.messageId);
    assert.equal(m.status, 'pending');
    assert.equal(m.target_node_id, a.n2.id);
    const routed = svc.db.prepare('SELECT id,session_id FROM agent_sessions WHERE id=?').get(
      svc.db.prepare("SELECT session_id FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(a.n2.id).session_id);
    assert.equal(m.target_session_id, routed.id, 'v0.4 M4：target_session_id 指向会话行');
    assert.equal(m.target_runtime_session_id, routed.session_id, 'DSH 会话 id 存 target_runtime_session_id');
    assert.ok(m.body.includes('实现里登录失败有没有锁定'));
    const incoming = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='consult.incoming' AND state='pending'").all(a.run.taskId);
    assert.equal(incoming.length, 1);
    assert.equal(JSON.parse(incoming[0].payload_json).messageId, result.messageId);
    assert.equal(JSON.parse(incoming[0].payload_json).targetNodeName, '实现');
    const after = {
      nodes: svc.db.prepare('SELECT id,status,is_ready,blocked_reason FROM nodes WHERE task_id=? ORDER BY id').all(a.run.taskId),
      runs: svc.db.prepare('SELECT id,status,iteration,result_json FROM node_runs ORDER BY id').all(),
      tasks: svc.db.prepare('SELECT id,status,revision,outcome FROM tasks WHERE id=?').all(a.run.taskId),
    };
    assert.deepEqual(after.nodes, before.nodes, 'nodes untouched');
    assert.deepEqual(after.runs, before.runs, 'node_runs untouched');
    assert.deepEqual(after.tasks, before.tasks, 'tasks untouched (no revision bump)');
    // Second open consult to the same target from the same asker is refused.
    assert.throws(() => svc.consult(a.l1, { title: '问一句', targetNodeKey: 'n2', question: '再问一次' }), /unanswered|open/);
  } finally { close(svc, root); }
});

test('cross-task target is refused: keys resolve only inside the caller task', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    // Task A runs a graph whose version has NO node 'solo'; task B's graph has it.
    const a = await start(svc, '任务甲');
    const created = svc.action({ type: 'graph.create', payload: { name: '异图' } });
    const g2 = created.graphs.find(x => x.name === '异图');
    svc.action({ type: 'graph.save', payload: {
      versionId: g2.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'solo', name: '独节点', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'x' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'solo' }, { fromKey: 'solo', toKey: 'end' }],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: g2.versionId } });
    await svc.runTask({ graphId: g2.id, title: '任务乙', description: '任务乙正文' }, { id: 'main-1' });
    assert.throws(() => svc.consult(a.l1, { title: '问一句', targetNodeKey: 'solo', question: '跨任务问一句' }), /not found in this task|consult\/target/);
    assert.equal(svc.db.prepare('SELECT count(*) n FROM task_requests WHERE kind=\'consult\'').get().n, 0);
  } finally { close(svc, root); }
});

test('target without a completed attempt is refused', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const a = await start(svc, '无产出拒绝');
    assert.throws(() => svc.consult(a.l1, { title: '问一句', targetNodeKey: 'n2', question: '还没产出就问' }), /completed/i);
    assert.equal(svc.db.prepare('SELECT count(*) n FROM task_requests WHERE kind=\'consult\'').get().n, 0);
  } finally { close(svc, root); }
});

test('closed routed instance: unroutable is returned to the asker, L1 is not woken, no consult.incoming', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const a = await start(svc, '路由失败');
    a.completeN2();
    // Close the instance that actually ran the target node (completeN2 ran as
    // the L1, so the completed run belongs to the L1 instance).
    const runnerId = svc.db.prepare("SELECT session_id FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(a.n2.id).session_id;
    svc.db.prepare("UPDATE agent_sessions SET status='closed' WHERE id=?").run(runnerId);
    const result = svc.consult(a.l1, { title: '问一句', targetNodeKey: 'n2', question: '实例没了怎么问' });
    assert.equal(result.status, 'unroutable');
    const m = consultRow(svc, result.messageId);
    assert.equal(m.status, 'unroutable');
    assert.equal(m.target_session_id, null);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='consult.incoming'").get(a.run.taskId).n, 0);
    /* v0.4.0 消息机制：路由失败不再叫醒 L1 去「重新派生」——执行者没有在线会话时，引擎的巡检会自己代为派生。 */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='node.needsInstance'").get(a.run.taskId).n, 0, 'the L1 is not woken to re-derive');
    assert.equal(result.status, 'unroutable', 'the asker is told the consult could not be routed');
  } finally { close(svc, root); }
});

test('reply flow: routed session answers, consult.answered queued; double reply 409; outsider 403', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const a = await start(svc, '回复流');
    a.completeN2();
    const result = svc.consult(a.l1, { title: '问一句', targetNodeKey: 'n2', question: '锁定了没有？' });
    // An outsider (a session bound elsewhere) may not answer.
    svc.bindTaskSession({ taskId: a.run.taskId, role: 'L2', sessionId: 'outsider', parentSessionId: a.l1, agentId: null, nodeId: a.n1.id });
    assert.throws(() => svc.consultReply('outsider', { messageId: result.messageId, reply: '我不是被路由的人' }), /routed|403|Only/i);
    const r = svc.consultReply('dev1', { messageId: result.messageId, reply: '已有失败锁定，见 tests/...' });
    assert.equal(r.status, 'replied');
    const m = consultRow(svc, result.messageId);
    assert.equal(m.status, 'replied');
    assert.equal(m.reply_text, '已有失败锁定，见 tests/...');
    assert.ok(m.replied_at);
    const answered = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='consult.answered' AND state='pending'").all(a.run.taskId);
    assert.equal(answered.length, 1);
    assert.equal(JSON.parse(answered[0].payload_json).reply, '已有失败锁定，见 tests/...');
    assert.throws(() => svc.consultReply(a.l1, { messageId: result.messageId, reply: '再答一次' }), /replied|already/i);
    const got = svc.consultGet(a.l1, { messageId: result.messageId });
    assert.equal(got.consults.length, 1);
    assert.equal(got.consults[0].status, 'replied');
    assert.equal(got.consults[0].reply, '已有失败锁定，见 tests/...');
  } finally { close(svc, root); }
});

test('dispatcher tick lazily expires overdue pending asks and queues ask.expired', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '过期扫描');
    const created = await svc.askUser(l1, { question: '会不会过期？', options: ['继续'] });
    assert.equal(askRow2(svc, created.messageId).status, 'pending');
    svc.db.prepare('UPDATE task_requests SET timeout_at=? WHERE kind=\'ask\' AND id=?').run(Date.now() - 1000, created.messageId);
    const dispatcher = createDispatcher(svc);
    await dispatcher.sweep();
    assert.equal(askRow2(svc, created.messageId).status, 'expired');
    /* E2E-2: the L0-facing expiry surfaces as an escalate notice, not a dead dispatch. */
    const notice = svc.db.prepare("SELECT * FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(notice, 'escalate notice written');
    assert.ok(notice.title.includes('已超时未答'));
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_role='L0'").get(run.taskId).n, 0, 'no dead L0 dispatch');
    // Idempotent: a second sweep does nothing.
    await dispatcher.sweep();
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate'").get(run.taskId).n, 1);
  } finally { close(svc, root); }
});

function askRow2(svc, id) { return svc.db.prepare('SELECT * FROM task_requests WHERE kind=\'ask\' AND id=?').get(id); }
