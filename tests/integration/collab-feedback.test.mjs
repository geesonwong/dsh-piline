// 人机协作（collab）节点的最终确认卡＝「询问角色卡」（2026-12-21 Geeson）：
// 只有两个选择——完成本环节（approve）／我有不同意见，补充给 Agent 继续修改（feedback）。
// feedback：意见必填并记事件；节点回到就绪并派回**原执行会话**（不动 rework 边、不计返工次数、可反复）；
// 派工单带补充意见且措辞是「继续修改」而不是「被打回」；暂停中按冻结/追赶处理；不给打回与终止。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';
import { envelopeOf } from '../../lib/host/dispatch.js';
import { formatDispatchText } from '../../lib/host/domain/dispatch-message.js';

const SESSION = 'main-1';
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-collab-feedback-')); const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}
function fakeRuntime() {
  return { subagents: {
    getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
    startActivation: async spec => ({ childId: `child-${spec.name}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
    sendMessage: async () => 'm-1', rootOf: () => ({ id: SESSION }), listDescendants: async () => [],
  }, agents: { get: id => (id === SESSION || String(id).startsWith('child-') ? { id } : undefined) } };
}
/** start → work（dev）→ c1（collab，dev）→ end；withRwork=true 时另画 c1→work 的 rework 边。 */
async function setup(svc, { withRwork = false, name = 'F' } = {}) {
  const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } }).graphs[0];
  const common = { nodeRole: 'normal', assigneeKind: 'agent', agentId: TEST_DEV };
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [{ key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' }, { key: 'work', name: '实现环节', kind: 'agent', ...common, prompt: 'p' }, { key: 'c1', name: '共同确认', kind: 'collab', ...common, prompt: '与人一起确认' }, { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' }],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'c1' }, { fromKey: 'c1', toKey: 'end' }, ...(withRwork ? [{ fromKey: 'c1', toKey: 'work', kind: 'rework', guardJson: '{"reason":"r"}', maxIterations: 3 }] : [])],
    sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }] } });
  await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  const run = await svc.runTask({ graphId: g.id, title: '共同确认', description: 'D' }, { id: SESSION });
  passStartNode(svc, run.l1SessionId, run.taskId); await sweepSpawnL2(svc);
  return run;
}
const nodeRow = (svc, taskId, key) => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(taskId, key);
/** 把 work 做完，让 c1 就绪并被原执行者领取。 */
async function driveToCollab(svc, run) {
  const work = nodeRow(svc, run.taskId, 'work'), c1 = nodeRow(svc, run.taskId, 'c1');
  const sess = id => svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(id)?.session_id;
  const workSess = sess(work.assignee_session_id);
  assert.ok(workSess, 'precondition: work executor spawned');
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: workSess, parentSessionId: run.l1SessionId, nodeId: work.id, agentId: work.assignee_agent_id });
  svc.claimNode(workSess, { nodeId: work.id }); svc.completeNode(workSess, { nodeId: work.id, evidence: 'done' });
  const fresh = nodeRow(svc, run.taskId, 'c1');
  const c1Sess = sess(fresh.assignee_session_id);
  assert.ok(c1Sess, 'precondition: collab executor spawned');
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: c1Sess, parentSessionId: run.l1SessionId, nodeId: c1.id, agentId: fresh.assignee_agent_id });
  svc.claimNode(c1Sess, { nodeId: c1.id }); svc.completeNode(c1Sess, { nodeId: c1.id, evidence: '第一版交付' });
  return { c1: c1.id, c1Sess };
}
const gate = (svc, p) => svc.action({ sessionId: SESSION, type: 'task.gate', payload: p });
const lastDispatch = (svc, taskId, nodeId) => svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY created_at DESC, rowid DESC LIMIT 1").get(taskId, nodeId);
const dispatchText = (svc, row) => { const task = svc.db.prepare('SELECT revision, display_id, title FROM tasks WHERE id=?').get(row.task_id); return formatDispatchText(envelopeOf(row, task.revision), task); };

for (const withRwork of [false, true]) test(`collab feedback（${withRwork ? '有' : '无'} rework 边）：节点回到就绪、派回原会话、带补充意见、不计返工；再次交付后 approve 完成`, async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc, { withRwork, name: withRwork ? '有返工边' : '无返工边' });
    const { c1, c1Sess } = await driveToCollab(svc, run);
    assert.equal(nodeRow(svc, run.taskId, 'c1').blocked_reason, 'human', 'precondition: waiting for the human');
    const edgeBefore = svc.db.prepare("SELECT current_iterations FROM node_edges WHERE task_id=? AND kind='rework'").all(run.taskId);

    gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'feedback', feedback: '列表页要加分页，每页 20 条' });

    let n = nodeRow(svc, run.taskId, 'c1');
    assert.equal(n.status, 'not_started', 'node is back to executable, not completed'); assert.equal(n.is_ready, 1); assert.equal(n.blocked_reason, null);
    const d = lastDispatch(svc, run.taskId, c1);
    assert.equal(d.target_session_id, c1Sess, 'dispatched to the SAME executor session'); assert.equal(d.target_role, 'L2'); assert.equal(d.state !== 'duplicate', true);
    const payload = JSON.parse(d.payload_json);
    assert.equal(payload.feedback.feedback, '列表页要加分页，每页 20 条', 'payload carries the human notes'); assert.equal(payload.requires, 'self');
    assert.equal(payload.rework, undefined, 'not a rework dispatch');
    const text = dispatchText(svc, d);
    assert.match(text, /人给了补充意见，请在本环节继续修改后再交付：列表页要加分页/); assert.doesNotMatch(text, /被打回/, 'wording is revise, not sent back');
    const ev = svc.db.prepare("SELECT * FROM task_events WHERE task_id=? AND node_id=? AND type='node.collab-feedback'").all(run.taskId, c1);
    assert.equal(ev.length, 1, 'feedback event recorded'); assert.equal(ev[0].actor_kind, 'human'); assert.equal(JSON.parse(ev[0].payload_json).feedback, '列表页要加分页，每页 20 条');
    assert.equal(svc.db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND type='task.rework'").get(run.taskId).c, 0, 'no rework event');
    assert.deepEqual(svc.db.prepare("SELECT current_iterations FROM node_edges WHERE task_id=? AND kind='rework'").all(run.taskId), edgeBefore, 'rework edge iterations untouched');

    /* 可反复：再交付 → 再等确认 → 再补充 */
    svc.claimNode(c1Sess, { nodeId: c1 }); svc.completeNode(c1Sess, { nodeId: c1, evidence: '第二版' });
    assert.equal(nodeRow(svc, run.taskId, 'c1').blocked_reason, 'human', 'final card comes back after re-delivery');
    gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'feedback', feedback: '再加排序' });
    assert.equal(JSON.parse(lastDispatch(svc, run.taskId, c1).payload_json).feedback.feedback, '再加排序', 'latest notes win, repeatable');
    svc.claimNode(c1Sess, { nodeId: c1 }); svc.completeNode(c1Sess, { nodeId: c1, evidence: '第三版' });
    gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'approve' });
    n = nodeRow(svc, run.taskId, 'c1');
    assert.equal(n.status, 'completed', 'approve completes the node'); assert.equal(nodeRow(svc, run.taskId, 'end').is_ready, 1, 'flow continues');
    assert.equal(svc.db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND type='task.rework'").get(run.taskId).c, 0);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('collab 最终卡不给打回与终止：rework / abort 被拒；feedback 必填；feedback 不适用于人工节点', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc, { withRwork: true, name: '拒绝项' });
    const { c1 } = await driveToCollab(svc, run);
    assert.throws(() => gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'rework', note: 'x' }), /approve.*feedback/, 'rework refused on collab');
    assert.throws(() => gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'abort' }), /approve.*feedback/, 'abort refused on collab');
    assert.throws(() => gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'feedback', feedback: '   ' }), /请填写/, 'notes required');
    assert.equal(nodeRow(svc, run.taskId, 'c1').status, 'blocked', 'nothing changed by refused calls');
    gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'feedback', feedback: 'ok' });
    assert.throws(() => gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'feedback', feedback: 'again' }), /不在等待人工确认/, 'cannot feedback a node that is not waiting');
    /* 人工节点不接受 feedback */
    const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '人工节点' } }).graphs.find(x => x.name === '人工节点');
    svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
      nodes: [{ key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' }, { key: 'h', name: '人工确认', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' }, { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' }],
      edges: [{ fromKey: 'start', toKey: 'h' }, { fromKey: 'h', toKey: 'end' }], sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }] } });
    await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
    const run2 = await svc.runTask({ graphId: g.id, title: '人工', description: 'D' }, { id: SESSION });
    passStartNode(svc, run2.l1SessionId, run2.taskId);
    const h = nodeRow(svc, run2.taskId, 'h');
    assert.equal(h.blocked_reason, 'human', 'precondition: human gate waiting');
    assert.throws(() => gate(svc, { taskId: run2.taskId, nodeId: h.id, verdict: 'feedback', feedback: 'x' }), /只适用于人机协作/, 'feedback refused on a human node');
    assert.throws(() => gate(svc, { taskId: run2.taskId, nodeId: h.id, verdict: 'rework', note: 'x' }), /rework|打回/, 'human node without a rework edge still refuses rework on the host side');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('暂停中提交补充意见：只回未开始、不派活；恢复后追赶补派且仍带补充意见', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc, { name: '暂停' });
    const { c1, c1Sess } = await driveToCollab(svc, run);
    svc.pauseTask({ taskId: run.taskId });
    gate(svc, { taskId: run.taskId, nodeId: c1, verdict: 'feedback', feedback: '暂停时的意见' });
    let n = nodeRow(svc, run.taskId, 'c1');
    assert.equal(n.status, 'not_started'); assert.equal(n.is_ready, 0, 'frozen while paused');
    assert.equal(svc.db.prepare("SELECT count(*) c FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready'").get(run.taskId, c1).c, 1, 'no new dispatch while paused');
    svc.resumeTask({ taskId: run.taskId });
    n = nodeRow(svc, run.taskId, 'c1');
    assert.equal(n.is_ready, 1, 'ready after resume');
    const d = lastDispatch(svc, run.taskId, c1);
    assert.equal(d.target_session_id, c1Sess, 'catch-up dispatch goes to the same executor');
    assert.equal(JSON.parse(d.payload_json).feedback.feedback, '暂停时的意见', 'notes survive the pause');
    assert.match(dispatchText(svc, d), /继续修改/);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
