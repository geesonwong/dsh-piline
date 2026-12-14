/* v0.4.0 M1：Node 显示状态推导（displayStatus 新字段，原 status 保持不变）。
   覆盖：待确认（blocked+human）、未执行（任务已关闭且环节未完成）、已暂停覆盖（D11）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD } from '../fixtures/seed-fixture.mjs';

const SESSION = 'main-1';
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-display-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}

function publishGraph(svc, name) {
  const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } }).graphs[0];
  const nodes = [
    { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
    { key: 'n_not', name: '未开始环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
    { key: 'n_ready', name: '待领取环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
    { key: 'n_run', name: '进行中环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
    { key: 'n_wait', name: '待确认环节', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss', prompt: 'p' },
    { key: 'n_ext', name: '受阻环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
    { key: 'n_done', name: '已完成环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
    { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
  ];
  const keys = nodes.map(n => n.key);
  const edges = keys.slice(0, -1).map((k, i) => ({ fromKey: k, toKey: keys[i + 1] }));
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: TEST_LEAD, nodes, edges,
    sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_test_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }, { key: 'human', name: 'human', kind: 'human', agentId: 'Boss' }],
  } });
  svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  return g;
}

function createTask(svc, graphId) {
  const t = svc.createTaskRow({ graphId, title: '显示态测试', description: '覆盖三种推导' });
  svc.startTask({ taskId: t.id });
  return t.id;
}
const setNode = (svc, taskId, key, status, isReady, blockedReason = null) =>
  svc.db.prepare('UPDATE nodes SET status=?, is_ready=?, blocked_reason=? WHERE task_id=? AND template_node_key=?').run(status, isReady, blockedReason, taskId, key);
const nodesOf = (svc, taskId) => svc.state().tasks.find(t => t.id === taskId).nodes;
const byKey = (nodes) => Object.fromEntries(nodes.map(n => [n.templateKey, n]));

test('待确认：blocked + blocked_reason=human 推导为 awaiting，原 status 保持 blocked', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '待确认显示');
    const taskId = createTask(svc, g.id);
    setNode(svc, taskId, 'n_wait', 'blocked', 0, 'human');
    const n = byKey(nodesOf(svc, taskId)).n_wait;
    assert.equal(n.displayStatus, 'awaiting');
    assert.equal(n.status, 'blocked', '原 status 字段保留不变');
    assert.equal(n.blockedReason, 'human');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('未执行：任务已关闭（completed/terminated）且环节未完成 → unexecuted；已完成环节保持 completed', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '未执行显示');
    const taskId = createTask(svc, g.id);
    setNode(svc, taskId, 'n_done', 'completed', 0);
    setNode(svc, taskId, 'n_wait', 'blocked', 0, 'human');
    setNode(svc, taskId, 'n_run', 'running', 0);
    svc.db.prepare("UPDATE tasks SET status='terminated', outcome='cancel' WHERE id=?").run(taskId);
    const nodes = byKey(nodesOf(svc, taskId));
    assert.equal(nodes.n_done.displayStatus, 'completed');
    for (const k of ['start', 'n_not', 'n_ready', 'n_run', 'n_wait', 'n_ext', 'end']) assert.equal(nodes[k].displayStatus, 'unexecuted', `${k} 未完成 → 未执行`);
    assert.equal(nodes.n_wait.status, 'blocked', '原 status 字段保留');
    /* completed 任务同理：未完成环节也显示未执行 */
    svc.db.prepare("UPDATE tasks SET status='completed' WHERE id=?").run(taskId);
    assert.equal(byKey(nodesOf(svc, taskId)).n_not.displayStatus, 'unexecuted');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('已暂停覆盖（D11）：未开始/待领取/受阻 → paused；进行中/待确认/已完成保持原显示态', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '暂停显示');
    const taskId = createTask(svc, g.id);
    setNode(svc, taskId, 'start', 'completed', 0);
    setNode(svc, taskId, 'n_ready', 'not_started', 1);
    setNode(svc, taskId, 'n_run', 'running', 0);
    setNode(svc, taskId, 'n_wait', 'blocked', 0, 'human');
    setNode(svc, taskId, 'n_ext', 'blocked', 0, 'external');
    setNode(svc, taskId, 'n_done', 'completed', 0);
    /* M1 仍沿用旧暂停写法 blocked + status_reason='paused'（M2 迁移 027 才升格为 status='paused'）。 */
    svc.db.prepare("UPDATE tasks SET status='blocked', status_reason='paused' WHERE id=?").run(taskId);
    const nodes = byKey(nodesOf(svc, taskId));
    for (const k of ['n_not', 'n_ready', 'n_ext', 'end']) assert.equal(nodes[k].displayStatus, 'paused', `${k} 被已暂停覆盖`);
    assert.equal(nodes.n_run.displayStatus, 'running');
    assert.equal(nodes.n_wait.displayStatus, 'awaiting');
    assert.equal(nodes.start.displayStatus, 'completed');
    assert.equal(nodes.n_done.displayStatus, 'completed');
    assert.equal(nodes.n_ready.status, 'todo', '原 status 字段仍是旧 UI 状态名，不被 displayStatus 替换');

    /* scopedState（loadScopedTaskState）同样带 displayStatus */
    const scoped = svc.scopedState(taskId);
    const sn = byKey(scoped.tasks[0].nodes);
    assert.equal(sn.n_not.displayStatus, 'paused');
    assert.equal(sn.n_wait.displayStatus, 'awaiting');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
