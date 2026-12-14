// 派工单来源标记（v0.4.0 消息机制实验）：顶层 L1 的 node.ready 走 Agent.followup + 自定义 source，
// 其余派工单类型与 L2 目标的投递通道保持不变。断言的是「哪条通道被用」和「消息来源标记」，
// 不涉及宿主渲染（渲染要在活体 DSH 里看，测试断言不到）。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';
import { enqueueDispatch, sweepOnce } from '../../lib/host/dispatch.js';
import { PILINE_DISPATCH_KIND } from '../../lib/host/domain/dispatch-message.js';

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
  const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '派工单来源', description: 'source kind 实验' } });
  const t = s1.tasks.find(x => x.title === '派工单来源');
  bind(svc, { taskId: t.id, role: 'L0', sessionId: 'main-1' });
  bind(svc, { taskId: t.id, role: 'L1', sessionId: 'l1-s', agentId: 'test_lead' });
  return { root, svc, fake, taskId: t.id };
}

test('top-level L1 node.ready delivers through Agent.followup with the PiLine source kind', async () => {
  const { root, svc, fake, taskId } = setup();
  try {
    assert.equal(enqueueDispatch(svc.db, { taskId, targetSessionId: 'l1-s', targetRole: 'L1', type: 'node.ready', payload: { nodeName: '筛选与澄清' } }), 'enqueued');
    assert.equal(await sweepOnce(svc), 1);

    assert.equal(fake.calls.followup.length, 1, 'node.ready 走 Agent.followup');
    assert.equal(fake.calls.sessions.prompt.length, 0, '不再同时走会话消息接口');
    const message = fake.calls.followup[0];
    assert.equal(message.role, 'user');
    /* kind 是持久化进会话日志的契约：钉住字面值，改名必须显式改测试。 */
    assert.equal(message.source.kind, 'piline-dispatch');
    assert.equal(message.source.kind, PILINE_DISPATCH_KIND, '来源标记是 PiLine 自己的 kind');
    const text = message.content[0].text;
    assert.match(text, /^\[PiLine node\.ready\]（筛选与澄清） task=/);
    assert.ok(text.includes('piline/1'), '正文仍带 piline/1 信封');
    assert.ok(text.includes('l1-s'), '正文仍指明目标会话');

    const row = svc.db.prepare("SELECT state, attempts FROM dispatches WHERE task_id=? AND type='node.ready'").get(taskId);
    assert.equal(row.state, 'sent');
    assert.equal(row.attempts, 1);
    assert.deepEqual(fake.calls.sendMessage, [], '顶层 L1 不走子代理通道');
  } finally { close(svc, root); }
});

test('other dispatch types and L2 targets keep the existing channels', async () => {
  const { root, svc, fake, taskId } = setup();
  try {
    enqueueDispatch(svc.db, { taskId, targetSessionId: 'l1-s', targetRole: 'L1', type: 'node.progress', payload: { note: 'ok' } });
    assert.equal(await sweepOnce(svc), 1);
    assert.equal(fake.calls.followup.length, 0, 'node.progress 不走 followup');
    assert.equal(fake.calls.sessions.prompt.length, 1, 'node.progress 仍走会话消息接口');
    assert.match(fake.calls.sessions.prompt[0].content[0].text, /node\.progress/);

    /* L2：目标的父会话是 L1，L2 的 node.ready 仍走子代理 sendMessage。 */
    bind(svc, { taskId, role: 'L2', sessionId: 'l2-s', parentSessionId: 'l1-s', agentId: 'test_dev' });
    enqueueDispatch(svc.db, { taskId, targetSessionId: 'l2-s', targetRole: 'L2', type: 'node.ready', payload: { nodeName: '筛选与澄清' } });
    assert.equal(await sweepOnce(svc), 1);
    assert.equal(fake.calls.followup.length, 0, 'L2 不走 followup');
    assert.equal(fake.calls.sessions.prompt.length, 1, 'L2 不占用会话消息接口');
    assert.equal(fake.calls.sendMessage.length, 1, 'L2 仍走子代理 sendMessage');
    assert.equal(fake.calls.sendMessage[0].targetId, 'l2-s');
    assert.match(fake.calls.sendMessage[0].text, /\[PiLine node\.ready\]/);
  } finally { close(svc, root); }
});

test('node.ready falls back to the session prompt when the L1 session has no live followable agent', async () => {
  const { root, svc, fake, taskId } = setup();
  try {
    fake.setLive('l1-s', undefined); /* 会话没有在线 Agent：followup 通道不可用 */
    enqueueDispatch(svc.db, { taskId, targetSessionId: 'l1-s', targetRole: 'L1', type: 'node.ready', payload: {} });
    assert.equal(await sweepOnce(svc), 1);
    assert.equal(fake.calls.followup.length, 0, '没有在线 Agent 时不硬调 followup');
    assert.equal(fake.calls.sessions.prompt.length, 1, '回落会话消息接口，投递不丢');
    assert.match(fake.calls.sessions.prompt[0].content[0].text, /\[PiLine node\.ready\]/);
    assert.equal(svc.db.prepare("SELECT state FROM dispatches WHERE task_id=? AND type='node.ready'").get(taskId).state, 'sent');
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
