// 决策卡的通用化（2026-12-21 Geeson 拍板：界面不绑定任何工作流数据）。真实 action 入口 + 真实 SQLite。
// ① Task Note 键名不限字符集：中文等任意 Unicode 键可写入并回读；控制字符仍拒；值上限不放宽。
// ② 受阻原因只认结构化 escalate 通知（kind 投影 + nodeId 关联 + body 原文）；含「受阻」二字的普通通知不得命中。
// ③ 受阻卡的输入（环节状态 / 关注标记 / 结构化原因）对任意自定义 Note 键一视同仁（组装函数不读 Note 另有源码守卫）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, seedTestAgents, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';
import { openDemo } from '../fixtures/demo-fixture.mjs';
import { blockedReason } from '../../lib/client/features/gate/gateEvidence.js';

const SESSION = 'main-1';
const TEST_ARCH = 'test_arch';
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-gate-generic-')); const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}
function fakeRuntime() {
  return { calls: { activations: [], messages: [] }, subagents: {
    getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
    startActivation: async spec => ({ childId: `child-${spec.name}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
    sendMessage: async () => 'm-1', rootOf: () => ({ id: 'main-1' }), listDescendants: async () => [],
  }, agents: { get: id => (id === 'main-1' || String(id).startsWith('child-') ? { id } : undefined) } };
}
/** 开始 → work（test_dev，引擎派生 L2）→ end；返回一个 L2 已领取 work、随时可以被阻塞的任务。 */
async function setup(svc, name = 'G') {
  const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } }).graphs[0];
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [{ key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' }, { key: 'work', name: '实现环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '按需求实现' }, { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' }],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }],
    sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }] } });
  await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  const run = await svc.runTask({ graphId: g.id, title: '通用化', description: 'D' }, { id: SESSION });
  passStartNode(svc, run.l1SessionId, run.taskId); await sweepSpawnL2(svc);
  const work = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
  const l2 = svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(work.assignee_session_id).session_id;
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: l2, parentSessionId: run.l1SessionId, nodeId: work.id, agentId: work.assignee_agent_id });
  svc.claimNode(l2, { nodeId: work.id });
  return { run, l2, work };
}
const taskView = (svc, taskId) => svc.state(SESSION).tasks.find(t => t.id === taskId);

test('① Task Note 键名不限字符集：中文键可写入并回读，控制字符与超长键仍拒，值上限不变', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const t = openDemo(svc).tasks[0];
    const patch = { 验收结论: '通过', '整体报告': 'docs/quality/reports/x.md', '预检结论': 'ok', 'emoji-键-🚀': 'yes', verdict: 'legacy en key' };
    const r = svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch } });
    assert.deepEqual(r.note, patch, '任意 Unicode 键原样落库并回读');
    const got = svc.action({ type: 'task.note.get', payload: { taskId: t.id } });
    assert.equal(got.note['验收结论'], '通过'); assert.equal(got.note.verdict, 'legacy en key');
    await assert.rejects(async () => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { 'a\u0000b': 'x' } } }), /不合法/, '控制字符拒绝');
    await assert.rejects(async () => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { ['键'.repeat(65)]: 'x' } } }), /不合法/, '超过 64 个字符拒绝');
    svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { ['键'.repeat(64)]: 'ok' } } });
    await assert.rejects(async () => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { 大: '值'.repeat(4097) } } }), /4KB/, '单值 4KB 上限不放宽');
    /* 删除中文键同样生效 */
    const after = svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { 验收结论: null } } });
    assert.ok(!('验收结论' in after.note));
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('② 受阻卡原因只取结构化 escalate 通知；含「受阻」二字的普通通知不命中；通知投影带 kind', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.ensure(SESSION); seedTestAgents(svc.db, null, [TEST_ARCH]); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l2, work } = await setup(svc, '受阻结构化');
    /* 普通通知：文案故意带「环节「实现环节」受阻」字样，但 kind=notify → 不得被当成受阻原因 */
    svc.notifyUser(l2, { title: '环节「实现环节」受阻：这是普通通知的文案', body: '', level: 'info' });
    let view = taskView(svc, run.taskId);
    assert.ok(view.notices.every(n => n.kind), 'notice 投影带 kind');
    assert.equal(view.notices[0].kind, 'notify');
    assert.equal(view.nodes.filter(n => n.status === 'blocked' && n.blockedReason !== 'human').length, 0, '仅普通通知时没有受阻环节，也就不派生受阻卡');
    assert.equal(blockedReason(view.notices, work.id, 0), '', '普通通知不被当成受阻原因');

    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '等外部接口开通' });
    view = taskView(svc, run.taskId);
    const esc = view.notices.find(n => n.kind === 'escalate');
    assert.ok(esc, '阻塞写出 escalate 通知');
    assert.equal(esc.nodeId, work.id); assert.equal(esc.body, '等外部接口开通', 'body 是不带环节名前缀的原因原文');
    assert.equal(blockedReason(view.notices, work.id, 1), '等外部接口开通', '原因取自结构化 body，不是普通通知文案，也不靠裁剪标题');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('③ 旧数据兜底：escalate 通知没有 body 时用整句标题；没有环节 id 时仅当「唯一受阻环节 + 唯一无环节 escalate」才命中', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.ensure(SESSION); seedTestAgents(svc.db, null, [TEST_ARCH]); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l2, work } = await setup(svc, '旧数据兜底');
    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: 'x' });
    /* 模拟旧版本写入：没有 body、没有 node_id */
    svc.db.prepare("UPDATE task_requests SET body='', node_id=NULL WHERE kind=\'notice\' AND task_id=? AND variant='escalate'").run(run.taskId);
    let notices = taskView(svc, run.taskId).notices;
    assert.equal(blockedReason(notices, work.id, 1), '环节「实现环节」受阻（external）：x', '唯一受阻环节 + 唯一无环节 escalate → 用整句标题（不裁剪）');
    assert.equal(blockedReason(notices, work.id, 2), '', '受阻环节不止一个时不做无环节兜底');
    /* 再加一条无环节 escalate → 不再唯一 → 走受阻码兜底文案 */
    const rootSid = svc.db.prepare("SELECT root_session_id FROM task_requests WHERE kind='notice' AND task_id=? LIMIT 1").get(run.taskId).root_session_id;
    svc.db.prepare("INSERT INTO task_requests (id,kind,root_session_id,task_id,node_id,actor_session_id,recipient_kind,status,variant,level,title,body,created_at) VALUES ('n-x','notice',?,?,NULL,NULL,'human','none','escalate','warn','另一条','',?)").run(rootSid, run.taskId, Date.now());
    notices = taskView(svc, run.taskId).notices;
    assert.equal(blockedReason(notices, work.id, 1), '', '两条无环节 escalate 不再唯一 → 空串，界面用受阻码兜底');
    /* 普通通知即使带 node_id 也不参与 */
    svc.db.prepare("UPDATE task_requests SET node_id=? WHERE id='n-x'").run(work.id);
    svc.db.prepare("UPDATE task_requests SET variant='notify', title='环节「实现环节」受阻：伪装' WHERE id='n-x'").run();
    notices = taskView(svc, run.taskId).notices;
    assert.equal(blockedReason(notices, work.id, 1), '环节「实现环节」受阻（external）：x', 'notify 不命中，兜底恢复为唯一那条 escalate');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('④ 任意自定义 Note 键不改变决策卡：有/无任意键，受阻卡与重决策卡的数量、原因一致', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.ensure(SESSION); seedTestAgents(svc.db, null, [TEST_ARCH]); svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l2, work } = await setup(svc, '任意键');
    svc.blockNode(l2, { nodeId: work.id, reason: 'failed', note: '单测红' });
    const snap = () => { const v = taskView(svc, run.taskId); return JSON.stringify({ nodes: v.nodes.map(n => [n.id, n.status, n.blockedReason]), att: v.attention, reason: blockedReason(v.notices, work.id, 1), stuck: v.nodes.filter(n => n.status === 'blocked' && n.blockedReason !== 'human').length }); };
    const before = snap();
    svc.action({ type: 'task.note.set', payload: { taskId: run.taskId, patch: { verdict: '伪造结论', 验收结论: '伪造', report: 'x', 整体报告: 'y', requirements: 'a', spec: 'b', worktree: 'c', 工作树: 'd', 上线结果: 'e', 修复说明: 'f', 自定义: 'g' } } });
    assert.equal(snap(), before, '受阻卡的输入与原因不随 Note 键变化');
    svc.action({ type: 'task.note.set', payload: { taskId: run.taskId, patch: { verdict: null, 验收结论: null, report: null, 整体报告: null, requirements: null, spec: null, worktree: null, 工作树: null, 上线结果: null, 修复说明: null, 自定义: null } } });
    assert.equal(snap(), before);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
