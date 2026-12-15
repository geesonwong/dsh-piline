// Agent-session tree / bind data access (repo layer; T014 S2 从 domain/session.ts 收口). SQL 原样搬移。
export const sessionRefRow = (db: any, sessionId: any) => db.prepare('SELECT id,role,status,task_id,agent_id FROM agent_sessions WHERE session_id=?').get(String(sessionId));
export const activeNodeOfInstance = (db: any, taskId: any, instanceRowId: string) =>
  db.prepare("SELECT id FROM nodes WHERE task_id=? AND assignee_session_id=? ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 WHEN 'not_started' THEN 2 ELSE 3 END, updated_at DESC LIMIT 1").get(taskId, instanceRowId);
export const sessionRowBySessionId = (db: any, sessionId: string) => db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(sessionId) || null;
export const sessionIdExists = (db: any, sessionId: string) => !!db.prepare('SELECT id FROM agent_sessions WHERE session_id=?').get(sessionId);
export const setSessionStatus = (db: any, status: string, now: number, rowId: string) => db.prepare('UPDATE agent_sessions SET status=?, last_active_at=? WHERE id=?').run(status, now, rowId);
export const childBelongsToParent = (db: any, childId: string, parentSessionId: any) =>
  !!db.prepare('SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?').get(childId, parentSessionId);
export const liveAgentByIdOrName = (db: any, key: string) =>
  db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)").get(key, key, key) || null;
export const liveAgentById = (db: any, id: string) => db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(id) || null;
export const nodeAssigneeKindOf = (db: any, graphVersionId: any, nodeKey: string) =>
  db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(graphVersionId, nodeKey)?.assignee_kind ?? null;
export const nodeSessionKeyOf = (db: any, graphVersionId: any, nodeKey: string) =>
  db.prepare('SELECT session_key FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(graphVersionId, nodeKey)?.session_key ?? null;
export const instanceBySessionKey = (db: any, taskId: any, sessionKey: string) => db.prepare('SELECT * FROM agent_sessions WHERE task_id=? AND session_key=?').get(taskId, sessionKey) || null;
export const latestL2InstanceOfAgent = (db: any, taskId: any, agentId: string) =>
  db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' ORDER BY (session_key IS NOT NULL) DESC, spawned_at LIMIT 1").get(taskId, agentId) || null;
export const reassignNodeInstance = (tx: any, newInstanceId: string, now: number, taskId: any, oldInstanceId: string) =>
  tx.prepare('UPDATE nodes SET assignee_session_id=?, updated_at=? WHERE task_id=? AND assignee_session_id=?').run(newInstanceId, now, taskId, oldInstanceId);
export const deleteSessionRow = (tx: any, rowId: string) => tx.prepare('DELETE FROM agent_sessions WHERE id=?').run(rowId);
export const bindChildToInstance = (tx: any, childId: string, parentSessionId: any, agentId: any, now: number, instanceId: string) =>
  tx.prepare("UPDATE agent_sessions SET session_id=?, status='running', parent_session_id=COALESCE(parent_session_id, ?), agent_id=COALESCE(?, agent_id), last_active_at=?, closed_at=NULL WHERE id=?").run(childId, parentSessionId, agentId, now, instanceId);
export const sessionRowByIdRow = (tx: any, rowId: string) => tx.prepare('SELECT * FROM agent_sessions WHERE id=?').get(rowId);
export const activateInstance = (tx: any, agentId: any, now: number, instanceId: string) =>
  tx.prepare("UPDATE agent_sessions SET agent_id=COALESCE(?, agent_id), status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(agentId, now, instanceId);
export const bindNodeToInstance = (tx: any, instanceId: string, agentId: any, now: number, nodeId: string, taskId: any) =>
  tx.prepare('UPDATE nodes SET assignee_session_id=?, assignee_agent_id=?, updated_at=? WHERE id=? AND task_id=?').run(instanceId, agentId, now, nodeId, taskId);
export const nodeBindEventExists = (tx: any, taskId: any, nodeId: string, childId: string) =>
  !!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(taskId, nodeId, childId);
export const bindCandidateNodes = (tx: any, nodeId: string | null, taskId: any, instanceId: string) =>
  nodeId ? tx.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').all(nodeId, taskId) : tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal'").all(taskId, instanceId);
export const closeOrActivateSession = (tx: any, status: string, now: number, rowId: string) =>
  tx.prepare('UPDATE agent_sessions SET status=?, last_active_at=?, closed_at=? WHERE id=?').run(status, now, status === 'idle' ? null : now, rowId);
export const runningNodesOfInstance = (tx: any, taskId: any, instanceId: string) =>
  tx.prepare("SELECT n.* FROM nodes n WHERE n.task_id=? AND n.assignee_session_id=? AND n.kind IN ('agent','collab') AND n.status='running'").all(taskId, instanceId);
export const eventCountOf = (tx: any, taskId: any, nodeId: string, type: string) =>
  Number(tx.prepare('SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type=?').get(taskId, nodeId, type)?.c || 0);
export const l1RootSessionIds = (db: any) => db.prepare("SELECT session_id FROM agent_sessions WHERE role='L1' AND parent_session_id IS NULL AND session_id IS NOT NULL").all().map((r: any) => String(r.session_id));
export const allSessionIndexRows = (tx: any) => tx.prepare('SELECT id,task_id,role,session_id FROM agent_sessions').all();
export const agentListRows = (db: any) => db.prepare('SELECT id,name,display_name displayName,role,avatar_seed avatarSeed,avatar_color avatarColor FROM agents').all();
export const taskIndexRows = (db: any) => db.prepare('SELECT id,display_id displayId,title,status FROM tasks').all();
export const taskSessionRows = (db: any) => db.prepare('SELECT * FROM agent_sessions WHERE task_id IS NOT NULL').all();
export const nodeOfTaskById = (db: any, nodeId: string, taskId: any) => db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(nodeId, taskId) || null;
export const sessionRowIdOf = (db: any, sessionId: string) => db.prepare('SELECT id FROM agent_sessions WHERE session_id=?').get(sessionId) || null;
export const activateSessionRow = (db: any, now: number, rowId: string) => db.prepare("UPDATE agent_sessions SET status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(now, rowId);
