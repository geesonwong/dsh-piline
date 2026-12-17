/* v0.4.0 M1/M2：暂停冻结（M2 起 status='paused'）。
   覆盖：paused 时 complete 不推进下游、claim 被拒、resolve 记录不派活、恢复后追赶派活、打回超限不改任务状态。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, seedTestAgents, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';

const SESSION = 'main-1';
const TEST_ARCH = 'test_arch';
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-pause-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}
function fakeRuntime() {
  const calls = { activations: [], messages: [] };
  return { calls, subagents: {
    getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
    startActivation: async spec => { calls.activations.push(spec); return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }; },
    sendMessage: async (sender, targetId, content) => { calls.messages.push({ sender: sender?.id, targetId, text: content?.[0]?.text || '' }); return `m-${calls.messages.length}`; },
    rootOf: () => ({ id: 'main-1' }), listDescendants: async () => [],
  }, agents: { get: id => (id === 'main-1' || String(id).startsWith('child-') ? { id } : undefined) } };
}
/** start → work(test_dev) → tail(test_arch) → end；与 inbox-resolve 同形。 */
async function setup(svc, name = 'G') {
  const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } }).graphs[0];
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [{ key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' }, { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' }, { key: 'tail', name: '收尾执行', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_ARCH, prompt: 'p2' }, { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' }],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'tail' }, { fromKey: 'tail', toKey: 'end' }],
    sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }, { key: 's_arch', name: 'L2 test_arch', kind: 'agent', agentId: TEST_ARCH }] } });
  await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  const run = await svc.runTask({ graphId: g.id, title: 'T', description: 'D' }, { id: SESSION });
  passStartNode(svc, run.l1SessionId, run.taskId); await sweepSpawnL2(svc);
  const work = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
  const tail = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='tail'").get(run.taskId);
  const l2 = svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(work.assignee_session_id).session_id;
  assert.ok(l2, 'precondition: work executor has a live session');
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: l2, parentSessionId: run.l1SessionId, nodeId: work.id, agentId: work.assignee_agent_id });
  svc.claimNode(l2, { nodeId: work.id });
  return { run, l2, work, tail };
}
const row = (svc, id) => svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(id);
const dispatchCount = (svc, taskId, nodeId) => svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready'").get(taskId, nodeId).n;
const taskRow = (svc, id) => svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(id);

test('暂停时 complete 不推进下游；恢复后追赶把前置已齐环节置就绪并派活', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV, TEST_ARCH] }); svc.ensure(SESSION);
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l2, work, tail } = await setup(svc, '暂停冻结流');
    svc.pauseTask({ taskId: run.taskId });
    assert.equal(taskRow(svc, run.taskId).status, 'paused');
    assert.equal(taskRow(svc, run.taskId).status_reason, null);

    const before = dispatchCount(svc, run.taskId, tail.id);
    const result = svc.completeNode(l2, { nodeId: work.id, evidence: '本轮已交付' });
    assert.equal(result.done, true, '环节本身收尾照常');
    assert.equal(row(svc, work.id).status, 'completed');
    assert.equal(row(svc, tail.id).status, 'not_started', '下游未开始');
    assert.equal(row(svc, tail.id).is_ready, 0, '暂停时不得置 is_ready');
    assert.equal(dispatchCount(svc, run.taskId, tail.id), before, '暂停时不得 enqueueDispatch');
    assert.equal(taskRow(svc, run.taskId).status, 'paused', '任务保持暂停');
    assert.ok(svc.db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='node.complete' AND node_id=?").get(run.taskId, work.id), '事件照常记录');

    svc.resumeTask({ taskId: run.taskId });
    assert.equal(taskRow(svc, run.taskId).status, 'running', '恢复后 running');
    assert.equal(row(svc, tail.id).is_ready, 1, '恢复时追赶：前置已齐 → 置就绪');
    await sweepSpawnL2(svc); /* 新就绪环节的执行者尚无在线会话，由派生巡检补派（恢复到可推进）。 */
    const spawned = svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(row(svc, tail.id).assignee_session_id).session_id;
    assert.ok(spawned, '恢复后追赶派活：新 L2 会话已派生');
    assert.equal(dispatchCount(svc, run.taskId, tail.id), before + 1, '恢复后补派 node.ready');
    const d = svc.db.prepare("SELECT target_session_id FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY rowid DESC LIMIT 1").get(run.taskId, tail.id);
    assert.equal(d.target_session_id, spawned);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('任务 paused 时 claimNodeDomain 拒绝并说明「任务已暂停，恢复后再领取」', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV, TEST_ARCH] }); svc.ensure(SESSION);
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, work } = await setup(svc, '暂停拒领流');
    /* 另起一个未领取的就绪环节：此时 work 已由 L2 持有，tail 未就绪；用 start 之后再造一个就绪节点不划算，
       这里直接把 work 退回就绪（模拟暂停时已就绪未领取的环节，D7）。 */
    svc.db.prepare("UPDATE nodes SET status='not_started', is_ready=1 WHERE id=?").run(work.id);
    svc.db.prepare('DELETE FROM node_leases WHERE node_id=?').run(work.id);
    svc.pauseTask({ taskId: run.taskId });
    assert.throws(() => svc.claimNode(run.l1SessionId, { nodeId: work.id }), (err) => err && err.status === 409 && /任务已暂停，恢复后再领取/.test(err.message));
    assert.equal(row(svc, work.id).status, 'not_started', '被拒后环节保持未领取');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('resolve 在暂停时记录裁决（事件）但不派活；恢复后追赶补派给原执行者', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV, TEST_ARCH] }); svc.ensure(SESSION);
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l2, work } = await setup(svc, '暂停裁决流');
    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '等外部接口' });
    assert.equal(row(svc, work.id).status, 'blocked');
    svc.pauseTask({ taskId: run.taskId });
    const before = dispatchCount(svc, run.taskId, work.id);

    svc.resolveBlocked({ action: 'resume', taskId: run.taskId, nodeId: work.id, note: '接口已通' });
    assert.ok(svc.db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.resolve'").get(run.taskId, work.id), '裁决事件已记录');
    assert.equal(dispatchCount(svc, run.taskId, work.id), before, '暂停时记录裁决但不派活');
    assert.equal(row(svc, work.id).status, 'not_started');
    assert.equal(row(svc, work.id).is_ready, 0, '暂停时不置 is_ready');
    assert.equal(taskRow(svc, run.taskId).status, 'paused', '任务仍暂停');

    svc.resumeTask({ taskId: run.taskId });
    assert.equal(row(svc, work.id).is_ready, 1, '恢复后追赶置就绪');
    assert.equal(dispatchCount(svc, run.taskId, work.id), before + 1, '恢复后补派 node.ready');
    const d = svc.db.prepare("SELECT target_session_id, payload_json FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY rowid DESC LIMIT 1").get(run.taskId, work.id);
    assert.equal(d.target_session_id, l2, '补派回原执行者会话');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('打回超限：环节标 blocked/failed，任务状态不变（paused 保持暂停），写 limitExceeded 事件', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV, TEST_ARCH] }); svc.ensure(SESSION);
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '暂停超限流' } }).graphs[0];
    svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '方案', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p1' },
        { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p2' },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }, { fromKey: 'n2', toKey: 'n1', kind: 'rework', guardJson: '{"condition":"reject"}', maxIterations: 1 }],
      sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }],
    } });
    await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
    const run = await svc.runTask({ graphId: g.id, title: '超限', description: '暂停中打回超限' }, { id: SESSION });
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    const nodeOf = k => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, k);
    svc.claimNode(l1, { nodeId: nodeOf('n1').id }); svc.completeNode(l1, { nodeId: nodeOf('n1').id, evidence: 'v1' });
    svc.claimNode(l1, { nodeId: nodeOf('n2').id });
    svc.completeNode(l1, { nodeId: nodeOf('n2').id, evidence: 'v1', verdict: 'reject', reason: 'r1', targetNodeKey: 'n1' });
    svc.claimNode(l1, { nodeId: nodeOf('n1').id }); svc.completeNode(l1, { nodeId: nodeOf('n1').id, evidence: 'v2' });
    svc.claimNode(l1, { nodeId: nodeOf('n2').id });

    svc.pauseTask({ taskId: run.taskId });
    assert.equal(taskRow(svc, run.taskId).status, 'paused');
    assert.equal(taskRow(svc, run.taskId).status_reason, null);
    const out = svc.completeNode(l1, { nodeId: nodeOf('n2').id, evidence: 'v2', verdict: 'reject', reason: 'r2', targetNodeKey: 'n1' });
    assert.equal(out.blocked, true);
    const n2After = nodeOf('n2');
    assert.equal(n2After.status, 'blocked');
    assert.equal(n2After.blocked_reason, 'failed');
    const taskAfter = taskRow(svc, run.taskId);
    assert.equal(taskAfter.status, 'paused', '不把任务改成别的状态');
    assert.equal(taskAfter.status_reason, null, '任务保持暂停（不再写任何 status_reason）');
    const ev = svc.db.prepare("SELECT payload_json FROM task_events WHERE task_id=? AND node_id=? AND type='node.reject' ORDER BY rowid DESC LIMIT 1").get(run.taskId, n2After.id);
    assert.equal(JSON.parse(ev.payload_json).limitExceeded, true, 'M3 可识别 limitExceeded 事件');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('执行者崩溃续做（D12，2026-12-15 改口径）：暂停时崩溃的环节照常重新激活同一会话，不新派、不改任务暂停状态', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV, TEST_ARCH] }); svc.ensure(SESSION);
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  const { recoverCrashedL2 } = await import('../../lib/host/domain/l2-spawn.js');
  try {
    const { run, l2, work } = await setup(svc, '暂停崩溃续做流');
    svc.pauseTask({ taskId: run.taskId });
    svc.db.prepare("UPDATE agent_sessions SET status='failed' WHERE session_id=?").run(l2);
    process.env.PILINE_L2_REACTIVATE_GRACE_MS = '0';
    const before = dispatchCount(svc, run.taskId, work.id);
    assert.equal(recoverCrashedL2(svc), 1, '暂停中崩溃恢复照常放行');
    assert.equal(row(svc, work.id).status, 'running', '环节不会退回待领取：等同一个会话接着做');
    assert.ok(svc.db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.reactivate'").get(run.taskId, work.id), '记一次重新激活');
    assert.equal(taskRow(svc, run.taskId).status, 'paused', '续做不改变任务暂停状态');
    const reactivation = svc.db.prepare("SELECT target_session_id t FROM dispatches WHERE task_id=? AND node_id=? AND json_extract(payload_json,'$.reactivate')=1").get(run.taskId, work.id);
    assert.equal(reactivation.t, l2, '重新激活消息发给同一个会话');
    assert.equal(dispatchCount(svc, run.taskId, work.id), before + 1);
    assert.equal(await sweepSpawnL2(svc), 0, '暂停中不为崩溃环节新派 L2');
    assert.equal(svc.db.prepare("SELECT session_id FROM agent_sessions WHERE id=(SELECT assignee_session_id FROM nodes WHERE id=?)").get(work.id).session_id, l2, '实例仍绑原会话');
  } finally { delete process.env.PILINE_L2_REACTIVATE_GRACE_MS; svc.close(); rmSync(root, { recursive: true, force: true }); }
});
