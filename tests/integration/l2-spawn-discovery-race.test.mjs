/* T015 R3 事件 1（2026-12-15 22:55–22:58）回归：
   真实宿主的 subagent/start 钩子在 startActivation 返回前就到达；onSubagentStart 为 childId
   补了一行「发现行」（session_key=NULL、agent_id=NULL）。引擎 sweepSpawnL2 随后要把 childId
   绑到预建的 L2 实例行上，却没处理这行发现行 → UNIQUE constraint failed: agent_sessions.session_id。
   绑定回滚后实例行仍 session_id IS NULL → 下一轮巡检再用同名 t015-dev 派生 → DSH DUPLICATE_AGENT_NAME，
   每 1.5s 写一条 node.spawn-failed，形成 115 条刷屏。L1 手动 piline_agent_bind 时才会丢弃发现行并绑定成功。
   本文件模拟真实钩子时序，锁：① 引擎绑定必须像手动 bindL2 一样吸收发现行并成功；
   ② 不产生 node.spawn-failed；③ 第二次巡检不为同一节点重复派生。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';

const SESSION = 'main-1';

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'piline-l2-race-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}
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
    agents: { get: id => (id === 'main-1' || String(id).startsWith('child-') ? { id } : undefined) },
  };
  return fake;
}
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

/* 真实宿主的钩子时序：startActivation 在内部创建子会话 → 触发 subagent/start 钩子 → 返回 childId。
   实现上就是在 startActivation 返回之前调 svc.onSubagentStart（发现行提前落库）。
   只对引擎派生的 L2（带 parent）触发，L1 顶层会话不是子代理、不会走这个钩子。 */
function runtimeWithEarlyStartHook(svc, fake) {
  const base = fake.subagents.startActivation;
  let hookCalls = 0;
  fake.subagents.startActivation = async (spec) => {
    const res = await base(spec);
    if (spec.parent) {
      hookCalls += 1;
      svc.onSubagentStart({ id: res.childId, parentSessionId: String(spec.parent.id || spec.parent), provider: spec.provider });
    }
    return res;
  };
  svc.attachRuntime(withTopLevelSessions(fake));
  return { hookCalls: () => hookCalls };
}

test('① 钩子先到（发现行已落库）：引擎绑定 L2 必须吸收发现行并成功，不刷 spawn-failed', async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  const hooks = runtimeWithEarlyStartHook(svc, fake);
  try {
    const g = await publishDevFlow(svc, '钩子先到流');
    const run = await svc.runTask({ graphId: g.id, title: '钩子先到', description: '模拟真实宿主事件顺序' }, { id: SESSION });
    passStartNode(svc, run.l1SessionId, run.taskId);

    const spawned = await sweepSpawnL2(svc);
    assert.equal(hooks.hookCalls(), 1, 'precondition: subagent/start hook fired before the engine bind');

    const l2Rows = svc.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L2'").all(run.taskId);
    assert.equal(l2Rows.length, 1, 'the temporary discovery row is absorbed; exactly one L2 instance remains');
    assert.equal(l2Rows[0].session_key, 's_testdev', 'the pre-created workflow instance row won (session_key preserved)');
    assert.equal(l2Rows[0].agent_id, TEST_DEV, 'agent identity is bound on the instance row');
    assert.equal(l2Rows[0].session_id, 'child-2', 'the runtime child id is attached to the instance row');
    assert.equal(spawned, 1, 'one L2 spawned and bound');

    const work = svc.db.prepare("SELECT id,assignee_session_id,status FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
    assert.equal(work.assignee_session_id, l2Rows[0].id, 'the ready node still points at the instance row');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.spawn-failed'").get(run.taskId).n, 0, 'no spawn-failed events');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND target_session_id='child-2' AND type='node.ready'").get(run.taskId).n, 1, 'one node.ready dispatched to the L2 runtime session');

    /* 关键可复现点：绑定之后 L2 能领取节点（旧世界在这里报「本会话绑定没有 Agent 身份」）。 */
    svc.claimNode('child-2', { nodeId: work.id });
    assert.equal(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(work.id).status, 'running');

    /* 再巡检一次：已有 session_id，不再是候选，不再派生。 */
    const second = await sweepSpawnL2(svc);
    assert.equal(second, 0, 'second sweep is a no-op');
    assert.equal(fake.calls.activations.filter(a => a.parent).length, 1, 'only one L2 activation in total');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.spawn-failed'").get(run.taskId).n, 0);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('② 派生失败：同一错误退避且只记一条事件；重试换新名字；成功绑定后恢复', async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime();
  const base = fake.subagents.startActivation;
  const l2Attempts = [];
  let failRemaining = 2;
  fake.subagents.startActivation = async (spec) => {
    if (!spec.parent) return base(spec);
    l2Attempts.push(spec.name);
    if (failRemaining-- > 0) throw new Error('RATE_LIMIT; HTTP status 429');
    return base(spec);
  };
  svc.attachRuntime(withTopLevelSessions(fake));
  const realNow = Date.now;
  let clockOffset = 0;
  Date.now = () => realNow() + clockOffset;
  try {
    const g = await publishDevFlow(svc, '失败退避流');
    const run = await svc.runTask({ graphId: g.id, title: '失败退避', description: '验证失败不刷屏且可恢复' }, { id: SESSION });
    passStartNode(svc, run.l1SessionId, run.taskId);
    const failedEvents = () => svc.db.prepare("SELECT count(*) n FROM task_events WHERE task_id=? AND type='node.spawn-failed'").get(run.taskId).n;

    assert.equal(await sweepSpawnL2(svc), 0);
    assert.equal(l2Attempts.length, 1, 'first activation attempt failed');
    assert.equal(failedEvents(), 1, 'the failure is recorded once');

    /* 退避窗口内连扫两次：不再调用启动器，也不重复写事件。 */
    assert.equal(await sweepSpawnL2(svc), 0);
    assert.equal(await sweepSpawnL2(svc), 0);
    assert.equal(l2Attempts.length, 1, 'backoff suppresses immediate retry storms');
    assert.equal(failedEvents(), 1, 'same failure is not spammed into task_events');

    /* 3s 后重试：仍失败（同错），换了名字但不重复记事件。 */
    clockOffset += 3_100;
    assert.equal(await sweepSpawnL2(svc), 0);
    assert.equal(l2Attempts.length, 2, 'retry after the backoff window');
    assert.notEqual(l2Attempts[1], l2Attempts[0], 'a failed attempt must not reuse the same DSH subagent name');
    assert.equal(failedEvents(), 1, 'same error message stays deduped across attempts');

    /* 6s 后再次重试成功：绑回预建实例行，清空失败态。 */
    clockOffset += 6_100;
    assert.equal(await sweepSpawnL2(svc), 1, 'third attempt succeeds');
    const rows = svc.db.prepare("SELECT session_key,agent_id,session_id FROM agent_sessions WHERE task_id=? AND role='L2'").all(run.taskId);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].session_key, 's_testdev');
    assert.equal(rows[0].agent_id, TEST_DEV);
    assert.ok(rows[0].session_id, 'runtime session is attached after recovery');
    assert.equal(failedEvents(), 1, 'no new failure event after success');
  } finally {
    Date.now = realNow;
    svc.close(); rmSync(root, { recursive: true, force: true });
  }
});
