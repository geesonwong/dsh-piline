// Task/node execution data access (repo layer; T014 S2 从 domain/task-engine.ts 收口). SQL 原样搬移，语义/列清单不变。
import { SqlDb, SqlRow } from './sql-types.js';
import { SCOPE_TABLES, Scope } from './design-repo.js';

export const taskRowAny = (db: SqlDb, taskId: SqlRow) => db.prepare('SELECT * FROM tasks WHERE id=?').get(String(taskId));
export const nodeRowsOfTask = (db: SqlDb, taskId: SqlRow) => db.prepare('SELECT * FROM nodes WHERE task_id=?').all(taskId);
export const nodeRowByIdAny = (db: SqlDb, nodeId: SqlRow) => db.prepare('SELECT * FROM nodes WHERE id=?').get(nodeId);
export const nodeOfTaskById = (db: SqlDb, nodeId: SqlRow, taskId: SqlRow) => db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(nodeId, taskId);
export const nodeByTemplateKeyOf = (db: SqlDb, taskId: SqlRow, key: string) => db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(taskId, key);
export const closeNodeRun = (tx: SqlDb, runId: string | undefined, status: string, resultJson: string, now: number) => { if (runId) tx.prepare('UPDATE node_runs SET status=?, ended_at=?, result_json=? WHERE id=?').run(status, now, resultJson, runId); };
export const setNodeStateRow = (tx: SqlDb, status: string, isReady: number, blockedReason: SqlRow, now: number, nodeId: string) =>
  tx.prepare('UPDATE nodes SET status=?, is_ready=?, blocked_reason=?, updated_at=? WHERE id=?').run(status, isReady, blockedReason, now, nodeId);
export const runningRunIdOf = (tx: SqlDb, nodeId: string) => tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(nodeId)?.id ?? null;
export const runningRunRowOf = (db: SqlDb, nodeId: string) => db.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(nodeId) || null;
export const edgeIterationsOf = (tx: SqlDb, taskId: string, nodeId: string) => tx.prepare("SELECT max(current_iterations) m FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.m ?? 0;
export const lastReworkEventOf = (tx: SqlDb, taskId: string, nodeId: string) => tx.prepare("SELECT payload_json, created_at FROM task_events WHERE task_id=? AND node_id=? AND type='task.rework' ORDER BY created_at DESC LIMIT 1").get(taskId, nodeId);
export const flowSourceStatuses = (tx: SqlDb, taskId: string, nodeId: string) => tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(taskId, nodeId);
export const agentSkillKeysOrdered = (db: SqlDb, table: string, id: string) => db.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=? ORDER BY skill_key`).all(id).map((r: SqlRow) => r.skill_key);
export const liveAgentIdOf = (db: SqlDb, candidate: SqlRow) => db.prepare("SELECT id FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(candidate)?.id || null;
export const maxRunIterationOf = (tx: SqlDb, nodeId: string) => Number(tx.prepare('SELECT COALESCE(MAX(iteration), 0) n FROM node_runs WHERE node_id=?').get(nodeId)?.n || 0);
export const reworkSumOf = (tx: SqlDb, taskId: string, nodeId: string) => Number(tx.prepare("SELECT COALESCE(SUM(current_iterations), 0) n FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.n || 0);
export const activeTaskRows = (tx: SqlDb) => tx.prepare("SELECT id,status FROM tasks WHERE status IN ('running','not_started','paused')").all();
export const touchNodeReady = (tx: SqlDb, now: number, nodeId: string) => tx.prepare('UPDATE nodes SET is_ready=1, updated_at=? WHERE id=?').run(now, nodeId);
export const globalAgentNameRow = (gdb: SqlDb, gid: string) => gdb.prepare('SELECT id,name FROM global_agents WHERE id=?').get(gid);
export const agentNameRow = (tx: SqlDb, id: string) => tx.prepare('SELECT id,name FROM agents WHERE id=?').get(id);
export const graphSessionModelOf = (tx: SqlDb, versionId: SqlRow, sessionKey: string) => tx.prepare('SELECT model FROM graph_sessions WHERE graph_version_id=? AND key=?').get(String(versionId), String(sessionKey))?.model ?? null;
export const nodeAssignmentOf = (tx: SqlDb, versionId: SqlRow, nodeKey: string) => tx.prepare('SELECT * FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(versionId, nodeKey) || null;
export const graphNodeOfKey = (tx: SqlDb, versionId: SqlRow, nodeKey: string) => tx.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=? AND key=?').get(versionId, nodeKey) || null;
export const instanceSessionKeyOf = (tx: SqlDb, instId: string) => tx.prepare('SELECT session_key FROM agent_sessions WHERE id=?').get(instId)?.session_key || null;
export const instanceIdByTaskKey = (tx: SqlDb, taskId: SqlRow, sessionKey: string) => tx.prepare('SELECT id FROM agent_sessions WHERE task_id=? AND session_key=?').get(taskId, sessionKey)?.id || null;
export const workspaceGraphExists = (db: SqlDb, graphId: string) => !!db.prepare('SELECT 1 FROM graphs WHERE id=?').get(graphId);
export const globalGraphLiveExists = (gdb: SqlDb, graphId: string) => !!gdb.prepare('SELECT 1 FROM global_graphs WHERE id=? AND archived_at IS NULL').get(graphId);
export const publishedVersionRow = (db: SqlDb, graphId: string) => db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(graphId) || null;
export const graphRowById = (db: SqlDb, graphId: string) => db.prepare('SELECT * FROM graphs WHERE id=?').get(graphId) || null;
export const nodeAssignmentsOfVersion = (db: SqlDb, versionId: SqlRow) => db.prepare('SELECT * FROM node_assignments WHERE graph_version_id=?').all(versionId);
export const graphNodesOfVersionOrdered = (db: SqlDb, versionId: SqlRow) => db.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(versionId);
export const graphEdgesOfVersion = (db: SqlDb, versionId: SqlRow) => db.prepare('SELECT * FROM graph_edges WHERE graph_version_id=?').all(versionId);
export const nextTaskSeqOf = (tx: SqlDb) => tx.prepare('SELECT next_task_seq FROM workspace_meta WHERE id=1').get().next_task_seq;
export const bumpTaskSeq = (tx: SqlDb, seq: number) => tx.prepare('UPDATE workspace_meta SET next_task_seq=?, updated_at=? WHERE id=1').run(seq, Date.now());
export const setTaskTempDir = (db: SqlDb, dir: string, taskId: string) => db.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(dir, taskId);
export const bindL1SessionRow = (tx: SqlDb, sessionId: SqlRow, now: number, rowId: string) =>
  tx.prepare("UPDATE agent_sessions SET session_id=?, status='idle', last_active_at=?, closed_at=NULL WHERE id=? AND session_id IS NULL").run(sessionId, now, rowId);
export const reparentL2Rows = (tx: SqlDb, l1SessionId: SqlRow, taskId: string) =>
  tx.prepare("UPDATE agent_sessions SET parent_session_id=? WHERE task_id=? AND role='L2' AND parent_session_id IS NULL").run(l1SessionId, taskId);
export const readyNotStartedNodes = (tx: SqlDb, taskId: string) => tx.prepare("SELECT * FROM nodes WHERE task_id=? AND is_ready=1 AND status='not_started'").all(taskId);
export const startTaskRow = (tx: SqlDb, now: number, taskId: string) => tx.prepare("UPDATE tasks SET status='running', updated_at=? WHERE id=?").run(now, taskId);
export const startNodeRowOf = (tx: SqlDb, taskId: string) => tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(taskId) || null;
export const readyStartNode = (tx: SqlDb, now: number, nodeId: string) => tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
export const taskStatusRowOf = (tx: SqlDb, taskId: string) => tx.prepare('SELECT status,status_reason FROM tasks WHERE id=?').get(taskId);
export const flowTargetsOf = (tx: SqlDb, taskId: string, nodeId: string) => tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(taskId, nodeId);
export const blockHumanTarget = (tx: SqlDb, now: number, nodeId: string) =>
  tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
export const readyNotStartedTarget = (tx: SqlDb, now: number, nodeId: string) => tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
export const freshTaskRow = (tx: SqlDb, taskId: string) => tx.prepare('SELECT * FROM tasks WHERE id=?').get(taskId);
export const completeTaskRow = (tx: SqlDb, outcome: SqlRow, nodeId: string, now: number, taskId: string) =>
  tx.prepare("UPDATE tasks SET status='completed', outcome=?, completed_end_node_id=?, closed_at=?, updated_at=? WHERE id=?").run(outcome, nodeId, now, now, taskId);
export const closeTaskSessionRows = (tx: SqlDb, now: number, taskId: string) =>
  tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=? WHERE task_id=? AND status IN ('planned','running','idle')").run(now, taskId);
export const touchTaskRow = (tx: SqlDb, now: number, taskId: string) => tx.prepare('UPDATE tasks SET updated_at=? WHERE id=?').run(now, taskId);
export const l1SessionIdJoined = (db: SqlDb, taskId: string) => db.prepare('SELECT ai.session_id FROM agent_sessions ai JOIN tasks t ON t.l1_session_id=ai.id WHERE t.id=?').get(taskId)?.session_id ?? null;
export const clearNodeLeaseById = (tx: SqlDb, nodeId: string) => tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(nodeId);
export const liveAgentRowFull = (db: SqlDb, agentId: string) => db.prepare('SELECT * FROM agents WHERE id=? AND deleted_at IS NULL').get(agentId) || null;
export const agentIdOfInstanceRow = (db: SqlDb, instanceId: string) => db.prepare('SELECT agent_id FROM agent_sessions WHERE id=?').get(instanceId)?.agent_id ?? null;
export const firstL2InstanceOfAgent = (db: SqlDb, taskId: string, agentId: string) =>
  db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' ORDER BY spawned_at, seq LIMIT 1").get(taskId, agentId) || null;
export const anyL2InstanceOfAgent = (db: SqlDb, taskId: string, agentId: string) => db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' LIMIT 1").get(taskId, agentId) || null;
export const reassignNodeOwner = (tx: SqlDb, agentId: SqlRow, instanceId: SqlRow, now: number, nodeId: string) =>
  tx.prepare('UPDATE nodes SET assignee_agent_id=?, assignee_session_id=?, updated_at=? WHERE id=?').run(agentId, instanceId, now, nodeId);
export const setSessionIdleRow = (tx: SqlDb, id: string) => tx.prepare("UPDATE agent_sessions SET status='idle', closed_at=NULL WHERE id=?").run(id);
export const setSessionIdleIfBound = (tx: SqlDb, id: SqlRow) => tx.prepare("UPDATE agent_sessions SET status='idle', closed_at=NULL WHERE id=? AND session_id IS NOT NULL").run(id);
export const resetSessionPlanned = (tx: SqlDb, id: string) => tx.prepare("UPDATE agent_sessions SET session_id=NULL, status='planned', closed_at=NULL WHERE id=?").run(id);
export const terminateTaskRow = (tx: SqlDb, now: number, taskId: string) =>
  tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', status_reason=NULL, closed_at=?, updated_at=? WHERE id=?").run(now, now, taskId);
export const disarmTaskNodes = (tx: SqlDb, taskId: string) => tx.prepare("UPDATE nodes SET is_ready=0 WHERE task_id=? AND status NOT IN ('completed')").run(taskId);
export const resetRunningNodes = (tx: SqlDb, taskId: string) => tx.prepare("UPDATE nodes SET status='not_started', blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(taskId);
export const deleteTaskNodeLeases = (tx: SqlDb, taskId: string) => tx.prepare('DELETE FROM node_leases WHERE node_id IN (SELECT id FROM nodes WHERE task_id=?)').run(taskId);
export const liveSessionRowsOfTask = (tx: SqlDb, taskId: string) => tx.prepare("SELECT id,role,session_id FROM agent_sessions WHERE task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL").all(taskId);
export const closeAllTaskSessionsKeep = (tx: SqlDb, now: number, taskId: string) =>
  tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=COALESCE(closed_at, ?) WHERE task_id=? AND status IN ('planned','running','idle')").run(now, taskId);
export const killPendingDispatches = (tx: SqlDb, now: number, taskId: string, msg: string) =>
  tx.prepare("UPDATE dispatches SET state='dead', last_error=?, updated_at=? WHERE task_id=? AND state='pending'").run(msg, now, taskId);
export const patchTaskRow = (tx: SqlDb, keys: string[], patch: SqlRow, now: number, taskId: string) =>
  tx.prepare(`UPDATE tasks SET ${keys.map(k => `${k}=?`).join(', ')}, updated_at=? WHERE id=?`).run(...keys.map(k => patch[k]), now, taskId);
export const archiveTaskRow = (tx: SqlDb, now: number, taskId: string) => tx.prepare('UPDATE tasks SET archived_at=?, updated_at=? WHERE id=?').run(now, now, taskId);
export const pauseTaskRow = (tx: SqlDb, now: number, taskId: string) => tx.prepare("UPDATE tasks SET status='paused', status_reason=NULL, updated_at=? WHERE id=? AND status='running'").run(now, taskId);
export const blockNotStartedNode = (tx: SqlDb, now: number, nodeId: string) =>
  tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'").run(now, nodeId);
export const resumeTaskRow = (tx: SqlDb, now: number, taskId: string) => tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=? WHERE id=? AND status='paused'").run(now, taskId);
export const reworkEdgeWithFrom = (db: SqlDb, taskId: string, fromNodeId: string, nodeId: string) =>
  db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId, nodeId);
export const reworkEdgeToOnly = (db: SqlDb, taskId: string, nodeId: string) => db.prepare("SELECT * FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId);
export const reopenTaskRow = (tx: SqlDb, now: number, taskId: string) => tx.prepare("UPDATE tasks SET status='running', outcome=NULL, closed_at=NULL, updated_at=? WHERE id=? AND status='completed'").run(now, taskId);
export const reopenTaskSessions = (tx: SqlDb, taskId: string) =>
  tx.prepare("UPDATE agent_sessions SET status=CASE WHEN session_id IS NULL THEN 'planned' ELSE 'idle' END, closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
export const incEdgeIteration = (tx: SqlDb, edgeId: string) => tx.prepare('UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?').run(edgeId);
export const taskL1SessionIdRow = (tx: SqlDb, taskId: string) => tx.prepare('SELECT l1_session_id FROM tasks WHERE id=?').get(taskId)?.l1_session_id ?? null;
export const reworkOutgoingEdges = (db: SqlDb, taskId: string, nodeId: string) => db.prepare("SELECT to_node_id FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='rework' ORDER BY id").all(taskId, nodeId);
export const flowOutgoingEdges = (db: SqlDb, taskId: string, nodeId: string) => db.prepare("SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'").all(taskId, nodeId);
export const hasReworkIncoming = (db: SqlDb, taskId: string, fromNodeId: string) => !!db.prepare("SELECT 1 FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId);
export const nodeLeaseRowOf = (db: SqlDb, nodeId: string) => db.prepare('SELECT * FROM node_leases WHERE node_id=?').get(nodeId) || null;
export const deleteLeaseRow = (tx: SqlDb, leaseId: string) => tx.prepare('DELETE FROM node_leases WHERE id=?').run(leaseId);
export const setNodeRunning = (tx: SqlDb, now: number, nodeId: string) => tx.prepare("UPDATE nodes SET status='running', is_ready=0, updated_at=? WHERE id=?").run(now, nodeId);
export const setSessionRunningAt = (tx: SqlDb, now: number, instanceId: string) => tx.prepare("UPDATE agent_sessions SET status='running', last_active_at=? WHERE id=?").run(now, instanceId);
export const lastRunRowOf = (tx: SqlDb, nodeId: string) => tx.prepare('SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1').get(nodeId) || null;
export const abortRunRow = (tx: SqlDb, now: number, runId: string) => tx.prepare("UPDATE node_runs SET status='aborted', ended_at=? WHERE id=?").run(now, runId);
export const nodesWithAssigneeName = (db: SqlDb, taskId: string, nodeId: string | null) =>
  db.prepare(`SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ${nodeId ? 'AND n.id=?' : ''} ORDER BY n.display_id`).all(...(nodeId ? [taskId, nodeId] : [taskId]));
export const sessionRowsOfTask = (db: SqlDb, versionId: SqlRow, taskId: string) =>
  db.prepare(`SELECT ai.session_key sessionKey, gs.name sessionName, ai.role kind, ai.agent_id agentId, COALESCE(NULLIF(a.display_name,''), a.name) agentName, ai.runtime_name runtimeName, ai.model
     FROM agent_sessions ai
     LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=? AND gs.key=ai.session_key
     LEFT JOIN agents a ON a.id=ai.agent_id
     WHERE ai.task_id=?
     ORDER BY (ai.role='L1') DESC, ai.seq, ai.spawned_at`).all(versionId, taskId);
export const taskArtifactRows = (db: SqlDb, taskId: string) => db.prepare('SELECT id,kind,title,created_at FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10').all(taskId);
export const artifactListRows = (db: SqlDb, taskId: string, limit: number) => db.prepare('SELECT id,node_id nodeId,kind,title,value,created_at createdAt FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT ?').all(taskId, limit);
export const taskNoteRowOf = (db: SqlDb, taskId: string) => db.prepare('SELECT id,note FROM tasks WHERE id=?').get(String(taskId || '').trim()) || null;
export const setTaskNoteRow = (tx: SqlDb, note: string, taskId: string) => tx.prepare('UPDATE tasks SET note=?, updated_at=? WHERE id=?').run(note, Date.now(), taskId);
/* —— effectiveSessionsFor / 会话推导 —— */
export const versionL1AgentIdOf = (tx: SqlDb, versionId: string) => tx.prepare('SELECT default_l1_agent_id l FROM graph_versions WHERE id=?').get(versionId)?.l || null;
export const graphSessionRowsOf = (tx: SqlDb, versionId: string) => tx.prepare('SELECT * FROM graph_sessions WHERE graph_version_id=? ORDER BY created_at, key').all(versionId);
export const l1SlugRowOf = (tx: SqlDb, l1AgentId: string | null) => tx.prepare(`SELECT CASE WHEN a.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = a.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), a.name)
      ELSE a.name END n FROM agents a WHERE a.id=?`).get(l1AgentId)?.n || null;
export const assignmentSlugRows = (tx: SqlDb, versionId: string) => tx.prepare(`SELECT na.*, CASE WHEN ag.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = ag.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), ag.name)
      ELSE ag.name END slug
    FROM node_assignments na LEFT JOIN agents ag ON ag.id=na.agent_id WHERE na.graph_version_id=? ORDER BY na.created_at, na.node_key`).all(versionId);
export const scopedAgentRow = (db: SqlDb, scope: Scope, id: string) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
export const sessionModelRowOf = (tx: SqlDb, instanceId: string) => tx.prepare('SELECT model FROM agent_sessions WHERE id=?').get(String(instanceId)) || null;
export const sessionRowById = (db: SqlDb, id: string) => db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(id) || null;
export const instanceRowOf = (db: SqlDb, id: string) => db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(id) || null;
export const agentRowFull = (db: SqlDb, id: SqlRow) => db.prepare('SELECT * FROM agents WHERE id=?').get(id) || null;
export const firstWorkspaceAgentId = (db: SqlDb) => db.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid").get()?.id || null;
export const nodeAssigneeKind = (db: SqlDb, versionId: SqlRow, nodeKey: string) => db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(versionId, nodeKey)?.assignee_kind ?? null;
export const setTaskL1Session = (tx: SqlDb, l1InstId: string, taskId: string) => tx.prepare('UPDATE tasks SET l1_session_id=? WHERE id=?').run(l1InstId, taskId);
