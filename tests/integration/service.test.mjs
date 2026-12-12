import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, ALL_TEST_AGENTS } from '../fixtures/seed-fixture.mjs';
import { openDemo, seedDemo } from '../fixtures/demo-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-svc-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('demo fixture: a task with an agent node and a human gate completes to End', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const s0 = openDemo(svc);
    assert.equal(s0.tasks.length, 1);
    /* Agent 计数算式（2026-12-11 种子清理后）：
     *   全局 2＝种子真人 Boss 1 ＋内置示例（presets/getting-started.json）的助手 pilot 1；
     *   工作区 3＝种子真人 Boss 1 ＋测试夹具 test-lead / test-dev 2；
     *   合计 2 ＋ 3 ＝ 5。旧看板体系的 5 个通用 Agent 与共享研发流程已不在种子里。 */
    assert.equal(s0.agents.length, 5);
    assert.equal(s0.agents.filter(a => a.kind === 'human' && a.scope === 'global').length, 1, '全局只有一个真人');
    assert.ok(s0.agents.some(a => a.scope === 'global' && a.id.startsWith('shared:agent:')));
    assert.ok(s0.graphs.some(g => g.scope === 'global' && g.id.startsWith('shared:graph:')));
    assert.equal(s0.tasks[0].displayId, 'T001');
    const t = s0.tasks[0];
    const n1 = t.nodes.find(n => n.displayId === '1');
    const n2 = t.nodes.find(n => n.displayId === '2');
    const s1 = svc.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: n1.id } });
    const gate = s1.tasks[0].nodes.find(n => n.displayId === '2');
    assert.equal(gate.status, 'blocked');
    assert.equal(gate.isReady, 0);
    const s2 = svc.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: n2.id } });
    /* 2026-12-08：最后一个业务节点完成后，End 只是「就绪」；由任务负责人完成 E 才收口。 */
    const endReady = s2.tasks[0].nodes.find(n => n.displayId === 'E');
    assert.equal(endReady.isReady, 1, 'End 就绪，等任务负责人执行收尾');
    assert.equal(s2.tasks[0].status, 'running', 'L1 完成 E 之前任务不算完成');
    const s3 = svc.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: endReady.id } });
    assert.equal(s3.tasks[0].status, 'done');
    assert.equal(s3.tasks[0].outcome, 'success');
  } finally { close(svc, root); }
});

test('create/start/terminate a new task from a published graph', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '新任务', description: '面板创建' } });
    assert.equal(s1.tasks.length, 2);
    const created = s1.tasks.find(t => t.title === '新任务');
    assert.equal(created.nodes.length, 4);
    const s2 = await svc.action({ type: 'task.start', payload: { taskId: created.id } });
    assert.equal(s2.tasks.find(t => t.id === created.id).status, 'running');
    const s3 = svc.action({ type: 'task.terminate', payload: { taskId: created.id } });
    assert.equal(s3.tasks.find(t => t.id === created.id).status, 'terminated');
  } finally { close(svc, root); }
});

test('export is self-contained and import creates a draft with key suffix', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const exported = svc.exportWorkflow({ graphId: graph.id });
    assert.equal(exported.format, 'piline.workflow');
    assert.equal(exported.formatVersion, 1);
    assert.equal(exported.defaultL1Agent, 'test-lead');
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
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const s0 = svc.action({ type: 'graph.create', payload: { name: '新流程' } });
    const g = s0.graphs.find(x => x.name === '新流程');
    assert.equal(g.versionStatus, 'draft');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', x: 180, y: 0 },
        { key: 'end', name: '完成', nodeRole: 'end', x: 180, y: 180 },
      ],
      edges: [{ fromKey: 'start', toKey: 'end' }],
    } });
    const s1 = svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    assert.equal(s1.graphs.find(x => x.id === g.id).versionStatus, 'published');
    const s2 = svc.action({ type: 'agent.avatar', payload: { agentId: 'test-lead', seed: 'new-seed' } });
    assert.equal(s2.agents.find(a => a.id === 'test-lead').avatarSeed, 'new-seed');
  } finally { close(svc, root); }
});

test('draft editor save replaces nodes/edges and can publish', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: ALL_TEST_AGENTS });
  try {
    const s0 = svc.action({ type: 'graph.create', payload: { name: '可编辑' } });
    const g = s0.graphs.find(x => x.name === '可编辑');
    const nodes = [
      { key: 'start', name: '开始', nodeRole: 'start', x: 180, y: 0 },
      { key: 'n1', name: '调研', nodeRole: 'normal', kind: 'agent', x: 180, y: 90, prompt: '调研', assigneeKind: 'agent', agentId: 'test-researcher' },
      { key: 'n2', name: '评审', nodeRole: 'normal', kind: 'human', x: 180, y: 180, prompt: '评审', assigneeKind: 'human', agentId: 'Boss' },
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
    const s3 = svc.action({ type: 'task.create', payload: { graphId: g.id, title: '从编辑器创建', description: '编辑器保存后创建' } });
    assert.ok(s3.instances.some(i => i.kind === 'L1' && i.agentName === 'test-lead'));
    assert.ok(s3.instances.some(i => i.kind === 'L2' && i.agentName === 'test-researcher'));
    assert.equal(s3.instances.filter(i => i.kind === 'L1').length, 1);
  } finally { close(svc, root); }
});

test('reconcile on reopen completes a task whose End sources are all done', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const s0 = openDemo(svc); const t = s0.tasks[0];
    const n1 = t.nodes.find(n => n.displayId === '1');
    const n2 = t.nodes.find(n => n.displayId === '2');
    svc.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: n1.id } });
    // Simulate a crash after the second owner completed, but before End advanced.
    const tx = svc.db;
    tx.prepare("UPDATE nodes SET status='completed', is_ready=0, blocked_reason=NULL WHERE id=?").run(n2.id);
    tx.prepare("UPDATE nodes SET status='not_started' WHERE task_id=? AND node_role='end'").run(t.id);
    svc.close();
    const svc2 = newTestService(ctx, {});
    try {
      const s = svc2.state();
      const tk = s.tasks.find(x => x.id === t.id);
      /* 2026-12-08：重启对账只把 End 置为就绪，收尾仍由任务负责人完成。 */
      assert.equal(tk.status, 'running', '对账不替 L1 收口');
      assert.equal(tk.nodes.find(n => n.displayId === 'E').isReady, 1, 'End 被置为就绪');
      const done = svc2.action({ type: 'task.complete', payload: { taskId: t.id, nodeId: tk.nodes.find(n => n.displayId === 'E').id } });
      assert.equal(done.tasks.find(x => x.id === t.id).status, 'done', 'L1 完成 E 后收口');
      assert.equal(done.tasks.find(x => x.id === t.id).outcome, 'success');
    } finally { close(svc2, root); }
  } finally { try { svc.close(); } catch {} rmSync(root, { recursive: true, force: true }); }
});

test('a request without sessionId does not reuse a previous workspace', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-multi-'));
  const ws1 = join(root, 'ws1'), ws2 = join(root, 'ws2');
  mkdirSync(ws1, { recursive: true }); mkdirSync(ws2, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [
    { id: 'w1', path: ws1, sessionIds: ['s1'] }, { id: 'w2', path: ws2, sessionIds: ['s2'] },
  ] } };
  const svc = newTestService(ctx, {});
  try {
    assert.equal(svc.state('s2').workspace.path, ws2);
    assert.equal(svc.state().workspace.path, ws1);
    assert.equal(svc.state('s1').workspace.path, ws1);
    assert.throws(() => svc.state('unknown'), /not attached to a workspace/);
  } finally { close(svc, root); }
});

test('agent running/idle flips are coalesced into one push per 1s window', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const changes = [];
    const off = svc.subscribeChanges(rev => changes.push(rev));
    const start = svc.currentRevision();
    /* The same status arriving twice is not news (hook frames repeat). */
    svc.onAgentStatus({ agent: { id: 'a1' }, status: 'running' });
    svc.onAgentStatus({ agent: { id: 'a1' }, status: 'running' });
    /* A burst of real flips inside one window (fast L2 start/stop). */
    for (let i = 0; i < 5; i += 1) svc.onAgentStatus({ agent: { id: 'a2' }, status: i % 2 ? 'idle' : 'running' });
    assert.equal(svc.currentRevision(), start, 'no push before the window closes');
    assert.equal(svc.dshActivity.get('a2').running, true, 'live activity map still tracks the newest status');
    await new Promise(resolve => setTimeout(resolve, 1300));
    assert.equal(changes.length, 1, 'a burst costs exactly one revision bump');
    assert.equal(svc.currentRevision(), start + 1);
    off();
  } finally { close(svc, root); }
});
