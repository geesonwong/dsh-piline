/* v0.4.0 M4：会话表合并（迁移 028）验收。
   ① 建任务后 agent_sessions 行数与工作流会话数一致（L1 + 每个 agent 会话一个 L2；human 不建）；
   ② planned → running → idle → closed 全链路（onAgentStatus / 任务收口直接写 agent_sessions.status）；
   ③ Agent 树四态 planned / running / idle / done 直接读 agent_sessions 表得出；
   ④ 构造 v26 旧库跑迁移：行数、状态/parent/last_active_at 映射、L1/L2 约束、旧表与未匹配绑定清除。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { newTestService, withTopLevelSessions, seedLocalTestWorkflow, TEST_DEV } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { createLegacyWorkspaceDb } from '../fixtures/legacy-db.mjs';
import { ensureDatabase, SCHEMA_VERSION } from '../../lib/host/core/migrator.js';

const here = new URL('../..', import.meta.url).pathname;
const schemaPath = join(here, 'db/workspace/schema.sql');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-session-merge-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
function fakeRuntime() {
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => ({ childId: `child-${Math.random().toString(36).slice(2, 8)}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}
function publishTwoSessionGraph(svc, name) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '定义' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_dev', prompt: '实现' },
      { key: 'n3', name: '验收', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' }],
    sessions: [
      { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
      { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: 'bailian/qwen-max' },
    ],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

test('① 建任务后 agent_sessions 行数与工作流会话数一致（L1 + L2 会话实体）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishTwoSessionGraph(svc, '合并计数流');
    const gsCount = svc.db.prepare("SELECT count(*) n FROM graph_sessions WHERE graph_version_id=?").get(graph.versionId).n;
    const run = await svc.runTask({ graphId: graph.id, title: '合并计数', description: '会话实体计数' }, { id: 'main-1' });
    const rows = svc.db.prepare('SELECT * FROM agent_sessions WHERE task_id=? ORDER BY role, seq').all(run.taskId);
    assert.equal(rows.length, gsCount, '每个工作流会话（l1 + agent）恰有一行 agent_sessions；human 不建');
    assert.equal(gsCount, 2);
    assert.deepEqual(rows.map(r => r.role).sort(), ['L1', 'L2']);
    assert.deepEqual(rows.map(r => r.session_key).sort(), ['l1', 's_dev']);
    assert.equal(rows.find(r => r.role === 'L1').is_task_owner, 1);
    assert.equal(rows.find(r => r.role === 'L2').is_task_owner, 0);
    assert.equal(rows.find(r => r.role === 'L2').session_id, null, '未派生的 L2 只有 planned 行，session_id 为空');
    assert.equal(rows.find(r => r.role === 'L1').model, 'zai/glm-5.4', '会话模型随行保留');
    assert.equal(rows.find(r => r.role === 'L2').model, 'bailian/qwen-max');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_sessions WHERE session_id='main-1'").get().n, 0, 'L0 主对话不进表（Q1）');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='agent_instances'").get().n, 0, '旧的独立实例表已删除');
    assert.match(svc.db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='agent_sessions'").get().sql, /UNIQUE \(task_id, session_key\)/, '同任务 session_key 唯一');
  } finally { close(svc, root); }
});

test('② planned → running → idle → closed 全链路直接写 agent_sessions', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    svc.state(); seedLocalTestWorkflow(svc.db);
    const graph = svc.state().graphs.find(g => g.id === 'local-test-flow');
    /* createTaskRow（不启动）→ 所有会话行都是 planned。 */
    const created = svc.createTaskRow({ graphId: graph.id, title: '状态链路', description: '链路' });
    const l1Before = svc.db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(created.l1_session_id);
    assert.equal(l1Before.status, 'planned');
    assert.equal(l1Before.session_id, null);
    const l2Before = svc.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L2'").get(created.id);
    assert.equal(l2Before.status, 'planned');

    const run = await svc.runTask({ taskId: created.id }, { id: 'main-1' });
    const statusOf = sid => svc.db.prepare('SELECT status FROM agent_sessions WHERE session_id=?').get(sid)?.status;
    const l1Row = svc.db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(created.l1_session_id);
    assert.equal(l1Row.session_id, run.l1SessionId, 'runTask 回填 L1 的 DSH session id');
    assert.equal(l1Row.status, 'idle');
    assert.equal(svc.db.prepare("SELECT parent_session_id FROM agent_sessions WHERE task_id=? AND role='L2'").get(created.id).parent_session_id, run.l1SessionId, 'L2 行的 parent_session_id 指向 L1 的 DSH session id');

    svc.onAgentStatus({ agent: { id: run.l1SessionId }, status: 'running' });
    assert.equal(statusOf(run.l1SessionId), 'running', 'DSH agent/status running → status=running');
    assert.ok(svc.db.prepare('SELECT last_active_at FROM agent_sessions WHERE session_id=?').get(run.l1SessionId).last_active_at > 0, 'last_active_at 被刷新');
    svc.onAgentStatus({ agent: { id: run.l1SessionId }, status: 'idle' });
    assert.equal(statusOf(run.l1SessionId), 'idle', 'DSH agent/status idle → status=idle');

    /* L2 派生后 running → 正常回合结束 idle；异常结束 failed。 */
    svc.onSubagentStart({ id: 'child-merge-1', parentSessionId: run.l1SessionId });
    await svc.bindL2(run.l1SessionId, { childSessionId: 'child-merge-1', agentId: TEST_DEV, nodeId: svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='n1'").get(created.id).id });
    assert.equal(statusOf('child-merge-1'), 'running', '新绑定的 L2 会话为 running');
    svc.onSubagentEnd({ id: 'child-merge-1', parentSessionId: run.l1SessionId, stopReason: 'completed' });
    assert.equal(statusOf('child-merge-1'), 'idle', 'L2 正常回合结束 → idle（不是 closed）');
    svc.onSubagentEnd({ id: 'child-merge-1', parentSessionId: run.l1SessionId, stopReason: 'error' });
    assert.equal(statusOf('child-merge-1'), 'failed', 'L2 异常结束 → failed');

    /* 任务终止：该任务所有活跃行 → closed（含无会话的 planned 行），session_id 保留。 */
    svc.terminateTask({ taskId: run.taskId, actorSession: 'main-1', actorKind: 'human' });
    const statuses = svc.db.prepare('SELECT status FROM agent_sessions WHERE task_id=?').all(run.taskId).map(r => r.status);
    assert.ok(statuses.length >= 2 && statuses.every(s => ['closed', 'failed'].includes(s)), '任务终止后所有活跃会话行 closed（failed 已是终态保留）');
    assert.ok(svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(l1Before.id).session_id, 'session id 保留作记录');
  } finally { close(svc, root); }
});

test('③ Agent 树状态直接读 agent_sessions 表：planned / running / idle / closed / failed（会话枚举）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.state(); seedLocalTestWorkflow(svc.db);
    const graph = svc.state().graphs.find(g => g.id === 'local-test-flow');
    const task = svc.createTaskRow({ graphId: graph.id, title: '树四态', description: '读表' });
    const now = Date.now();
    /* 手工布置四种状态的会话行：L1 idle；L2 planned(无 session)/running/idle/closed；再加一个带 failed 的任务行。 */
    svc.db.prepare('UPDATE agent_sessions SET session_id=?, status=? WHERE id=?').run('sid-l1', 'idle', task.l1_session_id);
    const ins = svc.db.prepare(`INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,last_active_at,model,display_name,runtime_name,seq,is_task_owner,spawned_at)
      VALUES (?,?,?,NULL,'L2',?,?,?,?,?, '', ?, ?, ?, 0, ?)`);
    const add = (id, ses, status, name, at) => ins.run(id, svc.workspaceId, task.id, 'sid-l1', TEST_DEV, ses, status, at || now, name, `rt-${id}`, 9, at || now);
    add('r-plan', null, 'planned', '计划L2', now);
    add('r-run', 'sid-run', 'running', '运行L2', now);
    add('r-idle', 'sid-idle', 'idle', '空闲L2', now);
    add('r-done', 'sid-done', 'closed', '完成L2', now);
    add('r-fail', 'sid-fail', 'failed', '失败L2', now);
    const tree = svc.state().agentTree;
    const bySid = new Map(tree.flat.filter(n => n.sessionId).map(n => [n.sessionId, n]));
    assert.equal(tree.flat.filter(n => n.role === 'L1').length, 1, '根只有该任务的 L1');
    assert.equal(tree.roots[0].sessionId, 'sid-l1');
    assert.equal(tree.roots[0].state, 'idle');
    assert.equal(tree.roots[0].sessionRowId, task.l1_session_id, 'sessionRowId = agent_sessions.id');
    const plannedNode = tree.flat.find(n => n.sessionRowId === 'r-plan');
    assert.ok(plannedNode && plannedNode.state === 'planned' && plannedNode.planned === true && plannedNode.sessionId === null, '无 session_id → planned');
    assert.equal(bySid.get('sid-run').state, 'running');
    assert.equal(bySid.get('sid-idle').state, 'idle');
    assert.equal(bySid.get('sid-done').state, 'closed');
    assert.equal(bySid.get('sid-fail').state, 'failed', 'failed 单独保留，不并入已完成');
    for (const sid of ['sid-run', 'sid-idle', 'sid-done', 'sid-fail']) assert.equal(bySid.get(sid).parentSessionId, 'sid-l1');
    assert.equal(bySid.get('sid-run').parentSessionId, 'sid-l1', 'L2 通过 parent_session_id 挂在 L1 下');
    assert.equal(bySid.get('sid-run').taskId, task.id);
    assert.equal(bySid.get('sid-run').nodeId, null, '树不再拼节点/租约');
    /* 任务关闭后，仍 running/idle 的会话显示 closed（状态由「会话状态 OR 任务已关闭」派生）；failed 行保留 failed。 */
    svc.db.prepare("UPDATE tasks SET status='completed' WHERE id=?").run(task.id);
    const closedTree = svc.state().agentTree;
    assert.equal(closedTree.flat.find(n => n.sessionId === 'sid-run').state, 'closed', '任务已关闭 → 运行/空闲态显示 closed');
    assert.equal(closedTree.flat.find(n => n.sessionId === 'sid-fail').state, 'failed', '任务关闭不覆盖 failed');
    assert.equal(closedTree.flat.find(n => n.sessionId === 'sid-idle').state, 'closed', '任务关闭 → 空闲态显示 closed');
    assert.equal(closedTree.flat.find(n => n.sessionRowId === 'r-plan').state, 'planned', 'planned 不受任务关闭覆盖');
  } finally { close(svc, root); }
});

test('④ v26 旧库 → v28 迁移：实例与绑定按 session_id 合并，L0/未匹配丢弃，状态与父会话映射正确', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-merge-legacy-'));
  try {
    const dbPath = join(root, 'ws.db');
    const old = createLegacyWorkspaceDb(dbPath, 26);
    old.exec('PRAGMA foreign_keys=OFF');
    old.exec(`
      INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('a1','ws','agent','lead','Lead'),('a2','ws','agent','dev','Dev');
      INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','ws','k1','G');
      INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id,published_at,published_by) VALUES ('gv1','g1',1,'published','a1',1000,'u');
      INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status) VALUES ('t1','ws','T001','piline:t1','g1','gv1','合并任务','a1','running');
      INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,parent_agent_instance_id,kind,is_task_owner,role,depth,seq,runtime_name,display_name,path,session_id,status,spawned_at,closed_at,session_key,model) VALUES
        ('ai-l1','ws','p1','t1','a1',NULL,'L1',1,'owner',1,0,'T001-lead','Lead','root','sess-l1','active',1000,NULL,'l1','zai/x'),
        ('ai-dev','ws','p1','t1','a2','ai-l1','L2',0,'dev',2,1,'T001-dev','Dev','root/dev','sess-l2','active',2000,NULL,'s_dev','bailian/y'),
        ('ai-planned','ws','p1','t1','a2','ai-l1','L2',0,'dev',2,2,'T001-dev2','Dev2','root/dev2',NULL,'active',3000,NULL,'s_qa',''),
        ('ai-dead','ws','p1','t1','a2','ai-l1','L2',0,'dev',2,3,'T001-dead','DevDead','root/dead','sess-old','closed',4000,4500,'s_legacy','');
      UPDATE tasks SET l1_agent_instance_id='ai-l1' WHERE id='t1';
      INSERT INTO agent_sessions (id,workspace_id,task_id,node_id,role,session_id,parent_session_id,agent_id,agent_instance_id,status,bound_at,updated_at) VALUES
        ('b0','ws',NULL,NULL,'L0','main-1',NULL,NULL,NULL,'active',400,5555),
        ('b1','ws','t1',NULL,'L1','sess-l1','old-parent','a1','ai-l1','active',500,5555),
        ('b2','ws','t1',NULL,'L2','sess-l2','sess-l1','a2','ai-dev','completed',600,6666),
        ('b3','ws','t1',NULL,'L1','sess-ghost',NULL,'a1',NULL,'active',700,7777),
        ('b4','ws','t1',NULL,'L2','sess-lost','sess-l1','a2',NULL,'active',800,8888);
    `);
    old.close();

    const opened = ensureDatabase(dbPath, { kind: 'workspace', schemaPath, migrationsDir: join(here, 'db/workspace'), workspaceId: 'ws', workspacePath: root });
    try {
      const db = opened.db;
      assert.equal(opened.schemaVersion, 31);
      assert.equal(SCHEMA_VERSION, 31);
      assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='agent_instances'").get().n, 0, 'agent_instances 已删');
      const cols = db.prepare("PRAGMA table_info('agent_sessions')").all().map(c => c.name);
      for (const c of ['role','parent_session_id','agent_id','session_id','status','last_active_at','display_name','runtime_name','seq','is_task_owner','spawned_at','closed_at']) assert.ok(cols.includes(c), `新表有 ${c}`);
      for (const oldCol of ['kind','node_id','bound_at','depth','path','root_session_id','agent_instance_id']) assert.ok(!cols.includes(oldCol), `新表没有旧列 ${oldCol}`);

      const rows = db.prepare('SELECT * FROM agent_sessions ORDER BY id').all();
      assert.equal(rows.length, 4, '4 个实例行；L0 与未匹配绑定不保留');
      const byId = new Map(rows.map(r => [r.id, r]));
      assert.equal(byId.get('ai-l1').role, 'L1');
      assert.equal(byId.get('ai-l1').status, 'running', 'L1 绑定 status active → running');
      assert.equal(byId.get('ai-l1').parent_session_id, null, 'L1 的 parent_session_id 恒为 NULL（旧 subagent 形态的 parent 被清掉）');
      assert.equal(byId.get('ai-l1').last_active_at, 5555, 'last_active_at 取绑定 updated_at');
      assert.equal(byId.get('ai-l1').model, 'zai/x');
      assert.equal(byId.get('ai-l1').is_task_owner, 1);

      assert.equal(byId.get('ai-dev').role, 'L2');
      assert.equal(byId.get('ai-dev').parent_session_id, 'sess-l1', 'parent_session_id 来自父实例的 session_id');
      assert.equal(byId.get('ai-dev').status, 'closed', '绑定 completed → closed');
      assert.equal(byId.get('ai-dev').last_active_at, 6666);
      assert.equal(byId.get('ai-dev').session_key, 's_dev');

      assert.equal(byId.get('ai-planned').status, 'planned', 'active 且无 session_id → planned');
      assert.equal(byId.get('ai-planned').last_active_at, 3000, '无绑定时间 → 回落 spawned_at');
      assert.equal(byId.get('ai-planned').parent_session_id, 'sess-l1');
      assert.equal(byId.get('ai-dead').status, 'closed');
      assert.equal(byId.get('ai-dead').closed_at, 4500);
      assert.equal(byId.get('ai-dead').session_id, 'sess-old');
      assert.equal(byId.get('ai-dead').last_active_at, 4000, '无绑定 → spawned_at 兜底');

      assert.equal(db.prepare("SELECT count(*) n FROM agent_sessions WHERE session_id IN ('main-1','sess-ghost','sess-lost')").get().n, 0, 'L0 / 未匹配绑定被丢弃');

      /* 列改名与 FK 指向。 */
      assert.ok(db.prepare("PRAGMA table_info('tasks')").all().some(c => c.name === 'l1_session_id'));
      assert.equal(db.prepare("SELECT l1_session_id FROM tasks WHERE id='t1'").get().l1_session_id, 'ai-l1');
      assert.ok(db.prepare("PRAGMA table_info('nodes')").all().some(c => c.name === 'assignee_session_id'));
      assert.ok(db.prepare("PRAGMA table_info('node_runs')").all().some(c => c.name === 'session_id'));
      const humanCols = db.prepare("PRAGMA table_info('human_asks')").all().map(c => c.name);
      assert.ok(humanCols.includes('actor_session_id') && humanCols.includes('actor_runtime_session_id'));
      const consultCols = db.prepare("PRAGMA table_info('agent_consults')").all().map(c => c.name);
      for (const c of ['from_session_id','from_runtime_session_id','target_session_id','target_runtime_session_id']) assert.ok(consultCols.includes(c), `agent_consults.${c}`);
      assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK clean');
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');

      /* 新约束：session_id 唯一（部分索引）、(task_id, session_key) 唯一、L1 必须 owner 且 parent NULL。 */
      assert.throws(() => db.prepare("UPDATE agent_sessions SET session_id='sess-l1' WHERE id='ai-dev'").run(), /UNIQUE constraint failed: agent_sessions.session_id/);
      assert.throws(() => db.prepare("UPDATE agent_sessions SET parent_session_id='sess-l1' WHERE id='ai-l1'").run(), /CHECK constraint failed/);
      assert.throws(() => db.prepare("UPDATE agent_sessions SET is_task_owner=0 WHERE id='ai-l1'").run(), /CHECK constraint failed/);
      assert.throws(() => db.prepare("UPDATE agent_sessions SET session_key='s_dev' WHERE id='ai-planned'").run(), /UNIQUE constraint failed/);
      assert.throws(() => db.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,role,runtime_name,is_task_owner) VALUES ('x','ws','t1','L0','l0',0)").run(), /CHECK constraint failed/);
    } finally { opened.db.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('⑤ v26 迁移校正：暂停任务的旧 active 绑定落回 idle，运行中任务仍 running', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-merge-paused-'));
  try {
    const dbPath = join(root, 'ws.db');
    const old = createLegacyWorkspaceDb(dbPath, 26);
    old.exec('PRAGMA foreign_keys=OFF');
    old.exec(`
      INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('a1','ws','agent','lead','Lead');
      INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','ws','k1','G');
      INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id,published_at,published_by) VALUES ('gv1','g1',1,'published','a1',1000,'u');
      INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status,status_reason) VALUES
        ('t-paused','ws','T001','piline:t1','g1','gv1','暂停任务','a1','blocked','paused'),
        ('t-run','ws','T002','piline:t2','g1','gv1','运行任务','a1','running',NULL);
      INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,parent_agent_instance_id,kind,is_task_owner,role,depth,seq,runtime_name,display_name,path,session_id,status,spawned_at,closed_at,session_key,model) VALUES
        ('ai-p1','ws','p1','t-paused','a1',NULL,'L1',1,'owner',1,0,'T001-lead','Lead','root','sess-p1','active',1000,NULL,'l1','zai/x'),
        ('ai-r1','ws','p2','t-run','a1',NULL,'L1',1,'owner',1,0,'T002-lead','Lead','root','sess-r1','active',2000,NULL,'l1','zai/x');
      UPDATE tasks SET l1_agent_instance_id='ai-p1' WHERE id='t-paused';
      UPDATE tasks SET l1_agent_instance_id='ai-r1' WHERE id='t-run';
      INSERT INTO agent_sessions (id,workspace_id,task_id,node_id,role,session_id,parent_session_id,agent_id,agent_instance_id,status,bound_at,updated_at) VALUES
        ('bp','ws','t-paused',NULL,'L1','sess-p1',NULL,'a1','ai-p1','active',500,5555),
        ('br','ws','t-run',NULL,'L1','sess-r1',NULL,'a1','ai-r1','active',600,6666);
    `);
    old.close();

    const opened = ensureDatabase(dbPath, { kind: 'workspace', schemaPath, migrationsDir: join(here, 'db/workspace'), workspaceId: 'ws', workspacePath: root });
    try {
      const db = opened.db;
      assert.equal(opened.schemaVersion, 31);
      assert.equal(db.prepare("SELECT status FROM tasks WHERE id='t-paused'").get().status, 'paused', '027 把 blocked+paused 升格为 paused');
      assert.equal(db.prepare("SELECT status FROM agent_sessions WHERE id='ai-p1'").get().status, 'idle', '暂停任务的旧 active 绑定迁移后是 idle（不可能在跑）');
      assert.equal(db.prepare("SELECT status FROM agent_sessions WHERE id='ai-r1'").get().status, 'running', '运行中任务的旧 active 绑定仍映射为 running');
      assert.equal(db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id='t-paused' AND status='running'").get().n, 0, '暂停任务不存在 running 会话行');
      assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK clean');
    } finally { opened.db.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
