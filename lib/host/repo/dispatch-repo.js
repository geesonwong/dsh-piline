import { insertRow } from "../core/db.js";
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
  tx.prepare("UPDATE tasks SET revision=?, updated_at=? WHERE id=?").run(revision, now, taskId);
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
const dispatchDueRows = (db, now) => db.prepare("SELECT * FROM dispatches WHERE state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT 10").all(now);
const dispatchMarkAttempt = (db, now, id) => db.prepare("UPDATE dispatches SET attempts=attempts+1, updated_at=? WHERE id=? AND state='pending'").run(now, id);
const dispatchTaskMetaOf = (db, taskId) => db.prepare("SELECT revision, display_id, title FROM tasks WHERE id=?").get(taskId);
const dispatchL1SessionIdOf = (db, taskId) => db.prepare("SELECT s.session_id FROM agent_sessions s JOIN tasks t ON t.l1_session_id=s.id WHERE t.id=?").get(taskId)?.session_id || null;
const dispatchMarkSent = (db, now, id) => db.prepare("UPDATE dispatches SET state='sent', sent_at=?, last_error='', updated_at=? WHERE id=?").run(now, now, id);
const dispatchMarkDead = (db, msg, now, id) => db.prepare("UPDATE dispatches SET state='dead', last_error=?, updated_at=? WHERE id=?").run(msg, now, id);
const ownerUnavailableExists = (tx, taskId) => !!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='owner.unavailable' LIMIT 1").get(taskId);
const dispatchBackoff = (db, nextAt, msg, now, id) => db.prepare("UPDATE dispatches SET state='pending', next_at=?, last_error=?, updated_at=? WHERE id=?").run(nextAt, msg, now, id);
const dueHumanAskIds = (db, now) => db.prepare("SELECT id FROM human_asks WHERE status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20").all(now);
export {
  dispatchBackoff,
  dispatchDueRows,
  dispatchL1SessionIdOf,
  dispatchMarkAttempt,
  dispatchMarkDead,
  dispatchMarkSent,
  dispatchTaskMetaOf,
  dueHumanAskIds,
  enqueueDispatch,
  normalizeActorKind,
  ownerUnavailableExists,
  recordRevision
};
