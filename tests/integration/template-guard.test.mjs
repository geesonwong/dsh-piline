/* 全局即模板（v17 阶段 4）守卫：
   ① 建任务传全局工作流 id 被拒（shared:graph: 前缀 / 裸全局 id）——主断言在
      shared.test.mjs，这里补 task.start / task.run 两条启动入口的技能存在性校验；
   ② 指派候选：客户端选择器只列本工作区的 Agent/真人（源级守卫）；
   ③ 没有工作区 Agent 时的兜底不抓全局的（seed-guard.test.mjs 已测拒绝路径）；
   ④ 面板 action 接线：workflow.instantiate / agent.instantiate 走主机 action；
   ⑤ 产物里有限制相关文案（构建后的客户端 bundle 含模板提示）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';
import { readClientSource } from '../fixtures/client-source.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-template-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['s1'] }] } };
  const svc = newTestService(ctx, {});
  svc.state('s1');
  /* 宿主技能清单（ctx.skills）：默认只有 present-skill。 */
  let available = ['present-skill'];
  const listSkills = async () => available.map(name => ({ name, source: 'user-agents' }));
  svc.ctx.skills = { list: listSkills };
  return {
    root, svc,
    setAvailable: list => { available = list; },
    restoreCatalog: () => { svc.ctx.skills = { list: listSkills }; }, close: () => { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } } };
}

/* 一张已发布工作区图：n1 引用技能 skillName（发布时清单里必须已有它）。 */
async function publishGraphWithSkill(svc, skillName) {
  const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '技能校验图' } });
  const g = created.graphs.find(x => x.name === '技能校验图');
  const saved = svc.action({ sessionId: 's1', type: 'graph.save', payload: {
    versionId: g.versionId, name: g.name,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '做', skills: [skillName] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
  } });
  await svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: saved.graphs.find(x => x.id === g.id).versionId } });
  return g;
}

test('task.start（面板同步入口）拦缺技能并点名：发布时技能齐，启动前被拿走', async () => {
  const x = make();
  try {
    /* 发布时技能齐全（先过发布校验），之后从清单里拿走，再启动被拦。 */
    x.setAvailable(['missing-skill']);
    const g = await publishGraphWithSkill(x.svc, 'missing-skill');
    const s1 = x.svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: g.id, title: '缺技能任务', description: 'x' } });
    const t = s1.tasks.find(t => t.title === '缺技能任务');
    x.setAvailable([]);
    await assert.rejects(
      () => x.svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: t.id } }),
      error => { assert.match(error.message, /missing-skill/); assert.equal(error.code, 'skills/missing'); return true; },
      '面板同步启动与 piline_run 共用同一处存在性校验');
    assert.equal(x.svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(t.id).status, 'not_started', '缺技能不进入 running');
    /* 补齐技能后同一条入口可以启动。 */
    x.setAvailable(['missing-skill']);
    const s2 = await x.svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: t.id } });
    assert.equal(s2.tasks.find(t => t.id === t.id).status, 'running');
  } finally { x.close(); }
});

test('fail-closed：宿主技能服务缺失或 list() 抛错时，task.start / task.run 都被拒且消息含原因', async () => {
  const x = make();
  try {
    x.setAvailable(['present-skill']);
    const g = await publishGraphWithSkill(x.svc, 'present-skill');
    const s1 = x.svc.action({ sessionId: 's1', type: 'task.create', payload: { graphId: g.id, title: '清单故障任务', description: 'x' } });
    const t = s1.tasks.find(t => t.title === '清单故障任务');
    /* 技能服务整个缺失：启动不放行。 */
    x.svc.ctx.skills = undefined;
    await assert.rejects(
      () => x.svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: t.id } }),
      error => { assert.equal(error.code, 'skills/catalog-unavailable'); assert.match(error.message, /无法取得宿主 Skill 清单/); return true; });
    await assert.rejects(
      () => x.svc.runTask({ graphId: g.id, title: '清单故障 run', description: 'x' }, { id: 's1' }),
      error => { assert.equal(error.code, 'skills/catalog-unavailable'); assert.match(error.message, /宿主 Skill 服务缺失/); return true; });
    assert.equal(x.svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(t.id).status, 'not_started');
    /* list() 抛错：同样不放行，且原始原因保留在消息里。 */
    x.svc.ctx.skills = { list: async () => { throw new Error('catalog db locked'); } };
    await assert.rejects(
      () => x.svc.action({ sessionId: 's1', type: 'task.start', payload: { taskId: t.id } }),
      error => { assert.equal(error.code, 'skills/catalog-unavailable'); assert.match(error.message, /catalog db locked/); return true; },
      'list() 抛错时原始原因不吞掉');
  } finally { x.close(); }
});

test('发布也校验技能存在：工作区与全局模板缺技能都被拒；清单拿不到同样拒绝', async () => {
  const x = make();
  try {
    /* 工作区：节点引用缺失技能 → 拒绝发布并点名。 */
    const created = x.svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '发布校验图' } });
    const g = created.graphs.find(x2 => x2.name === '发布校验图');
    x.svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '做', skills: ['pub-missing'] },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    x.setAvailable(['pub-missing']);
    await x.svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } });
    assert.equal(x.svc.db.prepare('SELECT status FROM graph_versions WHERE id=?').get(g.versionId).status, 'published', '技能齐时发布通过');
    /* 再开一个草稿引用缺失技能：发布被拒。 */
    const d = await x.svc.action({ sessionId: 's1', type: 'graph.newDraft', payload: { graphId: g.id } });
    const draft = d.graphs.find(x2 => x2.id === g.id);
    x.svc.action({ sessionId: 's1', type: 'graph.save', payload: {
      versionId: draft.versionId, name: draft.name,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '做', skills: ['pub-gone'] },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    } });
    await assert.rejects(
      () => x.svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: draft.versionId } }),
      error => { assert.match(error.message, /pub-gone/); assert.match(error.message, /不能发布/); return true; },
      '缺技能拒绝发布并点名');
    assert.equal(x.svc.db.prepare('SELECT status FROM graph_versions WHERE id=?').get(draft.versionId).status, 'draft', '被拒后仍是草稿');
    /* 清单拿不到：同样拒绝发布（fail-closed）。 */
    x.svc.ctx.skills = undefined;
    await assert.rejects(
      () => x.svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: draft.versionId } }),
      error => { assert.equal(error.code, 'skills/catalog-unavailable'); assert.match(error.message, /无法取得宿主 Skill 清单/); return true; });
    /* 全局模板：缺技能拒绝发布（skills.list 不带 cwd）。 */
    x.restoreCatalog();
    x.setAvailable(['pub-missing']);
    x.svc.ensureGlobal();
    x.svc.global.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,owned_skills_json)
      VALUES ('tpl-lead','agent','tpl-lead','模板负责人','负责人','#123456','lead01','你是负责人','[]')`).run();
    x.svc.global.prepare(`INSERT INTO global_graphs (id,key,name,description) VALUES ('tpl-pub','tpl-pub','发布校验模板','x')`).run();
    x.svc.global.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id,published_by)
      VALUES ('tpl-pub-v1','tpl-pub',1,'draft','tpl-lead','test')`).run();
    const gnode = x.svc.global.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,skills_json,sort_order)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    gnode.run('tp-s', 'tpl-pub-v1', 'start', '开始', 'marker', 'start', 0, 0, '', '[]', 0);
    gnode.run('tp-n1', 'tpl-pub-v1', 'n1', '执行', 'agent', 'normal', 0, 100, '做', '["tpl-missing"]', 1);
    gnode.run('tp-e', 'tpl-pub-v1', 'end', '完成', 'marker', 'end', 0, 200, '', '[]', 2);
    x.svc.global.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
      VALUES ('tp-a1','tpl-pub-v1','n1','agent','agent','tpl-lead','{"name":"tpl-lead"}')`).run();
    x.svc.global.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('tp-e1','tpl-pub-v1','start','n1','flow')").run();
    x.svc.global.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('tp-e2','tpl-pub-v1','n1','end','flow')").run();
    await assert.rejects(
      () => x.svc.globalAction({ type: 'graph.publish', payload: { versionId: 'tpl-pub-v1' } }),
      error => { assert.match(error.message, /tpl-missing/); assert.match(error.message, /共享工作流不能发布/); return true; },
      '全局模板缺技能拒绝发布');
    assert.equal(x.svc.global.prepare('SELECT status FROM global_graph_versions WHERE id=?').get('tpl-pub-v1').status, 'draft');
    /* 清单齐 → 全局发布通过。 */
    x.setAvailable(['tpl-missing']);
    await x.svc.globalAction({ type: 'graph.publish', payload: { versionId: 'tpl-pub-v1' } });
    assert.equal(x.svc.global.prepare('SELECT status FROM global_graph_versions WHERE id=?').get('tpl-pub-v1').status, 'published');
  } finally { x.close(); }
});

test('task.run（piline_run 入口）拦缺技能；负责人自己的技能也计入', async () => {
  const x = make();
  try {
    /* 发布时清单里两个技能都在（含负责人的 lead-missing），发布后拿走 lead-missing。 */
    x.setAvailable(['present-skill', 'lead-missing']);
    const g = await publishGraphWithSkill(x.svc, 'present-skill');
    x.svc.db.prepare('INSERT OR IGNORE INTO agent_skills (id,agent_id,skill_key) VALUES (?, ?, ?)').run('tsk-guard-1', TEST_LEAD, 'lead-missing');
    /* 发布完成后从清单里拿走负责人的技能，再启动被拦。 */
    x.setAvailable(['present-skill']);
    await assert.rejects(
      () => x.svc.runTask({ graphId: g.id, title: '缺技能 run', description: 'x' }, { id: 's1' }),
      error => { assert.match(error.message, /lead-missing/); return true; });
    x.setAvailable(['present-skill', 'lead-missing']);
    const run = await x.svc.runTask({ graphId: g.id, title: '齐技能 run', description: 'x' }, { id: 's1' });
    assert.ok(run.taskId, '技能齐时 task.run 正常启动');
  } finally { x.close(); }
});

test('客户端源码：候选只列工作区项，复制走 instantiate，模板文案在产物里', async () => {
  const source = readClientSource();
  /* 指派候选与新建节点兜底都不抓全局 Agent（两处 pool）。 */
  const pools = [...source.matchAll(/const pool = \(agents \|\| \[\]\)\.filter\(\(a: any\) => !isShared\(a\.id\)/g)];
  assert.equal(pools.length, 2, 'AgentPicker 与 addNode 的候选池都排除全局条目');
  /* 建任务工作流候选只有本工作区分组，旧的全局分组已删。 */
  /* v0.2 模块化：弹框在 features/tasks/NewTaskDialog.tsx，判定改为 id 前缀 shared:（与 isShared 同一判据）。 */
  assert.match(source, /const own = (?:useMemo\(\(\) => )?\(published \|\| \[\]\)\.filter\(\(g: any\) => !String\(g\?\.id \|\| ''\)\.startsWith\('shared:'\)\)/);
  assert.ok(!source.includes('options(shared)'), '建任务弹框不再渲染全局工作流分组');
  /* 复制走 instantiate，旧的自动克隆 action 已删。 */
  assert.match(source, /'workflow\.instantiate'/);
  assert.match(source, /'agent\.instantiate'/);
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!code.includes("'graph.copyGlobal'") && !code.includes("'agent.copyGlobal'"), 'copyGlobal action 不再被客户端调用');
  /* 模板标记与说明文案。 */
  assert.match(source, /workflows\.templateTag/);
  assert.match(source, /workflows\.templateNote/);
  /* 构建产物里带限制文案（lib/ 被跟踪，改 src 必重建）。 */
  const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');
  assert.ok(bundle.includes('全局定义都是模板'), 'bundle 含模板说明文案');
  assert.ok(bundle.includes('先在一个项目工作区里打开 PiLine'), 'bundle 含无绑定工作区的提示');
  const hostBundle = readFileSync(new URL('../../lib/host/domain/agent.js', import.meta.url), 'utf8');
  assert.ok(hostBundle.includes('复制到工作区'), 'host 守卫拒绝文案在产物里');
});

test('面板 action 接线：workflow/agent.instantiate 返回 state + result', async () => {
  const x = make();
  try {
    x.svc.ensureGlobal();
    x.svc.global.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,owned_skills_json)
      VALUES ('tpl-lead','agent','tpl-lead','模板负责人','负责人','#123456','lead01','你是负责人','[]')`).run();
    x.svc.global.prepare(`INSERT INTO global_graphs (id,key,name,description) VALUES ('tpl-graph','tpl','模板流程','x')`).run();
    x.svc.global.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id,published_by)
      VALUES ('tpl-v1','tpl-graph',1,'draft','tpl-lead','test')`).run();
    const node = x.svc.global.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,owned_skills_json,sort_order)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    node.run('tpl-s', 'tpl-v1', 'start', '开始', 'marker', 'start', 0, 0, '', '[]', 0);
    node.run('tpl-n1', 'tpl-v1', 'n1', '执行', 'agent', 'normal', 0, 100, '做', '[]', 1);
    node.run('tpl-e', 'tpl-v1', 'end', '完成', 'marker', 'end', 0, 200, '', '[]', 2);
    x.svc.global.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
      VALUES ('tpl-a1','tpl-v1','n1','agent','l1_owner',NULL,'{}')`).run();
    x.svc.global.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('tpl-e1','tpl-v1','start','n1','flow')").run();
    x.svc.global.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('tpl-e2','tpl-v1','n1','end','flow')").run();
    x.svc.global.prepare("UPDATE global_graph_versions SET status='published', published_at=? WHERE id='tpl-v1'").run(Date.now());

    const r1 = await x.svc.action({ sessionId: 's1', type: 'workflow.instantiate', payload: { graphId: 'shared:graph:tpl-graph' } });
    assert.ok(r1.graphs, 'action 返回 state');
    assert.equal(r1.result.graphName, '模板流程（工作区副本）');
    assert.ok(r1.graphs.some(g => g.id === r1.result.graphId), '新副本进了 state');
    const copy = r1.graphs.find(g => g.id === r1.result.graphId);
    assert.equal(copy.defaultL1AgentId, r1.result.agents[0].agentId, '默认 L1 指向工作区副本');
    assert.ok(!/^(shared|clone):/.test(copy.defaultL1AgentId));

    const r2 = await x.svc.action({ sessionId: 's1', type: 'agent.instantiate', payload: { agentId: 'shared:agent:tpl-lead' } });
    assert.equal(r2.result.agentName, '模板负责人', 'agentName 用显示名');
    assert.ok(r2.agents.some(a => a.id === r2.result.agentId && !a.id.startsWith('shared:')), '副本进了 state.agents');
    assert.deepEqual(r2.result.skills, [], '没有归属技能时不写目录');
  } finally { x.close(); }
});
