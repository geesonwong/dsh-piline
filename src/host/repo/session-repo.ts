import { SqlDb, SqlRow } from './sql-types.js';
// Agent-session tree / bind data access (repo layer; T014 S2 从 domain/session.ts 收口). SQL 原样搬移。
export const sessionRefRow = (db: SqlDb, sessionId: SqlRow) => db.prepare('SELECT id,role,status,task_id,agent_id FROM agent_sessions WHERE session_id=?').get(String(sessionId));
export const activeNodeOfInstance = (db: SqlDb, taskId: SqlRow, instanceRowId: string) =>
  db.prepare("SELECT id FROM nodes WHERE task_id=? AND assignee_session_id=? ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 WHEN 'not_started' THEN 2 ELSE 3 END, updated_at DESC LIMIT 1").get(taskId, instanceRowId);
export const sessionRowBySessionId = (db: SqlDb, sessionId: string) => db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(sessionId) || null;
export const setSessionStatus = (db: SqlDb, status: string, now: number, rowId: string) => db.prepare('UPDATE agent_sessions SET status=?, last_active_at=? WHERE id=?').run(status, now, rowId);
export const childBelongsToParent = (db: SqlDb, childId: string, parentSessionId: SqlRow) =>
  !!db.prepare('SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?').get(childId, parentSessionId);
export const liveAgentByIdOrName = (db: SqlDb, key: string) =>
  db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)").get(key, key, key) || null;
export const liveAgentById = (db: SqlDb, id: string) => db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(id) || null;
export const nodeAssigneeKindOf = (db: SqlDb, graphVersionId: SqlRow, nodeKey: string) =>
  db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(graphVersionId, nodeKey)?.assignee_kind ?? null;
export const nodeSessionKeyOf = (db: SqlDb, graphVersionId: SqlRow, nodeKey: string) =>
  db.prepare('SELECT session_key FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(graphVersionId, nodeKey)?.session_key ?? null;
export const instanceBySessionKey = (db: SqlDb, taskId: SqlRow, sessionKey: string) => db.prepare('SELECT * FROM agent_sessions WHERE task_id=? AND session_key=?').get(taskId, sessionKey) || null;
export const latestL2InstanceOfAgent = (db: SqlDb, taskId: SqlRow, agentId: string) =>
  db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' ORDER BY (session_key IS NOT NULL) DESC, spawned_at LIMIT 1").get(taskId, agentId) || null;
export const reassignNodeInstance = (tx: SqlDb, newInstanceId: string, now: number, taskId: SqlRow, oldInstanceId: string) =>
  tx.prepare('UPDATE nodes SET assignee_session_id=?, updated_at=? WHERE task_id=? AND assignee_session_id=?').run(newInstanceId, now, taskId, oldInstanceId);
export const deleteSessionRow = (tx: SqlDb, rowId: string) => tx.prepare('DELETE FROM agent_sessions WHERE id=?').run(rowId);
/* T015 R3 事件 1：真实宿主在 startActivation 返回前就触发 subagent/start，onSubagentStart 已为 childId
   补了一行未绑定的「发现行」（session_key=NULL、agent_id=NULL）。这里把它的节点引用迁回预建实例并删掉该行，
   之后把 childId 写到实例行的 session_id 上才不会撞 UNIQUE(session_id)。引擎派生与手动 bind 共用此收口。 */
export const absorbDiscoveryRow = (tx: SqlDb, childId: string, instanceId: string, taskId: SqlRow, now: number) => {
  const row = tx.prepare('SELECT id FROM agent_sessions WHERE session_id=? AND id<>?').get(childId, instanceId);
  if (!row) return null;
  tx.prepare('UPDATE nodes SET assignee_session_id=?, updated_at=? WHERE task_id=? AND assignee_session_id=?').run(instanceId, now, taskId, row.id);
  tx.prepare('DELETE FROM agent_sessions WHERE id=?').run(row.id);
  return String(row.id);
};
/* 「已被取代的运行时会话」：这个 childId 曾在本任务里接过活（派发过、绑定过或持有过租约），
   但现在没有任何带会话键的实例行承载它（实例已换绑到新会话）。宿主若再为它上报 subagent/start，
   不应再建「发现行」——那会凭空多出一个没有 Agent 身份的空闲 L2（T015 R3 截图里的 runtime-… 行）。 */
export const sessionKnownToTask = (db: SqlDb, taskId: SqlRow, sessionId: string) => Boolean(
  db.prepare('SELECT 1 FROM dispatches WHERE task_id=? AND target_session_id=? LIMIT 1').get(taskId, sessionId)
  || db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(taskId, sessionId)
  || db.prepare('SELECT 1 FROM node_leases WHERE task_id=? AND session_id=? LIMIT 1').get(taskId, sessionId));
export const keyedInstanceCarriesSession = (db: SqlDb, sessionId: string) =>
  !!db.prepare('SELECT 1 FROM agent_sessions WHERE session_key IS NOT NULL AND session_id=? LIMIT 1').get(sessionId);
/* 修复前已落库的孤儿发现行：L2、无会话键、无 Agent、没有节点指向它、最近一分钟无活动。 */
export const idleDiscoveryRows = (db: SqlDb, before: SqlRow) => db.prepare(`
  SELECT s.id, s.task_id, s.session_id FROM agent_sessions s
  WHERE s.role='L2' AND s.session_key IS NULL AND s.agent_id IS NULL AND s.session_id IS NOT NULL
    AND COALESCE(s.archived_at, 0) = 0 AND COALESCE(s.last_active_at, s.spawned_at) < ?
    AND NOT EXISTS (SELECT 1 FROM nodes n WHERE n.assignee_session_id = s.id)`).all(before);
export const closeAndArchiveSession = (tx: SqlDb, rowId: string, now: number) =>
  tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=?, archived_at=? WHERE id=?").run(now, now, rowId);
export const bindChildToInstance = (tx: SqlDb, childId: string, parentSessionId: SqlRow, agentId: SqlRow, now: number, instanceId: string) =>
  tx.prepare("UPDATE agent_sessions SET session_id=?, status='running', parent_session_id=COALESCE(parent_session_id, ?), agent_id=COALESCE(?, agent_id), last_active_at=?, closed_at=NULL WHERE id=?").run(childId, parentSessionId, agentId, now, instanceId);
export const sessionRowByIdRow = (tx: SqlDb, rowId: string) => tx.prepare('SELECT * FROM agent_sessions WHERE id=?').get(rowId);
export const activateInstance = (tx: SqlDb, agentId: SqlRow, now: number, instanceId: string) =>
  tx.prepare("UPDATE agent_sessions SET agent_id=COALESCE(?, agent_id), status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(agentId, now, instanceId);
export const bindNodeToInstance = (tx: SqlDb, instanceId: string, agentId: SqlRow, now: number, nodeId: string, taskId: SqlRow) =>
  tx.prepare('UPDATE nodes SET assignee_session_id=?, assignee_agent_id=?, updated_at=? WHERE id=? AND task_id=?').run(instanceId, agentId, now, nodeId, taskId);
export const nodeBindEventExists = (tx: SqlDb, taskId: SqlRow, nodeId: string, childId: string) =>
  !!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(taskId, nodeId, childId);
export const bindCandidateNodes = (tx: SqlDb, nodeId: string | null, taskId: SqlRow, instanceId: string) =>
  nodeId ? tx.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').all(nodeId, taskId) : tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal'").all(taskId, instanceId);
export const closeOrActivateSession = (tx: SqlDb, status: string, now: number, rowId: string) =>
  tx.prepare('UPDATE agent_sessions SET status=?, last_active_at=?, closed_at=? WHERE id=?').run(status, now, status === 'idle' ? null : now, rowId);
export const runningNodesOfInstance = (tx: SqlDb, taskId: SqlRow, instanceId: string) =>
  tx.prepare("SELECT n.* FROM nodes n WHERE n.task_id=? AND n.assignee_session_id=? AND n.kind IN ('agent','collab') AND n.status='running'").all(taskId, instanceId);
export const eventCountOf = (tx: SqlDb, taskId: SqlRow, nodeId: string, type: string) =>
  Number(tx.prepare('SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type=?').get(taskId, nodeId, type)?.c || 0);
export const l1RootSessionIds = (db: SqlDb) => db.prepare("SELECT session_id FROM agent_sessions WHERE role='L1' AND parent_session_id IS NULL AND session_id IS NOT NULL").all().map((r: SqlRow) => String(r.session_id));
export const allSessionIndexRows = (tx: SqlDb) => tx.prepare('SELECT id,task_id,role,session_id FROM agent_sessions').all();
export const agentListRows = (db: SqlDb) => db.prepare('SELECT id,name,display_name displayName,role,avatar_seed avatarSeed,avatar_color avatarColor FROM agents').all();
export const taskIndexRows = (db: SqlDb) => db.prepare('SELECT id,display_id displayId,title,status FROM tasks').all();
export const taskSessionRows = (db: SqlDb) => db.prepare('SELECT * FROM agent_sessions WHERE task_id IS NOT NULL').all();
export const nodeOfTaskById = (db: SqlDb, nodeId: string, taskId: SqlRow) => db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(nodeId, taskId) || null;
export const sessionRowIdOf = (db: SqlDb, sessionId: string) => db.prepare('SELECT id FROM agent_sessions WHERE session_id=?').get(sessionId) || null;
export const activateSessionRow = (db: SqlDb, now: number, rowId: string) => db.prepare("UPDATE agent_sessions SET status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(now, rowId);
