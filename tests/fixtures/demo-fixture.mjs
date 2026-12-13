/* 测试夹具：一张「开始 → 筛选与澄清（Agent）→ 人工评审（真人）→ 完成」的已发布
   工作流，外加一个停在「筛选与澄清」的任务 T001。
   背景：这组数据原本是产品的「首次运行示例」，2026-12-10 Geeson 拍板取消该示例
   （全局共享流水线可用后它只剩干扰）。被测行为没变，所以把示例数据原样搬到这里，
   由需要的用例显式装入；产品代码不再自动写入任何示例。 */
import { withImmediateTx } from '../../lib/host/db.js';
import { ensureTaskDir } from '../../lib/host/tasks.js';
import { seedTestAgents } from './seed-fixture.mjs';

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
      VALUES (?,?,?,?,?)`).run('demo-graph-v1', 'demo-graph', 1, 'draft', 'test_lead');
    const node = tx.prepare(`INSERT INTO graph_nodes
      (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,config_json,sort_order)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    node.run('demo-start', 'demo-graph-v1', 'start', '开始', 'marker', 'start', 180, 0, '', '{}', 0);
    node.run('demo-n1', 'demo-graph-v1', 'research', '筛选与澄清', 'agent', 'normal', 180, 136, '把任务目标、约束和验收边界问清楚。', '{}', 1);
    node.run('demo-n2', 'demo-graph-v1', 'review', '人工评审', 'human', 'normal', 180, 272, '确认范围与风险。', '{}', 2);
    node.run('demo-end', 'demo-graph-v1', 'end', '完成', 'marker', 'end', 180, 408, '', '{}', 3);
    const assign = tx.prepare(`INSERT INTO node_assignments
      (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
      VALUES (?,?,?,?,?,?,?)`);
    assign.run('demo-a1', 'demo-graph-v1', 'research', 'agent', 'agent', 'test_lead', '{"name":"test_lead"}');
    assign.run('demo-a2', 'demo-graph-v1', 'review', 'human', 'human', 'Boss', '{"name":"Boss"}');
    const edge = tx.prepare(`INSERT INTO graph_edges
      (id,graph_version_id,from_key,to_key,kind,label) VALUES (?,?,?,?,?,?)`);
    edge.run('demo-e1', 'demo-graph-v1', 'start', 'research', 'flow', '');
    edge.run('demo-e2', 'demo-graph-v1', 'research', 'review', 'flow', '');
    edge.run('demo-e3', 'demo-graph-v1', 'review', 'end', 'flow', '');
    tx.prepare("UPDATE graph_versions SET status='published', published_at=?, published_by='seed' WHERE id='demo-graph-v1'").run(now);

    tx.prepare(`INSERT INTO tasks
      (id,workspace_id,display_id,root_session_id,source_session_id,graph_id,graph_version_id,title,description,l1_agent_id,status,priority,cycle,temp_dir,revision)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('demo-task', workspaceId, 'T001', 'demo', '', 'demo-graph', 'demo-graph-v1',
      'PiLine 任务面板', '把任务、工作流和 Agent 放进 DSH 面板。', 'test_lead', 'running', 2, '', '', 1);
    const wsPath = tx.prepare('SELECT workspace_path FROM workspace_meta WHERE id=1').get()?.workspace_path;
    const demoDir = wsPath ? ensureTaskDir(wsPath, { id: 'demo-task', display_id: 'T001', title: 'PiLine 任务面板', graph_version_id: 'demo-graph-v1', temp_dir: null }) : '';
    tx.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(demoDir, 'demo-task');
    const taskNode = tx.prepare(`INSERT INTO nodes
      (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,layout_x,layout_y,prompt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    taskNode.run('demo-tn-start', 'demo-task', 'S', 'start', '开始', 'marker', 'start', 'completed', 0, null, 180, 0, '');
    taskNode.run('demo-tn-1', 'demo-task', '1', 'research', '筛选与澄清', 'agent', 'normal', 'running', 0, 'test_lead', 180, 90, '把任务目标、约束和验收边界问清楚。');
    taskNode.run('demo-tn-2', 'demo-task', '2', 'review', '人工评审', 'human', 'normal', 'not_started', 1, 'Boss', 180, 180, '确认范围与风险。');
    taskNode.run('demo-tn-end', 'demo-task', 'E', 'end', '完成', 'marker', 'end', 'not_started', 0, null, 180, 270, '');
    const taskEdge = tx.prepare('INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind,label) VALUES (?,?,?,?,?,?)');
    taskEdge.run('demo-te1', 'demo-task', 'demo-tn-start', 'demo-tn-1', 'flow', '');
    taskEdge.run('demo-te2', 'demo-task', 'demo-tn-1', 'demo-tn-2', 'flow', '');
    taskEdge.run('demo-te3', 'demo-task', 'demo-tn-2', 'demo-tn-end', 'flow', '');
    tx.prepare("UPDATE workspace_meta SET next_task_seq=2, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1").run();
    tx.prepare('INSERT INTO task_events (id,task_id,subject_kind,type,note) VALUES (?,?,?,?,?)')
      .run('demo-event', 'demo-task', 'task', 'task.seeded', '示例任务');
  });
  return true;
}

/* 打开工作区库、装入夹具、再读一次状态。幂等：已有工作流时不重复装。 */
export function openDemo(svc, sessionId) {
  svc.state(sessionId);
  /* 夹具用到的 Agent（test_lead）显式建，不依赖种子。 */
  seedTestAgents(svc.db, svc.workspaceId);
  seedDemo(svc.db);
  return svc.state(sessionId);
}
