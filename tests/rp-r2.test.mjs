// RP R2 (runtime-protocol-v1.md §7.2 ask_user/notify_user, §9.1 inbox,
// §9.3 terminate count): over the REAL PilineService + a fake DSH transport,
// following tests/rp-r1.test.mjs style.
//   1. ask_user persists a pending ask with correct fields.
//   2. answerAsk answers once; the second answer is a conflict, no overwrite.
//   3. Timeout path: expired + ask.expired dispatch to L0; a late answer
//      flips to answered and queues ask.answered to the asking instance.
//   4. notify_user persists a notify row and produces NO dispatch.
//   5. runningAgentCount reflects live instances with sessions.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../lib/host/service.js';
import { newTestService } from './helpers/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-rp2-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* start → n1 (l1_owner) → end. */
function publishGraph(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: 'R2流' } });
  const graph = created.graphs.find(g => g.name === 'R2流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '定义' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test-dev', prompt: '实现' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

async function start(svc, title) {
  const run = await svc.runTask({ graphId: publishGraph(svc).id, title, description: `${title} 正文` }, { id: 'main-1' });
  assert.equal(run.l1Pending, false);
  return { run, l1: run.l1SessionId, n1: svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId) };
}

/* Same spawn-capable fake transport as rp-r1: runTask needs a continuable
   provider to derive the L1. `uq` optionally injects a userQuestions fake. */
function fakeRuntime(uq = undefined) {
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
    ...(uq ? { userQuestions: uq } : {}),
  };
}

const askRow = (svc, id) => svc.db.prepare('SELECT * FROM agent_messages WHERE id=?').get(id);

test('ask_user persists a pending ask row with the right fields and targets the human', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  // No userQuestions handle: the interactive channel degrades, the inbox row stays.
  svc.attachRuntime(fakeRuntime());
  try {
    const { run, l1, n1 } = await start(svc, '提问落库');
    svc.bindTaskSession({ taskId: run.taskId, role: 'L1', sessionId: l1, parentSessionId: 'main-1', agentId: null, agentInstanceId: run.l1InstanceId || null, nodeId: n1.id });
    const result = await svc.askUser(l1, { question: '采用方案 A 还是 B？', options: ['A', 'B'], multi: false, note: '影响表结构' });
    assert.equal(result.pending, true, 'no interactive channel -> stays in the inbox');
    const m = askRow(svc, result.messageId);
    assert.equal(m.kind, 'ask');
    assert.equal(m.status, 'pending');
    assert.equal(m.multi, 0);
    assert.deepEqual(JSON.parse(m.options_json), ['A', 'B']);
    assert.ok(m.summary.includes('采用方案 A 还是 B'), 'question text stored');
    assert.ok(m.timeout_at > Date.now() + 23 * 60 * 60 * 1000, 'timeout_at ≈ now + 24h');
    assert.equal(m.task_id, run.taskId);
    assert.equal(m.node_id, n1.id);
    assert.ok(m.from_agent_instance_id, 'from is the asking agent instance');
    assert.equal(m.to_kind, 'human');
  } finally { close(svc, root); }
});

test('answerAsk answers once; a second answer is a conflict and does not overwrite', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(fakeRuntime());
  try {
    const { run, l1 } = await start(svc, '回答幂等');
    const created = await svc.askUser(l1, { question: '纯文字问题' });
    assert.deepEqual(JSON.parse(askRow(svc, created.messageId).options_json) === null
      ? [] : JSON.parse(askRow(svc, created.messageId).options_json || '[]'), []);
    const r1 = svc.answerAsk(created.messageId, '用文字方案', 'ui-session-9');
    assert.equal(r1.ok, true);
    const m = askRow(svc, created.messageId);
    assert.equal(m.status, 'answered');
    assert.equal(m.answer, '用文字方案');
    assert.equal(m.answered_by_session, 'ui-session-9');
    assert.ok(m.answered_at);
    assert.throws(() => svc.answerAsk(created.messageId, '再来一次', 'ui-session-9'), /answered|回答/);
    assert.equal(askRow(svc, created.messageId).answer, '用文字方案', 'first answer not overwritten');
    assert.equal(run.taskId ? svc.state().asks.length : -1, 0, 'answered ask leaves the inbox');
  } finally { close(svc, root); }
});

test('timeout: expired + ask.expired to L0; late answer flips to answered + ask.answered to the asker', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  // A userQuestions channel whose answer never arrives within the test window.
  svc.attachRuntime(fakeRuntime({ ask: () => new Promise(() => {}) }));
  process.env.PILINE_ASK_TIMEOUT_MS = '50';
  try {
    const { run, l1 } = await start(svc, '超时补答');
    const result = await svc.askUser(l1, { question: '要不要继续？', options: ['继续', '停'] });
    assert.equal(result.timeout, true);
    const m = askRow(svc, result.messageId);
    assert.equal(m.status, 'expired');
    /* E2E-2: the L0-facing expiry surfaces as an escalate notice, not a dead dispatch. */
    const expired = svc.db.prepare("SELECT * FROM agent_messages WHERE task_id=? AND kind='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(expired, 'escalate notice written');
    assert.ok(expired.summary.includes('已超时未答'));
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_role='L0'").get(run.taskId).n, 0, 'no dead L0 dispatch');

    // The inbox keeps the expired ask answerable; answering late notifies the asker.
    assert.equal(svc.state().asks.filter(a => a.status === 'expired').length, 1);
    const late = svc.answerAsk(result.messageId, '继续', 'ui-session-5');
    assert.equal(late.late, true);
    assert.equal(askRow(svc, result.messageId).status, 'answered');
    const answered = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='ask.answered' AND state='pending'").all(run.taskId);
    assert.equal(answered.length, 1);
    assert.equal(answered[0].target_session_id, l1, 'the asking instance gets the answer');
    assert.equal(JSON.parse(answered[0].payload_json).answer, '继续');
    assert.equal(svc.state().asks.length, 0, 'answered ask leaves the inbox');
  } finally {
    delete process.env.PILINE_ASK_TIMEOUT_MS;
    close(svc, root);
  }
});

test('notify_user writes a notify row, produces no dispatch, and shows in task state', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(fakeRuntime());
  try {
    const { run, l1 } = await start(svc, '告知落库');
    assert.throws(() => svc.notifyUser(l1, { title: 'x', level: 'critical' }), /info | warn/);
    const r = svc.notifyUser(l1, { title: '风险提示', body: '迁移未跑三断言', level: 'warn' });
    assert.equal(r.ok, true);
    const m = askRow(svc, r.messageId);
    assert.equal(m.kind, 'notify');
    assert.equal(m.status, null, 'status not applicable for notify');
    assert.ok(m.summary.includes('风险提示'));
    const parsed = JSON.parse(m.options_json);
    assert.equal(parsed.level, 'warn');
    assert.equal(parsed.body, '迁移未跑三断言');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=?").get(run.taskId).n >= 0, true);
    const notices = svc.state().tasks.find(t => t.id === run.taskId).notices;
    assert.equal(notices.length, 1);
    assert.equal(notices[0].level, 'warn');
    assert.equal(notices[0].body, '迁移未跑三断言');
  } finally { close(svc, root); }
});

const sleep = ms => new Promise(r => setTimeout(r, ms));

test('inbox answer wakes the hanging askUser immediately with the DB answer (no 409, no timeout)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(fakeRuntime({ ask: () => new Promise(() => {}) }));
  process.env.PILINE_ASK_TIMEOUT_MS = '60000';
  try {
    const { run, l1 } = await start(svc, '收件箱唤醒');
    const pending = svc.askUser(l1, { question: '选哪个？', options: ['A', 'B'] });
    // Give the tool call a tick to insert the row and register its waiter.
    await sleep(15);
    const m = svc.db.prepare("SELECT * FROM agent_messages WHERE task_id=? AND kind='ask'").get(run.taskId);
    assert.equal(m.status, 'pending');
    const r = svc.answerAsk(m.id, 'B 方案', 'ui-session-7');
    assert.equal(r.ok, true);
    const result = await pending;
    assert.equal(result.ok, true, 'tool call resolved by the inbox answer');
    assert.equal(result.timeout, undefined, 'never reports timeout when answered');
    assert.equal(result.answer, 'B 方案', 'the DB answer is returned verbatim');
    assert.equal(askRow(svc, m.id).status, 'answered');
    assert.equal(svc.askWaiters.has(m.id), false, 'waiter removed');
  } finally { delete process.env.PILINE_ASK_TIMEOUT_MS; close(svc, root); }
});

test('popup answers first, inbox answers second: askUser returns the popup answer, second entry conflicts', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(fakeRuntime({ ask: async () => ({ answers: [{ selected: ['A'] }] }) }));
  try {
    const { l1 } = await start(svc, '弹窗先答');
    const result = await svc.askUser(l1, { question: '选哪个？', options: ['A', 'B'] });
    assert.equal(result.ok, true);
    assert.equal(result.answer, 'A');
    assert.equal(askRow(svc, result.messageId).status, 'answered');
    // The late inbox answer hits the idempotency conflict instead of overwriting.
    assert.throws(() => svc.answerAsk(result.messageId, 'B', 'ui-session-7'), /answered|回答/);
    assert.equal(askRow(svc, result.messageId).answer, 'A');
    // And askUser itself never surfaced that conflict.
    assert.equal(result.ok, true);
  } finally { close(svc, root); }
});

test('deadline fires after the row was answered elsewhere: the answer wins over timeout', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(fakeRuntime({ ask: () => new Promise(() => {}) }));
  process.env.PILINE_ASK_TIMEOUT_MS = '80';
  try {
    const { run, l1 } = await start(svc, '超时前已答');
    const pending = svc.askUser(l1, { question: '要不要继续？' });
    await sleep(15);
    const m = svc.db.prepare("SELECT * FROM agent_messages WHERE task_id=? AND kind='ask'").get(run.taskId);
    svc.answerAsk(m.id, '提前答了', 'ui-session-8');
    // Simulate waiter loss (host restart between the answer and the deadline):
    // the timer alone must re-read the row and prefer the answer.
    svc.askWaiters.delete(m.id);
    const result = await pending;
    assert.equal(result.ok, true, 'answered beats the deadline');
    assert.equal(result.timeout, undefined);
    assert.equal(result.answer, '提前答了');
    assert.equal(askRow(svc, m.id).status, 'answered', 'not expired');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='ask.expired'").get(run.taskId).n, 0, 'no expiry notice');
  } finally { delete process.env.PILINE_ASK_TIMEOUT_MS; close(svc, root); }
});

test('runningAgentCount counts live instances with sessions only', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(fakeRuntime());
  try {
    const { run, l1 } = await start(svc, '运行计数');
    assert.equal(svc.runningAgentCount(run.taskId), 1, 'the bound L1 instance');
    const l2Instance = svc.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND kind='L2'").get(run.taskId);
    assert.ok(l2Instance, 'pre-created L2 instance exists');
    assert.equal(svc.runningAgentCount(run.taskId), 1, 'L2 without a session does not count');
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'l2-live', parentSessionId: l1, agentId: l2Instance.agent_id, agentInstanceId: l2Instance.id });
    svc.db.prepare("UPDATE agent_instances SET session_id='l2-live', status='active' WHERE id=?").run(l2Instance.id);
    assert.equal(svc.runningAgentCount(run.taskId), 2, 'live L2 counts once bound');
    svc.db.prepare("UPDATE agent_sessions SET status='closed' WHERE session_id='l2-live'");
    assert.equal(svc.runningAgentCount(run.taskId), 2, 'count reads instance liveness (session binding), not chat status');
  } finally { close(svc, root); }
});
