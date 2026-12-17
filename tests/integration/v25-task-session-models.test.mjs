/* v0.4.3 / v25：任务级会话模型覆盖（agent_instances.model）、工作流列表版本投影与 splitProviderModel。
   覆盖：
   1. v24 → v25 迁移：agent_instances.model 自动从关联版本 graph_sessions.model 回填，故障回滚，重入幂等；全局库保持 v24；
   2. listDesignGraphs（工作区与全局）：publishedVersion / publishedVersionId / hasUnpublishedChanges /
      publishedDefaultL1AgentId / publishedDefaultL1Name / publishedSessions 覆盖 4 态，草稿改会话不影响 publishedSessions；
   3. createTask / runTask 传入 sessionModels：覆盖 L1/L2、显式 '' 清空不回退、未传继承默认、startActivation 传
      agentOptions: { provider, model }、node.ready 载荷含 model/modelProvider/modelId/sessionKey、
      piline_task_get 返回 sessions 与 nodes 完整模型信息且无损 JSON、非法模型抛 task/invalid-model；
   4. splitProviderModel 单元测试（合法 / 含多斜杠 / 空 / 无斜杠 / 缺段 / 空白）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureDatabase, GLOBAL_SCHEMA_VERSION, WORKSPACE_SCHEMA_VERSION, SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { splitProviderModel as sharedSplitProviderModel } from '../../lib/shared/wf-validate.js';
import { splitProviderModel as serviceSplitProviderModel } from '../../lib/host/service.js';
import { registerAutomation } from '../../lib/host/tools.js';
import { newTestService, TEST_LEAD, TEST_DEV, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { assertLosslessJson } from '../fixtures/lossless-json.mjs';

const here = new URL('../..', import.meta.url).pathname;
const wsSchemaPath = join(here, 'db/workspace/schema.sql');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-v25-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    skills: { list: async () => [{ name: 'piline-lifecycle', source: 'runtime' }] },
  };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function buildLegacyWorkspaceV24(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(join(here, 'db/workspace/schema-v1.sql'), 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)').run('ws', '/tmp/ws');
  for (const f of readdirSync(join(here, 'db/workspace')).filter(n => /^\d+_.*\.sql$/.test(n) && Number(n.slice(0, 3)) > 1 && Number(n.slice(0, 3)) <= 24).sort()) {
    db.exec('BEGIN IMMEDIATE');
    db.exec(readFileSync(join(here, 'db/workspace', f), 'utf8'));
    db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(Number(f.slice(0, 3)));
    db.exec('COMMIT');
  }
  db.prepare('UPDATE workspace_meta SET schema_version=24 WHERE id=1').run();
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}

const colsOf = (db, tbl) => db.prepare(`PRAGMA table_info("${tbl}")`).all().map(c => c.name);

test('1. v24 → v25 迁移：回填 agent_instances.model、故障回滚、重入幂等，全局库保持 v24', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-v25-mig-'));
  try {
    assert.equal(GLOBAL_SCHEMA_VERSION, 25);
    assert.equal(WORKSPACE_SCHEMA_VERSION, 32);
    assert.equal(SCHEMA_VERSION, 32);

    const dbPath = join(root, 'ws.db');
    const db = buildLegacyWorkspaceV24(dbPath);
    assert.equal(colsOf(db, 'agent_instances').includes('model'), false, 'v24 has no agent_instances.model');

    db.exec(`INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES
      ('a1','ws','agent','auditor','Neo'),
      ('a2','ws','agent','developer','Larry')`);
    db.exec(`INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','ws','k1','G1')`);
    db.exec(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')`);
    db.exec(`INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id,model) VALUES
      ('gs1','gv1','l1','L1 auditor','l1_owner',NULL,'zai/glm-5.4'),
      ('gs2','gv1','s_dev','L2 developer','agent','a2','bailian/qwen-max'),
      ('gs3','gv1','s_empty','L2 developer 2','agent','a2','')`);
    db.exec(`UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'`);
    db.exec(`INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id)
      VALUES ('t1','ws','T001','piline:t1','g1','gv1','存量任务','a1')`);
    db.exec(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,session_key,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status)
      VALUES ('ai-l1','ws','piline:t1','t1','a1','l1','L1',1,1,0,'t001-aud','L1','root','active')`);
    db.exec(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,session_key,parent_agent_instance_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status) VALUES
      ('ai-dev','ws','piline:t1','t1','a2','s_dev','ai-l1','L2',0,2,1,'t001-dev','Dev','root/t001-dev','active'),
      ('ai-empty','ws','piline:t1','t1','a2','s_empty','ai-l1','L2',0,2,2,'t001-dev_2','Dev2','root/t001-dev_2','active'),
      ('ai-unknown','ws','piline:t1','t1','a2','s_gone','ai-l1','L2',0,2,3,'t001-dev_3','Dev3','root/t001-dev_3','active'),
      ('ai-nokey','ws','piline:t1','t1','a2',NULL,'ai-l1','L2',0,2,4,'t001-dev_4','Dev4','root/t001-dev_4','active')`);
    db.close();

    // 故障注入：025 尾部报错必须整步回滚到 v24，不泄露 model 列
    const faultDir = join(root, 'fault-migs');
    cpSync(join(here, 'db/workspace'), faultDir, { recursive: true });
    const p25 = join(faultDir, '025_instance_model.sql');
    const orig25 = readFileSync(p25, 'utf8');
    writeFileSync(p25, `${orig25}\nINSERT INTO __v25_boom__ VALUES (1);\n`);
    assert.throws(() => ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, migrationsDir: faultDir, workspaceId: 'ws', workspacePath: root }));
    const afterFail = new DatabaseSync(dbPath);
    assert.equal(afterFail.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, 24, 'rolled back to 24');
    assert.equal(colsOf(afterFail, 'agent_instances').includes('model'), false, 'agent_instances.model not leaked after rollback');
    afterFail.close();

    // 恢复并正常升到 v25
    writeFileSync(p25, orig25);
    const up = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, migrationsDir: faultDir, workspaceId: 'ws', workspacePath: root });
    assert.equal(up.schemaVersion, 32);
    const col = up.db.prepare("PRAGMA table_info('agent_sessions')").all().find(c => c.name === 'model');
    assert.ok(col && col.notnull === 1 && col.dflt_value === "''", 'v28 agent_sessions.model NOT NULL DEFAULT empty string');
    const rows = Object.fromEntries(up.db.prepare('SELECT id, model FROM agent_sessions').all().map(r => [r.id, r.model]));
    assert.deepEqual(rows, {
      'ai-l1': 'zai/glm-5.4',
      'ai-dev': 'bailian/qwen-max',
      'ai-empty': '',
      'ai-unknown': '',
      'ai-nokey': '',
    }, 'existing instances backfilled from associated graph_sessions.model');
    assert.equal(up.db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK clean');
    assert.equal(up.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok', 'integrity ok');
    up.db.close();

    // 重入幂等：再跑 ensureDatabase 零变化
    const again = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, migrationsDir: faultDir, workspaceId: 'ws', workspacePath: root });
    assert.equal(again.schemaVersion, 32);
    const rowsAgain = Object.fromEntries(again.db.prepare('SELECT id, model FROM agent_sessions').all().map(r => [r.id, r.model]));
    assert.deepEqual(rowsAgain, rows, 're-entry is idempotent');
    again.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('2. listDesignGraphs：4 态投影（未发布 / 已发布 / 刚开草稿未保存 / 保存草稿改了会话）+ 草稿不污染 publishedSessions（双端）', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {}, { globalAgents: true });
  try {
    svc.ensure('main-1');
    const baseNodes = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_dev', prompt: '写代码' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    const baseEdges = [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }];
    const pubSessions = [
      { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
      { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: 'bailian/qwen-max' },
    ];

    // (a) 从未发布
    const gUnpub = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '状态A-未发布' } }).graphs.find(x => x.name === '状态A-未发布');
    assert.equal(gUnpub.versionStatus, 'draft');
    assert.equal(gUnpub.publishedVersion, null);
    assert.equal(gUnpub.publishedVersionId, null);
    assert.equal(gUnpub.hasUnpublishedChanges, false, 'never-published draft does not mark hasUnpublishedChanges');
    assert.equal(gUnpub.publishedDefaultL1AgentId, null);
    assert.equal(gUnpub.publishedDefaultL1Name, null);
    assert.deepEqual(gUnpub.publishedSessions, []);

    // (b) 已发布无草稿
    const gPub0 = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '状态B-已发布' } }).graphs.find(x => x.name === '状态B-已发布');
    svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
      versionId: gPub0.versionId, name: gPub0.name, defaultL1AgentId: TEST_LEAD, nodes: baseNodes, edges: baseEdges, sessions: pubSessions,
    } });
    await svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: gPub0.versionId } });
    const gPub = svc.state('main-1').graphs.find(x => x.id === gPub0.id);
    assert.equal(gPub.versionStatus, 'published');
    assert.equal(gPub.publishedVersion, 1);
    assert.equal(gPub.publishedVersionId, gPub.versionId);
    assert.equal(gPub.hasUnpublishedChanges, false, 'published graph without draft has no unpublished changes');
    assert.equal(gPub.publishedDefaultL1AgentId, gPub.defaultL1AgentId);
    assert.equal(gPub.publishedDefaultL1Name, gPub.defaultL1Name);
    assert.deepEqual(gPub.publishedSessions.map(s => [s.key, s.model]), [['l1', 'zai/glm-5.4'], ['s_dev', 'bailian/qwen-max']]);

    // (c) 已发布后刚开新草稿但未保存（draft_revision === 1 且内容一致）
    svc.action({ sessionId: 'main-1', type: 'graph.newDraft', payload: { graphId: gPub.id } });
    const gFreshDraft = svc.state('main-1').graphs.find(x => x.id === gPub.id);
    assert.equal(gFreshDraft.versionStatus, 'draft');
    assert.equal(gFreshDraft.version, 2);
    assert.equal(gFreshDraft.publishedVersion, 1);
    assert.equal(gFreshDraft.publishedVersionId, gPub.versionId);
    assert.notEqual(gFreshDraft.versionId, gFreshDraft.publishedVersionId);
    assert.equal(gFreshDraft.hasUnpublishedChanges, false, 'fresh untouched draft has hasUnpublishedChanges === false');
    assert.equal(gFreshDraft.publishedDefaultL1AgentId, gPub.defaultL1AgentId);
    assert.equal(gFreshDraft.publishedDefaultL1Name, gPub.defaultL1Name);
    assert.deepEqual(gFreshDraft.publishedSessions.map(s => [s.key, s.model]), [['l1', 'zai/glm-5.4'], ['s_dev', 'bailian/qwen-max']]);

    // (d) 保存草稿并修改会话（模型与 L1 变更），publishedSessions 与 publishedDefaultL1 仍保持 v1 不可变快照
    svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
      versionId: gFreshDraft.versionId, name: gFreshDraft.name, defaultL1AgentId: TEST_DEV,
      nodes: baseNodes, edges: baseEdges,
      sessions: [
        { key: 'l1', name: 'L1 test_dev', kind: 'l1_owner', model: 'anthropic/claude-sonnet' },
        { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: 'openai/gpt-5' },
      ],
    } });
    const gEditedDraft = svc.state('main-1').graphs.find(x => x.id === gPub.id);
    assert.equal(gEditedDraft.versionStatus, 'draft');
    assert.equal(gEditedDraft.publishedVersion, 1);
    assert.equal(gEditedDraft.publishedVersionId, gPub.versionId);
    assert.equal(gEditedDraft.hasUnpublishedChanges, true, 'saved draft marks hasUnpublishedChanges === true');
    assert.equal(gEditedDraft.defaultL1AgentId, TEST_DEV, 'draft defaultL1 updated');
    assert.equal(gEditedDraft.publishedDefaultL1AgentId, TEST_LEAD, 'publishedDefaultL1 stays on v1');
    assert.deepEqual(gEditedDraft.sessions.map(s => [s.key, s.model]), [['l1', 'anthropic/claude-sonnet'], ['s_dev', 'openai/gpt-5']], 'draft sessions reflect edits');
    assert.deepEqual(gEditedDraft.publishedSessions.map(s => [s.key, s.model]), [['l1', 'zai/glm-5.4'], ['s_dev', 'bailian/qwen-max']], 'publishedSessions unaffected by draft edits');

    // (e) 发布 v2 后：hasUnpublishedChanges 回到 false，publishedSessions 更新到 v2
    await svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: gEditedDraft.versionId } });
    const gPub2 = svc.state('main-1').graphs.find(x => x.id === gPub.id);
    assert.equal(gPub2.versionStatus, 'published');
    assert.equal(gPub2.publishedVersion, 2);
    assert.equal(gPub2.publishedVersionId, gPub2.versionId);
    assert.equal(gPub2.hasUnpublishedChanges, false);
    assert.deepEqual(gPub2.publishedSessions.map(s => [s.key, s.model]), [['l1', 'anthropic/claude-sonnet'], ['s_dev', 'openai/gpt-5']]);

    // 全局作用域同样完整支持 4 态
    const gg0 = svc.globalAction({ type: 'graph.create', payload: { name: '全局4态流' } }).graphs.find(x => x.name === '全局4态流');
    assert.equal(gg0.publishedVersion, null);
    assert.equal(gg0.publishedVersionId, null);
    assert.equal(gg0.hasUnpublishedChanges, false);
    assert.deepEqual(gg0.publishedSessions, []);
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: gg0.versionId, name: gg0.name, defaultL1AgentId: TEST_LEAD, nodes: baseNodes, edges: baseEdges, sessions: pubSessions,
    } });
    await svc.globalAction({ type: 'graph.publish', payload: { versionId: gg0.versionId } });
    const ggPub = svc.globalDesignState().graphs.find(x => x.id === gg0.id);
    assert.equal(ggPub.publishedVersion, 1);
    assert.equal(ggPub.publishedVersionId, ggPub.versionId);
    assert.equal(ggPub.hasUnpublishedChanges, false);
    assert.deepEqual(ggPub.publishedSessions.map(s => [s.key, s.model]), [['l1', 'zai/glm-5.4'], ['s_dev', 'bailian/qwen-max']]);
    svc.globalAction({ type: 'graph.newDraft', payload: { graphId: gg0.id } });
    const ggFresh = svc.globalDesignState().graphs.find(x => x.id === gg0.id);
    assert.equal(ggFresh.hasUnpublishedChanges, false, 'global fresh untouched draft hasUnpublishedChanges === false');
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: ggFresh.versionId, name: ggFresh.name, defaultL1AgentId: TEST_LEAD, nodes: baseNodes, edges: baseEdges,
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'openai/gpt-5' },
        { key: 's_dev', name: 'L2 test_dev', kind: 'agent', agentId: TEST_DEV, model: '' },
      ],
    } });
    const ggEdited = svc.globalDesignState().graphs.find(x => x.id === gg0.id);
    assert.equal(ggEdited.hasUnpublishedChanges, true, 'global saved draft hasUnpublishedChanges === true');
    assert.deepEqual(ggEdited.publishedSessions.map(s => [s.key, s.model]), [['l1', 'zai/glm-5.4'], ['s_dev', 'bailian/qwen-max']], 'global publishedSessions stays on v1');
  } finally { close(svc, root); }
});

test('3. createTask / runTask 传入 sessionModels：覆盖、显式清空不回退、继承默认、agentOptions、node.ready、piline_task_get、非法拒绝', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  const activations = [];
  svc.attachRuntime(withTopLevelSessions({
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        activations.push(spec);
        return { childId: `l1-child-${activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'm1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    /* v0.4.0：引擎代为派生 L2 时要挂在 L1 的会话树下，L1 须可取为在线 Agent。 */
    agents: { get: id => (id === 'main-1' || String(id).startsWith('l1-child-') ? { id } : undefined) },
  }));
  try {
    svc.ensure('main-1');
    // 验证 piline_run tool schema 暴露 sessionModels
    const defs = {};
    const dispose = registerAutomation({
      inject: null, get: () => null, skills: null, commands: null,
      tools: { register: def => { defs[def.name] = def; } },
      on: () => {}, effect: fn => { fn(); return () => {}; },
      profileContext: ctx.profileContext, workspaceRegistry: ctx.workspaceRegistry,
    }, svc);
    try {
      const smProp = defs.piline_run?.parameters?.properties?.sessionModels;
      assert.ok(smProp && smProp.type === 'object' && smProp.additionalProperties?.type === 'string', 'piline_run schema declares sessionModels');
    } finally { dispose?.(); }
    // registerAutomation 覆盖了 runtime，恢复 fakeRuntime
    svc.attachRuntime(withTopLevelSessions({
      subagents: {
        getProvider: name => (name === 'spawn' ? { name, capabilities: { agentOptions: true }, prepareContinuable: async () => ({}) } : undefined),
        startActivation: async spec => {
          activations.push(spec);
          return { childId: `l1-child-${activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
        },
        sendMessage: async () => 'm1',
        rootOf: () => ({ id: 'main-1' }),
        listDescendants: async () => [],
      },
      agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    }));

    const g0 = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '任务覆盖模型流' } }).graphs.find(x => x.name === '任务覆盖模型流');
    svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
      versionId: g0.versionId, name: g0.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n_dev', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_dev', prompt: '实现功能' },
        { key: 'n_qa', name: '复核', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_qa', prompt: '复核质量' },
        { key: 'n_l1', name: '总控', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', sessionKey: 'l1', prompt: 'L1 总结' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [
        { fromKey: 'start', toKey: 'n_dev' },
        { fromKey: 'start', toKey: 'n_qa' },
        { fromKey: 'n_dev', toKey: 'n_l1' },
        { fromKey: 'n_qa', toKey: 'n_l1' },
        { fromKey: 'n_l1', toKey: 'end' },
      ],
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
        { key: 's_dev', name: 'L2 dev', kind: 'agent', agentId: TEST_DEV, model: 'bailian/qwen-max' },
        { key: 's_qa', name: 'L2 qa', kind: 'agent', agentId: TEST_DEV, model: 'openai/gpt-5' },
      ],
    } });
    await svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: g0.versionId } });

    // 场景 A：覆盖 l1（anthropic/claude-sonnet）、显式清空 s_dev（''）、未传 s_qa（继承 openai/gpt-5）
    const runA = await svc.runTask({
      graphId: g0.id,
      title: '覆盖与清空任务',
      description: '验证任务级模型覆盖与显式清空',
      sessionModels: { ' l1 ': ' anthropic/claude-sonnet ', s_dev: '' },
    }, { id: 'main-1' });

    assert.deepEqual(activations[0].agentOptions, { provider: 'anthropic', model: 'claude-sonnet' }, 'L1 startActivation receives split { provider, model } from overridden l1');

    const instMapA = Object.fromEntries(svc.db.prepare('SELECT session_key, model FROM agent_sessions WHERE task_id=?').all(runA.taskId).map(r => [r.session_key, r.model]));
    assert.deepEqual(instMapA, { l1: 'anthropic/claude-sonnet', s_dev: '', s_qa: 'openai/gpt-5' }, 'agent_sessions persisted task-level sessionModels');

    // state() 与 scopedState() 投影均暴露 instances[].model
    const wsInsts = svc.state('main-1').instances.filter(i => i.taskId === runA.taskId);
    assert.equal(wsInsts.find(i => i.sessionKey === 'l1')?.model, 'anthropic/claude-sonnet');
    assert.equal(wsInsts.find(i => i.sessionKey === 's_dev')?.model, '');
    assert.equal(wsInsts.find(i => i.sessionKey === 's_qa')?.model, 'openai/gpt-5');
    const scopedInsts = svc.scopedState(runA.taskId).instances;
    assert.ok(scopedInsts.some(i => i.kind === 'L1' && i.model === 'anthropic/claude-sonnet'), 'scopedState exposes instance model');
    assertLosslessJson(assert, svc.scopedState(runA.taskId), 'scopedState');

    // effectiveNodeRuntime：覆盖生效；显式清空返回 null 绝不回退工作流默认 bailian/qwen-max；未传继承 openai/gpt-5
    const nodeA = key => svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(runA.taskId, key);
    const rtStart = svc.effectiveNodeRuntime(svc.db, runA.taskId, nodeA('start'));
    assert.equal(rtStart.model, 'anthropic/claude-sonnet');
    assert.equal(rtStart.modelProvider, 'anthropic');
    assert.equal(rtStart.modelId, 'claude-sonnet');
    assert.equal(rtStart.sessionKey, 'l1');

    const rtDev = svc.effectiveNodeRuntime(svc.db, runA.taskId, nodeA('n_dev'));
    assert.equal(rtDev.model, null, 'explicitly cleared L2 session returns null instead of falling back to workflow default');
    assert.equal(rtDev.modelProvider, null);
    assert.equal(rtDev.modelId, null);
    assert.equal(rtDev.sessionKey, 's_dev');

    const rtQa = svc.effectiveNodeRuntime(svc.db, runA.taskId, nodeA('n_qa'));
    assert.equal(rtQa.model, 'openai/gpt-5');
    assert.equal(rtQa.modelProvider, 'openai');
    assert.equal(rtQa.modelId, 'gpt-5');
    assert.equal(rtQa.sessionKey, 's_qa');

    const rtL1Node = svc.effectiveNodeRuntime(svc.db, runA.taskId, nodeA('n_l1'));
    assert.equal(rtL1Node.model, 'anthropic/claude-sonnet');
    assert.equal(rtL1Node.modelProvider, 'anthropic');
    assert.equal(rtL1Node.modelId, 'claude-sonnet');

    // 完成开始节点 S → n_dev / n_qa 就绪。v0.4.0：执行者没有在线会话，由引擎代为派生 L2，模型直接传给派生调用。
    passStartNode(svc, runA.l1SessionId, runA.taskId);
    assert.equal(await sweepSpawnL2(svc), 2, 'the engine spawned both L2 executors');
    const spawnOf = key => {
      const instKey = key === 'n_dev' ? 's_dev' : 's_qa';
      const instId = svc.db.prepare('SELECT id FROM agent_sessions WHERE task_id=? AND session_key=?').get(runA.taskId, instKey).id;
      return activations.find(a => String(a.name).includes(instKey)) || null;
    };
    const spawnedSpecs = activations.slice(1); // [0] is the L1
    assert.equal(spawnedSpecs.length, 2);
    const byModel = spawnedSpecs.map(a => a.agentOptions ? `${a.agentOptions.provider}/${a.agentOptions.model}` : null).sort();
    assert.deepEqual(byModel, [null, 'openai/gpt-5'].sort(), 'explicitly cleared s_dev spawns with no model (DSH default); s_qa inherits openai/gpt-5');
    const pDev = svc.db.prepare(`SELECT d.payload_json FROM dispatches d JOIN nodes n ON n.id=d.node_id WHERE d.task_id=? AND d.type='node.ready' AND n.template_node_key='n_dev' ORDER BY d.created_at DESC LIMIT 1`).get(runA.taskId);
    assert.ok(pDev, 'n_dev node.ready was enqueued for the engine-spawned L2');
    const pDevJ = JSON.parse(pDev.payload_json);
    assert.equal(pDevJ.sessionKey, 's_dev');
    assert.equal(pDevJ.model, null);
    assert.equal(pDevJ.modelProvider, null);
    assert.equal(pDevJ.modelId, null);
    const pQa = JSON.parse(svc.db.prepare(`SELECT d.payload_json FROM dispatches d JOIN nodes n ON n.id=d.node_id WHERE d.task_id=? AND d.type='node.ready' AND n.template_node_key='n_qa' ORDER BY d.created_at DESC LIMIT 1`).get(runA.taskId).payload_json);
    assert.equal(pQa.sessionKey, 's_qa');
    assert.equal(pQa.model, 'openai/gpt-5');
    assert.equal(pQa.modelProvider, 'openai');
    assert.equal(pQa.modelId, 'gpt-5');
    const spawnQa = spawnedSpecs.find(a => a.agentOptions?.model === 'gpt-5');
    assert.ok(spawnQa, 'the s_qa executor is actually started on its overridden model');
    const spawnDev = spawnedSpecs.find(a => a !== spawnQa);
    assert.equal('agentOptions' in spawnDev, false, 'the s_dev executor is started without a model override');

    // piline_task_get 返回 sessions 与 nodes 上的完整模型信息（且无损 JSON）
    const taskGet = svc.getTaskForAgent(runA.l1SessionId, {});
    assertLosslessJson(assert, taskGet, 'piline_task_get');
    assert.equal(taskGet.sessions.length, 3);
    assert.equal(taskGet.sessions[0].kind, 'L1', 'L1 session ordered first');
    assert.equal(taskGet.sessions[0].sessionKey, 'l1');
    assert.equal(taskGet.sessions[0].sessionName, 'L1 test_lead');
    assert.equal(taskGet.sessions[0].model, 'anthropic/claude-sonnet');
    assert.equal(taskGet.sessions[0].modelProvider, 'anthropic');
    assert.equal(taskGet.sessions[0].modelId, 'claude-sonnet');
    const sessDev = taskGet.sessions.find(s => s.sessionKey === 's_dev');
    assert.equal(sessDev.model, null);
    assert.equal(sessDev.modelProvider, null);
    assert.equal(sessDev.modelId, null);
    const sessQa = taskGet.sessions.find(s => s.sessionKey === 's_qa');
    assert.equal(sessQa.model, 'openai/gpt-5');
    assert.equal(sessQa.modelProvider, 'openai');
    assert.equal(sessQa.modelId, 'gpt-5');
    const getNodeQa = taskGet.nodes.find(n => n.name === '复核');
    assert.equal(getNodeQa.sessionKey, 's_qa');
    assert.equal(getNodeQa.model, 'openai/gpt-5');
    assert.equal(getNodeQa.modelProvider, 'openai');
    assert.equal(getNodeQa.modelId, 'gpt-5');
    const getNodeDev = taskGet.nodes.find(n => n.name === '实现');
    assert.equal(getNodeDev.sessionKey, 's_dev');
    assert.equal(getNodeDev.model, null);

    // 场景 B：显式清空 L1 模型（''）→ startActivation 不传 agentOptions，且 S/E 返回 null 不回退 zai/glm-5.4
    const runB = await svc.runTask({
      graphId: g0.id,
      title: '清空L1任务',
      description: '显式清空 L1 模型',
      sessionModels: { l1: '', s_qa: 'zai/glm-5.3-flash' },
    }, { id: 'main-1' });
    assert.equal('agentOptions' in activations[1], false, 'explicitly cleared l1 omits agentOptions');
    const startB = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='start'").get(runB.taskId);
    assert.equal(svc.effectiveNodeRuntime(svc.db, runB.taskId, startB).model, null, 'cleared l1 does not fall back to workflow default');

    // 场景 C：非法 sessionModels 一律拒绝（task/invalid-model, status 400）且不落孤儿任务
    const beforeTasks = svc.db.prepare('SELECT count(*) n FROM tasks').get().n;
    for (const bad of [null, [], 'zai/glm-5.4', { l1: 'bare-model' }, { l1: 'a/b/c' }, { s_dev: 'zai/' }, { s_dev: '/glm' }, { s_dev: 'zai/glm 5' }]) {
      assert.throws(
        () => svc.action({ sessionId: 'main-1', type: 'task.create', payload: { graphId: g0.id, title: '非法模型任务', description: 'desc', sessionModels: bad } }),
        e => e.code === 'task/invalid-model' && e.status === 400,
        `createTask rejects invalid sessionModels: ${JSON.stringify(bad)}`,
      );
      await assert.rejects(
        () => svc.runTask({ graphId: g0.id, title: '非法模型启动', description: 'desc', sessionModels: bad }, { id: 'main-1' }),
        e => e.code === 'task/invalid-model' && e.status === 400,
        `runTask rejects invalid sessionModels: ${JSON.stringify(bad)}`,
      );
    }
    assert.equal(svc.db.prepare('SELECT count(*) n FROM tasks').get().n, beforeTasks, 'rejected sessionModels leaves no orphan task');
  } finally { close(svc, root); }
});

test('4. splitProviderModel 单元测试：合法 / 含多斜杠 / 空 / 无斜杠 / 缺段 / 含空白 + service re-export', () => {
  assert.equal(sharedSplitProviderModel, serviceSplitProviderModel, 'service.ts re-exports shared splitProviderModel');

  // 合法
  assert.deepEqual(sharedSplitProviderModel('zai/glm-5.4'), { provider: 'zai', model: 'glm-5.4' });
  assert.deepEqual(sharedSplitProviderModel('  bailian/qwen-plus  '), { provider: 'bailian', model: 'qwen-plus' });
  assert.deepEqual(sharedSplitProviderModel('anthropic/claude-sonnet-4-5'), { provider: 'anthropic', model: 'claude-sonnet-4-5' });

  // 含多斜杠
  assert.equal(sharedSplitProviderModel('a/b/c'), null);
  assert.equal(sharedSplitProviderModel('openrouter/anthropic/claude'), null);

  // 空
  assert.equal(sharedSplitProviderModel(''), null);
  assert.equal(sharedSplitProviderModel('   '), null);
  assert.equal(sharedSplitProviderModel(null), null);
  assert.equal(sharedSplitProviderModel(undefined), null);

  // 无斜杠
  assert.equal(sharedSplitProviderModel('glm-5.4'), null);
  assert.equal(sharedSplitProviderModel('zai:glm-5.4'), null);

  // 缺段
  assert.equal(sharedSplitProviderModel('zai/'), null);
  assert.equal(sharedSplitProviderModel('/glm-5.4'), null);
  assert.equal(sharedSplitProviderModel('/'), null);

  // 内部空白
  assert.equal(sharedSplitProviderModel('zai/glm 5.4'), null);
  assert.equal(sharedSplitProviderModel('z ai/glm-5.4'), null);
});
