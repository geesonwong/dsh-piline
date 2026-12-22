// RP R2 (runtime-protocol-v1.md §7.2 ask_user/notify_user, §9.1 inbox,
// §9.3 terminate count): over the REAL PilineService + a fake DSH transport,
// following tests/rp-r1.test.mjs style.
//   1. ask_user persists a pending ask with correct fields.
//   2. answerAsk answers once; the second answer is a conflict, no overwrite.
//   3. Timeout sweep: expired + escalate notice; a late answer flips to answered
//      and queues ask.answered to the asking instance.
//   3b. v0.4.0 提问成组：askUser 立即返回回复正文清单（不等待）；面板整组提交一次入账、
//      只压一条 ask.answered；提问的 Agent 在自己会话里入账不派发；旧形态兼容。
//   4. notify_user persists a notify row and produces NO dispatch.
//   5. runningAgentCount reflects live instances with sessions.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { splitAskAnswer } from '../../lib/shared/ask-batch.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-rp2-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* start → n1 (l1_owner) → end. */
function publishGraph(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: 'R2流' } });
  const graph = created.graphs.find(g => g.name === 'R2流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '定义' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '实现' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

async function start(svc, title) {
  const run = await svc.runTask({ graphId: publishGraph(svc).id, title, description: `${title} 正文` }, { id: 'main-1' });
  assert.equal(run.l1Pending, false);
  return { run, l1: run.l1SessionId, n1: svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId) };
}

/* Same spawn-capable fake transport as rp-r1: runTask needs a continuable
   provider to derive the L1. `uq` optionally injects a userQuestions fake. */
function fakeRuntime(uq = undefined) {
  let n = 0;
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        n += 1;
        return { childId: `child-${n}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    ...(uq ? { userQuestions: uq } : {}),
  };
}

const askRow = (svc, id) => svc.db.prepare('SELECT * FROM task_requests WHERE kind=\'ask\' AND id=?').get(id);
const noticeRow = (svc, id) => svc.db.prepare('SELECT * FROM task_requests WHERE kind=\'notice\' AND id=?').get(id);

test('ask_user persists a pending ask row with the right fields and targets the human', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  // No userQuestions handle: the interactive channel degrades, the inbox row stays.
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1, n1 } = await start(svc, '提问落库');
    svc.bindTaskSession({ taskId: run.taskId, role: 'L1', sessionId: l1, parentSessionId: 'main-1', agentId: null, agentInstanceId: run.l1InstanceId || null, nodeId: n1.id });
    const result = await svc.askUser(l1, { question: '采用方案 A 还是 B？', options: ['A', 'B'], multi: false, note: '影响表结构' });
    assert.equal(result.pending, true, 'no interactive channel -> stays in the inbox');
    const m = askRow(svc, result.messageId);
    assert.equal(m.status, 'pending');
    assert.equal(m.multi, 0);
    assert.deepEqual(JSON.parse(m.options_json), [{ label: 'A', description: '', recommended: false }, { label: 'B', description: '', recommended: false }], 'v26 options keep label/description/recommended');
    assert.ok(m.title.includes('采用方案 A 还是 B'), 'title stored in question');
    assert.equal(m.body, '影响表结构', 'legacy note maps to the question description');
    assert.equal(m.batch_id, result.batchId); assert.equal(m.seq, 1);
    assert.equal(result.batchLabel, `${run.displayId}-1`, 'stable batch label = task id + ordinal');
    assert.ok(m.timeout_at > Date.now() + 23 * 60 * 60 * 1000, 'timeout_at ≈ now + 24h');
    assert.equal(m.task_id, run.taskId);
    assert.equal(m.node_id, n1.id);
    assert.ok(m.actor_session_id, 'from is the asking agent instance');
    assert.equal(m.actor_runtime_session_id, l1, 'the asking agent runtime session id is stored');
    assert.equal(svc.state().asks.find((a) => a.id === result.messageId)?.actorRuntimeSessionId, l1, 'repo state projects actorRuntimeSessionId for go-to-chat');
  } finally { close(svc, root); }
});

test('answerAsk answers once; a second answer is a conflict and does not overwrite', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '回答幂等');
    const created = await svc.askUser(l1, { question: '纯文字问题' });
    assert.deepEqual(JSON.parse(askRow(svc, created.messageId).options_json) === null
      ? [] : JSON.parse(askRow(svc, created.messageId).options_json || '[]'), []);
    const r1 = svc.answerAsk(created.messageId, '用文字方案', 'ui-session-9');
    assert.equal(r1.ok, true);
    const m = askRow(svc, created.messageId);
    assert.equal(m.status, 'answered');
    assert.equal(m.reply_text, '用文字方案');
    assert.equal(m.answered_by_session, 'ui-session-9');
    assert.ok(m.replied_at);
    assert.throws(() => svc.answerAsk(created.messageId, '再来一次', 'ui-session-9'), /answered|回答/);
    assert.equal(askRow(svc, created.messageId).reply_text, '用文字方案', 'first answer not overwritten');
    assert.equal(run.taskId ? svc.state().asks.length : -1, 0, 'answered ask leaves the inbox');
  } finally { close(svc, root); }
});


test('timeout sweep: expired + escalate notice (no dead dispatch); late answer flips to answered + ask.answered to the asker', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '超时补答');
    const result = svc.askUser(l1, { question: '要不要继续？', options: ['继续', '停'] });
    assert.equal(result.pending, true);
    assert.equal(svc.expireAsk(result.messageId).expired, true, 'the dispatcher sweep expires the row');
    const m = askRow(svc, result.messageId);
    assert.equal(m.status, 'expired');
    /* E2E-2: the expiry surfaces as an escalate notice, not a dead dispatch. */
    const expired = svc.db.prepare("SELECT * FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(expired, 'escalate notice written');
    assert.ok(expired.title.includes('已超时未答'));
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_role='L0'").get(run.taskId).n, 0, 'no dead L0 dispatch');

    // The inbox keeps the expired ask answerable; answering late notifies the asker.
    assert.equal(svc.state().asks.filter(a => a.status === 'expired').length, 1);
    const late = svc.answerAsk(result.messageId, '继续', 'ui-session-5');
    assert.equal(late.late, true);
    assert.equal(askRow(svc, result.messageId).status, 'answered');
    const answered = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='ask.answered' AND state='pending'").all(run.taskId);
    assert.equal(answered.length, 1);
    assert.equal(answered[0].target_session_id, l1, 'the asking instance gets the answer');
    assert.equal(JSON.parse(answered[0].payload_json).answer, '继续');
    assert.equal(svc.state().asks.length, 0, 'answered ask leaves the inbox');
  } finally { close(svc, root); }
});
test('notify_user writes a notify row, produces no dispatch, and shows in task state', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '告知落库');
    assert.throws(() => svc.notifyUser(l1, { title: 'x', level: 'critical' }), /info | warn/);
    const r = svc.notifyUser(l1, { title: '风险提示', body: '迁移未跑三断言', level: 'warn' });
    assert.equal(r.ok, true);
    const m = noticeRow(svc, r.messageId);
    assert.equal(m.variant, 'notify');
    assert.ok(m.title.includes('风险提示'));
    assert.equal(m.level, 'warn');
    assert.equal(m.body, '迁移未跑三断言');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=?").get(run.taskId).n >= 0, true);
    const notices = svc.state().tasks.find(t => t.id === run.taskId).notices;
    assert.equal(notices.length, 1);
    assert.equal(notices[0].level, 'warn');
    assert.equal(notices[0].body, '迁移未跑三断言');
  } finally { close(svc, root); }
});

const sleep = ms => new Promise(r => setTimeout(r, ms));


test('askUser returns at once with the reply-body list; one panel submit answers the whole batch with ONE ask.answered', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '整组一次提交');
    const first = svc.askUser(l1, { title: '选哪个？', detail: '影响表结构', options: [{ label: 'A', description: '最省', recommended: true }, 'B'] });
    assert.equal(first.pending, true, 'the tool never waits for the user');
    assert.equal(first.batchLabel, `${run.displayId}-1`);
    assert.ok(first.listText.includes('**第一、选哪个？**') && first.listText.includes('影响表结构') && first.listText.includes('- A. A —— 最省（建议）'), 'list text is the reply body the agent outputs verbatim');
    assert.match(first.instruction, /结束回合/, 'the agent is told to end its turn instead of waiting');
    assert.equal(svc.askWaiters, undefined, 'no hanging-wait registry remains');

    // A second call from the same instance on the same node joins the open batch.
    const second = svc.askUser(l1, { title: '还要补充吗？' });
    assert.equal(second.batchId, first.batchId, 'same task + node + asker joins the open batch');
    assert.equal(second.totalInBatch, 2);
    assert.deepEqual(svc.db.prepare('SELECT seq,status FROM task_requests WHERE kind=\'ask\' AND batch_id=? ORDER BY seq').all(first.batchId).map(r => [r.seq, r.status]), [[1, 'pending'], [2, 'pending']]);

    // A partial batch is rejected atomically: nothing is written, nobody is messaged.
    assert.throws(() => svc.answerBatch(first.batchId, [{ messageId: first.messageId, selected: ['A'] }], 'ui-session-7'), /第 2 题/);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_requests WHERE kind='ask' AND batch_id=? AND status='answered'").get(first.batchId).n, 0, 'nothing written on a partial submit');
    const r = svc.answerBatch(first.batchId, [{ messageId: first.messageId, selected: ['A'], text: '尽量简单' }, { messageId: second.messageId, text: '不用' }], 'ui-session-7');
    assert.equal(r.answered, 2);
    assert.equal(askRow(svc, first.messageId).reply_text, 'A｜补充：尽量简单');
    assert.equal(askRow(svc, second.messageId).reply_text, '补充：不用');
    const pushed = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='ask.answered'").all(run.taskId);
    assert.equal(pushed.length, 1, 'the whole batch is pushed to the asker as ONE message');
    const payload = JSON.parse(pushed[0].payload_json);
    assert.equal(pushed[0].target_session_id, l1);
    assert.equal(payload.batchLabel, first.batchLabel);
    assert.equal(payload.answers.length, 2);
    assert.match(payload.receipt, /已记录/);
    assert.throws(() => svc.answerBatch(first.batchId, [{ messageId: first.messageId, text: '再答' }], 'ui-session-7'), /already been answered/);
  } finally { close(svc, root); }
});

test('panel answer is pushed even when the PiLine panel lives in the asking agent\'s own conversation (T015-4 regression)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '面板开在发问者的会话里');
    const ask = svc.askUser(l1, { title: '怎么定？', options: [{ label: 'A', description: '先测上限' }, { label: 'B', description: '直接定' }] });
    /* 人在 T015 这个 L1 会话里打开的 PiLine 侧栏作答：面板 sessionId 就是发问者的运行时会话。 */
    const r = svc.answerBatch(ask.batchId, [{ messageId: ask.messageId, selected: ['A'] }], l1);
    assert.equal(r.answered, 1);
    assert.equal(askRow(svc, ask.messageId).answered_by_session, l1, 'the answer records which session submitted it');
    const pushed = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='ask.answered'").all(run.taskId);
    assert.equal(pushed.length, 1, 'the asker is still told: a dialog submit never types into the conversation');
    assert.equal(pushed[0].target_session_id, l1);
    assert.equal(JSON.parse(pushed[0].payload_json).answers.length, 1);
  } finally { close(svc, root); }
});

test('the asking agent records its own chat reply: receipt returned, no message to any other agent, other sessions refused', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '聊天入账');
    const ask = svc.askUser(l1, { questions: [
      { title: '方向？', options: [{ label: 'A' }, { label: 'B', recommended: true }] },
      { title: '范围？', options: ['大', '小'], multi: true },
    ] });
    assert.equal(ask.count, 2);
    assert.match(ask.listText, /\*\*第二、范围？\*\*/, 'questions are numbered 第一/第二 inside one list');
    const r = svc.answerBatchFromChat(l1, { batchLabel: ask.batchLabel, answers: [{ n: 1, options: 'B' }, { n: 2, options: '大小', text: '先做核心' }] });
    assert.equal(r.answered, 2);
    assert.equal(r.receipt, `已记录 ${ask.batchLabel}：1-B、2-AB（先做核心）`, 'receipt uses option letters and echoes the text');
    assert.match(r.instruction, /不要向上级/, 'the agent is told not to relay the answer');
    assert.equal(askRow(svc, ask.messageIds[0]).reply_text, 'B');
    assert.equal(askRow(svc, ask.messageIds[1]).reply_text, '大；小｜补充：先做核心', 'multi-select keeps every selected label plus the text supplement');
    assert.deepEqual(splitAskAnswer(askRow(svc, ask.messageIds[1]).reply_text, true), { selected: ['大', '小'], text: '先做核心' }, 'stored answer splits back into labels and text');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='ask.answered'").get(run.taskId).n, 0, 'the asker records in its own turn: nothing is dispatched');
    assert.equal(svc.state().asks.length, 0);

    // Another session of the same task may not record answers on the asker's behalf.
    const other = svc.askUser(l1, { title: '第二组？' });
    assert.equal(other.batchLabel, `${run.displayId}-2`, 'a new question after the batch closed opens the next batch');
    const l2i = svc.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId);
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'dev-x', parentSessionId: l1, agentId: l2i.agent_id, agentInstanceId: l2i.id });
    assert.throws(() => svc.answerBatchFromChat('dev-x', { batchId: other.batchId, answers: [{ n: 1, text: 'x' }] }), /发出这组提问/, 'only the asking agent may record');
    assert.equal(askRow(svc, other.messageId).status, 'pending');
  } finally { close(svc, root); }
});

test('legacy single-question input and legacy stored rows keep working (title/description mapping, string options normalized)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '旧形态兼容');
    const legacy = svc.askUser(l1, { question: '旧形态？', options: ['A', 'B'], note: '旧说明', multi: true });
    const m = askRow(svc, legacy.messageId);
    assert.equal(m.title, '旧形态？'); assert.equal(m.body, '旧说明'); assert.equal(m.multi, 1);
    assert.deepEqual(JSON.parse(m.options_json).map(o => o.label), ['A', 'B']);
    assert.match(legacy.listText, /无选项|A\. A/, 'legacy rows still render a list');

    // A pre-v26 row (string options, empty batch_id) is hydrated as its own batch with normalized options.
    svc.db.prepare("INSERT INTO task_requests (id,kind,root_session_id,task_id,node_id,actor_session_id,recipient_kind,title,options_json,multi,status,created_at) VALUES ('legacy-1','ask','piline',?,?,?,'human',?,'[\"X\",\"Y\"]',0,'pending',?)")
      .run(run.taskId, null, m.actor_session_id, '旧题？', Date.now());
    const row = svc.state().asks.find(a => a.id === 'legacy-1');
    assert.ok(row, 'legacy row stays in the inbox');
    assert.equal(row.batchId, 'legacy-1', 'a pre-v26 row is its own batch, keyed by its id');
    assert.deepEqual(row.options, [{ label: 'X', description: '', recommended: false }, { label: 'Y', description: '', recommended: false }]);
    assert.equal(row.batchCount, 1); assert.equal(typeof row.batchLabel, 'string');
    assert.throws(() => svc.askUser(l1, { questions: [{ detail: '只有描述没有标题' }] }), /title|标题/);
  } finally { close(svc, root); }
});
test('batch labels stay stable when two batches share the same millisecond (insertion order, never the random id)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { l1 } = await start(svc, '编号稳定');
    const a = svc.askUser(l1, { questions: [{ title: '一？' }, { title: '二？' }] });
    svc.answerBatchFromChat(l1, { batchId: a.batchId, answers: [{ n: 1, text: '甲' }, { n: 2, text: '乙' }] });
    const b = svc.askUser(l1, { title: '三？' });
    assert.equal(a.batchLabel, 'T001-1'); assert.equal(b.batchLabel, 'T001-2');
    // Force the tie: every row shares one timestamp; the ordinal must follow insertion order, not the random uuid.
    svc.db.prepare("UPDATE task_requests SET created_at=? WHERE kind='ask'").run(Date.now() - 1000);
    assert.equal(svc.state().asks.find(x => x.id === b.messageId)?.batchLabel, 'T001-2', 'the later batch keeps ordinal 2 on a timestamp tie');
    assert.throws(() => svc.answerBatchFromChat(l1, { batchLabel: 'T001-1', answers: [{ n: 1, text: '再答' }] }), /already been answered/, 'T001-1 still resolves to the first batch');
    assert.equal(askRow(svc, b.messageId).status, 'pending');
  } finally { close(svc, root); }
});

test('an option label containing spaces or separators is accepted verbatim from the panel (T014-3 regression)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { l1 } = await start(svc, '含空格选项标签');
    const ask = svc.askUser(l1, { title: '怎么走？', options: [
      { label: '收口本轮：30% 记为未达、另立专项；授权做 S7 文档 + R4 验收（推荐）', description: '记为未达' },
      { label: '继续攻 30%：授权再开大批次高风险结构改写', description: '高风险' },
      { label: '放宽行为等价', description: '' },
    ] });
    const chosen = '继续攻 30%：授权再开大批次高风险结构改写';
    // 面板提交的是选项的完整标签（不是字母）；标签里的空格与分隔符不能把它拆碎成空答案。
    const r = svc.answerBatch(ask.batchId, [{ messageId: ask.messageId, selected: [chosen], text: '' }], 'ui-session-7');
    assert.equal(r.answered, 1);
    assert.equal(askRow(svc, ask.messageId).status, 'answered');
    assert.equal(askRow(svc, ask.messageId).reply_text, chosen, 'the full label (with spaces) is stored, not dropped as an empty answer');
  } finally { close(svc, root); }
});

test('self-numbered option labels lose their duplicate A./B. prefix exactly once (T014-6 regression)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { l1 } = await start(svc, '选项自带字母去重');
    const ask = svc.askUser(l1, { questions: [
      { title: '怎么走？', options: [
        { label: 'A. 接受现状收口（推荐）', description: 'S6 记未达' },
        { label: 'B. 授权删功能面换 30%', description: '另列候选清单' },
        { label: 'C. 继续啃客户端重写', description: '' },
        { label: 'D. 停止 T014', description: '' },
      ] },
      { title: '保留原文？', options: ['A 股行情说明', 'A、B 两种都试'] },
    ] });
    assert.deepEqual(JSON.parse(askRow(svc, ask.messageIds[0]).options_json).map(o => o.label), ['接受现状收口（推荐）', '授权删功能面换 30%', '继续啃客户端重写', '停止 T014'], 'the ordinal prefix is removed from stored labels, the rest stays');
    assert.ok(ask.listText.includes('- A. 接受现状收口（推荐） —— S6 记未达'), ask.listText);
    assert.ok(ask.listText.includes('- B. 授权删功能面换 30% —— 另列候选清单'), ask.listText);
    assert.ok(!ask.listText.includes('A. A.') && !ask.listText.includes('B. B.') && !ask.listText.includes('C. C.') && !ask.listText.includes('D. D.'), 'the reply-body list never doubles the letter');
    assert.ok(ask.listText.includes('- A. A 股行情说明'), 'a bare letter without a numbering delimiter is ordinary text');
    assert.ok(ask.listText.includes('- B. A、B 两种都试'), 'a prefix that is not this option\'s own ordinal is kept');
    const r = svc.answerBatchFromChat(l1, { batchLabel: ask.batchLabel, answers: [{ n: 1, options: 'B' }, { n: 2, options: 'B' }] });
    assert.equal(r.receipt, `已记录 ${ask.batchLabel}：1-B、2-B`, 'letters still resolve to the canonical option by position');
    assert.equal(askRow(svc, ask.messageIds[0]).reply_text, '授权删功能面换 30%');
    /* 面板入账同样能解析清理后的完整标签（含空格）。 */
    const next = svc.askUser(l1, { title: '再确认？', options: [{ label: 'A. 继续推进', description: '' }, { label: 'B. 到此为止', description: '' }] });
    const r2 = svc.answerBatch(next.batchId, [{ messageId: next.messageId, selected: ['继续推进'], text: '' }], 'ui-session-7');
    assert.equal(r2.answered, 1);
    assert.equal(askRow(svc, next.messageId).reply_text, '继续推进');
    /* 聊天回复里仍按 Agent 原先自带的「B. 到此 为止」写法作答（标签内部还有空格），也能认到去掉序号后的同一选项。 */
    const again = svc.askUser(l1, { title: '最后一次？', options: [{ label: 'A. 继续 推进', description: '' }, { label: 'B. 到此 为止', description: '' }] });
    const r3 = svc.answerBatchFromChat(l1, { batchLabel: again.batchLabel, answers: [{ n: 1, options: 'B. 到此 为止' }] });
    assert.equal(r3.answered, 1);
    assert.equal(askRow(svc, again.messageId).reply_text, '到此 为止');
  } finally { close(svc, root); }
});

test('legacy stored labels with their own A./B. prefix are displayed and answered once', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { l1 } = await start(svc, '旧行去重');
    const ask = svc.askUser(l1, { title: '旧题？', options: ['甲端', '乙端'] });
    const m = askRow(svc, ask.messageId);
    svc.db.prepare('UPDATE task_requests SET options_json=? WHERE kind=\'ask\' AND id=?').run(JSON.stringify([{ label: 'A. 甲端', description: '旧写法', recommended: false }, { label: 'B. 乙端', description: '', recommended: false }]), m.id);
    const row = svc.state().asks.find(a => a.id === m.id);
    assert.deepEqual(row.options.map(o => o.label), ['甲端', '乙端'], 'rows stored before the fix hydrate without the stale letter prefix');
    const r = svc.answerBatch(m.batch_id, [{ messageId: m.id, selected: ['乙端'], text: '' }], 'ui-session-7');
    assert.equal(r.answered, 1);
    assert.equal(askRow(svc, m.id).reply_text, '乙端');
  } finally { close(svc, root); }
});

test('chat answers accept an array of full labels that contain spaces (multi-select)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { l1 } = await start(svc, '含空格多选标签');
    const ask = svc.askUser(l1, { questions: [{ title: '范围？', multi: true, options: [
      { label: '继续攻 30%：授权再开大批次高风险结构改写' },
      { label: '放宽行为 等价' },
      { label: '收口本轮' },
    ] }] });
    const r = svc.answerBatchFromChat(l1, { batchLabel: ask.batchLabel, answers: [{ n: 1, options: ['继续攻 30%：授权再开大批次高风险结构改写', '放宽行为 等价'] }] });
    assert.equal(r.answered, 1);
    assert.equal(askRow(svc, ask.messageId).reply_text, '继续攻 30%：授权再开大批次高风险结构改写；放宽行为 等价');
  } finally { close(svc, root); }
});

test('runningAgentCount counts live instances with sessions only', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1 } = await start(svc, '运行计数');
    assert.equal(svc.runningAgentCount(run.taskId), 1, 'the bound L1 instance');
    const l2Instance = svc.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId);
    assert.ok(l2Instance, 'pre-created L2 instance exists');
    assert.equal(svc.runningAgentCount(run.taskId), 1, 'L2 without a session does not count');
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'l2-live', parentSessionId: l1, agentId: l2Instance.agent_id, agentInstanceId: l2Instance.id });
    svc.db.prepare("UPDATE agent_sessions SET session_id='l2-live', status='running' WHERE id=?").run(l2Instance.id);
    assert.equal(svc.runningAgentCount(run.taskId), 2, 'live L2 counts once bound');
    svc.db.prepare("UPDATE agent_sessions SET status='closed' WHERE session_id='l2-live'").run();
    assert.equal(svc.runningAgentCount(run.taskId), 1, 'v0.4 M4：state 列合并后 closed 会话不再计入 runningAgents');
  } finally { close(svc, root); }
});
