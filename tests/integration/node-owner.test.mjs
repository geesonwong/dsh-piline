/* Owner cell of a task node: who it shows and which conversation it opens.
   Guards the 2026-12-11 fix for「头像错、点开错会话」on tasks started from a
   shared workflow. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';
import { readClientSource } from '../fixtures/client-source.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-owner-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['s1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('workflow.instantiate: nodes name the workspace copy, and the list resolves to it', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { sharedGraph: true });
  try {
    openDemo(svc, 's1');
    const shared = svc.state('s1').graphs.find(g => g.id === 'shared:graph:g-test-flow');
    const r = await svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: shared.id } });
    await svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: r.result.versionId } });
    const task = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: r.result.graphId, title: '模板任务', description: '验证头像归属' } }).tasks.find(t => t.title === '模板任务');
    const work = svc.state('s1').tasks.find(t => t.id === task.id).nodes.find(n => n.nodeRole === 'normal' && n.kind === 'agent');
    assert.ok(work.assigneeAgentId && !/^(shared|clone):/.test(work.assigneeAgentId), '节点指向工作区自己的 Agent 副本');
    /* The copy's own avatar travels on the node row, so the page never has to
     * invent one from the display name. */
    const copy = svc.db.prepare('SELECT avatar_seed, avatar_color FROM agents WHERE id=?').get(work.assigneeAgentId);
    assert.ok(copy.avatar_seed, '副本有头像种子');
    assert.equal(work.assigneeAvatarSeed, copy.avatar_seed);
    assert.equal(work.assigneeAvatarColor, copy.avatar_color);
    /* …and the agent list carries the workspace copy itself (a plain uuid row). */
    const entry = svc.state('s1').agents.find(a => a.id === work.assigneeAgentId);
    assert.ok(entry, '列表里有这个工作区 Agent 副本');
    assert.equal(entry.avatarSeed, copy.avatar_seed, '列表条目与副本头像一致');
  } finally { close(svc, root); }
});

test('a node opens a conversation only for work bound to it; a human node never does', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    openDemo(svc, 's1');
    const g = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '负责人会话图' } }).graphs.find(x => x.name === '负责人会话图');
    svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '负责人自己做的环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '做' },
        { key: 'n2', name: '人工验收', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss' },
        { key: 'n3', name: '开发环节', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: '做' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' }],
    } });
    svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } });
    const task = svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: g.id, title: '会话归属', description: '验证会话归属' } }).tasks.find(t => t.title === '会话归属');
    svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: task.id } });
    const rows = () => [svc.state('s1'), svc.scopedState(task.id)].map(s => s.tasks.find(t => t.id === task.id).nodes);
    const byKey = k => rows().map(r => r.find(n => n.templateKey === k));

    /* Creation pre-assigns the task owner's instance to the human node too; that
     * must not turn into a clickable conversation. */
    for (const n of byKey('n2')) {
      assert.equal(n.assigneeAgentInstanceId, null, 'v0.4 M2：真人节点不建实例');
      assert.equal(n.assigneeKind, 'human');
      assert.equal(n.assigneeSessionId, null, '真人节点没有可打开的 Agent 会话');
    }
    for (const n of byKey('n3')) assert.equal(n.assigneeSessionId, null, '未开始的环节没有可打开的会话');

    /* The owner's instance gets a session once it is really running… */
    const l1 = svc.db.prepare('SELECT id FROM agent_instances WHERE task_id=? AND is_task_owner=1').get(task.id);
    svc.db.prepare("UPDATE agent_instances SET session_id='sess-l1' WHERE id=?").run(l1.id);
    for (const n of byKey('n3')) assert.equal(n.assigneeSessionId, null, '实例有会话了，但没在干这个环节，仍然不指向它');
    svc.db.prepare("UPDATE nodes SET status='running', is_ready=0 WHERE task_id=? AND template_node_key='n1'").run(task.id);
    for (const n of byKey('n1')) assert.equal(n.assigneeSessionId, 'sess-l1', '正在由该实例执行的环节指向它的会话');
    for (const n of byKey('n2')) assert.equal(n.assigneeSessionId, null, '真人环节依旧没有会话');

    /* …and a session bound to a node stays openable after the work moved on. */
    const n3 = byKey('n3')[0];
    svc.db.prepare(`INSERT INTO agent_sessions (id,workspace_id,task_id,node_id,role,session_id,parent_session_id,agent_id,status,bound_at)
      VALUES ('bs1',?,?,?,'L2','sess-l2','sess-l1','test_dev','closed',1)`).run(svc.workspaceId, task.id, n3.id);
    for (const n of byKey('n3')) assert.equal(n.assigneeSessionId, 'sess-l2', '绑定过的环节保留它的会话');
  } finally { close(svc, root); }
});

test('client: agent lookup aliases a workspace copy to its shared entry, and no page rebuilds the map by hand', () => {
  const src = readClientSource();
  assert.match(src, /if \(String\(a\.id\)\.startsWith\('shared:agent:'\) && a\.sourceId\) m\.set\(`clone:agent:\$\{a\.sourceId\}`, a\);/, '副本 id 别名到共享条目');
  /* The id-keyed map is built in exactly one place (agentById); a second
   * hand-built one would silently lose the alias. */
  const handBuilt = src.match(/new Map\(\(Array\.isArray\(agents\) \? agents : \[\]\)\.map\(a => \[a\.id, a\]\)\)/g) || [];
  assert.equal(handBuilt.length, 1, '只有 agentById 这一处手工建 Agent 映射');
  assert.match(src, /function agentById\(agents(?::\s*any)?\) \{\s*const m = new Map\(\(Array\.isArray\(agents\) \? agents : \[\]\)\.map\(a => \[a\.id, a\]\)\);/, '那一处就是 agentById');
  assert.match(src, /const agents = state \? agentById\(state\.agents\) : new Map\(\);/, '任务页用带别名的映射');
});
