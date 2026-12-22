/* v0.4 M5（Geeson 拍板）：会话默认名 = 层级 + Agent slug id，重复加「 空格 + N」。
   覆盖：022 迁移（白名单改名 + 自定义名不动 + 同 slug 序号 + 幂等）、autoGraphSessions 默认命名、
   反向探针（白名单放宽成无条件改名 → 自定义名用例抓红）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { readFileSync, readdirSync, rmSync, copyFileSync as fsCopyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadGraphDefinition } from '../../lib/host/repo/design-repo.js';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
const WS_022 = readFileSync(`${here}db/workspace/022_session_names.sql`, 'utf8');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-v22-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function buildLegacyV21(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(`${here}db/workspace/schema-v1.sql`, 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)').run('ws', '/tmp/ws');
  for (const f of readdirSync(`${here}db/workspace`).filter(n => /^\d+_.*\.sql$/.test(n) && Number(n.slice(0, 3)) > 1 && Number(n.slice(0, 3)) <= 21).sort()) {
    db.exec('BEGIN IMMEDIATE'); db.exec(readFileSync(`${here}db/workspace/${f}`, 'utf8'));
    db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(Number(f.slice(0, 3))); db.exec('COMMIT');
  }
  db.prepare('UPDATE workspace_meta SET schema_version=21 WHERE id=1').run();
  return db;
}

test('022 迁移：白名单改名（旧显示名 → Ln slug、同 slug 序号），自定义名不动，幂等双跑零变化', () => {
  const dbPath = join(tmpdir(), `piline-v22-${Math.random().toString(36).slice(2)}.db`);
  const db = buildLegacyV21(dbPath);
  try {
    db.exec("INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('dev1','ws','agent','dev1','Larry（Dev）'),('dev2','ws','agent','dev2','其他开发'),('hh','ws','human','human','Geeson')");
    db.exec("INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('clone:agent:2f35b399-1111-1111-1111-111111111111','ws','agent','shared_2f35b399_1111_1111_1111_111111111111','其他开发')"); // 克隆件（同 display_name = dev2）
    db.exec("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g22','ws','k22','G22')");
    db.exec("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv22','g22',1,'draft','dev1')");
    db.exec("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('ns','gv22','start','S','marker','start',0),('ne','gv22','end','E','marker','end',1)");
    // 旧命名（021/M1 形态）：l1=任务负责人；agent=显示名；同 Agent 第二个会话也叫显示名；human=真人
    db.exec("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('r1','gv22','l1','任务负责人','l1_owner',NULL),('r2','gv22','s_dev2','其他开发','agent','dev2'),('r3','gv22','s_dev2_2','其他开发','agent','dev2'),('r4','gv22','human','真人','human','hh')");
    // M3/M4 自动默认形态（display + 空格 + 序号）→ v22 应改名为 L2 <slug> + 序号
    db.exec("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('r7','gv22','s_dev2_3','其他开发 2','agent','dev2')");
    // 克隆件会话（display 命名）→ slug 解析到主 Agent → L2 dev2
    db.exec("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('r8','gv22','s_clone1','其他开发','agent','clone:agent:2f35b399-1111-1111-1111-111111111111')");
    // 快照命名的 human 会话 → 归一为 human
    db.exec("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('nh','gv22','h9','拍板','human','normal',9)");
    db.exec(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json) VALUES ('na-h9','gv22','h9','human','human','hh','{"name":"Boss"}')`);
    db.exec("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('r9','gv22','human2','Boss','human','hh')");
    // 自定义名（用户改过的）：不在白名单，必须不动
    db.exec("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('r5','gv22','s_custom','我的开发会话','agent','dev2'),('r6','gv22','l1b','负责人自定义','l1_owner',NULL)");
    db.exec('PRAGMA foreign_keys=ON');
    const prePath = `${dbPath}.pre`; fsCopyFileSync(dbPath, prePath); // 供反向探针取「022 前状态」
    db.exec(WS_022);
    const nameOf = id => db.prepare('SELECT name FROM graph_sessions WHERE id=?').get(id).name;
    assert.equal(nameOf('r1'), 'L1 dev1', 'l1 -> L1 <slug>');
    /* 序号按 key 排序：s_clone1 < s_dev2 < s_dev2_2 < s_dev2_3。 */
    assert.equal(nameOf('r8'), 'L2 dev2', 'clone session resolves to primary slug and keeps its own session');
    assert.equal(nameOf('r2'), 'L2 dev2 2', 'agent -> L2 <slug> (numbered by key order)');
    assert.equal(nameOf('r3'), 'L2 dev2 3', 'same-slug second session gets next suffix');
    assert.equal(nameOf('r7'), 'L2 dev2 4', 'display+digit auto form renamed into the sequence');
    assert.equal(nameOf('r9'), 'human 2', 'snapshot-named human session normalized (numbered: two human sessions in this version)');
    assert.equal(nameOf('r5'), '我的开发会话', 'custom agent name untouched');
    assert.equal(nameOf('r6'), '负责人自定义', 'custom l1 name untouched');
    assert.ok(!db.prepare("SELECT 1 FROM graph_sessions WHERE name LIKE 'L2 shared_%'").get(), 'no L2 shared_ prefix leak');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK clean');
    // 幂等双跑
    const before = db.prepare('SELECT id,key,name FROM graph_sessions ORDER BY id').all();
    db.exec(WS_022);
    assert.deepEqual(db.prepare('SELECT id,key,name FROM graph_sessions ORDER BY id').all(), before, 'idempotent double run');
    /* 反向探针：把白名单放宽成无条件改名 → 自定义名被抓红（会被改写）。 */
    const probe = new DatabaseSync(prePath);
    probe.exec(WS_022.replace(`AND (gs.name = a.display_name OR gs.name = a.name
    OR (length(a.display_name) >= 1 AND length(gs.name) > length(a.display_name) + 1
        AND substr(gs.name, 1, length(a.display_name) + 1) = a.display_name || ' '
        AND length(substr(gs.name, length(a.display_name) + 2)) >= 1
        AND substr(gs.name, length(a.display_name) + 2) NOT GLOB '*[^0-9]*'))`, "AND 1"));
    assert.ok(probe.prepare("SELECT name FROM graph_sessions WHERE id='r5'").get().name.startsWith('L2 dev2'), 'reverse probe: unconditional rename clobbers the custom name');
    /* 反向探针 2：去掉克隆件 slug 解析 → 出现 L2 shared_ 前缀。 */
    probe.exec("UPDATE graph_sessions SET name='其他开发' WHERE id IN ('r2','r3','r7','r8')");
    probe.exec(WS_022.replace("WHEN a.name GLOB 'shared_*'", "WHEN 0"));
    assert.ok(probe.prepare("SELECT 1 FROM graph_sessions WHERE name LIKE 'L2 shared_%'").get(), 'reverse probe: without clone resolution the long shared_ slug leaks');
    probe.close(); rmSync(prePath, { force: true });
  } finally { try { db.close(); } catch {} rmSync(dbPath, { force: true }); }
});

test('autoGraphSessions：新建工作流默认名 = L1/L2 <slug>，同 slug 序号；human = human', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '默认命名流' } }).graphs.find(x => x.name === '默认命名流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'a', x: 200, y: 0 },
        { key: 'n2', name: '二', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'b', x: 400, y: 0 },
        { key: 'h1', name: '拍板', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss', x: 600, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 800, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }],
    } });
    const version = svc.db.prepare('SELECT * FROM graph_versions WHERE id=?').get(g.versionId);
    const def = loadGraphDefinition(svc.db, 'workspace', version);
    const l1 = def.sessions.find(s => s.key === 'l1');
    assert.equal(l1.name, 'L1 test_lead', 'l1 default name = L1 <slug>');
    /* auto 路径按 Agent 合并 → 单会话，名字 = L2 <slug>；同 slug 序号形态由 022 迁移与
       M3 显式 sessions 覆盖（见 022 迁移用例的 r2/r3）。 */
    assert.deepEqual(def.sessions.filter(s => s.kind === 'agent').map(s => s.name), ['L2 test_dev'], 'agent default name = L2 <slug>');
    assert.equal(def.sessions.find(s => s.kind === 'human')?.name, 'human', 'human default name');
    const svcNameOf = svc.db.prepare.bind(svc.db);
    void svcNameOf;
  } finally { close(svc, root); }
});
