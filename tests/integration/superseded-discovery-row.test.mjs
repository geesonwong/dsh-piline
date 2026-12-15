/* T015 R3 截图（2026-12-15 23:09）：Agent 树在 L1 下多出一行 `runtime-2279c12f-…`（空闲、无 Agent 身份）。
   现场还原：旧 L2 运行时会话 2279c12f 崩溃 → 实例换绑到新会话 aa7d424f → 23:08:33 宿主又为旧会话上报了一次
   subagent/start → onSubagentStartDomain 给它新建了一行「发现行」（无会话键、无 Agent）。它没节点、没租约，却在树上冒充执行者。
   本文件锁：① 已被取代的会话再上报启动，不再补行；② 修复前落库的孤儿发现行由巡检收口（closed + 归档，树默认不显示）；
   ③ 真正陌生的新子会话仍照旧补行（既有语义不变），刚建的发现行不会被误收口。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepOnce } from '../../lib/host/dispatch.js';
import { recoverCrashedL2, sweepSpawnL2, sweepSupersededDiscoverySessions } from '../../lib/host/domain/l2-spawn.js';

const SESSION = 'main-1';
const rowOf = (svc, sid) => svc.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(sid) || null;
const rowsWithSid = (svc, sid) => svc.db.prepare('SELECT count(*) n FROM agent_sessions WHERE session_id=?').get(sid).n;

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'piline-ghost-l2-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  const svc = newTestService(ctx, {});
  const calls = { activations: [] };
  svc.attachRuntime(withTopLevelSessions({
    calls,
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => { calls.activations.push(spec); return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }; },
      sendMessage: async () => 'm', rootOf: () => ({ id: SESSION }), listDescendants: async () => [],
    },
    agents: { get: id => (id === SESSION || String(id).startsWith('child-') ? { id } : undefined) },
  }));
  return { root, svc };
}
async function spawnThenCrashAndRespawn(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: '幽灵行回归流' } });
  const g = created.graphs.find(x => x.name === '幽灵行回归流');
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
  const run = await svc.runTask({ graphId: g.id, title: '幽灵行回归', description: '旧会话被取代后宿主再上报启动' }, { id: SESSION });
  passStartNode(svc, run.l1SessionId, run.taskId);
  assert.equal(await sweepSpawnL2(svc), 1);
  const liveSid = () => svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L2' AND session_key IS NOT NULL").get(run.taskId).session_id;
  const first = liveSid();
  const work = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='work'").get(run.taskId);
  svc.claimNode(first, { nodeId: work.id });
  svc.onSubagentEnd({ id: first, parentSessionId: run.l1SessionId, stopReason: 'error' });
  /* 新口径（2026-12-15）：崩溃后默认只重新激活同一会话；把自动重启上限设为 0 → 立即交人；人工确认「派生新会话」后才新派。 */
  const prevMax = process.env.PILINE_L2_REACTIVATE_MAX;
  process.env.PILINE_L2_REACTIVATE_MAX = '0';
  try {
    recoverCrashedL2(svc); await sweepOnce(svc);
    svc.resolveBlocked({ taskId: run.taskId, nodeId: work.id, action: 'respawn' });
    assert.equal(await sweepSpawnL2(svc), 1, 'the human-confirmed respawn spawns a replacement session');
  } finally { if (prevMax === undefined) delete process.env.PILINE_L2_REACTIVATE_MAX; else process.env.PILINE_L2_REACTIVATE_MAX = prevMax; }
  const second = liveSid();
  assert.ok(second && second !== first, 'precondition: the instance was moved onto a new runtime session by the human-confirmed respawn');
  return { run, first, second };
}

test('① 旧运行时会话被取代后宿主再上报 subagent/start：不再补发现行', async () => {
  const { root, svc } = setup();
  try {
    const { run, first } = await spawnThenCrashAndRespawn(svc);
    assert.equal(rowOf(svc, first), null, 'precondition: the crashed session no longer has its own row (the instance moved on)');
    svc.onSubagentStart({ id: first, parentSessionId: run.l1SessionId, provider: 'spawn' });
    assert.equal(rowsWithSid(svc, first), 0, 'a superseded runtime session must not get a fresh agent-less discovery row');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id=? AND role='L2'").get(run.taskId).n, 1, 'still exactly one L2 row: the live instance');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('② 修复前落库的孤儿发现行：巡检收口为 closed + 归档，Agent 树默认不再显示', async () => {
  const { root, svc } = setup();
  try {
    const { run, first } = await spawnThenCrashAndRespawn(svc);
    const old = Date.now() - 120_000;
    /* 复刻 T015 现场：修复前钩子给旧会话补的行（无会话键、无 Agent、两分钟没活动）。 */
    svc.db.prepare(`INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,last_active_at,model,display_name,runtime_name,seq,is_task_owner,spawned_at)
      VALUES ('ghost-row','ws-1',?,NULL,'L2',?,NULL,?,'idle',?, '', '', 'runtime-ghost', 0, 0, ?)`).run(run.taskId, run.l1SessionId, first, old, old);

    assert.equal(await sweepSpawnL2(svc), 0, 'the ghost row is not a spawn candidate (no node points at it)');
    assert.equal(sweepSupersededDiscoverySessions(svc), 1, 'the orphan discovery row is closed');
    const ghost = svc.db.prepare("SELECT status, closed_at, archived_at FROM agent_sessions WHERE id='ghost-row'").get();
    assert.equal(ghost.status, 'closed');
    assert.ok(ghost.archived_at > 0, 'archived → hidden from the default tree view');
    assert.equal(sweepSupersededDiscoverySessions(svc), 0, 'idempotent: a second sweep finds nothing');
    const live = svc.db.prepare("SELECT status, archived_at FROM agent_sessions WHERE task_id=? AND role='L2' AND session_key IS NOT NULL").get(run.taskId);
    assert.equal(live.status, 'running', 'the live instance is untouched');
    assert.equal(live.archived_at, null, 'the live instance is not archived');
    const treeRow = svc.state(SESSION).agentTree.flat.find((n) => n.sessionRowId === 'ghost-row');
    assert.ok(treeRow && treeRow.archivedAt > 0, 'the tree serializer carries archivedAt so the default filter drops the ghost row');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('③ 陌生的新子会话仍照旧补发现行；刚建的发现行与活跃实例不会被收口', async () => {
  const { root, svc } = setup();
  try {
    const { run, first, second } = await spawnThenCrashAndRespawn(svc);
    svc.onSubagentStart({ id: 'child-adhoc', parentSessionId: run.l1SessionId, provider: 'spawn' });
    assert.ok(rowOf(svc, 'child-adhoc'), 'an unknown child still gets its discovery row');
    assert.equal(sweepSupersededDiscoverySessions(svc), 0, 'a fresh discovery row (younger than the grace window) is left alone');
    assert.equal(rowOf(svc, 'child-adhoc').status, 'running');
    assert.equal(rowOf(svc, first), null, 'the superseded session stays without a row');
    assert.equal(rowOf(svc, second).archived_at, null, 'the live instance is not archived');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
