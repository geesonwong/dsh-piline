const sessionBindingOf = (db, sid) => db.prepare("SELECT id,role,task_id,agent_id,global_agent_id FROM agent_sessions WHERE session_id=?").get(sid);
const globalAgentRowOf = (gdb, id) => gdb.prepare("SELECT * FROM global_agents WHERE id=?").get(id);
const agentRowOf = (db, id) => db.prepare("SELECT * FROM agents WHERE id=?").get(id);
const activeNodePromptOf = (db, taskId, sessionId, sid) => db.prepare("SELECT prompt FROM nodes WHERE task_id=? AND assignee_session_id=? AND node_role='normal' AND (status IN ('running','blocked') OR EXISTS (SELECT 1 FROM task_events e WHERE e.task_id=nodes.task_id AND e.node_id=nodes.id AND e.type='node.bind' AND json_extract(e.payload_json,'$.sessionId')=?)) ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END, updated_at DESC LIMIT 1").get(taskId, sessionId, sid);
const runningAgentCountOf = (db, taskId) => db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL").get(String(taskId))?.n || 0;
const sharedVersionStatusOf = (g, vid) => g.prepare("SELECT status FROM global_graph_versions WHERE id=?").get(vid);
const isTopLevelL1Session = (db, sessionId) => !!db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND role='L1' AND parent_session_id IS NULL").get(String(sessionId ?? ""));
const reassignSessionId = (db, newSessionId, rowId, oldSessionId) => db.prepare("UPDATE agent_sessions SET session_id=? WHERE id=? AND session_id=?").run(newSessionId, rowId, oldSessionId);
const publishedGraphByName = (db, graphName) => db.prepare("SELECT g.id graphId, gv.default_l1_agent_id l1 FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published' WHERE g.archived_at IS NULL AND (g.name=? OR g.key=?) ORDER BY gv.version DESC LIMIT 1").get(graphName, graphName);
const sharedGraphExists = (gdb, graphName) => !!gdb.prepare("SELECT 1 FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published' WHERE gg.archived_at IS NULL AND gg.name=? LIMIT 1").get(graphName);
const agentKindRowOf = (db, id) => db.prepare("SELECT kind,deleted_at FROM agents WHERE id=?").get(id);
const publishedGraphVersions = (db) => db.prepare("SELECT g.name,gv.version FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published' WHERE g.archived_at IS NULL ORDER BY g.name").all();
const sharedGraphVersions = (gdb) => gdb.prepare("SELECT gg.name,gv.version FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published' WHERE gg.archived_at IS NULL ORDER BY gg.name").all();
const recentActiveTasks = (db) => db.prepare("SELECT display_id displayId,title FROM tasks WHERE status IN ('running','paused') ORDER BY created_at DESC LIMIT 10").all();
export {
  activeNodePromptOf,
  agentKindRowOf,
  agentRowOf,
  globalAgentRowOf,
  isTopLevelL1Session,
  publishedGraphByName,
  publishedGraphVersions,
  reassignSessionId,
  recentActiveTasks,
  runningAgentCountOf,
  sessionBindingOf,
  sharedGraphExists,
  sharedGraphVersions,
  sharedVersionStatusOf
};
