// v0.5 里程碑 4：Agent 树 L2 行带出同一会话负责的全部环节名（按环节序号排序，口径来自 nodes.assignee_session_id → agent_sessions.id）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-node-names-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('v0.5 Agent 树：L2 行 nodeNames 汇总同任务同会话的全部环节并按 displayId 数字序；无指派为空数组', () => {
  const { root, ctx } = make(), svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    openDemo(svc);
    const wsId = svc.resolveContext('main-1').workspaceId;
    const insSession = svc.db.prepare(`INSERT INTO agent_sessions
      (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    insSession.run('row-l1', wsId, 'demo-task', 'l1', 'L1', null, TEST_LEAD, null, 's-l1', 'running', '', 'L1 Lead', 'nm-rt-l1', 0, 1);
    insSession.run('row-l2', wsId, 'demo-task', 's_dev', 'L2', 's-l1', TEST_DEV, null, 's-l2', 'running', '', 'L2 Dev', 'nm-rt-l2', 1, 0);
    /* 现有 demo-tn-1（displayId 1）改派给该 L2 会话；再加 displayId 3 与 10，验证不是按字符串排。 */
    svc.db.prepare("UPDATE nodes SET assignee_session_id='row-l2', assignee_agent_id=? WHERE id='demo-tn-1'").run(TEST_DEV);
    const insNode = svc.db.prepare(`INSERT INTO nodes
      (id, task_id, display_id, name, kind, node_role, status, is_ready, assignee_agent_id, assignee_session_id)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    insNode.run('v05-n-3', 'demo-task', '3', '环节丙', 'agent', 'normal', 'not_started', 0, TEST_DEV, 'row-l2');
    insNode.run('v05-n-10', 'demo-task', '10', '环节十', 'agent', 'normal', 'not_started', 0, TEST_DEV, 'row-l2');
    const flat = svc.state('main-1').agentTree.flat;
    const l2 = flat.find(n => n.key === 'row-l2'), l1 = flat.find(n => n.key === 'row-l1');
    assert.ok(l2 && l1, 'seeded session rows appear in the tree');
    assert.deepEqual(l2.nodeNames, ['筛选与澄清', '环节丙', '环节十'], 'all assigned nodes, numeric displayId order');
    assert.deepEqual(l1.nodeNames, [], 'no directly assigned nodes → empty list');
    /* 同任务另一会话不串入 */
    assert.ok(!flat.some(n => n.key !== 'row-l2' && (n.nodeNames || []).includes('环节丙')));
    /* 任务树其余字段保持旧口径 */
    assert.equal(l2.nodeName, null); assert.equal(l2.nodeDisplayId, null); assert.equal(l2.nodeId, null);
    assert.equal(l2.taskId, 'demo-task'); assert.equal(l2.sessionRowId, 'row-l2');
  } finally { close(svc, root); }
});
