// RP R3 返工 + E2E-1..7 回归：工具注册清单（R3-1）、回合结束分类（E2E-1）、
// L0 通知改 UI notice（E2E-2）、收件箱补答推送（E2E-4）、L1 抢占守卫（E2E-5）、
// 终止收口（E2E-6/7）。写法沿用 rp-r1/rp-r2/rp-r3。

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';
import { createDispatcher } from '../../lib/host/dispatch.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-r4-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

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

function publishGraph(svc, name, nodes, edges) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes, edges } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

/* R3-1: the registered tool catalogue must contain every piline_* tool the
   protocol promises - grep-level evidence that they are really wired. */
test('registered tools include consult/ask/notify and the full piline_* catalogue', () => {
  const registered = [];
  const ctx = {
    tools: { register: def => { registered.push(def.name); return () => {}; } },
    get: () => null,
    on: () => {},
  };
  const svc = newTestService(ctx, {});
  const dispose = registerAutomation(ctx, svc);
  try {
    for (const name of [
      'piline_ask_user', 'piline_notify_user',
      'piline_consult', 'piline_consult_reply', 'piline_consult_get',
      'piline_node_claim', 'piline_node_complete', 'piline_human_gate',
      'piline_task_get', 'piline_agent_bind',
    ]) {
      assert.ok(registered.includes(name), `${name} is registered`);
    }
    // grep-level readout of the whole catalogue
    assert.ok(registered.filter(n => n.startsWith('piline_')).length >= 20,
      `expected >=20 piline_* tools, got ${registered.filter(n => n.startsWith('piline_')).join(',')}`);
  } finally { try { dispose?.(); } catch {} try { svc.close(); } catch {} }
});

/* E2E-1: turn-end vs exit classification + auto-resume on later activity. */
test('run-end classification: completed turn idles the session, never blocks; terminal exit blocks', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    // pure classifier
    assert.equal(svc.classifyRunEnd('completed'), 'turn-end');
    assert.equal(svc.classifyRunEnd('max-tokens'), 'turn-end');
    assert.equal(svc.classifyRunEnd('error'), 'exit');
    assert.equal(svc.classifyRunEnd('refusal'), 'exit');
    assert.equal(svc.classifyRunEnd('aborted'), 'exit');

    const graph = publishGraph(svc, '回合结束流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: 'T', description: 'D' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);

    /* v0.4.0：L1 是顶层会话（不是子代理），不存在「子代理退出」——即便宿主对它发出 end 事件，任务也不阻塞。 */
    const l1Row = svc.db.prepare("SELECT id FROM agent_sessions WHERE role='L1' AND task_id=(SELECT id FROM tasks WHERE title='T')").get();
    assert.equal(svc.db.prepare('SELECT parent_session_id FROM agent_sessions WHERE id=?').get(l1Row.id).parent_session_id, null, 'L1 is a top-level session');
    for (const stopReason of ['completed', 'error']) {
      svc.onSubagentEnd({ id: run.l1SessionId, parentSessionId: 'main-1', stopReason });
      const task = svc.db.prepare('SELECT status,status_reason FROM tasks WHERE title=?').get('T');
      assert.equal(task.status, 'running', `a top-level L1 end event (${stopReason}) never blocks the task`);
      assert.equal(task.status_reason, null);
    }
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_notices WHERE task_id=? AND kind='escalate'").get(run.taskId).n, 0, 'no false blocked notice');

    // A subagent (L2) is still classified: a completed turn idles it, a terminal outcome closes it.
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId);
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'l2-run', parentSessionId: run.l1SessionId, nodeId: n1.id });
    svc.onSubagentEnd({ id: 'l2-run', parentSessionId: run.l1SessionId, stopReason: 'completed' });
    assert.equal(svc.db.prepare('SELECT status FROM agent_sessions WHERE session_id=?').get('l2-run').status, 'idle', 'a completed L2 turn idles the session');
    svc.onSubagentEnd({ id: 'l2-run', parentSessionId: run.l1SessionId, stopReason: 'error' });
    assert.equal(svc.db.prepare('SELECT status FROM agent_sessions WHERE session_id=?').get('l2-run').status, 'failed', 'a terminal L2 outcome closes it');
    const blocked = svc.db.prepare('SELECT status,status_reason FROM tasks WHERE title=?').get('T');
    assert.equal(blocked.status, 'running', 'an L2 exit alone never blocks the task');
    /* E2E-2：L1 是顶层会话，不存在 l1-exited 阻塞，因此也没有任何面向 L0 的死派发或「已阻塞」通知。 */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE target_role='L0'").get().n, 0, 'no dead L0 dispatch');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_notices WHERE kind='escalate' AND title LIKE '%已阻塞%'").get().n, 0, 'no blocked notice');
  } finally { close(svc, root); }
});

/* E2E-4: an inbox answer to a still-pending ask (no hanging tool call) pushes
   ask.answered to the asking instance. */
test('inbox answer to a pending ask queues ask.answered; pending return carries the inbox hint', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, '补答推送流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '补答推送', description: '补答推送正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    // No userQuestions channel: the tool degrades to pending with the hint.
    const result = await svc.askUser(run.l1SessionId, { question: '用哪种？' });
    assert.equal(result.pending, true);
    assert.ok(result.listText.includes('用哪种？') && result.instruction.includes('结束回合'), 'pending return carries the reply-body list and the end-turn instruction');
    assert.equal(svc.db.prepare('SELECT status FROM human_asks WHERE id=?').get(result.messageId).status, 'pending');

    // The inbox answers while no tool call is hanging: ask.answered is pushed.
    svc.answerAsk(result.messageId, '方案 B', 'ui-session-3');
    const pushed = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='ask.answered' AND state IN ('pending','sent')").all(run.taskId);
    assert.equal(pushed.length, 1, 'ask.answered queued for the asking instance');
    assert.equal(pushed[0].target_session_id, run.l1SessionId);
    assert.equal(JSON.parse(pushed[0].payload_json).answer, '方案 B');
  } finally { close(svc, root); }
});

/* E2E-5: L1 cannot claim a node assigned to a specific Agent. */
test('claim guard: L1 claiming an agent-assigned node is refused; l1_owner is fine', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, '抢占守卫流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '抢占守卫', description: '抢占守卫正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=?').all(run.taskId);
    const n1 = nodes.find(nd => nd.template_node_key === 'n1');
    const n2 = nodes.find(nd => nd.template_node_key === 'n2');
    try {
      svc.claimNode(run.l1SessionId, { nodeId: n2.id });
      assert.fail('L1 claim of an L2 node must be refused');
    } catch (e) {
      assert.equal(e.code, 'node/for-l2');
      assert.match(String(e.message), /派生 L2/);
    }
    // l1_owner claim is unaffected
    const claim = svc.claimNode(run.l1SessionId, { nodeId: n1.id });
    assert.equal(claim.node.status, 'running');
    svc.completeNode(run.l1SessionId, { nodeId: n1.id, evidence: 'n1 done' });
    // the L2 bound to its own node claims fine
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'dev-x', parentSessionId: run.l1SessionId, nodeId: n2.id, agentId: 'test_dev' });
    const claim2 = svc.claimNode('dev-x', { nodeId: n2.id });
    assert.equal(claim2.node.status, 'running');
  } finally { close(svc, root); }
});

/* E2E-6 + E2E-7: termination closes live instances, clears status_reason and
   drops every not-completed node's ready flag. */
test('terminate closes instances, clears status_reason and ready flags', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, '终止收口流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '终止收口', description: '终止收口正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    // A pre-existing l1-exited block, then resume + make the next node ready.
    const t = svc.db.prepare('SELECT id FROM tasks WHERE id=?').get(run.taskId);
    svc.db.prepare("UPDATE tasks SET status='blocked', status_reason='l1-exited' WHERE id=?").run(t.id);
    svc.resumeIfL1Exited(t.id);
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(t.id);
    svc.claimNode(run.l1SessionId, { nodeId: n1.id });
    svc.completeNode(run.l1SessionId, { nodeId: n1.id, evidence: 'done' });
    const n2 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n2'").get(t.id);
    svc.bindTaskSession({ taskId: t.id, role: 'L2', sessionId: 'l2-live', parentSessionId: run.l1SessionId, nodeId: n2.id });
    const l2i = svc.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND kind='L2'").get(t.id);
    svc.db.prepare("UPDATE agent_instances SET session_id='l2-live' WHERE id=?").run(l2i.id);
    assert.equal(svc.runningAgentCount(t.id), 2);

    svc.terminateTask({ taskId: t.id, actorSession: 'main-1', actorKind: 'human' });

    const task = svc.db.prepare('SELECT status,status_reason FROM tasks WHERE id=?').get(t.id);
    assert.equal(task.status, 'terminated');
    assert.equal(task.status_reason, null, 'residual status_reason cleared');
    const live = svc.db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND status='active'").get(t.id).n;
    assert.equal(live, 0, 'instances closed');
    assert.equal(svc.runningAgentCount(t.id), 0, 'running count honest after termination');
    const kept = svc.db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND session_id IS NOT NULL").get(t.id).n;
    assert.ok(kept >= 2, 'session ids kept for the record');
    const readyNodes = svc.db.prepare("SELECT count(*) n FROM nodes WHERE task_id=? AND is_ready=1").get(t.id).n;
    assert.equal(readyNodes, 0, 'no node stays ready (E2E-7)');
  } finally { close(svc, root); }
});
