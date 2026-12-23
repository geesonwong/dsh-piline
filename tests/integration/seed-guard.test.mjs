/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「seed-guard」。
   种子清理守卫（2026-12-11 Geeson 拍板：首发前清掉旧看板体系的种子；
   2026-12-12 v20 起全局库去真人，全局种子为空）。
   ① 种子文本：两库种子不得出现旧体系的词；工作区 Agent 只有真人 Boss，全局种子零行。
   ② v1 单库原型文件已删除。
   ③ 默认负责人兜底：取本工作区第一个可用 Agent（全局 Agent 是模板，不进兜底）；
      一个都没有时，建工作流 / 建任务报中文错误（提示先复制模板），不静默塞名字。
   反向探针：往种子副本里塞回一行旧 Agent 或旧图，①必须红（见最后一个用例）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { newTestService, TEST_LEAD, TEST_DEV, seedTestAgents } from '../fixtures/seed-fixture.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const DB = join(ROOT, 'db');
const SEEDS = { global: join(DB, 'global/seed.sql'), workspace: join(DB, 'workspace/seed.sql') };
/* 旧体系禁词。只查种子文件本体（注释也算），大小写不敏感。 */
const BANNED = ['auditor', 'architect', 'developer', 'designer', 'researcher', '卡负责人', '拆图', '派工', 'shared-dev', '共享研发流程'];

const stripComments = sql => sql.split('\n').filter(line => !line.trim().startsWith('--')).join('\n');

/* 供守卫与反向探针共用的种子判据：返回违规说明数组，空数组＝通过。
   emptySeed=true（全局库，v20 起）：不允许出现任何 Agent 数据行。 */
function seedViolations(sql, { emptySeed = false } = {}) {
  const body = stripComments(sql);
  const lower = body.toLowerCase();
  const problems = BANNED.filter(word => lower.includes(word.toLowerCase())).map(word => `出现旧体系的词「${word}」`);
  const inserts = body.match(/INSERT\s+OR\s+IGNORE\s+INTO\s+(\w+)/gi) || [];
  const tables = inserts.map(s => s.split(/\s+/).pop().toLowerCase());
  if (tables.some(t => t !== 'global_agents' && t !== 'agents')) problems.push(`种子只允许写 Agent 表，实际写了：${tables.join(', ')}`);
  /* 数据行有三种合法写法：VALUES (…) 元组；SELECT … , workspace_id …（工作区库）；
     SELECT … 不带 workspace_id（全局库，2026-12-11 起带「已有真人则不插入」的条件）。
     条件子句里的 SELECT 1 / SELECT * 不以引号开头，不会被数成数据行。 */
  const rows = [...(body.match(/\(\s*'[^']*'\s*,\s*(?:workspace_id\s*,\s*)?'[^']*'/g) || []),
    ...(body.match(/SELECT\s+'[^']*'\s*,\s*(?:workspace_id\s*,\s*)?'[^']*'/g) || [])];
  if (emptySeed) {
    if (rows.length !== 0) problems.push(`全局种子不允许出现 Agent 行，实际 ${rows.length} 行`);
  } else {
    if (rows.length !== 1) problems.push(`Agent 行应恰好 1 行，实际 ${rows.length} 行`);
    const boss = /(?:\(\s*|\bSELECT\s+)'Boss'\s*,\s*(?:workspace_id\s*,\s*)?'human'/i;
    if (!boss.test(body)) problems.push('Agent 行不是真人 Boss');
  }
  return problems;
}

test('种子文件里不出现旧体系的词；工作区种子只有真人 Boss，全局种子（v20）为空', () => {
  for (const [name, path] of Object.entries(SEEDS)) {
    const sql = readFileSync(path, 'utf8');
    assert.deepEqual(seedViolations(sql, { emptySeed: name === 'global' }), [], `${name} seed is clean`);
  }
});

test('反向探针：种子副本里塞回一行旧 Agent 或一张旧图，守卫必须红', () => {
  const clean = readFileSync(SEEDS.workspace, 'utf8');
  assert.deepEqual(seedViolations(clean), []);
  const withOldAgent = clean + "\nINSERT OR IGNORE INTO agents (id,workspace_id,kind,name,avatar_seed) SELECT 'auditor', workspace_id, 'agent', 'auditor', 'a1' FROM workspace_meta WHERE id = 1;\n";
  const agentProblems = seedViolations(withOldAgent);
  assert.ok(agentProblems.some(p => p.includes('auditor')), '旧 Agent 名被抓到');
  assert.ok(agentProblems.some(p => p.includes('恰好 1 行')), '行数超了被抓到');
  const withGraph = readFileSync(SEEDS.global, 'utf8') + "\nINSERT OR IGNORE INTO global_graphs (id,key,name) VALUES ('g-shared-dev','shared-dev','共享研发流程');\n";
  const graphProblems = seedViolations(withGraph);
  assert.ok(graphProblems.some(p => p.includes('global_graphs')), '种子写图被抓到');
  assert.ok(graphProblems.some(p => p.includes('共享研发流程')), '旧流程名被抓到');
  const humanSwapped = clean.replace("'human'", "'agent'");
  assert.ok(seedViolations(humanSwapped).some(p => p.includes('不是真人 Boss')), 'Boss 被改成机器 Agent 会被抓到');
  /* v20 反向探针：全局种子塞回一行真人必须被抓到。 */
  const globalHumanBack = readFileSync(SEEDS.global, 'utf8') + "\nINSERT OR IGNORE INTO global_agents (id,kind,name,display_name) VALUES ('Boss','human','human','Boss');\n";
  assert.ok(seedViolations(globalHumanBack, { emptySeed: true }).some(p => p.includes('实际 1 行')), '全局种子塞回真人被抓到');
});

test('种子落库后：全局库零 Agent（v20 去真人）、没有任何图；工作区库只有真人 Boss', () => {
  const gdb = new DatabaseSync(':memory:');
  gdb.exec('PRAGMA foreign_keys=ON');
  gdb.exec(readFileSync(join(DB, 'global/schema.sql'), 'utf8'));
  gdb.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,18,?,?)').run('guard', '0.9.0');
  gdb.exec(readFileSync(SEEDS.global, 'utf8'));
  /* 算式（v20）：全局 Agent 0 行；图 0；版本 0；节点 0；指派 0；边 0。 */
  assert.deepEqual(gdb.prepare('SELECT id, kind FROM global_agents').all().map(r => [r.id, r.kind]), []);
  assert.equal(gdb.prepare("SELECT count(*) n FROM global_agents WHERE kind='agent'").get().n, 0);
  assert.equal(gdb.prepare('SELECT count(*) n FROM global_graphs').get().n, 0);
  assert.equal(gdb.prepare('SELECT count(*) n FROM global_graph_versions').get().n, 0);
  assert.equal(gdb.prepare('SELECT count(*) n FROM global_graph_nodes').get().n, 0);
  assert.equal(gdb.prepare('SELECT count(*) n FROM global_node_assignments').get().n, 0);
  assert.equal(gdb.prepare('SELECT count(*) n FROM global_graph_edges').get().n, 0);
  gdb.close();

  const wdb = new DatabaseSync(':memory:');
  wdb.exec('PRAGMA foreign_keys=ON');
  wdb.exec(readFileSync(join(DB, 'workspace/schema.sql'), 'utf8'));
  wdb.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,2,?,?,1)').run('ws', '/tmp/guard');
  wdb.exec(readFileSync(SEEDS.workspace, 'utf8'));
  /* 算式：工作区 Agent 1 行＝Boss；机器 Agent 0。 */
  assert.deepEqual(wdb.prepare('SELECT id, kind FROM agents').all().map(r => [r.id, r.kind]), [['Boss', 'human']]);
  assert.equal(wdb.prepare("SELECT count(*) n FROM agents WHERE kind='agent'").get().n, 0);
  wdb.close();
});

test('v1 单库原型（db/schema.sql、db/seed.sql、db/apply.mjs）已删除', () => {
  for (const f of ['schema.sql', 'seed.sql', 'apply.mjs']) {
    assert.equal(existsSync(join(DB, f)), false, `db/${f} 已删除`);
  }
  assert.equal(existsSync(join(DB, 'global/schema.sql')), true, '现行两库 schema 仍在');
  assert.equal(existsSync(join(DB, 'workspace/schema.sql')), true, '现行两库 schema 仍在');
});

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-seed-guard-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

const defaultL1Of = (svc, name) => svc.db.prepare('SELECT default_l1_agent_id d FROM graph_versions WHERE graph_id=?').get(
  svc.state('main-1').graphs.find(g => g.name === name).id).d;

test('默认负责人兜底：本工作区自己的 Agent 优先于全局共享的', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.action({ type: 'graph.create', payload: { name: '本地优先' } });
    assert.equal(defaultL1Of(svc, '本地优先'), TEST_LEAD, '取本工作区第一个机器 Agent，不去克隆全局的');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE id LIKE 'clone:agent:%'").get().n, 0, '本工作区有 Agent 时不产生克隆件');
  } finally { close(svc, root); }
});

test('默认负责人兜底：本工作区一个机器 Agent 都没有时，不再回落全局模板（拒绝并提示先复制）', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [] });
  try {
    svc.ensureGlobal();
    const shared = svc.global.prepare("SELECT id, name FROM global_agents WHERE deleted_at IS NULL AND kind='agent' ORDER BY created_at, rowid").get();
    assert.ok(shared, '全局库有共享机器 Agent（内置示例的 pilot）');
    svc.ensure('main-1');
    /* 全局即模板（阶段 4）：没有工作区 Agent 时不再克隆全局的，直接报错并提示先复制。 */
    assert.throws(() => svc.action({ type: 'graph.create', payload: { name: '回落共享' } }), /复制到工作区/);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE id LIKE 'clone:agent:%'").get().n, 0, '不再产生克隆件');
  } finally { close(svc, root); }
});

test('一个可用 Agent 都没有：新建工作流报中文错误，提示先建 Agent，且不落任何行', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [] });
  try {
    svc.ensure('main-1');
    svc.global.prepare("UPDATE global_agents SET deleted_at=1 WHERE kind='agent'").run();
    assert.throws(() => svc.action({ type: 'graph.create', payload: { name: '没有负责人' } }),
      e => e.code === 'agent/none-available' && e.status === 400 && /没有可用的 Agent/.test(e.message) && /先.*Agent/.test(e.message),
      'graph.create reports a clear Chinese error');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM graphs WHERE name='没有负责人'").get().n, 0, '工作流没有半截落库');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM graph_versions').get().n, 0, '版本没有半截落库');
  } finally { close(svc, root); }
});

test('建任务：工作流默认负责人已失效时回落到下一个可用 Agent；一个都没有时报中文错误', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const g = svc.action({ type: 'graph.create', payload: { name: '负责人失效' } }).graphs.find(x => x.name === '负责人失效');
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
      nodes: [{ key: 'start', name: '开始', nodeRole: 'start' }, { key: 'end', name: '完成', nodeRole: 'end' }],
      edges: [{ fromKey: 'start', toKey: 'end' }] } });
    svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
    /* 默认负责人 test_lead 被删：任务回落到仍可用的 test_dev。 */
    svc.db.prepare('UPDATE agents SET deleted_at=1 WHERE id=?').run(TEST_LEAD);
    const t = svc.action({ type: 'task.create', payload: { graphId: g.id, title: '回落', description: '默认负责人失效后的任务' } }).tasks[0];
    assert.equal(t.l1AgentId, TEST_DEV, 'task falls back to the next available agent');
    assert.equal(svc.db.prepare('SELECT agent_id FROM agent_sessions WHERE task_id=? AND role=?').get(t.id, 'L1').agent_id, TEST_DEV, 'L1 实例指向同一个回落 Agent');

    /* test_dev 也删了：再建任务必须报错，任务号与任务行都不动。 */
    svc.db.prepare('UPDATE agents SET deleted_at=1 WHERE id=?').run(TEST_DEV);
    svc.global.prepare("UPDATE global_agents SET deleted_at=1 WHERE kind='agent'").run();
    const before = svc.db.prepare('SELECT count(*) n FROM tasks').get().n;
    const seq = svc.db.prepare('SELECT next_task_seq FROM workspace_meta WHERE id=1').get().next_task_seq;
    assert.throws(() => svc.action({ type: 'task.create', payload: { graphId: g.id, title: '没人负责', description: '一个 Agent 都没有' } }),
      e => e.code === 'agent/none-available' && e.status === 400 && /没有可用的 Agent/.test(e.message) && /先.*Agent/.test(e.message),
      'task.create reports a clear Chinese error');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM tasks').get().n, before, '任务没有半截落库');
    assert.equal(svc.db.prepare('SELECT next_task_seq FROM workspace_meta WHERE id=1').get().next_task_seq, seq, '事务回滚，任务号没有被消耗');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM agent_sessions WHERE task_id NOT IN (SELECT id FROM tasks)').get().n, 0, '没有孤儿实例');
  } finally { close(svc, root); }
});

test('全局库一个共享 Agent 都没有：新建共享工作流报中文错误', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensureGlobal();
    svc.global.prepare("UPDATE global_agents SET deleted_at=1 WHERE kind='agent'").run();
    assert.throws(() => svc.globalAction({ type: 'graph.create', payload: { name: '全局没有负责人' } }),
      e => e.code === 'agent/none-available' && e.status === 400 && /没有可用的共享 Agent/.test(e.message) && /先.*Agent/.test(e.message));
    assert.equal(svc.global.prepare("SELECT count(*) n FROM global_graphs WHERE name='全局没有负责人'").get().n, 0);
  } finally { close(svc, root); }
});

test('导出与导入不再伪造默认负责人名字', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '导出负责人' } }).graphs.find(x => x.name === '导出负责人');
    const exported = svc.exportWorkflow({ graphId: g.id });
    assert.equal(exported.defaultL1Agent, TEST_LEAD, '导出写真实负责人名字');
    assert.equal(exported.version.defaultL1Agent, TEST_LEAD);
    assert.ok(exported.agents.every(a => svc.db.prepare('SELECT 1 x FROM agents WHERE name=?').get(a.name)), '导出的 Agent 清单里每个名字都真实存在');
    assert.ok(!/auditor/.test(JSON.stringify(exported)), '导出内容里没有旧名字');

    /* 导入文件点名的负责人不存在、也没带它的定义：回落到本工作区现有 Agent，而不是造一个。 */
    const data = { ...exported, defaultL1Agent: '不存在的负责人', agents: [] };
    const imported = svc.importWorkflow({ sessionId: 'main-1', workflow: data });
    const draft = imported.graphs.find(x => x.key.startsWith('graph-'));
    assert.equal(draft.defaultL1AgentId, TEST_LEAD, 'import falls back to an existing workspace agent');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE name='不存在的负责人'").get().n, 0, '不存在的名字没有被造出来');
  } finally { close(svc, root); }
});

test('导入：一个可用 Agent 都没有时报中文错误', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [] });
  try {
    svc.ensure('main-1');
    svc.global.prepare("UPDATE global_agents SET deleted_at=1 WHERE kind='agent'").run();
    const file = { format: 'piline.workflow', formatVersion: 1, graph: { key: 'nobody', name: '没人' },
      nodes: [{ key: 'start', name: '开始', nodeRole: 'start' }, { key: 'end', name: '完成', nodeRole: 'end' }],
      edges: [{ fromKey: 'start', toKey: 'end' }], assignments: [], agents: [] };
    assert.throws(() => svc.importWorkflow({ sessionId: 'main-1', workflow: file }),
      e => e.code === 'import/l1' && /没有可用的负责人 Agent/.test(e.message) && /先.*Agent/.test(e.message));
    assert.equal(svc.db.prepare('SELECT count(*) n FROM graphs').get().n, 0, '工作流没有半截落库');
  } finally { close(svc, root); }
});

test('seedTestAgents 只建夹具、不建旧名字；重复调用幂等', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    seedTestAgents(svc.db, svc.workspaceId);
    assert.deepEqual(svc.db.prepare('SELECT id FROM agents ORDER BY rowid').all().map(r => r.id), ['Boss', TEST_LEAD, TEST_DEV]);
  } finally { close(svc, root); }
});
