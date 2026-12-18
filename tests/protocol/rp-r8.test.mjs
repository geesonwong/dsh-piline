// RP 第 14 轮（workflow-spec §8.3）：
//   R8-1 工作流归档动作（piline_workflow_delete / graph.archive）：无引用可归档、
//        有引用仍归档但返回被引用 Task 数、缺 confirm 不落写、clone:* 拒绝；
//   R8-2 同一 Agent 的两个节点共用同一条 L2 实例（存活会话一律复用，reused:true，
//        node.ready 发给实例会话）；实例会话已 closed 才允许重派并更新会话。
// 写法沿用 e2e-flow / rp-r4：真实 PilineService + 假 DSH subagent transport。

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { sweepOnce } from '../../lib/host/dispatch.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-r8-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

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
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    calls,
    startChild() {
      const id = `l2-child-${calls.children.length + 1}`;
      calls.children.push(id);
      return id;
    },
  };
  return fake;
}

/* Start → N1(l1_owner) → N2(developer) → N3(developer) → End：同一 Agent 两个节点。 */
function publishSameAgentGraph(svc, name) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
      { key: 'n1', name: '需求澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '澄清需求', x: 100, y: 80 },
      { key: 'n2', name: '编码实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '实现', x: 100, y: 160 },
      { key: 'n3', name: '补充实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '续做', x: 100, y: 240 },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 320 },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

/* R8-1: archive action — no references. */
test('archive: unreferenced workflow archives (soft), leaves listings, refuses clone ids and missing confirm', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    const created = svc.action({ type: 'graph.create', payload: { name: '可归档流' } });
    const graph = created.graphs.find(g => g.name === '可归档流');

    /* missing confirm → confirmationNeeded, no write */
    const ask = svc.archiveGraph({ graphId: graph.id });
    assert.equal(ask.confirmationNeeded, true);
    assert.equal(svc.db.prepare('SELECT archived_at FROM graphs WHERE id=?').get(graph.id).archived_at, null, 'no write without confirm');

    /* clone snapshots are engine-internal and refused */
    assert.throws(() => svc.archiveGraph({ graphId: 'clone:graph:whatever', confirm: true }), err => err?.code === 'graph/shared');

    /* confirm:true → soft archive */
    const r = svc.archiveGraph({ graphId: graph.id, confirm: true });
    assert.equal(r.archived, graph.id);
    assert.equal(r.referencedTasks, 0);
    assert.ok(svc.db.prepare('SELECT archived_at FROM graphs WHERE id=?').get(graph.id).archived_at > 0, 'archived_at set');
    assert.ok(!svc.state().graphs.some(g => g.id === graph.id), 'archived graph leaves the listing');

    /* the tool wraps the same action and keeps the confirm gate */
    assert.throws(() => svc.action({ type: 'graph.archive', payload: {} }), err => err?.code === 'graph/not-found', 'archive needs a graphId');
  } finally { close(svc, root); }
});

/* R8-1: archive with a task pinned → still soft-archive only, count returned. */
test('archive: task-pinned workflow archives softly and reports referencedTasks', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    const created = svc.action({ type: 'graph.create', payload: { name: '被引用流' } });
    const graph = created.graphs.find(g => g.name === '被引用流');
    svc.action({ type: 'graph.save', payload: {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '唯一环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '做', x: 100, y: 80 },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 160 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
    svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '钉住的任务', description: '任务引用了该工作流的已发布版本' } });

    const r = svc.archiveGraph({ graphId: graph.id, confirm: true });
    assert.equal(r.archived, graph.id, 'soft archive always allowed — hard delete never happens');
    assert.equal(r.referencedTasks, 1, 'referenced task count is returned');
    assert.equal(r.onlyArchive, true);
  } finally { close(svc, root); }
});

/* R8-2: same agent, two nodes, one L2 instance — live session is reused. */
test('bind reuse: second bind of the same agent reuses the live instance session', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const graph = publishSameAgentGraph(svc, '同 Agent 复用流');
    const run = await svc.runTask({ graphId: graph.id, title: '复用任务', description: '同一 Agent 两个节点共用一条 L2 实例' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const l1 = run.l1SessionId;
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n1 = nodes.find(n => n.template_node_key === 'n1');
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    const n3 = nodes.find(n => n.template_node_key === 'n3');
    const devId = svc.db.prepare('SELECT id FROM agents WHERE name=?').get('test_dev').id;

    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: 'notes/澄清.md' });
    const l2a = fake.startChild();
    svc.onSubagentStart({ id: l2a, parentSessionId: l1, provider: 'spawn' });
    const bind1 = await svc.bindL2(l1, { childSessionId: l2a, agentId: 'test_dev', nodeId: n2.id });
    assert.notEqual(bind1.reused, true, 'first bind claims the instance session');
    const inst = () => svc.db.prepare('SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=?').get(run.taskId, devId);
    assert.equal(inst().session_id, l2a);
    svc.claimNode(l2a, { nodeId: n2.id });
    svc.completeNode(l2a, { nodeId: n2.id, evidence: 'work/a.diff' });

    /* L1 (wrongly, per old skill wording) derives a second child for n3. */
    const l2b = fake.startChild();
    svc.onSubagentStart({ id: l2b, parentSessionId: l1, provider: 'spawn' });
    const bind2 = await svc.bindL2(l1, { childSessionId: l2b, agentId: 'test_dev', nodeId: n3.id });
    assert.equal(bind2.reused, true, 'live instance session is reused, not replaced');
    assert.equal(bind2.reusedSessionId, l2a, 'the L1 is told which session to hand the node to');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM agent_sessions WHERE task_id=? AND agent_id=?').get(run.taskId, devId).n, 1, 'still exactly one instance for the agent');
    assert.equal(inst().session_id, l2a, 'instance session untouched');
    const target = svc.db.prepare("SELECT target_session_id FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready'").get(run.taskId, n3.id);
    assert.equal(target.target_session_id, l2a, 'node.ready for n3 routes to the instance session');
    assert.equal(await sweepOnce(svc) >= 0, true);
    const delivered = fake.calls.messages.filter(m => m.targetId === l2a && m.text.includes('[PiLine node.ready]') && m.text.includes('补充实现'));
    assert.ok(delivered.length >= 1, 'the reused session actually receives the n3 ready notice');

    /* n3 done by the SAME session → End becomes ready; the L1 then closes it. */
    svc.claimNode(l2a, { nodeId: n3.id });
    svc.completeNode(l2a, { nodeId: n3.id, evidence: 'work/b.diff' });
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'running', 'End waits for the L1');
    passEndNode(svc, l1, run.taskId);
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'completed');
  } finally { close(svc, root); }
});

/* R8-2: closed instance session → re-derive is allowed and updates the session. */
test('bind reuse: closed instance session lets a new child take over', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const graph = publishSameAgentGraph(svc, '重派流');
    const run = await svc.runTask({ graphId: graph.id, title: '重派任务', description: '实例会话关闭后允许重派' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const l1 = run.l1SessionId;
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n1 = nodes.find(n => n.template_node_key === 'n1');
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    const n3 = nodes.find(n => n.template_node_key === 'n3');
    const devId = svc.db.prepare('SELECT id FROM agents WHERE name=?').get('test_dev').id;

    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: 'notes/澄清.md' });
    const l2a = fake.startChild();
    svc.onSubagentStart({ id: l2a, parentSessionId: l1, provider: 'spawn' });
    await svc.bindL2(l1, { childSessionId: l2a, agentId: 'test_dev', nodeId: n2.id });

    /* the L2 genuinely finished → its session is closed */
    svc.db.prepare("UPDATE agent_sessions SET status='closed' WHERE session_id=?").run(l2a);
    const l2c = fake.startChild();
    svc.onSubagentStart({ id: l2c, parentSessionId: l1, provider: 'spawn' });
    const bind = await svc.bindL2(l1, { childSessionId: l2c, agentId: 'test_dev', nodeId: n3.id });
    assert.notEqual(bind.reused, true, 'closed session does not count as reusable');
    const inst = svc.db.prepare('SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=?').get(run.taskId, devId);
    assert.equal(inst.session_id, l2c, 'instance session updated to the new child');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM agent_sessions WHERE task_id=? AND agent_id=?').get(run.taskId, devId).n, 1);
  } finally { close(svc, root); }
});

/* R8-3（第 4 项追加）：collab（人机协作）节点——本期只做标识与校验，引擎按 agent 处理。 */
test('collab: publishable with an Agent assignee, rejected without, and it stops at the human gate', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    /* collab + Agent 指派 → 可保存可发布 */
    const created = svc.action({ type: 'graph.create', payload: { name: '协作流' } });
    const graph = created.graphs.find(g => g.name === '协作流');
    svc.action({ type: 'graph.save', payload: {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '人机共编', nodeRole: 'normal', kind: 'collab', assigneeKind: 'agent', agentId: 'test_dev', prompt: '人机协作完成本环节', x: 100, y: 80 },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 160 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    const check = svc.validateGraph(graph.versionId);
    assert.equal(check.ok, true, `collab node with an Agent is publishable: ${check.errors.join(';')}`);
    svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
    const stored = svc.db.prepare("SELECT kind FROM graph_nodes WHERE graph_version_id=? AND key='n1'").get(graph.versionId);
    assert.equal(stored.kind, 'collab', 'collab kind persists');

    /* collab 缺 Agent 指派 → 发布校验报错 */
    const created2 = svc.action({ type: 'graph.create', payload: { name: '协作流缺指派' } });
    const graph2 = created2.graphs.find(g => g.name === '协作流缺指派');
    svc.action({ type: 'graph.save', payload: {
      versionId: graph2.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '人机共编', nodeRole: 'normal', kind: 'collab', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'x', x: 100, y: 80 },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 160 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    /* 把指派抽掉（模拟漏配），发布必须被 validate 拦下 */
    svc.db.prepare('DELETE FROM node_assignments WHERE graph_version_id=?').run(graph2.versionId);
    const check2 = svc.validateGraph(graph2.versionId);
    assert.equal(check2.ok, false, 'collab without an Agent fails validation');
    assert.throws(() => svc.action({ type: 'graph.publish', payload: { versionId: graph2.versionId } }), err => err?.code === 'graph/invalid');

    /* 引擎按 agent 节点处理：任务快照保留 collab，bindL2 接受 collab 节点 */
    const run = await svc.runTask({ graphId: graph.id, title: '协作任务', description: 'collab 运行时按 agent 处理（语义另案）' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const snap = svc.db.prepare("SELECT kind FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId);
    assert.equal(snap.kind, 'collab', 'task snapshot keeps the collab kind');
    const l1 = run.l1SessionId;
    await sweepOnce(svc);
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId);
    const l2 = fake.startChild();
    svc.onSubagentStart({ id: l2, parentSessionId: l1, provider: 'spawn' });
    const bind = await svc.bindL2(l1, { childSessionId: l2, agentId: 'test_dev', nodeId: n1.id });
    assert.equal(bind.agentId, 'test_dev', 'collab binds like an agent node');
    svc.claimNode(l2, { nodeId: n1.id });
    /* 2026-12-10 Geeson 订：人机协作节点交付后停在人工闸门，人放行才推进。
       原先这里断言「按 agent 节点直接推进」，该口径已被这条决定取代。 */
    const delivered = svc.completeNode(l2, { nodeId: n1.id, evidence: 'work/collab.md' });
    assert.equal(delivered.pendingHuman, true, 'collab delivery waits for a human');
    const parked = svc.db.prepare('SELECT status, blocked_reason FROM nodes WHERE id=?').get(n1.id);
    assert.equal(parked.status, 'blocked');
    assert.equal(parked.blocked_reason, 'human');
    svc.applyHumanGate({ taskId: run.taskId, nodeId: n1.id, verdict: 'approve', note: '人已确认', sessionId: l1 });
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'running', 'End waits for the L1');
    passEndNode(svc, l1, run.taskId);
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'completed');
  } finally { close(svc, root); }
});

/* RP §15.2：任务编号三位制——显示补零；按编号解析同时接受 T06 与 T006。 */
test('task numbers: three-digit display and dual-format ref resolution', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    const created = svc.action({ type: 'graph.create', payload: { name: '编号流' } });
    const graph = created.graphs.find(g => g.name === '编号流');
    svc.action({ type: 'graph.save', payload: {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '做', x: 100, y: 80 },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 160 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
    await svc.runTask({ graphId: graph.id, title: '编号任务', description: '三位编号' }, { id: 'main-1' });
    const st = svc.state();
    const t = st.tasks.find(x => x.title === '编号任务');
    assert.match(t.displayId, /^T\d{3}$/, `displayId is three digits: ${t.displayId}`);

    /* 旧两位编号也解析得到同一任务（legacy 不回迁，只兼容） */
    svc.db.prepare('UPDATE tasks SET display_id=? WHERE id=?').run('T06', t.id);
    const a = svc.resolveTaskRef('T06');
    const b = svc.resolveTaskRef('T006');
    assert.ok(a && b && a.id === b.id && a.id === t.id, 'T06 and T006 resolve to the same task');
    assert.equal(svc.state().tasks.find(x => x.id === t.id).displayId, 'T006', 'display pads to three digits');
  } finally { close(svc, root); }
});

test('R8-3 v0.6：删除工作区工作流时，只连带删除它专属且未被别处引用的归属 Skill', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const { exclusiveOwnedSkillNames, detachOwnedSkillFromGraph } = await import('../../lib/host/domain/workflow.js');
  try {
    const mk = (name) => { const c = svc.action({ type: 'graph.create', payload: { name } }); const g = c.graphs.find(x => x.name === name);
      svc.action({ type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: 'test_lead', nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'work', name: 'W', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' }], edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }] } });
      return svc.state().graphs.find(x => x.name === name); };
    const a = mk('甲流程'), b = mk('乙流程');
    const setOwned = (g, json, skills) => svc.db.prepare('UPDATE graph_nodes SET owned_skills_json=?, skills_json=? WHERE graph_version_id=? AND key=?').run(json, skills, g.versionId, 'work');
    setOwned(a, JSON.stringify([{ name: 'only-a' }, { name: 'shared-kit' }]), JSON.stringify(['only-a', 'shared-kit']));
    setOwned(b, JSON.stringify([{ name: 'shared-kit' }]), JSON.stringify(['shared-kit']));
    assert.deepEqual(exclusiveOwnedSkillNames(svc.db, a.id), ['only-a'], '只认领“只有甲流程在用”的 Skill');
    assert.deepEqual(exclusiveOwnedSkillNames(svc.db, b.id), [], '乙流程的 Skill 与甲共用，不删');
    assert.equal(detachOwnedSkillFromGraph(svc.db, a.id, 'only-a'), 1);
    const left = svc.db.prepare('SELECT owned_skills_json, skills_json FROM graph_nodes WHERE graph_version_id=? AND key=?').get(a.versionId, 'work');
    assert.deepEqual(JSON.parse(left.owned_skills_json), [{ name: 'shared-kit' }], '从甲的节点上摘掉专属 Skill，共用的保留');
    assert.deepEqual(JSON.parse(left.skills_json), ['shared-kit']);
    assert.equal(svc.db.prepare('SELECT owned_skills_json FROM graph_nodes WHERE graph_version_id=? AND key=?').get(b.versionId, 'work').owned_skills_json, JSON.stringify([{ name: 'shared-kit' }]), '不动乙流程');
  } finally { close(svc, root); }
});
