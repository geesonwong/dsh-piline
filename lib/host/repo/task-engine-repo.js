import { SCOPE_TABLES } from "./design-repo.js";
const taskRowAny = (db, taskId) => db.prepare("SELECT * FROM tasks WHERE id=?").get(String(taskId));
const nodeRowsOfTask = (db, taskId) => db.prepare("SELECT * FROM nodes WHERE task_id=?").all(taskId);
const nodeRowByIdAny = (db, nodeId) => db.prepare("SELECT * FROM nodes WHERE id=?").get(nodeId);
const nodeOfTaskById = (db, nodeId, taskId) => db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, taskId);
const nodeByTemplateKeyOf = (db, taskId, key) => db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key=?").get(taskId, key);
const closeNodeRun = (tx, runId, status, resultJson, now) => {
  if (runId) tx.prepare("UPDATE node_runs SET status=?, ended_at=?, result_json=? WHERE id=?").run(status, now, resultJson, runId);
};
const setNodeStateRow = (tx, status, isReady, blockedReason, now, nodeId) => tx.prepare("UPDATE nodes SET status=?, is_ready=?, blocked_reason=?, updated_at=? WHERE id=?").run(status, isReady, blockedReason, now, nodeId);
const runningRunIdOf = (tx, nodeId) => tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(nodeId)?.id ?? null;
const runningRunRowOf = (db, nodeId) => db.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(nodeId) || null;
const edgeIterationsOf = (tx, taskId, nodeId) => tx.prepare("SELECT max(current_iterations) m FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.m ?? 0;
const lastReworkEventOf = (tx, taskId, nodeId) => tx.prepare("SELECT payload_json, created_at FROM task_events WHERE task_id=? AND node_id=? AND type='task.rework' ORDER BY created_at DESC LIMIT 1").get(taskId, nodeId);
const flowSourceStatuses = (tx, taskId, nodeId) => tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(taskId, nodeId);
const agentSkillKeysOrdered = (db, table, id) => db.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=? ORDER BY skill_key`).all(id).map((r) => r.skill_key);
const liveAgentIdOf = (db, candidate) => db.prepare("SELECT id FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(candidate)?.id || null;
const maxRunIterationOf = (tx, nodeId) => Number(tx.prepare("SELECT COALESCE(MAX(iteration), 0) n FROM node_runs WHERE node_id=?").get(nodeId)?.n || 0);
const reworkSumOf = (tx, taskId, nodeId) => Number(tx.prepare("SELECT COALESCE(SUM(current_iterations), 0) n FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.n || 0);
const activeTaskRows = (tx) => tx.prepare("SELECT id,status FROM tasks WHERE status IN ('running','not_started','paused')").all();
const touchNodeReady = (tx, now, nodeId) => tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=?").run(now, nodeId);
const globalAgentNameRow = (gdb, gid) => gdb.prepare("SELECT id,name FROM global_agents WHERE id=?").get(gid);
const agentNameRow = (tx, id) => tx.prepare("SELECT id,name FROM agents WHERE id=?").get(id);
const graphSessionModelOf = (tx, versionId, sessionKey) => tx.prepare("SELECT model FROM graph_sessions WHERE graph_version_id=? AND key=?").get(String(versionId), String(sessionKey))?.model ?? null;
const nodeAssignmentOf = (tx, versionId, nodeKey) => tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(versionId, nodeKey) || null;
const graphNodeOfKey = (tx, versionId, nodeKey) => tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? AND key=?").get(versionId, nodeKey) || null;
const instanceSessionKeyOf = (tx, instId) => tx.prepare("SELECT session_key FROM agent_sessions WHERE id=?").get(instId)?.session_key || null;
const instanceIdByTaskKey = (tx, taskId, sessionKey) => tx.prepare("SELECT id FROM agent_sessions WHERE task_id=? AND session_key=?").get(taskId, sessionKey)?.id || null;
const workspaceGraphExists = (db, graphId) => !!db.prepare("SELECT 1 FROM graphs WHERE id=?").get(graphId);
const globalGraphLiveExists = (gdb, graphId) => !!gdb.prepare("SELECT 1 FROM global_graphs WHERE id=? AND archived_at IS NULL").get(graphId);
const publishedVersionRow = (db, graphId) => db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(graphId) || null;
const graphRowById = (db, graphId) => db.prepare("SELECT * FROM graphs WHERE id=?").get(graphId) || null;
const nodeAssignmentsOfVersion = (db, versionId) => db.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(versionId);
const graphNodesOfVersionOrdered = (db, versionId) => db.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(versionId);
const graphEdgesOfVersion = (db, versionId) => db.prepare("SELECT * FROM graph_edges WHERE graph_version_id=?").all(versionId);
const nextTaskSeqOf = (tx) => tx.prepare("SELECT next_task_seq FROM workspace_meta WHERE id=1").get().next_task_seq;
const bumpTaskSeq = (tx, seq) => tx.prepare("UPDATE workspace_meta SET next_task_seq=?, updated_at=? WHERE id=1").run(seq, Date.now());
const setTaskTempDir = (db, dir, taskId) => db.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(dir, taskId);
const bindL1SessionRow = (tx, sessionId, now, rowId) => tx.prepare("UPDATE agent_sessions SET session_id=?, status='idle', last_active_at=?, closed_at=NULL WHERE id=? AND session_id IS NULL").run(sessionId, now, rowId);
const reparentL2Rows = (tx, l1SessionId, taskId) => tx.prepare("UPDATE agent_sessions SET parent_session_id=? WHERE task_id=? AND role='L2' AND parent_session_id IS NULL").run(l1SessionId, taskId);
const readyNotStartedNodes = (tx, taskId) => tx.prepare("SELECT * FROM nodes WHERE task_id=? AND is_ready=1 AND status='not_started'").all(taskId);
const startTaskRow = (tx, now, taskId) => tx.prepare("UPDATE tasks SET status='running', updated_at=? WHERE id=?").run(now, taskId);
const startNodeRowOf = (tx, taskId) => tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(taskId) || null;
const readyStartNode = (tx, now, nodeId) => tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
const taskStatusRowOf = (tx, taskId) => tx.prepare("SELECT status,status_reason FROM tasks WHERE id=?").get(taskId);
const flowTargetsOf = (tx, taskId, nodeId) => tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(taskId, nodeId);
const blockHumanTarget = (tx, now, nodeId) => tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
const readyNotStartedTarget = (tx, now, nodeId) => tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
const freshTaskRow = (tx, taskId) => tx.prepare("SELECT * FROM tasks WHERE id=?").get(taskId);
const completeTaskRow = (tx, outcome, nodeId, now, taskId) => tx.prepare("UPDATE tasks SET status='completed', outcome=?, completed_end_node_id=?, closed_at=?, updated_at=? WHERE id=?").run(outcome, nodeId, now, now, taskId);
const closeTaskSessionRows = (tx, now, taskId) => tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=? WHERE task_id=? AND status IN ('planned','running','idle')").run(now, taskId);
const touchTaskRow = (tx, now, taskId) => tx.prepare("UPDATE tasks SET updated_at=? WHERE id=?").run(now, taskId);
const l1SessionIdJoined = (db, taskId) => db.prepare("SELECT ai.session_id FROM agent_sessions ai JOIN tasks t ON t.l1_session_id=ai.id WHERE t.id=?").get(taskId)?.session_id ?? null;
const clearNodeLeaseById = (tx, nodeId) => tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(nodeId);
const liveAgentRowFull = (db, agentId) => db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL").get(agentId) || null;
const agentIdOfInstanceRow = (db, instanceId) => db.prepare("SELECT agent_id FROM agent_sessions WHERE id=?").get(instanceId)?.agent_id ?? null;
const firstL2InstanceOfAgent = (db, taskId, agentId) => db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' ORDER BY spawned_at, seq LIMIT 1").get(taskId, agentId) || null;
const anyL2InstanceOfAgent = (db, taskId, agentId) => db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' LIMIT 1").get(taskId, agentId) || null;
const reassignNodeOwner = (tx, agentId, instanceId, now, nodeId) => tx.prepare("UPDATE nodes SET assignee_agent_id=?, assignee_session_id=?, updated_at=? WHERE id=?").run(agentId, instanceId, now, nodeId);
const setSessionIdleRow = (tx, id) => tx.prepare("UPDATE agent_sessions SET status='idle', closed_at=NULL WHERE id=?").run(id);
const setSessionIdleIfBound = (tx, id) => tx.prepare("UPDATE agent_sessions SET status='idle', closed_at=NULL WHERE id=? AND session_id IS NOT NULL").run(id);
const resetSessionPlanned = (tx, id) => tx.prepare("UPDATE agent_sessions SET session_id=NULL, status='planned', closed_at=NULL WHERE id=?").run(id);
const terminateTaskRow = (tx, now, taskId) => tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', status_reason=NULL, closed_at=?, updated_at=? WHERE id=?").run(now, now, taskId);
const disarmTaskNodes = (tx, taskId) => tx.prepare("UPDATE nodes SET is_ready=0 WHERE task_id=? AND status NOT IN ('completed')").run(taskId);
const resetRunningNodes = (tx, taskId) => tx.prepare("UPDATE nodes SET status='not_started', blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(taskId);
const deleteTaskNodeLeases = (tx, taskId) => tx.prepare("DELETE FROM node_leases WHERE node_id IN (SELECT id FROM nodes WHERE task_id=?)").run(taskId);
const liveSessionRowsOfTask = (tx, taskId) => tx.prepare("SELECT id,role,session_id FROM agent_sessions WHERE task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL").all(taskId);
const closeAllTaskSessionsKeep = (tx, now, taskId) => tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=COALESCE(closed_at, ?) WHERE task_id=? AND status IN ('planned','running','idle')").run(now, taskId);
const killPendingDispatches = (tx, now, taskId, msg) => tx.prepare("UPDATE dispatches SET state='dead', last_error=?, updated_at=? WHERE task_id=? AND state='pending'").run(msg, now, taskId);
const patchTaskRow = (tx, keys, patch, now, taskId) => tx.prepare(`UPDATE tasks SET ${keys.map((k) => `${k}=?`).join(", ")}, updated_at=? WHERE id=?`).run(...keys.map((k) => patch[k]), now, taskId);
const archiveTaskRow = (tx, now, taskId) => tx.prepare("UPDATE tasks SET archived_at=?, updated_at=? WHERE id=?").run(now, now, taskId);
const pauseTaskRow = (tx, now, taskId) => tx.prepare("UPDATE tasks SET status='paused', status_reason=NULL, updated_at=? WHERE id=? AND status='running'").run(now, taskId);
const blockNotStartedNode = (tx, now, nodeId) => tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
const resumeTaskRow = (tx, now, taskId) => tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=? WHERE id=? AND status='paused'").run(now, taskId);
const reworkEdgeWithFrom = (db, taskId, fromNodeId, nodeId) => db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId, nodeId);
const reworkEdgeToOnly = (db, taskId, nodeId) => db.prepare("SELECT * FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId);
const reopenTaskRow = (tx, now, taskId) => tx.prepare("UPDATE tasks SET status='running', outcome=NULL, closed_at=NULL, updated_at=? WHERE id=? AND status='completed'").run(now, taskId);
const reopenTaskSessions = (tx, taskId) => tx.prepare("UPDATE agent_sessions SET status=CASE WHEN session_id IS NULL THEN 'planned' ELSE 'idle' END, closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
const incEdgeIteration = (tx, edgeId) => tx.prepare("UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?").run(edgeId);
const taskL1SessionIdRow = (tx, taskId) => tx.prepare("SELECT l1_session_id FROM tasks WHERE id=?").get(taskId)?.l1_session_id ?? null;
const reworkOutgoingEdges = (db, taskId, nodeId) => db.prepare("SELECT to_node_id FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='rework' ORDER BY id").all(taskId, nodeId);
const flowOutgoingEdges = (db, taskId, nodeId) => db.prepare("SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'").all(taskId, nodeId);
const hasReworkIncoming = (db, taskId, fromNodeId) => !!db.prepare("SELECT 1 FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId);
const nodeLeaseRowOf = (db, nodeId) => db.prepare("SELECT * FROM node_leases WHERE node_id=?").get(nodeId) || null;
const deleteLeaseRow = (tx, leaseId) => tx.prepare("DELETE FROM node_leases WHERE id=?").run(leaseId);
const setNodeRunning = (tx, now, nodeId) => tx.prepare("UPDATE nodes SET status='running', is_ready=0, updated_at=? WHERE id=?").run(now, nodeId);
const setSessionRunningAt = (tx, now, instanceId) => tx.prepare("UPDATE agent_sessions SET status='running', last_active_at=? WHERE id=?").run(now, instanceId);
const lastRunRowOf = (tx, nodeId) => tx.prepare("SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1").get(nodeId) || null;
const abortRunRow = (tx, now, runId) => tx.prepare("UPDATE node_runs SET status='aborted', ended_at=? WHERE id=?").run(now, runId);
const nodesWithAssigneeName = (db, taskId, nodeId) => db.prepare(`SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ${nodeId ? "AND n.id=?" : ""} ORDER BY n.display_id`).all(...nodeId ? [taskId, nodeId] : [taskId]);
const sessionRowsOfTask = (db, versionId, taskId) => db.prepare(`SELECT ai.session_key sessionKey, gs.name sessionName, ai.role kind, ai.agent_id agentId, COALESCE(NULLIF(a.display_name,''), a.name) agentName, ai.runtime_name runtimeName, ai.model
     FROM agent_sessions ai
     LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=? AND gs.key=ai.session_key
     LEFT JOIN agents a ON a.id=ai.agent_id
     WHERE ai.task_id=?
     ORDER BY (ai.role='L1') DESC, ai.seq, ai.spawned_at`).all(versionId, taskId);
const taskArtifactRows = (db, taskId) => db.prepare("SELECT id,kind,title,created_at FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10").all(taskId);
const artifactListRows = (db, taskId, limit) => db.prepare("SELECT id,node_id nodeId,kind,title,value,created_at createdAt FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT ?").all(taskId, limit);
const taskNoteRowOf = (db, taskId) => db.prepare("SELECT id,note FROM tasks WHERE id=?").get(String(taskId || "").trim()) || null;
const setTaskNoteRow = (tx, note, taskId) => tx.prepare("UPDATE tasks SET note=?, updated_at=? WHERE id=?").run(note, Date.now(), taskId);
const versionL1AgentIdOf = (tx, versionId) => tx.prepare("SELECT default_l1_agent_id l FROM graph_versions WHERE id=?").get(versionId)?.l || null;
const graphSessionRowsOf = (tx, versionId) => tx.prepare("SELECT * FROM graph_sessions WHERE graph_version_id=? ORDER BY created_at, key").all(versionId);
const l1SlugRowOf = (tx, l1AgentId) => tx.prepare(`SELECT CASE WHEN a.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = a.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), a.name)
      ELSE a.name END n FROM agents a WHERE a.id=?`).get(l1AgentId)?.n || null;
const assignmentSlugRows = (tx, versionId) => tx.prepare(`SELECT na.*, CASE WHEN ag.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = ag.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), ag.name)
      ELSE ag.name END slug
    FROM node_assignments na LEFT JOIN agents ag ON ag.id=na.agent_id WHERE na.graph_version_id=? ORDER BY na.created_at, na.node_key`).all(versionId);
const scopedAgentRow = (db, scope, id) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
const sessionModelRowOf = (tx, instanceId) => tx.prepare("SELECT model FROM agent_sessions WHERE id=?").get(String(instanceId)) || null;
const sessionRowById = (db, id) => db.prepare("SELECT * FROM agent_sessions WHERE id=?").get(id) || null;
const instanceRowOf = (db, id) => db.prepare("SELECT * FROM agent_sessions WHERE id=?").get(id) || null;
const agentRowFull = (db, id) => db.prepare("SELECT * FROM agents WHERE id=?").get(id) || null;
const firstWorkspaceAgentId = (db) => db.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid").get()?.id || null;
const nodeAssigneeKind = (db, versionId, nodeKey) => db.prepare("SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(versionId, nodeKey)?.assignee_kind ?? null;
const setTaskL1Session = (tx, l1InstId, taskId) => tx.prepare("UPDATE tasks SET l1_session_id=? WHERE id=?").run(l1InstId, taskId);
export {
  abortRunRow,
  activeTaskRows,
  agentIdOfInstanceRow,
  agentNameRow,
  agentRowFull,
  agentSkillKeysOrdered,
  anyL2InstanceOfAgent,
  archiveTaskRow,
  artifactListRows,
  assignmentSlugRows,
  bindL1SessionRow,
  blockHumanTarget,
  blockNotStartedNode,
  bumpTaskSeq,
  clearNodeLeaseById,
  closeAllTaskSessionsKeep,
  closeNodeRun,
  closeTaskSessionRows,
  completeTaskRow,
  deleteLeaseRow,
  deleteTaskNodeLeases,
  disarmTaskNodes,
  edgeIterationsOf,
  firstL2InstanceOfAgent,
  firstWorkspaceAgentId,
  flowOutgoingEdges,
  flowSourceStatuses,
  flowTargetsOf,
  freshTaskRow,
  globalAgentNameRow,
  globalGraphLiveExists,
  graphEdgesOfVersion,
  graphNodeOfKey,
  graphNodesOfVersionOrdered,
  graphRowById,
  graphSessionModelOf,
  graphSessionRowsOf,
  hasReworkIncoming,
  incEdgeIteration,
  instanceIdByTaskKey,
  instanceRowOf,
  instanceSessionKeyOf,
  killPendingDispatches,
  l1SessionIdJoined,
  l1SlugRowOf,
  lastReworkEventOf,
  lastRunRowOf,
  liveAgentIdOf,
  liveAgentRowFull,
  liveSessionRowsOfTask,
  maxRunIterationOf,
  nextTaskSeqOf,
  nodeAssigneeKind,
  nodeAssignmentOf,
  nodeAssignmentsOfVersion,
  nodeByTemplateKeyOf,
  nodeLeaseRowOf,
  nodeOfTaskById,
  nodeRowByIdAny,
  nodeRowsOfTask,
  nodesWithAssigneeName,
  patchTaskRow,
  pauseTaskRow,
  publishedVersionRow,
  readyNotStartedNodes,
  readyNotStartedTarget,
  readyStartNode,
  reassignNodeOwner,
  reopenTaskRow,
  reopenTaskSessions,
  reparentL2Rows,
  resetRunningNodes,
  resetSessionPlanned,
  resumeTaskRow,
  reworkEdgeToOnly,
  reworkEdgeWithFrom,
  reworkOutgoingEdges,
  reworkSumOf,
  runningRunIdOf,
  runningRunRowOf,
  scopedAgentRow,
  sessionModelRowOf,
  sessionRowById,
  sessionRowsOfTask,
  setNodeRunning,
  setNodeStateRow,
  setSessionIdleIfBound,
  setSessionIdleRow,
  setSessionRunningAt,
  setTaskL1Session,
  setTaskNoteRow,
  setTaskTempDir,
  startNodeRowOf,
  startTaskRow,
  taskArtifactRows,
  taskL1SessionIdRow,
  taskNoteRowOf,
  taskRowAny,
  taskStatusRowOf,
  terminateTaskRow,
  touchNodeReady,
  touchTaskRow,
  versionL1AgentIdOf,
  workspaceGraphExists
};
