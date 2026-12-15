import { randomUUID } from "node:crypto";
import { insertRow } from "../core/db.js";
import { normalizeActorKind } from "./dispatch-repo.js";
const putRow = (tx, table, row) => {
  const id = randomUUID();
  insertRow(tx, table, { id, ...row });
  return id;
};
const actorMeta = (tx, p) => ({
  root_session_id: rootSessionOfTask(tx, p.taskId),
  task_id: p.taskId ?? null,
  node_id: p.nodeId ?? null,
  actor_agent_id: p.actorAgentId || agentIdOfInstance(tx, p.actorInstanceId),
  actor_session_id: p.actorInstanceId || null,
  actor_runtime_session_id: p.actorSessionId ? String(p.actorSessionId) : null
});
const rootSessionOfTask = (tx, taskId) => (taskId ? tx.prepare("SELECT root_session_id FROM tasks WHERE id=?").get(taskId)?.root_session_id : null) || "piline";
const agentIdOfInstance = (tx, id) => id ? tx.prepare("SELECT agent_id FROM agent_sessions WHERE id=?").get(id)?.agent_id || null : null;
const sessionIdOfInstance = (tx, id) => id ? tx.prepare("SELECT session_id FROM agent_sessions WHERE id=?").get(id)?.session_id || null : null;
const l1SessionOf = (db, taskId) => {
  const t = db.prepare("SELECT l1_session_id FROM tasks WHERE id=?").get(taskId);
  const direct = t?.l1_session_id ? db.prepare("SELECT session_id FROM agent_sessions WHERE id=?").get(t.l1_session_id)?.session_id : null;
  if (direct) return direct;
  return db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND session_id IS NOT NULL ORDER BY spawned_at, seq LIMIT 1").get(taskId)?.session_id || null;
};
const insertHumanAsk = (tx, p) => putRow(tx, "human_asks", {
  ...actorMeta(tx, p),
  question: String(p.question || "").slice(0, 2e3),
  detail: String(p.detail || "").slice(0, 2e3),
  options_json: JSON.stringify(Array.isArray(p.options) ? p.options : []).slice(0, 8e3),
  multi: p.multi ? 1 : 0,
  batch_id: String(p.batchId || ""),
  seq: Number(p.seq) || 0,
  status: p.status || "pending",
  timeout_at: p.timeoutAt ?? null
});
const insertTaskNotice = (tx, p) => putRow(tx, "task_notices", {
  ...actorMeta(tx, p),
  kind: ["notify", "escalate", "report"].includes(p.kind) ? p.kind : "notify",
  level: ["info", "warn", "error"].includes(p.level) ? p.level : "info",
  title: String(p.title || "").slice(0, 2e3),
  body: String(p.body || "").slice(0, 4e3)
});
const insertTaskEvent = (tx, p) => putRow(tx, "task_events", {
  task_id: p.taskId ?? null,
  seq: 0,
  node_id: p.nodeId ?? null,
  subject_kind: String(p.subject || (p.nodeId ? "node" : "task")),
  type: String(p.type),
  from_status: p.from ?? null,
  to_status: p.to ?? null,
  note: String(p.note ?? ""),
  actor_session: p.actorSession ? String(p.actorSession) : null,
  actor_kind: normalizeActorKind(p.actorKind),
  payload_json: JSON.stringify(p.payload ?? {})
});
const insertConsult = (tx, p) => putRow(tx, "agent_consults", {
  root_session_id: p.rootSessionId || "piline",
  task_id: p.taskId,
  from_node_id: p.fromNodeId ?? null,
  from_agent_id: p.fromAgentId ?? null,
  from_session_id: p.fromInstanceId ?? null,
  from_runtime_session_id: p.fromSessionId ?? null,
  target_node_id: p.targetNodeId,
  target_agent_id: p.targetAgentId ?? null,
  target_session_id: p.targetInstanceId ?? null,
  target_runtime_session_id: p.targetSessionId ?? null,
  question: p.question,
  status: p.status || "pending"
});
const listConsultsForActor = (db, actorInstanceId, sessionId, messageId) => db.prepare(
  `SELECT c.id,c.task_id taskId,c.question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,c.target_runtime_session_id targetSessionId,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply,c.replied_at replyAt
   FROM agent_consults c LEFT JOIN nodes fn ON fn.id=c.from_node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id
   WHERE (c.from_session_id=? OR c.target_runtime_session_id=?) ${messageId ? "AND c.id=?" : ""} ORDER BY c.created_at DESC LIMIT 50`
).all(...messageId ? [actorInstanceId, sessionId, String(messageId)] : [actorInstanceId, sessionId]);
function getSetting(db, table, key) {
  try {
    const row = db?.prepare?.(`SELECT value FROM ${table} WHERE key=?`).get(key);
    return typeof row?.value === "string" ? row.value : "";
  } catch {
    return "";
  }
}
const setSetting = (db, table, key, value) => db.prepare(`INSERT OR REPLACE INTO ${table} (key,value,updated_at) VALUES (?,?,?)`).run(key, value, Date.now());
const deleteSetting = (db, table, key) => db.prepare(`DELETE FROM ${table} WHERE key=?`).run(key);
function upsertSessionBinding(tx, workspaceId, p) {
  if (!p.sessionId) return null;
  const sid = String(p.sessionId), now = Date.now();
  let row = null;
  if (p.agentInstanceId) row = tx.prepare("SELECT * FROM agent_sessions WHERE id=?").get(String(p.agentInstanceId)) || null;
  if (!row) row = tx.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(sid) || null;
  if (!row && p.taskId && p.role === "L1") row = tx.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L1' ORDER BY spawned_at, seq LIMIT 1").get(String(p.taskId)) || null;
  if (row) {
    const role2 = p.role === "L1" || p.role === "L2" ? p.role : row.role;
    const parent = role2 === "L1" ? null : p.parentSessionId != null ? String(p.parentSessionId) : row.parent_session_id ?? null;
    const taskId2 = p.taskId ?? row.task_id ?? null;
    tx.prepare(`UPDATE agent_sessions SET role=?, task_id=?, parent_session_id=?, agent_id=COALESCE(?, agent_id), session_id=?, status=?, last_active_at=?, closed_at=NULL, is_task_owner=? WHERE id=?`).run(role2, taskId2, parent, p.agentId ?? null, sid, "running", now, role2 === "L1" ? 1 : 0, row.id);
    return row.id;
  }
  const role = p.role === "L1" ? "L1" : p.role === "L2" ? "L2" : null;
  const taskId = p.taskId ? String(p.taskId) : null;
  if (!role || !taskId) return null;
  const id = randomUUID();
  insertRow(tx, "agent_sessions", {
    id,
    workspace_id: workspaceId,
    task_id: taskId,
    session_key: null,
    role,
    parent_session_id: role === "L1" ? null : p.parentSessionId != null ? String(p.parentSessionId) : null,
    agent_id: p.agentId ?? null,
    session_id: sid,
    status: "running",
    last_active_at: now,
    model: "",
    display_name: "",
    runtime_name: `session-${id}`,
    seq: 0,
    is_task_owner: role === "L1" ? 1 : 0,
    spawned_at: now,
    closed_at: null
  });
  return id;
}
const insertToolAudit = (db, { sessionId = "", role = "", tool, args = {}, ok, error = "" }) => putRow(db, "agent_tool_audit", {
  session_id: String(sessionId),
  role: String(role),
  tool: String(tool),
  args_json: JSON.stringify(args ?? {}).slice(0, 2e3),
  ok: ok ? 1 : 0,
  error: String(error).slice(0, 400)
});
export {
  agentIdOfInstance,
  deleteSetting,
  getSetting,
  insertConsult,
  insertHumanAsk,
  insertTaskEvent,
  insertTaskNotice,
  insertToolAudit,
  l1SessionOf,
  listConsultsForActor,
  rootSessionOfTask,
  sessionIdOfInstance,
  setSetting,
  upsertSessionBinding
};
