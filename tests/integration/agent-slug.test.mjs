/* v0.3.0 M1：Agent Slug ID（2026-12-12 Geeson）。
   覆盖三层：
   ① v19 迁移（db 下 019_agent_slug.sql）：合法名保持、连字符/空格转下划线、非法名改 agent_<短id>、
      真人改 human、撞名按 created_at,id 加 _2/_3 后缀、软删行不动、幂等可重跑；
   ② Host：agent.create 校验 slug（agent/slug-invalid）、重复 slug（agent/slug-taken）、
      agent.save 改不动 slug（静默忽略）、真人 slug 恒为 human；
   ③ 模板引入：按 slug 判重——已有 A 复用、缺 B/C 新建；全都有零新建；真人节点直接映射不新建。
   迁移语义测试直接对 fresh v19 库执行 019 SQL（链路升级由 db/verify.mjs Dim 1/5a 覆盖）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
const WS_019 = readFileSync(`${here}db/workspace/019_agent_slug.sql`, 'utf8');
/* v0.4 M4：019 历史迁移仍引用 agent_instances；fresh v28 库已无该表，直接复跑 019 时补空 shim。 */
const LEGACY_INSTANCE_SHIM = 'CREATE TABLE IF NOT EXISTS agent_instances (id TEXT PRIMARY KEY, workspace_id TEXT, agent_id TEXT, kind TEXT, is_task_owner INTEGER, task_id TEXT)';
const run019 = db => { db.exec(LEGACY_INSTANCE_SHIM); db.exec(WS_019); };
const GLOBAL_019 = readFileSync(`${here}db/global/019_agent_slug.sql`, 'utf8');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-agent-slug-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
const names = (svc) => svc.db.prepare("SELECT name FROM agents WHERE deleted_at IS NULL ORDER BY name").all().map(r => r.name);
const nameOf = (svc, id) => svc.db.prepare('SELECT name FROM agents WHERE id=?').get(id)?.name;

test('019 workspace migration: 清洗规则与撞名后缀，幂等可重跑', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const wsId = svc.workspaceId;
    const ins = svc.db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,created_at) VALUES (?,?,?,?,?,?)");
    // created_at 递增控制撞名后缀的归属顺序
    const a1 = 'id-legal-1', a2 = 'id-legal-2', a3 = 'id-cjk', a4 = 'id-dup1', a5 = 'id-dup2';
    ins.run(a1, wsId, 'agent', 'lead_legal', '合法保持', 1000);
    ins.run(a2, wsId, 'agent', 'Dev-Larry', '连字符转下划线', 2000);
    ins.run(a3, wsId, 'agent', '中文测试', '非法名', 3000);
    ins.run(a4, wsId, 'agent', 'dev-larry', '撞名者(先到)', 1500);
    ins.run(a5, wsId, 'agent', 'dev_larry', '撞名者(后到)', 2500);
    const human = svc.db.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL LIMIT 1").get();
    svc.db.prepare("UPDATE agents SET name='张三' WHERE id=?").run(human.id);
    svc.db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,deleted_at) VALUES ('id-dead',?, 'agent','坏名字!!','软删',1)").run(wsId);

    /* v0.4 M4：019 是 v19 时代的数据清洗迁移，历史 SQL 仍引用 agent_instances；
       fresh v28 库已无该表——本用例直接复跑 019 时补一张临时 shim（数据为空，只满足引用）。 */
    svc.db.exec('CREATE TABLE IF NOT EXISTS agent_instances (id TEXT PRIMARY KEY, workspace_id TEXT, agent_id TEXT, kind TEXT, is_task_owner INTEGER, task_id TEXT)');
    run019(svc.db);
    // 幂等：再跑一次结果不变
    run019(svc.db);

    assert.equal(nameOf(svc, a1), 'lead_legal', 'legal slug kept');
    assert.equal(nameOf(svc, a2), 'dev_larry_2', 'hyphen folded; later duplicate gets _2');
    assert.match(nameOf(svc, a3), /^agent_[0-9a-z_]{1,16}$/, 'illegal name falls back to agent_<id8>');
    assert.equal(nameOf(svc, a4), 'dev_larry', 'earliest created_at keeps the base slug');
    // 同名集合：a2(2000) 与 a5(2500) 与 a4(1500) 都折叠成 dev_larry → 最早者得 base，其余 _2/_3
    const set = names(svc).filter(n => n.startsWith('dev_larry'));
    assert.deepEqual(set, ['dev_larry', 'dev_larry_2', 'dev_larry_3'], `collision family: ${set.join(',')}`);
    assert.equal(nameOf(svc, human.id), 'human', 'human slug forced to human');
    assert.equal(nameOf(svc, 'id-dead'), '坏名字!!', 'soft-deleted rows untouched');
    assert.ok(names(svc).every(n => /^[a-z0-9_]{1,48}$/.test(n)), 'every live name is a legal slug');
  } finally { close(svc, root); }
});

test('019 global migration: 全局同名清洗与真人固定（无 workspace 分区）', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const ins = svc.global.prepare("INSERT INTO global_agents (id,kind,name,display_name,created_at) VALUES (?, 'agent', ?, ?, ?)");
    ins.run('g-1', 'Alpha-1', 'A', 1000);
    ins.run('g-2', 'alpha 1', 'A2', 2000);
    // 全局种子/夹具里的真人行（可能不止一行）——slug 一律清洗为 human(_N)，不做改名注入
    svc.global.exec(GLOBAL_019);
    svc.global.exec(GLOBAL_019); // 幂等
    assert.equal(svc.global.prepare("SELECT name FROM global_agents WHERE id='g-1'").get().name, 'alpha_1', 'fold + lowercase');
    assert.equal(svc.global.prepare("SELECT name FROM global_agents WHERE id='g-2'").get().name, 'alpha_1_2', 'collision suffix');
    for (const r of svc.global.prepare("SELECT name FROM global_agents WHERE kind='human' AND deleted_at IS NULL").all())
      assert.match(r.name, /^human(_\d+)?$/, `human slug fixed: ${r.name}`);
    assert.ok(svc.global.prepare("SELECT name FROM global_agents WHERE deleted_at IS NULL").all().every(r => /^[a-z0-9_]{1,48}$/.test(r.name)), 'all live global names are legal slugs');
  } finally { close(svc, root); }
});

test('agent.create: slug 校验、slug-taken、真人 slug 恒为 human', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: 'Bad-Slug', displayName: 'X' } }),
      (e) => e.code === 'agent/slug-invalid' && e.status === 400, 'uppercase/hyphen rejected');
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: '中文', displayName: 'X' } }),
      (e) => e.code === 'agent/slug-invalid', 'cjk rejected');
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: 'x'.repeat(49) } }),
      (e) => e.code === 'agent/slug-invalid', '>48 chars rejected');
    const ok = svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: 'dev_one', displayName: '一号开发' } });
    assert.equal(nameOf(svc, ok.agents.find(a => a.displayName === '一号开发')?.id), 'dev_one', 'legal slug accepted');
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: 'dev_one', displayName: '重名' } }),
      (e) => e.code === 'agent/slug-taken' && e.status === 409, 'duplicate slug -> agent/slug-taken');
    // 真人：slug 恒为 human；工作区已有真人 → 唯一性拒绝（真人不经 create 新增）
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { kind: 'human', name: 'whatever', displayName: '第二个真人' } }),
      (e) => e.code === 'agent/slug-taken', 'second human blocked by fixed slug uniqueness');
  } finally { close(svc, root); }
});

test('agent.save: slug 不可变（传入不同 name 被静默忽略），displayName 仍可改', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const created = svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: 'keeper', displayName: '原名' } });
    const id = created.agents.find(a => a.name === 'keeper').id;
    svc.action({ sessionId: 'main-1', type: 'agent.save', payload: { agentId: id, name: 'sneaky_new', displayName: '新显示名' } });
    assert.equal(nameOf(svc, id), 'keeper', 'slug stays immutable on save');
    const row = svc.db.prepare('SELECT display_name FROM agents WHERE id=?').get(id);
    assert.equal(row.display_name, '新显示名', 'displayName still editable');
  } finally { close(svc, root); }
});

async function makeTemplate(svc, { name, agentIds }) {
  const g = svc.globalAction({ type: 'graph.create', payload: { name } });
  const graph = g.graphs.find(x => x.name === name);
  const nodes = [
    { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
    { key: 'n1', name: 'N1', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', assigneeAgentId: agentIds[0], prompt: 'a', x: 200, y: 0 },
    { key: 'g1', name: 'G1', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', assigneeAgentId: 'Boss', prompt: '拍板', x: 400, y: 0 },
    { key: 'n2', name: 'N2', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', assigneeAgentId: agentIds[1], prompt: 'b', x: 600, y: 0 },
    { key: 'n3', name: 'N3', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', assigneeAgentId: agentIds[2], prompt: 'c', x: 800, y: 0 },
    { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 1000, y: 0 },
  ];
  svc.globalAction({ type: 'graph.save', payload: { versionId: graph.versionId, name: graph.name, defaultL1AgentId: agentIds[0], nodes,
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'g1' }, { fromKey: 'g1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' }] } });
  await svc.globalAction({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return graph;
}

test('模板引入：已有 A 复用、缺 B/C 新建；重跑全复用零新建；真人节点不新建', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const mkGlobal = (name) => svc.globalAction({ sessionId: 'main-1', type: 'agent.create', payload: { name, displayName: name } }).agents.find(a => a.name === name).id;
    const aId = mkGlobal('tmpl_a'), bId = mkGlobal('tmpl_b'), cId = mkGlobal('tmpl_c');
    const graph = await makeTemplate(svc, { name: '模板流', agentIds: [aId, bId, cId] });
    // 工作区预建同 slug 的 A（不同 id）
    const wsA = svc.action({ sessionId: 'main-1', type: 'agent.create', payload: { name: 'tmpl_a', displayName: '工作区A' } }).agents.find(a => a.name === 'tmpl_a');
    const beforeAgents = names(svc).length, beforeHumans = svc.db.prepare("SELECT count(*) n FROM agents WHERE kind='human' AND deleted_at IS NULL").get().n;

    const beforeIds = new Set(svc.db.prepare('SELECT id FROM agents WHERE deleted_at IS NULL').all().map(r => r.id));
    const r1 = (await svc.action({ sessionId: 'main-1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${graph.id}` } })).result;
    assert.equal(r1.agents.length, 3, 'three template agents reported');
    const reusedA = r1.agents.find(x => x.agentId === wsA.id);
    assert.ok(reusedA && reusedA.reused, 'existing slug-a reused, not recreated');
    const fresh = r1.agents.filter(x => !beforeIds.has(x.agentId));
    assert.equal(fresh.length, 2, 'missing slug-b/slug-c created');
    assert.ok(fresh.every(x => ['tmpl_b', 'tmpl_c'].includes(x.name)), 'fresh ones are b/c by display name');
    assert.equal(names(svc).length, beforeAgents + 2, 'exactly two new agents');
    assert.equal(r1.humans.length, 1, 'human node mapped');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE kind='human' AND deleted_at IS NULL").get().n, beforeHumans, 'no new human created');
    // 节点 agentId 不能留全局 id
    const g = svc.state('main-1').graphs.find(x => x.id === r1.graphId);
    const assigned = g.nodes.map((n) => n.agentId).filter(Boolean);
    assert.ok(assigned.includes(wsA.id), 'assignment uses the local agent id');
    assert.ok(!assigned.includes(aId), 'global id must not leak into local assignment');

    // 重跑：全都有 → 零新建
    const r2 = (await svc.action({ sessionId: 'main-1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${graph.id}` } })).result;
    assert.ok(r2.agents.every(x => x.reused), 'second run reuses every agent');
    assert.equal(names(svc).length, beforeAgents + 2, 'zero new agents on rerun');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE kind='human' AND deleted_at IS NULL").get().n, beforeHumans, 'still one human');
  } finally { close(svc, root); }
});

test('019 M1.5 多真人收敛：引用多者优先保留，另一个软删改名且引用已重定向', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const wsId = svc.workspaceId;
    const db = svc.db;
    const ins = db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,created_at) VALUES (?,?,?,?,?,?)");
    const hOld = 'ab12cd34-1111-1111-1111-111111111111', hBusy = 'ef56ab78-2222-2222-2222-222222222222';
    ins.run(hOld, wsId, 'human', 'old_boss', '旧真人', 1000);
    ins.run(hBusy, wsId, 'human', 'busy_boss', '忙碌真人', 2000);
    // 两条 human 节点指派都指向 hBusy（创建更晚但引用更多）
    const g = 'graph-1', v = 'gv-1', lead = db.prepare("SELECT id FROM agents WHERE name='test_lead'").get().id;
    db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES (?,?,?,?)").run(g, wsId, 'k1', 'G');
    db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,1,'draft',?)").run(v, g, lead);
    const gn = db.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES (?,?,?,'人工节点','human','normal')");
    gn.run('gn-1', v, 'n1'); gn.run('gn-2', v, 'n2'); gn.run('gn-3', v, 'n3');
    const na = db.prepare("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES (?,?,?,'human','human',?)");
    na.run('na-1', v, 'n1', hBusy); na.run('na-2', v, 'n2', hBusy); na.run('na-3', v, 'n3', hOld);

    run019(db);
    run019(db); // 幂等

    assert.equal(db.prepare('SELECT name FROM agents WHERE id=?').get(hBusy).name, 'human', 'busier human kept as human');
    assert.equal(db.prepare('SELECT deleted_at FROM agents WHERE id=?').get(hBusy).deleted_at, null, 'keeper stays live');
    const old = db.prepare('SELECT name, deleted_at FROM agents WHERE id=?').get(hOld);
    assert.match(old.name, /^human_archived_[0-9a-f]{6}$/, 'loser archived with safe name');
    assert.ok(old.deleted_at, 'loser soft-deleted');
    assert.equal(db.prepare("SELECT count(*) n FROM node_assignments WHERE assignee_kind='human' AND agent_id=?").get(hBusy).n, 3,
      'all human assignments redirected to the keeper');
    assert.equal(db.prepare("SELECT count(*) n FROM node_assignments WHERE agent_id=?").get(hOld).n, 0, 'no refs left on the archived human');
    assert.equal(db.prepare("SELECT count(*) n FROM agents WHERE kind='human' AND deleted_at IS NULL").get().n, 1, 'exactly one live human');
  } finally { close(svc, root); }
});

test('019 M1.5 平局取 created_at 最早；单真人场景行为不变', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const wsId = svc.workspaceId;
    const db = svc.db;
    const ins = db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,created_at) VALUES (?,?,?,?,?,?)");
    const hEarly = '9c8d7e6f-3333-3333-3333-333333333333', hLate = '1a2b3c4d-4444-4444-4444-444444444444';
    ins.run(hEarly, wsId, 'human', 'early_boss', '早', Date.now() - 10000);
    ins.run(hLate, wsId, 'human', 'late_boss', '晚', Date.now() - 5000);
    run019(db);
    assert.equal(db.prepare('SELECT name FROM agents WHERE id=?').get(hEarly).name, 'human', 'earliest wins on ties');
    const late = db.prepare('SELECT name, deleted_at FROM agents WHERE id=?').get(hLate);
    assert.match(late.name, /^human_archived_[0-9a-f]{6}$/);
    assert.ok(late.deleted_at);
    /* 夹具种子真人（0 引用、created_at 晚于 hEarly）同样按规则被归档。 */
    assert.equal(db.prepare("SELECT count(*) n FROM agents WHERE name LIKE 'human_archived_%'").get().n, 2);
    assert.equal(db.prepare("SELECT count(*) n FROM agents WHERE kind='human' AND deleted_at IS NULL").get().n, 1, 'exactly one live human');
  } finally { close(svc, root); }
});

test('M1.5 配置镜像重建：pending 标记消费一次，镜像文件名与库内 slug 一致，旧文件不残留', async () => {
  const { root, ws, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const { rebuildConfigMirrorDomain } = await import('../../lib/host/domain/workflow.js');
    const agentsDir = join(ws, '.piline', 'config', 'agents');
    mkdirSync(agentsDir, { recursive: true });
    const { writeFileSync } = await import('node:fs');
    // 模拟升级前遗留：旧 slug 文件名（Boss.json）+ 一个没有任何主人的孤儿
    writeFileSync(join(agentsDir, 'Boss.json'), JSON.stringify({ format: 'piline.agent', formatVersion: 1, agent: { name: 'Boss', displayName: 'Boss' } }));
    writeFileSync(join(agentsDir, 'orphan.json'), JSON.stringify({ format: 'piline.agent', formatVersion: 1, agent: { name: 'no_one', displayName: '孤儿' } }));
    // 模拟迁移器写入的 pending 标记
    svc.db.prepare("INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES ('v19_config_mirror_pending','1',?)").run(Date.now());

    const wctx = svc.resolveContext('main-1');
    const r1 = rebuildConfigMirrorDomain(wctx);
    assert.equal(r1.rebuilt, true, 'pending flag consumed once');
    assert.equal(svc.db.prepare("SELECT value FROM workspace_settings WHERE key='v19_config_mirror_pending'").get(), undefined, 'flag cleared after success');
    const files = readdirSync(agentsDir).sort();
    const live = svc.db.prepare('SELECT name FROM agents WHERE deleted_at IS NULL').all().map(r => r.name + '.json').sort();
    assert.deepEqual(files, live, `mirror filenames equal live slugs: ${files.join(',')} vs ${live.join(',')}`);
    assert.ok(files.includes('human.json'), 'human mirror uses the fixed slug');
    assert.ok(!files.includes('Boss.json') && !files.includes('orphan.json'), 'stale/orphan files pruned');
    // 再次调用：标记已清，幂等 no-op
    const r2 = rebuildConfigMirrorDomain(wctx);
    assert.equal(r2.rebuilt, false, 'second call is a no-op');
  } finally { close(svc, root); }
});

test('019 M3.5 历史脏引用：human 指派指向已软删真人 → 重定向到存活真人，机器 Agent 悬空不动，幂等', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const wsId = svc.workspaceId, db = svc.db;
    // 已软删真人 + 2 条 human 指派指向它；再备一个已软删机器 Agent 的默认 L1（应保持不动）
    const deadHuman = 'deadhuman-1111-1111-1111-111111111111', deadAgent = 'deadagent-2222-2222-2222-222222222222';
    db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,deleted_at) VALUES (?,?, 'human','dead_human','死人',1)").run(deadHuman, wsId);
    db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,deleted_at) VALUES (?,?, 'agent','dead_agent','旧机',1)").run(deadAgent, wsId);
    const lead = db.prepare("SELECT id FROM agents WHERE name='test_lead'").get().id;
    db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES (?,?,?,?)").run('g-d', wsId, 'k-d', 'G');
    db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,1,'draft',?)").run('gv-d', 'g-d', deadAgent);
    const gn = db.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES (?,?,?,'人工节点','human','normal')");
    gn.run('gn-d1', 'gv-d', 'n1'); gn.run('gn-d2', 'gv-d', 'n2');
    const na = db.prepare("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES (?,?,?,'human','human',?)");
    na.run('na-d1', 'gv-d', 'n1', deadHuman); na.run('na-d2', 'gv-d', 'n2', deadHuman);

    run019(db);
    run019(db); // 幂等

    const keeper = db.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL").get().id;
    assert.equal(db.prepare("SELECT count(*) n FROM node_assignments WHERE assignee_kind='human' AND agent_id=?").get(keeper).n, 2,
      'dangling human assignments redirected to the live human');
    assert.equal(db.prepare("SELECT count(*) n FROM node_assignments WHERE agent_id=?").get(deadHuman).n, 0, 'no dangling refs remain');
    assert.equal(db.prepare("SELECT default_l1_agent_id FROM graph_versions WHERE id='gv-d'").get().default_l1_agent_id, deadAgent,
      'soft-deleted machine-agent default L1 stays untouched (historical semantics)');
    assert.equal(db.prepare("SELECT count(*) n FROM agents WHERE name LIKE 'human_archived_%'").get().n, 0,
      'already-soft-deleted humans are left as-is (not re-archived)');
    assert.equal(db.prepare("SELECT count(*) n FROM agents WHERE kind='human' AND deleted_at IS NULL").get().n, 1,
      'exactly one live human');
  } finally { close(svc, root); }
});

test('M4 新建任务数据源：published + 新 draft 的 graph 仍可选（publishedVersion），纯 draft 不可选', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const db = svc.db;
    const mk = (name) => {
      const g = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name } });
      const row = g.graphs.find((x) => x.name === name);
      // 补 start→end 流程边，否则发布校验不过
      svc.action({ sessionId: 'main-1', type: 'graph.save', payload: { versionId: row.versionId, name,
        nodes: [{ key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
                { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 100, y: 100 }],
        edges: [{ fromKey: 'start', toKey: 'end' }] } });
      return row;
    };
    const pub = mk('发布工作流');
    const iter = mk('迭代工作流');
    const draftOnly = mk('纯草稿流');
    const publish = async (row) => { await svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: row.versionId } }); };
    await publish(pub); await publish(iter);
    // 迭代工作流再开一个草稿（graph.newDraft）
    await svc.action({ sessionId: 'main-1', type: 'graph.newDraft', payload: { graphId: iter.id } });
    const graphs = svc.state('main-1').graphs;
    const byName = Object.fromEntries(graphs.map((x) => [x.name, x]));
    assert.equal(byName['发布工作流'].publishedVersion, 1, 'published graph exposes publishedVersion');
    assert.equal(byName['迭代工作流'].publishedVersion, 1, 'published+draft graph still exposes publishedVersion (not the draft version)');
    assert.ok(byName['迭代工作流'].versionStatus === 'draft', 'precondition: current version is a draft');
    assert.equal(byName['纯草稿流'].publishedVersion ?? null, null, 'draft-only graph has no publishedVersion');
    const selectable = graphs.filter((g) => g.publishedVersion != null && !String(g.id).startsWith('shared:')).map((g) => g.name);
    assert.deepEqual(selectable.sort(), ['发布工作流', '迭代工作流'], 'new-task dropdown includes published+draft, excludes draft-only');
  } finally { close(svc, root); }
});
