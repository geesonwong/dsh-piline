/* v0.4 M10：默认模型归属改到会话（v24 迁移 + 校验 + 运行时回落）。
   覆盖 A3 全部判据：
   1. 迁移 v23 → v24（双库）：agents 无 model/models_json、graph_nodes 无 models_json、
      graph_sessions.model 存在且默认 ''；幂等双跑零变化；单步失败整步回滚；FK 0；
   2. 会话模型保存/读取/导出导入往返；非 provider/model 形态被校验（validateGraphDefinition /
      validateGraph / graph.publish）拒绝；
   3. 运行时：会话配了模型就用它（含同 Agent 双会话不同模型、L1 startActivation 与 S/E 节点），
      未配则回落到 null（由 DSH 沿用 Agent/全局默认）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureDatabase, SCHEMA_VERSION, GLOBAL_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { validateGraphDefinition } from '../../lib/shared/wf-validate.js';
import { newTestService, TEST_LEAD, TEST_DEV, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
const wsSchemaPath = join(here, 'db/workspace/schema.sql');
const globalSchemaPath = join(here, 'db/global/schema.sql');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-v24-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    skills: { list: async () => [{ name: 'piline-lifecycle', source: 'runtime' }] },
  };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function buildLegacyWorkspaceV23(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(join(here, 'db/workspace/schema-v1.sql'), 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)').run('ws', '/tmp/ws');
  for (const f of readdirSync(join(here, 'db/workspace')).filter(n => /^\d+_.*\.sql$/.test(n) && Number(n.slice(0, 3)) > 1 && Number(n.slice(0, 3)) <= 23).sort()) {
    db.exec('BEGIN IMMEDIATE');
    db.exec(readFileSync(join(here, 'db/workspace', f), 'utf8'));
    db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(Number(f.slice(0, 3)));
    db.exec('COMMIT');
  }
  db.prepare('UPDATE workspace_meta SET schema_version=23 WHERE id=1').run();
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}

const colsOf = (db, tbl) => db.prepare(`PRAGMA table_info("${tbl}")`).all().map(c => c.name);

test('v24 迁移：v23 → v24 删 agents/graph_nodes 模型列、加 graph_sessions.model、幂等双跑、故障回滚、FK 0', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-v24-mig-'));
  try {
    const dbPath = join(root, 'ws.db');
    const db = buildLegacyWorkspaceV23(dbPath);
    db.exec(`INSERT INTO agents (id,workspace_id,kind,name,display_name,model,models_json) VALUES
      ('a1','ws','agent','auditor','Neo','zai/glm-5.4','["zai/glm-5.4","bailian/qwen-max"]'),
      ('a2','ws','agent','developer','Larry','','[]')`);
    db.exec(`INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','ws','k1','G1')`);
    db.exec(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')`);
    db.exec(`INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES
      ('gs1','gv1','l1','L1 auditor','l1_owner',NULL),
      ('gs2','gv1','s_a2','L2 developer','agent','a2')`);
    db.exec(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,models_json,sort_order) VALUES
      ('gn0','gv1','start','S','marker','start','[]',0),
      ('gn1','gv1','n1','施工','agent','normal','["bailian/qwen-plus"]',1),
      ('gn2','gv1','end','E','marker','end','[]',2)`);
    db.exec(`UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'`);
    db.close();

    // 故障注入回滚探针：024 尾部失败必须整步回滚到 v23（旧列完整、无泄露新列）
    const faultDir = join(root, 'fault-migs');
    cpSync(join(here, 'db/workspace'), faultDir, { recursive: true });
    const p24 = join(faultDir, '024_session_model.sql');
    const orig24 = readFileSync(p24, 'utf8');
    writeFileSync(p24, `${orig24}\nINSERT INTO __v24_boom__ VALUES (1);\n`);
    assert.throws(() => ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, migrationsDir: faultDir, workspaceId: 'ws', workspacePath: root }));
    const afterFail = new DatabaseSync(dbPath);
    assert.equal(afterFail.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, 23, 'rolled back to 23');
    assert.ok(colsOf(afterFail, 'agents').includes('model') && colsOf(afterFail, 'agents').includes('models_json'), 'agents model cols intact after rollback');
    assert.ok(colsOf(afterFail, 'graph_nodes').includes('models_json'), 'graph_nodes.models_json intact after rollback');
    assert.ok(!colsOf(afterFail, 'graph_sessions').includes('model'), 'graph_sessions.model not leaked after rollback');
    afterFail.close();

    // 正常升到 v24
    writeFileSync(p24, orig24);
    const up = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, migrationsDir: faultDir, workspaceId: 'ws', workspacePath: root });
    assert.equal(up.schemaVersion, 33);
    assert.equal(SCHEMA_VERSION, 33);
    assert.equal(GLOBAL_SCHEMA_VERSION, 25);
    assert.ok(!colsOf(up.db, 'agents').includes('model') && !colsOf(up.db, 'agents').includes('models_json'), 'agents dropped model & models_json');
    assert.ok(!colsOf(up.db, 'graph_nodes').includes('models_json'), 'graph_nodes dropped models_json');
    const modelCol = up.db.prepare("PRAGMA table_info('graph_sessions')").all().find(c => c.name === 'model');
    assert.ok(modelCol && modelCol.notnull === 1 && modelCol.dflt_value === "''", 'graph_sessions.model added with NOT NULL DEFAULT empty');
    const sessRows = up.db.prepare('SELECT key, model FROM graph_sessions ORDER BY key').all();
    assert.deepEqual(sessRows.map(r => [r.key, r.model]), [['l1', ''], ['s_a2', '']], 'existing sessions default to empty model (old agent/node models dropped, not migrated)');
    assert.equal(up.db.prepare('SELECT count(*) n FROM graph_nodes').get().n, 3, 'nodes preserved');
    assert.equal(up.db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK 0');
    assert.equal(up.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok', 'integrity ok');
    up.db.close();

    // 幂等双跑：重入 ensureDatabase 零变化
    const again = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, migrationsDir: faultDir, workspaceId: 'ws', workspacePath: root });
    assert.equal(again.schemaVersion, 33);
    assert.deepEqual(again.db.prepare('SELECT key, model FROM graph_sessions ORDER BY key').all().map(r => [r.key, r.model]), [['l1', ''], ['s_a2', '']], 'idempotent double run zero change');
    again.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('v24 会话模型：保存/读取/导出导入往返 + 非 provider/model 形态被校验拒绝（双作用域）', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {}, { globalAgents: true });
  try {
    svc.ensure('main-1');
    // 工作区：保存/读取往返
    const g = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '会话模型流' } }).graphs.find(x => x.name === '会话模型流');
    const nodes = [
      { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_dev', prompt: '写代码' },
      { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
    ];
    const edges = [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }];
    svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD, nodes, edges,
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
        { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: 'bailian/qwen-plus' },
      ],
    } });
    const loaded = svc.state('main-1').graphs.find(x => x.id === g.id);
    assert.equal(loaded.sessions.find(s => s.key === 'l1')?.model, 'zai/glm-5.4', 'l1 session model round-trip');
    assert.equal(loaded.sessions.find(s => s.key === 's_dev')?.model, 'bailian/qwen-plus', 'agent session model round-trip');
    assert.equal(svc.validateGraph(g.versionId, 'workspace').ok, true, 'valid provider/model passes validation');

    // 导出→导入往返保留会话模型
    const exported = svc.exportWorkflow({ graphId: g.id, sessionId: 'main-1' });
    assert.equal(exported.sessions.find(s => s.key === 'l1')?.model, 'zai/glm-5.4');
    assert.equal(exported.sessions.find(s => s.key === 's_dev')?.model, 'bailian/qwen-plus');
    const imported = svc.importWorkflow({ sessionId: 'main-1', workflow: exported });
    const copy = imported.graphs.find(x => x.id !== g.id && x.name === '会话模型流');
    assert.equal(copy.sessions.find(s => s.key === 'l1')?.model, 'zai/glm-5.4', 'imported l1 model preserved');
    assert.equal(copy.sessions.find(s => s.key === 's_dev')?.model, 'bailian/qwen-plus', 'imported agent model preserved');

    // 反向探针：非 provider/model 形态被 validateGraphDefinition / validateGraph / graph.publish 拒绝
    for (const bad of ['glm-5.4', 'zai/', '/glm-5.4', 'a/b/c', 'zai/glm 5.4', 'zai:glm-5.4']) {
      const errs = validateGraphDefinition({
        scope: 'workspace', defaultL1Kind: 'agent', defaultL1AgentId: TEST_LEAD, nodes, edges,
        sessions: [
          { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: '' },
          { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: bad },
        ],
      });
      assert.ok(errs.some(e => /provider\/model/.test(e)), `invalid model "${bad}" must be rejected`);
    }
    svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD, nodes, edges,
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'bare-model-no-provider' },
        { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: '' },
      ],
    } });
    const val = svc.validateGraph(g.versionId, 'workspace');
    assert.equal(val.ok, false, 'validateGraph rejects non-provider/model');
    assert.ok(val.errors.some(e => /provider\/model/.test(e)));
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: g.versionId } }), /provider\/model/, 'publish rejects non-provider/model');

    // 全局库同规则
    const gg = svc.globalAction({ type: 'graph.create', payload: { name: '全局模型流' } }).graphs.find(x => x.name === '全局模型流');
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: gg.versionId, name: gg.name, defaultL1AgentId: TEST_LEAD, nodes, edges,
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'invalid-global-model' },
        { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: '' },
      ],
    } });
    assert.throws(() => svc.globalAction({ type: 'graph.publish', payload: { versionId: gg.versionId } }), /provider\/model/, 'global publish rejects non-provider/model');
  } finally { close(svc, root); }
});

test('v24 运行时：同 Agent 双会话各用各的默认模型；空模型回落 null（由 DSH 沿用默认）；S/E 节点用 l1 会话模型', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const activations = [];
  svc.attachRuntime(withTopLevelSessions({
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => { activations.push(spec); return { childId: `c-${activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }; },
      sendMessage: async () => 'm1', rootOf: () => ({ id: 'main-1' }), listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  }));
  try {
    const g = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '多会话模型流' } }).graphs.find(x => x.name === '多会话模型流');
    svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '快车道', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_fast', prompt: '快做' },
        { key: 'n2', name: '慢车道', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_deep', prompt: '精做' },
        { key: 'n3', name: '沿用默认', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_def', prompt: '默认做' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [
        { fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' },
        { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' },
      ],
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
        { key: 's_fast', name: 'L2 test_dev 1', kind: 'agent', agentId: TEST_DEV, model: 'zai/glm-5.3-flash' },
        { key: 's_deep', name: 'L2 test_dev 2', kind: 'agent', agentId: TEST_DEV, model: 'bailian/qwen-max' },
        { key: 's_def', name: 'L2 test_dev 3', kind: 'agent', agentId: TEST_DEV, model: '' },
      ],
    } });
    await svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: g.versionId } });

    const run = await svc.runTask({ graphId: g.id, title: '多会话模型任务', description: '验证不同会话使用不同默认模型' }, { id: 'main-1' });
    assert.deepEqual(activations[0].agentOptions, { provider: 'zai', model: 'glm-5.4' }, 'L1 activation uses l1 session provider + model');

    const nodeOf = key => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, key);
    assert.equal(svc.effectiveNodeRuntime(svc.db, run.taskId, nodeOf('start')).model, 'zai/glm-5.4', 'start marker uses l1 session model');
    assert.equal(svc.effectiveNodeRuntime(svc.db, run.taskId, nodeOf('n1')).model, 'zai/glm-5.3-flash', 'session s_fast uses its own model');
    assert.equal(svc.effectiveNodeRuntime(svc.db, run.taskId, nodeOf('n2')).model, 'bailian/qwen-max', 'session s_deep (same Agent!) uses its own distinct model');
    assert.equal(svc.effectiveNodeRuntime(svc.db, run.taskId, nodeOf('n3')).model, null, 'session s_def with empty model falls back to null (DSH default)');
    assert.equal(svc.effectiveNodeRuntime(svc.db, run.taskId, nodeOf('end')).model, 'zai/glm-5.4', 'end marker uses l1 session model');
  } finally { close(svc, root); }
});
