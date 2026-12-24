/* v0.4.0 M2：Task 暂停升格与归档分离（迁移 027）。
   覆盖：仅 running 可暂停、仅 paused 可恢复、归档只限终态且不改状态、迁移把旧 paused 行转正、
   pausePhase 两段显示（draining/paused）、outcome 随视图返回。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureDatabase } from '../../lib/host/core/migrator.js';
import { newTestService, TEST_DEV, TEST_LEAD } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
const wsSchemaPath = join(here, 'db/workspace/schema.sql');
const SESSION = 'main-1';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-task-pause-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}
function publishGraph(svc, name) {
  const created = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } });
  const g = created.graphs.find(x => x.name === name) || created.graphs[0];
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [
      { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
      { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }],
  } });
  svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  return g;
}
function createTask(svc, name) {
  const g = publishGraph(svc, name);
  const t = svc.createTaskRow({ graphId: g.id, title: '暂停状态测试', description: 'D' });
  return t.id;
}

test('仅 running 可暂停；仅 paused 可恢复；其他状态 409', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const taskId = createTask(svc, '暂停流转');
    const task = (id = taskId) => svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(id);
    assert.equal(task().status, 'not_started');
    assert.throws(() => svc.pauseTask({ taskId }), e => e.status === 409, 'not_started 不可暂停');
    svc.startTask({ taskId });
    assert.equal(task().status, 'running');
    assert.throws(() => svc.resumeTask({ taskId }), e => e.status === 409, 'running 不可恢复');

    svc.pauseTask({ taskId });
    assert.equal(task().status, 'paused');
    assert.equal(task().status_reason, null, '暂停不再写 status_reason');
    assert.throws(() => svc.pauseTask({ taskId }), e => e.status === 409, 'paused 不可再暂停');

    svc.resumeTask({ taskId });
    assert.equal(task().status, 'running');
    assert.throws(() => svc.resumeTask({ taskId }), e => e.status === 409, 'running 不可再次恢复');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('归档只允许 completed / terminated（否则 409），且不改 status / outcome / closed_at', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const taskId = createTask(svc, '归档分离');
    svc.startTask({ taskId });
    assert.throws(() => svc.archiveTaskUI({ taskId }), e => e.status === 409, 'running 任务不可归档');
    /* completed：归档只写 archived_at，其余字段原样。 */
    svc.db.prepare("UPDATE tasks SET status='completed', outcome='success', closed_at=1700000000000 WHERE id=?").run(taskId);
    svc.archiveTaskUI({ taskId });
    const completed = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(taskId);
    assert.equal(completed.status, 'completed');
    assert.equal(completed.outcome, 'success');
    assert.equal(completed.closed_at, 1700000000000);
    assert.ok(completed.archived_at > 0, 'archived_at 已打标');
    const view = svc.state().tasks.find(t => t.id === taskId);
    assert.equal(view.status, 'done');
    assert.equal(view.outcome, 'success', '任务视图带 outcome');
    /* terminated：同样只打归档标记。 */
    const t2 = createTask(svc, '归档终止'); svc.startTask({ taskId: t2 });
    svc.db.prepare("UPDATE tasks SET status='terminated', outcome='cancel', closed_at=1700000001000 WHERE id=?").run(t2);
    svc.archiveTaskUI({ taskId: t2 });
    const term = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(t2);
    assert.equal(term.status, 'terminated');
    assert.equal(term.outcome, 'cancel');
    assert.equal(term.closed_at, 1700000001000);
    assert.ok(term.archived_at > 0);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('pausePhase 两段显示（D10）：有环节 running → draining；没有 → paused', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.ensure(SESSION);
    const a = createTask(svc, '暂停收尾中'); svc.startTask({ taskId: a });
    svc.db.prepare("UPDATE nodes SET status='running', is_ready=0 WHERE task_id=? AND template_node_key='work'").run(a);
    svc.pauseTask({ taskId: a });
    const va = svc.state().tasks.find(t => t.id === a);
    assert.equal(va.status, 'paused');
    assert.equal(va.pausePhase, 'draining', '仍有环节 running → 收尾中');

    const b = createTask(svc, '已暂停'); svc.startTask({ taskId: b });
    svc.pauseTask({ taskId: b });
    const vb = svc.state().tasks.find(t => t.id === b);
    assert.equal(vb.status, 'paused');
    assert.equal(vb.pausePhase, 'paused', '无 running 环节 → 已暂停');
    assert.equal(vb.nodes.find(n => n.templateKey === 'start').displayStatus, 'paused');
    const scoped = svc.scopedState(a).tasks[0];
    assert.equal(scoped.pausePhase, 'draining');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('迁移 027：v26 库的 blocked+paused 行转成 status=paused/status_reason=NULL，其余 blocked 降为 running，新 CHECK 拒绝 blocked', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-027-mig-'));
  try {
    const dbPath = join(root, 'ws.db');
    const db = new DatabaseSync(dbPath);
    db.exec('PRAGMA foreign_keys=OFF');
    db.exec(readFileSync(join(here, 'db/workspace/schema-v1.sql'), 'utf8'));
    db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)').run('ws', '/tmp/ws');
    const files = readdirSync(join(here, 'db/workspace')).filter(n => /^\d+_.*\.sql$/.test(n) && Number(n.slice(0, 3)) > 1 && Number(n.slice(0, 3)) <= 26).sort();
    for (const f of files) {
      db.exec('BEGIN IMMEDIATE'); db.exec(readFileSync(join(here, 'db/workspace', f), 'utf8'));
      db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(Number(f.slice(0, 3))); db.exec('COMMIT');
    }
    db.prepare('UPDATE workspace_meta SET schema_version=26 WHERE id=1').run();
    db.exec('PRAGMA foreign_keys=ON');
    assert.equal(db.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, 26);
    db.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','ws','agent','a1','seed01')").run();
    db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','ws','k1','G')").run();
    db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
    db.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
    const insTask = db.prepare('INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status,status_reason) VALUES (?,?,?,?,?,?,?,?,?,?)');
    insTask.run('t-paused', 'ws', 'T001', 'r1', 'g1', 'gv1', '旧暂停', 'a1', 'blocked', 'paused');
    insTask.run('t-blocked', 'ws', 'T002', 'r1', 'g1', 'gv1', '旧负责人退出', 'a1', 'blocked', 'l1-exited');
    insTask.run('t-run', 'ws', 'T003', 'r1', 'g1', 'gv1', '运行中', 'a1', 'running', null);
    db.close();

    const up = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, workspaceId: 'ws', workspacePath: root });
    assert.equal(up.schemaVersion, 34);
    const rows = Object.fromEntries(up.db.prepare('SELECT id,status,status_reason FROM tasks').all().map(r => [r.id, r]));
    assert.equal(rows['t-paused'].status, 'paused', '旧暂停行转正');
    assert.equal(rows['t-paused'].status_reason, null, '旧 status_reason=paused 清空');
    assert.equal(rows['t-blocked'].status, 'running', '其余 blocked 降为 running（任务级 blocked 取消）');
    assert.equal(rows['t-blocked'].status_reason, null);
    assert.equal(rows['t-run'].status, 'running');
    assert.throws(() => up.db.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status) VALUES ('t-bad','ws','T009','r1','g1','gv1','Bad','a1','blocked')").run(), /CHECK constraint failed/, 'v27 CHECK 拒绝 blocked');
    assert.equal(up.db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK clean');
    assert.equal(up.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    up.db.close();
    /* 重入幂等 */
    const again = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: wsSchemaPath, workspaceId: 'ws', workspacePath: root });
    assert.equal(again.schemaVersion, 34);
    assert.equal(again.db.prepare('SELECT status FROM tasks WHERE id=?').get('t-paused').status, 'paused');
    again.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});
