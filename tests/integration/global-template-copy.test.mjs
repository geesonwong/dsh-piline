import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { openDemo, seedDemo } from '../fixtures/demo-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-shared-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['s1'] }] } };
  return { root, ctx };
}
/* 共享库夹具：全局测试 Agent + 一张已发布的共享测试工作流 g-test-flow（种子已不含）。 */
const SHARED = { globalAgents: true, sharedGraph: true };
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('global design state exposes shared agents and a published shared workflow', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g = svc.globalDesignState();
    assert.equal(g.scope, 'global');
    assert.ok(g.agents.some(a => a.id === 'test_lead' && a.scope === 'global'));
    assert.ok(g.graphs.some(x => x.id === 'g-test-flow' && x.versionStatus === 'published'));
    const s = openDemo(svc, 's1');
    assert.ok(s.agents.some(a => a.id === 'shared:agent:test_lead'));
    assert.ok(s.graphs.some(x => x.id === 'shared:graph:g-test-flow' && x.scope === 'global'));
  } finally { close(svc, root); }
});

test('全局即模板：建任务传共享工作流 id（前缀或裸全局 id）被拒并提示先复制到工作区', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const s0 = openDemo(svc, 's1');
    const shared = s0.graphs.find(g => g.id === 'shared:graph:g-test-flow');
    assert.throws(
      () => svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: shared.id, title: '共享任务', description: '共享克隆快照' } }),
      /复制到工作区/, 'shared:graph: 前缀被拒');
    assert.throws(
      () => svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: 'g-test-flow', title: '共享任务', description: '裸全局 id' } }),
      /复制到工作区/, '裸全局 id 同样被拒');
    assert.equal(svc.state('s1').tasks.some(x => x.title === '共享任务'), false, '没有任务被创建');
  } finally { close(svc, root); }
});

test('global graph design can create, save and publish its own version', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g0 = svc.globalAction({ type: 'graph.create', payload: { name: '全局新流程' } });
    const graph = g0.graphs.find(g => g.name === '全局新流程');
    assert.ok(graph);
    assert.equal(graph.versionStatus, 'draft');
    const save = svc.globalAction({ type: 'graph.save', payload: {
      versionId: graph.versionId, name: graph.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 180, y: 0 },
        { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '完成开发', x: 120, y: 100 },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 180, y: 190 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    assert.equal(save.graphs.find(g => g.name === '全局新流程').nodes.length, 3);
    const pub = svc.globalAction({ type: 'graph.publish', payload: { versionId: graph.versionId } });
    assert.equal(pub.graphs.find(g => g.name === '全局新流程').versionStatus, 'published');
  } finally { close(svc, root); }
});

test('global agent edits persist in the shared profile', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const r = svc.globalAction({ type: 'agent.save', payload: { agentId: 'test_dev', role: 'L2 · 施工', basePrompt: '共享提示词' } });
    const a = r.agents.find(x => x.id === 'test_dev');
    assert.equal(a.role, 'L2 · 施工');
    assert.equal(a.basePrompt, '共享提示词');
  } finally { close(svc, root); }
});

test('v24: agents drop model/models; session model survives global -> workspace instantiate', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const shared = svc.globalDesignState().agents.find(x => x.id === 'test_arch');
    assert.equal('model' in shared, false, 'v24 agent has no model field');
    assert.equal('models' in shared, false, 'v24 agent has no models field');
    const created = svc.globalAction({ type: 'graph.create', payload: { name: '带会话模型的共享流' } });
    const g = created.graphs.find(x => x.name === '带会话模型的共享流');
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: 'test_lead',
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '设计', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_arch', sessionKey: 's_arch', prompt: '写方案' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
        { key: 's_arch', name: 'L2 test_arch', kind: 'agent', agentId: 'test_arch', model: 'bailian/qwen-plus' },
      ],
    } });
    svc.globalAction({ type: 'graph.publish', payload: { versionId: g.versionId } });
    const copied = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${g.id}` } });
    const localGraph = copied.graphs.find(x => x.id === copied.result.graphId);
    assert.equal(localGraph.sessions.find(s => s.key === 'l1')?.model, 'zai/glm-5.4', 'l1 session model copied');
    assert.equal(localGraph.sessions.find(s => s.key === 's_arch')?.model, 'bailian/qwen-plus', 'agent session model copied');
  } finally { close(svc, root); }
});

test('复制模板到工作区（workflow/agent.instantiate）产生可编辑的工作区定义', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const s0 = openDemo(svc, 's1');
    const sharedGraph = s0.graphs.find(g => g.id === 'shared:graph:g-test-flow');
    const s1 = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: sharedGraph.id } });
    const copy = s1.graphs.find(g => g.id === s1.result.graphId);
    assert.ok(copy, 'visible graph copy');
    assert.equal(copy.versionStatus, 'draft');
    assert.ok(s1.result.agents.length >= 2, '模板里的 Agent（默认 L1 + 节点指派）都有对应');
    for (const a of s1.result.agents) assert.ok(!/^(shared|clone):/.test(a.agentId), '对应的是工作区自己的 Agent');
    assert.ok(s1.result.agents.some(a => a.reused === true), '同名工作区 Agent 走复用并记录在结果里');
    const s2 = await svc.action({ sessionId: 's1', type: 'agent.instantiate', payload: { agentId: 'shared:agent:test_dev' } });
    assert.ok(s2.agents.some(a => a.name === 'test_dev' && !a.id.startsWith('shared:')), '再次复制复用同名工作区 Agent');
    assert.equal(s2.result.agents[0].reused, true, '复用记在结果里');
  } finally { close(svc, root); }
});

test('published shared and workspace workflows open a new editable draft version', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g0 = svc.globalDesignState().graphs.find(g => g.id === 'g-test-flow');
    assert.equal(g0.versionStatus, 'published');
    const g1 = svc.globalAction({ type: 'graph.newDraft', payload: { graphId: g0.id } });
    const draft = g1.graphs.find(g => g.id === g0.id);
    assert.equal(draft.versionStatus, 'draft');
    assert.equal(draft.version, g0.version + 1);

    const s0 = openDemo(svc, 's1');
    const local = s0.graphs.find(g => g.key === 'dev');
    const s1 = svc.action({ sessionId: 's1', type: 'graph.newDraft', payload: { graphId: local.id } });
    assert.equal(s1.graphs.find(g => g.id === local.id).versionStatus, 'draft');
  } finally { close(svc, root); }
});

test('shared workflow export is self-contained and imports into a workspace draft', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const exported = svc.exportGlobalWorkflow({ graphId: 'g-test-flow' });
    assert.equal(exported.format, 'piline.workflow');
    assert.ok(exported.nodes.length >= 3);
    assert.ok(exported.agents.some(a => a.name === 'test_dev'));
    const imported = svc.importWorkflow({ sessionId: 's1', workflow: exported });
    assert.ok(imported.graphs.some(g => g.key.startsWith('test-flow') && g.versionStatus === 'draft'));
    const globalImported = svc.importGlobalWorkflow({ workflow: exported });
    assert.ok(globalImported.graphs.some(g => g.key.startsWith('test-flow') && g.versionStatus === 'draft'));
  } finally { close(svc, root); }
});

test('全局即模板：节点指派与默认 L1 传全局 Agent id 被拒并提示先复制到工作区', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '本地用共享 Agent' } });
    const g = created.graphs.find(x => x.name === '本地用共享 Agent');
    const nodes = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '共享开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'shared:agent:test_dev', prompt: '完成开发' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    assert.throws(
      () => svc.action({ sessionId: 's1', type: 'graph.save', payload: {
        versionId: g.versionId, name: g.name, defaultL1AgentId: 'test_dev',
        nodes, edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      } }),
      /复制到工作区/, '节点指派全局 Agent 被拒');
    assert.throws(
      () => svc.action({ sessionId: 's1', type: 'graph.save', payload: {
        versionId: g.versionId, name: g.name, defaultL1AgentId: 'shared:agent:test_lead',
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'n1', name: '本地开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '完成开发' },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      } }),
      /复制到工作区/, '默认 L1 全局 Agent 被拒');
    assert.throws(
      () => svc.action({ sessionId: 's1', type: 'workspace.defaultL1Agent.set', payload: { agentId: 'shared:agent:test_lead' } }),
      /复制到工作区/, '设置默认任务负责人为全局 Agent 被拒');
  } finally { close(svc, root); }
});

test('复制到工作区后的模板工作流可以建任务并走到 End（阶段 4 主路径）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const s0 = openDemo(svc, 's1');
    const shared = s0.graphs.find(g => g.id === 'shared:graph:g-test-flow');
    const inst = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: shared.id } });
    await svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: inst.result.versionId } });
    const s1 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: inst.result.graphId, title: '共享闭环', description: '端到端闭环' } });
    const t = s1.tasks.find(x => x.title === '共享闭环');
    assert.ok(t.nodes.length >= 3);
    assert.ok(s1.instances.some(i => i.taskId === t.id));
    const started = await svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: t.id } });
    const running = started.tasks.find(x => x.id === t.id);
    const work = running.nodes.find(n => n.nodeRole === 'normal');
    assert.ok(work.isReady || work.status === 'running' || work.status === 'todo');
    const afterWork = svc.action({ sessionId: 's1', type: 'task.complete', payload: { taskId: t.id, nodeId: work.id } });
    const endNode = afterWork.tasks.find(x => x.id === t.id).nodes.find(n => n.nodeRole === 'end');
    /* 2026-12-08：End 由任务负责人执行——完成 E 之后任务才 done。 */
    assert.equal(afterWork.tasks.find(x => x.id === t.id).status, 'running');
    assert.equal(endNode.isReady, 1, 'End 就绪待任务负责人执行');
    const done = svc.action({ sessionId: 's1', type: 'task.complete', payload: { taskId: t.id, nodeId: endNode.id } });
    assert.equal(done.tasks.find(x => x.id === t.id).status, 'done');
  } finally { close(svc, root); }
});

test('任务钉住创建时的工作区工作流版本：新版本只影响之后的任务（阶段 4 主路径）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const shared = svc.state('s1').graphs.find(g => g.id === 'shared:graph:g-test-flow');
    const inst = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: shared.id } });
    await svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: inst.result.versionId } });
    const t1 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: inst.result.graphId, title: 'v1 任务', description: 'v1 快照' } }).tasks.find(t => t.title === 'v1 任务');
    assert.equal(t1.graphVersion, 1);
    /* 同一条工作区工作流开新草稿改 v2，再发布；v1 任务不变。 */
    const drafted = await svc.action({ sessionId: 's1', type: 'graph.newDraft', payload: { graphId: inst.result.graphId } });
    const draft = drafted.graphs.find(g => g.id === inst.result.graphId);
    const devCopy = inst.result.agents.find(a => a.templateId === 'test_dev');
    await svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: draft.versionId, name: draft.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: 'v2 开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: devCopy.agentId, prompt: '完成 v2 开发' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    await svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: draft.versionId } });
    const t2 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: inst.result.graphId, title: 'v2 任务', description: 'v2 快照' } }).tasks.find(t => t.title === 'v2 任务');
    assert.equal(t1.graphVersion, 1, '旧任务钉在 v1');
    assert.equal(t2.graphVersion, 2);
    assert.ok(t2.nodes.some(n => n.name === 'v2 开发'));
    assert.ok(t1.nodes.some(n => n.name !== 'v2 开发'), '旧任务的节点不跟新版本');
  } finally { close(svc, root); }
});

test('import rejects unsafe node keys that could reach HTML attributes', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const bad = {
      format: 'piline.workflow', formatVersion: 1,
      graph: { key: 'bad', name: 'bad' }, defaultL1Agent: 'test_lead',
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'x" onclick="alert(1)', name: '坏节点', nodeRole: 'normal', kind: 'agent' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'end' }],
      assignments: [], agents: [],
    };
    assert.throws(() => svc.importWorkflow({ sessionId: 's1', workflow: bad }), /node keys/);
    assert.throws(() => svc.importGlobalWorkflow({ workflow: bad }), /node keys/);
  } finally { close(svc, root); }
});

test('any agent can be the default L1; humans cannot', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const nodes = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: 'L1 守卫' } });
    const g = created.graphs.find(x => x.name === 'L1 守卫');
    const ok = svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: 'test_dev', nodes, edges: [],
    } });
    assert.equal(ok.graphs.find(x => x.id === g.id).defaultL1AgentId, 'test_dev', 'any agent can own L1');
    assert.throws(() => svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: 'Boss', nodes, edges: [],
    } }), /Default L1/, 'a human cannot own L1');

    const g0 = svc.globalAction({ type: 'graph.create', payload: { name: '全局 L1 守卫' } });
    const gg = g0.graphs.find(x => x.name === '全局 L1 守卫');
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: {
      versionId: gg.versionId, name: gg.name, defaultL1AgentId: 'Boss', nodes, edges: [],
    } }), /Default L1/);
    const gok = svc.globalAction({ type: 'graph.save', payload: {
      versionId: gg.versionId, name: gg.name, defaultL1AgentId: 'test_dev', nodes, edges: [],
    } });
    assert.equal(gok.graphs.find(x => x.id === gg.id).defaultL1AgentId, 'test_dev');
  } finally { close(svc, root); }
});

test('blank or disconnected workflows cannot be published', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const local = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '空图' } }).graphs.find(g => g.name === '空图');
    assert.throws(() => svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: local.versionId } }), /reachable from Start|reach End/);
    const shared = svc.globalAction({ type: 'graph.create', payload: { name: '全局空图' } }).graphs.find(g => g.name === '全局空图');
    assert.throws(() => svc.globalAction({ type: 'graph.publish', payload: { versionId: shared.versionId } }), /reachable from Start|reach End/);
  } finally { close(svc, root); }
});

test('global save rejects unsafe rework, endpoint edges and mismatched human/agent assignment', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g = svc.globalAction({ type: 'graph.create', payload: { name: '全局校验' } }).graphs.find(x => x.name === '全局校验');
    const base = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: { versionId: g.versionId, nodes: base, edges: [{ fromKey: 'end', toKey: 'n1' }] } }), /leave End|enter Start/);
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: { versionId: g.versionId, nodes: base, edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'end', toKey: 'n1', kind: 'rework' }] } }), /leave End|Rework/);
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: { versionId: g.versionId, nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '人工', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'test_dev' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }] } }), /matching human/);
  } finally { close(svc, root); }
});

test('rework marks the target ready and stops at max_iterations', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '返工图' } });
    const g = created.graphs.find(x => x.name === '返工图');
    svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '完成开发' },
        { key: 'n2', name: '评审', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [
        { fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' },
        { fromKey: 'n2', toKey: 'n1', kind: 'rework', guardJson: '{"reason":"x"}', maxIterations: 1, label: '返工' },
      ],
    } });
    svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } });
    const task = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: g.id, title: '返工任务', description: 'rework 边验证' } }).tasks.find(t => t.title === '返工任务');
    svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: task.id } });
    const live = svc.state('s1').tasks.find(t => t.id === task.id).nodes.filter(n => n.nodeRole === 'normal');
    const work = live[0], review = live[1];
    svc.action({ sessionId: 's1', type: 'task.complete', payload: { taskId: task.id, nodeId: work.id } });
    svc.action({ sessionId: 's1', type: 'task.complete', payload: { taskId: task.id, nodeId: review.id } });
    const reworked = svc.action({ sessionId: 's1', type: 'task.rework', payload: { taskId: task.id, nodeId: work.id } });
    assert.equal(reworked.tasks.find(t => t.id === task.id).nodes.find(n => n.id === work.id).isReady, 1);
    assert.throws(() => svc.action({ sessionId: 's1', type: 'task.rework', payload: { taskId: task.id, nodeId: work.id } }), /limit/);
  } finally { close(svc, root); }
});

test('graph serialization carries updatedAt and workspace-local taskCount', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const s = openDemo(svc, 's1');
    const local = s.graphs.find(g => g.key === 'dev');
    assert.ok(local, 'fixture workspace graph');
    assert.ok(local.updatedAt && !Number.isNaN(Date.parse(local.updatedAt)), 'workspace graph carries updatedAt');
    assert.equal(local.defaultL1Name, 'test_lead', 'graph carries the default L1 display name');
    assert.equal(typeof local.taskCount, 'number', 'workspace graph counts local tasks');
    assert.ok(local.taskCount >= 1, 'demo task counts toward its graph');
    const shared = s.graphs.find(g => g.id === 'shared:graph:g-test-flow');
    assert.equal(typeof shared.taskCount, 'number', 'shared graph gets a local usage count');
    assert.ok(shared.updatedAt, 'shared graph carries updatedAt');

    const g = svc.globalDesignState();
    const globalGraph = g.graphs.find(x => x.id === 'g-test-flow');
    assert.ok(globalGraph.updatedAt, 'global graph carries updatedAt');
    assert.equal(globalGraph.taskCount, null, 'global taskCount is cross-workspace and not counted');
  } finally { close(svc, root); }
});

test('publish enforces prompt/assignment/cycle/rework rules while save allows half-finished drafts', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '发布校验' } });
    const g = created.graphs.find(x => x.name === '发布校验');
    const base = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '未完成环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    const saved = svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, nodes: base, edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    assert.equal(saved.graphs.find(x => x.id === g.id).versionStatus, 'draft', 'save keeps a half-finished draft');
    assert.throws(() => svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } }),
      /prompt/i, 'publish rejects an agent node without a prompt');

    const ready = [
      base[0],
      { ...base[1], name: '已指派环节', prompt: '完成实现' },
      base[2],
    ];
    svc.action({ sessionId: 's1', type: 'graph.save', payload: { versionId: g.versionId, nodes: ready, edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }] } });
    const published = svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } });
    assert.equal(published.graphs.find(x => x.id === g.id).versionStatus, 'published');

    const draft = svc.action({ sessionId: 's1', type: 'graph.newDraft', payload: { graphId: g.id } }).graphs.find(x => x.id === g.id);
    const cyclic = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'a', name: 'A', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'A' },
      { key: 'b', name: 'B', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'B' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: draft.versionId, nodes: cyclic,
      edges: [{ fromKey: 'start', toKey: 'a' }, { fromKey: 'a', toKey: 'b' }, { fromKey: 'b', toKey: 'a' }, { fromKey: 'b', toKey: 'end' }],
    } });
    assert.throws(() => svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: draft.versionId } }), /cycle/i);

    svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: draft.versionId, nodes: cyclic,
      edges: [{ fromKey: 'start', toKey: 'a' }, { fromKey: 'a', toKey: 'b' }, { fromKey: 'b', toKey: 'end' },
        { fromKey: 'b', toKey: 'end', kind: 'rework', guardJson: '{"condition":"验收不通过"}', maxIterations: 1 }],
    } });
    assert.throws(() => svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: draft.versionId } }),
      /normal node|Duplicate/i, 'rework must target a normal node and edges stay unique');
  } finally { close(svc, root); }
});

/* ===== 真人指派模板复制（缺陷修复：真人节点不再走 Agent 复制路径）===== *//* ===== 真人指派模板复制（缺陷修复：真人节点不再走 Agent 复制路径）===== */
function seedGlobalHuman(globalDb, name) {
  globalDb.prepare(`INSERT OR IGNORE INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt)
    VALUES (?,'human',?,?,?,'人工裁决','#c92a2a','')`).run(name, name, name, name);
}
function seedWorkspaceHuman(db, { id, name, displayName }) {
  const ws = db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id;
  db.prepare(`INSERT OR IGNORE INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt)
    VALUES (?,?,'human',?,?,?,'人工裁决','human01','')`).run(id, ws, name, displayName, name);
}
/* 一张已发布全局模板：n1 真人节点（v20：不指派全局真人，快照带名字）→ n2 Agent 节点（test_dev）。 */
async function publishHumanTemplate(svc) {
  const g0 = svc.globalAction({ type: 'graph.create', payload: { name: '真人模板流' } });
  const g = g0.graphs.find(x => x.name === '真人模板流');
  svc.globalAction({ type: 'graph.save', payload: {
    versionId: g.versionId, name: g.name,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '人工拍板', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentName: 'boss-human', prompt: '拍板' },
      { key: 'n2', name: '施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '施工' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
  } });
  await svc.globalAction({ type: 'graph.publish', payload: { versionId: g.versionId } });
  /* v20 存储判据：模板 human 指派保留 assignee_kind，agent_id 为 NULL，名字进快照。 */
  const narow = svc.global.prepare("SELECT agent_id, assignee_kind, agent_snapshot_json FROM global_node_assignments WHERE node_key='n1' AND graph_version_id=?").get(g.versionId);
  assert.equal(narow.assignee_kind, 'human', 'template human assignment keeps assignee_kind');
  assert.equal(narow.agent_id, null, 'template human assignment agent_id NULL (v20)');
  assert.deepEqual(JSON.parse(narow.agent_snapshot_json), { name: 'boss-human' }, 'template human snapshot carries the name');
  return g;
}
function countGraphs(svc) { return svc.db.prepare('SELECT count(*) n FROM graphs').get().n; }
function countAgents(svc) { return svc.db.prepare('SELECT count(*) n FROM agents').get().n; }

test('真人指派节点复制模板：解析成工作区同名真人，不复制真人', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g = await publishHumanTemplate(svc);
    openDemo(svc, 's1');
    seedWorkspaceHuman(svc.db, { id: 'boss-human', name: 'boss-human', displayName: 'boss-human' });
    const s1 = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${g.id}` } });
    assert.ok(s1.result.graphId, '复制成功');
    assert.equal(s1.result.humans[0].agentId, 'boss-human');
    assert.ok(s1.result.humans[0].agentId !== null && s1.result.humans[0].name, 'humans 里 agentId 恒非空');
    const copy = s1.graphs.find(x => x.id === s1.result.graphId);
    const nodes = svc.db.prepare('SELECT node_key,assignee_kind,agent_id,agent_snapshot_json FROM node_assignments WHERE graph_version_id=? ORDER BY node_key').all(copy.versionId);
    const human = nodes.find(x => x.node_key === 'n1');
    assert.equal(human.assignee_kind, 'human');
    assert.equal(human.agent_id, 'boss-human', '真人节点指向工作区真人');
    assert.deepEqual(JSON.parse(human.agent_snapshot_json), { name: 'boss-human' });
    const agent = nodes.find(x => x.node_key === 'n2');
    assert.equal(agent.assignee_kind, 'agent');
    assert.notEqual(agent.agent_id, null, 'Agent 节点指向复制出的工作区 Agent');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE name='boss-human' AND kind='agent'").get().n, 0,
      '工作区没有多出名为真人的 Agent 副本');
  } finally { close(svc, root); }
});

test('旧克隆形态命中：工作区真人 id=clone:agent:<全局 id> 也能解析', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g = await publishHumanTemplate(svc);
    openDemo(svc, 's1');
    seedWorkspaceHuman(svc.db, { id: 'clone:agent:boss-human', name: 'shared-boss-human', displayName: 'boss-human' });
    const s1 = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${g.id}` } });
    assert.ok(s1.result.graphId, '复制成功');
    assert.equal(s1.result.humans[0].agentId, 'clone:agent:boss-human');
    const copy = s1.graphs.find(x => x.id === s1.result.graphId);
    const human = svc.db.prepare("SELECT assignee_kind,agent_id FROM node_assignments WHERE graph_version_id=? AND node_key='n1'").get(copy.versionId);
    assert.equal(human.assignee_kind, 'human');
    assert.equal(human.agent_id, 'clone:agent:boss-human');
  } finally { close(svc, root); }
});

test('display_name 相同也命中（name 不同）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g = await publishHumanTemplate(svc);
    openDemo(svc, 's1');
    seedWorkspaceHuman(svc.db, { id: 'human-x1', name: 'someone-else', displayName: 'boss-human' });
    const s1 = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${g.id}` } });
    assert.equal(s1.result.humans[0].agentId, 'human-x1');
  } finally { close(svc, root); }
});

test('工作区没有任何匹配真人：整单复制失败（agent/human-missing），零落库', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g = await publishHumanTemplate(svc);
    openDemo(svc, 's1');
    /* v0.3.0 M1 之后真人 slug 固定且必然存在，只有把它软删才能构造「无真人」场景。 */
    svc.db.prepare("UPDATE agents SET deleted_at=1 WHERE kind='human'").run();
    const graphsBefore = countGraphs(svc); const agentsBefore = countAgents(svc);
    await assert.rejects(
      () => svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${g.id}` } }),
      error => { assert.equal(error.code, 'agent/human-missing'); assert.match(error.message, /工作区里没有真人「boss-human」/); return true; });
    assert.equal(countGraphs(svc), graphsBefore, '没有新增 graph');
    assert.equal(countAgents(svc), agentsBefore, '没有新增 agent');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE kind='agent' AND name='boss-human'").get().n, 0, '没有复制出真人副本');
  } finally { close(svc, root); }
});

test('端到端：真人命中后复制 → 建任务，任务节点指派该工作区真人', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    const g = await publishHumanTemplate(svc);
    openDemo(svc, 's1');
    seedWorkspaceHuman(svc.db, { id: 'boss-human', name: 'boss-human', displayName: 'boss-human' });
    const s1 = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${g.id}` } });
    assert.ok(s1.result.graphId);
    /* 复制出来的是 draft，建任务走已发布版本：先发布。 */
    await svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: s1.result.versionId } });
    const s2 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: s1.result.graphId, title: '真人端到端', description: '验证真人节点指派' } });
    const task = s2.tasks.find(t => t.title === '真人端到端');
    assert.ok(task, '任务创建成功');
    const node = svc.db.prepare("SELECT assignee_agent_id FROM nodes WHERE task_id=? AND template_node_key='n1'").get(task.id);
    assert.ok(node, '任务里有 n1 节点');
    assert.equal(node.assignee_agent_id, 'boss-human', '任务节点指派工作区真人');
  } finally { close(svc, root); }
});

test('回归：直接对全局真人调用 agent.instantiate 仍被拒（agent/human-template）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, SHARED);
  try {
    seedGlobalHuman(svc.global, 'boss-human');
    openDemo(svc, 's1');
    await assert.rejects(
      () => svc.action({ sessionId: 's1', type: 'agent.instantiate', payload: { agentId: 'shared:agent:boss-human' } }),
      error => { assert.equal(error.code, 'agent/human-template'); return true; });
  } finally { close(svc, root); }
});
