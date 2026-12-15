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
    const notice = svc.db.prepare("SELECT title FROM task_notices WHERE task_id=? AND kind='escalate'").get(run.taskId);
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

test('③ D2：L2 正常停下但环节没做完 → 同一个 L2 继续；两次仍停 → 标受阻交给人，始终不另派', async () => {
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

    /* 第 3 次：超出上限 → 环节标受阻、通知人，仍然没有新派 L2。 */
    svc.onSubagentEnd({ id: l2, parentSessionId: l1, stopReason: 'completed' });
    const after = svc.db.prepare("SELECT status, blocked_reason FROM nodes WHERE id=?").get(work.id);
    assert.equal(after.status, 'blocked', 'the node is parked for the human');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND node_id=? AND type='node.resume'").get(run.taskId, work.id).n, 2, 'never more than 2 nudges');
    assert.equal(fake.calls.activations.length, 2, 'a different L2 was never spawned');
    assert.ok(svc.db.prepare("SELECT title FROM task_notices WHERE task_id=? AND kind='escalate'").get(run.taskId).title.includes('受阻'), 'the human is told');
    assert.deepEqual([...new Set(toL1(svc, run.taskId, l1).map(r => r.type))], ['node.ready'], 'and the L1 was never woken');
    /* 环节已交付后再收到 end 事件：不误伤。 */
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

/* ---- D2 异常终止分支：L2 崩溃（不是正常回合结束）时环节没做完 ---- */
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

test('⑤ D2 异常分支：L2 崩溃 → 引擎用同一个 Agent 重新派生接着做，环节不悬空，L1 不被叫醒', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, work, first } = await crashSetup(svc);
    svc.onSubagentEnd({ id: first, parentSessionId: run.l1SessionId, stopReason: 'error' }); // crash mid-node
    await tick(svc);
    const node = svc.db.prepare('SELECT status, is_ready FROM nodes WHERE id=?').get(work.id);
    assert.ok(node.status === 'not_started' || node.status === 'running', `node is no longer stuck (status=${node.status})`);
    const second = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    assert.ok(second && second !== first, 'a replacement session exists');
    /* 同一个 Agent 被复用：实例没换（同一行），Agent 身份没换，只是会话换了。 */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).n, 1, 'still exactly one L2 instance — the same one');
    assert.equal(svc.db.prepare("SELECT agent_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).agent_id, TEST_DEV, 'the same Agent');
    assert.equal(svc.db.prepare('SELECT agent_id FROM agent_sessions WHERE session_id=?').get(second).agent_id, TEST_DEV);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_session_id=? AND type='node.ready'").get(run.taskId, second).n, 1, 'the replacement is handed the node directly');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.respawn'").get(run.taskId).n, 1, 'recorded as a respawn');
    /* 旧的 run 被标记为失败，不留悬空的 running */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM node_runs WHERE node_id=? AND status='running'").get(work.id).n, 0, 'no dangling running attempt');
    assert.equal(svc.db.prepare('SELECT id FROM agent_sessions WHERE session_id=?').get(first), undefined, 'v0.4 M4：同一行换 session_id，旧崩溃会话 id 不再单独留行');
    assert.deepEqual([...new Set(toL1(svc, run.taskId, run.l1SessionId).map(r => r.type))], ['node.ready'], 'and the L1 was never woken');
  } finally { close(svc, root); }
});

test('⑤b 崩溃重派不能再复用在宿主已占用的子代理名字（真实 DSH 会以 DUPLICATE_AGENT_NAME 拒绝）', async () => {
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
    svc.onSubagentEnd({ id: first, parentSessionId: run.l1SessionId, stopReason: 'error' });
    await tick(svc);
    const names = fake.calls.activations.map(a => a.name);
    assert.equal(new Set(names).size, names.length, `respawn picks a fresh name: ${JSON.stringify(names)}`);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.spawn-failed'").get(run.taskId).n, 0, 'respawn does not fail on the occupied name');
    const second = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).session_id;
    assert.ok(second && second !== first, 'a replacement session exists');
    assert.ok(['not_started', 'running'].includes(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(work.id).status), 'the node is not stuck in the ready queue');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_session_id=? AND type='node.ready'").get(run.taskId, second).n, 1);
  } finally { close(svc, root); }
});

test('⑥ D2 异常分支上限：反复崩溃最多重新派生 2 次，之后标受阻交给人', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  const fake = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const { run, work } = await crashSetup(svc);
    const sess = () => svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId)?.session_id;
    for (let round = 1; round <= 2; round++) {
      const cur = sess(); svc.claimNode(cur, { nodeId: work.id });
      svc.onSubagentEnd({ id: cur, parentSessionId: run.l1SessionId, stopReason: 'error' });
      await tick(svc);
      assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.respawn'").get(run.taskId).n, round, `respawn #${round}`);
    }
    const third = sess(); svc.claimNode(third, { nodeId: work.id });
    svc.onSubagentEnd({ id: third, parentSessionId: run.l1SessionId, stopReason: 'error' });
    await tick(svc);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.respawn'").get(run.taskId).n, 2, 'never more than 2 respawns');
    const node = svc.db.prepare('SELECT status, blocked_reason FROM nodes WHERE id=?').get(work.id);
    assert.equal(node.status, 'blocked', 'the node is parked for the human');
    assert.ok(svc.db.prepare("SELECT title FROM task_notices WHERE task_id=? AND kind='escalate'").get(run.taskId).title.includes('受阻'), 'the human is told');
    assert.equal(fake.calls.activations.length, 1 /* L1 */ + 1 /* first L2 */ + 2 /* respawns */, 'no fourth L2 was ever started');
    assert.deepEqual([...new Set(toL1(svc, run.taskId, run.l1SessionId).map(r => r.type))], ['node.ready'], 'the L1 was never woken through any of this');
  } finally { close(svc, root); }
});
