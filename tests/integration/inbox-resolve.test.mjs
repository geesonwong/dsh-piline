// 受阻卡的「解除」与询问卡的「忽略」（Geeson D1-A / D2-A，2026-12-13）。
// 都走真实 action 入口（与插件页同一条路），用真实 SQLite。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, seedTestAgents, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
const TEST_ARCH = 'test_arch';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';

const SESSION = 'main-1';
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-resolve-')); const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}
function fakeRuntime() {
  /* 与 agent-messaging.test.mjs 同形的假运行时（那份已验证可用）：childId 以 child- 开头，
     agents.get 只认主会话与 child-*，这样绑定后的 L2 才能作为调用方通过角色检查。 */
  const calls = { activations: [], messages: [] };
  return { calls, subagents: {
    getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
    startActivation: async spec => { calls.activations.push(spec); return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }; },
    sendMessage: async (sender, targetId, content) => { calls.messages.push({ sender: sender?.id, targetId, text: content?.[0]?.text || '' }); return `m-${calls.messages.length}`; },
    rootOf: () => ({ id: 'main-1' }), listDescendants: async () => [],
  }, agents: { get: id => (id === 'main-1' || String(id).startsWith('child-') ? { id } : undefined) } };
}
/** 开始 → work（指派 test_dev，由引擎派生 L2）→ end。返回一个 L2 已领取 work、随时可以被阻塞的任务。 */
async function setup(svc, name = 'G') {
  const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } }).graphs[0];
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [{ key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' }, { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' }, { key: 'work2', name: '备用实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_ARCH, prompt: 'p2' }, { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' }],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'work2' }, { fromKey: 'work2', toKey: 'end' }],
    /* R14：环节绑的是会话，不是 Agent——两个 Agent 节点各要一个会话。 */
    sessions: [{ key: 'l1', name: 'L1 test_lead', kind: 'l1_owner' }, { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV }, { key: 's_arch', name: 'L2 test_arch', kind: 'agent', agentId: 'test_arch' }] } });
  await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  const run = await svc.runTask({ graphId: g.id, title: 'T', description: 'D' }, { id: SESSION });
  passStartNode(svc, run.l1SessionId, run.taskId); await sweepSpawnL2(svc);
  const work = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
  /* 本工作流有两个 L2 实例（work 的 dev、work2 的 arch）；arch 那个此刻还没派生、session_id 为 NULL。
     必须按**环节的指派实例**精确取 dev 那个的会话——不加条件会随机拿到空的那个，l2 为空、后面全部对不上。 */
  const l2 = svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(work.assignee_session_id).session_id;
  assert.ok(l2, 'precondition: the work node\'s executor has a live session');
  /* 引擎的派生已登记会话与角色，但没有 Agent 身份（真机由 piline_agent_bind / 钩子补上）；
     领取要求调用方既有角色又有 Agent，所以这里按环节的执行者补上绑定——绑到上面精确取到的那个 l2。 */
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: l2, parentSessionId: run.l1SessionId, nodeId: work.id, agentId: work.assignee_agent_id });
  svc.claimNode(l2, { nodeId: work.id });
  return { run, l2, work };
}
const node = (svc, id) => svc.db.prepare('SELECT status, blocked_reason, assignee_agent_id, assignee_session_id, is_ready FROM nodes WHERE id=?').get(id);
const resolve = (svc, p) => svc.action({ sessionId: SESSION, type: 'node.resolveBlocked', payload: p });
const eventsOf = (svc, tid) => svc.db.prepare('SELECT type, note FROM task_events WHERE task_id=? ORDER BY created_at').all(tid);

test('① 已就绪继续：环节退回就绪并直接派回原执行者，任务与环节都可继续', async () => {
  const { root, ctx } = make(); /* 工作区默认只种 TEST_LEAD/TEST_DEV；本文件要改派给 test_arch，所以显式把它也种进工作区。 */
  const svc = newTestService(ctx, {}); svc.ensure(SESSION); seedTestAgents(svc.db, null, [TEST_ARCH]); const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, l2, work } = await setup(svc, '继续流');
    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '等外部接口' });
    assert.equal(node(svc, work.id).status, 'blocked');
    const out = resolve(svc, { action: 'resume', taskId: run.taskId, nodeId: work.id, note: '接口已通' });
    assert.ok(out, 'returns state');
    const n = node(svc, work.id);
    assert.equal(n.status, 'not_started', 'back to ready'); assert.equal(n.is_ready, 1);
    const again = svc.db.prepare("SELECT target_session_id, payload_json FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY rowid DESC LIMIT 1").get(run.taskId, work.id);
    assert.equal(again.target_session_id, l2, 'handed straight back to the SAME executor (no new spawn)');
    assert.equal(JSON.parse(again.payload_json).resumed, true, 'marked as a resume, not a first dispatch');
    assert.ok(eventsOf(svc, run.taskId).some(e => e.type === 'node.resolve'), 'recorded');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_role='L1' AND type NOT IN ('node.ready')").get(run.taskId).n, 0, 'L1 never woken');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('② 重新指派：换成另一个 Agent 重做，引擎用新 Agent 重新派生；不换任务', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_DEV, TEST_LEAD, TEST_ARCH] }); const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, l2, work } = await setup(svc, '改派流');
    svc.blockNode(l2, { nodeId: work.id, reason: 'failed', note: '能力不足' });
    const other = svc.db.prepare("SELECT id FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2'").get(run.taskId, TEST_ARCH);
    assert.ok(other, 'precondition: the target Agent has a session instance in this task');
    resolve(svc, { action: 'reassign', taskId: run.taskId, nodeId: work.id, agentId: TEST_ARCH, note: '换负责人做' });
    const n = node(svc, work.id);
    assert.equal(n.assignee_agent_id, TEST_ARCH, 'node now points at the new Agent');
    assert.equal(n.assignee_session_id, other.id, 'bound to that Agent\'s existing session instance (instances are per session)');
    assert.equal(n.status, 'not_started'); assert.equal(n.is_ready, 1);
    const spawned = await sweepSpawnL2(svc);
    assert.equal(spawned, 1, 'the engine spawned the new Agent for that instance');
    const live = svc.db.prepare("SELECT agent_id, session_id FROM agent_sessions WHERE id=?").get(other.id);
    assert.equal(live.agent_id, TEST_ARCH); assert.ok(live.session_id, 'and it now has a live session');
    assert.ok(eventsOf(svc, run.taskId).some(e => e.type === 'node.reassign'), 'recorded');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('③ 跳过：按「人代为完成」记，留 run、留证据、标明是人工跳的；流程继续到 End', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_DEV, TEST_LEAD, TEST_ARCH] }); const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, l2, work } = await setup(svc, '跳过流');
    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '非关键环节' });
    resolve(svc, { action: 'skip', taskId: run.taskId, nodeId: work.id, note: '这次不做' });
    const n = node(svc, work.id);
    assert.equal(n.status, 'completed', 'treated as done so the flow proceeds');
    const runRow = svc.db.prepare('SELECT status, result_json FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1').get(work.id);
    assert.equal(runRow.status, 'completed'); assert.equal(JSON.parse(runRow.result_json).verdict, 'skipped'); assert.equal(JSON.parse(runRow.result_json).by, 'human', 'attributed to the human, not the Agent');
    assert.ok(eventsOf(svc, run.taskId).some(e => e.type === 'node.skip' && /人工跳过/.test(e.note)), 'recorded as a human skip');
    assert.ok(svc.db.prepare("SELECT count(*) n FROM task_artifacts WHERE task_id=?").get(run.taskId).n >= 1, 'evidence left');
    /* 2026-12-24：跳过时写的决策证据必须是真实文字（曾因入参名写成 body 而落库成字符串 "undefined"）。 */
    const skipArt = svc.db.prepare("SELECT title, value FROM task_artifacts WHERE task_id=? AND kind='decision' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.equal(skipArt.title, `跳过「${work.name}」`); assert.ok(skipArt.value.startsWith('人工判定该环节可不做') && skipArt.value.includes('这次不做'), 'skip artifact carries the real note'); assert.ok(!/undefined/.test(skipArt.value));
    /* 本夹具的流程是 work → work2 → end，所以跳过 work 推进到的是 work2（不是 End）。 */
    const next = svc.db.prepare("SELECT is_ready, status FROM nodes WHERE task_id=? AND template_node_key='work2'").get(run.taskId);
    assert.equal(next.is_ready, 1, 'flow advanced: the NEXT node is now ready');
    assert.equal(next.status, 'not_started');
    assert.equal(svc.db.prepare("SELECT is_ready FROM nodes WHERE task_id=? AND template_node_key='end'").get(run.taskId).is_ready, 0, 'End is not ready yet (work2 still has to run)');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('④ 终止：直接关掉任务；以及四类动作的边界', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_DEV, TEST_LEAD, TEST_ARCH] }); const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, l2, work } = await setup(svc, '终止流');
    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '做不了' });
    resolve(svc, { action: 'terminate', taskId: run.taskId, nodeId: work.id, note: '不做了' });
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'terminated');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('④b 解除动作的边界：未受阻的不能解、未知动作、改派给不存在或没有会话的 Agent 都被拒', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_DEV, TEST_LEAD, TEST_ARCH] }); const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run: r2, l2: l2b, work: w2 } = await setup(svc, '边界流');
    assert.throws(() => resolve(svc, { action: 'resume', taskId: r2.taskId, nodeId: w2.id }), /不在受阻状态/, 'cannot resolve a node that is not blocked');
    svc.blockNode(l2b, { nodeId: w2.id, reason: 'external', note: 'x' });
    assert.throws(() => resolve(svc, { action: 'teleport', taskId: r2.taskId, nodeId: w2.id }), /未知的解除动作/);
    assert.throws(() => resolve(svc, { action: 'reassign', taskId: r2.taskId, nodeId: w2.id, agentId: 'no-such-agent' }), /不存在或已被删除/);
    /* 改派给「这个环节当前的责任人」才是真正的同义重复——按节点上的实际指派实例取，不要假设它一定是 test_dev。 */
    const ownerAgent = svc.db.prepare('SELECT agent_id FROM agent_sessions WHERE id=?').get(w2.assignee_session_id).agent_id;
    assert.throws(() => resolve(svc, { action: 'reassign', taskId: r2.taskId, nodeId: w2.id, agentId: ownerAgent }), /已经由该 Agent 负责/, 'reassigning to the current owner is rejected');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('⑤ 忽略询问卡：整组标为已答（带「人工忽略」标记），发问 Agent 收到一条消息并被告知别再追问', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_DEV, TEST_LEAD, TEST_ARCH] }); const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, l2, work } = await setup(svc, '忽略流');
    const ask = svc.askUser(l2, { questions: [{ title: '用深色还是浅色？', options: [{ label: '深色' }, { label: '浅色' }] }, { title: '卡片多宽？', options: [{ label: '合适' }, { label: '太窄' }] }] });
    assert.ok(ask.batchId);
    const out = svc.action({ sessionId: SESSION, type: 'ask.ignore', payload: { batchId: ask.batchId, note: '已经在聊天里聊过了' } });
    assert.equal(out.result.ignored, 2);
    const rows = svc.db.prepare('SELECT status, reply_text answer FROM task_requests WHERE kind=\'ask\' AND batch_id=? ORDER BY seq').all(ask.batchId);
    assert.ok(rows.every(r => r.status === 'answered'), 'the card disappears (no pending asks left)');
    assert.match(rows[0].answer, /人工忽略/, 'recorded honestly as a human ignore, not a fake answer');
    assert.match(rows[0].answer, /已经在聊天里聊过了/, 'with the note');
    const msg = svc.db.prepare("SELECT payload_json FROM dispatches WHERE task_id=? AND type='ask.answered' ORDER BY rowid DESC LIMIT 1").get(run.taskId);
    const p = JSON.parse(msg.payload_json);
    assert.equal(p.ignored, true); assert.match(String(p.instruction), /不要再追问/, 'the Agent is told not to re-ask');
    assert.throws(() => svc.action({ sessionId: SESSION, type: 'ask.ignore', payload: { batchId: ask.batchId } }), /already been answered|已经/, 'ignoring twice is rejected');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('⑥ D3-A：一组必须整组答完；缺答时一次列全所有还缺的题，并带组号与格式', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_DEV, TEST_LEAD, TEST_ARCH] }); const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { l2 } = await setup(svc, '整组流');
    const qs = ['一', '二', '三', '四', '五', '六', '七', '八', '九'].map((x) => ({ title: `第${x}题`, options: [{ label: 'A' }, { label: 'B' }] }));
    const ask = svc.askUser(l2, { questions: qs });
    assert.equal(ask.totalInBatch, 9, 'no 5-question cap (S1): nine questions accepted as one group');
    // answer only #1 and #4 → the whole call is rejected and ALL missing ones are listed
    const err = (() => { try { svc.answerBatchFromChat(l2, { batchLabel: ask.batchLabel, answers: [{ n: 1, options: 'A' }, { n: 4, options: 'B' }] }); return null; } catch (e) { return e; } })();
    assert.ok(err, 'rejected');
    const msg = String(err.message);
    assert.match(msg, new RegExp(ask.batchLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'names the group');
    assert.match(msg, /还差 7 道/, 'counts what is missing');
    for (const n of [2, 3, 5, 6, 7, 8, 9]) assert.match(msg, new RegExp(`第 ${n} 题「第${'一二三四五六七八九'[n - 1]}题」`), `lists missing #${n}`);
    assert.doesNotMatch(msg, /第 1 题|第 4 题「/, 'does not list the ones that were answered');
    assert.match(msg, /1-A、2-BC/, 'shows the reply format');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_requests WHERE kind='ask' AND batch_id=? AND status='answered'").get(ask.batchId).n, 0, 'nothing was recorded (whole-group rule)');
    // answering all nine succeeds
    const ok = svc.answerBatchFromChat(l2, { batchLabel: ask.batchLabel, answers: qs.map((_, i) => ({ n: i + 1, options: 'A' })) });
    assert.ok(ok, 'full batch accepted');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('state 事件带 nodeId/payload：重决策弹框能拿到执行者交付环节的 evidence', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const g = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '交付证据' } }).graphs[0];
    svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
      nodes: [{ key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' }, { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' }, { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' }],
      edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }] } });
    await svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
    const run = await svc.runTask({ graphId: g.id, title: 'T', description: 'D' }, { id: SESSION });
    const work = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.db.prepare("INSERT INTO task_events (id,task_id,node_id,subject_kind,type,note,payload_json,actor_kind) VALUES ('ev-deliv',?,?,'node','node.collab-wait','人机节点交付，等人工确认',?,'agent')")
      .run(run.taskId, work.id, JSON.stringify({ nodeId: work.id, evidence: 'R1 完成：基线与范围已定' }));
    const ev = svc.state(SESSION).tasks.find((t) => t.id === run.taskId).events.find((e) => e.id === 'ev-deliv');
    assert.ok(ev, 'event is exposed on the task');
    assert.equal(ev.nodeId, work.id);
    assert.equal(ev.payload.evidence, 'R1 完成：基线与范围已定');
    assert.equal(ev.actorKind, 'agent', 'other event fields are unchanged');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
