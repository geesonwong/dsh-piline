/* 真机 T012 缺陷回归：工具输出必须是无损 JSON（键值不得为 undefined / 函数 /
   非有限数字）。覆盖：bindL2 首次绑定与复用、piline_agent_bind 工具包装器的
   实际输出（registerAutomation 捕获的真实 handler）、piline_task_get、
   ask/card 类返回（含无选项分支）、state/scopedState 全量扫描兜底。 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { assertLosslessJson } from '../fixtures/lossless-json.mjs';

function fakeRuntime() {
  const calls = { children: [] };
  return {
    calls,
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async () => ({ childId: 'child-x', name: 'l1', result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => calls.children.map(id => ({ id })),
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    startChild() { const id = `l2-${calls.children.length + 1}`; calls.children.push(id); return id; },
  };
}

async function setupTask() {
  const root = mkdtempSync(join(tmpdir(), 'piline-lossless-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  const created = svc.action({ type: 'graph.create', payload: { name: '无损JSON流' } });
  const graph = created.graphs.find(g => g.name === '无损JSON流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '定义', x: 10, y: 10 },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '实现', x: 10, y: 20 },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 30 },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  const run = await svc.runTask({ graphId: svc.state().graphs.find(x => x.id === graph.id).id, title: '无损任务', description: 'T012 回归' }, { id: 'main-1' });
  passStartNode(svc, run.l1SessionId, run.taskId);
  return { root, svc, run, fake: svc.runtime };
}

/* 捕获真实注册的工具 handler（工具包装器路径），供直接调用。 */
function captureToolHandlers(svc) {
  const handlers = {};
  const fakeCtx = {
    inject: null,
    get: () => null,
    tools: { register: def => { handlers[def.name] = async (args, exec) => def.execute(args, exec); } },
    skills: null, commands: null,
    on: () => {},
    effect: fn => { fn(); return () => {}; },
    profileContext: { dir: svc.ctx.profileContext.dir },
    workspaceRegistry: svc.ctx.workspaceRegistry,
  };
  registerAutomation(fakeCtx, svc);
  return handlers;
}

const execFor = id => ({ agent: { id }, signal: undefined, callId: 't1', name: 'x' });

test('bindL2：首次绑定与复用路径的返回都是无损 JSON（不再出现值为 undefined 的键）', async () => {
  const { root, svc, run } = await setupTask();
  try {
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    const l1 = run.l1SessionId;
    const child = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: child, parentSessionId: l1, provider: 'spawn' });
    const first = await svc.bindL2(l1, { childSessionId: child, agentId: 'test_dev', nodeId: n2.id });
    assertLosslessJson(assert, first, 'bindL2 首次绑定');
    assert.ok(!('reused' in first) && !('reusedSessionId' in first), '首次绑定不带 reused/reusedSessionId 键');
    const again = await svc.bindL2(l1, { childSessionId: child, agentId: 'test_dev', nodeId: n2.id });
    assertLosslessJson(assert, again, 'bindL2 复用');
    assert.equal(again.reused, true, '复用路径 reused=true');
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});

test('piline_agent_bind 工具包装器实际输出 / piline_task_get / state 扫描均无损', async () => {
  const { root, svc, run, fake } = await setupTask();
  try {
    const handlers = captureToolHandlers(svc);
    svc.attachRuntime(withTopLevelSessions(fake)); // registerAutomation 会重置 runtime，恢复假 transport
    assert.ok(handlers.piline_agent_bind && handlers.piline_task_get && handlers.piline_notify_user, '工具已注册');
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    const l1 = run.l1SessionId;
    const child = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: child, parentSessionId: l1, provider: 'spawn' });
    const bindOut = await handlers.piline_agent_bind({ childSessionId: child, agentId: 'test_dev', nodeId: n2.id }, execFor(l1));
    assertLosslessJson(assert, bindOut, 'piline_agent_bind 首次绑定输出');
    assert.ok(bindOut.l2Prompt, '包装器输出带 l2Prompt');
    const taskGet = await handlers.piline_task_get({}, execFor(child));
    assertLosslessJson(assert, taskGet, 'piline_task_get 输出');
    // state / scopedState 全量兜底扫描（多条工具共用这两个出口）
    assertLosslessJson(assert, svc.state(l1), 'state(l1)');
    assertLosslessJson(assert, svc.scopedState(run.taskId), 'scopedState');
    // 树（piline_agent_tree 出口）
    assertLosslessJson(assert, svc.state(l1).agentTree, 'agentTree');
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});

test('ask/card 类返回：无选项分支、pending、通知均为无损 JSON', async () => {
  const { root, svc, run, fake } = await setupTask();
  try {
    const handlers = captureToolHandlers(svc);
    svc.attachRuntime(withTopLevelSessions(fake)); // registerAutomation 会重置 runtime，恢复假 transport
    const l1 = run.l1SessionId;
    // notify_user（card 类）
    const notify = await handlers.piline_notify_user({ title: '标题', body: '正文', level: 'info' }, execFor(l1));
    assertLosslessJson(assert, notify, 'piline_notify_user');
    // v0.4.0：ask_user 整组登记后立即返回（不再弹宿主控件），返回为无损 JSON
    const pending = await handlers.piline_ask_user({ questions: [{ title: '选一个' }] }, execFor(l1));
    assertLosslessJson(assert, pending, 'ask_user 无选项 pending');
    assert.equal(pending.pending, true);
    assert.ok(pending.listText.includes('（无选项，请直接文字回答）'), '无选项题在清单里提示直接文字回答');
    const withOpts = await handlers.piline_ask_user({ questions: [{ title: '选一个', detail: '说明', options: [{ label: 'A', description: '最省', recommended: true }, { label: 'B' }] }] }, execFor(l1));
    assertLosslessJson(assert, withOpts, 'ask_user 带选项');
    assert.equal(withOpts.batchId, pending.batchId, '同一环节的未答提问并入同一组');
    const answered = await handlers.piline_ask_answer({ batchId: withOpts.batchId, answers: [{ n: 1, text: '就这个' }, { n: 2, options: 'A', text: '补充' }] }, execFor(l1));
    assertLosslessJson(assert, answered, 'ask_answer 入账回执');
    assert.equal(answered.answered, 2);
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});


test('多题追问（A1）：一次调用就是一组，清单逐题编号并带选项描述与建议；整组一次入账', async () => {
  const { root, svc, run, fake } = await setupTask();
  try {
    const handlers = captureToolHandlers(svc); /* registerAutomation 会重置 runtime：先捕获再挂假通道 */
    svc.attachRuntime(withTopLevelSessions({ ...fake }));
    const out = await handlers.piline_ask_user({ questions: [
      { title: '要不要带参数？', detail: '需求已收敛', options: [{ label: '不带参数', description: '最省', recommended: true }, { label: '支持 --name' }] },
      { title: '文档放哪？', options: [{ label: 'docs/greet.md' }, { label: 'README' }] },
    ] }, execFor(run.l1SessionId));
    assertLosslessJson(assert, out, 'ask_many');
    assert.equal(out.pending, true, 'the tool returns at once: the agent outputs the list and ends its turn');
    assert.equal(out.count, 2); assert.equal(out.messageIds.length, 2);
    assert.match(out.listText, /第一、要不要带参数？[\s\S]*需求已收敛[\s\S]*- A\. 不带参数 —— 最省（建议）/, 'title, description, option description and the suggested mark all reach the reply body');
    assert.match(out.listText, /第二、文档放哪？[\s\S]*- B\. README/, 'questions are ordered 第一/第二 in one list');
    const rows = svc.db.prepare('SELECT seq,title question,body detail,options_json FROM task_requests WHERE kind=\'ask\' AND batch_id=? ORDER BY seq').all(out.batchId);
    assert.deepEqual(rows.map(r => [r.seq, r.question]), [[1, '要不要带参数？'], [2, '文档放哪？']], 'each question keeps its own inbox row, ordered in the batch');
    assert.equal(JSON.parse(rows[0].options_json)[0].description, '最省', 'option description is stored');
    const rec = await handlers.piline_ask_answer({ batchLabel: out.batchLabel, answers: [{ n: 1, options: 'A' }, { n: 2, options: 'docs/greet.md' }] }, execFor(run.l1SessionId));
    assertLosslessJson(assert, rec, 'ask_answer');
    assert.equal(rec.answered, 2);
    assert.match(rec.receipt, /^已记录 T001-1：1-A、2-A$/);
    assert.deepEqual(svc.db.prepare('SELECT status FROM task_requests WHERE kind=\'ask\' AND batch_id=? ORDER BY seq').all(out.batchId).map(r => r.status), ['answered', 'answered']);
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});

test('多题追问（A1）：面板整组提交，漏答的题挡住提交并保持待答；答满后只压一条消息', async () => {
  const { root, svc, run, fake } = await setupTask();
  try {
    const handlers = captureToolHandlers(svc);
    svc.attachRuntime(withTopLevelSessions({ ...fake }));
    const out = await handlers.piline_ask_user({ questions: [{ title: '甲？', options: ['A', 'B'] }, { title: '乙？', options: ['C'] }] }, execFor(run.l1SessionId));
    assert.equal(out.pending, true);
    /* 面板只答第一题：整组拒绝，第二题保持待答，不发明答案，也不发任何消息。 */
    assert.throws(() => svc.answerBatch(out.batchId, [{ messageId: out.messageIds[0], selected: ['A'] }], 'ui-session-1'), /第 2 题/);
    assert.deepEqual(svc.db.prepare('SELECT status FROM task_requests WHERE kind=\'ask\' AND id IN (?,?) ORDER BY rowid').all(...out.messageIds).map(r => r.status), ['pending', 'pending']);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='ask.answered'").get(run.taskId).n, 0, 'a rejected submit dispatches nothing');
    const r = svc.answerBatch(out.batchId, [{ messageId: out.messageIds[0], selected: ['A'] }, { messageId: out.messageIds[1], text: '不用 C，直接做' }], 'ui-session-1');
    assert.equal(r.answered, 2);
    assert.deepEqual(svc.db.prepare('SELECT status FROM task_requests WHERE kind=\'ask\' AND id IN (?,?)').all(...out.messageIds).map(r => r.status).sort(), ['answered', 'answered']);
    const pushed = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='ask.answered'").all(run.taskId);
    assert.equal(pushed.length, 1, 'one confirm = one message to the asking agent');
    assert.equal(pushed[0].target_session_id, run.l1SessionId);
    assert.equal(JSON.parse(pushed[0].payload_json).answers[1].answer, '补充：不用 C，直接做');
    assert.equal(svc.state().asks.length, 0, 'answered batch leaves the inbox');
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});
