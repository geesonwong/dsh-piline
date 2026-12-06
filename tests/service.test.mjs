import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../src/host/service.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-svc-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('first open seeds demo and completes the demo task to End', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.state();
    assert.equal(s0.tasks.length, 1);
    assert.equal(s0.agents.length, 6);
    assert.equal(s0.tasks[0].displayId, 'T01');
    const t = s0.tasks[0];
    const n1 = t.nodes.find(n => n.displayId === '1');
    const n2 = t.nodes.find(n => n.displayId === '2');
    const s1 = svc.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: n1.id } });
    assert.equal(s1.tasks[0].nodes.find(n => n.displayId === '2').isReady, 1);
    const s2 = svc.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: n2.id } });
    assert.equal(s2.tasks[0].status, 'done');
    assert.equal(s2.tasks[0].outcome, 'success');
  } finally { close(svc, root); }
});

test('create/start/terminate a new task from a published graph', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.state(); const graph = s0.graphs[0];
    const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '新任务' } });
    assert.equal(s1.tasks.length, 2);
    const created = s1.tasks.find(t => t.title === '新任务');
    assert.equal(created.nodes.length, 4);
    const s2 = svc.action({ type: 'task.start', payload: { taskId: created.id } });
    assert.equal(s2.tasks.find(t => t.id === created.id).status, 'running');
    const s3 = svc.action({ type: 'task.terminate', payload: { taskId: created.id } });
    assert.equal(s3.tasks.find(t => t.id === created.id).status, 'terminated');
  } finally { close(svc, root); }
});

test('export is self-contained and import creates a draft with key suffix', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.state(); const graph = s0.graphs[0];
    const exported = svc.exportWorkflow({ graphId: graph.id });
    assert.equal(exported.format, 'piline.workflow');
    assert.equal(exported.formatVersion, 1);
    assert.equal(exported.defaultL1Agent, 'auditor');
    assert.ok(!JSON.stringify(exported).includes('workspace_id'));
    assert.ok(!JSON.stringify(exported).includes('root_session_id'));
    const s1 = svc.importWorkflow({ workflow: exported });
    const imported = s1.graphs.find(g => g.key === 'dev-2');
    assert.ok(imported);
    assert.equal(imported.versionStatus, 'draft');
    assert.equal(imported.nodes.length, 4);
  } finally { close(svc, root); }
});

test('graph create/publish and avatar seed update', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.action({ type: 'graph.create', payload: { name: '新流程' } });
    const g = s0.graphs.find(x => x.name === '新流程');
    assert.equal(g.versionStatus, 'draft');
    const s1 = svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    assert.equal(s1.graphs.find(x => x.id === g.id).versionStatus, 'published');
    const s2 = svc.action({ type: 'agent.avatar', payload: { agentId: 'auditor', seed: 'new-seed' } });
    assert.equal(s2.agents.find(a => a.id === 'auditor').avatarSeed, 'new-seed');
  } finally { close(svc, root); }
});

test('draft editor save replaces nodes/edges and can publish', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.action({ type: 'graph.create', payload: { name: '可编辑' } });
    const g = s0.graphs.find(x => x.name === '可编辑');
    const nodes = [
      { key: 'start', name: '开始', nodeRole: 'start', x: 180, y: 0 },
      { key: 'n1', name: '调研', nodeRole: 'normal', kind: 'agent', x: 180, y: 90, prompt: '调研', assigneeKind: 'agent', agentId: 'researcher' },
      { key: 'n2', name: '评审', nodeRole: 'normal', kind: 'human', x: 180, y: 180, prompt: '评审', assigneeKind: 'human', agentId: 'Geeson' },
      { key: 'end', name: '完成', nodeRole: 'end', x: 180, y: 270 },
    ];
    const edges = [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }];
    const s1 = svc.action({ type: 'graph.save', payload: { versionId: g.versionId, nodes, edges } });
    const g1 = s1.graphs.find(x => x.id === g.id);
    assert.equal(g1.nodes.length, 4);
    assert.equal(g1.edges.length, 3);
    const s2 = svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    assert.equal(s2.graphs.find(x => x.id === g.id).versionStatus, 'published');
    assert.throws(() => svc.action({ type: 'graph.save', payload: { versionId: g.versionId, nodes, edges } }), /immutable|Published/);
    const s3 = svc.action({ type: 'task.create', payload: { graphId: g.id, title: '从编辑器创建' } });
    assert.ok(s3.instances.some(i => i.kind === 'L1' && i.agentName === 'auditor'));
    assert.ok(s3.instances.some(i => i.kind === 'L2' && i.agentName === 'researcher'));
    assert.equal(s3.instances.filter(i => i.kind === 'L1').length, 1);
  } finally { close(svc, root); }
});

test('reconcile on reopen completes a task whose End sources are all done', () => {
  const { root, ctx } = make(); const svc = new PilineService(ctx, {});
  try {
    const s0 = svc.state(); const t = s0.tasks[0];
    const n1 = t.nodes.find(n => n.displayId === '1');
    const n2 = t.nodes.find(n => n.displayId === '2');
    svc.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: n1.id } });
    // Simulate a crash after the second owner completed, but before End advanced.
    const tx = svc.db;
    tx.prepare("UPDATE nodes SET status='completed', is_ready=0 WHERE id=?").run(n2.id);
    tx.prepare("UPDATE nodes SET status='not_started' WHERE task_id=? AND node_role='end'").run(t.id);
    svc.close();
    const svc2 = new PilineService(ctx, {});
    try {
      const s = svc2.state();
      assert.equal(s.tasks.find(x => x.id === t.id).status, 'done');
      assert.equal(s.tasks.find(x => x.id === t.id).outcome, 'success');
    } finally { close(svc2, root); }
  } finally { try { svc.close(); } catch {} rmSync(root, { recursive: true, force: true }); }
});
