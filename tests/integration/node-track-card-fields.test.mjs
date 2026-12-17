// v0.5 调整 7：环节卡片数据（角色 / 实例名 / 最后活跃时间 / 运行时会话 id）由 nodes 与 agent_sessions 会话行水合。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-node-card-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('v0.5 环节卡片字段：节点行带出现任 Agent 角色、会话实例名、运行时会话 id 与最后活跃时间', () => {
  const { root, ctx } = make(), svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    openDemo(svc);
    const wsId = svc.resolveContext('main-1').workspaceId;
    svc.db.prepare(`INSERT INTO agent_sessions
      (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,last_active_at,model,display_name,runtime_name,seq,is_task_owner)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run('card-l2', wsId, 'demo-task', 's_dev', 'L2', null, TEST_DEV, null, 's-card-l2', 'running', 1700000000000, '', 'Larry', 'T001-dev', 1, 0);
    svc.db.prepare("UPDATE nodes SET assignee_session_id='card-l2', assignee_agent_id=? WHERE id='demo-tn-1'").run(TEST_DEV);
    const nodes = svc.state('main-1').tasks.find(t => t.id === 'demo-task').nodes;
    const n = nodes.find(x => x.id === 'demo-tn-1'), human = nodes.find(x => x.id === 'demo-tn-2');
    assert.ok(n && human);
    assert.equal(n.assigneeRole, '测试开发', 'role comes from agents.role');
    assert.equal(n.assigneeSessionName, 'Larry', 'instance name comes from agent_sessions.display_name');
    assert.equal(n.assigneeRuntimeName, 'T001-dev', 'runtime name comes from agent_sessions.runtime_name');
    assert.equal(n.assigneeLastActiveAt, 1700000000000, 'last active comes from agent_sessions.last_active_at');
    assert.equal(n.assigneeRuntimeSessionId, 's-card-l2', 'runtime session id remains hydrated for running nodes');
    assert.equal(human.kind, 'human');
    assert.equal(human.assigneeRuntimeSessionId, null, 'human node never opens an agent session');
  } finally { close(svc, root); }
});
