INSERT OR IGNORE INTO global_agents (id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model) VALUES
 ('auditor','agent','L1','auditor','auditor','L1 · 验收','#0b7285','aud1','你是 L1 验收：定义验收、持闸与合入，不写业务代码。',''),
 ('architect','agent','L1','architect','architect','L1 · 架构','#0891b2','arc1','你是 L1 架构：守模块边界、写架构意图与审查意见。',''),
 ('developer','agent','L2','developer','developer','L2 · 开发','#2b6cb0','dev1','你是 L2 开发：按节点提示词施工，完成后向负责人汇报。',''),
 ('designer','agent','L2','designer','designer','L2 · 设计','#7c3aed','des1','你是 L2 设计：做方案、交互与视觉表达，不写业务代码。',''),
 ('researcher','agent','L2','researcher','researcher','L2 · 调研','#0f766e','res1','你是 L2 调研：收集证据、给结论，不写业务代码。',''),
 ('Geeson','human','human','Geeson','Geeson','真人','#475569','g4t7w2h6','','');

INSERT OR IGNORE INTO global_graphs (id,key,name,description) VALUES
 ('g-shared-dev','shared-dev','共享研发流程','Start → 开发 → End 的最小共享模板；工作区可以直接用它建任务。');

INSERT OR IGNORE INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id,published_at,published_by) VALUES
 ('g-shared-dev-v1','g-shared-dev',1,'published','auditor',CAST(strftime('%s','now') AS INTEGER)*1000,'seed');

INSERT OR IGNORE INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt) VALUES
 ('g-shared-dev-s','g-shared-dev-v1','start','开始','marker','start',180,0,''),
 ('g-shared-dev-n1','g-shared-dev-v1','n1','开发','agent','normal',120,100,'按共享模板完成开发并汇报。'),
 ('g-shared-dev-e','g-shared-dev-v1','end','完成','marker','end',180,190,'');

INSERT OR IGNORE INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES
 ('g-shared-dev-a1','g-shared-dev-v1','n1','agent','agent','developer');

INSERT OR IGNORE INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES
 ('g-shared-dev-e1','g-shared-dev-v1','start','n1','flow'),
 ('g-shared-dev-e2','g-shared-dev-v1','n1','end','flow');
