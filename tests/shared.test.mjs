import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../lib/host/service.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-shared-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['s1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('global design state exposes shared agents and a published shared workflow', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const g = svc.globalDesignState();
    assert.equal(g.scope, 'global');
    assert.ok(g.agents.some(a => a.id === 'auditor' && a.scope === 'global'));
    assert.ok(g.graphs.some(x => x.id === 'g-shared-dev' && x.versionStatus === 'published'));
    const s = svc.state('s1');
    assert.ok(s.agents.some(a => a.id === 'shared:agent:auditor'));
    assert.ok(s.graphs.some(x => x.id === 'shared:graph:g-shared-dev' && x.scope === 'global'));
  } finally { close(svc, root); }
});

test('workspace can create a task from a shared graph and gets a pinned local snapshot', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.state('s1');
    const shared = s0.graphs.find(g => g.id === 'shared:graph:g-shared-dev');
    const s1 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: shared.id, title: '共享任务', description: '共享克隆快照' } });
    const t = s1.tasks.find(x => x.title === '共享任务');
    assert.ok(t);
    assert.equal(t.graphId, 'shared:graph:g-shared-dev');
    assert.ok(t.nodes.length >= 3);
    assert.ok(s1.instances.some(i => i.taskId === t.id));
  } finally { close(svc, root); }
});

test('global graph design can create, save and publish its own version', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const g0 = svc.globalAction({ type: 'graph.create', payload: { name: '全局新流程' } });
    const graph = g0.graphs.find(g => g.name === '全局新流程');
    assert.ok(graph);
    assert.equal(graph.versionStatus, 'draft');
    const save = svc.globalAction({ type: 'graph.save', payload: {
      versionId: graph.versionId, name: graph.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 180, y: 0 },
        { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'developer', x: 120, y: 100 },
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
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const r = svc.globalAction({ type: 'agent.save', payload: { agentId: 'developer', role: 'L2 · 施工', basePrompt: '共享提示词' } });
    const a = r.agents.find(x => x.id === 'developer');
    assert.equal(a.role, 'L2 · 施工');
    assert.equal(a.basePrompt, '共享提示词');
  } finally { close(svc, root); }
});

test('copying a shared graph or agent creates an editable workspace definition', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.state('s1');
    const sharedGraph = s0.graphs.find(g => g.id === 'shared:graph:g-shared-dev');
    const s1 = svc.action({ sessionId: 's1', type: 'graph.copyGlobal', payload: { globalId: sharedGraph.id } });
    const copy = s1.graphs.find(g => g.key.startsWith('shared-shared-dev-copy') || g.name.includes('工作区副本'));
    assert.ok(copy, 'visible graph copy');
    assert.equal(copy.versionStatus, 'draft');
    const s2 = svc.action({ sessionId: 's1', type: 'agent.copyGlobal', payload: { agentId: 'shared:agent:developer' } });
    assert.ok(s2.agents.some(a => a.name.startsWith('developer-copy') && !a.id.startsWith('shared:')));
  } finally { close(svc, root); }
});

test('published shared and workspace workflows open a new editable draft version', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const g0 = svc.globalDesignState().graphs.find(g => g.id === 'g-shared-dev');
    assert.equal(g0.versionStatus, 'published');
    const g1 = svc.globalAction({ type: 'graph.newDraft', payload: { graphId: g0.id } });
    const draft = g1.graphs.find(g => g.id === g0.id);
    assert.equal(draft.versionStatus, 'draft');
    assert.equal(draft.version, g0.version + 1);

    const s0 = svc.state('s1');
    const local = s0.graphs.find(g => g.key === 'dev');
    const s1 = svc.action({ sessionId: 's1', type: 'graph.newDraft', payload: { graphId: local.id } });
    assert.equal(s1.graphs.find(g => g.id === local.id).versionStatus, 'draft');
  } finally { close(svc, root); }
});

test('shared workflow export is self-contained and imports into a workspace draft', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const exported = svc.exportGlobalWorkflow({ graphId: 'g-shared-dev' });
    assert.equal(exported.format, 'piline.workflow');
    assert.ok(exported.nodes.length >= 3);
    assert.ok(exported.agents.some(a => a.name === 'developer'));
    const imported = svc.importWorkflow({ sessionId: 's1', workflow: exported });
    assert.ok(imported.graphs.some(g => g.key.startsWith('shared-dev') && g.versionStatus === 'draft'));
    const globalImported = svc.importGlobalWorkflow({ workflow: exported });
    assert.ok(globalImported.graphs.some(g => g.key.startsWith('shared-dev') && g.versionStatus === 'draft'));
  } finally { close(svc, root); }
});

test('a workspace workflow can assign shared agents and use a shared default L1', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '本地用共享 Agent' } });
    const g = created.graphs.find(x => x.name === '本地用共享 Agent');
    const saved = svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: 'shared:agent:auditor',
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '共享开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'shared:agent:developer' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    const savedGraph = saved.graphs.find(x => x.id === g.id);
    assert.equal(savedGraph.versionStatus, 'draft');
    const published = svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: savedGraph.versionId } });
    const task = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: g.id, title: '用共享 Agent 的任务', description: '本地指派' } });
    assert.ok(task.tasks.some(t => t.title === '用共享 Agent 的任务'));
    assert.ok(published.graphs.some(x => x.id === g.id && x.versionStatus === 'published'));
  } finally { close(svc, root); }
});

test('a task cloned from a shared graph can start and complete to End', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.state('s1');
    const shared = s0.graphs.find(g => g.id === 'shared:graph:g-shared-dev');
    const s1 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: shared.id, title: '共享闭环', description: '端到端闭环' } });
    const t = s1.tasks.find(x => x.title === '共享闭环');
    const started = svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: t.id } });
    const running = started.tasks.find(x => x.id === t.id);
    const work = running.nodes.find(n => n.nodeRole === 'normal');
    assert.ok(work.isReady || work.status === 'running' || work.status === 'todo');
    const done = svc.action({ sessionId: 's1', type: 'task.complete', payload: { taskId: t.id, nodeId: work.id } });
    assert.equal(done.tasks.find(x => x.id === t.id).status, 'done');
  } finally { close(svc, root); }
});

test('a newer shared version is used by later tasks without changing existing tasks', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const g0 = svc.state('s1').graphs.find(g => g.id === 'shared:graph:g-shared-dev');
    const t1 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: g0.id, title: '共享 v1 任务', description: 'v1 快照' } }).tasks.find(t => t.title === '共享 v1 任务');
    svc.globalAction({ type: 'graph.newDraft', payload: { graphId: 'g-shared-dev' } });
    const draft = svc.globalDesignState().graphs.find(g => g.id === 'g-shared-dev');
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: draft.versionId, name: draft.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: 'v2 开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'developer' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    svc.globalAction({ type: 'graph.publish', payload: { versionId: draft.versionId } });
    const g2 = svc.state('s1').graphs.find(g => g.id === 'shared:graph:g-shared-dev');
    assert.equal(g2.version, 2);
    const t2 = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: g2.id, title: '共享 v2 任务', description: 'v2 快照' } }).tasks.find(t => t.title === '共享 v2 任务');
    assert.equal(t1.graphVersion, 1);
    assert.equal(t2.graphVersion, 2);
    assert.ok(t2.nodes.some(n => n.name === 'v2 开发'));
  } finally { close(svc, root); }
});

test('import rejects unsafe node keys that could reach HTML attributes', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const bad = {
      format: 'piline.workflow', formatVersion: 1,
      graph: { key: 'bad', name: 'bad' }, defaultL1Agent: 'auditor',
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

test('L1 invariants are protected when editing agents or graph defaults', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    assert.throws(() => svc.globalAction({ type: 'agent.save', payload: { agentId: 'auditor', tier: 'L2' } }), /default L1/);
    assert.throws(() => svc.action({ sessionId: 's1', type: 'agent.save', payload: { agentId: 'auditor', tier: 'L2' } }), /L1 owner/);
    const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: 'L1 守卫' } });
    const g = created.graphs.find(x => x.name === 'L1 守卫');
    assert.throws(() => svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: 'developer',
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ], edges: [],
    } }), /Default L1/);
  } finally { close(svc, root); }
});

test('blank or disconnected workflows cannot be published', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const local = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '空图' } }).graphs.find(g => g.name === '空图');
    assert.throws(() => svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: local.versionId } }), /reachable from Start|reach End/);
    const shared = svc.globalAction({ type: 'graph.create', payload: { name: '全局空图' } }).graphs.find(g => g.name === '全局空图');
    assert.throws(() => svc.globalAction({ type: 'graph.publish', payload: { versionId: shared.versionId } }), /reachable from Start|reach End/);
  } finally { close(svc, root); }
});

test('global save rejects unsafe rework, endpoint edges and mismatched human/agent assignment', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const g = svc.globalAction({ type: 'graph.create', payload: { name: '全局校验' } }).graphs.find(x => x.name === '全局校验');
    const base = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'developer' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: { versionId: g.versionId, nodes: base, edges: [{ fromKey: 'end', toKey: 'n1' }] } }), /leave End|enter Start/);
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: { versionId: g.versionId, nodes: base, edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'end', toKey: 'n1', kind: 'rework' }] } }), /leave End|Rework/);
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: { versionId: g.versionId, nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '人工', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'developer' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }] } }), /matching human/);
  } finally { close(svc, root); }
});

test('rework marks the target ready and stops at max_iterations', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '返工图' } });
    const g = created.graphs.find(x => x.name === '返工图');
    svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'developer' },
        { key: 'n2', name: '评审', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Geeson' },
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
