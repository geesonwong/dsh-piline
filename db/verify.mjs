import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = fileURLToPath(new URL('.', import.meta.url));
const globalSchema = readFileSync(`${here}global/schema.sql`, 'utf8');
const workspaceSchema = readFileSync(`${here}workspace/schema.sql`, 'utf8');
const workspaceSeed = readFileSync(`${here}workspace/seed.sql`, 'utf8');

const gdb = new DatabaseSync(':memory:');
gdb.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
gdb.exec(globalSchema);
gdb.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,1,?,?)')
  .run('verify-instance', '0.8.0');

const wdb = new DatabaseSync(':memory:');
wdb.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
wdb.exec(workspaceSchema);
wdb.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)')
  .run('piline', '/tmp/piline-verify');
wdb.exec(workspaceSeed);
const db = wdb;

const assert = (cond, label) => { if (!cond) throw new Error(`assert failed: ${label}`); };
const one = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const reject = (label, sql, ...args) => {
  try { db.prepare(sql).run(...args); }
  catch (e) { console.log(`PASS reject: ${label} (${e.message.split('\n')[0]})`); return; }
  throw new Error(`expected reject: ${label}`);
};

assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").n === 17, '17 workspace tables');
assert(one("SELECT count(*) n FROM workspace_meta").n === 1, 'workspace_meta');
assert(gdb.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n === 2, '2 global tables');
assert(gdb.prepare("SELECT count(*) n FROM global_meta").get().n === 1, 'global_meta');
assert(gdb.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='graphs'").get().n === 0, 'global has no workspace tables');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='global_settings'").n === 0, 'workspace has no global settings');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='meta'").n === 0, 'workspace has no legacy meta');
assert(one("SELECT count(*) n FROM agents").n === 6, 'seed 6 agents');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='trigger'").n === 25, '25 triggers');
assert(one("SELECT count(*) n FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'").n === 38, '38 indexes');
console.log('PASS schema/seed shape');

run("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','piline','dev','开发')");
run("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','auditor')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('s','gv1','s','开始','marker','start',178,20,'')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('n1','gv1','n1','筛选','agent','normal',140,90,'问清楚')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('n2','gv1','n2','验收','human','normal',140,165,'人看')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES ('e','gv1','e','完成','marker','end',178,240,'')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge1','gv1','s','n1','flow')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge2','gv1','n1','n2','flow')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge3','gv1','n2','e','flow')");
run("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na1','gv1','n1','agent','agent','auditor')");
run("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na2','gv1','n2','human','human','Geeson')");
console.log('PASS draft graph/nodes/edges/assignments');

reject('draft human assignment with agent', "UPDATE node_assignments SET assignee_kind='agent', agent_id='auditor' WHERE id='na2'");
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
  ['published assignment insert', "INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('x','gv1','n1','agent','agent','auditor')"],
  ['published version update', "UPDATE graph_versions SET published_by='x' WHERE id='gv1'"],
  ['published version delete', "DELETE FROM graph_versions WHERE id='gv1'"],
]) reject(label, sql);
console.log('PASS published immutability');

run("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','piline','T01','root-1','g1','gv1','测试任务','auditor')");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready) VALUES ('ns','t1','S','s','开始','marker','start','not_started',0)");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,prompt) VALUES ('nn1','t1','1','n1','筛选','agent','normal','not_started',1,'auditor','问清楚')");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,prompt) VALUES ('nn2','t1','2','n2','验收','human','normal','not_started',0,'Geeson','人看')");
run("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready) VALUES ('ne','t1','E','e','完成','marker','end','not_started',0)");
run("INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,kind,is_task_owner,role,depth,seq,runtime_name,display_name,path,session_id,status) VALUES ('ai1','piline','root-1','t1','auditor','L1',1,'owner',1,1,'aud-t1','auditor','L1-A1','sess-1','active')");
run("UPDATE tasks SET l1_agent_instance_id='ai1' WHERE id='t1'");
run("INSERT INTO node_runs (id,node_id,agent_instance_id,iteration,status,prompt_snapshot) VALUES ('r1','nn1','ai1',1,'running','问清楚')");
run("INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind) VALUES ('ne1','t1','nn1','nn2','flow')");
console.log('PASS task/instance/run');

reject('second running run', "INSERT INTO node_runs (id,node_id,agent_instance_id,iteration,status) VALUES ('r2','nn1','ai1',2,'running')");
reject('human node with agent assignee', "INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,status,assignee_agent_id) VALUES ('bad','t1','9','坏','human','normal','not_started','auditor')");
reject('node edge cross task', "INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind) VALUES ('bad','none','nn1','nn2','flow')");
reject('is_ready on running', "INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,status,is_ready,assignee_agent_id) VALUES ('bad2','t1','8','坏','agent','normal','running',1,'auditor')");
reject('blocked without reason', "INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,status,is_ready,assignee_agent_id) VALUES ('bad3','t1','7','坏','agent','normal','blocked',0,'auditor')");
reject('avatar seed empty', "INSERT INTO agents (id,workspace_id,kind,tier,name,avatar_seed) VALUES ('badseed','piline','agent','L1','badseed','')");
reject('graph default l1 human', "INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv_bad','g1',2,'draft','Geeson')");
reject('task l1 human', "INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t_bad','piline','T99','root-1','g1','gv1','坏','Geeson')");
reject('agent message mixed from', "INSERT INTO agent_messages (id,root_session_id,from_kind,to_kind,kind) VALUES ('m_bad','root-1','human','l0','notify')");
console.log('PASS task/node/edge checks');

// Draft cascade: deleting a node removes its edges/assignments.
run("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv2','g1',3,'draft','auditor')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('s2','gv2','s','开始','marker','start')");
run("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('a2','gv2','a','A','agent','normal')");
run("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge2a','gv2','s','a','flow')");
run("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na2a','gv2','a','agent','agent','auditor')");
run("DELETE FROM graph_nodes WHERE id='a2'");
assert(one("SELECT count(*) n FROM graph_edges WHERE id='ge2a'").n === 0, 'edge cascade');
assert(one("SELECT count(*) n FROM node_assignments WHERE id='na2a'").n === 0, 'assignment cascade');
console.log('PASS node delete cascade');

assert(db.prepare('PRAGMA foreign_key_check').all().length === 0, 'workspace foreign_key_check');
assert(gdb.prepare('PRAGMA foreign_key_check').all().length === 0, 'global foreign_key_check');
assert(one('PRAGMA integrity_check').integrity_check === 'ok', 'workspace integrity_check');
assert(gdb.prepare('PRAGMA integrity_check').get().integrity_check === 'ok', 'global integrity_check');
console.log('ALL PASS');
