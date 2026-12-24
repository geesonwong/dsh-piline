// v30 会话归档（archived_at 显示标记，不是状态）：迁移 v29→v30 幂等 / 回滚一步 / 老库升级；
// agent.session.archive / unarchive 对 solo / L1 / L2 三种角色都生效、校验 id、不改 status；
// 归档后 agentTree / agentChats / agent.chats 读侧带出 archivedAt。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readdirSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { newTestService, TEST_DEV, TEST_LEAD } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';
import { ensureDatabase, SCHEMA_VERSION, WORKSPACE_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { isReadonlyAction, READONLY_WORKSPACE_ACTIONS } from '../../lib/shared/contracts.js';

const here = new URL('../..', import.meta.url).pathname;
const wsDir = join(here, 'db/workspace');
const cols = (db, t) => db.prepare(`PRAGMA table_info('${t}')`).all().map(c => c.name);

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-archive-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* v29 老库：schema-v1 + 001..029 真实迁移，再写入 L1/L2/solo 行（与现网升级前的库同形）。 */
function buildV29(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(join(wsDir, 'schema-v1.sql'), 'utf8'));
  db.prepare("INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,'mig-ws','/tmp/piline-mig',1)").run();
  for (const name of readdirSync(wsDir).filter(n => /^\d+_.*\.sql$/.test(n)).map(n => ({ n, v: Number(n.split('_')[0]) })).filter(e => e.v > 1 && e.v <= 29).sort((a, b) => a.v - b.v)) {
    db.exec('BEGIN IMMEDIATE'); db.exec(readFileSync(join(wsDir, name.n), 'utf8')); db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(name.v); db.exec('COMMIT');
  }
  db.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','mig-ws','agent','a1','s1')").run();
  db.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a2','mig-ws','agent','a2','s2')").run();
  db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','mig-ws','k1','G')").run();
  db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
  db.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
  db.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','mig-ws','T001','r1','g1','gv1','T','a1')").run();
  db.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('l1','mig-ws','t1','l1','L1',NULL,'a1','s-l1','running','zai/glm-5.4','L1','rt1',0,1)").run();
  db.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('l2','mig-ws','t1','s_l2','L2','s-l1','a2','s-l2','idle','','L2','rt2',1,0)").run();
  db.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('solo','mig-ws',NULL,'solo-a1-1','solo',NULL,'a1',NULL,'s-solo','idle','','Solo','rt3',0,0)").run();
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}

test('迁移 030：v29 → v30 老库升级只加可空 archived_at、行与状态原样保留、可重跑幂等、FK 0 残留', () => {
  const { root } = make(), p = join(root, 'ws-v29.db'); buildV29(p).close();
  assert.equal(WORKSPACE_SCHEMA_VERSION, 34); assert.equal(SCHEMA_VERSION, 34);
  const up = ensureDatabase(p, { kind: 'workspace', schemaPath: join(wsDir, 'schema.sql'), workspaceId: 'mig-ws', workspacePath: '/tmp/piline-mig' });
  try {
    assert.equal(up.schemaVersion, 34); assert.deepEqual(up.upgradedVersions, [30, 31, 32, 33, 34]);
    assert.ok(cols(up.db, 'agent_sessions').includes('archived_at'), 'v30 adds agent_sessions.archived_at');
    const ci = up.db.prepare("PRAGMA table_info('agent_sessions')").all().find(c => c.name === 'archived_at');
    assert.equal(ci.type, 'INTEGER'); assert.equal(ci.notnull, 0);
    const rows = up.db.prepare('SELECT id, role, status, archived_at FROM agent_sessions ORDER BY id').all();
    assert.deepEqual(rows.map(r => [r.id, r.role, r.status, r.archived_at]), [['l1', 'L1', 'running', null], ['l2', 'L2', 'idle', null], ['solo', 'solo', 'idle', null]]);
    assert.equal(up.db.prepare('PRAGMA foreign_key_check').all().length, 0);
    assert.equal(up.db.prepare('SELECT count(*) n FROM schema_migrations WHERE version=30').get().n, 1);
    /* CHECK / STRICT：只接受 NULL 或正整数毫秒时间戳 */
    assert.throws(() => up.db.prepare("UPDATE agent_sessions SET archived_at=0 WHERE id='l1'").run(), /CHECK/);
    assert.throws(() => up.db.prepare("UPDATE agent_sessions SET archived_at='later' WHERE id='l1'").run(), /cannot store TEXT|CHECK/);
    assert.throws(() => up.db.prepare("UPDATE agent_sessions SET status='archived' WHERE id='l1'").run(), /CHECK/);
  } finally { up.db.close(); }
  /* 重跑幂等：版本不变、不再升级、行数不变 */
  const again = ensureDatabase(p, { kind: 'workspace', schemaPath: join(wsDir, 'schema.sql'), workspaceId: 'mig-ws', workspacePath: '/tmp/piline-mig' });
  try { assert.equal(again.schemaVersion, 34); assert.deepEqual(again.upgradedVersions || [], []); assert.equal(again.db.prepare('SELECT count(*) n FROM agent_sessions').get().n, 3); }
  finally { again.db.close(); }
  rmSync(root, { recursive: true, force: true });
});

test('迁移 030：回滚一步——030 中途失败整步回滚停在 v29（无 archived_at 列），修复后续跑到位', () => {
  const { root } = make(), migDir = join(root, 'migs'); cpSync(wsDir, migDir, { recursive: true });
  const p = join(root, 'rb.db'); buildV29(p).close();
  const file = join(migDir, '030_session_archive.sql'), original = readFileSync(file, 'utf8');
  writeFileSync(file, `${original}\nINSERT INTO __piline_injected_boom__ VALUES (1);\n`);
  const opts = { kind: 'workspace', schemaPath: join(wsDir, 'schema.sql'), migrationsDir: migDir, workspaceId: 'mig-ws', workspacePath: '/tmp/piline-mig' };
  assert.throws(() => ensureDatabase(p, opts), /__piline_injected_boom__/);
  const after = new DatabaseSync(p);
  try {
    assert.equal(after.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, 29);
    assert.ok(!cols(after, 'agent_sessions').includes('archived_at'), '030 rolled back completely (no leaked column)');
    assert.equal(after.prepare('SELECT count(*) n FROM schema_migrations WHERE version=30').get().n, 0);
    assert.equal(after.prepare('SELECT count(*) n FROM agent_sessions').get().n, 3);
  } finally { after.close(); }
  writeFileSync(file, original);
  const resumed = ensureDatabase(p, opts);
  try {
    assert.equal(resumed.schemaVersion, 34); assert.ok(cols(resumed.db, 'agent_sessions').includes('archived_at'));
    assert.equal(resumed.db.prepare('SELECT count(*) n FROM agent_sessions').get().n, 3);
  } finally { resumed.db.close(); }
  rmSync(root, { recursive: true, force: true });
});

/* 装一条任务 ＋ L1 / L2 / solo 三个角色的会话行，状态各不相同，供动作与读侧断言。 */
function seedArchiveFixture(svc) {
  openDemo(svc);
  const wsId = svc.resolveContext('main-1').workspaceId;
  const ins = svc.db.prepare(`INSERT INTO agent_sessions
    (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  ins.run('row-l1', wsId, 'demo-task', 'l1', 'L1', null, TEST_LEAD, null, 's-l1', 'running', '', 'L1 Lead', 'arch-rt-l1', 0, 1);
  ins.run('row-l2', wsId, 'demo-task', 's_dev', 'L2', 's-l1', TEST_DEV, null, 's-l2', 'closed', '', 'L2 Dev', 'arch-rt-l2', 1, 0);
  ins.run('row-solo', wsId, null, 'solo-test_lead-1', 'solo', null, TEST_LEAD, null, 's-solo', 'idle', '', 'Solo Lead', 'arch-rt-solo', 0, 0);
  return wsId;
}
const action = (svc, type, payload) => svc.action({ sessionId: 'main-1', type, payload });
const rowOf = (svc, id) => svc.db.prepare('SELECT status, archived_at FROM agent_sessions WHERE id=?').get(id);

test('agent.session.archive / unarchive：solo / L1 / L2 都能落 archived_at / 清空，不改 status；非法 id 报错', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    seedArchiveFixture(svc);
    assert.ok(!READONLY_WORKSPACE_ACTIONS.has('agent.session.archive') && !READONLY_WORKSPACE_ACTIONS.has('agent.session.unarchive'));
    assert.equal(isReadonlyAction('workspace', 'agent.session.archive'), false, 'archive is a write action');
    assert.equal(isReadonlyAction('workspace', 'agent.session.unarchive'), false, 'unarchive is a write action');
    assert.equal(isReadonlyAction('workspace', 'agent.chats'), true, 'agent.chats stays read-only');

    /* 归档前：树节点 / solo 记录带 archivedAt: null */
    let st = svc.state('main-1');
    assert.ok(st.agentTree.flat.every(n => n.archivedAt === null), 'tree nodes expose archivedAt (null before archiving)');
    assert.equal(st.agentChats.find(c => c.id === 'row-solo').archivedAt, null);

    const before = { L1: rowOf(svc, 'row-l1'), L2: rowOf(svc, 'row-l2'), solo: rowOf(svc, 'row-solo') };
    const t0 = Date.now();
    for (const [id, role] of [['row-l1', 'L1'], ['row-l2', 'L2'], ['row-solo', 'solo']]) {
      const r = action(svc, 'agent.session.archive', { id });
      const row = rowOf(svc, id);
      const at = row.archived_at; assert.equal(typeof at, 'number'); assert.ok(at >= t0 && at <= Date.now());
      assert.equal(row.status, before[role].status, `${role}: status is untouched by archive`);
      /* 动作响应即完整工作区状态：树节点（L1/L2）与 solo 记录都带出同一个 archivedAt */
      if (role === 'solo') assert.equal(r.agentChats.find(c => c.id === id).archivedAt, at);
      else assert.equal(r.agentTree.flat.find(n => n.key === id).archivedAt, at);
      if (role === 'L1') assert.equal(r.agentTree.flat.find(n => n.key === 'row-l2').archivedAt, null, 'archiving an L1 root does not mark children archived in data');
    }
    st = svc.state('main-1');
    assert.deepEqual(st.agentTree.flat.filter(n => ['row-l1', 'row-l2'].includes(n.key)).map(n => [n.key, n.role, n.archivedAt != null, n.status]), [['row-l1', 'L1', true, 'running'], ['row-l2', 'L2', true, 'closed']]);
    assert.equal(st.agentChats.find(c => c.id === 'row-solo').archivedAt != null, true);

    /* agent.chats 只读动作的返回也带归档字段 */
    const chats = action(svc, 'agent.chats', {}).agentChats;
    const solo = chats.find(c => c.id === 'row-solo');
    assert.ok(solo && typeof solo.archivedAt === 'number', 'agent.chats read action exposes archivedAt');
    assert.equal(chats.find(c => c.id === 'row-solo').status, 'idle');

    /* 取消归档：archived_at 清空为 NULL，status 仍不变，读侧归零 */
    for (const [id, role] of [['row-l1', 'L1'], ['row-l2', 'L2'], ['row-solo', 'solo']]) {
      const r = action(svc, 'agent.session.unarchive', { id });
      const row = rowOf(svc, id);
      assert.equal(row.archived_at, null, `${role}: archived_at cleared`);
      assert.equal(row.status, before[role].status, `${role}: status still untouched by unarchive`);
      if (role === 'solo') assert.equal(r.agentChats.find(c => c.id === id).archivedAt, null);
      else assert.equal(r.agentTree.flat.find(n => n.key === id).archivedAt, null);
    }
    st = svc.state('main-1');
    assert.ok(st.agentTree.flat.every(n => n.archivedAt === null));
    assert.equal(st.agentChats.find(c => c.id === 'row-solo').archivedAt, null);

    /* 非法 id：不存在 / 缺失都报错且不写库 */
    assert.throws(() => action(svc, 'agent.session.archive', { id: 'no-such-session' }), e => e.code === 'session/not-found' && e.status === 404);
    assert.throws(() => action(svc, 'agent.session.unarchive', { id: 'no-such-session' }), e => e.code === 'session/not-found' && e.status === 404);
    assert.throws(() => action(svc, 'agent.session.archive', {}), e => e.code === 'session/required' && e.status === 400);
    assert.throws(() => action(svc, 'agent.session.unarchive', { id: '   ' }), e => e.code === 'session/required' && e.status === 400);
    assert.ok(svc.db.prepare('SELECT count(*) n FROM agent_sessions WHERE archived_at IS NOT NULL').get().n === 0, 'failed calls write nothing');
  } finally { close(svc, root); }
});

test('归档不改状态枚举：planned / running / idle / closed / failed 行归档后原状态保留', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    seedArchiveFixture(svc);
    const statuses = ['planned', 'running', 'idle', 'closed', 'failed'];
    statuses.forEach((s, i) => svc.db.prepare('UPDATE agent_sessions SET status=? WHERE id=?').run(s, i === 0 ? 'row-l1' : i === 1 ? 'row-l2' : 'row-solo'));
    /* 重复归档同一条：archived_at 覆盖为最新时间戳，status 仍不变；unarchive 重复调用保持 NULL */
    action(svc, 'agent.session.archive', { id: 'row-l2' });
    const at1 = rowOf(svc, 'row-l2').archived_at; assert.equal(typeof at1, 'number');
    assert.equal(rowOf(svc, 'row-l2').status, 'running');
    action(svc, 'agent.session.archive', { id: 'row-l2' });
    const at2 = rowOf(svc, 'row-l2').archived_at; assert.ok(at2 >= at1);
    assert.equal(rowOf(svc, 'row-l2').status, 'running');
    action(svc, 'agent.session.unarchive', { id: 'row-l2' });
    const r3 = action(svc, 'agent.session.unarchive', { id: 'row-l2' });
    assert.equal(rowOf(svc, 'row-l2').archived_at, null); assert.equal(rowOf(svc, 'row-l2').status, 'running');
    assert.equal(r3.agentTree.flat.find(n => n.key === 'row-l2').archivedAt, null);
    assert.throws(() => svc.db.prepare("UPDATE agent_sessions SET archived_at=-1 WHERE id='row-l2'").run(), /CHECK/);
  } finally { close(svc, root); }
});
