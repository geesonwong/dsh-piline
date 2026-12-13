/* v0.4 D2：陈旧 L1 指针与指派修复（v23，角色语义映射表）。
   映射：neo→auditor、larry→developer、luna→pm、mike/mike_arch/mike-arch→architect、
        tom/tom_ops/tom-ops→operator；无映射（judy/roxy/dead_dev 等）→ 不动。
   覆盖：A default_l1 修复；B 悬空指派修复 + session_key 回填（复用/新建 L2 <slug> 会话）；
        C l1_owner 回填；幂等双跑。
   反向探针：把映射表扩充成「无映射的 slug 也映射」→ 「无对应角色不动」用例抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, rmSync, copyFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-v23-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
const WS_023 = readFileSync(`${here}db/workspace/023_stale_pointer_fix.sql`, 'utf8');

function buildLegacyV22(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(`${here}db/workspace/schema-v1.sql`, 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)').run('ws', '/tmp/ws');
  for (const f of readdirSync(`${here}db/workspace`).filter(n => /^\d+_.*\.sql$/.test(n) && Number(n.slice(0, 3)) > 1 && Number(n.slice(0, 3)) <= 22).sort()) {
    db.exec('BEGIN IMMEDIATE'); db.exec(readFileSync(`${here}db/workspace/${f}`, 'utf8'));
    db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(Number(f.slice(0, 3))); db.exec('COMMIT');
  }
  db.prepare('UPDATE workspace_meta SET schema_version=22 WHERE id=1').run();
  return db;
}

function seedGraph(db, gid, key, l1DeadId, assigns) {
  db.exec(`INSERT INTO graphs (id,workspace_id,key,name) VALUES ('${gid}','ws','${key}','G-${key}')`);
  db.exec(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('${gid}-v','${gid}',1,'draft','${l1DeadId}')`);
  const nodeRows = assigns.map((a, i) => `('n${gid.slice(-3)}-${i}','${gid}-v','${a.nodeKey}','${a.nodeName || '施工'}','${a.kind || 'agent'}','normal',${i})`).join(',');
  db.exec(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ${nodeRows}`);
  const asgRows = assigns.map(a => `('${a.id}','${gid}-v','${a.nodeKey}','agent','${a.assigneeKind || 'agent'}',${a.agentId ? `'${a.agentId}'` : 'NULL'},NULL)`).join(',');
  db.exec(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,session_key) VALUES ${asgRows}`);
  db.exec(`UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='${gid}-v'`);
}

test('023 映射表：五条映射各一例 + 无映射不动 + C 回填 + 幂等双跑', () => {
  const dbPath = join(tmpdir(), `piline-v23-${Math.random().toString(36).slice(2)}.db`);
  const db = buildLegacyV22(dbPath);
  try {
    // 死 Agent（slug 即映射表的 key）与活 Agent（slug 即映射目标）
    db.exec(`INSERT INTO agents (id,workspace_id,kind,name,display_name,deleted_at) VALUES
      ('dead-lead','ws','agent','larry','Larry · 已废弃',1),
      ('dead-a','ws','agent','neo','Neo · 已废弃',1),
      ('dead-b','ws','agent','luna','Luna · 已废弃',1),
      ('dead-c','ws','agent','mike_arch','Mike · 已废弃',1),
      ('dead-d','ws','agent','tom_ops','Tom · 已废弃',1),
      ('dead-e','ws','agent','judy','Judy · 已废弃',1),
      ('live-developer','ws','agent','developer','Larry（Dev）',NULL),
      ('live-auditor','ws','agent','auditor','Neo（Aud）',NULL),
      ('live-pm','ws','agent','pm','Luna（PM）',NULL),
      ('live-architect','ws','agent','architect','Mike（Arch）',NULL),
      ('live-operator','ws','agent','operator','Tom（Ops）',NULL)`);
    seedGraph(db, 'g23a', 'k23a', 'dead-lead', [
      { id: 'na1', nodeKey: 'n1', agentId: 'dead-a' },   // B: neo -> auditor
      { id: 'na2', nodeKey: 'n2', agentId: 'dead-lead' }, // B: larry -> developer（=A 的映射对象）
      { id: 'na3', nodeKey: 'n3', nodeName: '负责人自己做', kind: 'agent', assigneeKind: 'l1_owner', agentId: null }, // C
      { id: 'na4', nodeKey: 'n4', agentId: 'dead-e' },   // 无映射：judy 不动
    ]);
    seedGraph(db, 'g23b', 'k23b', 'dead-a', [ // A: neo -> auditor
      { id: 'nb1', nodeKey: 'n1', agentId: 'dead-b' },  // luna -> pm
      { id: 'nb2', nodeKey: 'n2', agentId: 'dead-c' },  // mike_arch -> architect
      { id: 'nb3', nodeKey: 'n3', agentId: 'dead-d' },  // tom_ops -> operator
    ]);
    db.exec('PRAGMA foreign_keys=ON');
    db.exec(WS_023);
    const l1Of = vid => db.prepare('SELECT default_l1_agent_id d FROM graph_versions WHERE id=?').get(vid).d;
    assert.equal(l1Of('g23a-v'), 'live-developer', 'A: larry -> developer');
    assert.equal(l1Of('g23b-v'), 'live-auditor', 'A: neo -> auditor');
    /* 同名自映射：死 Agent 的 slug 与活 Agent 相同 → 映射到该活 Agent（历史遗留同名行）。
       v22 库里确实存在这种行：全局 3 个版本指向死 'auditor'、2 条指派指向死 'developer'。 */
    db.exec(`INSERT INTO agents (id,workspace_id,kind,name,display_name,deleted_at) VALUES
      ('dead-same','ws','agent','auditor','auditor (dup)',1)`);
    seedGraph(db, 'g23c', 'k23c', 'dead-same', [{ id: 'nc1', nodeKey: 'n1', agentId: 'dead-same' }]);
    db.exec('PRAGMA foreign_keys=OFF');
    db.exec(WS_023);   // 幂等重跑：新加入的同名死 Agent 也要被映射
    db.exec('PRAGMA foreign_keys=ON');
    assert.equal(l1Of('g23c-v'), 'live-auditor', 'A: 同名死 auditor -> 活 auditor');
    assert.equal(db.prepare('SELECT agent_id FROM node_assignments WHERE id=?').get('nc1').agent_id, 'live-auditor', 'B: 同名死 auditor 指派 -> 活 auditor');
    const agentIdOf = id => db.prepare('SELECT agent_id, session_key FROM node_assignments WHERE id=?').get(id);
    assert.equal(agentIdOf('na1').agent_id, 'live-auditor', 'B: neo -> auditor');
    assert.equal(agentIdOf('na2').agent_id, 'live-developer', 'B: larry -> developer');
    assert.equal(agentIdOf('na4').agent_id, 'dead-e', '无映射（judy）保持不动');
    const na3 = agentIdOf('na3');
    assert.equal(na3.session_key, 'l1', 'C: l1_owner session_key backfilled');
    // 五条映射的会话/指派落点
    const sess = db.prepare("SELECT key,name,agent_id FROM graph_sessions WHERE kind='agent' ORDER BY key").all();
    assert.ok(sess.some(s => s.name === 'L2 developer' && s.agent_id === 'live-developer'), 'session L2 developer created');
    assert.ok(sess.some(s => s.name === 'L2 pm' && s.agent_id === 'live-pm'), 'session L2 pm created');
    assert.ok(sess.some(s => s.name === 'L2 architect' && s.agent_id === 'live-architect'), 'session L2 architect created');
    assert.ok(sess.some(s => s.name === 'L2 operator' && s.agent_id === 'live-operator'), 'session L2 operator created');
    for (const [id, expectAgent] of [['na1', 'live-auditor'], ['na2', 'live-developer'], ['nb1', 'live-pm'], ['nb2', 'live-architect'], ['nb3', 'live-operator']]) {
      const row = agentIdOf(id);
      assert.ok(row.session_key && row.session_key.startsWith('s_'), `${id} session_key backfilled`);
      const sessRow = db.prepare('SELECT agent_id FROM graph_sessions WHERE key=? AND graph_version_id=(SELECT graph_version_id FROM node_assignments WHERE id=?)').get(row.session_key, id);
      assert.equal(sessRow.agent_id, expectAgent, `${id} session points at mapped agent`);
    }
    assert.equal(db.prepare("SELECT count(*) n FROM node_assignments WHERE agent_id='dead-e'").get().n, 1, 'judy assignment untouched (still blocked semantics, no guess)');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK clean');
    // 幂等双跑
    const before = db.prepare('SELECT id,agent_id,session_key FROM node_assignments ORDER BY id').all();
    db.exec(WS_023);
    assert.deepEqual(db.prepare('SELECT id,agent_id,session_key FROM node_assignments ORDER BY id').all(), before, 'idempotent double run');
    /* 反向探针：把映射表扩充成「无映射的 slug 也映射」→ 「无对应角色不动」抓红。 */
    const probePath = `${dbPath}.probe`;
    copyFileSync(dbPath, probePath);
    const probe = new DatabaseSync(probePath);
    probe.exec(WS_023.replace("('tom-ops', 'operator');", "('tom-ops', 'operator'), ('judy', 'operator'), ('dead_dev', 'developer');"));
    assert.equal(probe.prepare("SELECT agent_id FROM node_assignments WHERE id='na4'").get().agent_id, 'live-operator', 'reverse probe: an over-wide mapping table would repair judy too');
    probe.close(); rmSync(probePath, { force: true });
  } finally { try { db.close(); } catch {} rmSync(dbPath, { force: true }); }
});

test('023 触发器修复：global 会话可写、已发布版本仍不可变；触发器体错误表名探针', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g0 = svc.globalAction({ type: 'graph.create', payload: { name: '触发器探针流' } });
    const v = g0.graphs.find(x => x.name === '触发器探针流');
    /* v22 全局库的坏触发器形态复现：插入引用裸 graph_versions 的 gs published 触发器。 */
    svc.global.exec(`CREATE TRIGGER trg_bad_probe BEFORE INSERT ON global_graph_sessions
      FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
      BEGIN SELECT RAISE(ABORT, 'boom'); END;`);
    assert.throws(() => svc.global.prepare("INSERT INTO global_graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('bad',?,'k','n','l1_owner',NULL)").run(v.versionId), e => /graph_versions|boom/.test(e.message), 'precondition: broken trigger blocks global session writes');
    svc.global.exec('DROP TRIGGER IF EXISTS trg_bad_probe;');
    /* 023 修复后的形态：INSERT/UPDATE/DELETE 正常，已发布版本仍被拦。 */
    svc.global.prepare("INSERT INTO global_graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('ok1',?,'t1','临时','l1_owner',NULL)").run(v.versionId);
    svc.global.prepare("UPDATE global_graph_sessions SET name='临时改' WHERE id='ok1'").run();
    svc.global.prepare("DELETE FROM global_graph_sessions WHERE id='ok1'").run();
    const pub = svc.global.prepare("SELECT id FROM global_graph_versions WHERE status='published' ORDER BY version DESC LIMIT 1").get();
    assert.throws(() => svc.global.prepare("INSERT INTO global_graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('bad2',?,'k','n','l1_owner',NULL)").run(pub.id),
      /published global graph_version is immutable/, 'published versions stay immutable');
    /* 触发器体错误表名探针：坏触发器能被同一判据抓到。 */
    const badCount = () => svc.global.prepare("SELECT count(*) n FROM sqlite_master WHERE type='trigger' AND sql LIKE '%graph_versions%' AND sql NOT LIKE '%global_graph_versions%'").get().n;
    assert.equal(badCount(), 0, 'no broken trigger bodies after 023-style repair');
    svc.global.exec(`CREATE TRIGGER trg_bad_probe2 BEFORE INSERT ON global_graph_sessions
      FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
      BEGIN SELECT RAISE(ABORT, 'boom'); END;`);
    assert.equal(badCount(), 1, 'reverse probe: a broken trigger body is caught by the same predicate');
    svc.global.exec('DROP TRIGGER IF EXISTS trg_bad_probe2;');
  } finally { close(svc, root); }
});
