// v0.5 调整 16：环节卡片只保留头像/名字/状态/时间所需投影；角色、会话状态、实例名与环节说明不再下发。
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

test('v0.5 调整 16：节点行带头像字段；人工节点带真人头像与名字；删除角色/会话状态/实例名/说明投影', () => {
  const { root, ctx } = make(), svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    openDemo(svc);
    const wsId = svc.resolveContext('main-1').workspaceId;
    svc.db.prepare(`INSERT OR IGNORE INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt)
      VALUES (?,?,?,?,?,?,?,?,?)`).run('Boss', wsId, 'human', 'Boss', 'Geeson', '', '#7DD3FC', 'bossseed', '');
    svc.db.prepare("UPDATE agents SET display_name='Geeson', avatar_seed='bossseed', avatar_color='#7DD3FC' WHERE id='Boss'").run();
    svc.db.prepare(`INSERT INTO agent_sessions
      (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,last_active_at,model,display_name,runtime_name,seq,is_task_owner)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run('card-l2', wsId, 'demo-task', 's_dev', 'L2', null, TEST_DEV, null, 's-card-l2', 'running', 1700000000000, '', 'Larry', 'T001-dev', 1, 0);
    svc.db.prepare("UPDATE nodes SET assignee_session_id='card-l2', assignee_agent_id=? WHERE id='demo-tn-1'").run(TEST_DEV);
    const nodes = svc.state('main-1').tasks.find(t => t.id === 'demo-task').nodes;
    const n = nodes.find(x => x.id === 'demo-tn-1'), human = nodes.find(x => x.id === 'demo-tn-2');
    assert.ok(n && human);
    assert.equal(n.assigneeName, 'test_dev');
    assert.equal(n.assigneeAvatarSeed, 'dev001');
    assert.equal(n.assigneeAvatarColor, '#2b6cb0');
    assert.equal(n.assigneeLastActiveAt, 1700000000000, 'last active comes from agent_sessions.last_active_at');
    assert.equal(n.assigneeRuntimeSessionId, 's-card-l2', 'runtime session id remains hydrated for running nodes');
    const forbidden = ['assignee' + 'Role', 'assignee' + 'SessionStatus', 'assignee' + 'SessionName', 'assignee' + 'RuntimeName'];
    for (const key of forbidden) assert.equal(Object.hasOwn(n, key), false, `node row no longer projects ${key}`);
    assert.equal(human.kind, 'human');
    assert.equal(human.assigneeName, 'Geeson', 'human node name comes from the bound workspace human agent');
    assert.equal(human.assigneeAvatarSeed, 'bossseed', 'human node avatar seed comes from the bound human agent');
    assert.equal(human.assigneeAvatarColor, '#7DD3FC', 'human node avatar color comes from the bound human agent');
    assert.equal(human.assigneeRuntimeSessionId, null, 'human node never opens an agent session');
  } finally { close(svc, root); }
});
