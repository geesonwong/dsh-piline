// 第 15 轮 WT 任务表 · 第一阶段（无客户端改动）：
// ① 迁移 011 给 tasks 加 module（默认空串、可读写），global 链有占位迁移保持版本齐平；
// ② 列配置 action `task.columns.get/set` 的校验与持久化（global_settings 按工作区出键）；
// ③ state()/scopedState() 节点带执行实例 session id（assigneeSessionId）。
// 第二阶段（客户端任务表）另测，界面部分由 Lead 浏览器实测。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, seedLocalTestWorkflow, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { openDemo, seedDemo } from '../fixtures/demo-fixture.mjs';
import { ensureDatabase, SCHEMA_VERSION, GLOBAL_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { createLegacyGlobalDb } from '../fixtures/legacy-db.mjs';
import { registerAutomation } from '../../lib/host/tools.js';
import { pickTaskPatch } from '../../lib/host/domain/task-fields.js';
import { DEFAULT_TASK_COLUMNS, TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS, normalizeTaskColumns } from '../../lib/host/domain/task-layout.js';

const here = new URL('../..', import.meta.url).pathname;
const workspaceSchema = join(here, 'db/workspace/schema.sql');
const globalSchema = join(here, 'db/global/schema.sql');
const v1Schema = join(here, 'db/workspace/schema-v1.sql');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-wt-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => ({ childId: 'child-1', name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

test('migration 011/012 upgrades to the current schema with the module default', () => {
  const { root, ws } = make();
  const dbPath = join(ws, '.piline', 'piline.db');
  try {
    mkdirSync(join(ws, '.piline'), { recursive: true });
    const old = new DatabaseSync(dbPath);
    old.exec('PRAGMA foreign_keys=ON');
    old.exec(readFileSync(v1Schema, 'utf8'));
    old.prepare("INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)").run('ws-1', ws);
    old.close();

    const upgraded = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: workspaceSchema, workspaceId: 'ws-1', workspacePath: ws });
    const db = upgraded.db;
    assert.equal(db.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, SCHEMA_VERSION);
    assert.equal(SCHEMA_VERSION, 34, 'schema version bumped to v34 (merge legacy clone:agent rows)');
    const col = db.prepare("SELECT * FROM pragma_table_info('tasks') WHERE name='module'").get();
    assert.ok(col, 'tasks.module exists after migration');
    assert.equal(col.type, 'TEXT');
    assert.equal(col.notnull, 1, 'module is NOT NULL');
    assert.equal(col.dflt_value, "''", 'module defaults to the empty string');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'foreign keys intact');
    db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('global independent migration chain upgrades v10 -> v18 cleanly without placeholder files', () => {
  const { root } = make();
  const dbPath = join(root, 'global.db');
  try {
    const old = createLegacyGlobalDb(dbPath, 10, { instanceId: 'test' });
    old.close();
    const upgraded = ensureDatabase(dbPath, { kind: 'global', schemaPath: globalSchema, instanceId: 'test' });
    assert.equal(upgraded.db.prepare('SELECT schema_version FROM global_meta WHERE id=1').get().schema_version, GLOBAL_SCHEMA_VERSION);
    const applied = upgraded.db.prepare('SELECT version, name FROM schema_migrations ORDER BY version').all();
    assert.ok(applied.some(r => r.version === 12 && r.name === '012_node_sort_order.sql'), '012 ran and recorded');
    assert.ok(applied.some(r => r.version === 17 && r.name === '017_owned_skills.sql'), '017 ran and recorded');
    assert.ok(applied.some(r => r.version === 18 && r.name === '018_v2_restructure.sql'), '018 ran and recorded');
    assert.equal(upgraded.db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='tasks'").get().n, 0, 'global has no workspace tasks table');
    assert.equal(upgraded.db.prepare('PRAGMA foreign_key_check').all().length, 0);
    upgraded.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('module: defaults to "", trims on write, round-trips through state and the panel action', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const demo = openDemo(svc).tasks[0];
    assert.equal(demo.module, '', 'fixture task has an empty module');
    const graph = svc.state().graphs[0];
    const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '模块任务', description: '模块正文', module: '  工作区任务页  ' } });
    const created = s1.tasks.find(t => t.title === '模块任务');
    assert.equal(created.module, '工作区任务页', 'module is trimmed at creation');
    const s2 = svc.action({ type: 'task.update', payload: { taskId: created.id, module: 'Agent' } });
    assert.equal(s2.tasks.find(t => t.id === created.id).module, 'Agent', 'panel action can change module');
    const s3 = svc.action({ type: 'task.update', payload: { taskId: created.id, module: '' } });
    assert.equal(s3.tasks.find(t => t.id === created.id).module, '', 'module can be cleared');
    assert.throws(() => svc.action({ type: 'task.update', payload: { taskId: created.id, module: 'x'.repeat(101) } }), /100 characters/);
    const plain = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '无模块任务', description: '无模块正文' } });
    assert.equal(plain.tasks.find(t => t.title === '无模块任务').module, '');
  } finally { close(svc, root); }
});

test('module is a whitelisted piline_task_update field and is rejected on non-editable fields', () => {
  assert.equal(pickTaskPatch({ module: '  M  ' }).module, 'M');
  assert.throws(() => pickTaskPatch({ status: 'done' }), /not editable/);
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const demo = openDemo(svc).tasks[0];
    svc.bindTaskSession({ taskId: demo.id, role: 'L1', sessionId: 'l1-mod', agentId: null });
    const s1 = svc.updateTaskFields('l1-mod', { module: 'UI 模块' });
    assert.equal(s1.tasks.find(t => t.id === demo.id).module, 'UI 模块');
    assert.throws(() => svc.updateTaskFields('l1-mod', { module: 'y'.repeat(101) }), /100 characters/);
  } finally { close(svc, root); }
});

test('piline_run stores the optional module', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
    svc.state();
    seedLocalTestWorkflow(svc.db);
    const graph = svc.state().graphs.find(g => g.id === 'local-test-flow');
    const run = await svc.runTask({ graphId: graph.id, title: '带模块的任务', description: '带模块正文', module: ' 发布 ' }, { id: 'main-1' });
    assert.equal(svc.state().tasks.find(t => t.id === run.taskId).module, '发布');
  } finally { close(svc, root); }
});

test('task column config: defaults, normalization rules and the required-column guard', () => {
  assert.deepEqual(TASK_COLUMN_IDS, ['id', 'title', 'priority', 'module', 'stage', 'owner', 'progress', 'updated', 'status']);
  assert.deepEqual(DEFAULT_TASK_COLUMNS, TASK_COLUMN_IDS, 'default order is the full column list');
  assert.deepEqual([...TASK_REQUIRED_COLUMNS], ['title'], '调整 30：只有任务名必显，其余列都可移除');
  const reordered = ['title', 'status', 'id', 'updated', 'stage'];
  assert.deepEqual(normalizeTaskColumns(reordered), reordered, 'a valid subset keeps the caller order');
  assert.deepEqual(normalizeTaskColumns([' status ', 'id', 'title', 'stage']), ['status', 'id', 'title', 'stage'], 'ids are trimmed');
  assert.deepEqual(normalizeTaskColumns(['id', 'title', 'status']), ['id', 'title', 'status'], '去掉 stage 是合法子集');
  assert.throws(() => normalizeTaskColumns(['id', 'status']), /required task columns cannot be removed: title/);
  assert.throws(() => normalizeTaskColumns(['id', 'title', 'title', 'stage', 'status']), /duplicate task column: title/);
  assert.throws(() => normalizeTaskColumns(['id', 'title', 'stage', 'status', 'nope']), /unknown task column: nope/);
  assert.throws(() => normalizeTaskColumns('id,title'), /must be an array/);
});

test('task column config action: round-trip, catalog flags, persistence and 400 on invalid input', () => {
  const { root, ctx } = make();
  try {
    const svc = newTestService(ctx, {});
    const initial = svc.state();
    assert.deepEqual(initial.taskColumns, DEFAULT_TASK_COLUMNS, 'first read returns the default order');
    assert.equal(initial.taskColumnCatalog.find(c => c.id === 'title').required, true);
  for (const id of ['id', 'stage', 'status']) assert.equal(initial.taskColumnCatalog.find(c => c.id === id).required, false, `${id} 不再必显`);
    assert.equal(initial.taskColumnCatalog.find(c => c.id === 'owner').required, false);

    const columns = ['status', 'id', 'title', 'module', 'stage', 'updated', 'owner', 'priority', 'progress'];
    const set = svc.action({ type: 'task.columns.set', payload: { columns } });
    assert.deepEqual(set.taskColumns, columns, 'set returns the new order');
    assert.deepEqual(svc.action({ type: 'task.columns.get', payload: {} }).taskColumns, columns, 'get reads it back');
    svc.close();

    const again = newTestService(ctx, {});
    try {
      assert.deepEqual(again.state().taskColumns, columns, 'order survives a full service restart (global_settings)');
      assert.throws(
        () => again.action({ type: 'task.columns.set', payload: { columns: ['id', 'status', 'stage'] } }),
        e => e.code === 'task.columns/invalid' && /title/.test(e.message), 'removing a required column (title) is rejected');
      assert.deepEqual(again.action({ type: 'task.columns.set', payload: { columns: ['id', 'title', 'status'] } }).taskColumns, ['id', 'title', 'status'], 'stage / status / id 可以移除');
      assert.deepEqual(again.action({ type: 'task.columns.set', payload: { columns } }).taskColumns, columns, '恢复顺序');
      assert.throws(
        () => again.action({ type: 'task.columns.set', payload: { columns: ['id', 'title', 'title', 'stage', 'status'] } }),
        e => e.code === 'task.columns/invalid' && /duplicate/.test(e.message), 'duplicates are rejected');
      assert.throws(
        () => again.action({ type: 'task.columns.set', payload: { columns: ['id', 'title', 'stage', 'status', 'bogus'] } }),
        e => e.code === 'task.columns/invalid' && /unknown/.test(e.message), 'unknown columns are rejected');
      assert.deepEqual(again.state().taskColumns, columns, 'a rejected write leaves the stored order untouched');

      /* 脏数据（人为写坏 workspace_settings）不得把面板打空：读回落默认顺序。 */
      again.db.prepare("INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES ('task_columns',?,?)").run('{not json', Date.now());
      assert.deepEqual(again.state().taskColumns, DEFAULT_TASK_COLUMNS, 'corrupt stored value falls back to the default');

      /* 平滑迁回：若 workspace_settings 缺行而 global_settings 存在旧键，自动迁回并清旧键。 */
      again.db.prepare("DELETE FROM workspace_settings WHERE key='task_columns'").run();
      const legacyCols = ['id', 'title', 'stage', 'status', 'owner'];
      again.global.prepare('INSERT OR REPLACE INTO global_settings (key,value,updated_at) VALUES (?,?,?)').run(again.taskColumnsKey(), JSON.stringify(legacyCols), Date.now());
      assert.deepEqual(again.state().taskColumns, legacyCols, 'legacy global_settings task.columns migrates seamlessly');
      assert.equal(again.db.prepare("SELECT value FROM workspace_settings WHERE key='task_columns'").get()?.value, JSON.stringify(legacyCols), 'migrated into workspace_settings');
      assert.equal(again.global.prepare('SELECT value FROM global_settings WHERE key=?').get(again.taskColumnsKey()), undefined, 'legacy key cleaned up from global_settings');
    } finally { again.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('node rows carry the executing instance session id (state and scoped detail)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
    svc.state();
    seedLocalTestWorkflow(svc.db);
    const graph = svc.state().graphs.find(g => g.id === 'local-test-flow');
    const run = await svc.runTask({ graphId: graph.id, title: '会话任务', description: '会话正文' }, { id: 'main-1' });
    const task = svc.state().tasks.find(t => t.id === run.taskId);
    const assigned = task.nodes.filter(n => n.assigneeSessionId);
    assert.ok(assigned.length > 0, 'normal nodes carry an assignee instance');
    for (const n of task.nodes) assert.ok('assigneeSessionId' in n, `${n.displayId} exposes assigneeSessionId`);
    assert.ok(task.nodes.some(n => !n.assigneeSessionId && n.assigneeSessionId === null),
      'an instance-less node reads null instead of a stale session');
    svc.db.prepare("UPDATE agent_sessions SET session_id='sess-node-1' WHERE id=?").run(assigned[0].assigneeSessionId);
    /* 2026-12-11：节点上的实例是建任务时预指派的（真人环节也会预指派任务负责人的实例），
     * 光有实例、有会话，不代表它正在做这个环节。没在执行的环节不能指向那个会话——
     * 真人环节点了会打开任务负责人的对话。 */
    const idleRead = svc.state().tasks.find(t => t.id === run.taskId).nodes.find(n => n.id === assigned[0].id);
    assert.equal(idleRead.assigneeRuntimeSessionId, null, 'an instance session alone does not make the node open it');
    svc.db.prepare("UPDATE nodes SET status='running', is_ready=0 WHERE id=?").run(assigned[0].id);
    const reread = svc.state().tasks.find(t => t.id === run.taskId).nodes.find(n => n.id === assigned[0].id);
    assert.equal(reread.assigneeRuntimeSessionId, 'sess-node-1', 'state() joins the session of the instance executing the node');
    const scoped = svc.scopedState(run.taskId).tasks[0].nodes.find(n => n.id === assigned[0].id);
    assert.equal(scoped.assigneeRuntimeSessionId, 'sess-node-1', 'scoped task detail joins it too');
    /* 另一条实例保持原绑定，证明 join 是按节点各自实例取，不是整任务一个值。 */
    const other = assigned.find(n => n.assigneeRuntimeSessionId !== assigned[0].assigneeRuntimeSessionId);
    if (other) {
      const otherRow = svc.state().tasks.find(t => t.id === run.taskId).nodes.find(n => n.id === other.id);
      assert.notEqual(otherRow.assigneeRuntimeSessionId, 'sess-node-1');
    }
  } finally { close(svc, root); }
});

test('piline_run / piline_task_update accept module through the registered tool wrapper', async () => {
  const { root, ctx } = make();
  const registered = new Map();
  ctx.tools = { register: (def) => { registered.set(def.name, def); return () => registered.delete(def.name); } };
  const svc = newTestService(ctx, {});
  const dispose = registerAutomation(ctx, svc);
  try {
    svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
    svc.state();
    seedLocalTestWorkflow(svc.db);
    const graph = svc.state().graphs.find(g => g.id === 'local-test-flow');
    const runTool = registered.get('piline_run');
    assert.ok(runTool, 'piline_run is registered');
    assert.ok(runTool.parameters.properties.module, 'piline_run schema exposes module');
    const run = await runTool.execute({ graphId: graph.id, title: '工具模块任务', description: '工具模块正文', module: '模块A' },
      { agent: { id: 'main-1' }, callId: 'c-mod-1' });
    assert.equal(svc.state().tasks.find(t => t.id === run.taskId).module, '模块A', 'module lands through piline_run');

    const updTool = registered.get('piline_task_update');
    assert.ok(updTool, 'piline_task_update is registered');
    assert.ok(updTool.parameters.properties.module, 'piline_task_update schema exposes module');
    svc.bindTaskSession({ taskId: run.taskId, role: 'L1', sessionId: 'l1-tool-mod', agentId: null });
    const updated = await updTool.execute({ module: '模块B' }, { agent: { id: 'l1-tool-mod' }, callId: 'c-mod-2' });
    assert.equal(updated.tasks.find(t => t.id === run.taskId).module, '模块B', 'module edits through piline_task_update');
  } finally {
    dispose();
    close(svc, root);
  }
});
