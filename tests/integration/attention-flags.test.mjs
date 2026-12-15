/* v0.4.0 M3：任务关注标记（attention）派生与任务页筛选对齐。
   覆盖五个来源：待你确认 / 待你处理 / 等你回答 / 打回超限 / 负责人不可用；
   并校验 state() 批量水合固定查询数（无 N+1）与客户端筛选/待决策卡片的标记来源对齐。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';

const SESSION = 'main-1';
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-attention-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}
function publishGraph(svc, name) {
  const created = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } });
  const g = created.graphs.find(x => x.name === name) || created.graphs[0];
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [
      { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
      { key: 'gate', name: '验收', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss', prompt: 'g' },
      { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'gate' }, { fromKey: 'gate', toKey: 'end' }],
    sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_test_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }, { key: 'human', name: 'human', kind: 'human', agentId: 'Boss' }],
  } });
  svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  return g;
}
function createTask(svc, graphId) {
  const t = svc.createTaskRow({ graphId, title: '关注标记测试', description: 'D' });
  svc.startTask({ taskId: t.id });
  return t.id;
}
const nodeOf = (svc, taskId, key) => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(taskId, key);
const attOf = (svc, taskId) => svc.state().tasks.find(t => t.id === taskId).attention;

test('待你确认：存在 displayStatus=awaiting 的环节（blocked+human）→ awaiting_confirm', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '待确认标记');
    const taskId = createTask(svc, g.id);
    const gate = nodeOf(svc, taskId, 'gate');
    svc.db.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human' WHERE id=?").run(gate.id);
    assert.deepEqual(attOf(svc, taskId), ['awaiting_confirm']);
    assert.deepEqual(svc.scopedState(taskId).tasks[0].attention, ['awaiting_confirm'], 'scopedState 同样带 attention');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('待你处理：存在 blocked 且 blocked_reason≠human 的环节 → needs_handling', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '待处理标记');
    const taskId = createTask(svc, g.id);
    const work = nodeOf(svc, taskId, 'work');
    svc.db.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='external' WHERE id=?").run(work.id);
    assert.deepEqual(attOf(svc, taskId), ['needs_handling']);
    svc.db.prepare("UPDATE nodes SET blocked_reason='human' WHERE id=?").run(work.id);
    assert.ok(!attOf(svc, taskId).includes('needs_handling'), 'human 待确认不算受阻');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('等你回答：有 status=pending 的 human_asks → ask_pending；answered 后消失', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '等你回答标记');
    const taskId = createTask(svc, g.id);
    svc.db.prepare("INSERT INTO human_asks (id,root_session_id,task_id,question,status) VALUES ('ask-1','r1',?,'Q?','pending')").run(taskId);
    assert.ok(attOf(svc, taskId).includes('ask_pending'));
    svc.db.prepare("UPDATE human_asks SET status='answered', answer='A' WHERE id='ask-1'").run();
    assert.ok(!attOf(svc, taskId).includes('ask_pending'));
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('打回超限：node.reject payload.limitExceeded=true 且该 node 仍 blocked → rework_limit；节点解除后消失', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '超限标记');
    const taskId = createTask(svc, g.id);
    const work = nodeOf(svc, taskId, 'work');
    svc.db.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='failed' WHERE id=?").run(work.id);
    svc.db.prepare("INSERT INTO task_events (id,task_id,node_id,subject_kind,type,payload_json,actor_kind,note) VALUES ('ev-limit',?,?,'node','node.reject',?,'engine','打回超限')").run(taskId, work.id, JSON.stringify({ limitExceeded: true, limit: 1 }));
    assert.deepEqual(attOf(svc, taskId), ['needs_handling', 'rework_limit']);
    /* 同样 payload 但节点已完成 → 不再算「仍 blocked」 */
    svc.db.prepare("UPDATE nodes SET status='completed', blocked_reason=NULL WHERE id=?").run(work.id);
    assert.ok(!attOf(svc, taskId).includes('rework_limit'));
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('负责人不可用：sweepSpawnL2 发现 L1 会话不可用 → 写 owner.unavailable 事件（去重）并派生 attention', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const calls = { activations: 0 };
  const fake = { calls, subagents: {
    getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
    startActivation: async () => { calls.activations++; return { childId: 'child-x', result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }; },
    sendMessage: async () => 'm-1', rootOf: () => ({ id: 'main-1' }), listDescendants: async () => [],
  }, agents: { get: () => undefined } };
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '负责人不可用标记');
    const taskId = createTask(svc, g.id);
    /* 让 work 成为可派候选：开始节点完成、work 就绪；L1 实例 session_id 为 NULL（负责人会话不可用）。 */
    svc.db.prepare("UPDATE nodes SET status='completed', is_ready=0 WHERE task_id=? AND template_node_key='start'").run(taskId);
    svc.db.prepare("UPDATE nodes SET is_ready=1 WHERE task_id=? AND template_node_key='work'").run(taskId);
    assert.equal(svc.db.prepare("SELECT session_id FROM agent_sessions WHERE id=(SELECT l1_session_id FROM tasks WHERE id=?)").get(taskId).session_id, null);
    await sweepSpawnL2(svc);
    const ev = svc.db.prepare("SELECT * FROM task_events WHERE task_id=? AND type='owner.unavailable'").all(taskId);
    assert.equal(ev.length, 1, '写入一条 owner.unavailable 事件');
    assert.equal(ev[0].payload_json.includes('l1-session-unavailable'), true);
    assert.deepEqual(attOf(svc, taskId), ['owner_unavailable']);
    await sweepSpawnL2(svc);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='owner.unavailable'").get(taskId).n, 1, '重复巡检不刷事件');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('SQL 计数守卫：15 任务 × 4 节点，state() 仍固定查询数（无 N+1，<=25 次 prepare）', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const g = publishGraph(svc, '批量 attention');
    for (let i = 1; i <= 15; i++) svc.createTaskRow({ graphId: g.id, title: `任务 ${i}`, description: `正文 ${i}` });
    /* 给部分任务上各种标记，确认水合仍走批量查询。 */
    const ids = svc.db.prepare('SELECT id FROM tasks').all().map(r => r.id);
    ids.forEach((id, i) => {
      if (i % 3 === 0) svc.db.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human' WHERE id=(SELECT id FROM nodes WHERE task_id=? AND template_node_key='gate')").run(id);
      if (i % 3 === 1) svc.db.prepare("INSERT INTO human_asks (id,root_session_id,task_id,question,status) VALUES (?, 'r1', ?, 'Q', 'pending')").run(`ask-${i}`, id);
      if (i % 3 === 2) svc.db.prepare("INSERT INTO task_events (id,task_id,subject_kind,type,payload_json) VALUES (?, ?, 'task', 'owner.unavailable', '{}')").run(`ev-${i}`, id);
    });
    const db = svc.resolveContext(SESSION).db;
    const origPrepare = db.prepare.bind(db);
    let prepares = 0;
    db.prepare = (sql, ...rest) => { prepares += 1; return origPrepare(sql, ...rest); };
    const st = svc.state(SESSION);
    db.prepare = origPrepare;
    assert.equal(st.tasks.length, 15);
    for (const t of st.tasks) assert.equal(t.nodes.length, 4);
    assert.ok(st.tasks.some(t => t.attention.includes('awaiting_confirm')));
    assert.ok(st.tasks.some(t => t.attention.includes('ask_pending')));
    assert.ok(st.tasks.some(t => t.attention.includes('owner_unavailable')));
    assert.ok(prepares <= 25, `expected <= 25 SQL prepares for 15 tasks x 4 nodes, got ${prepares}`);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('前端对齐：TasksView 用状态多选 + ZEN 档位（规则在 shared/task-filter）；DecisionInbox 按 attention 标记出卡', () => {
  const tv = readFileSync(new URL('../../src/client/features/tasks/TasksView.tsx', import.meta.url), 'utf8');
  assert.match(tv, /<StatusFilterMenu statusSet=\{statusSet\} onChange=\{setStatusSet\} locked=\{zenMode === 'focus'\} \/>/);
  assert.match(tv, /<ZenButton mode=\{zenMode\} onChange=\{\(\) => \{ const n = nextFilterOnZenClick\(\{ statusSet, zenMode \}\);/);
  assert.match(tv, /setZenMode\(zenAfterStatusChange\(zenMode, next\)\)/, 'editing the status dropdown re-derives the focus mode through the shared rule');
  assert.match(tv, /matchesTaskFilter\(t, statusSet, zenMode\)/);
  const toolbarHead = tv.slice(tv.indexOf('<div className="pl-task-toolbar">'), tv.indexOf('<span className="pl-spacer" />'));
  assert.ok(!tv.includes('ATTENTION_FLAGS') && !toolbarHead.includes('pl-seg'), 'attention flags are no longer filtered by their own segmented buttons');
  assert.match(tv, /readTaskFilterPrefs\(boot\)/, 'stored prefs go through the legacy migration');
  const inbox = readFileSync(new URL('../../src/client/features/gate/DecisionInbox.tsx', import.meta.url), 'utf8');
  assert.match(inbox, /att\.includes\('awaiting_confirm'\)/);
  assert.match(inbox, /att\.includes\('needs_handling'\) \|\| att\.includes\('rework_limit'\)/);
  assert.match(inbox, /attention\.includes\('ask_pending'\)/);
});
