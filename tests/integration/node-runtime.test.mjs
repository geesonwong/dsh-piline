// Node-level Skills and models (workflow spec v1 §8.1.1): the node list columns
// (skills_json / models_json), effective runtime resolution (Agent ∪ node Skills,
// node model wins), the effective values on the dispatch payload, the L1
// agentOptions.model rule and copyGlobal persistence. Real PilineService over
// SQLite; only the DSH subagent transport is faked.

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PilineService, sanitizeNodeList, nodeListJson, nodeSkills, nodeModels, mergeSkills, isProviderModel, nodeView,
} from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';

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

async function publishGraph(svc, name, nodes, edges) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes, edges } });
  await svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

function createTask(svc, graphId, title) {
  const state = svc.action({ type: 'task.create', payload: { graphId, title, description: `${title} 的正文` } });
  return state.tasks.find(t => t.title === title);
}

const setAgentRuntime = (svc, agentId, { skills, models }) =>
  svc.action({ type: 'agent.save', payload: { agentId, skills, models } });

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

test('nodeSkills/nodeModels read the node list columns and tolerate broken data', () => {
  const row = { key: 'n1', skillsJson: '["kit-mail","kit-mail",""]', modelsJson: '["zai/glm-5.3-flash","bailian/qwen-plus"]' };
  assert.deepEqual(nodeSkills(row), ['kit-mail']);
  assert.deepEqual(nodeModels(row), ['zai/glm-5.3-flash', 'bailian/qwen-plus']);
  assert.deepEqual(nodeSkills({ skills_json: '{oops' }), [], 'bad JSON is an empty list, never a throw');
  assert.deepEqual(nodeModels({}), []);
  const view = nodeView({ key: 'n1', nodeRole: 'normal', skillsJson: '["a"]', modelsJson: '["a/b"]' });
  assert.deepEqual([view.role, view.skills, view.models], ['normal', ['a'], ['a/b']]);
  assert.equal('skillsJson' in view, false, 'raw list columns do not leak to the panel');
});

test('graph nodes persist skills/models and state exposes them as arrays', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const graph = await publishGraph(svc, '持久化流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test-dev', prompt: '实现', skills: ['kit-mail', 'kit-report', 'kit-mail'], models: ['zai/glm-5.3-flash'] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const n1 = graph.nodes.find(n => n.key === 'n1');
    assert.deepEqual(n1.skills, ['kit-mail', 'kit-report']);
    assert.deepEqual(n1.models, ['zai/glm-5.3-flash']);
    const stored = svc.db.prepare("SELECT skills_json s, models_json m FROM graph_nodes WHERE graph_version_id=? AND key='n1'").get(graph.versionId);
    assert.equal(stored.s, '["kit-mail","kit-report"]', 'stored as a JSON array string');
    assert.equal(stored.m, '["zai/glm-5.3-flash"]');
    const start = svc.db.prepare("SELECT skills_json s FROM graph_nodes WHERE graph_version_id=? AND key='start'").get(graph.versionId);
    assert.equal(start.s, '[]', 'nodes without skills keep the empty default');
  } finally { close(svc, root); }
});

test('effective Skills are the union of the Agent Skills and the node Skills', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    setAgentRuntime(svc, 'test-dev', { skills: ['skill-a', 'skill-b'], models: ['zai/glm-5.3-flash'] });
    const graph = await publishGraph(svc, '求并集流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test-dev', prompt: '实现', skills: ['skill-b', 'skill-c'] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const task = createTask(svc, graph.id, '并集任务');
    const node = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(task.id);
    const runtime = svc.effectiveNodeRuntime(svc.db, task.id, node);
    assert.deepEqual(runtime.skills, ['skill-a', 'skill-b', 'skill-c'], 'agent first, then node, de-duplicated');
    assert.deepEqual(runtime.nodeSkills, ['skill-b', 'skill-c']);
    assert.equal(runtime.agentId, 'test-dev');
  } finally { close(svc, root); }
});

test('effective model: node models[0] wins, otherwise the Agent models[0]', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    setAgentRuntime(svc, 'test-dev', { skills: [], models: ['zai/glm-5.3-flash', 'bailian/qwen-max'] });
    const graph = await publishGraph(svc, '模型优先流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'withModel', name: '带模型', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test-dev', prompt: '实现', models: ['bailian/qwen-plus'] },
      { key: 'withoutModel', name: '无模型', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test-dev', prompt: '实现' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [
      { fromKey: 'start', toKey: 'withModel' }, { fromKey: 'withModel', toKey: 'withoutModel' }, { fromKey: 'withoutModel', toKey: 'end' },
    ]);
    const task = createTask(svc, graph.id, '模型任务');
    const withModel = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='withModel'").get(task.id);
    const withoutModel = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='withoutModel'").get(task.id);
    assert.equal(svc.effectiveNodeRuntime(svc.db, task.id, withModel).model, 'bailian/qwen-plus', 'node model wins');
    assert.equal(svc.effectiveNodeRuntime(svc.db, task.id, withoutModel).model, 'zai/glm-5.3-flash', 'agent model is the fallback');
  } finally { close(svc, root); }
});

test('dispatch payload carries the effective skills and model plus the raw node lists', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(fake);
  try {
    setAgentRuntime(svc, 'test-lead', { skills: ['skill-a', 'skill-b'], models: ['zai/glm-5.3-flash'] });
    const graph = await publishGraph(svc, '派发载荷流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '澄清需求', skills: ['node-skill'], models: ['bailian/qwen-plus'] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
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
    assert.equal(payload.model, 'bailian/qwen-plus', 'payload.model is the effective model');
    assert.deepEqual(payload.nodeSkills, ['node-skill']);
    assert.deepEqual(payload.nodeModels, ['bailian/qwen-plus']);
  } finally { close(svc, root); }
});

test('L1 startActivation gets agentOptions.model only for a usable provider/model', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(fake);
  try {
    const graph = await publishGraph(svc, 'L1模型流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '澄清需求' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);

    setAgentRuntime(svc, 'test-lead', { skills: [], models: ['zai/glm-5.3-flash'] });
    await svc.runTask({ graphId: graph.id, title: 'L1带模型', description: 'L1 带模型正文' }, { id: 'main-1' });
    assert.deepEqual(fake.calls.activations[0].agentOptions, { model: 'zai/glm-5.3-flash' }, 'L1 keeps its own models[0]');
    const prompt = fake.calls.activations[0].prompt[0].text;
    assert.ok(prompt.includes('派发 payload 的 `skills` 已经是并集'), 'protocol states Skills are already the union');
    assert.ok(prompt.includes('`payload.model`') && prompt.includes('agentOptions.model'), 'protocol tells the L1 how to model the derived L2');

    setAgentRuntime(svc, 'test-lead', { skills: [], models: ['glm-5.3-flash'] });
    await svc.runTask({ graphId: graph.id, title: 'L1裸模型', description: 'L1 裸模型正文' }, { id: 'main-1' });
    assert.equal('agentOptions' in fake.calls.activations[1], false, 'unparseable model is not passed to the Host');
  } finally { close(svc, root); }
});

test('workflow.instantiate keeps each node skills/models in the workspace copy', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { globalAgents: true });
  try {
    const created = svc.globalAction({ type: 'graph.create', payload: { name: '带节点配置的共享流' } });
    const graph = created.graphs.find(g => g.name === '带节点配置的共享流');
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test-dev', prompt: '实现', skills: ['kit-mail', 'kit-report'], models: ['bailian/qwen-plus'] },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    await svc.globalAction({ type: 'graph.publish', payload: { versionId: graph.versionId } });

    const state = await svc.action({ type: 'workflow.instantiate', payload: { graphId: graph.id } });
    const copy = state.graphs.find(g => g.scope !== 'global' && g.name === '带节点配置的共享流（工作区副本）');
    assert.ok(copy, 'the workspace copy exists');
    const n1 = copy.nodes.find(n => n.key === 'n1');
    assert.deepEqual(n1.skills, ['kit-mail', 'kit-report'], 'node skills survive the copy');
    assert.deepEqual(n1.models, ['bailian/qwen-plus'], 'node models survive the copy');

    /* A fresh draft copies node lists too. */
    const drafted = svc.action({ type: 'graph.newDraft', payload: { graphId: copy.id } });
    const draft = drafted.graphs.find(g => g.id === copy.id);
    const draftNode = draft.nodes.find(n => n.key === 'n1');
    assert.deepEqual(draftNode.skills, ['kit-mail', 'kit-report'], 'newDraft keeps node skills');
    assert.deepEqual(draftNode.models, ['bailian/qwen-plus'], 'newDraft keeps node models');
  } finally { close(svc, root); }
});