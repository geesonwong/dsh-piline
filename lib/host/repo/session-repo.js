import { insertRow, table } from "../core/db.js";
const ALLOWED_ACTOR_KINDS = /* @__PURE__ */ new Set(["agent", "human", "l0", "engine", "system"]);
const randomId = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
function normalizeActorKind(raw) {
  if (raw == null || raw === "") return null;
  const s = String(raw).trim();
  return s === "ui" ? "human" : ALLOWED_ACTOR_KINDS.has(s) ? s : null;
}
function enqueueDispatch(tx, { taskId, nodeId = null, targetSessionId, targetRole, type, payload = {}, actorSession = null, causeId = null, now = Date.now() } = {}) {
  if (!taskId || !targetSessionId || !targetRole || !type) throw new Error("dispatch requires taskId/targetSessionId/targetRole/type");
  const cause = causeId != null && String(causeId).trim() !== "" ? String(causeId).trim() : null;
  const info = insertRow(tx, "dispatches", {
    id: String(randomId()),
    task_id: String(taskId),
    node_id: nodeId,
    target_session_id: String(targetSessionId),
    target_role: String(targetRole),
    type: String(type),
    payload_json: JSON.stringify(payload ?? {}),
    actor_session: actorSession ? String(actorSession) : null,
    cause_id: cause,
    dedupe_key: `${taskId}:${nodeId || "-"}:${type}:${targetSessionId}${cause ? `:${cause}` : ""}`,
    state: "pending",
    next_at: 0,
    created_at: now,
    updated_at: now
  }, true);
  return info.changes === 1 ? "enqueued" : "duplicate";
}
function recordRevision(tx, { taskId, eventType, payload = {}, nodeId = null, runId = null, subject = null, from = null, to = null, note = "", actorAgentId = null, actorAgentInstanceId = null, actorSession = null, actorKind = "engine", now = Date.now() } = {}) {
  const revision = (tx.prepare("SELECT revision FROM tasks WHERE id=?").get(taskId)?.revision || 0) + 1;
  table(tx, "tasks").patch(taskId, { revision, updated_at: now });
  insertRow(tx, "task_events", {
    id: randomId(),
    task_id: String(taskId),
    seq: revision,
    node_id: nodeId ?? null,
    run_id: runId ?? null,
    subject_kind: String(subject || (nodeId ? "node" : "task")),
    type: String(eventType),
    from_status: from ?? null,
    to_status: to ?? null,
    actor_agent_id: actorAgentId ?? null,
    actor_session_id: actorAgentInstanceId ?? null,
    actor_session: actorSession ? String(actorSession) : null,
    actor_kind: normalizeActorKind(actorKind),
    note: String(note ?? ""),
    payload_json: JSON.stringify(payload ?? {}),
    created_at: now
  });
  return revision;
}
const activeNodeOfInstance = (db, taskId, instanceRowId) => db.prepare("SELECT id FROM nodes WHERE task_id=? AND assignee_session_id=? ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 WHEN 'not_started' THEN 2 ELSE 3 END, updated_at DESC LIMIT 1").get(taskId, instanceRowId);
const absorbDiscoveryRow = (tx, childId, instanceId, taskId, now) => {
  const row = table(tx, "agent_sessions").findOne("session_id=? AND id<>?", childId, instanceId);
  if (!row) return null;
  table(tx, "nodes").patchWhere("task_id=? AND assignee_session_id=?", { assignee_session_id: instanceId, updated_at: now }, taskId, row.id);
  table(tx, "agent_sessions").delById(row.id);
  return String(row.id);
};
const sessionKnownToTask = (db, taskId, sessionId) => Boolean(
  table(db, "dispatches").exists("task_id=? AND target_session_id=?", taskId, sessionId) || db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(taskId, sessionId) || table(db, "node_leases").exists("task_id=? AND session_id=?", taskId, sessionId)
);
const idleDiscoveryRows = (db, before) => db.prepare(`
  SELECT s.id, s.task_id, s.session_id FROM agent_sessions s
  WHERE s.role='L2' AND s.session_key IS NULL AND s.agent_id IS NULL AND s.session_id IS NOT NULL
    AND COALESCE(s.archived_at, 0) = 0 AND COALESCE(s.last_active_at, s.spawned_at) < ?
    AND NOT EXISTS (SELECT 1 FROM nodes n WHERE n.assignee_session_id = s.id)`).all(before);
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
const nextSoloSeq = (db, agentId, globalAgentId) => Number(db.prepare("SELECT count(*) n FROM agent_sessions WHERE role='solo' AND ((? IS NOT NULL AND agent_id=?) OR (? IS NOT NULL AND global_agent_id=?))").get(agentId, agentId, globalAgentId, globalAgentId)?.n || 0) + 1;
function listSoloChats(wctx, limit = 100) {
  const rows = wctx.db.prepare(`
    SELECT s.id, s.session_id sessionId, s.agent_id agentId, s.global_agent_id globalAgentId, s.session_key sessionKey, s.status,
           s.model, s.display_name displayName, s.runtime_name runtimeName, s.last_active_at lastActiveAt, s.spawned_at spawnedAt, s.closed_at closedAt,
           s.archived_at archivedAt,
           COALESCE(NULLIF(a.display_name, ''), a.name) agentName, a.avatar_seed avatarSeed, a.avatar_color avatarColor
    FROM agent_sessions s LEFT JOIN agents a ON a.id = s.agent_id
    WHERE s.role = 'solo'
    ORDER BY COALESCE(s.last_active_at, s.spawned_at) DESC, s.spawned_at DESC LIMIT ?`).all(limit);
  const globalIds = [...new Set(rows.filter((r) => r.globalAgentId).map((r) => String(r.globalAgentId)))];
  const globalById = /* @__PURE__ */ new Map();
  if (globalIds.length) {
    for (const g of wctx.globalDb.prepare(`SELECT id, name, display_name, avatar_seed, avatar_color, deleted_at FROM global_agents WHERE id IN (${globalIds.map(() => "?").join(",")})`).all(...globalIds)) {
      globalById.set(String(g.id), { agentName: g.display_name || g.name, avatarSeed: g.avatar_seed, avatarColor: g.avatar_color, agentDeleted: g.deleted_at != null });
    }
  }
  return rows.map((r) => ({
    id: r.id,
    sessionId: r.sessionId,
    sessionKey: r.sessionKey,
    status: r.status,
    model: r.model,
    displayName: r.displayName,
    runtimeName: r.runtimeName,
    lastActiveAt: r.lastActiveAt,
    spawnedAt: r.spawnedAt,
    closedAt: r.closedAt,
    archivedAt: r.archivedAt ?? null,
    agentId: r.globalAgentId ? `shared:agent:${r.globalAgentId}` : r.agentId,
    agentRef: r.globalAgentId ? `shared:agent:${r.globalAgentId}` : r.agentId,
    scope: r.globalAgentId ? "global" : "workspace",
    agentName: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.agentName || String(r.globalAgentId) : r.agentName,
    avatarSeed: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarSeed || null : r.avatarSeed,
    avatarColor: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarColor || null : r.avatarColor,
    agentGone: r.globalAgentId ? Boolean(globalById.get(String(r.globalAgentId))?.agentDeleted) : !r.agentName
  }));
}
const agentListRows = (db) => table(db, "agents").findAll().map((a) => ({ id: a.id, name: a.name, displayName: a.display_name, role: a.role, avatarSeed: a.avatar_seed, avatarColor: a.avatar_color }));
const taskIndexRows = (db) => table(db, "tasks").findAll().map((t) => ({ id: t.id, displayId: t.display_id, title: t.title, status: t.status }));
const activeNodePromptOf = (db, taskId, sessionId, sid) => db.prepare("SELECT prompt FROM nodes WHERE task_id=? AND assignee_session_id=? AND node_role='normal' AND (status IN ('running','blocked') OR EXISTS (SELECT 1 FROM task_events e WHERE e.task_id=nodes.task_id AND e.node_id=nodes.id AND e.type='node.bind' AND json_extract(e.payload_json,'$.sessionId')=?)) ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END, updated_at DESC LIMIT 1").get(taskId, sessionId, sid);
const runningAgentCountOf = (db, taskId) => table(db, "agent_sessions").count("task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL", String(taskId));
export {
  absorbDiscoveryRow,
  activeNodeOfInstance,
  activeNodePromptOf,
  agentListRows,
  enqueueDispatch,
  idleDiscoveryRows,
  l2SpawnCandidateRows,
  listSoloChats,
  nextSoloSeq,
  normalizeActorKind,
  reactivateStats,
  recordRevision,
  respawnAfterPauseExists,
  respawnTryCount,
  runningAgentCountOf,
  sessionKnownToTask,
  stuckL2Rows,
  taskIndexRows
};
