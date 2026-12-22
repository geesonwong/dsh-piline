// N1/N2 真机缺陷回归：绑定后的 L2 会话走完整链路。
//   - piline_agent_bind 用 Agent 的 name（如 'PM'）也能解析，并把 child session
//     落到 agent_sessions.session_id（roleOf().agentInstanceId 非空）；
//   - L2 claim → node_runs.session_id 非空；
//   - L1 consult 已完成的 L2 节点 → pending + consult.incoming 送达 L2 会话；
//   - L2 ask_user（无弹窗、pending）→ 收件箱回答 → ask.answered 送达 L2 会话；
//   - 未绑定实例的 L2 调 consult/ask/notify → actor/no-instance（不是 DB CHECK 错）；
//   - N2：节点指派给 L1 自身 Agent 时 L1 可领。

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-n1-'));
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

function publishGraph(svc, name, nodes, edges) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes, edges } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

const seedAgentId = (svc, name) => { svc.ensure(svc.currentSessionId); return svc.db.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (name=? OR display_name=?)").get(name, name)?.id; };

test('bound L2 full chain: bind by agent NAME lands the session on the instance; claim/consult/ask all attribute correctly', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    // test_dev 是测试夹具建的工作区 Agent；L1 用 NAME（真机行为）绑定
    const agentId = seedAgentId(svc, 'test_dev');
    assert.ok(agentId, 'fixture test_dev agent exists');
    const graph = publishGraph(svc, 'N1全链路', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId, prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: 'N1任务', description: 'N1任务正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=?').all(run.taskId);
    const n1 = nodes.find(nd => nd.template_node_key === 'n1');
    const n2 = nodes.find(nd => nd.template_node_key === 'n2');

    // bind by NAME (what the L1 actually sent on the real machine)
    svc.onSubagentStart({ id: 'dev-live', parentSessionId: run.l1SessionId });
    const bind = await svc.bindL2(run.l1SessionId, { childSessionId: 'dev-live', nodeId: n2.id, agentId: 'test_dev' });
    assert.equal(bind.agentId, agentId);
    const inst = svc.db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(bind.agentInstanceId || svc.db.prepare('SELECT id FROM agent_sessions WHERE task_id=? AND agent_id=?').get(run.taskId, agentId).id);
    assert.equal(inst.session_id, 'dev-live', 'N1: child session lands on agent_sessions.session_id');
    const sess = svc.db.prepare('SELECT id,session_id FROM agent_sessions WHERE session_id=?').get('dev-live');
    assert.equal(sess.id, inst.id, 'agent_sessions row is the instance');
    const role = svc.roleOf('dev-live');
    assert.equal(role.agentInstanceId, inst.id, 'roleOf().agentInstanceId non-null for L2');
    assert.equal(role.nodeId, n2.id);

    // L2 claim → node_runs.session_id non-null (n1 done first so n2 ready)
    svc.claimNode(run.l1SessionId, { nodeId: n1.id });
    svc.completeNode(run.l1SessionId, { nodeId: n1.id, evidence: 'n1 done' });
    svc.claimNode('dev-live', { nodeId: n2.id });
    const nodeRun = svc.db.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='running'").get(n2.id);
    assert.equal(nodeRun.session_id, inst.id, 'claim attributes the run to the L2 instance');
    svc.completeNode('dev-live', { nodeId: n2.id, evidence: 'done' });

    // L1 consults the completed L2 node → pending, consult.incoming reaches dev-live
    const c = svc.consult(run.l1SessionId, { title: '问一句', targetNodeKey: 'n2', question: '怎么实现的？' });
    assert.equal(c.status, 'pending');
    const m = svc.db.prepare('SELECT *, node_id from_node_id, actor_session_id from_session_id FROM task_requests WHERE kind=\'consult\' AND id=?').get(c.messageId);
    assert.ok(m.from_session_id, 'consult row carries the asking instance');
    assert.equal(m.target_session_id, inst.id, 'consult target points at the session row');
    assert.equal(m.target_runtime_session_id, 'dev-live', 'consult keeps the DSH runtime session id');
    const incoming = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='consult.incoming' AND state='pending'").all(run.taskId);
    assert.equal(incoming.length, 1);
    assert.equal(incoming[0].target_session_id, 'dev-live');
  } finally { close(svc, root); }
});

test('L2 ask_user (pending) answered in the inbox queues ask.answered to the L2 session', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const agentId = seedAgentId(svc, 'test_dev');
    const graph = publishGraph(svc, 'N1提问流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId, prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: 'N1提问', description: 'N1提问正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const n2 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n2'").get(run.taskId);
    svc.onSubagentStart({ id: 'dev-live', parentSessionId: run.l1SessionId });
svc.bindL2(run.l1SessionId, { childSessionId: 'dev-live', nodeId: n2.id, agentId: 'test_dev' });
    const role = svc.roleOf('dev-live');
    assert.ok(role.agentInstanceId, 'L2 instance bound');

    // No userQuestions channel → pending; actor_session_id must be set
    const result = await svc.askUser('dev-live', { question: '用哪个库？' });
    assert.equal(result.pending, true);
    const m = svc.db.prepare('SELECT * FROM task_requests WHERE kind=\'ask\' AND id=?').get(result.messageId);
    assert.ok(m.actor_session_id, 'N1: ask rows carry the asking instance');

    // Inbox answer (no hanging tool call) → ask.answered pushed to dev-live
    svc.answerAsk(result.messageId, '用 pg', 'ui-session-4');
    const pushed = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='ask.answered' AND state IN ('pending','sent')").all(run.taskId);
    assert.equal(pushed.length, 1, 'N1: ask.answered queued');
    assert.equal(pushed[0].target_session_id, 'dev-live', 'delivered to the asking L2 session');
  } finally { close(svc, root); }
});

test('unbound session calling consult/ask_user/notify_user gets actor/no-instance, never a DB CHECK error', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, '未绑定守卫', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '未绑定', description: '未绑定正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    // a session bound to the task but with NO session_id
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'naked', parentSessionId: run.l1SessionId });
    for (const call of [
      () => svc.consult('naked', { title: '问一句', targetNodeKey: 'n1', question: 'x' }),
      () => svc.askUser('naked', { question: 'x' }),
      () => svc.notifyUser('naked', { title: 'x' }),
    ]) {
      try { await call(); assert.fail('must throw'); }
      catch (e) { assert.equal(e.code, 'actor/no-instance'); }
    }
    assert.equal(
      svc.db.prepare('SELECT (SELECT count(*) FROM task_requests WHERE kind=\'consult\' AND task_id=?) + (SELECT count(*) FROM task_requests WHERE kind=\'ask\' AND task_id=?) + (SELECT count(*) FROM task_requests WHERE kind=\'notice\' AND task_id=?) n').get(run.taskId, run.taskId, run.taskId).n,
      0, 'nothing written',
    );
  } finally { close(svc, root); }
});

test('N2: a node assigned to the L1 own agent stays claimable by the L1', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, 'N2自领流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 's8', name: '验收', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_lead', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 's8' }, { fromKey: 's8', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: 'N2任务', description: 'N2任务正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const task = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(run.taskId);
    const s8 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='s8'").get(run.taskId);
    assert.equal(s8.assignee_agent_id, task.l1_agent_id, 'node assigned to the L1 own agent');
    const claim = svc.claimNode(run.l1SessionId, { nodeId: s8.id });
    assert.equal(claim.node.status, 'running', 'N2: L1 may claim its own agent node');
  } finally { close(svc, root); }
});
