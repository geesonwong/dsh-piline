const l2SpawnCandidateRows = (db) => db.prepare(`
    SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.agent_id, ai.session_key, ai.runtime_name, ai.display_name, t.status task_status, t.status_reason task_status_reason
    FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
    JOIN tasks t ON t.id = n.task_id
    WHERE n.is_ready = 1 AND n.status = 'not_started' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
      AND t.status IN ('running','paused')
      AND ai.session_id IS NULL
      AND ai.id IS NOT t.l1_session_id
    ORDER BY n.updated_at ASC`).all();
const respawnAfterPauseExists = (db, taskId, nodeId) => Boolean(db.prepare("SELECT 1 FROM task_events r WHERE r.task_id=? AND r.node_id=? AND r.type='node.respawn' AND r.created_at >= COALESCE((SELECT MAX(p.created_at) FROM task_events p WHERE p.task_id=? AND p.type='task.pause'), 0) LIMIT 1").get(taskId, nodeId, taskId));
const stuckL2Rows = (db) => db.prepare(`
      SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.session_id dead_session, t.status task_status, t.status_reason task_status_reason,
             ai.closed_at dead_closed_at, ai.last_active_at dead_active_at
      FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
      JOIN tasks t ON t.id = n.task_id
      WHERE n.status = 'running' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
        AND t.status IN ('running','paused')
        AND ai.status IN ('failed','closed')`).all();
const respawnTryCount = (db, taskId, nodeId) => Number(db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type='node.respawn'").get(taskId, nodeId)?.c || 0);
const reactivateStats = (db, taskId, nodeId, sessionId) => {
  const r = db.prepare("SELECT count(*) c, COALESCE(MAX(created_at), 0) last_at, COALESCE(MAX(json_extract(payload_json,'$.crashedAt')), 0) last_crashed_at FROM task_events WHERE task_id=? AND node_id=? AND type='node.reactivate' AND json_extract(payload_json,'$.sessionId')=?").get(taskId, nodeId, sessionId);
  return { count: Number(r?.c || 0), lastAt: Number(r?.last_at || 0), lastCrashedAt: Number(r?.last_crashed_at || 0) };
};
const pendingReactivateDispatch = (db, taskId, nodeId) => !!db.prepare("SELECT 1 FROM dispatches WHERE task_id=? AND node_id=? AND state='pending' AND json_extract(payload_json,'$.reactivate')=1 LIMIT 1").get(taskId, nodeId);
const spawnFailedBefore = (db, taskId, nodeId) => Boolean(db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.spawn-failed' LIMIT 1").get(taskId, nodeId));
const nodeRowOf = (db, nodeId) => db.prepare("SELECT * FROM nodes WHERE id=?").get(nodeId);
const taskRowOf = (db, taskId) => db.prepare("SELECT * FROM tasks WHERE id=?").get(taskId);
const sessionModelOf = (db, sessionId) => db.prepare("SELECT model FROM agent_sessions WHERE id=?").get(sessionId)?.model ?? null;
const l1SessionIdBySessionId = (db, sessionId) => db.prepare("SELECT session_id FROM agent_sessions WHERE id=?").get(sessionId)?.session_id || null;
const agentRowById = (db, agentId) => db.prepare("SELECT * FROM agents WHERE id=?").get(agentId);
const failRunningNodeRun = (tx, nodeId, endedAt, resultJson) => {
  const run = tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(nodeId);
  if (run) tx.prepare("UPDATE node_runs SET status='failed', ended_at=?, result_json=? WHERE id=?").run(endedAt, resultJson, run.id);
  return Boolean(run);
};
const clearNodeLease = (tx, nodeId) => tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(nodeId);
const resetNodeToReady = (tx, nodeId) => tx.prepare("UPDATE nodes SET status='not_started', is_ready=1, updated_at=? WHERE id=?").run(Date.now(), nodeId);
const unbindDeadSession = (tx, instanceId, deadSession) => tx.prepare("UPDATE agent_sessions SET session_id=NULL, status='planned' WHERE id=? AND session_id=?").run(instanceId, deadSession);
const bindChildSession = (tx, childId, l1Session, agentId, instanceId) => tx.prepare("UPDATE agent_sessions SET session_id=?, status='running', parent_session_id=COALESCE(parent_session_id, ?), agent_id=COALESCE(agent_id, ?), last_active_at=?, closed_at=NULL WHERE id=?").run(childId, l1Session, agentId, Date.now(), instanceId);
const readyNodesOfInstance = (tx, taskId, instanceId) => tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal' AND status='not_started' AND is_ready=1").all(taskId, instanceId);
const ownerUnavailableForNodeExists = (tx, taskId, nodeId) => !!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='owner.unavailable' LIMIT 1").get(taskId, nodeId);
export {
  agentRowById,
  bindChildSession,
  clearNodeLease,
  failRunningNodeRun,
  l1SessionIdBySessionId,
  l2SpawnCandidateRows,
  nodeRowOf,
  ownerUnavailableForNodeExists,
  pendingReactivateDispatch,
  reactivateStats,
  readyNodesOfInstance,
  resetNodeToReady,
  respawnAfterPauseExists,
  respawnTryCount,
  sessionModelOf,
  spawnFailedBefore,
  stuckL2Rows,
  taskRowOf,
  unbindDeadSession
};
