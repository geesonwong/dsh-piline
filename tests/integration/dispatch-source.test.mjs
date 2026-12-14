// 派工单投递通道（v0.4.0，Geeson D1-A 全量铺开）：凡是发给**顶层 L1** 的派工单，8 种类型一律先走
// Agent.followup + 自定义 source（宿主渲染成触发箱），没有在线 Agent 时回落会话消息接口；
// L2 目标继续走子代理 sendMessage，一字不动。正文两条通道共用 formatDispatchText。
// 断言的是「哪条通道被用」「来源标记」「正文形状」，不涉及宿主渲染（渲染要在活体 DSH 里看）。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';
import { enqueueDispatch, envelopeOf, sweepOnce } from '../../lib/host/dispatch.js';
import { formatDispatchText, MACHINE_BLOCK_MARK, PILINE_DISPATCH_KIND } from '../../lib/host/domain/dispatch-message.js';

/* 8 种派工单及其最小真实 payload（字段取自生产代码，见 dispatch.ts 的调用方）。 */
const CASES = [
  ['node.ready', { nodeName: '筛选与澄清', requires: 'self', prompt: '把需求问清楚并拆出验收点' }],
  ['ask.answered', { messageId: 'batch-9', batchLabel: 'T012-1', receipt: 'T012-1 1-A', answers: [{ seq: 1, title: '走哪条', answer: 'A' }] }],
  ['consult.incoming', { messageId: 'consult-7', question: '这个字段能删吗？', fromNodeName: '实现', targetNodeName: '评审' }],
  ['consult.answered', { messageId: 'consult-7', question: '这个字段能删吗？', reply: '可以删', targetNodeName: '实现' }],
  ['task.terminated', { taskTitle: '派工单投递', terminatedBy: 'user' }],
  ['task.create', { taskTitle: '派工单投递' }],
  ['task.complete', { taskTitle: '派工单投递' }],
  ['task.reconciled', { messageId: 'rec-1' }],
];

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-dispatch-source-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* 假运行时：能记 followup 的在线 Agent + 能记 prompt 的会话接口 + 能记 sendMessage 的子代理通道。 */
function fakeRuntime() {
  const calls = { followup: [], sendMessage: [], activations: [] };
  const fake = {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations.push(spec);
        return { childId: `l1-child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async (sender, targetId, content) => { calls.sendMessage.push({ sender: sender?.id, targetId, text: content?.[0]?.text || '' }); return 'msg-1'; },
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' || id === 'l1-s' ? live.get(id) : undefined) },
    calls,
  };
  const live = new Map([['main-1', { id: 'main-1' }], ['l1-s', { id: 'l1-s', followup: message => calls.followup.push(message) }]]);
  fake.setLive = (id, agent) => { live.set(id, agent); };
  return fake;
}

function bind(svc, { taskId, role, sessionId, parentSessionId = null, agentId = null, nodeId = null }) {
  const instance = agentId ? svc.db.prepare('SELECT id FROM agent_instances WHERE task_id=? AND agent_id=?').get(taskId, agentId) : null;
  svc.bindTaskSession({ taskId, role, sessionId, parentSessionId, agentId, agentInstanceId: instance?.id || null, nodeId });
}

function setup() {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const fake = withTopLevelSessions(fakeRuntime());
  svc.attachRuntime(fake);
  const s0 = openDemo(svc); const graph = s0.graphs[0];
  const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '派工单投递', description: 'source kind 实验' } });
  const t = s1.tasks.find(x => x.title === '派工单投递');
  bind(svc, { taskId: t.id, role: 'L0', sessionId: 'main-1' });
  bind(svc, { taskId: t.id, role: 'L1', sessionId: 'l1-s', agentId: 'test_lead' });
  return { root, svc, fake, taskId: t.id };
}

/* 与生产同源的正文：从 dispatches 行与 tasks 行重建信封，再用同一个格式化函数算期望值。 */
function expectedText(svc, taskId, type) {
  const row = svc.db.prepare('SELECT * FROM dispatches WHERE task_id=? AND type=?').get(taskId, type);
  const task = svc.db.prepare('SELECT revision, display_id, title FROM tasks WHERE id=?').get(taskId);
  return formatDispatchText(envelopeOf(row, task?.revision ?? 0), task);
}

test('all 8 dispatch types to a top-level L1 go through Agent.followup with the PiLine source kind', async () => {
  const { root, svc, fake, taskId } = setup();
  try {
    for (const [type, payload] of CASES) {
      assert.equal(enqueueDispatch(svc.db, { taskId, targetSessionId: 'l1-s', targetRole: 'L1', type, payload }), 'enqueued', `${type}: 入队`);
      assert.equal(await sweepOnce(svc), 1, `${type}: 投递一条`);
      assert.equal(fake.calls.followup.length, CASES.findIndex(c => c[0] === type) + 1, `${type}: 走 Agent.followup`);
      const message = fake.calls.followup[fake.calls.followup.length - 1];
      assert.equal(message.role, 'user');
      /* kind 是持久化进会话日志的契约：钉住字面值，改名必须显式改测试。 */
      assert.equal(message.source.kind, 'piline-dispatch', `${type}: source kind`);
      assert.equal(message.source.kind, PILINE_DISPATCH_KIND, `${type}: 来源标记是 PiLine 自己的 kind`);
      const text = message.content[0].text;
      assert.ok(text.startsWith(`[PiLine ${type}]`), `${type}: 标题行`);
      assert.ok(text.includes(MACHINE_BLOCK_MARK), `${type}: 机器块在`);
      assert.equal(text, expectedText(svc, taskId, type), `${type}: 正文就是 formatDispatchText 的结果`);
      const row = svc.db.prepare('SELECT state, attempts FROM dispatches WHERE task_id=? AND type=?').get(taskId, type);
      assert.equal(row.state, 'sent', `${type}: 派工单落 sent`);
      assert.equal(row.attempts, 1);
    }
    assert.equal(fake.calls.sessions.prompt.length, 0, '8 种类型都不再占用会话消息接口');
    assert.deepEqual(fake.calls.sendMessage, [], '顶层 L1 不走子代理通道');
  } finally { close(svc, root); }
});

test('every dispatch type to an L2 target still uses the subagent sendMessage channel', async () => {
  const { root, svc, fake, taskId } = setup();
  try {
    bind(svc, { taskId, role: 'L2', sessionId: 'l2-s', parentSessionId: 'l1-s', agentId: 'test_dev' });
    for (const [type, payload] of CASES) {
      enqueueDispatch(svc.db, { taskId, targetSessionId: 'l2-s', targetRole: 'L2', type, payload });
      assert.equal(await sweepOnce(svc), 1, `${type}: 投递一条`);
    }
    assert.equal(fake.calls.followup.length, 0, 'L2 不走 followup');
    assert.equal(fake.calls.sessions.prompt.length, 0, 'L2 不占用会话消息接口');
    assert.equal(fake.calls.sendMessage.length, CASES.length, 'L2 每种类型都走子代理 sendMessage');
    for (const [i, [type]] of CASES.entries()) {
      const sent = fake.calls.sendMessage[i];
      assert.equal(sent.targetId, 'l2-s', `${type}: 目标会话`);
      assert.equal(sent.text, expectedText(svc, taskId, type), `${type}: L2 正文同样走 formatDispatchText`);
    }
    assert.equal(svc.db.prepare("SELECT COUNT(*) n FROM dispatches WHERE task_id=? AND state<>'sent'").get(taskId).n, 0, '全部投递成功');
  } finally { close(svc, root); }
});

test('every dispatch type falls back to the session prompt when the L1 has no live followable agent', async () => {
  const { root, svc, fake, taskId } = setup();
  try {
    fake.setLive('l1-s', undefined); /* 会话没有在线 Agent（resolveAgent 只会给回无 followup 的占位）：followup 通道不可用 */
    for (const [type, payload] of CASES) {
      enqueueDispatch(svc.db, { taskId, targetSessionId: 'l1-s', targetRole: 'L1', type, payload });
      assert.equal(await sweepOnce(svc), 1, `${type}: 回落也投递成功，不进死信`);
      assert.match(fake.calls.sessions.prompt[fake.calls.sessions.prompt.length - 1].content[0].text, new RegExp(`^\\[PiLine ${type.replace('.', '\\.')}\\]`));
      const row = svc.db.prepare('SELECT state FROM dispatches WHERE task_id=? AND type=?').get(taskId, type);
      assert.equal(row.state, 'sent', `${type}: 派工单落 sent`);
    }
    assert.equal(fake.calls.followup.length, 0, '没有在线 Agent 时不硬调 followup');
    assert.equal(fake.calls.sessions.prompt.length, CASES.length, '每种类型都回落会话消息接口');
    assert.equal(fake.calls.sessions.prompt[CASES.length - 1].content[0].text.includes(MACHINE_BLOCK_MARK), true, '回落通道的正文同样是人读在上、机读在下');
  } finally { close(svc, root); }
});

test('the dispatch message carries an immutable role/source pair accepted by Agent.followup', async () => {
  const { root, svc, fake, taskId } = setup();
  try {
    enqueueDispatch(svc.db, { taskId, targetSessionId: 'l1-s', targetRole: 'L1', type: 'node.ready', payload: {} });
    await sweepOnce(svc);
    const message = fake.calls.followup[0];
    assert.deepEqual(Object.keys(message).sort(), ['content', 'id', 'role', 'source'], 'createUserMessage 的完整形状');
    assert.equal(typeof message.id, 'string');
    assert.ok(Object.isFrozen(message), '消息在入队前已冻结');
    assert.deepEqual(message.source, { kind: PILINE_DISPATCH_KIND });
    assert.equal(svc.db.prepare("SELECT state FROM dispatches WHERE task_id=? AND type='node.ready'").get(taskId).state, 'sent');
  } finally { close(svc, root); }
});
