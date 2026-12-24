/* T019 G3 · v33 迁移守卫（033_task_requests：通知 / 提问 / 互问三表合成请求表 task_requests）。
   依据：AGENTS.md §5-R6「每步原子、失败整步回滚」；需求 T019「搬运后逐类核对条数与状态分布」。
   四道守卫：
   (a) v32 旧库升级后，请求表各类条数、状态分布、已答/已回复条数与老表基线逐格相等，回答与时间原值带入，老表不再存在；
   (b) 空库从零建到最新 与 旧库升级后的 表/索引/触发器清单完全相同；重跑幂等；
   (c) 搬运之后、删老表之前注入失败 → 整步回滚：版本停在 32，三张老表原样保留，请求表不存在；去掉注入后续跑到位；
   (d) 迁移脚本里「核对」必须排在「删老表」之前（静态顺序；挪到前面即红）。
   夹具：终态 schema 已是请求表，这里换回 v32 形态的三张老表并造数。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDatabase, WORKSPACE_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const wsSchema = join(ROOT, 'db/workspace/schema.sql');
const migDir = join(ROOT, 'db/workspace');
const MIG = '033_task_requests.sql';

/* v32 形态的三张老表（列与约束取自 018 / 026 的终态）。 */
const LEGACY_COLLAB_V32 = `
DROP TABLE task_requests;
CREATE TABLE human_asks (id TEXT PRIMARY KEY NOT NULL, root_session_id TEXT NOT NULL, task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE, node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, actor_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, actor_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, actor_runtime_session_id TEXT, question TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', options_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(options_json)), multi INTEGER NOT NULL DEFAULT 0 CHECK (multi IN (0,1)), batch_id TEXT NOT NULL DEFAULT '', seq INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered','expired')), answer TEXT, answered_at INTEGER, answered_by_session TEXT, timeout_at INTEGER, created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)) STRICT;
CREATE TABLE agent_consults (id TEXT PRIMARY KEY NOT NULL, root_session_id TEXT NOT NULL, task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE, from_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, from_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, from_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, from_runtime_session_id TEXT, target_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, target_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, target_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, target_runtime_session_id TEXT, question TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','replied','unroutable')), reply_text TEXT, replied_at INTEGER, created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)) STRICT;
CREATE TABLE task_notices (id TEXT PRIMARY KEY NOT NULL, root_session_id TEXT NOT NULL, task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE, node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, actor_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, actor_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, actor_runtime_session_id TEXT, kind TEXT NOT NULL CHECK (kind IN ('notify','escalate','report')), level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error')), title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)) STRICT;
CREATE INDEX ix_human_asks_task ON human_asks(task_id, created_at DESC);
CREATE INDEX ix_human_asks_open ON human_asks(status, created_at DESC);
CREATE INDEX ix_human_asks_timeout ON human_asks(status, timeout_at) WHERE status = 'pending' AND timeout_at IS NOT NULL;
CREATE INDEX ix_agent_consults_task ON agent_consults(task_id, created_at DESC);
CREATE INDEX ix_agent_consults_target_session ON agent_consults(target_runtime_session_id);
CREATE INDEX ix_agent_consults_route ON agent_consults(task_id, from_session_id, target_node_id, status);
CREATE INDEX ix_task_notices_task ON task_notices(task_id, created_at DESC);
`;

/* 基线行（与断言里的期望一一对应）：通知 4（info 1 / warn escalate 2 / warn notify 1）、提问 5（answered 2 / expired 1 / pending 2）、互问 3（replied 2 / pending 1），合计 12。 */
const BASELINE = { notice: 4, ask: 5, consult: 3 };
const seedRows = (db) => {
  const at = 1_700_000_000_000;
  const ins = (sql, ...p) => db.prepare(sql).run(...p);
  ins("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a-dev','t019-g3','agent','developer','seed01')");
  ins("INSERT INTO task_notices (id,root_session_id,task_id,kind,level,title,body,actor_runtime_session_id,created_at) VALUES ('n-info','r1',NULL,'notify','info','普通通知','正文一',NULL,?)", at + 1);
  ins("INSERT INTO task_notices (id,root_session_id,task_id,kind,level,title,body,actor_runtime_session_id,created_at) VALUES ('n-warn1','r1',NULL,'escalate','warn','环节受阻','原因一','engine',?)", at + 2);
  ins("INSERT INTO task_notices (id,root_session_id,task_id,kind,level,title,body,actor_runtime_session_id,created_at) VALUES ('n-warn2','r1',NULL,'escalate','warn','提问超时','', 'engine',?)", at + 3);
  ins("INSERT INTO task_notices (id,root_session_id,task_id,kind,level,title,body,actor_runtime_session_id,created_at) VALUES ('n-warn3','r1',NULL,'notify','warn','[warn] 风险提示','正文四','sess-a',?)", at + 4);
  ins("INSERT INTO human_asks (id,root_session_id,task_id,question,detail,status,answer,answered_at,answered_by_session,batch_id,seq,created_at) VALUES ('a-ans1','r1',NULL,'问题一？','说明一','answered','A｜补充：尽量简单',?,'ui-1','b1',1,?)", at + 10, at + 11);
  ins("INSERT INTO human_asks (id,root_session_id,task_id,question,detail,status,answer,answered_at,answered_by_session,batch_id,seq,created_at) VALUES ('a-ans2','r1',NULL,'问题二？','','answered','B',?,'ui-1','b1',2,?)", at + 10, at + 12);
  ins("INSERT INTO human_asks (id,root_session_id,task_id,question,detail,status,batch_id,seq,created_at) VALUES ('a-exp','r1',NULL,'过期题？','说明','expired','a-exp',1,?)", at + 13);
  ins("INSERT INTO human_asks (id,root_session_id,task_id,question,detail,status,batch_id,seq,created_at) VALUES ('a-pend1','r1',NULL,'待答一？','','pending','b3',1,?)", at + 14);
  ins("INSERT INTO human_asks (id,root_session_id,task_id,question,detail,status,batch_id,seq,created_at) VALUES ('a-pend2','r1',NULL,'待答二？','说明','pending','b3',2,?)", at + 15);
  ins("INSERT INTO agent_consults (id,root_session_id,task_id,question,target_agent_id,status,reply_text,replied_at,created_at) VALUES ('c-rep1','r1',NULL,'怎么实现的？（验收要点）','a-dev','replied','这样实现',?,?)", at + 21, at + 22);
  ins("INSERT INTO agent_consults (id,root_session_id,task_id,question,target_agent_id,status,reply_text,replied_at,created_at) VALUES ('c-rep2','r1',NULL,'锁定了没有？','a-dev','replied','锁了',?,?)", at + 21, at + 23);
  ins("INSERT INTO agent_consults (id,root_session_id,task_id,question,target_agent_id,status,created_at) VALUES ('c-pend','r1',NULL,'还没回复？','a-dev','pending',?)", at + 24);
};
/* node:sqlite 返回 null 原型行，deepEqual 前转成普通对象。 */
const plain = (rows) => rows.map((r) => ({ ...r }));
const legacyDist = (db) => ({
  notice: plain(db.prepare("SELECT level, kind, count(*) n FROM task_notices GROUP BY 1,2 ORDER BY 1,2").all()),
  ask: plain(db.prepare('SELECT status, count(*) n, sum(answer IS NOT NULL) answered FROM human_asks GROUP BY 1 ORDER BY 1').all()),
  consult: plain(db.prepare('SELECT status, count(*) n, sum(reply_text IS NOT NULL) replied FROM agent_consults GROUP BY 1 ORDER BY 1').all()),
});
const requestDist = (db) => ({
  notice: plain(db.prepare("SELECT level, variant, count(*) n FROM task_requests WHERE kind='notice' GROUP BY 1,2 ORDER BY 1,2").all()),
  ask: plain(db.prepare("SELECT status, count(*) n, sum(reply_text IS NOT NULL) answered FROM task_requests WHERE kind='ask' GROUP BY 1 ORDER BY 1").all()),
  consult: plain(db.prepare("SELECT status, count(*) n, sum(reply_text IS NOT NULL) replied FROM task_requests WHERE kind='consult' GROUP BY 1 ORDER BY 1").all()),
});
/** 造一个 v32 形态的工作区库（三张老表 + 基线行），返回路径与老表分布基线。 */
function buildLegacyV32(path, { seed = true } = {}) {
  const db = new DatabaseSync(path);
  db.exec(readFileSync(wsSchema, 'utf8'));
  db.exec(LEGACY_COLLAB_V32);
  db.exec("INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,32,'t019-g3','/tmp/piline-t019',1);");
  if (seed) seedRows(db);
  const base = { ...legacyDist(db), events: db.prepare('SELECT count(*) n FROM task_events').get().n };
  db.close();
  return base;
}
const count = (db, kind) => db.prepare('SELECT count(*) n FROM task_requests WHERE kind=?').get(kind).n;
const objectsOf = (db) => {
  const colSig = (t) => db.prepare(`PRAGMA table_info("${t}")`).all().map((c) => `${c.name} ${c.type} ${c.notnull} ${c.dflt_value === null ? '' : c.dflt_value} ${c.pk}`).sort().join(';');
  return db.prepare("SELECT type, name, COALESCE(sql,'') sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_autoindex%' ORDER BY type, name").all()
    .map((r) => `${r.type} ${r.name} ${r.type === 'table' ? colSig(r.name) : r.sql.replace(/\s+/g, ' ')}`);
};
const open = (path, extra = {}) => ensureDatabase(path, { kind: 'workspace', schemaPath: wsSchema, migrationsDir: migDir, workspaceId: 't019-g3', workspacePath: tmpdir(), ...extra });

test('(a) v32 -> v33：请求表各类条数、状态分布与老表基线逐格相等，回答与时间原值带入，老表删除', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-t019-upgrade-'));
  try {
    const path = join(root, 'ws.db'), base = buildLegacyV32(path);
    assert.equal(BASELINE.notice + BASELINE.ask + BASELINE.consult, 12, '基线行数固定为 12');
    const up = open(path), db = up.db;
    try {
      assert.equal(up.schemaVersion, 34); assert.equal(WORKSPACE_SCHEMA_VERSION, 34); assert.deepEqual(up.upgradedVersions, [33, 34]);
      const dist = requestDist(db);
      assert.deepEqual(dist.notice, [{ level: 'info', variant: 'notify', n: 1 }, { level: 'warn', variant: 'escalate', n: 2 }, { level: 'warn', variant: 'notify', n: 1 }], '通知 级别×子类分布');
      assert.deepEqual(dist.ask, [{ status: 'answered', n: 2, answered: 2 }, { status: 'expired', n: 1, answered: 0 }, { status: 'pending', n: 2, answered: 0 }], '提问 状态分布与已答条数');
      assert.deepEqual(dist.consult, [{ status: 'pending', n: 1, replied: 0 }, { status: 'replied', n: 2, replied: 2 }], '互问 状态分布与已回复条数');
      assert.equal(count(db, 'notice'), BASELINE.notice); assert.equal(count(db, 'ask'), BASELINE.ask); assert.equal(count(db, 'consult'), BASELINE.consult);
      assert.equal(db.prepare('SELECT count(*) n FROM task_requests').get().n, 12, '请求表总行数 = 三张老表之和');
      /* 回答与时间原值带入。 */
      const a1 = db.prepare("SELECT * FROM task_requests WHERE id='a-ans1'").get();
      assert.deepEqual({ kind: a1.kind, title: a1.title, body: a1.body, status: a1.status, reply: a1.reply_text, repliedAt: a1.replied_at, by: a1.answered_by_session, batch: a1.batch_id, seq: a1.seq },
        { kind: 'ask', title: '问题一？', body: '说明一', status: 'answered', reply: 'A｜补充：尽量简单', repliedAt: 1_700_000_000_010, by: 'ui-1', batch: 'b1', seq: 1 });
      const c1 = db.prepare("SELECT * FROM task_requests WHERE id='c-rep1'").get();
      assert.deepEqual({ kind: c1.kind, title: c1.title, body: c1.body, status: c1.status, reply: c1.reply_text, repliedAt: c1.replied_at },
        { kind: 'consult', title: '', body: '怎么实现的？（验收要点）', status: 'replied', reply: '这样实现', repliedAt: 1_700_000_000_021 }, '互问：标题留空、正文为问句全文、回复与时间带入');
      const n2 = db.prepare("SELECT * FROM task_requests WHERE id='n-warn2'").get();
      assert.deepEqual({ kind: n2.kind, variant: n2.variant, level: n2.level, status: n2.status, title: n2.title, engine: n2.actor_runtime_session_id },
        { kind: 'notice', variant: 'escalate', level: 'warn', status: 'none', title: '提问超时', engine: 'engine' }, '通知：子类与级别带入，状态恒为无需回应');
      /* 表规则与老表删除。 */
      for (const old of ['task_notices', 'human_asks', 'agent_consults']) assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name=?").get(old).n, 0, `${old} 已删`);
      assert.equal(db.prepare("SELECT count(*) n FROM task_requests WHERE kind='notice' AND status<>'none'").get().n, 0, '通知状态恒为 none');
      assert.equal(db.prepare("SELECT count(*) n FROM task_requests WHERE kind IN ('notice','ask') AND (recipient_kind<>'human' OR target_node_id IS NOT NULL OR target_agent_id IS NOT NULL)").get().n, 0, '通知/提问：接收方为人且无目标');
      assert.equal(db.prepare("SELECT count(*) n FROM task_requests WHERE kind='consult' AND (recipient_kind<>'agent' OR status NOT IN ('pending','replied','unroutable'))").get().n, 0, '互问：接收方为 Agent 且状态合法');
      assert.equal(db.prepare('SELECT count(*) n FROM task_events').get().n, base.events, '事件表行数不变');
      assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'FK 0 残留');
    } finally { up.db.close(); }
    const again = open(path);
    try { assert.equal(again.schemaVersion, 34); assert.deepEqual(again.upgradedVersions || [], []); assert.equal(count(again.db, 'ask'), BASELINE.ask, '重跑幂等：行数不变'); }
    finally { again.db.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('(b) 空库从零建到最新 与 旧库升级后的 表/索引/触发器清单完全相同', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-t019-shape-'));
  try {
    const fresh = open(join(root, 'fresh.db'));
    const legacyPath = join(root, 'up.db'); buildLegacyV32(legacyPath);
    const upgraded = open(legacyPath);
    try {
      const a = objectsOf(fresh.db), b = objectsOf(upgraded.db);
      assert.deepEqual(b, a, '升级库与空库的对象清单（表列签名/索引/触发器）一致');
      assert.ok(a.length > 60, `对象数 ${a.length}`);
    } finally { fresh.db.close(); upgraded.db.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('(c) 搬运之后、删老表之前注入失败 → 整步回滚停在 v32；去掉注入后续跑到位', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-t019-rollback-'));
  try {
    const copy = join(root, 'migs'); cpSync(migDir, copy, { recursive: true });
    const target = join(copy, MIG), original = readFileSync(target, 'utf8');
    assert.ok(original.includes('DROP TABLE task_notices;'), '迁移里有删老表语句（注入锚点）');
    writeFileSync(target, original.replace('DROP TABLE task_notices;', 'INSERT INTO __t019_fault__ VALUES (1);\nDROP TABLE task_notices;'));
    const path = join(root, 'ws.db'), base = buildLegacyV32(path);
    assert.throws(() => open(path, { migrationsDir: copy }), /__t019_fault__/, '注入的失败必须抛出');
    const after = new DatabaseSync(path, { readOnly: true });
    try {
      assert.equal(after.prepare('SELECT schema_version v FROM workspace_meta WHERE id=1').get().v, 32, '版本停在 32');
      assert.equal(after.prepare('SELECT count(*) n FROM sqlite_master WHERE name=\'task_requests\'').get().n, 0, '请求表不存在（无半搬状态）');
      assert.deepEqual(legacyDist(after), { notice: base.notice, ask: base.ask, consult: base.consult }, '三张老表与行原样保留');
      assert.equal(after.prepare('SELECT count(*) n FROM schema_migrations WHERE version=33').get().n, 0, '未记 33');
    } finally { after.close(); }
    writeFileSync(target, original);
    const up = open(path, { migrationsDir: copy });
    try {
      assert.equal(up.schemaVersion, 34); assert.equal(up.db.prepare('SELECT count(*) n FROM task_requests').get().n, 12, '修复后升级到位且满足 (a) 的条数');
    } finally { up.db.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('(d) 迁移脚本：逐类核对必须排在删老表之前；三类搬运与八项核对缺一不可', () => {
  const sql = readFileSync(join(migDir, MIG), 'utf8');
  const pos = (needle) => { const i = sql.indexOf(needle); assert.ok(i >= 0, `迁移缺少：${needle}`); return i; };
  const firstCheck = pos('INSERT INTO t019_check'), lastDrop = pos('DROP TABLE agent_consults;');
  assert.ok(firstCheck < pos('DROP TABLE task_notices;') && firstCheck < lastDrop, '核对（INSERT INTO t019_check）必须先于删老表');
  for (const table of ['task_notices', 'human_asks', 'agent_consults']) assert.ok(sql.includes(`FROM ${table};`), `缺少从 ${table} 的搬运`);
  assert.equal((sql.match(/INSERT INTO t019_check/g) || []).length, 8, '八项核对：三类条数 + 通知/提问/互问状态分布 + 提问已答 + 互问已回复');
  assert.ok(/RAISE\(ABORT, 'v33 task_requests 核对不过：'/.test(sql), '核对不过必须 RAISE(ABORT)');
  assert.equal(readdirSync(migDir).filter((n) => /^\d+_.*\.sql$/.test(n)).map((n) => Number(n.split('_')[0])).filter((v) => v === 33).length, 1, 'v33 迁移恰好一个文件（链单头）');
});
