// 2026-12-10 缺陷修复验收：bind 会话身份三件事——
// ① 名字不许当会话 id 落库（bind/unknown-child 403，agent_sessions 零新增行）；
// ② 同一 Agent 第二次 bind 走复用（reused:true），不再为冗余 child 写 agent_sessions；
// ③ 预建 L2 实例 runtime_name 用可读 slug（克隆全局 Agent 的 shared-<uuid> 名不得出现）。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService, dshSpawnNameOf, instanceRoleToken } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-bind-id-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
  };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime(extra = {}) {
  let n = 0;
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        n += 1;
        return { childId: `l1-${n}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
      namesOf: () => undefined,
      ...extra,
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

function publishGraph(svc, name, nodes, edges) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes, edges } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

const sessionCount = (svc, taskId) =>
  svc.db.prepare('SELECT COUNT(*) AS n FROM agent_sessions WHERE task_id=?').get(taskId).n;

test('bind: 名字当 childSessionId 解析不出 → 403，agent_sessions 零新增', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, '名字拒绝流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n2', name: '施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '名字拒绝', description: '名字拒绝正文' }, { id: 'main-1' });
    passStartNode(svc, run.l1SessionId, run.taskId);
    const n2 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n2'").get(run.taskId);
    const before = sessionCount(svc, run.taskId);
    await assert.rejects(
      () => svc.bindL2(run.l1SessionId, { childSessionId: 'luna-t002', nodeId: n2.id, agentId: 'test_dev' }, { id: run.l1SessionId }),
      e => e.code === 'bind/unknown-child' && e.status === 403 && /不是名字/.test(e.message),
      'a NAME must be refused with bind/unknown-child 403',
    );
    assert.equal(sessionCount(svc, run.taskId), before, 'no agent_sessions row written for a name');
    /* 历史库里被当 id 存过的名字行，也不能再当「已知」放行。 */
    svc.db.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,session_id,parent_session_id,status,runtime_name,is_task_owner) VALUES ('hist', 'ws-1', ?, 'hist-key', 'L2', 'luna-t002-r2', ?, 'idle', 'hist-rt', 0)").run(run.taskId, run.l1SessionId);
    const withHist = sessionCount(svc, run.taskId);
    await assert.rejects(
      () => svc.bindL2(run.l1SessionId, { childSessionId: 'luna-t002-r2', nodeId: n2.id, agentId: 'test_dev' }, { id: run.l1SessionId }),
      e => e.code === 'bind/unknown-child' && e.status === 403,
      'a legacy name row must not make the name resolvable',
    );
    assert.equal(sessionCount(svc, run.taskId), withHist);
  } finally { close(svc, root); }
});

test('bind: 同一 Agent 第二次 bind → reused:true 且 agent_sessions 行数不增', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, '复用流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'n2', name: '施工甲', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'p' },
      { key: 'n3', name: '施工乙', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '复用', description: '复用正文' }, { id: 'main-1' });
    passStartNode(svc, run.l1SessionId, run.taskId);
    svc.onSubagentStart({ id: 'child-uuid-1', parentSessionId: run.l1SessionId });
    const nodeOf = key => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, key);
    const first = await svc.bindL2(run.l1SessionId, { childSessionId: 'child-uuid-1', nodeId: nodeOf('n2').id, agentId: 'test_dev' });
    assert.ok(!first.reused, 'first bind is not a reuse');
    const afterFirst = sessionCount(svc, run.taskId);
    /* 真实运行时里，冗余派生的第二个 child 会经 onSubagentStart 钩子进入运行时上报。 */
    svc.onSubagentStart({ id: 'child-uuid-2', parentSessionId: run.l1SessionId });
    const second = await svc.bindL2(run.l1SessionId, { childSessionId: 'child-uuid-2', nodeId: nodeOf('n3').id, agentId: 'test_dev' });
    assert.equal(second.reused, true, 'second bind reports reuse');
    assert.ok(second.reusedSessionId, 'reuse carries the surviving session id');
    assert.equal(second.reusedSessionId, 'child-uuid-1');
    /* bindL2 不再为冗余 child 走 bindTaskSession：child-uuid-2 在库里只应有
       运行时钩子写入的那一行，不得出现第二条绑定行。 */
    assert.equal(svc.db.prepare("SELECT COUNT(*) AS n FROM agent_sessions WHERE task_id=? AND session_id='child-uuid-2'").get(run.taskId).n, 1,
      'redundant child gets exactly the runtime-hook row, no bind row');
    const inst = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND agent_id='test_dev'").get(run.taskId);
    assert.equal(inst.session_id, 'child-uuid-1', 'instance session untouched by reuse');
    /* 复用会话被重指到新节点：新节点通过 assignee_session_id 指向复用的会话行（v0.4 M4 无 node_id 绑定列）。 */
    const reusedRow = svc.db.prepare("SELECT id FROM agent_sessions WHERE task_id=? AND session_id='child-uuid-1'").get(run.taskId);
    assert.equal(nodeOf('n3').assignee_session_id, reusedRow.id, 'reused session re-pointed to the new node');
  } finally { close(svc, root); }
});

test('实例命名（2026-12-10）：L1＝任务号-标题，L2＝Agent 名，id＝任务号-角色，派生名以字母开头', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  svc.ensure('main-1'); /* 初始化 workspace DB，后面直接插 agents 行 */
  try {
    /* 克隆的全局 Agent：内部名形如 shared-<uuid>，display_name 可读。 */
    const cloneId = 'cloned-agent-1';
    svc.db.prepare(`INSERT INTO agents (id,workspace_id,kind,name,display_name,base_prompt)
      VALUES (?, 'ws-1', 'agent', 'shared-2f35b399-1c7d-4e43-bccb-86cbf41f23f9', 'Luna 施工（Dev）', 'p')`).run(cloneId);
    const graph = publishGraph(svc, '克隆名流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n2', name: '施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: cloneId, prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '克隆名', description: '克隆名正文' }, { id: 'main-1' });
    const inst = svc.db.prepare('SELECT runtime_name, display_name FROM agent_sessions WHERE task_id=? AND agent_id=?').get(run.taskId, cloneId);
    assert.ok(inst, 'prebuilt L2 instance exists');
    assert.ok(!/shared-/.test(inst.runtime_name), `runtime_name has no shared-: ${inst.runtime_name}`);
    assert.ok(!/clone:/.test(inst.runtime_name), 'runtime_name has no clone:');
    assert.equal(inst.runtime_name, 'T001-dev', 'id = T + task number + role token');
    assert.equal(inst.display_name, 'Luna 施工（Dev）', 'L2 display name is the Agent name');
    const l1 = svc.db.prepare('SELECT runtime_name, display_name FROM agent_sessions WHERE task_id=? AND role=?').get(run.taskId, 'L1');
    /* 夹具 Agent test_lead（role「测试负责人」无 ASCII/中文映射）→ 角色令牌取名字；
       v0.3.0 M1 后名字是 slug（下划线），asciiToken 会去掉下划线得 testlead。 */
    assert.equal(l1.runtime_name, 'T001-testlead', 'L1 id uses its own role');
    assert.equal(l1.display_name, '001-克隆名', 'L1 display name = task number + title');
    assert.equal(dshSpawnNameOf(inst.runtime_name), 't001-dev', 'spawn name starts with a letter');
    assert.equal(instanceRoleToken({ display_name: 'Neo（Aud）' }), 'aud');
    assert.equal(instanceRoleToken({ name: 'pm' }), 'pm');
    assert.equal(instanceRoleToken({ role: '产品策划·PM' }), 'agent', 'Agent role column is gone; instance token never reads role');
  } finally { close(svc, root); }
});
