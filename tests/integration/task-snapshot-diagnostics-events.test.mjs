/* 任务快照必须带出界面实际读取的两样东西（此前都只存在于前端不消费的单任务 scoped 状态里，界面因此静默失效）：
   ① diagnostics：任务详情「运行诊断」读的是快照任务上的 task.diagnostics；
   ② 带交付证据的事件：裁决弹框从快照任务的 task.events 里找执行 Agent 的交付证据，
      而 events 每任务只留最新 5 条——交付之后任务再写 5 条以上事件，证据被挤出，弹框静默回落成环节提示词。
   判据：诊断读数与单任务口径一致；最新 5 条之外仍能取到带证据的事件，且顺序仍是旧→新。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';

const SESSION = 'main-1';

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'piline-snapshot-diag-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  const svc = newTestService(ctx, {});
  svc.ensure(SESSION);
  return { root, svc };
}

function publishGraph(svc, name, leadId) {
  const created = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } });
  const g = created.graphs.find((x) => x.name === name);
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: leadId,
    nodes: [
      { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '环节提示词' },
      { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }],
  } });
  svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  return g;
}

const insertEvent = (svc, taskId, nodeId, type, at, payload = '{}', extra = {}) => svc.db.prepare(
  "INSERT INTO task_events (id, task_id, node_id, subject_kind, type, actor_kind, note, payload_json, created_at) VALUES (?, ?, ?, 'node', ?, ?, ?, ?, ?)"
).run(randomUUID(), taskId, nodeId, type, extra.actorKind || 'engine', extra.note || '', JSON.stringify(payload), at);

test('快照任务带 diagnostics，读数与单任务口径一致（催办 / 派生失败 / 死信）', () => {
  const { root, svc } = setup();
  try {
    const g = publishGraph(svc, '诊断流程', TEST_LEAD);
    const t = svc.createTaskRow({ graphId: g.id, title: '有诊断', description: 'D' });
    const node = svc.db.prepare('SELECT id FROM nodes WHERE task_id=? AND template_node_key=?').get(t.id, 'work');
    const now = Date.now();
    for (let i = 0; i < 3; i++) insertEvent(svc, t.id, node.id, 'node.resume', now + i);
    insertEvent(svc, t.id, node.id, 'node.spawn-failed', now + 10, {}, { note: '引擎派生 L2 失败：no slot' });
    svc.db.prepare("INSERT INTO dispatches (id, task_id, node_id, target_session_id, target_role, type, dedupe_key, state, last_error, updated_at) VALUES (?, ?, ?, 's1', 'L2', 'node.claim', ?, 'dead', 'boom', ?)")
      .run(randomUUID(), t.id, node.id, 'k-' + randomUUID(), now + 20);

    const snap = svc.state(SESSION).tasks.find((x) => x.id === t.id);
    assert.ok(Array.isArray(snap.diagnostics), '快照任务带 diagnostics 数组');
    assert.equal(snap.diagnostics.length, 1);
    const d = snap.diagnostics[0];
    assert.deepEqual((({ nudges, reactivates, spawnFailures, lastSpawnError, deadLetters, lastDeadError }) => ({ nudges, reactivates, spawnFailures, lastSpawnError, deadLetters, lastDeadError }))(d),
      { nudges: 3, reactivates: 0, spawnFailures: 1, lastSpawnError: 'no slot', deadLetters: 1, lastDeadError: 'boom' });
    assert.equal(d.lastAt, now + 20, 'lastAt 取各来源里最近一次的时间');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('快照任务带出带证据的交付事件：不被「最新 5 条」挤掉，顺序仍是旧→新', () => {
  const { root, svc } = setup();
  try {
    const g = publishGraph(svc, '证据流程', TEST_LEAD);
    const t = svc.createTaskRow({ graphId: g.id, title: '有交付', description: 'D' });
    const node = svc.db.prepare('SELECT id FROM nodes WHERE task_id=? AND template_node_key=?').get(t.id, 'work');
    const now = Date.now();
    insertEvent(svc, t.id, node.id, 'node.collab-wait', now, { evidence: '已按契约完成 A/B，见 docs/x.md' }, { actorKind: 'agent' });
    for (let i = 1; i <= 7; i++) insertEvent(svc, t.id, node.id, 'node.resume', now + i);

    const events = svc.state(SESSION).tasks.find((x) => x.id === t.id).events;
    assert.equal(events.length, 6, '最新 5 条 ＋ 被保留的那条带证据事件');
    const ats = events.map((e) => Number(e.createdAt));
    assert.deepEqual(ats, [...ats].sort((a, b) => a - b), '界面直接渲染，顺序必须是旧→新');
    const hit = events.find((e) => e.type === 'node.collab-wait');
    assert.ok(hit && hit.nodeId === node.id && hit.payload?.evidence === '已按契约完成 A/B，见 docs/x.md', '交付证据仍在，且带 nodeId（裁决弹框按 nodeId 查）');
    assert.equal(events.at(-1).type, 'node.resume', '最新一条照常是最近事件');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
