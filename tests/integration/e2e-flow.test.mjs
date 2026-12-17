// Minimal synthetic workflow end-to-end: Start → N1 (L1 does it itself) →
// N2 (derived L2 Developer) → End, over the REAL PilineService (SQLite graph/
// task/node/lease/complete logic, dispatch outbox, dedupe, revisions) with a
// FAKE DSH subagent transport (startActivation/sendMessage recording) and a
// FAKE L1/L2 "brain" (the test issues the same piline_* tool calls the agents
// would make). onSubagentStart/onSubagentEnd are fired manually to emulate the
// DSH 'subagent/start' hook. Nothing else is stubbed.

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { sweepOnce } from '../../lib/host/dispatch.js';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-e2e-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* Fake DSH runtime: records every activation and message. startChild() mints a
   child id the way the real subagent tool would, so the test can emulate "L1
   derives L2". */
function fakeRuntime() {
  const calls = { activations: [], messages: [], children: [] };
  const fake = {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations.push(spec);
        return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async (sender, targetId, content) => {
        calls.messages.push({ sender: sender?.id, targetId, text: content?.[0]?.text || '' });
        return `msg-${calls.messages.length}`;
      },
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => calls.children.map(id => ({ id })),
    },
    /* v0.4.0：引擎代为派生 L2 时要把 L2 挂在 L1 的会话树下，所以 L1 必须是一个可取到的在线 Agent。 */
    agents: { get: id => (id === 'main-1' || String(id).startsWith('l1-child-') ? { id } : undefined) },
    calls,
    startChild(parentSessionId) {
      const id = `l2-child-${calls.children.length + 1}`;
      calls.children.push(id);
      return id;
    },
  };
  return fake;
}

/* Publishes the synthetic Start → N1(l1_owner) → N2(developer L2) → End graph
   through the real panel actions. */
async function publishSyntheticGraph(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: '合成两节点流' } });
  const graph = created.graphs.find(g => g.name === '合成两节点流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
      { key: 'n1', name: '需求澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '澄清需求并拆出验收点', x: 100, y: 80 },
      { key: 'n2', name: '编码实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '按需求实现并自测', x: 100, y: 160 },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 240 },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

async function publishHumanGraph(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: '人工闸门流' } });
  const graph = created.graphs.find(g => g.name === '人工闸门流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
      { key: 'h', name: '人工裁决', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss', x: 100, y: 80 },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 160 },
    ],
    edges: [{ fromKey: 'start', toKey: 'h' }, { fromKey: 'h', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

/* v0.4.0：顶层 L1 的派发走宿主会话消息（prompt），L2 仍走子代理 sendMessage。sentTo 同时看两条通道。 */
const sentTo = (fake, sessionId, type) => [
  ...fake.calls.messages.filter(m => m.targetId === sessionId && m.text.includes(`[PiLine ${type}]`)).map(m => ({ text: m.text, via: 'sendMessage' })),
  ...(fake.calls.sessions?.prompt || []).filter(p => p.sessionId === sessionId && JSON.stringify(p.content).includes(`[PiLine ${type}]`)).map(p => ({ text: p.content.map(c => c.text || '').join(''), via: 'prompt' })),
];

test('synthetic workflow: run→L1 N1→engine spawns L2→L2 N2→End, no L1 relay, no dupes, closed task stays closed', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const graph = await publishSyntheticGraph(svc);

    /* 1. task.run derives the L1 (real spawn path through the fake transport). */
    const run = await svc.runTask({ graphId: graph.id, title: '合成任务', description: '最小闭环：L1 做 N1，L2 做 N2，End 由 L1 收尾' }, { id: 'main-1' });
    assert.equal(run.l1Pending, false, 'L1 spawned');
    const l1 = run.l1SessionId;
    const prompt = fake.calls.activations[0].prompt[0].text;
    // L1 startup prompt carries the full protocol (temp dir + division of labor)
    assert.ok(prompt.includes(run.tempDir) && /\.piline\/tasks\/\d{6}-T\d{3,}/.test(run.tempDir), 'temp dir <YYMMDD>-T<3-digit id> injected');
    assert.ok(prompt.includes('默认在此目录内协作'), 'default-dir collaboration contract');
    /* v0.4.0 消息机制：L1 只做 l1_owner 环节；指派给别人的环节由引擎派生 L2，L1 不派生、不转交。 */
    assert.ok(prompt.includes('l1_owner'), 'who does what: only l1_owner nodes are the L1\'s own work');
    assert.ok(prompt.includes('由引擎直接派生 L2') && prompt.includes('不要自己派生 L2'), 'the L1 is told the engine derives L2s and it must not');
    assert.ok(prompt.includes('不能代做'), 'human nodes are never done by agents');
    assert.ok(prompt.includes('piline_node_complete'), 'completion is mandatory');
    assert.ok(prompt.includes('dispatch') && prompt.includes('不要自己猜'), 'engine dispatches the next node');

    /* 2. Engine queued the Start node for the L1 (start is L1 work since 2026-12-08). */
    assert.equal(await sweepOnce(svc), 1, 'Start node.ready delivered to L1');
    /* 首条 node.ready 是开始节点（派工文本里带节点名）。 */
    assert.ok(sentTo(fake, l1, 'node.ready')[0].text.includes('开始'), 'Start node is dispatched first');
    assert.equal(sentTo(fake, l1, 'node.ready')[0].via, 'prompt', 'top-level L1 is reached through its own session');
    assert.equal(sentTo(fake, l1, 'task.l1-start-prompt').length, 0, 'the task brief itself is not an engine dispatch');
    /* L1 executes the Start node, then the first business node becomes ready. */
    passStartNode(svc, l1, run.taskId);
    assert.equal(await sweepOnce(svc), 1, 'first business node.ready delivered to L1');
    assert.equal(sentTo(fake, l1, 'node.ready').length, 2, 'Start + first business node');

    /* 3. L1 claims and completes N1 itself (l1_owner node). */
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n1 = nodes.find(n => n.template_node_key === 'n1');
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: 'notes/需求澄清.md 已落盘' });
    /* v0.4.0 消息机制：N2 就绪但没有在线会话 → 不再叫醒 L1 去派生，引擎自己派生 L2 并直接派活。 */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_session_id=? AND JSON_EXTRACT(payload_json,'$.requires')='L2'").get(run.taskId, l1).n, 0, 'no derive-L2 notice to the L1');
    assert.equal(fake.calls.activations.length, 1, 'so far only the L1 was started');

    /* 4. 引擎代为派生 L2：挂在 L1 的会话树下（L2 仍属 L1 名下），l2Prompt 与过去 L1 交出的同构。 */
    const spawned = await sweepSpawnL2(svc);
    assert.equal(spawned, 1, 'the engine spawned exactly one L2');
    assert.equal(fake.calls.activations.length, 2);
    const spawn = fake.calls.activations[1];
    assert.equal(String(spawn.parent?.id), l1, 'the L2 is attached under the L1 session tree');
    const l2Prompt = spawn.prompt[0].text;
    assert.ok(l2Prompt.includes(run.tempDir), 'l2Prompt carries the task temp dir');
    assert.ok(/\.piline\/tasks\/\d{6}-T\d{3,}/.test(l2Prompt), 'l2Prompt carries .piline/tasks/<YYMMDD>-T<nnn>');
    assert.ok(l2Prompt.includes('默认在此目录内协作'), 'l2Prompt carries the dir contract');
    assert.ok(l2Prompt.includes('编码实现'), 'l2Prompt names the L2 node');
    assert.ok(l2Prompt.includes('piline_node_claim') && l2Prompt.includes('piline_node_complete'), 'l2Prompt tells L2 how to work');
    assert.ok(l2Prompt.includes('最小闭环'), 'l2Prompt carries the task description');
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    assert.ok(l2, 'the L2 instance is bound');
    assert.equal(svc.db.prepare('SELECT parent_session_id FROM agent_sessions WHERE session_id=?').get(l2).parent_session_id, l1, 'L2 still belongs to the L1');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='node.ready' AND target_session_id=?").get(run.taskId, l2).n, 1, 'node.ready enqueued directly for the L2');

    /* 5. The spawn sweep is idempotent: a second pass spawns nothing new. */
    assert.equal(await sweepSpawnL2(svc), 0, 'second spawn sweep is a no-op');
    assert.equal(fake.calls.activations.length, 2, 'no duplicate L2');
    assert.equal(await sweepOnce(svc), 1, 'node.ready delivers once to the L2');
    assert.equal(sentTo(fake, l2, 'node.ready').length, 1, 'L2 got exactly one node.ready');
    assert.equal(await sweepOnce(svc), 0, 'second sweep is a no-op (no duplicates)');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='node.ready' AND target_session_id=?").get(run.taskId, l2).n, 1);

    /* 6. L2 completes N2 → End becomes ready; the L1 then performs the End step. */
    const pendingBeforeClose = svc.db.prepare("SELECT count(*) n FROM dispatches WHERE state='pending'").get().n;
    svc.claimNode(l2, { nodeId: n2.id });
    svc.completeNode(l2, { nodeId: n2.id, evidence: 'work/实现.diff + 单测绿' });
    const midTask = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(run.taskId);
    assert.equal(midTask.status, 'running', 'End is still the L1 job');
    passEndNode(svc, l1, run.taskId);
    const task = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(run.taskId);
    assert.equal(task.status, 'completed');
    assert.equal(task.outcome, 'success');
    assert.ok(task.completed_end_node_id, 'End node recorded');
    assert.equal(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(n2.id).status, 'completed');

    /* 7. The completion transaction enqueued exactly one 'task.nearing-end'
       notice for the L1; after the terminal state nothing NEW is dispatched
       and agents cannot reopen anything. */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE state='pending'").get().n, pendingBeforeClose + 1, 'only the nearing-end notice');
    assert.throws(() => svc.completeNode(l2, { nodeId: n2.id, evidence: 'again' }), /closed/);
    assert.throws(() => svc.claimNode(l2, { nodeId: n2.id }), /closed/);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE state='pending'").get().n, pendingBeforeClose + 1, 'terminal task spawns no further dispatch');
    assert.equal(await sweepOnce(svc), 1, 'nearing-end notice delivers once');
    assert.equal(await sweepOnce(svc), 0, 'nothing left to deliver');
  } finally { close(svc, root); }
});

test('L2 never crosses into human gates, foreign nodes or foreign tasks', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const agentGraph = await publishSyntheticGraph(svc);
    const humanGraph = await publishHumanGraph(svc);

    const agentRun = await svc.runTask({ graphId: agentGraph.id, title: '越权主任务', description: 'L2 权限边界' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, agentRun.l1SessionId, agentRun.taskId);
    const l1 = agentRun.l1SessionId;
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=?').all(agentRun.taskId);
    const n1 = nodes.find(n => n.template_node_key === 'n1');
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    const endNode = nodes.find(n => n.node_role === 'end');
    const child = fake.startChild(l1);
    svc.onSubagentStart({ id: child, parentSessionId: l1 });
    const bind = await svc.bindL2(l1, { childSessionId: child, agentId: 'test_dev', nodeId: n2.id });
    assert.equal(bind.nodeId, n2.id);

    // bindL2 refuses human nodes and markers outright — in the human task the
    // L1 binds a plain L2, then tries to point it at the human node.
    const humanRun = await svc.runTask({ graphId: humanGraph.id, title: '人工任务', description: 'human gate 结构隔离' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, humanRun.l1SessionId, humanRun.taskId);
    const l1b = humanRun.l1SessionId;
    const humanNodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=?').all(humanRun.taskId);
    const hNode = humanNodes.find(n => n.template_node_key === 'h');
    const child2 = fake.startChild(l1b);
    svc.onSubagentStart({ id: child2, parentSessionId: l1b });
    await svc.bindL2(l1b, { childSessionId: child2, agentId: 'test_lead' }); // 带 Agent 身份的普通绑定（E：无身份绑定已被 agent/unresolved 拒绝）
    await assert.rejects(() => svc.bindL2(l1b, { childSessionId: child2, nodeId: hNode.id }), /agent node/, 'human node cannot be bound to an L2');
    await assert.rejects(() => svc.bindL2(l1, { childSessionId: child, nodeId: endNode.id }), /agent node/, 'End marker cannot be bound to an L2');

    // engine marks the human node blocked for the user, never dispatched to agents
    assert.equal(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(hNode.id).status, 'blocked');
    const humanDispatch = svc.db.prepare("SELECT target_role FROM dispatches WHERE task_id=? AND node_id=?").all(humanRun.taskId, hNode.id);
    assert.ok(humanDispatch.every(d => d.target_role !== 'L2'), 'human gate is never dispatched to an L2');

    // a bound L2 cannot claim/complete human nodes even inside its own task
    assert.throws(() => svc.claimNode(child2, { nodeId: hNode.id }), /human/i, 'L2 cannot claim human nodes');
    assert.throws(() => svc.completeNode(child2, { nodeId: hNode.id, evidence: 'x' }), /human|人工/, 'L2 cannot complete human nodes');
    // the agent-task L2 stays inside its bound node; markers/foreign tasks refused
    assert.throws(() => svc.claimNode(child, { nodeId: n1.id }), /bound node/i, 'L2 stays inside its bound node');
    /* 2026-12-08：开始/结束节点由任务负责人（L1）承接——L2 仍不得领取。 */
    assert.throws(() => svc.claimNode(child, { nodeId: endNode.id }), /负责人|L1/i, 'L2 cannot claim start/end nodes');
    assert.throws(() => svc.completeNode(child2, { taskId: agentRun.taskId, nodeId: n2.id, evidence: 'x' }), /Cross-task|forbidden/i, 'cross-task is forbidden');
  } finally { close(svc, root); }
});
