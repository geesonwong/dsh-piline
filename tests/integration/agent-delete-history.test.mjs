/* Agent 删除守卫的口径：只有「仍在使用的引用」才阻止软删。
   2026-12-15 Geeson：terminated 的 Task 与已归档工作流仍被 countAgentReferences 计入，
   导致工作区里已经不再使用、也无法在界面上清理引用的 Agent 永远删不掉。
   覆盖：活动工作流/活动任务仍拦；归档工作流 + 终止/归档任务 + 仅历史会话不再拦；
   软删后历史行保留（页面引用不悬空）、state 不再列出该 Agent；global scope 同口径。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD } from '../fixtures/seed-fixture.mjs';

const SESSION = 'main-1';

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'piline-agent-del-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  const svc = newTestService(ctx, {});
  svc.ensure(SESSION);
  return { root, svc };
}
function publishGraph(svc, name) {
  const created = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } });
  const g = created.graphs.find((x) => x.name === name);
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [
      { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
      { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }],
  } });
  svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  return g;
}
const del = (svc, agentId) => svc.action({ sessionId: SESSION, type: 'agent.delete', payload: { agentId, confirm: true } });
const deletedAt = (svc, id) => svc.db.prepare('SELECT deleted_at FROM agents WHERE id=?').get(id).deleted_at;
const isInUse = (e) => e && e.code === 'agent/in-use' && e.status === 409 && /引用/.test(e.message);

test('① 活动工作流与活动任务仍阻止删除；归档工作流 + 终止任务后可以删除，历史引用保留', () => {
  const { root, svc } = setup();
  try {
    const g = publishGraph(svc, '待清理流程');
    assert.throws(() => del(svc, TEST_DEV), isInUse, 'active workflow assignment blocks delete');

    const t = svc.createTaskRow({ graphId: g.id, title: '临时任务', description: 'D' });
    svc.action({ sessionId: SESSION, type: 'graph.archive', payload: { graphId: g.id, confirm: true } });

    // 工作流归档后任务仍活着：任务本身仍是活动引用，必须继续拦。
    assert.throws(() => del(svc, TEST_DEV), isInUse, 'archived graph + active task still blocks delete');

    svc.terminateTask({ taskId: t.id, actorSession: SESSION, actorKind: 'human' });
    const before = {
      assignments: svc.db.prepare('SELECT count(*) n FROM node_assignments WHERE agent_id=?').get(TEST_DEV).n,
      nodes: svc.db.prepare('SELECT count(*) n FROM nodes WHERE assignee_agent_id=?').get(TEST_DEV).n,
      sessions: svc.db.prepare('SELECT count(*) n FROM agent_sessions WHERE agent_id=?').get(TEST_DEV).n,
    };
    assert.ok(before.assignments > 0 && before.nodes > 0, 'precondition: history rows exist before delete');

    del(svc, TEST_DEV);
    assert.ok(deletedAt(svc, TEST_DEV) > 0, 'agent soft-deleted once references are historical');
    assert.equal(svc.state(SESSION).agents.some((a) => a.id === TEST_DEV), false, 'deleted agent disappears from state.agents');
    assert.deepEqual({
      assignments: svc.db.prepare('SELECT count(*) n FROM node_assignments WHERE agent_id=?').get(TEST_DEV).n,
      nodes: svc.db.prepare('SELECT count(*) n FROM nodes WHERE assignee_agent_id=?').get(TEST_DEV).n,
      sessions: svc.db.prepare('SELECT count(*) n FROM agent_sessions WHERE agent_id=?').get(TEST_DEV).n,
    }, before, 'historical rows stay intact after the soft delete');

    // default L1（TEST_LEAD）同时是已终止任务与已关闭 L1 会话的负责人，同样应可删除。
    del(svc, TEST_LEAD);
    assert.ok(deletedAt(svc, TEST_LEAD) > 0, 'default L1 of an archived workflow / terminated task is deletable');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('② 未开始 / 运行中的任务（含其会话）是活动引用；归档任务后不再拦', () => {
  const { root, svc } = setup();
  try {
    const g = publishGraph(svc, '进行中流程');
    const t = svc.createTaskRow({ graphId: g.id, title: '在跑任务', description: 'D' });
    svc.action({ sessionId: SESSION, type: 'graph.archive', payload: { graphId: g.id, confirm: true } });
    assert.throws(() => del(svc, TEST_DEV), isInUse, 'not_started task keeps blocking after the workflow was archived');

    // 直接置为终态再归档任务（archiveTaskUI 仅允许终态），验证 archived_at 也属于历史。
    svc.db.prepare("UPDATE tasks SET status='terminated', outcome='cancel', closed_at=? WHERE id=?").run(Date.now(), t.id);
    svc.archiveTaskUI({ taskId: t.id });
    del(svc, TEST_DEV);
    assert.ok(deletedAt(svc, TEST_DEV) > 0, 'archived terminal task no longer blocks');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('③ 只被已关闭/归档的历史会话引用（无活动任务）不阻止删除', () => {
  const { root, svc } = setup();
  try {
    // 只有一条历史 solo 会话指向 test_dev，没有工作流与任务引用。
    svc.db.prepare(`INSERT INTO agent_sessions (id, workspace_id, task_id, session_key, role, agent_id, status, model, display_name, runtime_name, spawned_at, closed_at, archived_at)
      VALUES ('hist-solo', ?, NULL, 'solo-1', 'solo', ?, 'closed', '', '历史对话', 'hist-solo', ?, ?, ?)`)
      .run(svc.workspaceId, TEST_DEV, Date.now() - 1000, Date.now() - 500, Date.now() - 400);
    del(svc, TEST_DEV);
    assert.ok(deletedAt(svc, TEST_DEV) > 0, 'history chat session does not block delete');
    // 历史 solo 行仍在，列表可标 agentGone。
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_sessions WHERE id='hist-solo'").get().n, 1);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('④ global scope：未归档共享工作流的引用拦截；归档后可以软删共享 Agent', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-agent-del-g-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  const svc = newTestService(ctx, {}, { sharedGraph: true });
  try {
    svc.ensure(SESSION);
    assert.throws(() => svc.globalAction({ type: 'agent.delete', payload: { agentId: TEST_DEV, confirm: true } }),
      (e) => e.code === 'agent/in-use' && e.status === 409, 'active shared graph blocks global agent delete');
    svc.globalAction({ type: 'graph.archive', payload: { graphId: 'g-test-flow', confirm: true } });
    svc.globalAction({ type: 'agent.delete', payload: { agentId: TEST_DEV, confirm: true } });
    const row = svc.global.prepare('SELECT deleted_at FROM global_agents WHERE id=?').get(TEST_DEV);
    assert.ok(row.deleted_at > 0, 'global agent becomes soft-deleted after the shared graph is archived');
    // 历史共享图版本引用仍在（不物理删）
    assert.ok(svc.global.prepare('SELECT count(*) n FROM global_node_assignments WHERE agent_id=?').get(TEST_DEV).n > 0);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
