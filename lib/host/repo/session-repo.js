const sessionRefRow = (db, sessionId) => db.prepare("SELECT id,role,status,task_id,agent_id FROM agent_sessions WHERE session_id=?").get(String(sessionId));
const activeNodeOfInstance = (db, taskId, instanceRowId) => db.prepare("SELECT id FROM nodes WHERE task_id=? AND assignee_session_id=? ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 WHEN 'not_started' THEN 2 ELSE 3 END, updated_at DESC LIMIT 1").get(taskId, instanceRowId);
const sessionRowBySessionId = (db, sessionId) => db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(sessionId) || null;
const setSessionStatus = (db, status, now, rowId) => db.prepare("UPDATE agent_sessions SET status=?, last_active_at=? WHERE id=?").run(status, now, rowId);
const childBelongsToParent = (db, childId, parentSessionId) => !!db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?").get(childId, parentSessionId);
const liveAgentByIdOrName = (db, key) => db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)").get(key, key, key) || null;
const liveAgentById = (db, id) => db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(id) || null;
const nodeAssigneeKindOf = (db, graphVersionId, nodeKey) => db.prepare("SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(graphVersionId, nodeKey)?.assignee_kind ?? null;
const nodeSessionKeyOf = (db, graphVersionId, nodeKey) => db.prepare("SELECT session_key FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(graphVersionId, nodeKey)?.session_key ?? null;
const instanceBySessionKey = (db, taskId, sessionKey) => db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND session_key=?").get(taskId, sessionKey) || null;
const latestL2InstanceOfAgent = (db, taskId, agentId) => db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' ORDER BY (session_key IS NOT NULL) DESC, spawned_at LIMIT 1").get(taskId, agentId) || null;
const reassignNodeInstance = (tx, newInstanceId, now, taskId, oldInstanceId) => tx.prepare("UPDATE nodes SET assignee_session_id=?, updated_at=? WHERE task_id=? AND assignee_session_id=?").run(newInstanceId, now, taskId, oldInstanceId);
const deleteSessionRow = (tx, rowId) => tx.prepare("DELETE FROM agent_sessions WHERE id=?").run(rowId);
const absorbDiscoveryRow = (tx, childId, instanceId, taskId, now) => {
  const row = tx.prepare("SELECT id FROM agent_sessions WHERE session_id=? AND id<>?").get(childId, instanceId);
  if (!row) return null;
  tx.prepare("UPDATE nodes SET assignee_session_id=?, updated_at=? WHERE task_id=? AND assignee_session_id=?").run(instanceId, now, taskId, row.id);
  tx.prepare("DELETE FROM agent_sessions WHERE id=?").run(row.id);
  return String(row.id);
};
const sessionKnownToTask = (db, taskId, sessionId) => Boolean(
  db.prepare("SELECT 1 FROM dispatches WHERE task_id=? AND target_session_id=? LIMIT 1").get(taskId, sessionId) || db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(taskId, sessionId) || db.prepare("SELECT 1 FROM node_leases WHERE task_id=? AND session_id=? LIMIT 1").get(taskId, sessionId)
);
const keyedInstanceCarriesSession = (db, sessionId) => !!db.prepare("SELECT 1 FROM agent_sessions WHERE session_key IS NOT NULL AND session_id=? LIMIT 1").get(sessionId);
const idleDiscoveryRows = (db, before) => db.prepare(`
  SELECT s.id, s.task_id, s.session_id FROM agent_sessions s
  WHERE s.role='L2' AND s.session_key IS NULL AND s.agent_id IS NULL AND s.session_id IS NOT NULL
    AND COALESCE(s.archived_at, 0) = 0 AND COALESCE(s.last_active_at, s.spawned_at) < ?
    AND NOT EXISTS (SELECT 1 FROM nodes n WHERE n.assignee_session_id = s.id)`).all(before);
const closeAndArchiveSession = (tx, rowId, now) => tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=?, archived_at=? WHERE id=?").run(now, now, rowId);
const bindChildToInstance = (tx, childId, parentSessionId, agentId, now, instanceId) => tx.prepare("UPDATE agent_sessions SET session_id=?, status='running', parent_session_id=COALESCE(parent_session_id, ?), agent_id=COALESCE(?, agent_id), last_active_at=?, closed_at=NULL WHERE id=?").run(childId, parentSessionId, agentId, now, instanceId);
const sessionRowByIdRow = (tx, rowId) => tx.prepare("SELECT * FROM agent_sessions WHERE id=?").get(rowId);
const activateInstance = (tx, agentId, now, instanceId) => tx.prepare("UPDATE agent_sessions SET agent_id=COALESCE(?, agent_id), status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(agentId, now, instanceId);
const bindNodeToInstance = (tx, instanceId, agentId, now, nodeId, taskId) => tx.prepare("UPDATE nodes SET assignee_session_id=?, assignee_agent_id=?, updated_at=? WHERE id=? AND task_id=?").run(instanceId, agentId, now, nodeId, taskId);
const nodeBindEventExists = (tx, taskId, nodeId, childId) => !!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(taskId, nodeId, childId);
const bindCandidateNodes = (tx, nodeId, taskId, instanceId) => nodeId ? tx.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").all(nodeId, taskId) : tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal'").all(taskId, instanceId);
const closeOrActivateSession = (tx, status, now, rowId) => tx.prepare("UPDATE agent_sessions SET status=?, last_active_at=?, closed_at=? WHERE id=?").run(status, now, status === "idle" ? null : now, rowId);
const runningNodesOfInstance = (tx, taskId, instanceId) => tx.prepare("SELECT n.* FROM nodes n WHERE n.task_id=? AND n.assignee_session_id=? AND n.kind IN ('agent','collab') AND n.status='running'").all(taskId, instanceId);
const eventCountOf = (tx, taskId, nodeId, type) => Number(tx.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type=?").get(taskId, nodeId, type)?.c || 0);
const l1RootSessionIds = (db) => db.prepare("SELECT session_id FROM agent_sessions WHERE role='L1' AND parent_session_id IS NULL AND session_id IS NOT NULL").all().map((r) => String(r.session_id));
const allSessionIndexRows = (tx) => tx.prepare("SELECT id,task_id,role,session_id FROM agent_sessions").all();
const agentListRows = (db) => db.prepare("SELECT id,name,display_name displayName,role,avatar_seed avatarSeed,avatar_color avatarColor FROM agents").all();
const taskIndexRows = (db) => db.prepare("SELECT id,display_id displayId,title,status FROM tasks").all();
const taskSessionRows = (db) => db.prepare("SELECT * FROM agent_sessions WHERE task_id IS NOT NULL").all();
const nodeOfTaskById = (db, nodeId, taskId) => db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, taskId) || null;
const sessionRowIdOf = (db, sessionId) => db.prepare("SELECT id FROM agent_sessions WHERE session_id=?").get(sessionId) || null;
const activateSessionRow = (db, now, rowId) => db.prepare("UPDATE agent_sessions SET status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(now, rowId);
export {
  absorbDiscoveryRow,
  activateInstance,
  activateSessionRow,
  activeNodeOfInstance,
  agentListRows,
  allSessionIndexRows,
  bindCandidateNodes,
  bindChildToInstance,
  bindNodeToInstance,
  childBelongsToParent,
  closeAndArchiveSession,
  closeOrActivateSession,
  deleteSessionRow,
  eventCountOf,
  idleDiscoveryRows,
  instanceBySessionKey,
  keyedInstanceCarriesSession,
  l1RootSessionIds,
  latestL2InstanceOfAgent,
  liveAgentById,
  liveAgentByIdOrName,
  nodeAssigneeKindOf,
  nodeBindEventExists,
  nodeOfTaskById,
  nodeSessionKeyOf,
  reassignNodeInstance,
  runningNodesOfInstance,
  sessionKnownToTask,
  sessionRefRow,
  sessionRowByIdRow,
  sessionRowBySessionId,
  sessionRowIdOf,
  setSessionStatus,
  taskIndexRows,
  taskSessionRows
};
