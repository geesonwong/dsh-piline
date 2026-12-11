/* 真机 T012 缺陷回归：工具输出必须是无损 JSON（键值不得为 undefined / 函数 /
   非有限数字）。覆盖：bindL2 首次绑定与复用、piline_agent_bind 工具包装器的
   实际输出（registerAutomation 捕获的真实 handler）、piline_task_get、
   ask/card 类返回（含无选项分支）、state/scopedState 全量扫描兜底。 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../lib/host/service.js';
import { newTestService } from './helpers/seed-fixture.mjs';
import { registerAutomation } from '../lib/host/tools.js';
import { passStartNode } from './helpers/lifecycle.mjs';
import { assertLosslessJson } from './helpers/lossless-json.mjs';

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
  svc.attachRuntime(fakeRuntime());
  const created = svc.action({ type: 'graph.create', payload: { name: '无损JSON流' } });
  const graph = created.graphs.find(g => g.name === '无损JSON流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '定义', x: 10, y: 10 },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test-dev', prompt: '实现', x: 10, y: 20 },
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
    const first = await svc.bindL2(l1, { childSessionId: child, agentId: 'test-dev', nodeId: n2.id });
    assertLosslessJson(assert, first, 'bindL2 首次绑定');
    assert.ok(!('reused' in first) && !('reusedSessionId' in first), '首次绑定不带 reused/reusedSessionId 键');
    const again = await svc.bindL2(l1, { childSessionId: child, agentId: 'test-dev', nodeId: n2.id });
    assertLosslessJson(assert, again, 'bindL2 复用');
    assert.equal(again.reused, true, '复用路径 reused=true');
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});

test('piline_agent_bind 工具包装器实际输出 / piline_task_get / state 扫描均无损', async () => {
  const { root, svc, run, fake } = await setupTask();
  try {
    const handlers = captureToolHandlers(svc);
    svc.attachRuntime(fake); // registerAutomation 会重置 runtime，恢复假 transport
    assert.ok(handlers.piline_agent_bind && handlers.piline_task_get && handlers.piline_notify_user, '工具已注册');
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    const l1 = run.l1SessionId;
    const child = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: child, parentSessionId: l1, provider: 'spawn' });
    const bindOut = await handlers.piline_agent_bind({ childSessionId: child, agentId: 'test-dev', nodeId: n2.id }, execFor(l1));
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
    svc.attachRuntime(fake); // registerAutomation 会重置 runtime，恢复假 transport
    const l1 = run.l1SessionId;
    // notify_user（card 类）
    const notify = await handlers.piline_notify_user({ title: '标题', body: '正文', level: 'info' }, execFor(l1));
    assertLosslessJson(assert, notify, 'piline_notify_user');
    // ask_user 无选项分支（userQuestions 不可用 → pending 收件箱路径）
    const pending = await handlers.piline_ask_user({ question: '选一个', options: [], multi: false }, execFor(l1));
    assertLosslessJson(assert, pending, 'ask_user 无选项 pending');
    assert.equal(pending.pending, true);
    // 无选项分支：uq.ask 入参不挂 options 键（与原 undefined 行为等价），capture 验证
    let capturedInput = null;
    svc.attachRuntime({ ...fakeRuntime(), userQuestions: { ask: async input => { capturedInput = input; return { answers: [{ selected: [], text: '好的' }] }; } } });
    await handlers.piline_ask_user({ question: '自由提问', options: [], multi: false }, execFor(l1));
    assert.ok(!('options' in capturedInput.questions[0]), '无选项时不挂 options 键');
    assert.ok(!('detail' in capturedInput.questions[0]), '无 note 时不挂 detail 键');
    // ask_user 带选项 + userQuestions 超时路径（假 uq 永不答复）
    svc.attachRuntime({ ...fakeRuntime(), userQuestions: { ask: async ({ questions }) => ({ questions }) } });
    const handlers2 = captureToolHandlers(svc);
    const answered = await handlers2.piline_ask_user({ question: '选一个', options: ['A', 'B'], multi: false }, execFor(l1));
    assertLosslessJson(assert, answered, 'ask_user 带选项');
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});

test('多题追问（A1）：一次弹窗问多题，每题在收件箱各占一行并逐题落答案', async () => {
  const { root, svc, run, fake } = await setupTask();
  try {
    let captured = null;
    const handlers = captureToolHandlers(svc); /* registerAutomation 会重置 runtime：先捕获再挂假通道 */
    svc.attachRuntime({ ...fake, userQuestions: { ask: async input => {
      captured = input;
      return { answers: [{ id: 'q0', selected: ['不带参数'] }, { id: 'q1', selected: ['docs/greet.md'] }] };
    } } });
    const out = await handlers.piline_ask_user({ header: 'Luna 的两个问题', questions: [
      { question: '要不要带参数？', options: [{ label: '不带参数', description: '最省' }, { label: '支持 --name' }], note: '需求已收敛' },
      { question: '文档放哪？', options: [{ label: 'docs/greet.md' }, { label: 'README' }] },
    ] }, execFor(run.l1SessionId));
    assertLosslessJson(assert, out, 'ask_many');
    assert.equal(out.ok, true);
    assert.deepEqual(out.answers, ['不带参数', 'docs/greet.md']);
    assert.equal(captured.questions.length, 2, 'one popup carries both questions');
    assert.equal(captured.questions[0].header, 'Luna 的两个问题');
    assert.equal(captured.questions[0].detail, '需求已收敛');
    assert.equal(captured.questions[0].options[0].description, '最省', 'option carries its one-line consequence');
    const rows = svc.db.prepare("SELECT status,answer FROM agent_messages WHERE task_id=? AND kind='ask'").all(run.taskId);
    assert.equal(rows.filter(r => r.status === 'answered').length, 2, 'each question is its own answered inbox row');
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});

test('多题追问（A1）：弹窗不可用时全部进收件箱，可逐题补答；用户漏答的题保持待答', async () => {
  const { root, svc, run, fake } = await setupTask();
  try {
    let handlers = captureToolHandlers(svc);
    svc.attachRuntime({ ...fake, userQuestions: undefined }); /* 无弹窗通道 */
    const pendingOut = await handlers.piline_ask_user({ questions: [{ question: '甲？', options: ['A', 'B'] }, { question: '乙？', options: ['C'] }] }, execFor(run.l1SessionId));
    assert.equal(pendingOut.pending, true);
    assert.equal(pendingOut.messageIds.length, 2);
    await svc.answerAsk(pendingOut.messageIds[0], 'A', run.l1SessionId);
    let rows = svc.db.prepare("SELECT status FROM agent_messages WHERE id IN (?,?) ORDER BY rowid").all(...pendingOut.messageIds);
    assert.deepEqual(rows.map(r => r.status), ['answered', 'pending'], 'answered one by one from the inbox');

    handlers = captureToolHandlers(svc);
    svc.attachRuntime({ ...fake, userQuestions: { ask: async () => ({ answers: [{ id: 'q0', selected: ['B'] }] }) } });
    const out = await handlers.piline_ask_user({ questions: [{ question: '甲？', options: ['A', 'B'] }, { question: '乙？', options: ['C'] }] }, execFor(run.l1SessionId));
    assert.equal(out.ok, true);
    assert.equal(out.answers[0], 'B');
    assert.equal(out.answers[1], '', 'a skipped question stays unanswered instead of being invented');
    rows = svc.db.prepare("SELECT status FROM agent_messages WHERE id IN (?,?)").all(...out.messageIds);
    assert.deepEqual(rows.map(r => r.status).sort(), ['answered', 'pending']);
  } finally { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
});
