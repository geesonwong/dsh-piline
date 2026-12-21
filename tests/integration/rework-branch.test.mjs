// 通用引擎三条打回语义（2026-12-21，Lead 发布演练发现；不含任何具体工作流阶段名）：
// ① 打回目标是人工节点 → 进入人工闸门（blocked/human），人可裁决；
// ② 执行者把自己打回到下游后，不得仅凭 flow 前驱完成被自动重新就绪，只认显式动作（下游「再试一次」或上游重新完成后的 flow）；
// ③ 没有 flow 后继的人工节点：不给「通过」（Host 拒绝 approve），只能打回或终止。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';

const SESSION = 'main-1';
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-rework-branch-')); const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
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
const dev = (key, name) => ({ key, name, nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: `p-${key}` });
const rework = (fromKey, toKey) => ({ fromKey, toKey, kind: 'rework', guardJson: '{"when":"r"}', maxIterations: 3 });

/** start → r2b → r3 → r4 → h（人工裁决）→ end；r4→h（执行者打回）、h→r4（再试一次）、h→r2b（快速修复）、h→r3（重跑上游）四条 rework。 */
async function setup(svc, { humanGate = true } = {}) {
  const name = `rb-${humanGate}`;
  const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } }).graphs.find(x => x.name === name);
  const h = humanGate ? { key: 'h', name: '人工裁决', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' } : dev('h', '机器复核');
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [{ key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' }, dev('r2b', '热修'), dev('r3', '上游'), dev('r4', '施工'), h, { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' }],
    edges: [{ fromKey: 'start', toKey: 'r2b' }, { fromKey: 'r2b', toKey: 'r3' }, { fromKey: 'r3', toKey: 'r4' }, { fromKey: 'r4', toKey: 'h' }, { fromKey: 'h', toKey: 'end' }, rework('r4', 'h'), rework('h', 'r4'), rework('h', 'r2b'), rework('h', 'r3')],
    sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }] } });
  await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  const run = await svc.runTask({ graphId: g.id, title: '打回分支', description: 'D' }, { id: SESSION });
  passStartNode(svc, run.l1SessionId, run.taskId); await sweepSpawnL2(svc);
  return run;
}
const nodeRow = (svc, taskId, key) => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(taskId, key);
const sessOf = (svc, n) => svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(n.assignee_session_id)?.session_id || null;
/** 让执行者领走并完成一个机器环节（必要时先巡检派生）。 */
async function runNode(svc, run, key, { reject } = {}) {
  await sweepSpawnL2(svc);
  const n = nodeRow(svc, run.taskId, key), sess = sessOf(svc, n);
  assert.ok(sess, `precondition: ${key} executor spawned`);
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: sess, parentSessionId: run.l1SessionId, nodeId: n.id, agentId: n.assignee_agent_id });
  svc.claimNode(sess, { nodeId: n.id });
  return svc.completeNode(sess, reject ? { nodeId: n.id, evidence: '自测未过', verdict: 'reject', reason: '验收不过', targetNodeKey: reject } : { nodeId: n.id, evidence: `done-${key}` });
}
async function driveToR4(svc, run) { await runNode(svc, run, 'r2b'); await runNode(svc, run, 'r3'); }
const readyDispatches = (svc, taskId, key) => svc.db.prepare("SELECT count(*) c FROM dispatches d JOIN nodes n ON n.id=d.node_id WHERE d.task_id=? AND n.template_node_key=? AND d.type='node.ready'").get(taskId, key).c;
const gate = (svc, p) => svc.action({ sessionId: SESSION, type: 'task.gate', payload: p });

test('① 打回目标是人工节点：进入人工闸门（blocked/human、不就绪），人可 approve / rework；打回目标是机器节点时仍是就绪', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc);
    await driveToR4(svc, run);
    await runNode(svc, run, 'r4', { reject: 'h' });
    const h = nodeRow(svc, run.taskId, 'h');
    assert.equal(h.status, 'blocked', 'human rework target enters the gate'); assert.equal(h.blocked_reason, 'human'); assert.equal(h.is_ready, 0);
    assert.equal(readyDispatches(svc, run.taskId, 'h'), 0, 'no node.ready dispatch for a human gate');
    const state = svc.state(SESSION).tasks.find(t => t.id === run.taskId);
    assert.ok(state.nodes.some(n => n.templateKey === 'h' && n.status === 'blocked' && n.blockedReason === 'human'), 'task view exposes the human gate');
    gate(svc, { taskId: run.taskId, nodeId: h.id, verdict: 'rework', note: '再试一次', targetNodeId: nodeRow(svc, run.taskId, 'r4').id });
    assert.equal(nodeRow(svc, run.taskId, 'r4').is_ready, 1, 'human can send it back to retry');
    assert.equal(readyDispatches(svc, run.taskId, 'r4'), 2, 'retry dispatch sent (initial + retry)');
    assert.equal(nodeRow(svc, run.taskId, 'h').status, 'blocked', 'a human node WITH a flow successor stays open after rework (target completes, then it comes back here)');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('① 反例：打回目标是机器节点时保持原语义（not_started + 就绪 + 派工），不进入人工闸门', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc, { humanGate: false });
    await driveToR4(svc, run);
    await runNode(svc, run, 'r4', { reject: 'h' });
    const h = nodeRow(svc, run.taskId, 'h');
    assert.equal(h.status, 'not_started'); assert.equal(h.blocked_reason, null); assert.equal(h.is_ready, 1, 'machine rework target is ready');
    assert.equal(readyDispatches(svc, run.taskId, 'h'), 1, 'machine rework target is dispatched');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('② 打回下游后不自动重新就绪：等人裁决；「再试一次」显式就绪；暂停中的再试在恢复后就绪', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc);
    await driveToR4(svc, run);
    await runNode(svc, run, 'r4', { reject: 'h' });
    let r4 = nodeRow(svc, run.taskId, 'r4'), h = nodeRow(svc, run.taskId, 'h');
    assert.equal(r4.status, 'not_started'); assert.equal(r4.is_ready, 0, 'NOT auto-ready although its flow predecessor r3 is completed');
    assert.equal(readyDispatches(svc, run.taskId, 'r4'), 1, 'no extra node.ready dispatch');
    assert.equal(h.status, 'blocked'); assert.equal(h.blocked_reason, 'human', 'human gate is waiting');
    assert.ok(svc.db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type='node.reject'").get(run.taskId, r4.id).c === 1, 'node.reject recorded on the rejecting node');

    svc.pauseTask({ taskId: run.taskId });
    gate(svc, { taskId: run.taskId, nodeId: h.id, verdict: 'rework', note: '再试', targetNodeId: r4.id });
    r4 = nodeRow(svc, run.taskId, 'r4');
    assert.equal(r4.is_ready, 0, 'paused: explicit retry is frozen, not dispatched');
    svc.resumeTask({ taskId: run.taskId });
    r4 = nodeRow(svc, run.taskId, 'r4');
    assert.equal(r4.is_ready, 1, 'after resume the explicit retry is caught up and r4 becomes ready');
    assert.equal(readyDispatches(svc, run.taskId, 'r4'), 2, 'exactly one retry dispatch');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('② hotfix 分支：人选择另一条 rework 后，r4 保持不就绪，直到上游 r3 重新完成（flow r3→r4）才就绪', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc);
    await driveToR4(svc, run);
    await runNode(svc, run, 'r4', { reject: 'h' });
    const h = nodeRow(svc, run.taskId, 'h'), r4 = nodeRow(svc, run.taskId, 'r4'), r2b = nodeRow(svc, run.taskId, 'r2b');
    gate(svc, { taskId: run.taskId, nodeId: h.id, verdict: 'rework', note: '现场修', targetNodeId: r2b.id });
    assert.equal(nodeRow(svc, run.taskId, 'r2b').is_ready, 1, 'hotfix target is ready');
    assert.equal(nodeRow(svc, run.taskId, 'r4').is_ready, 0, 'r4 stays not ready after the hotfix choice');
    assert.equal(readyDispatches(svc, run.taskId, 'r4'), 1);
    await runNode(svc, run, 'r2b');
    assert.equal(nodeRow(svc, run.taskId, 'r4').is_ready, 0, 'r4 still not ready: r3 (its flow predecessor) has not been re-run');
    gate(svc, { taskId: run.taskId, nodeId: h.id, verdict: 'rework', note: '重跑上游', targetNodeId: nodeRow(svc, run.taskId, 'r3').id });
    assert.equal(nodeRow(svc, run.taskId, 'r3').is_ready, 1, 'r3 explicitly re-armed');
    assert.equal(nodeRow(svc, run.taskId, 'r4').is_ready, 0, 'r4 still not ready while r3 has not completed');
    await runNode(svc, run, 'r3');
    assert.equal(nodeRow(svc, run.taskId, 'r4').is_ready, 1, 'upstream flow completion explicitly readies r4');
    assert.equal(readyDispatches(svc, run.taskId, 'r4'), 2, 'exactly one dispatch for the re-activation');
    assert.equal(nodeRow(svc, run.taskId, 'h').status, 'blocked', 'human gate still waiting (rework choice does not close it)');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('③ 没有 flow 后继的人工节点：approve 被拒；rework 与 abort 可用；有 flow 后继的人工节点 approve 正常', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const run = await setup(svc);
    await driveToR4(svc, run);
    await runNode(svc, run, 'r4', { reject: 'h' });
    const h = nodeRow(svc, run.taskId, 'h');
    assert.equal(svc.db.prepare("SELECT count(*) c FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='flow'").get(run.taskId, h.id).c, 1, 'fixture: this human node has a flow successor (h→end), approve must work');
    gate(svc, { taskId: run.taskId, nodeId: h.id, verdict: 'approve', note: '可以' });
    assert.equal(nodeRow(svc, run.taskId, 'h').status, 'completed');

    /* 无 flow 出边的人工节点：另建一张图 start → w → h2（只有 rework 出口）。 */
    const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: 'rb-noflow' } }).graphs.find(x => x.name === 'rb-noflow');
    svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
      nodes: [{ key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' }, dev('w', '干活'), { key: 'h2', name: '失败裁决', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' }, { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' }],
      edges: [{ fromKey: 'start', toKey: 'w' }, { fromKey: 'w', toKey: 'h2' }, rework('w', 'h2'), rework('h2', 'w'), { fromKey: 'w', toKey: 'end', kind: 'flow', label: 'w 直接收口' }],
      sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }] } });
    await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
    const run2 = await svc.runTask({ graphId: g.id, title: '无后继人工节点', description: 'D' }, { id: SESSION });
    passStartNode(svc, run2.l1SessionId, run2.taskId);
    await runNode(svc, run2, 'w');
    const h2 = nodeRow(svc, run2.taskId, 'h2'), w = nodeRow(svc, run2.taskId, 'w');
    assert.equal(h2.status, 'blocked'); assert.equal(h2.blocked_reason, 'human');
    assert.throws(() => gate(svc, { taskId: run2.taskId, nodeId: h2.id, verdict: 'approve' }), /没有后续环节.*打回.*终止/, 'approve refused on a human node without flow successors');
    assert.equal(nodeRow(svc, run2.taskId, 'h2').status, 'blocked', 'still waiting after the refused approve');
    gate(svc, { taskId: run2.taskId, nodeId: h2.id, verdict: 'rework', note: '再来', targetNodeId: w.id });
    assert.equal(nodeRow(svc, run2.taskId, 'w').is_ready, 1, 'rework to its only target works');
    /* 无出 flow 的人工决策节点：选了打回即完成——不再出卡、不能再裁；再次被打回到这里时重新进闸门 */
    assert.equal(nodeRow(svc, run2.taskId, 'h2').status, 'completed', 'decision node is completed by choosing a rework branch');
    const view2 = svc.state(SESSION).tasks.find(t => t.id === run2.taskId);
    assert.equal(view2.nodes.filter(n => n.status === 'blocked' && n.blockedReason === 'human').length, 0, 'no human-gate card remains');
    assert.throws(() => gate(svc, { taskId: run2.taskId, nodeId: nodeRow(svc, run2.taskId, 'h2').id, verdict: 'rework', note: 'again', targetNodeId: nodeRow(svc, run2.taskId, 'w').id }), /不在等待人工裁决/, 'cannot decide the same failure verdict twice');
    assert.ok(svc.db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type='node.complete'").get(run2.taskId, h2.id).c === 1, 'one completion record for the decision');
    await runNode(svc, run2, 'w', { reject: 'h2' });
    const h2again = nodeRow(svc, run2.taskId, 'h2');
    assert.equal(h2again.status, 'blocked'); assert.equal(h2again.blocked_reason, 'human', 're-entered the gate when rework targets it again');
    gate(svc, { taskId: run2.taskId, nodeId: h2again.id, verdict: 'rework', note: '第二次再试', targetNodeId: nodeRow(svc, run2.taskId, 'w').id });
    assert.equal(nodeRow(svc, run2.taskId, 'h2').status, 'completed', 'second decision also completes it');
    assert.equal(nodeRow(svc, run2.taskId, 'w').is_ready, 1);
    /* 同类人工节点也可终止（另一任务）：终止是唯一恒有的出口。 */
    const run3 = await svc.runTask({ graphId: g.id, title: '无后继终止', description: 'D' }, { id: SESSION });
    passStartNode(svc, run3.l1SessionId, run3.taskId); await runNode(svc, run3, 'w');
    gate(svc, { taskId: run3.taskId, nodeId: nodeRow(svc, run3.taskId, 'h2').id, verdict: 'abort' });
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run3.taskId).status, 'terminated', 'abort works on a human node without flow successors');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('④ 无 flow 人工裁决选 hotfix 后自己完成，但被它打回的执行者仍须等 hotfix 链走完（含 r2b→r3 rework）才由 flow 重新就绪', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: 'rb-noflow-hotfix' } }).graphs.find(x => x.name === 'rb-noflow-hotfix');
    const l1node = (key, name) => ({ key, name, nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: `p-${key}` });
    svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
      nodes: [{ key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' }, l1node('r2b', '热修'), l1node('r3', '上游'), l1node('r4', '施工'), { key: 'h', name: '失败裁决', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' }, { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' }],
      edges: [{ fromKey: 'start', toKey: 'r3' }, { fromKey: 'r3', toKey: 'r4' }, { fromKey: 'r4', toKey: 'h' }, { fromKey: 'r4', toKey: 'end' }, rework('r4', 'h'), rework('h', 'r4'), rework('h', 'r2b'), rework('r2b', 'r3')] } });
    await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
    const run = await svc.runTask({ graphId: g.id, title: '无 flow 裁决 hotfix', description: 'D' }, { id: SESSION });
    passStartNode(svc, run.l1SessionId, run.taskId);
    const l1 = run.l1SessionId, row = key => nodeRow(svc, run.taskId, key);
    const pass = async key => { const n = row(key); svc.claimNode(l1, { nodeId: n.id }); await svc.completeNode(l1, { nodeId: n.id, evidence: `done-${key}` }); };
    await pass('r3');
    const r4 = row('r4'); svc.claimNode(l1, { nodeId: r4.id });
    await svc.completeNode(l1, { nodeId: r4.id, evidence: '已回滚', verdict: 'reject', reason: '失败', targetNodeKey: 'h' });
    const h = row('h');
    assert.equal(h.status, 'blocked'); assert.equal(h.blocked_reason, 'human');
    await svc.applyHumanGate({ taskId: run.taskId, nodeId: h.id, verdict: 'rework', note: '现场修', targetNodeId: row('r2b').id });
    assert.equal(row('h').status, 'completed', 'no-flow human decision is consumed');
    assert.equal(row('r2b').is_ready, 1, 'hotfix node ready');
    assert.equal(row('r4').is_ready, 0, 'r4 must stay not ready while hotfix branch holds it');
    const r2b = row('r2b'); svc.claimNode(l1, { nodeId: r2b.id });
    await svc.completeNode(l1, { nodeId: r2b.id, evidence: '修复说明', verdict: 'reject', reason: '回 R3', targetNodeKey: 'r3' });
    assert.equal(row('r3').is_ready, 1, 'r2b rework-returns to r3');
    assert.equal(row('r4').is_ready, 0, 'r4 still waits for r3 (flow predecessor) to finish');
    await pass('r3');
    assert.equal(row('r4').is_ready, 1, 'upstream flow completion readies r4 only now');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
