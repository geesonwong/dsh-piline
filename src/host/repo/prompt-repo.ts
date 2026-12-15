import { SqlDb, SqlRow } from './sql-types.js';
// Prompt-section / session-binding read models (repo layer; T014 S2 从 prompt-section.ts 等收口).
// SQL 原样搬移，不改列清单/语义。
export const sessionBindingOf = (db: SqlDb, sid: string) => db.prepare('SELECT id,role,task_id,agent_id,global_agent_id FROM agent_sessions WHERE session_id=?').get(sid);
export const globalAgentRowOf = (gdb: SqlDb, id: string) => gdb.prepare('SELECT * FROM global_agents WHERE id=?').get(id);
export const agentRowOf = (db: SqlDb, id: string) => db.prepare('SELECT * FROM agents WHERE id=?').get(id);
export const activeNodePromptOf = (db: SqlDb, taskId: string, sessionId: string, sid: string) =>
  db.prepare("SELECT prompt FROM nodes WHERE task_id=? AND assignee_session_id=? AND node_role='normal' AND (status IN ('running','blocked') OR EXISTS (SELECT 1 FROM task_events e WHERE e.task_id=nodes.task_id AND e.node_id=nodes.id AND e.type='node.bind' AND json_extract(e.payload_json,'$.sessionId')=?)) ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END, updated_at DESC LIMIT 1").get(taskId, sessionId, sid);
export const runningAgentCountOf = (db: SqlDb, taskId: string) => db.prepare("SELECT count(*) n FROM agent_sessions WHERE task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL").get(String(taskId))?.n || 0;
export const sharedVersionStatusOf = (g: SqlDb, vid: string) => g.prepare('SELECT status FROM global_graph_versions WHERE id=?').get(vid);
export const isTopLevelL1Session = (db: SqlDb, sessionId: SqlRow) => !!db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND role='L1' AND parent_session_id IS NULL").get(String(sessionId ?? ''));
export const reassignSessionId = (db: SqlDb, newSessionId: string, rowId: string, oldSessionId: string) =>
  db.prepare('UPDATE agent_sessions SET session_id=? WHERE id=? AND session_id=?').run(newSessionId, rowId, oldSessionId);
export const publishedGraphByName = (db: SqlDb, graphName: string) =>
  db.prepare("SELECT g.id graphId, gv.default_l1_agent_id l1 FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published' WHERE g.archived_at IS NULL AND (g.name=? OR g.key=?) ORDER BY gv.version DESC LIMIT 1").get(graphName, graphName);
export const sharedGraphExists = (gdb: SqlDb, graphName: string) =>
  !!gdb.prepare("SELECT 1 FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published' WHERE gg.archived_at IS NULL AND gg.name=? LIMIT 1").get(graphName);
export const agentKindRowOf = (db: SqlDb, id: string) => db.prepare('SELECT kind,deleted_at FROM agents WHERE id=?').get(id);
export const publishedGraphVersions = (db: SqlDb) =>
  db.prepare("SELECT g.name,gv.version FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published' WHERE g.archived_at IS NULL ORDER BY g.name").all();
export const sharedGraphVersions = (gdb: SqlDb) =>
  gdb.prepare("SELECT gg.name,gv.version FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published' WHERE gg.archived_at IS NULL ORDER BY gg.name").all();
export const recentActiveTasks = (db: SqlDb) => db.prepare("SELECT display_id displayId,title FROM tasks WHERE status IN ('running','paused') ORDER BY created_at DESC LIMIT 10").all();
