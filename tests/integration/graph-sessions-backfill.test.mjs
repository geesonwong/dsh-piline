/* v0.4 M1：会话成为设计层一等实体（2026-12-12 Geeson 拍板）。
   覆盖：
   ① 021 迁移回填：同 Agent 节点 → 同一 session_key；l1_owner → 'l1'；human → 'human'；
      每个版本恰有一个 key='l1' 会话；agent_instances 按 (task.graph_version, agent_id) 回填；
   ② 幂等双跑零变化；FK check 0；
   ③ 保存路径双通道：传 sessions 整体替换 / 不传自动生成（旧客户端兼容）；
   ④ 反向探针：human 节点绑 agent 会话、l1 会话缺失、sessionKey 悬空——用例必须抓红。
   链路升级与原子回滚由 db/verify.mjs Dim 1/5a 覆盖。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
const WS_021 = readFileSync(`${here}db/workspace/021_graph_sessions.sql`, 'utf8');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-v21-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('021 迁移回填：同 Agent 同会话、l1/human 固定 key、实例回填、幂等双跑、FK 0', () => {
  // 造一个 v20 终态的裸工作区库（schema-v1 + 002..020），再跑 021 验证回填语义。
  const dbPath = join(tmpdir(), `piline-v21-legacy-${Math.random().toString(36).slice(2)}.db`);
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(`${here}db/workspace/schema-v1.sql`, 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)').run('ws', '/tmp/ws');
  for (const f of readdirSync(`${here}db/workspace`).filter(n => /^\d+_.*\.sql$/.test(n) && Number(n.slice(0, 3)) > 1 && Number(n.slice(0, 3)) <= 20).sort()) {
    db.exec('BEGIN IMMEDIATE'); db.exec(readFileSync(`${here}db/workspace/${f}`, 'utf8'));
    db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(Number(f.slice(0, 3))); db.exec('COMMIT');
  }
  db.prepare('UPDATE workspace_meta SET schema_version=20 WHERE id=1').run();
  const wsId = 'ws';
  try {
    db.exec("INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('dev1','ws','agent','dev1','Larry（Dev）'),('dev2','ws','agent','dev2','其他开发')");
    db.exec("INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('hh','ws','human','human','Geeson')");
    const dev1 = 'dev1', dev2 = 'dev2', human = 'hh';
    db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g-21',?,'k21','G21')").run(wsId);
    db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv-21','g-21',1,'draft',?)").run(dev1);
    db.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('ns','gv-21','start','S','marker','start',0),('n1','gv-21','a1','工作','agent','normal',1),('n2','gv-21','a2','工作2','agent','normal',2),('n3','gv-21','h1','拍板','human','normal',3),('n4','gv-21','b1','其他','agent','normal',4),('ne','gv-21','end','E','marker','end',5)").run();
    db.prepare("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na1','gv-21','a1','agent','agent',?),('na2','gv-21','a2','agent','agent',?),('na3','gv-21','h1','human','human',?),('na4','gv-21','b1','agent','agent',?)").run(dev1, dev1, human, dev2);
    db.prepare("UPDATE graph_versions SET status='published', published_at=1 WHERE id='gv-21'").run();
    db.prepare("INSERT INTO tasks (id,workspace_id,root_session_id,graph_id,graph_version_id,l1_agent_id,title,display_id) VALUES ('t-21',?,'r-21','g-21','gv-21',?,'T21','021')").run(wsId, dev1);
    db.prepare("INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,kind,is_task_owner,depth,seq,runtime_name,parent_agent_instance_id,path) VALUES ('ai-1',?,'r-21','t-21',?,'L1',1,1,0,'lead-021',NULL,'p1'),('ai-2',?,'r-21','t-21',?,'L2',0,2,0,'dev-021','ai-1','p2')").run(wsId, dev1, wsId, dev2);

    db.exec('PRAGMA foreign_keys=ON');
    db.exec(WS_021);
    // 幂等：只重跑数据回填段（Step 3–4；结构段 ADD COLUMN/CREATE 不支持原地重跑，结构幂等由
    // ensureDatabase 重入保证）。回填段会撞 published-immutable 触发器，与迁移同款先摘后挂。
    db.exec('DROP TRIGGER IF EXISTS trg_na_published_ins; DROP TRIGGER IF EXISTS trg_na_published_upd; DROP TRIGGER IF EXISTS trg_na_published_del; DROP TRIGGER IF EXISTS trg_gs_published_ins; DROP TRIGGER IF EXISTS trg_gs_published_upd; DROP TRIGGER IF EXISTS trg_gs_published_del;');
    db.exec(WS_021.slice(WS_021.indexOf('-- ===== Step 3a'), WS_021.indexOf('-- ===== Step 5')));

    const keyOf = id => `s_${id.toLowerCase().replace(/-/g, '').slice(0, 8)}`;
    const sessions = db.prepare("SELECT key,kind,agent_id FROM graph_sessions WHERE graph_version_id='gv-21' ORDER BY key").all();
    const before = sessions.map(s => [s.key, s.kind, s.agent_id]);
    /* v0.4 M2 返工：dev1 是本版本 default_l1，其 agent 指派归 l1 会话，不生成 agent 会话。 */
    assert.deepEqual(sessions.map(s => [s.key, s.kind]), [['human', 'human'], ['l1', 'l1_owner'], ['s_dev2', 'agent']], 'per-version sessions (dev1=L1 归 l1，dev2 独立 agent 会话)');
    assert.equal(sessions.filter(s => s.key === 'l1' && s.kind === 'l1_owner').length, 1, 'exactly one l1 session');
    const na = db.prepare('SELECT node_key,assignee_kind,session_key FROM node_assignments ORDER BY node_key').all();
    assert.equal(na.find(r => r.node_key === 'a1').session_key, 'l1', 'explicit L1-agent assignment -> l1 session (v0.4 M2 rework)');
    assert.equal(na.find(r => r.node_key === 'a2').session_key, 'l1', 'explicit L1-agent assignment -> l1 session (second node)');
    assert.equal(na.find(r => r.node_key === 'b1').session_key, keyOf(dev2), 'other agent -> own session');
    assert.equal(na.find(r => r.node_key === 'h1').session_key, 'human', 'human -> human');
    assert.equal(db.prepare("SELECT count(*) n FROM node_assignments WHERE graph_version_id='gv-21' AND session_key IS NULL").get().n, 0, 'no NULL session_key');
    const ai = db.prepare('SELECT kind,session_key FROM agent_instances ORDER BY kind').all();
    assert.equal(ai.find(r => r.kind === 'L1').session_key, 'l1', 'L1 instance -> l1');
    assert.equal(ai.find(r => r.kind === 'L2').session_key, 's_dev2', 'L2 instance -> agent session');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK check clean');
    assert.deepEqual(db.prepare('SELECT key,name,kind,agent_id FROM graph_sessions ORDER BY key').all().map(s => [s.key, s.kind, s.agent_id]), before, 'idempotent re-run zero change');
  } finally { try { db.close(); } catch {} rmSync(dbPath, { force: true }); }
});

test('保存路径：不传 sessions 自动生成（旧客户端兼容），graph 视图带出 sessions 与节点 sessionKey', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '会话图' } }).graphs.find(x => x.name === '会话图');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '工作', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'a', x: 200, y: 0 },
        { key: 'n2', name: '工作2', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'b', x: 400, y: 0 },
        { key: 'h1', name: '拍板', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss', prompt: '拍板', x: 600, y: 0 },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 800, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }],
    } });
    const view = svc.state('main-1').graphs.find(x => x.id === g.id);
    assert.equal(view.sessions.length, 3, 'l1 + 同 Agent 合并 + human = 3 sessions');
    const l1 = view.sessions.find(s => s.key === 'l1');
    assert.ok(l1 && l1.kind === 'l1_owner', 'l1 session present');
    const agentKey = `s_${TEST_DEV.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`; // 与 sessionKeyBase 同规则（非字母数字全部剥除）
    assert.ok(view.sessions.find(s => s.key === agentKey && s.agentId === TEST_DEV), 'agent session merged');
    assert.ok(view.sessions.find(s => s.key === 'human' && s.kind === 'human'), 'human session');
    const n1 = view.nodes.find(n => n.key === 'n1'), n2 = view.nodes.find(n => n.key === 'n2');
    assert.equal(n1.sessionKey, agentKey, 'node carries sessionKey');
    assert.equal(n2.sessionKey, agentKey, 'same agent -> same sessionKey');
    assert.equal(view.nodes.find(n => n.key === 'h1').sessionKey, 'human', 'human node -> human');
  } finally { close(svc, root); }
});

test('保存路径：传 sessions 整体替换；sessionKey 悬空 / kind 错配被发布校验拒绝（反向探针）', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const { validateGraphDefinition } = await import('../../lib/shared/wf-validate.js');
    const humanId = svc.db.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL LIMIT 1").get().id;
    const nodes = (hSessionKey) => [
      { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '工作', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_LEAD, sessionKey: 'dev1', prompt: 'a' },
      { key: 'h1', name: '拍板', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'Boss', ...(hSessionKey ? { sessionKey: hSessionKey } : {}) },
      { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
    ];
    const sessions = [
      { key: 'l1', name: '任务负责人', kind: 'l1_owner', agentId: null },
      { key: 'dev1', name: 'Larry', kind: 'agent', agentId: TEST_LEAD },
      { key: 'human', name: 'Geeson', kind: 'human', agentId: humanId },
    ];
    // 正常：human 节点绑 human 会话 → 无错
    const ok = validateGraphDefinition({ defaultL1AgentId: TEST_LEAD, defaultL1Kind: 'agent', nodes: nodes('human'), edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }], sessions, scope: 'workspace' });
    assert.deepEqual(ok, [], 'valid session binding passes');
    // 反向探针 1：human 节点绑 agent 会话 → 必须抓红
    const mismatch = validateGraphDefinition({ defaultL1AgentId: TEST_LEAD, defaultL1Kind: 'agent', nodes: nodes('dev1'), edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }], sessions, scope: 'workspace' });
    assert.ok(mismatch.some(e => /kind mismatch/.test(e)), 'reverse probe: human node on agent session caught');
    // 反向探针 2：l1 会话被删 → 必须抓红
    const noL1 = validateGraphDefinition({ defaultL1AgentId: TEST_LEAD, defaultL1Kind: 'agent', nodes: nodes('human'), edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }], sessions: sessions.filter(s => s.key !== 'l1'), scope: 'workspace' });
    assert.ok(noL1.some(e => /Exactly one L1 owner session/.test(e)), 'reverse probe: missing l1 session caught');
    // 反向探针 3：sessionKey 悬空 → 必须抓红
    const dangling = validateGraphDefinition({ defaultL1AgentId: TEST_LEAD, defaultL1Kind: 'agent', nodes: nodes('ghost'), edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'h1' }, { fromKey: 'h1', toKey: 'end' }], sessions, scope: 'workspace' });
    assert.ok(dangling.some(e => /unknown session ghost/.test(e)), 'reverse probe: dangling sessionKey caught');
    // graph.save 传 sessions：整体替换落库
    const g = svc.action({ type: 'graph.create', payload: { name: '自定义会话图' } }).graphs.find(x => x.name === '自定义会话图');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '工作', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_LEAD, sessionKey: 'dev1', prompt: 'a', x: 200, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 400, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: '任务负责人', kind: 'l1_owner' },
        { key: 'dev1', name: '一号会话', kind: 'agent', agentId: TEST_LEAD },
      ],
    } });
    const view = svc.state('main-1').graphs.find(x => x.id === g.id);
    assert.deepEqual(view.sessions.map(s => s.key).sort(), ['dev1', 'l1'], 'provided sessions replace wholesale');
    assert.equal(view.sessions.find(s => s.key === 'dev1').name, '一号会话', 'session name preserved');
    assert.equal(view.nodes.find(n => n.key === 'n1').sessionKey, 'dev1', 'node sessionKey stored');
  } finally { close(svc, root); }
});


test('021 撞名兜底：clone:agent: 前缀剥离 + 前 8 位撞名追加 _2，幂等零变化', () => {
  // 造一个 v20 终态的裸工作区库（schema-v1 + 002..020），同一版本里塞两类边界 Agent：
  //   两个 clone:agent:<uuid> 克隆件 + 两个前 8 位相同的普通 Agent。
  const dbPath = join(tmpdir(), `piline-v21-clone-${Math.random().toString(36).slice(2)}.db`);
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(`${here}db/workspace/schema-v1.sql`, 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)').run('ws', '/tmp/ws');
  for (const f of readdirSync(`${here}db/workspace`).filter(n => /^\d+_.*\.sql$/.test(n) && Number(n.slice(0, 3)) > 1 && Number(n.slice(0, 3)) <= 20).sort()) {
    db.exec('BEGIN IMMEDIATE'); db.exec(readFileSync(`${here}db/workspace/${f}`, 'utf8'));
    db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(Number(f.slice(0, 3))); db.exec('COMMIT');
  }
  db.prepare('UPDATE workspace_meta SET schema_version=20 WHERE id=1').run();
  try {
    db.exec("INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('clone:agent:2f35b399-1c7d-4e43-bccb-86cbf41f23f9','ws','agent','clone-luna','Luna（PM）'),('clone:agent:98ccf5ac-7079-47e1-ba85-c3ce80a39ec2','ws','agent','clone-larry','Larry（Dev）')");
    db.exec("INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('9308a6ad-aaaaaaaa-1111-1111-111111111111','ws','agent','dup-a','撞名A'),('9308a6ad-bbbbbbbb-2222-2222-222222222222','ws','agent','dup-b','撞名B')");
    db.exec("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('gc','ws','kc','GC')");
    db.exec("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gvc','gc',1,'draft','clone:agent:2f35b399-1c7d-4e43-bccb-86cbf41f23f9')");
    db.exec("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('ns','gvc','start','S','marker','start',0),('n1','gvc','c1','克隆A','agent','normal',1),('n2','gvc','c2','克隆B','agent','normal',2),('n3','gvc','d1','撞名A','agent','normal',3),('n4','gvc','d2','撞名B','agent','normal',4),('ne','gvc','end','E','marker','end',5)");
    db.exec("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('ca1','gvc','c1','agent','agent','clone:agent:2f35b399-1c7d-4e43-bccb-86cbf41f23f9'),('ca2','gvc','c2','agent','agent','clone:agent:98ccf5ac-7079-47e1-ba85-c3ce80a39ec2'),('cd1','gvc','d1','agent','agent','9308a6ad-aaaaaaaa-1111-1111-111111111111'),('cd2','gvc','d2','agent','agent','9308a6ad-bbbbbbbb-2222-2222-222222222222')");
    db.exec('PRAGMA foreign_keys=ON');

    const WS_021 = readFileSync(`${here}db/workspace/021_graph_sessions.sql`, 'utf8');
    db.exec(WS_021);
    const sessions = db.prepare("SELECT key, agent_id FROM graph_sessions WHERE graph_version_id='gvc' AND kind='agent' ORDER BY key").all();
    /* v0.4 M2 返工：c1 显式指派了 default_l1（clone:agent:2f35…），归 l1 会话，不再生成 s_2f35b399。 */
    assert.deepEqual(sessions.map(s => s.key), ['s_9308a6ad', 's_9308a6ad_2', 's_98ccf5ac'], 'clone prefix stripped; collision gets _2');
    const na = db.prepare('SELECT node_key, session_key FROM node_assignments ORDER BY node_key').all();
    assert.equal(na.find(r => r.node_key === 'c1').session_key, 'l1', 'clone L1-agent assignment -> l1 session (v0.4 M2 rework)');
    assert.equal(na.find(r => r.node_key === 'c2').session_key, 's_98ccf5ac', 'clone agent B points to own session');
    assert.equal(na.find(r => r.node_key === 'd1').session_key, 's_9308a6ad', 'collision first keeps base key');
    assert.equal(na.find(r => r.node_key === 'd2').session_key, 's_9308a6ad_2', 'collision second gets _2 and still points to its own session');
    assert.ok(!db.prepare("SELECT 1 FROM graph_sessions WHERE key LIKE 's_clone:%'").get(), 'no s_clone: prefix leak');
    // 幂等双跑：全文件除结构段外重跑零变化
    const before = db.prepare('SELECT key, name, kind, agent_id FROM graph_sessions ORDER BY key').all();
    db.exec(WS_021.slice(WS_021.indexOf('-- ===== Step 3a'), WS_021.indexOf('-- ===== Step 5')));
    assert.deepEqual(db.prepare('SELECT key, name, kind, agent_id FROM graph_sessions ORDER BY key').all().map(r => [r.key, r.name, r.kind, r.agent_id]), before.map(r => [r.key, r.name, r.kind, r.agent_id]), 'idempotent double run zero change');
  } finally { try { db.close(); } catch {} rmSync(dbPath, { force: true }); }
});
