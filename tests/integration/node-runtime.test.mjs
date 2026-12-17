// Node-level Skills & Session-level default model (v24 / M10): node skills_json,
// graph_sessions.model, effective runtime resolution (Agent ∪ node Skills, session
// model with fallback to DSH default), dispatch payload, L1 agentOptions.model rule
// and instantiate/newDraft persistence. Real PilineService over SQLite.

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PilineService, sanitizeNodeList, nodeListJson, nodeSkills, mergeSkills, isProviderModel, nodeView,
} from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-node-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  /* 发布前技能校验需要宿主清单：给一个覆盖本文件引用技能的桩。 */
  ctx.skills = { list: async () => ['piline-lifecycle', 'kit-mail', 'kit-report', 'skill-a', 'skill-b', 'skill-c', 'node-skill', 'agent-skill']
    .map(name => ({ name, source: 'user-agents' })) };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* The spawn provider advertises the agentOptions capability, exactly like the
   in-process DSH provider, so the L1 model rule is observable end to end. */
function fakeRuntime() {
  const calls = { activations: [] };
  const fake = {
    subagents: {
      getProvider: name => (name === 'spawn'
        ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) }
        : undefined),
      startActivation: async spec => {
        calls.activations.push(spec);
        return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    calls,
  };
  return fake;
}

async function publishGraph(svc, name, nodes, edges, sessions) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes, edges, ...(sessions ? { sessions } : {}) } });
  await svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

function createTask(svc, graphId, title) {
  const state = svc.action({ type: 'task.create', payload: { graphId, title, description: `${title} 的正文` } });
  return state.tasks.find(t => t.title === title);
}

const setAgentRuntime = (svc, agentId, { skills }) =>
  svc.action({ type: 'agent.save', payload: { agentId, skills } });

test('sanitizeNodeList/nodeListJson: trim, drop empty, de-duplicate, cap, always a JSON array string', () => {
  assert.deepEqual(sanitizeNodeList(['kit-mail', ' kit-mail ', '', '   ', 'x'.repeat(200), null]), ['kit-mail', 'x'.repeat(120)]);
  assert.deepEqual(sanitizeNodeList('["a","b","a"]'), ['a', 'b'], 'JSON text is parsed');
  assert.deepEqual(sanitizeNodeList('not json'), []);
  assert.deepEqual(sanitizeNodeList(null), []);
  assert.equal(sanitizeNodeList(Array.from({ length: 60 }, (_, i) => `skill-${i}`)).length, 50, 'at most 50 entries');
  assert.equal(nodeListJson(['a', 'a', '']), '["a"]');
  assert.equal(JSON.parse(nodeListJson([])).length, 0);
  assert.deepEqual(mergeSkills(['a', 'b'], ['b', 'c']), ['a', 'b', 'c'], 'union keeps agent order first');
  assert.equal(isProviderModel('zai/glm-5.3-flash'), true);
  assert.equal(isProviderModel('glm-5.3-flash'), false);
  assert.equal(isProviderModel('zai/'), false);
  assert.equal(isProviderModel('a/b/c'), false);
});

test('nodeSkills reads the node list column and tolerates broken data', () => {
  const row = { key: 'n1', skillsJson: '["kit-mail","kit-mail",""]' };
  assert.deepEqual(nodeSkills(row), ['kit-mail']);
  assert.deepEqual(nodeSkills({ skills_json: '{oops' }), [], 'bad JSON is an empty list, never a throw');
  const view = nodeView({ key: 'n1', nodeRole: 'normal', skillsJson: '["a"]' });
  assert.deepEqual([view.role, view.skills], ['normal', ['a']]);
  assert.equal('models' in view, false, 'v24: nodeView no longer exposes models');
  assert.equal('skillsJson' in view, false, 'raw list columns do not leak to the panel');
});

test('graph nodes persist skills and sessions persist model', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const graph = await publishGraph(svc, '持久化流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', sessionKey: 's_dev', prompt: '实现', skills: ['kit-mail', 'kit-report', 'kit-mail'] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }], [
      { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: '' },
      { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: 'test_dev', model: 'zai/glm-5.3-flash' },
    ]);
    const n1 = graph.nodes.find(n => n.key === 'n1');
    assert.deepEqual(n1.skills, ['kit-mail', 'kit-report']);
    assert.equal('models' in n1, false);
    const stored = svc.db.prepare("SELECT skills_json s FROM graph_nodes WHERE graph_version_id=? AND key='n1'").get(graph.versionId);
    assert.equal(stored.s, '["kit-mail","kit-report"]', 'stored as a JSON array string');
    assert.equal(graph.sessions.find(s => s.key === 's_dev')?.model, 'zai/glm-5.3-flash');
    const start = svc.db.prepare("SELECT skills_json s FROM graph_nodes WHERE graph_version_id=? AND key='start'").get(graph.versionId);
    assert.equal(start.s, '[]', 'nodes without skills keep the empty default');
  } finally { close(svc, root); }
});

test('effective Skills are the union of the Agent Skills and the node Skills', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    setAgentRuntime(svc, 'test_dev', { skills: ['skill-a', 'skill-b'] });
    const graph = await publishGraph(svc, '求并集流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '实现', skills: ['skill-b', 'skill-c'] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const task = createTask(svc, graph.id, '并集任务');
    const node = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(task.id);
    const runtime = svc.effectiveNodeRuntime(svc.db, task.id, node);
    assert.deepEqual(runtime.skills, ['skill-a', 'skill-b', 'skill-c'], 'agent first, then node, de-duplicated');
    assert.deepEqual(runtime.nodeSkills, ['skill-b', 'skill-c']);
    assert.equal(runtime.agentId, 'test_dev');
  } finally { close(svc, root); }
});

test('effective model: session model wins, empty falls back to null (DSH default)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const graph = await publishGraph(svc, '模型优先流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'withModel', name: '带模型', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', sessionKey: 's_m', prompt: '实现' },
      { key: 'withoutModel', name: '无模型', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', sessionKey: 's_def', prompt: '实现' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [
      { fromKey: 'start', toKey: 'withModel' }, { fromKey: 'withModel', toKey: 'withoutModel' }, { fromKey: 'withoutModel', toKey: 'end' },
    ], [
      { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: '' },
      { key: 's_m', name: 'L2 test_dev', kind: 'agent', agentId: 'test_dev', model: 'bailian/qwen-plus' },
      { key: 's_def', name: 'L2 test_dev 2', kind: 'agent', agentId: 'test_dev', model: '' },
    ]);
    const task = createTask(svc, graph.id, '模型任务');
    const withModel = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='withModel'").get(task.id);
    const withoutModel = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='withoutModel'").get(task.id);
    assert.equal(svc.effectiveNodeRuntime(svc.db, task.id, withModel).model, 'bailian/qwen-plus', 'session model used');
    assert.equal(svc.effectiveNodeRuntime(svc.db, task.id, withoutModel).model, null, 'empty session model falls back to null (DSH default)');
  } finally { close(svc, root); }
});

test('dispatch payload carries the effective skills and session model', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    setAgentRuntime(svc, 'test_lead', { skills: ['skill-a', 'skill-b'] });
    const graph = await publishGraph(svc, '派发载荷流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', sessionKey: 'l1', prompt: '澄清需求', skills: ['node-skill'] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }], [
      { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'bailian/qwen-plus' },
    ]);
    const run = await svc.runTask({ graphId: graph.id, title: '载荷任务', description: '载荷任务正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    assert.equal(run.l1Pending, false, 'L1 spawned');
    /* 2026-12-08：首条 node.ready 是开始节点（无 Skills）；这里要看业务节点 n1 的载荷。 */
    const row = svc.db.prepare(`SELECT d.* FROM dispatches d JOIN nodes n ON n.id=d.node_id
      WHERE d.task_id=? AND d.type='node.ready' AND d.state='pending' AND n.template_node_key='n1'`).get(run.taskId);
    assert.ok(row, 'the business node.ready is queued');
    const payload = JSON.parse(row.payload_json);
    assert.deepEqual(payload.skills, ['skill-a', 'skill-b', 'node-skill'], 'payload.skills is the effective union');
    assert.equal(payload.model, 'bailian/qwen-plus', 'payload.model is the session model');
    assert.equal(payload.modelProvider, 'bailian', 'payload.modelProvider is split provider');
    assert.equal(payload.modelId, 'qwen-plus', 'payload.modelId is split model');
    assert.equal(payload.sessionKey, 'l1', 'payload.sessionKey is node sessionKey');
    assert.deepEqual(payload.nodeSkills, ['node-skill']);
    assert.equal('nodeModels' in payload, false, 'v24: payload no longer carries nodeModels');
  } finally { close(svc, root); }
});

test('L1 startActivation gets agentOptions.model from l1 session model when valid, omits when empty', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const graphWithModel = await publishGraph(svc, 'L1带模型流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', sessionKey: 'l1', prompt: '澄清需求' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }], [
      { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.3-flash' },
    ]);

    await svc.runTask({ graphId: graphWithModel.id, title: 'L1带模型', description: 'L1 带模型正文' }, { id: 'main-1' });
    const picked = fake.calls.sessions.selectModel[0];
    assert.deepEqual({ provider: picked?.provider, model: picked?.model }, { provider: 'zai', model: 'glm-5.3-flash' }, 'v0.4.0：L1 会话模型经 selectModel 设到顶层会话上');
    assert.ok(String(picked?.sessionId || '').length > 0, 'selectModel 指向本次新建的 L1 会话');
    assert.deepEqual(fake.calls.activations[0].agentOptions, { provider: 'zai', model: 'glm-5.3-flash' }, '（夹具把模型回填成 agentOptions 形状，保持下游断言不变）');
    const prompt = fake.calls.activations[0].prompt[0].text;
    assert.ok(prompt.includes('派发 payload 的 `skills` 已经是并集'), 'protocol states Skills are already the union');
    assert.ok(prompt.includes('`payload.model`') && prompt.includes('`payload.modelProvider`') && prompt.includes('`payload.modelId`'), 'protocol tells the L1 where its own node model comes from');
    assert.equal(prompt.includes('成对传入'), false, 'v0.4.0：L1 不再派生 L2，所以不再需要「成对传入」的派生说明');

    const graphDefault = await publishGraph(svc, 'L1默认模型流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', sessionKey: 'l1', prompt: '澄清需求' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }], [
      { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: '' },
    ]);
    await svc.runTask({ graphId: graphDefault.id, title: 'L1沿用默认', description: 'L1 沿用默认正文' }, { id: 'main-1' });
    assert.equal(fake.calls.sessions.selectModel.length, 1, 'v0.4.0：会话模型为空 → 不调用 selectModel（沿用 DSH 默认）');
    assert.equal('agentOptions' in fake.calls.activations[1], false, 'empty session model omits agentOptions (falls back to DSH default)');
  } finally { close(svc, root); }
});

test('workflow.instantiate and newDraft keep node skills and session models', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { globalAgents: true });
  try {
    const created = svc.globalAction({ type: 'graph.create', payload: { name: '带节点配置的共享流' } });
    const graph = created.graphs.find(g => g.name === '带节点配置的共享流');
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', sessionKey: 's_dev', prompt: '实现', skills: ['kit-mail', 'kit-report'] },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
        { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: 'test_dev', model: 'bailian/qwen-plus' },
      ],
    } });
    await svc.globalAction({ type: 'graph.publish', payload: { versionId: graph.versionId } });

    const state = await svc.action({ type: 'workflow.instantiate', payload: { graphId: graph.id } });
    const copy = state.graphs.find(g => g.scope !== 'global' && g.name === '带节点配置的共享流（工作区副本）');
    assert.ok(copy, 'the workspace copy exists');
    const n1 = copy.nodes.find(n => n.key === 'n1');
    assert.deepEqual(n1.skills, ['kit-mail', 'kit-report'], 'node skills survive the copy');
    assert.equal(copy.sessions.find(s => s.key === 'l1')?.model, 'zai/glm-5.4', 'l1 session model survives copy');
    assert.equal(copy.sessions.find(s => s.key === 's_dev')?.model, 'bailian/qwen-plus', 'agent session model survives copy');

    /* Publish then open a fresh draft: node skills and session models survive cloneVersionAsDraft. */
    await svc.action({ type: 'graph.publish', payload: { versionId: copy.versionId } });
    const drafted = svc.action({ type: 'graph.newDraft', payload: { graphId: copy.id } });
    const draft = drafted.graphs.find(g => g.id === copy.id);
    const draftNode = draft.nodes.find(n => n.key === 'n1');
    assert.deepEqual(draftNode.skills, ['kit-mail', 'kit-report'], 'newDraft keeps node skills');
    assert.equal(draft.sessions.find(s => s.key === 'l1')?.model, 'zai/glm-5.4', 'newDraft keeps l1 session model');
    assert.equal(draft.sessions.find(s => s.key === 's_dev')?.model, 'bailian/qwen-plus', 'newDraft keeps agent session model');
  } finally { close(svc, root); }
});
