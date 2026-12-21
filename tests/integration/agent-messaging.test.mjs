// v0.4.0 Pi Agent 消息机制：引擎把 L1 当工人，不再当中介。
// 锁三件事：① L1 名下只有它自己环节的派工，没有任何「调度员」消息；
//          ② 执行者没有在线会话时由引擎代为派生 L2，且幂等；
//          ③ D2：L2 正常回合停下但环节没做完 → 让同一个 L2 继续，不另派；两次仍停 → 标受阻交给人。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepOnce } from '../../lib/host/dispatch.js';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-msg-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
  const calls = { activations: [], messages: [] };
  const fake = {
    calls,
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations.push(spec);
        return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async (sender, targetId, content) => { calls.messages.push({ sender: sender?.id, targetId, text: content?.[0]?.text || '' }); return `m-${calls.messages.length}`; },
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    /* L1 必须可取为在线 Agent：引擎派生 L2 时要把 L2 挂在它名下。 */
    agents: { get: id => (id === 'main-1' || String(id).startsWith('child-') ? { id } : undefined) },
  };
  return fake;
}

/* start → work(指派给 test_dev，由引擎派生 L2) → end */
async function publishDevFlow(svc, name) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const g = created.graphs.find(x => x.name === name);
  svc.action({ type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '实现并自测' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }],
  } });
  await svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
  return svc.state().graphs.find(x => x.id === g.id);
}

const toL1 = (svc, taskId, l1) => svc.db.prepare("SELECT type, payload_json FROM dispatches WHERE task_id=? AND target_session_id=?").all(taskId, l1);

test('① L1 只收到自己环节的派工：引擎不再向 L1 发任何调度员消息', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '无中介流');
    const run = await svc.runTask({ graphId: g.id, title: '无中介', description: '验证 L1 不当中介' }, { id: 'main-1' });
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    assert.equal(await sweepSpawnL2(svc), 1, 'the engine spawned the L2 for the work node');
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    /* L2 结束（无论正常还是异常）、环节受阻、人机环节交付——都不应产生发给 L1 的新消息。 */
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'error' });
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: l2, parentSessionId: l1, nodeId: svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId).id, agentId: TEST_DEV });
    const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });
    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '等外部接口' });

    const rows = toL1(svc, run.taskId, l1);
    const types = [...new Set(rows.map(r => r.type))];
    assert.deepEqual(types, ['node.ready'], `L1 only ever gets its own node work; got ${JSON.stringify(types)}`);
    for (const banned of ['node.progress', 'agent.exited', 'node.human-gate', 'node.blocked', 'node.rework', 'node.needsInstance']) {
      assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type=?").get(run.taskId, banned).n, 0, `no ${banned} anywhere in the task`);
    }
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND JSON_EXTRACT(payload_json,'$.requires')='L2'").get(run.taskId).n, 0, 'no "go derive an L2" instruction');
    /* 受阻交给人：有通知，没有消息。 */
    const notice = svc.db.prepare("SELECT title FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate'").get(run.taskId);
    assert.match(notice.title, /受阻/);
  } finally { close(svc, root); }
});

test('② 引擎代为派生 L2：挂在 L1 名下、直接派活、幂等，且 L1 全程不被唤醒', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '引擎派生流');
    const run = await svc.runTask({ graphId: g.id, title: '引擎派生', description: '验证引擎自己派生' }, { id: 'main-1' });
    const l1 = run.l1SessionId;
    assert.equal(fake.calls.activations.length, 1, 'only the L1 exists so far');
    assert.equal(await sweepSpawnL2(svc), 0, 'nothing to spawn while start is not done');
    passStartNode(svc, l1, run.taskId);
    const l1MsgsBefore = toL1(svc, run.taskId, l1).length;

    assert.equal(await sweepSpawnL2(svc), 1, 'one L2 spawned');
    assert.equal(fake.calls.activations.length, 2);
    const spawn = fake.calls.activations[1];
    assert.equal(String(spawn.parent?.id), l1, 'attached under the L1 session tree');
    assert.ok(spawn.prompt[0].text.includes('实现'), 'the L2 brief names its node');
    assert.equal(toL1(svc, run.taskId, l1).length, l1MsgsBefore, 'the L1 received nothing new');
    const inst = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId);
    const bind = svc.db.prepare('SELECT parent_session_id, agent_id, session_id FROM agent_sessions WHERE session_id=?').get(inst.session_id);
    assert.equal(bind.parent_session_id, l1, 'L2 still belongs to the L1');
    assert.ok(bind.session_id, 'bound to its instance');
    const ready = svc.db.prepare("SELECT payload_json FROM dispatches WHERE task_id=? AND target_session_id=? AND type='node.ready'").all(run.taskId, inst.session_id);
    assert.equal(ready.length, 1, 'node.ready goes straight to the L2');
    const payload = JSON.parse(ready[0].payload_json);
    assert.equal(payload.spawnedBy, 'engine');
    /* 与 L1 过去交出的派工单同构：环节身份 + 提示词 + 该环节生效的 Skills 与模型，缺一项 L2 就得自己去猜。 */
    assert.deepEqual(Object.keys(payload).filter(k => k !== 'spawnedBy').sort(), ['model', 'modelId', 'modelProvider', 'nodeName', 'nodeRole', 'nodeSkills', 'prompt', 'requires', 'sessionKey', 'skills'].sort(), 'the spawn dispatch is the full node payload, not a stub');
    assert.equal(payload.nodeName, '实现');
    assert.equal(payload.prompt, '实现并自测');
    assert.equal(payload.requires, 'self');
    assert.ok(Array.isArray(payload.skills), 'skills union');
    assert.ok('sessionKey' in payload && 'model' in payload && 'modelProvider' in payload && 'modelId' in payload, 'session key and model are present (null = DSH default)');

    assert.equal(await sweepSpawnL2(svc), 0, 'a second sweep spawns nothing (idempotent)');
    assert.equal(fake.calls.activations.length, 2, 'no duplicate L2');
  } finally { close(svc, root); }
});

test('③ D2/0.6：L2 正常停下但环节没做完 → 同一个会话催办到上限；绝不自动换会话，用尽才交给人', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '同一L2继续流');
    const run = await svc.runTask({ graphId: g.id, title: '同一L2继续', description: '验证复用同一个 L2' }, { id: 'main-1' });
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    await sweepSpawnL2(svc);
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    const work = svc.db.prepare("SELECT id, status FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });

    /* 第 1 次：L2 回合结束，环节还在 running → 同一个会话收到「继续本环节」。 */
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    const r1 = svc.db.prepare("SELECT target_session_id, payload_json FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY rowid DESC LIMIT 1").get(run.taskId, work.id);
    assert.equal(r1.target_session_id, l2, 'the SAME L2 is told to continue');
    assert.equal(JSON.parse(r1.payload_json).resume, true);
    assert.match(JSON.parse(r1.payload_json).note, /还没有.*交付/);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).n, 1, 'still exactly one L2 instance');

    /* 第 2 次：仍停下 → 再给一次机会。 */
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND node_id=? AND type='node.resume'").get(run.taskId, work.id).n, 2);

    /* v0.6（Geeson 2026-12-18）：第 3、4 次仍停 → 继续在同一个会话催办，最后一次提醒加重；全程不新建会话。 */
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    const mid = svc.db.prepare("SELECT status FROM nodes WHERE id=?").get(work.id);
    assert.equal(mid.status, 'running', '第 3 次停下仍不标受阻、不换会话');
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    const nudges = svc.db.prepare("SELECT payload_json FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' AND target_session_id=? ORDER BY rowid").all(run.taskId, work.id, l2);
    assert.equal(nudges.length, 5, '首次派工 + 4 次同一会话催办');
    const lastPayload = JSON.parse(nudges[4].payload_json);
    assert.equal(lastPayload.attempt, 4); assert.equal(lastPayload.limit, 4);
    assert.match(lastPayload.note, /最后一次提醒/, '最后一次催办明确指出是未交付就结束回合');
    /* 第 5 次仍停 → 才交给人；换不换会话由人决定。 */
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    const after = svc.db.prepare("SELECT status, blocked_reason FROM nodes WHERE id=?").get(work.id);
    assert.equal(after.status, 'blocked', '催办用尽后标受阻交给人');
    assert.equal(after.blocked_reason, 'external');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND node_id=? AND type='node.respawn'").get(run.taskId, work.id).n, 0, '引擎绝不自动换会话');
    assert.equal(fake.calls.activations.length, 2, '全程没有新建任何 L2 会话');
    assert.equal(await sweepSpawnL2(svc), 0, '受阻的环节不会被巡检派生新会话');
    assert.equal(fake.calls.activations.length, 2);
    assert.equal(svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id, l2, '实例仍绑定原会话');
    const notice = svc.db.prepare("SELECT title FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate'").get(run.taskId);
    assert.match(notice.title, /已提醒 4 次仍未交付/, '卡片写明已催办次数');
    assert.match(notice.title, /继续、改派、换新会话或终止/, '卡片写明可选的人工动作');
    assert.deepEqual([...new Set(toL1(svc, run.taskId, l1).map(r => r.type))], ['node.ready'], 'and the L1 was never woken');
  } finally { close(svc, root); }
});

test('③b 已发问等回答：回合结束不唤醒、不标受阻、不计续做次数；回答后才恢复续做', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '等回答流');
    const run = await svc.runTask({ graphId: g.id, title: '等回答', description: '验证提问等待' }, { id: 'main-1' });
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    await sweepSpawnL2(svc);
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });

    const ask = svc.askUser(l2, { questions: [{ title: '选哪个？', options: ['A', 'B'] }] });
    assert.equal(ask.pending, true);
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    const nodeAfter = svc.db.prepare("SELECT status, blocked_reason FROM nodes WHERE id=?").get(work.id);
    assert.equal(nodeAfter.status, 'running', 'waiting for an answer is not a blocked node');
    assert.equal(nodeAfter.blocked_reason, null);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND node_id=? AND type IN ('node.resume','node.block')").get(run.taskId, work.id).n, 0, 'no resume and no block while an ask is pending');
    assert.throws(() => svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '等待回答' }), /提问|未回答/, 'agent cannot label waiting-for-ask as blocked');

    svc.answerBatch(ask.batchId, [{ messageId: ask.messageId, selected: ['A'] }], 'ui-session-1');
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND node_id=? AND type='node.resume'").get(run.taskId, work.id).n, 1, 'after the answer, a normal turn-end resumes again');
  } finally { close(svc, root); }
});

test('④ 已完成的环节：L2 结束不会触发续做，也不会把已完成环节标受阻', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '完成不误伤流');
    const run = await svc.runTask({ graphId: g.id, title: '完成不误伤', description: '验证边界' }, { id: 'main-1' });
    passStartNode(svc, run.l1SessionId, run.taskId);
    await sweepSpawnL2(svc);
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });
    svc.completeNode(l2, { nodeId: work.id, evidence: 'done' });
    assert.equal(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(work.id).status, 'completed');
    svc.onSubagentEnd({ id: l2, parentSessionId: run.l1SessionId, stopReason: 'completed' });
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND node_id=? AND type='node.resume'").get(run.taskId, work.id).n, 0, 'a finished node is never resumed');
    assert.equal(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(work.id).status, 'completed', 'and stays completed');
    assert.equal(await sweepOnce(svc) >= 1, true, 'the end node is handed to the L1 (its own work)');
  } finally { close(svc, root); }
});

test('④b 用户手动停止 L2（aborted）不算崩溃：节点、绑定与租约原样保留，继续同一会话不新增行', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, work, first } = await crashSetup(svc);
    const before = svc.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(first);
    assert.ok(svc.db.prepare('SELECT 1 FROM node_leases WHERE node_id=?').get(work.id), 'precondition: the L2 holds the lease');
    /* DSH 的「停止」是用户主动中断当前回合（turn/end reason aborted），会话本身还在、之后可继续。 */
    svc.onSubagentEnd({ id: first, parentSessionId: run.l1SessionId, stopReason: 'aborted' });
    await tick(svc);
    const sess = svc.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(first);
    assert.equal(sess.status, 'idle', '用户停止只是当前回合暂停，不是会话死亡');
    assert.equal(sess.closed_at, null);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).n, 1, 'no duplicate runtime row is discovered');
    const node = svc.db.prepare('SELECT status,is_ready,assignee_session_id FROM nodes WHERE id=?').get(work.id);
    assert.equal(node.status, 'running', 'R3 stays running (not reset to 待领取)');
    assert.equal(node.is_ready, 0);
    assert.equal(node.assignee_session_id, before.id, 'the node keeps its original Larry instance');
    assert.ok(svc.db.prepare('SELECT 1 FROM node_leases WHERE node_id=?').get(work.id), 'the held lease is not deleted');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type IN ('node.respawn','node.spawn-failed','node.resume')").get(run.taskId).n, 0, 'no crash recovery, no respawn flood, no auto-nudge');
    /* 用户切模型后点「继续推进」：同一 DSH 会话恢复 → 只是原来那行回到 running。 */
    svc.onSubagentStart({ id: first, parentSessionId: run.l1SessionId });
    assert.equal(svc.db.prepare('SELECT status FROM agent_sessions WHERE session_id=?').get(first).status, 'running');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).n, 1, 'resuming the same session adds no tree row');
    assert.equal(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(work.id).status, 'running');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.respawn'").get(run.taskId).n, 0);
    /* 任务已经终态时迟到的 aborted 事件不能再把会话翻回 idle。 */
    svc.terminateTask({ taskId: run.taskId, actorSession: 'main-1', actorKind: 'human' });
    svc.onSubagentEnd({ id: first, parentSessionId: run.l1SessionId, stopReason: 'aborted' });
    assert.equal(svc.db.prepare('SELECT status FROM agent_sessions WHERE session_id=?').get(first).status, 'closed');
  } finally { close(svc, root); }
});

/* ---- D2 异常终止分支（2026-12-15 改口径，Geeson）：L2 崩溃 → 先等宽限期 → 到点重新激活**同一个会话**（不新派）；
          同一会话累计崩溃超过上限才标受阻交人，由人在受阻卡上确认「派生新会话接手」。 ---- */
import { recoverCrashedL2 } from '../../lib/host/domain/l2-spawn.js';

async function crashSetup(svc) {
  const g = await publishDevFlow(svc, `崩溃恢复流-${Math.random().toString(36).slice(2, 7)}`);
  const run = await svc.runTask({ graphId: g.id, title: '崩溃恢复', description: '验证 L2 异常退出后引擎恢复' }, { id: 'main-1' });
  passStartNode(svc, run.l1SessionId, run.taskId);
  await sweepSpawnL2(svc);
  const first = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
  const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
  svc.claimNode(first, { nodeId: work.id });
  return { run, work, first };
}
const tick = async (svc) => { recoverCrashedL2(svc); await sweepOnce(svc); await sweepSpawnL2(svc); };
/* 宽限期 / 上限由环境变量在每次巡检时读取：用例按需要临时改，结束即还原。 */
const withPolicy = async (env, fn) => {
  const prev = {};
  for (const [k, v] of Object.entries(env)) { prev[k] = process.env[k]; process.env[k] = v; }
  try { return await fn(); } finally { for (const [k, v] of Object.entries(prev)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
};
const reactivateDispatches = (svc, taskId, nodeId) => svc.db.prepare("SELECT target_session_id target, state, payload_json FROM dispatches WHERE task_id=? AND node_id=? AND json_extract(payload_json,'$.reactivate')=1 ORDER BY created_at").all(taskId, nodeId);
const reactivateEvents = (svc, taskId, nodeId) => svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND node_id=? AND type='node.reactivate'").get(taskId, nodeId).n;
const instanceRow = (svc, taskId) => svc.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L2'").get(taskId);
const nodeRow = (svc, id) => svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(id);
const crash = (svc, sid, l1) => svc.onSubagentEnd({ id: sid, parentSessionId: l1, stopReason: 'error' });
/* 宿主从续接历史恢复同一会话时会再次上报 subagent/start（钩子把行拉回 running）。 */
const restoredByHost = (svc, sid, l1) => svc.onSubagentStart({ id: sid, parentSessionId: l1, provider: 'spawn' });

test('⑤ D2 异常分支：宽限期内不动；到点重新激活同一个会话（上下文保留、不新派），环节不悬空，L1 不被叫醒', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, work, first } = await crashSetup(svc);
    const instBefore = instanceRow(svc, run.taskId), activationsBefore = fake.calls.activations.length;
    crash(svc, first, run.l1SessionId);
    assert.equal(instanceRow(svc, run.taskId).status, 'failed', 'precondition: the session is marked failed');

    /* 宽限期内：引擎什么都不做（节点仍 running、会话仍绑在实例上、没有任何投递）。 */
    await withPolicy({ PILINE_L2_REACTIVATE_GRACE_MS: '3600000' }, async () => { await tick(svc); });
    assert.equal(reactivateDispatches(svc, run.taskId, work.id).length, 0, 'no reactivation message during the grace window');
    assert.equal(reactivateEvents(svc, run.taskId, work.id), 0);
    assert.equal(nodeRow(svc, work.id).status, 'running', 'the node stays running while waiting');
    assert.equal(fake.calls.activations.length, activationsBefore, 'no new session is spawned while waiting');

    /* 宽限期到：给同一个会话发重新激活消息，节点、租约、实例绑定都不动。 */
    await withPolicy({ PILINE_L2_REACTIVATE_GRACE_MS: '0' }, async () => { await tick(svc); });
    const rd = reactivateDispatches(svc, run.taskId, work.id);
    assert.equal(rd.length, 1, 'exactly one reactivation message');
    assert.equal(rd[0].target, first, 'it targets the SAME runtime session');
    assert.equal(JSON.parse(rd[0].payload_json).reactivate, true);
    assert.equal(rd[0].state, 'sent', 'and the outbox delivered it');
    assert.equal(reactivateEvents(svc, run.taskId, work.id), 1, 'recorded as one reactivation');
    const instAfter = instanceRow(svc, run.taskId);
    assert.equal(instAfter.id, instBefore.id, 'still the same instance row');
    assert.equal(instAfter.session_id, first, 'still bound to the same runtime session');
    assert.equal(instAfter.agent_id, TEST_DEV, 'same Agent identity');
    assert.equal(nodeRow(svc, work.id).status, 'running', 'the node was never reset to the ready queue');
    assert.equal(fake.calls.activations.length, activationsBefore, 'recovery did not spawn a replacement session');
    const sent = fake.calls.messages.filter((m) => m.targetId === first).at(-1);
    assert.ok(sent && /恢复本会话/.test(sent.text), 'the message tells the executor its session was restored and it should continue');
    assert.deepEqual([...new Set(toL1(svc, run.taskId, run.l1SessionId).map(r => r.type))], ['node.ready'], 'the L1 was never woken');

    /* 宿主恢复该会话（再次上报启动）→ 行回到 running；之后再巡检不重复发消息。 */
    restoredByHost(svc, first, run.l1SessionId);
    assert.equal(instanceRow(svc, run.taskId).status, 'running');
    await withPolicy({ PILINE_L2_REACTIVATE_GRACE_MS: '0' }, async () => { await tick(svc); });
    assert.equal(reactivateDispatches(svc, run.taskId, work.id).length, 1, 'a restored session is not re-activated again');
    assert.equal(reactivateEvents(svc, run.taskId, work.id), 1);
    /* 恢复后的会话照常领取/交付：租约还在同一个会话名下。 */
    svc.claimNode(first, { nodeId: work.id });
    assert.equal(svc.db.prepare('SELECT session_id FROM node_leases WHERE node_id=?').get(work.id).session_id, first);
  } finally { close(svc, root); }
});

test('⑤b 同一会话反复崩溃：每次只发一条重新激活消息，绝不新派；直到超过上限才交人', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, work, first } = await crashSetup(svc);
    const activationsBefore = fake.calls.activations.length;
    await withPolicy({ PILINE_L2_REACTIVATE_GRACE_MS: '0' }, async () => {
      for (let round = 1; round <= 5; round++) {
        crash(svc, first, run.l1SessionId);
        await tick(svc);
        assert.equal(reactivateEvents(svc, run.taskId, work.id), round, `reactivation #${round}`);
        assert.equal(reactivateDispatches(svc, run.taskId, work.id).length, round, 'one message per crash, never more');
        assert.ok(['running', 'blocked'].includes(nodeRow(svc, work.id).status));
        restoredByHost(svc, first, run.l1SessionId);
        svc.claimNode(first, { nodeId: work.id });
        await new Promise(r => setTimeout(r, 3)); /* 真实时序：恢复后再崩溃必然晚于上一条重新激活记录 */
      }
    });
    assert.equal(fake.calls.activations.length, activationsBefore, 'five crashes never produced a replacement session');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type IN ('node.respawn','node.spawn-failed')").get(run.taskId).n, 0, 'no respawn, no spawn attempts');
    assert.deepEqual([...new Set(toL1(svc, run.taskId, run.l1SessionId).map(r => r.type))], ['node.ready'], 'the L1 was never woken through any of this');
  } finally { close(svc, root); }
});

test('⑥ D2 上限：同一会话第 6 次崩溃 → 标受阻交人（提示派生新会话）；人工确认后才用新会话接手', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  const taken = new Set(), base = fake.subagents.startActivation;
  fake.subagents.startActivation = async (spec) => {
    if (spec.name && taken.has(spec.name)) throw new Error(`agent name ${JSON.stringify(spec.name)} is already used by another subagent you created; choose another name`);
    if (spec.name) taken.add(spec.name);
    return base(spec);
  };
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, work, first } = await crashSetup(svc);
    const activationsBefore = fake.calls.activations.length, namesBefore = fake.calls.activations.map(a => a.name);
    await withPolicy({ PILINE_L2_REACTIVATE_GRACE_MS: '0' }, async () => {
      for (let round = 1; round <= 5; round++) {
        crash(svc, first, run.l1SessionId);
        await tick(svc);
        restoredByHost(svc, first, run.l1SessionId);
        svc.claimNode(first, { nodeId: work.id });
        await new Promise(r => setTimeout(r, 3));
      }
      /* 第 6 次崩溃：超过上限，不再自动重启。 */
      crash(svc, first, run.l1SessionId);
      await tick(svc);
    });
    assert.equal(reactivateEvents(svc, run.taskId, work.id), 5, 'exactly five automatic reactivations');
    assert.equal(reactivateDispatches(svc, run.taskId, work.id).length, 5, 'no sixth message');
    const node = nodeRow(svc, work.id);
    assert.equal(node.status, 'blocked', 'the node is parked for the human');
    assert.equal(node.blocked_reason, 'external');
    const notice = svc.db.prepare("SELECT title FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(notice && /派生新会话/.test(notice.title), 'the human is told a new session needs their confirmation');
    assert.equal(fake.calls.activations.length, activationsBefore, 'no replacement session was ever started without the human');
    assert.equal(instanceRow(svc, run.taskId).session_id, first, 'the crashed session stays attached until the human decides');
    assert.deepEqual([...new Set(toL1(svc, run.taskId, run.l1SessionId).map(r => r.type))], ['node.ready'], 'the L1 was never woken');

    /* 人工确认「派生新会话接手」：实例回到无会话、环节就绪、留 node.respawn（人工）；巡检才新派。 */
    svc.resolveBlocked({ taskId: run.taskId, nodeId: work.id, action: 'respawn' });
    const after = nodeRow(svc, work.id), inst = instanceRow(svc, run.taskId);
    assert.equal(after.status, 'not_started'); assert.equal(after.is_ready, 1);
    assert.equal(inst.session_id, null, 'instance detached from the crashed session');
    assert.equal(inst.status, 'planned');
    const respawn = svc.db.prepare("SELECT actor_kind, payload_json FROM task_events WHERE task_id=? AND node_id=? AND type='node.respawn'").get(run.taskId, work.id);
    assert.equal(respawn.actor_kind, 'human');
    assert.equal(JSON.parse(respawn.payload_json).previousSessionId, first, 'the replaced session is recorded');
    assert.equal(fake.calls.activations.length, activationsBefore, 'confirming alone does not spawn; the sweep does');

    assert.equal(await sweepSpawnL2(svc), 1, 'the engine spawns the replacement session');
    const second = instanceRow(svc, run.taskId).session_id;
    assert.ok(second && second !== first, 'a replacement runtime session exists');
    assert.equal(instanceRow(svc, run.taskId).agent_id, TEST_DEV, 'same Agent, new session');
    assert.notEqual(fake.calls.activations.at(-1).name, namesBefore.at(-1), 'the replacement does not reuse the occupied subagent name');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.spawn-failed'").get(run.taskId).n, 0);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_session_id=? AND type='node.ready' AND json_extract(payload_json,'$.reactivate') IS NOT 1").get(run.taskId, second).n, 1, 'the replacement is handed the node directly');
    svc.claimNode(second, { nodeId: work.id });
    assert.equal(nodeRow(svc, work.id).status, 'running');
  } finally { close(svc, root); }
});

test('⑥b 重新激活消息投递耗尽（宿主无法续接该会话）→ 不偷偷新派，标受阻交人', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(), send = fake.subagents.sendMessage;
  let unresumable = null;
  fake.subagents.sendMessage = async (sender, targetId, content) => {
    if (targetId === unresumable) throw new Error(`subagent "${targetId}" has no supported continuation state and cannot be resumed; choose a different target`);
    return send(sender, targetId, content);
  };
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, work, first } = await crashSetup(svc);
    unresumable = first;
    const activationsBefore = fake.calls.activations.length;
    crash(svc, first, run.l1SessionId);
    await withPolicy({ PILINE_L2_REACTIVATE_GRACE_MS: '0' }, async () => {
      await tick(svc);
      const d = svc.db.prepare("SELECT id, state FROM dispatches WHERE task_id=? AND node_id=? AND json_extract(payload_json,'$.reactivate')=1").get(run.taskId, work.id);
      assert.equal(d.state, 'pending', 'the failed delivery is retried with backoff first');
      /* 投递重试耗尽（退避到点）：进死信 → 标受阻交人。 */
      for (let i = 0; i < 5; i++) { svc.db.prepare('UPDATE dispatches SET next_at=0 WHERE id=?').run(d.id); await sweepOnce(svc); }
      assert.equal(svc.db.prepare('SELECT state FROM dispatches WHERE id=?').get(d.id).state, 'dead');
    });
    const node = nodeRow(svc, work.id);
    assert.equal(node.status, 'blocked', 'the node is parked for the human');
    const block = svc.db.prepare("SELECT note FROM task_events WHERE task_id=? AND node_id=? AND type='node.block' ORDER BY created_at DESC LIMIT 1").get(run.taskId, work.id);
    assert.match(block.note, /无法重新激活执行会话/, 'the reason says the session could not be reactivated');
    assert.equal(fake.calls.activations.length, activationsBefore, 'a dead reactivation never spawns a replacement on its own');
  } finally { close(svc, root); }
});

test('⑦ v0.6 阻塞语义校验：note 必填且写清要人做什么；只写「等人回答/裁决」被拒绝并指引改用 piline_ask_user', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '阻塞语义流');
    const run = await svc.runTask({ graphId: g.id, title: '阻塞语义', description: '验证受阻 note 口径' }, { id: 'main-1' });
    passStartNode(svc, run.l1SessionId, run.taskId);
    await sweepSpawnL2(svc);
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });
    const stuck = () => svc.db.prepare("SELECT status FROM nodes WHERE id=?").get(work.id).status;
    assert.throws(() => svc.blockNode(l2, { nodeId: work.id, reason: 'external' }), /note/, '没写 note 被拒绝');
    assert.throws(() => svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: '   ' }), /note/, '空白 note 被拒绝');
    for (const bad of ['等待 Geeson 拍板', '等用户回答后再继续', '提问还没回，先停在这里', '等用户决定要不要放宽写域']) {
      assert.throws(() => svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: bad }), /piline_ask_user/, `「${bad}」是指望人回答，不是受阻`);
    }
    assert.equal(stuck(), 'running', '被拒绝的调用不改变节点状态');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.block'").get(run.taskId).n, 0);
    const ok = '第三方 openapi 配额已用完，需要你补充新的配额或授权换用备用 key';
    svc.blockNode(l2, { nodeId: work.id, reason: 'external', note: ok });
    assert.equal(stuck(), 'blocked', '写清缺什么、要人做什么的真实外部阻塞照常受理');
    const notice = svc.db.prepare("SELECT title FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(notice.title.includes(ok.slice(0, 20)), '卡片通知直接带执行者写的原因');
  } finally { close(svc, root); }
});

test('⑧ v0.6 运行诊断：任务详情按环节给出催办次数与最近失败原因（只读聚合）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '诊断读数流');
    const run = await svc.runTask({ graphId: g.id, title: '诊断读数', description: '验证诊断' }, { id: 'main-1' });
    passStartNode(svc, run.l1SessionId, run.taskId);
    await sweepSpawnL2(svc);
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });
    svc.onSubagentEnd({ id: l2, parentSessionId: run.l1SessionId, stopReason: 'completed' });
    svc.onSubagentEnd({ id: l2, parentSessionId: run.l1SessionId, stopReason: 'completed' });
    svc.db.prepare("INSERT INTO task_events (id,task_id,seq,node_id,subject_kind,type,note,payload_json,created_at) VALUES ('e-sf',?,99,?,'node','node.spawn-failed','引擎派生 L2 失败：gateway 503','{}',?)").run(run.taskId, work.id, Date.now());
    svc.db.prepare("INSERT INTO dispatches (id,task_id,node_id,target_session_id,target_role,type,payload_json,state,last_error,next_at,dedupe_key,created_at,updated_at) VALUES ('d-dead',?,?,? ,'L2','node.ready','{}','dead','session gone',0,'k-dead',?,?)").run(run.taskId, work.id, l2, Date.now(), Date.now());
    const task = svc.scopedState(run.taskId).tasks[0];
    const row = (task.diagnostics || []).find((d) => d.nodeId === work.id);
    assert.ok(row, '任务详情带 diagnostics');
    assert.equal(row.nudges, 2);
    assert.equal(row.spawnFailures, 1);
    assert.equal(row.lastSpawnError, 'gateway 503', '去掉事件前缀，只留错误本身');
    assert.equal(row.deadLetters, 1);
    assert.equal(row.lastDeadError, 'session gone');
    assert.equal(svc.db.prepare("SELECT status FROM nodes WHERE id=?").get(work.id).status, 'running', '诊断只读，不改任何状态');
  } finally { close(svc, root); }
});

test('⑨ v0.6 任务手动升级（D1-A/D2-A/D3-A）：先预览差异；确认后只替换未开始环节、删除旧版未开始环节、保留进行中与已完成、连线重建', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '升级流');
    const run = await svc.runTask({ graphId: g.id, title: '升级', description: '验证升级' }, { id: 'main-1' });
    passStartNode(svc, run.l1SessionId, run.taskId);
    await sweepSpawnL2(svc);
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    const work = svc.db.prepare("SELECT id, template_node_key key FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });
    /* 发布 v2：work 改提示词（任务里进行中 → 保留不动）；新增 extra（Agent 节点）；end 保留。 */
    const v1 = svc.state().graphs.find((x) => x.id === g.id);
    svc.action({ type: 'graph.newDraft', payload: { graphId: g.id } });
    const g2 = svc.state().graphs.find((x) => x.id === g.id);
    svc.action({ type: 'graph.save', payload: { versionId: g2.versionId, defaultL1AgentId: TEST_LEAD, nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'v2 的新提示词' },
      { key: 'extra', name: '补充实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'v2 新增环节' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'extra' }, { fromKey: 'extra', toKey: 'end' }] } });
    await svc.action({ type: 'graph.publish', payload: { versionId: g2.versionId } });
    assert.ok(v1.versionId !== g2.versionId, 'precondition: v2 published');

    const preview = svc.action({ type: 'task.upgrade', payload: { taskId: run.taskId } });
    assert.equal(preview.confirmationNeeded, true, '先预览不落库');
    assert.deepEqual(preview.added, ['补充实现（extra）']);
    assert.deepEqual(preview.replaced, ['完成']);
    assert.deepEqual(preview.deleted, []);
    assert.deepEqual(preview.kept, ['开始', '实现']);
    assert.equal(svc.db.prepare('SELECT graph_version_id FROM tasks WHERE id=?').get(run.taskId).graph_version_id, v1.versionId, '预览不改任务');

    const done = svc.action({ type: 'task.upgrade', payload: { taskId: run.taskId, confirm: true } });
    assert.equal(done.upgraded, true);
    assert.equal(svc.db.prepare('SELECT graph_version_id FROM tasks WHERE id=?').get(run.taskId).graph_version_id, g2.versionId);
    const rows = svc.db.prepare("SELECT id, template_node_key key, status, prompt, display_id FROM nodes WHERE task_id=? ORDER BY display_id").all(run.taskId);
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    assert.equal(by.work.status, 'running', '进行中的环节不动');
    assert.equal(by.work.prompt, '实现并自测', '进行中的环节保留旧提示词');
    assert.equal(by.extra.prompt, 'v2 新增环节', '新增环节用新定义');
    assert.equal(by.extra.status, 'not_started');
    assert.ok(svc.db.prepare("SELECT 1 FROM nodes n JOIN agent_sessions s ON s.id=n.assignee_session_id WHERE n.id=?").get(by.extra.id), '新增环节指派到执行实例');
    const flow = svc.db.prepare("SELECT f.template_node_key f, t.template_node_key t FROM node_edges e JOIN nodes f ON f.id=e.from_node_id JOIN nodes t ON t.id=e.to_node_id WHERE e.task_id=? ORDER BY f.display_id").all(run.taskId).map((r) => `${r.f}>${r.t}`);
    assert.equal(flow.length, 3, '连线按新版本重建为 3 条');
    assert.ok(flow.includes('work>extra') && flow.includes('extra>end') && !flow.includes('work>end'), '旧的 work→end 连线被替换');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='task.upgrade'").get(run.taskId).n, 1, '留痕一条升级事件');
    assert.throws(() => svc.action({ type: 'task.upgrade', payload: { taskId: run.taskId, confirm: true } }), /已经在这个工作流版本/, '重复升级被拒');
    /* 旧版有、新版没有且未开始 → 删除。再发 v3 去掉 extra。 */
    svc.action({ type: 'graph.newDraft', payload: { graphId: g.id } });
    const g3 = svc.state().graphs.find((x) => x.id === g.id);
    svc.action({ type: 'graph.save', payload: { versionId: g3.versionId, defaultL1AgentId: TEST_LEAD, nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'v3' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }] } });
    await svc.action({ type: 'graph.publish', payload: { versionId: g3.versionId } });
    const p3 = svc.action({ type: 'task.upgrade', payload: { taskId: run.taskId } });
    assert.deepEqual(p3.deleted, ['补充实现'], '未开始的旧环节列入删除');
    svc.action({ type: 'task.upgrade', payload: { taskId: run.taskId, confirm: true } });
    assert.equal(svc.db.prepare("SELECT count(*) n FROM nodes WHERE task_id=? AND template_node_key='extra'").get(run.taskId).n, 0, '确认后删除');
    assert.equal(fake.calls.activations.length, 2, '升级本身不新建任何运行会话');
  } finally { close(svc, root); }
});

test('⑩ v0.6 B 模式按 Agent 问询：piline_consult 给 targetAgent 即路由到该 Agent 在本任务的会话，不要求对方环节已完成；按环节的旧用法照旧', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, '按Agent问询流');
    const run = await svc.runTask({ graphId: g.id, title: '按Agent问询', description: '验证 consult 路由' }, { id: 'main-1' });
    passStartNode(svc, run.l1SessionId, run.taskId);
    await sweepSpawnL2(svc);
    const l2 = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    svc.claimNode(l2, { nodeId: work.id });
    const lead = svc.db.prepare("SELECT id, display_name FROM agents WHERE id=?").get(TEST_LEAD);
    const c = svc.consult(l2, { title: '问一句', targetAgent: lead.display_name || TEST_LEAD, question: '这条 case 的断言口径是按状态码还是按响应体？' });
    assert.equal(c.status, 'pending', '按 Agent 路由成功（对方环节没有“已完成尝试”也可以问）');
    assert.equal(c.targetAgent, lead.display_name);
    const row = svc.db.prepare("SELECT target_session_id, target_runtime_session_id, target_agent_id, status FROM task_requests WHERE kind='consult' AND id=?").get(c.messageId);
    const l1Inst = svc.db.prepare('SELECT id FROM agent_sessions WHERE session_id=?').get(run.l1SessionId);
    assert.equal(row.target_session_id, l1Inst.id, '记录指向 L1 的实例行');
    assert.equal(row.target_runtime_session_id, run.l1SessionId, '运行时会话是 L1 的 DSH 会话');
    assert.equal(row.target_agent_id, TEST_LEAD);
    assert.ok(svc.db.prepare("SELECT 1 FROM dispatches WHERE task_id=? AND type='consult.incoming' AND target_session_id=?").get(run.taskId, run.l1SessionId), '对方收到一条 consult.incoming');
    assert.throws(() => svc.consult(l2, { title: '问一句', question: '没有目标' }), /targetNodeKey or targetAgent/, '必须给目标');
    assert.throws(() => svc.consult(l2, { title: '问一句', targetAgent: '不存在的Agent', question: '?' }), /not found/, '不存在的 Agent 被拒');
    assert.equal(svc.db.prepare("SELECT status FROM nodes WHERE id=?").get(work.id).status, 'running', 'B 模式不改变任何环节状态');
  } finally { close(svc, root); }
});
