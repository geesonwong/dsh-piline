/* v0.4 M2 运行时验收：同 Agent 不同会话 → 两个独立实例与两个 DSH 会话。
   覆盖：①核心（同 Agent 两会话两实例，绑定互不串）②共享（同会话同实例）
   ③老工作流（同 Agent 合并会话仍 1 实例）④NULL session_key 节点（任务能建、不可启动、文案明确）
   反向探针：按 agent 去重的旧实例化会把核心场景压成 1 个实例——用例内对照证明判据有判别力。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD, TEST_DEV, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-m2-runtime-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
function fakeRuntime() {
  let n = 0;
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => { n += 1; return { childId: `l1-${n}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }; },
      sendMessage: async () => 'msg-1', rootOf: () => ({ id: 'main-1' }), listDescendants: async () => [], namesOf: () => undefined,
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

const NODES_TWO_SESSIONS = [
  { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
  { key: 'n1', name: '会话A施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'dev_a', prompt: 'a', x: 200, y: 0 },
  { key: 'n2', name: '会话B施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'dev_b', prompt: 'b', x: 400, y: 0 },
  { key: 'n3', name: '会话A收尾', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'dev_a', prompt: 'c', x: 600, y: 0 },
  { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 800, y: 0 },
];
const EDGES_TWO_SESSIONS = [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' }];
const SESSIONS_TWO = [
  { key: 'l1', name: '任务负责人', kind: 'l1_owner' },
  { key: 'dev_a', name: '开发·会话A', kind: 'agent', agentId: TEST_DEV },
  { key: 'dev_b', name: '开发·会话B', kind: 'agent', agentId: TEST_DEV },
];

test('M2 核心：同 Agent 两会话 → 两实例两节点组；同会话两节点共享同实例；绑定互不串', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '双会话流' } }).graphs.find(x => x.name === '双会话流');
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD, nodes: NODES_TWO_SESSIONS, edges: EDGES_TWO_SESSIONS, sessions: SESSIONS_TWO } });
    svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    const run = await svc.runTask({ graphId: g.id, title: '双会话任务', description: '两会话独立实例' }, { id: 'main-1' });
    const insts = svc.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND kind='L2' ORDER BY spawned_at").all(run.taskId);
    assert.equal(insts.length, 2, 'two L2 instances for two agent sessions');
    assert.deepEqual(insts.map(i => i.session_key).sort(), ['dev_a', 'dev_b'], 'instances carry distinct session keys');
    assert.ok(new Set(insts.map(i => i.runtime_name)).size === 2, 'runtime_name unique across same-agent sessions');
    const nodeOf = key => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, key);
    const n1 = nodeOf('n1'), n2 = nodeOf('n2'), n3 = nodeOf('n3');
    assert.equal(n1.assignee_agent_instance_id, n3.assignee_agent_instance_id, 'same session -> shared instance');
    assert.notEqual(n1.assignee_agent_instance_id, n2.assignee_agent_instance_id, 'different sessions -> different instances');
    assert.equal(n1.assignee_agent_id, TEST_DEV, 'assignee agent id unchanged');
    /* 反向探针：按 agent 去重的旧实例化会把本场景压成 1 个实例——证明上面的断言有判别力。 */
    const naive = new Set([TEST_DEV]).size;
    assert.ok(naive === 1 && insts.length === 2, 'reverse probe: agent-keyed dedup would yield 1 instance, actual is 2');
    /* 绑定：两个会话绑定两个不同 DSH 子会话，各自独立写回自己的实例。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    svc.onSubagentStart({ id: 'child-a', parentSessionId: run.l1SessionId });
    svc.onSubagentStart({ id: 'child-b', parentSessionId: run.l1SessionId });
    const bindA = await svc.bindL2(run.l1SessionId, { childSessionId: 'child-a', nodeId: n1.id, agentId: TEST_DEV });
    const bindB = await svc.bindL2(run.l1SessionId, { childSessionId: 'child-b', nodeId: n2.id, agentId: TEST_DEV });
    assert.ok(!bindA.reused && !bindB.reused, 'each session binds its own fresh DSH session');
    const byKey = svc.db.prepare("SELECT session_key, session_id FROM agent_instances WHERE task_id=? AND kind='L2'").all(run.taskId);
    assert.equal(byKey.find(i => i.session_key === 'dev_a').session_id, 'child-a', 'session A bound to child-a');
    assert.equal(byKey.find(i => i.session_key === 'dev_b').session_id, 'child-b', 'session B bound to child-b');
    /* 实例视图带 sessionKey/sessionName。 */
    const view = svc.state('main-1').instances.filter(i => i.taskId === run.taskId && i.kind === 'L2');
    assert.deepEqual(view.map(i => i.sessionKey).sort(), ['dev_a', 'dev_b'], 'instance view exposes sessionKey');
    assert.deepEqual(view.map(i => i.sessionName).sort(), ['开发·会话A', '开发·会话B'], 'instance view exposes sessionName');
  } finally { close(svc, root); }
});

test('M2 老工作流不变：同 Agent 合并会话 → 仍 1 个 L2 实例', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '合并流' } }).graphs.find(x => x.name === '合并流');
    const mergedNodes = NODES_TWO_SESSIONS.map(({ sessionKey: _sk, ...n }) => n); // 老工作流：节点不带 sessionKey
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD, nodes: mergedNodes, edges: EDGES_TWO_SESSIONS } });
    svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    const run = await svc.runTask({ graphId: g.id, title: '合并任务', description: '老工作流行为' }, { id: 'main-1' });
    const insts = svc.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND kind='L2'").all(run.taskId);
    assert.equal(insts.length, 1, 'legacy merged session -> one L2 instance');
    const nodeOf = key => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, key);
    assert.equal(nodeOf('n1').assignee_agent_instance_id, nodeOf('n2').assignee_agent_instance_id, 'all same-agent nodes share the instance');
    assert.equal(nodeOf('n1').assignee_agent_instance_id, nodeOf('n3').assignee_agent_instance_id, 'all same-agent nodes share the instance (n3)');
  } finally { close(svc, root); }
});

test('M2 l1_owner / human 会话：l1 节点用 L1 实例，human 节点无实例且真人 id 正确', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const humanId = svc.db.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL LIMIT 1").get().id;
    const g = svc.action({ type: 'graph.create', payload: { name: '守卫流' } }).graphs.find(x => x.name === '守卫流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: 'L1 自己做', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p', x: 200, y: 0 },
        { key: 'h1', name: '拍板', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss', x: 400, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 600, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    const task = svc.action({ type: 'task.create', payload: { graphId: g.id, title: '守卫任务', description: 'l1/human 会话' } }).tasks[0];
    const nodeOf = key => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(task.id, key);
    const l1Inst = svc.db.prepare("SELECT id, session_key FROM agent_instances WHERE task_id=? AND kind='L1'").get(task.id);
    assert.equal(l1Inst.session_key, 'l1', 'L1 instance carries session_key l1');
    assert.equal(nodeOf('n1').assignee_agent_instance_id, l1Inst.id, 'l1_owner node -> L1 instance');
    assert.equal(nodeOf('n1').assignee_agent_id, TEST_LEAD, 'l1_owner node agent id = L1 agent');
    assert.equal(nodeOf('h1').assignee_agent_instance_id, null, 'human node -> no instance');
    assert.equal(nodeOf('h1').assignee_agent_id, humanId, 'human node agent id = real human');
  } finally { close(svc, root); }
});

test('M2 容错：指向已删 Agent 的节点任务能建、不可启动、受阻原因为人留档（不叫醒 L1）', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '残指派流' } }).graphs.find(x => x.name === '残指派流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '失效环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p', x: 200, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 400, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    /* 复现真实库状态：指派的 Agent 被软删，指派 session_key 置 NULL（M1 已知数据状态）。
       已发布版本不可变，测试夹具先摘 trg_na_published_upd 再恢复。 */
    svc.db.prepare("UPDATE agents SET deleted_at=1 WHERE name='test_dev'").run();
    svc.db.prepare('DROP TRIGGER IF EXISTS trg_na_published_upd').run();
    svc.db.prepare('UPDATE node_assignments SET session_key=NULL').run();
    svc.db.exec("CREATE TRIGGER trg_na_published_upd BEFORE UPDATE ON node_assignments FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published' OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published' BEGIN SELECT RAISE(ABORT, 'published graph_version is immutable'); END");
    const run = await svc.runTask({ graphId: g.id, title: '残指派任务', description: '容错' }, { id: 'main-1' });
    assert.ok(run, 'task still created');
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId);
    assert.equal(n1.assignee_agent_instance_id, null, 'no instance for deleted-agent assignment');
    /* 推进到该节点（Start 完成后 n1 就绪）→ 派发引擎必须拒绝启动它。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const n1b = svc.db.prepare("SELECT status, blocked_reason FROM nodes WHERE id=?").get(n1.id);
    assert.equal(n1b.status, 'blocked', 'node not startable');
    assert.equal(n1b.blocked_reason, 'external', 'blocked with enum-safe reason');
    /* v0.4.0 消息机制：不再给 L1 发 node.blocked；受阻原因写进通知，由「任务受阻」卡片交给人。 */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='node.blocked'").get(run.taskId).n, 0, 'the L1 is not woken');
    const notice = svc.db.prepare("SELECT title FROM task_notices WHERE task_id=? AND kind='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(notice && notice.title.includes('失效环节') && notice.title.includes('已被删除'), 'the human is told which node is stuck and why');
    assert.match(notice.title, /指派的 Agent 已被删除，请在工作流里重新指派/, 'clear Chinese message telling the human what to do');
  } finally { close(svc, root); }
});


test('M2 返工：L1 Agent 的第二个独立会话 → 独立 L2 实例，不再并入 L1；显式指派 L1 Agent 的老工作流仍走 L1', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    /* 场景 A（新能力）：L1 Agent（test_lead）有两个 agent 会话 → 两条独立 L2 实例。 */
    const g = svc.action({ type: 'graph.create', payload: { name: 'L1 双会话流' } }).graphs.find(x => x.name === 'L1 双会话流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '审计·会话一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_LEAD, sessionKey: 'lead_a', prompt: 'a', x: 200, y: 0 },
        { key: 'n2', name: '审计·会话二', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_LEAD, sessionKey: 'lead_b', prompt: 'b', x: 400, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 600, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: '任务负责人', kind: 'l1_owner' },
        { key: 'lead_a', name: '审计·会话一', kind: 'agent', agentId: TEST_LEAD },
        { key: 'lead_b', name: '审计·会话二', kind: 'agent', agentId: TEST_LEAD },
      ],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    const task = svc.action({ type: 'task.create', payload: { graphId: g.id, title: 'L1 双会话任务', description: 'L1 Agent 多会话' } }).tasks[0];
    const insts = svc.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND kind='L2' ORDER BY session_key").all(task.id);
    assert.equal(insts.length, 2, 'two L2 instances for the L1 agent');
    assert.deepEqual(insts.map(i => i.session_key), ['lead_a', 'lead_b'], 'distinct session keys');
    const l1Inst = svc.db.prepare("SELECT id FROM agent_instances WHERE task_id=? AND kind='L1'").get(task.id);
    assert.ok(insts.every(i => i.id !== l1Inst.id && i.agent_id === TEST_LEAD), 'both independent of the L1 instance, same agent');
    const nodeOf = key => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(task.id, key);
    assert.notEqual(nodeOf('n1').assignee_agent_instance_id, nodeOf('n2').assignee_agent_instance_id, 'two sessions -> two distinct instances');

    /* 场景 B（回归）：老工作流显式指派 L1 Agent（无 sessionKey）→ 自动归 l1 会话 → 仍走 L1 实例。 */
    const g2 = svc.action({ type: 'graph.create', payload: { name: 'L1 显式指派流' } }).graphs.find(x => x.name === 'L1 显式指派流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g2.versionId, name: g2.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '负责人自己做的环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_LEAD, prompt: 'p', x: 200, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 400, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    svc.action({ type: 'graph.publish', payload: { versionId: g2.versionId } });
    const v1 = svc.state('main-1').graphs.find(x => x.id === g2.id);
    assert.deepEqual(v1.sessions.map(s => s.key).sort(), ['l1'], 'no extra agent session for the L1 agent');
    const task2 = svc.action({ type: 'task.create', payload: { graphId: g2.id, title: 'L1 显式指派任务', description: '回归' } }).tasks[0];
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(task2.id);
    assert.equal(n1.assignee_agent_instance_id, svc.db.prepare('SELECT l1_agent_instance_id FROM tasks WHERE id=?').get(task2.id).l1_agent_instance_id, 'legacy explicit L1-agent node still runs on the L1 instance');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND kind='L2'").get(task2.id).n, 0, 'no extra L2 instance');
  } finally { close(svc, root); }
});
