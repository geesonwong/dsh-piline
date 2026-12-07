// Small first-run sample so the panel has something to show. It is ordinary
// workspace data, not a second data source; deleting the workspace DB removes it.

import { withImmediateTx } from './db.js';
import { ensureTaskDir } from './tasks.js';

export function seedDemo(db) {
  const has = db.prepare('SELECT count(*) n FROM graphs').get().n;
  if (has > 0) return false;
  const workspaceId = db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id;
  if (!workspaceId) return false;
  const now = Date.now();
  withImmediateTx(db, tx => {
    tx.prepare('INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)')
      .run('demo-graph', workspaceId, 'dev', '开发', 'PiLine 示例工作流');
    tx.prepare(`INSERT INTO graph_versions
      (id,graph_id,version,status,default_l1_agent_id)
      VALUES (?,?,?,?,?)`).run('demo-graph-v1', 'demo-graph', 1, 'draft', 'auditor');
    const node = tx.prepare(`INSERT INTO graph_nodes
      (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,config_json)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    node.run('demo-start', 'demo-graph-v1', 'start', '开始', 'marker', 'start', 180, 0, '', '{}');
    node.run('demo-n1', 'demo-graph-v1', 'research', '筛选与澄清', 'agent', 'normal', 180, 90, '把任务目标、约束和验收边界问清楚。', '{}');
    node.run('demo-n2', 'demo-graph-v1', 'review', '人工评审', 'human', 'normal', 180, 180, '确认范围与风险。', '{}');
    node.run('demo-end', 'demo-graph-v1', 'end', '完成', 'marker', 'end', 180, 270, '', '{}');
    const assign = tx.prepare(`INSERT INTO node_assignments
      (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
      VALUES (?,?,?,?,?,?,?)`);
    assign.run('demo-a1', 'demo-graph-v1', 'research', 'agent', 'agent', 'auditor', '{"name":"auditor"}');
    assign.run('demo-a2', 'demo-graph-v1', 'review', 'human', 'human', 'Geeson', '{"name":"Geeson"}');
    const edge = tx.prepare(`INSERT INTO graph_edges
      (id,graph_version_id,from_key,to_key,kind,label) VALUES (?,?,?,?,?,?)`);
    edge.run('demo-e1', 'demo-graph-v1', 'start', 'research', 'flow', '');
    edge.run('demo-e2', 'demo-graph-v1', 'research', 'review', 'flow', '');
    edge.run('demo-e3', 'demo-graph-v1', 'review', 'end', 'flow', '');
    tx.prepare("UPDATE graph_versions SET status='published', published_at=?, published_by='seed' WHERE id='demo-graph-v1'").run(now);

    tx.prepare(`INSERT INTO tasks
      (id,workspace_id,display_id,root_session_id,source_session_id,graph_id,graph_version_id,title,description,l1_agent_id,status,priority,cycle,temp_dir,revision)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('demo-task', workspaceId, 'T01', 'demo', '', 'demo-graph', 'demo-graph-v1',
      'PiLine 任务面板', '把任务、工作流和 Agent 放进 DSH 面板。', 'auditor', 'running', 2, '', '', 1);
    const wsPath = tx.prepare('SELECT workspace_path FROM workspace_meta WHERE id=1').get()?.workspace_path;
    const demoDir = wsPath ? ensureTaskDir(wsPath, { id: 'demo-task', display_id: 'T01', title: 'PiLine 任务面板', graph_version_id: 'demo-graph-v1', temp_dir: null }) : '';
    tx.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(demoDir, 'demo-task');
    const taskNode = tx.prepare(`INSERT INTO nodes
      (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,layout_x,layout_y,prompt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    taskNode.run('demo-tn-start', 'demo-task', 'S', 'start', '开始', 'marker', 'start', 'completed', 0, null, 180, 0, '');
    taskNode.run('demo-tn-1', 'demo-task', '1', 'research', '筛选与澄清', 'agent', 'normal', 'running', 0, 'auditor', 180, 90, '把任务目标、约束和验收边界问清楚。');
    taskNode.run('demo-tn-2', 'demo-task', '2', 'review', '人工评审', 'human', 'normal', 'not_started', 1, 'Geeson', 180, 180, '确认范围与风险。');
    taskNode.run('demo-tn-end', 'demo-task', 'E', 'end', '完成', 'marker', 'end', 'not_started', 0, null, 180, 270, '');
    const taskEdge = tx.prepare('INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind,label) VALUES (?,?,?,?,?,?)');
    taskEdge.run('demo-te1', 'demo-task', 'demo-tn-start', 'demo-tn-1', 'flow', '');
    taskEdge.run('demo-te2', 'demo-task', 'demo-tn-1', 'demo-tn-2', 'flow', '');
    taskEdge.run('demo-te3', 'demo-task', 'demo-tn-2', 'demo-tn-end', 'flow', '');
    tx.prepare("UPDATE workspace_meta SET next_task_seq=2, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1").run();
    tx.prepare('INSERT INTO events (id,task_id,subject_kind,type,note) VALUES (?,?,?,?,?)')
      .run('demo-event', 'demo-task', 'task', 'task.seeded', '示例任务');
  });
  return true;
}
