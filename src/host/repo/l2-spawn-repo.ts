import { SqlDb, SqlRow } from './sql-types.js';
// L2 spawn / crash-recovery data access (repo layer; T014 S2 从 domain/l2-spawn.ts 收口). SQL 原样搬移。
export const l2SpawnCandidateRows = (db: SqlDb) => db.prepare(`
    SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.agent_id, ai.session_key, ai.runtime_name, ai.display_name, t.status task_status, t.status_reason task_status_reason
    FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
    JOIN tasks t ON t.id = n.task_id
    WHERE n.is_ready = 1 AND n.status = 'not_started' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
      AND t.status IN ('running','paused')
      AND ai.session_id IS NULL
      AND ai.id IS NOT t.l1_session_id
    ORDER BY n.updated_at ASC`).all();
export const respawnAfterPauseExists = (db: SqlDb, taskId: string, nodeId: string) =>
  Boolean(db.prepare("SELECT 1 FROM task_events r WHERE r.task_id=? AND r.node_id=? AND r.type='node.respawn' AND r.created_at >= COALESCE((SELECT MAX(p.created_at) FROM task_events p WHERE p.task_id=? AND p.type='task.pause'), 0) LIMIT 1").get(taskId, nodeId, taskId));
export const stuckL2Rows = (db: SqlDb) => db.prepare(`
      SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.session_id dead_session, t.status task_status, t.status_reason task_status_reason,
             ai.closed_at dead_closed_at, ai.last_active_at dead_active_at
      FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
      JOIN tasks t ON t.id = n.task_id
      WHERE n.status = 'running' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
        AND t.status IN ('running','paused')
        AND ai.status IN ('failed','closed')`).all();
export const respawnTryCount = (db: SqlDb, taskId: string, nodeId: string) =>
  Number(db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type='node.respawn'").get(taskId, nodeId)?.c || 0);
/* 同一运行时会话在本环节上被引擎「重新激活」的次数，以及最近一次重新激活所应对的崩溃时间（崩溃计数 = 重新激活次数 + 1）。 */
export const reactivateStats = (db: SqlDb, taskId: string, nodeId: string, sessionId: string) => {
  const r = db.prepare("SELECT count(*) c, COALESCE(MAX(created_at), 0) last_at, COALESCE(MAX(json_extract(payload_json,'$.crashedAt')), 0) last_crashed_at FROM task_events WHERE task_id=? AND node_id=? AND type='node.reactivate' AND json_extract(payload_json,'$.sessionId')=?").get(taskId, nodeId, sessionId) as SqlRow;
  return { count: Number(r?.c || 0), lastAt: Number(r?.last_at || 0), lastCrashedAt: Number(r?.last_crashed_at || 0) };
};
export const pendingReactivateDispatch = (db: SqlDb, taskId: string, nodeId: string) =>
  !!db.prepare("SELECT 1 FROM dispatches WHERE task_id=? AND node_id=? AND state='pending' AND json_extract(payload_json,'$.reactivate')=1 LIMIT 1").get(taskId, nodeId);
export const spawnFailedBefore = (db: SqlDb, taskId: string, nodeId: string) =>
  Boolean(db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.spawn-failed' LIMIT 1").get(taskId, nodeId));
export const nodeRowOf = (db: SqlDb, nodeId: string) => db.prepare('SELECT * FROM nodes WHERE id=?').get(nodeId);
export const taskRowOf = (db: SqlDb, taskId: string) => db.prepare('SELECT * FROM tasks WHERE id=?').get(taskId);
export const sessionModelOf = (db: SqlDb, sessionId: string) => db.prepare('SELECT model FROM agent_sessions WHERE id=?').get(sessionId)?.model ?? null;
export const l1SessionIdBySessionId = (db: SqlDb, sessionId: string) => db.prepare("SELECT session_id FROM agent_sessions WHERE id=?").get(sessionId)?.session_id || null;
export const agentRowById = (db: SqlDb, agentId: string) => db.prepare('SELECT * FROM agents WHERE id=?').get(agentId);
export const failRunningNodeRun = (tx: SqlDb, nodeId: string, endedAt: number, resultJson: string) => {
  const run = tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(nodeId);
  if (run) tx.prepare("UPDATE node_runs SET status='failed', ended_at=?, result_json=? WHERE id=?").run(endedAt, resultJson, run.id);
  return Boolean(run);
};
export const clearNodeLease = (tx: SqlDb, nodeId: string) => tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(nodeId);
export const resetNodeToReady = (tx: SqlDb, nodeId: string) => tx.prepare("UPDATE nodes SET status='not_started', is_ready=1, updated_at=? WHERE id=?").run(Date.now(), nodeId);
export const unbindDeadSession = (tx: SqlDb, instanceId: string, deadSession: string) => tx.prepare("UPDATE agent_sessions SET session_id=NULL, status='planned' WHERE id=? AND session_id=?").run(instanceId, deadSession);
export const bindChildSession = (tx: SqlDb, childId: string, l1Session: SqlRow, agentId: SqlRow, instanceId: string) =>
  tx.prepare("UPDATE agent_sessions SET session_id=?, status='running', parent_session_id=COALESCE(parent_session_id, ?), agent_id=COALESCE(agent_id, ?), last_active_at=?, closed_at=NULL WHERE id=?").run(childId, l1Session, agentId, Date.now(), instanceId);
export const readyNodesOfInstance = (tx: SqlDb, taskId: string, instanceId: string) =>
  tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal' AND status='not_started' AND is_ready=1").all(taskId, instanceId);
export const ownerUnavailableForNodeExists = (tx: SqlDb, taskId: string, nodeId: string) =>
  !!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='owner.unavailable' LIMIT 1").get(taskId, nodeId);
