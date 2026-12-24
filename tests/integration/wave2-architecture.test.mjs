// Wave 2 architecture acceptance tests:
//   1. Multi-workspace concurrency isolation across async awaits (zero cross-DB pollution)
//   2. state() batch query count guard (15 tasks x 4 nodes -> <= 28 SQL prepares)
//   3. Diff-based draft save (preserves node.id & omitted ownedSkills) + optimistic lock (409 graph/conflict)
//   4. Template lineage (origin_template_*) + deleteAgent full 5-table reference guard
//   5. Skill frontmatter-name lookup when dir name differs + zero raw SQL in tools.ts + piline_task_get nodeId filter

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { discoverWorkspaceSkills, findWorkspaceSkillDir, readWorkspaceSkill, removeWorkspaceSkill } from '../../lib/host/domain/skills-config.js';
import { newTestService, TEST_LEAD, TEST_DEV, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';

const ROOT = new URL('../..', import.meta.url).pathname;

function publishSampleGraph(svc, sessionId, name = '并发测试图') {
  const created = svc.action({ sessionId, type: 'graph.create', payload: { name } });
  const g = created.graphs.find(x => x.name === name);
  svc.action({
    sessionId, type: 'graph.save',
    payload: {
      versionId: g.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '设计', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '写方案' },
        { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '写代码' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [
        { fromKey: 'start', toKey: 'n1' },
        { fromKey: 'n1', toKey: 'n2' },
        { fromKey: 'n2', toKey: 'end' },
      ],
    },
  });
  svc.action({ sessionId, type: 'graph.publish', payload: { versionId: g.versionId } });
  return g;
}

test('1. Multi-workspace concurrency: interleaved B writes during A awaits never cross-contaminate DBs', async () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-w2-conc-'));
  const wsA = join(root, 'wsA');
  const wsB = join(root, 'wsB');
  mkdirSync(wsA, { recursive: true });
  mkdirSync(wsB, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: {
      list: () => [
        { id: 'ws-a', path: wsA, sessionIds: ['main-a'] },
        { id: 'ws-b', path: wsB, sessionIds: ['main-b'] },
      ],
    },
  };
  const svc = newTestService(ctx, {});

  let releaseActivationA;
  const activationGateA = new Promise(resolve => { releaseActivationA = resolve; });
  /* v0.4.0：L1 是顶层会话，A 的挂起点在「新建会话」（create）而不是 startActivation。 */
  let createdCwd = null;
  svc.attachRuntime(withTopLevelSessions({
    sessionController: {
      /* 每次新建会话都带着自己工作区的目录：A 的请求在挂起期间不受 B 之后的请求影响。 */
      create: async req => { if (req.workspaceId === 'ws-a') await activationGateA; createdCwd = req.workspaceId === 'ws-a' ? wsA : wsB; return { sessionId: 'l1-pending' }; },
    },
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        return { childId: `l1-${createdCwd === wsA ? 'a' : 'b'}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'ok',
      rootOf: () => ({ id: 'main-a' }),
      listDescendants: async rootId => (rootId === 'main-a' ? [{ id: 'child-a', parentId: 'main-a', depth: 1 }] : [{ id: 'child-b', parentId: 'main-b', depth: 1 }]),
    },
    agents: { get: id => ({ id }) },
  }));

  try {
    const gA = publishSampleGraph(svc, 'main-a', '图A');
    const dbA = svc.storeManager.getStore(wsA).db;
    const gB = publishSampleGraph(svc, 'main-b', '图B');
    const dbB = svc.storeManager.getStore(wsB).db;

    // Kick off runTask on A (suspends inside session create)
    const runAPromise = svc.runTask({ graphId: gA.id, title: 'A并发任务', description: 'A正文' }, { id: 'main-a' });
    await new Promise(r => setTimeout(r, 15));

    // Interleave full task creation + run on workspace B (switches svc._lastCtx to B)
    const runB = await svc.runTask({ graphId: gB.id, title: 'B穿插任务', description: 'B正文' }, { id: 'main-b' });
    assert.equal(svc.db, dbB, 'latest resolved store is B while A is suspended');

    // Resume A: its post-await L1 binding & dispatch MUST land exclusively in dbA
    releaseActivationA();
    const runA = await runAPromise;
    assert.equal(runA.l1SessionId, 'l1-a');
    assert.equal(dbA.prepare("SELECT session_id FROM agent_sessions WHERE session_id='l1-a'").get()?.session_id, 'l1-a', 'l1-a bound in dbA');
    assert.equal(dbB.prepare("SELECT session_id FROM agent_sessions WHERE session_id='l1-a'").get(), undefined, 'l1-a NOT leaked into dbB');
    assert.equal(dbA.prepare('SELECT count(*) n FROM tasks WHERE title=?').get('A并发任务').n, 1);
    assert.equal(dbB.prepare('SELECT count(*) n FROM tasks WHERE title=?').get('A并发任务').n, 0);
    assert.equal(dbB.prepare('SELECT count(*) n FROM tasks WHERE title=?').get('B穿插任务').n, 1);

    // v0.4.0：askUser 立即返回（不再挂起）；登记后 B 的写入穿插，答案必须只落 dbA
    const askA = svc.askUser('l1-a', { question: 'A要确认吗？', options: ['A-Choice', 'Other'] });
    assert.equal(askA.pending, true);
    svc.action({ sessionId: 'main-b', type: 'workspace.prompt.save', payload: { prompt: 'B提示词' } });
    assert.equal(svc.db, dbB, 'active cursor moved to B after A askUser');
    const answered = svc.action({ sessionId: 'main-a', type: 'ask.batchAnswer', payload: { batchId: askA.batchId, answers: [{ messageId: askA.messageId, selected: ['A-Choice'] }] } });
    assert.equal(answered.result.ok, true);
    assert.equal(dbA.prepare('SELECT status, reply_text answer FROM task_requests WHERE kind=\'ask\' AND id=?').get(askA.messageId)?.answer, 'A-Choice', 'answer written to dbA');
    assert.equal(dbB.prepare('SELECT count(*) n FROM task_requests WHERE kind=\'ask\'').get().n, 0, 'zero asks leaked into dbB');
    assert.equal(runB.l1SessionId, 'l1-b');
  } finally {
    svc.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('2. state() batch query count guard: 15 tasks x 4 nodes stays <= 28 SQL prepares', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-w2-n1-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
  };
  const svc = newTestService(ctx, {});
  try {
    const g = publishSampleGraph(svc, 'main-1', '批量图');
    for (let i = 1; i <= 15; i++) {
      svc.createTaskRow({ graphId: g.id, title: `任务 ${i}`, description: `批量测试正文 ${i}` });
    }
    const db = svc.storeManager.getStore(ws).db;
    const origPrepare = db.prepare.bind(db);
    let prepares = 0;
    db.prepare = (sql, ...rest) => {
      prepares += 1;
      return origPrepare(sql, ...rest);
    };
    const st = svc.state('main-1');
    db.prepare = origPrepare;

    assert.equal(st.tasks.length, 15, 'all 15 tasks hydrated');
    for (const t of st.tasks) assert.equal(t.nodes.length, 4, 'every task has all 4 nodes');
    assert.ok(prepares <= 28, `expected <= 28 SQL prepares for 15 tasks x 4 nodes, got ${prepares}`);
  } finally {
    svc.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('3. Draft diff save preserves node.id & omitted ownedSkills + optimistic lock returns 409 graph/conflict', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-w2-diff-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
  };
  const svc = newTestService(ctx, {});
  try {
    const g0 = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '差量草稿图' } })
      .graphs.find(x => x.name === '差量草稿图');
    svc.action({
      sessionId: 'main-1', type: 'graph.save',
      payload: {
        versionId: g0.versionId,
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'n1', name: '步骤一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '初版', ownedSkills: [{ name: 'keep-me-skill' }] },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      },
    });
    const before = svc.db.prepare("SELECT id, owned_skills_json FROM graph_nodes WHERE graph_version_id=? AND key='n1'").get(g0.versionId);
    const rev1 = svc.db.prepare('SELECT draft_revision FROM graph_versions WHERE id=?').get(g0.versionId).draft_revision;
    assert.equal(rev1, 2, 'first save bumped draft_revision 1 -> 2');

    // Second save: update n1 prompt WITHOUT passing ownedSkills, add n2, pass matching expectedDraftRevision
    svc.action({
      sessionId: 'main-1', type: 'graph.save',
      payload: {
        versionId: g0.versionId,
        expectedDraftRevision: rev1,
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'n1', name: '步骤一（改）', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '二版' },
          { key: 'n2', name: '步骤二', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '新增' },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
      },
    });
    const after = svc.db.prepare("SELECT id, prompt, owned_skills_json FROM graph_nodes WHERE graph_version_id=? AND key='n1'").get(g0.versionId);
    const rev2 = svc.db.prepare('SELECT draft_revision FROM graph_versions WHERE id=?').get(g0.versionId).draft_revision;
    assert.equal(after.id, before.id, 'existing node kept its original id across diff save');
    assert.equal(after.prompt, '二版');
    assert.equal(after.owned_skills_json, before.owned_skills_json, 'omitted ownedSkills preserved existing value');
    assert.equal(rev2, 3, 'second save bumped draft_revision 2 -> 3');

    // Stale expectedDraftRevision must throw 409 graph/conflict
    assert.throws(
      () => svc.action({
        sessionId: 'main-1', type: 'graph.save',
        payload: { versionId: g0.versionId, expectedDraftRevision: rev1, name: '过期写' },
      }),
      e => e.code === 'graph/conflict' && e.status === 409,
      'stale expectedDraftRevision rejected with 409 graph/conflict',
    );
  } finally {
    svc.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('4. Template lineage persisted on instantiate + deleteAgent blocks agents referenced only by task nodes/instances', async () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-w2-lineage-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  mkdirSync(join(root, '.git'));
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
  };
  const svc = newTestService(ctx, {}, { sharedGraph: true });
  try {
    svc.state('main-1');
    const inst = await svc.instantiateWorkflow('shared:graph:g-test-flow', 'main-1');
    const gRow = svc.db.prepare('SELECT origin_template_id, origin_template_version, origin_synced_at FROM graphs WHERE id=?').get(inst.graphId);
    assert.equal(gRow.origin_template_id, 'g-test-flow');
    assert.equal(gRow.origin_template_version, 1);
    assert.ok(gRow.origin_synced_at > 0);
    for (const a of inst.agents) {
      const aRow = svc.db.prepare('SELECT origin_template_id, origin_synced_at FROM agents WHERE id=?').get(a.agentId);
      assert.equal(aRow.origin_template_id, a.templateId);
      assert.ok(aRow.origin_synced_at > 0);
    }

    // Create an extra agent referenced ONLY by a runtime task node (not in any graph_versions/node_assignments/tasks.l1_agent_id)
    const st = svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: 'runtime_only_agent' } });
    const rtAgent = st.agents.find(a => a.name === 'runtime_only_agent');
    const g = publishSampleGraph(svc, 'main-1', '引用守卫图');
    const task = svc.createTaskRow({ graphId: g.id, title: '引用任务', description: '校验删除拦截' });
    const n1 = svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='n1'").get(task.id);
    svc.db.prepare('UPDATE nodes SET assignee_agent_id=? WHERE id=?').run(rtAgent.id, n1.id);

    assert.throws(
      () => svc.action({ sessionId: 'main-1', type: 'agent.delete', payload: { agentId: rtAgent.id, confirm: true } }),
      e => e.code === 'agent/in-use' && e.status === 409,
      'deleteAgent refuses agent referenced only by runtime nodes.assignee_agent_id',
    );
    assert.equal(svc.db.prepare('SELECT deleted_at FROM agents WHERE id=?').get(rtAgent.id).deleted_at, null);
  } finally {
    svc.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('5. Skill frontmatter-name lookup when dir differs + zero .prepare( in tools.ts + piline_task_get nodeId filter', async () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-w2-skill-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  mkdirSync(join(root, '.git'));
  const aliasDir = join(ws, '.agents', 'skills', 'dir-alias-folder');
  mkdirSync(aliasDir, { recursive: true });
  writeFileSync(join(aliasDir, 'SKILL.md'), '---\nname: canonical-fm-skill\ndescription: Frontmatter name differs from folder\n---\n# Body\n');

  // Direct filesystem helpers find, read, and remove by frontmatter name (not folder name)
  const listed = discoverWorkspaceSkills(ws);
  assert.ok(listed.some(s => s.name === 'canonical-fm-skill' && s.path === aliasDir));
  assert.equal(findWorkspaceSkillDir(ws, 'canonical-fm-skill'), aliasDir);
  const loaded = readWorkspaceSkill(ws, 'canonical-fm-skill');
  assert.equal(loaded.name, 'canonical-fm-skill');
  assert.ok(loaded.files['SKILL.md'].includes('# Body'));

  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
  };
  const svc = newTestService(ctx, {});
  try {
    svc.state('main-1');
    // skill.read(source='B') hits frontmatter name without 404
    const readRes = svc.action({ sessionId: 'main-1', type: 'skill.read', payload: { name: 'canonical-fm-skill', source: 'B' } });
    assert.equal(readRes.name, 'canonical-fm-skill');
    assert.equal(readRes.path, aliasDir);

    // skill.delete removes the mismatched folder cleanly
    const delRes = svc.action({ sessionId: 'main-1', type: 'skill.delete', payload: { name: 'canonical-fm-skill' } });
    assert.equal(delRes.deleted, 'canonical-fm-skill');
    assert.equal(existsSync(aliasDir), false);

    // Static guard: zero raw SQL `.prepare(` in tools.ts / transport/tools.ts
    for (const rel of ['src/host/tools.ts', 'src/host/transport/tools.ts']) {
      const src = readFileSync(join(ROOT, rel), 'utf8');
      assert.equal(src.includes('.prepare('), false, `${rel} must contain zero raw SQL .prepare(`);
    }

    // piline_task_get honors optional nodeId filter
    const g = publishSampleGraph(svc, 'main-1', '过滤图');
    const task = svc.createTaskRow({ graphId: g.id, title: '过滤任务', description: '测试 nodeId 过滤' });
    const allNodes = svc.db.prepare('SELECT id FROM nodes WHERE task_id=?').all(task.id);
    svc.bindTaskSession({ taskId: task.id, role: 'L1', sessionId: 'l1-filter', agentId: TEST_LEAD });
    const full = svc.getTaskForAgent('l1-filter', {});
    assert.equal(full.nodes.length, allNodes.length);
    const single = svc.getTaskForAgent('l1-filter', { nodeId: allNodes[0].id });
    assert.equal(single.nodes.length, 1);
    assert.equal(single.nodes[0].id, allNodes[0].id);
  } finally {
    svc.close();
    rmSync(root, { recursive: true, force: true });
  }
});
