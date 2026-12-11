import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = fileURLToPath(new URL('.', import.meta.url));
const globalSchema = readFileSync(`${here}global/schema.sql`, 'utf8');
const globalDesign = readFileSync(`${here}global/design.sql`, 'utf8');
const globalSeed = readFileSync(`${here}global/seed.sql`, 'utf8');
const workspaceSchema = readFileSync(`${here}workspace/schema.sql`, 'utf8');
const workspaceSeed = readFileSync(`${here}workspace/seed.sql`, 'utf8');

const assert = (cond, label) => { if (!cond) throw new Error(`assert failed: ${label}`); };
const gdb = new DatabaseSync(':memory:');
gdb.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
gdb.exec(globalSchema);
assert(gdb.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n === 2, '2 global base tables (before design.sql)');
gdb.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,1,?,?)')
  .run('verify-instance', '0.8.0');
assert(gdb.prepare("SELECT count(*) n FROM global_meta").get().n === 1, 'global_meta');
gdb.exec(globalDesign);
gdb.exec(globalSeed);
/* v17：归属技能列（全局 Agent / 全局工作流节点）。 */
assert(gdb.prepare("SELECT count(*) n FROM pragma_table_info('global_agents') WHERE name='owned_skills_json'").get().n === 1, 'global_agents.owned_skills_json exists');
assert(gdb.prepare("SELECT count(*) n FROM pragma_table_info('global_graph_nodes') WHERE name='owned_skills_json'").get().n === 1, 'global_graph_nodes.owned_skills_json exists');
assert(String(gdb.prepare("SELECT dflt_value d FROM pragma_table_info('global_agents') WHERE name='owned_skills_json'").get().d) === "'[]'", 'global_agents.owned_skills_json defaults to an empty list');

const wdb = new DatabaseSync(':memory:');
wdb.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
wdb.exec(workspaceSchema);
wdb.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,2,?,?,1)')
  .run('piline', '/tmp/piline-verify');
wdb.exec(workspaceSeed);
const db = wdb;

const one = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const reject = (label, sql, ...args) => {
  try { db.prepare(sql).run(...args); }
  catch (e) { console.log(`PASS reject: ${label} (${e.message.split('\n')[0]})`); return; }
  throw new Error(`expected reject: ${label}`);
};

assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").n === 23, '23 workspace tables');
assert(one("SELECT count(*) n FROM workspace_meta").n === 1, 'workspace_meta');
assert(gdb.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='graphs'").get().n === 0, 'global has no workspace tables');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='global_settings'").n === 0, 'workspace has no global settings');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='meta'").n === 0, 'workspace has no legacy meta');
/* 种子形状：两库都只有真人 Boss，没有任何机器 Agent，全局库没有任何工作流。
   后面的探针用的 test-lead / test-dev 是这里自己插的夹具，不来自种子。 */
const gOne = (sql) => gdb.prepare(sql).get();
assert(one("SELECT id,kind FROM agents WHERE deleted_at IS NULL").id === 'Boss', 'workspace seed: exactly one live agent row (Boss)');
assert(one("SELECT kind FROM agents WHERE id='Boss'").kind === 'human', 'workspace seed: Boss is human');
assert(one("SELECT count(*) n FROM agents WHERE kind='agent'").n === 0, 'workspace seed: 0 machine agents');
assert(gOne("SELECT id FROM global_agents WHERE deleted_at IS NULL").id === 'Boss', 'global seed: exactly one live agent row (Boss)');
assert(gOne("SELECT kind FROM global_agents WHERE id='Boss'").kind === 'human', 'global seed: Boss is human');
assert(gOne("SELECT count(*) n FROM global_agents WHERE kind='agent'").n === 0, 'global seed: 0 machine agents');
assert(gOne("SELECT count(*) n FROM global_graphs").n === 0, 'global seed: 0 graphs');
assert(gOne("SELECT count(*) n FROM global_graph_versions").n === 0, 'global seed: 0 graph versions');
run("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('test-lead','piline','agent','test-lead','lead01')");
run("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('test-dev','piline','agent','test-dev','dev001')");
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='trigger'").n === 25, '25 triggers');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'").n === 43, '43 indexes');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name IN ('agent_sessions','node_leases','dispatches','task_revisions','agent_tool_audit')").n === 5, '5 control-plane tables');
/* v14：workspace_settings（项目提示词 阶段 1）。表存在、列形正确（STRICT），
   读写往返成立；缺表时上面的计数断言会直接失败（反向探针见 tests/db.test.mjs）。 */
const wsCols = db.prepare("SELECT name,type,\"notnull\",pk FROM pragma_table_info('workspace_settings') ORDER BY name").all();
const wsByName = new Map(wsCols.map(c => [c.name, c]));
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='workspace_settings'").n === 1, 'workspace_settings exists');
assert(wsCols.length === 3, 'workspace_settings has exactly key/value/updated_at');
assert(wsByName.get('key')?.type === 'TEXT' && wsByName.get('key')?.pk === 1 && wsByName.get('key')?.notnull === 1, 'workspace_settings.key TEXT PK NOT NULL');
assert(wsByName.get('value')?.type === 'TEXT' && wsByName.get('value')?.notnull === 1, 'workspace_settings.value TEXT NOT NULL');
assert(wsByName.get('updated_at')?.type === 'INTEGER' && wsByName.get('updated_at')?.notnull === 1, 'workspace_settings.updated_at INTEGER NOT NULL');
run("INSERT INTO workspace_settings (key,value) VALUES ('project_prompt','你好')");
assert(one("SELECT value FROM workspace_settings WHERE key='project_prompt'").value === '你好', 'workspace_settings round-trip');
/* STRICT 类型探针：updated_at 是 INTEGER，塞不进来的文本必须被拒
   （TEXT 列靠 affinity 会把数字转文本，所以数字不算 STRICT 违规）。 */
reject('workspace_settings updated_at must be INTEGER', "INSERT INTO workspace_settings (key,value,updated_at) VALUES ('bad','x','oops')");
console.log('PASS workspace_settings (v14)');

/* v15：events.subject_kind CHECK 增加 'workspace'（工作区级事件）。 */
run("INSERT INTO events (id,subject_kind,type) VALUES ('ev_ws','workspace','workspace.prompt.save')");
assert(one("SELECT subject_kind FROM events WHERE id='ev_ws'").subject_kind === 'workspace', 'events accepts workspace subject_kind');
reject('events bogus subject_kind', "INSERT INTO events (id,subject_kind,type) VALUES ('ev_bad','bogus','x')");
console.log('PASS events workspace subject (v15)');
console.log('PASS schema/seed shape');

run("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','piline','dev','开发')");
run("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','test-lead')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('s','gv1','s','开始','marker','start',178,20,'')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('n1','gv1','n1','筛选','agent','normal',140,90,'问清楚')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('n2','gv1','n2','验收','human','normal',140,165,'人看')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('e','gv1','e','完成','marker','end',178,240,'')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge1','gv1','s','n1','flow')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge2','gv1','n1','n2','flow')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge3','gv1','n2','e','flow')");
run("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na1','gv1','n1','agent','agent','test-lead')");
run("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na2','gv1','n2','human','human','Boss')");
console.log('PASS draft graph/nodes/edges/assignments');

/* Node Skills/models live in their own JSON array columns (v6). A written list
   must read back unchanged, and every other node keeps the empty default. */
run("UPDATE graph_nodes SET skills_json=?, models_json=? WHERE id='n1'",
  JSON.stringify(['kit-mail', 'kit-report']), JSON.stringify(['zai/glm-5.3-flash']));
const runtimeNode = one("SELECT skills_json s, models_json m FROM graph_nodes WHERE id='n1'");
assert(JSON.stringify(JSON.parse(runtimeNode.s)) === JSON.stringify(['kit-mail', 'kit-report']), 'node skills_json round-trip');
assert(JSON.stringify(JSON.parse(runtimeNode.m)) === JSON.stringify(['zai/glm-5.3-flash']), 'node models_json round-trip');
assert(JSON.parse(one("SELECT skills_json s FROM graph_nodes WHERE id='n2'").s).length === 0, 'node skills default to an empty list');
assert(JSON.parse(one("SELECT models_json m FROM graph_nodes WHERE id='n2'").m).length === 0, 'node models default to an empty list');
console.log('PASS node skills/models columns round-trip');

/* v17：归属技能列（Agent / 工作流节点）。空默认、JSON 数组往返、坏值不写。 */
for (const table of ['agents', 'graph_nodes']) {
  const col = db.prepare(`SELECT name,type,"notnull",dflt_value FROM pragma_table_info('${table}') WHERE name='owned_skills_json'`).get();
  assert(col && col.type === 'TEXT' && col.notnull === 1, `${table}.owned_skills_json TEXT NOT NULL`);
  assert(String(col.dflt_value) === "'[]'", `${table}.owned_skills_json defaults to '[]'`);
}
const ownedFixture = JSON.stringify([{ name: 'kit-v17', files: { 'SKILL.md': '---\nname: kit-v17\ndescription: v17 fixture\n---\nbody' } }]);
run("UPDATE agents SET owned_skills_json=? WHERE id='test-lead'", ownedFixture);
run("UPDATE graph_nodes SET owned_skills_json=? WHERE id='n1'", ownedFixture);
assert(one("SELECT owned_skills_json o FROM agents WHERE id='test-lead'").o === ownedFixture, 'agents.owned_skills_json round-trip');
assert(one("SELECT owned_skills_json o FROM graph_nodes WHERE id='n1'").o === ownedFixture, 'graph_nodes.owned_skills_json round-trip');
console.log('PASS owned skills columns (v17)');

/* 2026-12-08 v13：任务实例节点也有 skills_json（开始/结束与业务节点对齐）。 */
const taskCols = db.prepare("SELECT name FROM pragma_table_info('nodes')").all().map(r => r.name);
assert(taskCols.includes('prompt') && taskCols.includes('skills_json'), 'nodes expose prompt + skills_json');
const defSkill = db.prepare("SELECT dflt_value d FROM pragma_table_info('nodes') WHERE name='skills_json'").get();
assert(String(defSkill.d) === "'[]'", 'nodes.skills_json defaults to an empty list');
console.log('PASS task node skills_json column');

reject('draft human assignment with agent', "UPDATE node_assignments SET assignee_kind='agent', agent_id='test-lead' WHERE id='na2'");
reject('draft assignment marker', "INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind) VALUES ('na_bad','gv1','s','agent','l1_owner')");
reject('draft edge from end', "INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge_bad','gv1','e','n1','flow')");
reject('draft edge to start', "INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge_bad2','gv1','n2','s','flow')");
reject('rework missing guard', "INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge_bad3','gv1','n2','n1','rework')");
reject('start kind agent', "INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('bad_start','gv1','bad_start','坏','agent','start')");

run("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'");
for (const [label, sql] of [
  ['published node insert', "INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('x','gv1','x','X','agent','normal')"],
  ['published node update', "UPDATE graph_nodes SET name='x' WHERE id='n1'"],
  ['published node delete', "DELETE FROM graph_nodes WHERE id='n1'"],
  ['published edge insert', "INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('x','gv1','n1','e','flow')"],
  ['published assignment insert', "INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('x','gv1','n1','agent','agent','test-lead')"],
  ['published version update', "UPDATE graph_versions SET published_by='x' WHERE id='gv1'"],
  ['published version delete', "DELETE FROM graph_versions WHERE id='gv1'"],
]) reject(label, sql);
console.log('PASS published immutability');

run("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','piline','T01','root-1','g1','gv1','测试任务','test-lead')");
assert(one("SELECT priority, cycle, revision FROM tasks WHERE id='t1'").priority === 2, 'task priority defaults to 2 (P2)');
assert(one("SELECT cycle FROM tasks WHERE id='t1'").cycle === '', 'task cycle defaults to empty');
assert(one("SELECT revision FROM tasks WHERE id='t1'").revision === 1, 'task revision defaults to 1');
reject('task priority out of range', "INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,priority) VALUES ('t_bad2','piline','T98','root-1','g1','gv1','坏','test-lead',9)");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready) VALUES ('ns','t1','S','s','开始','marker','start','not_started',0)");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,prompt) VALUES ('nn1','t1','1','n1','筛选','agent','normal','not_started',1,'test-lead','问清楚')");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,prompt) VALUES ('nn2','t1','2','n2','验收','human','normal','not_started',0,'Boss','人看')");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready) VALUES ('ne','t1','E','e','完成','marker','end','not_started',0)");
run("INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,kind,is_task_owner,role,depth,seq,runtime_name,display_name,path,session_id,status) VALUES ('ai1','piline','root-1','t1','test-lead','L1',1,'owner',1,1,'lead-t1','test-lead','L1-A1','sess-1','active')");
run("UPDATE tasks SET l1_agent_instance_id='ai1' WHERE id='t1'");
run("INSERT INTO node_runs (id,node_id,agent_instance_id,iteration,status,prompt_snapshot) VALUES ('r1','nn1','ai1',1,'running','问清楚')");
run("INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind) VALUES ('ne1','t1','nn1','nn2','flow')");
console.log('PASS task/instance/run');

reject('second running run', "INSERT INTO node_runs (id,node_id,agent_instance_id,iteration,status) VALUES ('r2','nn1','ai1',2,'running')");
reject('human node with agent assignee', "INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,status,assignee_agent_id) VALUES ('bad','t1','9','坏','human','normal','not_started','test-lead')");
reject('node edge cross task', "INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind) VALUES ('bad','none','nn1','nn2','flow')");
reject('is_ready on running', "INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,status,is_ready,assignee_agent_id) VALUES ('bad2','t1','8','坏','agent','normal','running',1,'test-lead')");
reject('blocked without reason', "INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,status,is_ready,assignee_agent_id) VALUES ('bad3','t1','7','坏','agent','normal','blocked',0,'test-lead')");
reject('avatar seed empty', "INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('badseed','piline','agent','badseed','')");
reject('graph default l1 human', "INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv_bad','g1',2,'draft','Boss')");
reject('task l1 human', "INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t_bad','piline','T99','root-1','g1','gv1','坏','Boss')");
reject('agent message mixed from', "INSERT INTO agent_messages (id,root_session_id,from_kind,to_kind,kind) VALUES ('m_bad','root-1','human','l0','notify')");
console.log('PASS task/node/edge checks');

// Draft cascade: deleting a node removes its edges/assignments.
run("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv2','g1',3,'draft','test-lead')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('s2','gv2','s','开始','marker','start')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('a2','gv2','a','A','agent','normal')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge2a','gv2','s','a','flow')");
run("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na2a','gv2','a','agent','agent','test-lead')");
run("DELETE FROM graph_nodes WHERE id='a2'");
assert(one("SELECT count(*) n FROM graph_edges WHERE id='ge2a'").n === 0, 'edge cascade');
assert(one("SELECT count(*) n FROM node_assignments WHERE id='na2a'").n === 0, 'assignment cascade');
console.log('PASS node delete cascade');

// ===== Automation control plane (v2) =====
run("INSERT INTO agent_sessions (id,workspace_id,task_id,role,session_id) VALUES ('as1','piline','t1','L1','sess-1')");
run("INSERT INTO agent_sessions (id,workspace_id,task_id,role,session_id,parent_session_id,agent_id) VALUES ('as2','piline','t1','L2','sess-2','sess-1','test-dev')");
assert(one("SELECT role FROM agent_sessions WHERE session_id='sess-2'").role === 'L2', 'agent_sessions insert');
reject('agent_sessions duplicate session', "INSERT INTO agent_sessions (id,workspace_id,task_id,role,session_id) VALUES ('as3','piline','t1','L0','sess-1')");
reject('agent_sessions bad role', "INSERT INTO agent_sessions (id,workspace_id,task_id,role,session_id) VALUES ('as4','piline','t1','L9','sess-9')");

run("INSERT INTO node_leases (id,task_id,node_id,session_id,expires_at) VALUES ('nl1','t1','nn1','sess-1',9999999999999)");
assert(one("SELECT session_id FROM node_leases WHERE node_id='nn1'").session_id === 'sess-1', 'node lease insert');
reject('second lease on same node', "INSERT INTO node_leases (id,task_id,node_id,session_id,expires_at) VALUES ('nl2','t1','nn1','sess-2',9999999999999)");

run("INSERT INTO dispatches (id,task_id,node_id,target_session_id,target_role,type,dedupe_key) VALUES ('d1','t1','nn1','sess-1','L1','node.ready','t1:nn1:node.ready:sess-1')");
run("INSERT OR IGNORE INTO dispatches (id,task_id,node_id,target_session_id,target_role,type,dedupe_key) VALUES ('d2','t1','nn1','sess-1','L1','node.ready','t1:nn1:node.ready:sess-1')");
assert(one("SELECT count(*) n FROM dispatches WHERE dedupe_key='t1:nn1:node.ready:sess-1'").n === 1, 'dispatch dedupe keeps one row');
reject('dispatch bad state', "UPDATE dispatches SET state='bogus' WHERE id='d1'");
run("UPDATE dispatches SET state='sent', attempts=1, sent_at=1 WHERE id='d1'");
assert(one("SELECT state FROM dispatches WHERE id='d1'").state === 'sent', 'dispatch state machine');

run("INSERT INTO task_revisions (id,task_id,revision,event_type) VALUES ('tr1','t1',1,'node.completed:1')");
run("UPDATE tasks SET revision=2 WHERE id='t1'");
assert(one("SELECT revision FROM tasks WHERE id='t1'").revision === 2, 'task revision bump');
run("INSERT INTO agent_tool_audit (id,session_id,role,tool,ok) VALUES ('au1','sess-1','L1','piline_node_complete',1)");
assert(one("SELECT count(*) n FROM agent_tool_audit").n === 1, 'audit insert');
console.log('PASS control-plane tables');

assert(db.prepare('PRAGMA foreign_key_check').all().length === 0, 'workspace foreign_key_check');
assert(gdb.prepare('PRAGMA foreign_key_check').all().length === 0, 'global foreign_key_check');
assert(one('PRAGMA integrity_check').integrity_check === 'ok', 'workspace integrity_check');
assert(gdb.prepare('PRAGMA integrity_check').get().integrity_check === 'ok', 'global integrity_check');
console.log('ALL PASS');
