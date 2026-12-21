import { randomUUID } from "node:crypto";
import { insertRow, table } from "../core/db.js";
import { normalizeActorKind } from "./session-repo.js";
function requestsOf(db, kind) {
  const base = table(db, "task_requests"), scoped = (where = "1=1") => `kind='${kind}' AND ${where}`;
  return {
    ...base,
    findOne: (where = "1=1", ...p) => base.findOne(scoped(where), ...p),
    findAll: (where = "1=1", ...p) => base.findAll(scoped(where), ...p),
    exists: (where = "1=1", ...p) => base.exists(scoped(where), ...p),
    count: (where = "1=1", ...p) => base.count(scoped(where), ...p),
    patchWhere: (where, fields, ...p) => base.patchWhere(scoped(where), fields, ...p)
  };
}
const putRow = (tx, tableName, row) => {
  const id = randomUUID();
  insertRow(tx, tableName, { id, ...row });
  return id;
};
const actorMeta = (tx, p) => ({
  kind: p.kind,
  recipient_kind: p.kind === "consult" ? "agent" : "human",
  root_session_id: rootSessionOfTask(tx, p.taskId),
  task_id: p.taskId ?? null,
  node_id: p.nodeId ?? null,
  actor_agent_id: p.actorAgentId || agentIdOfInstance(tx, p.actorInstanceId),
  actor_session_id: p.actorInstanceId || null,
  actor_runtime_session_id: p.actorSessionId ? String(p.actorSessionId) : null
});
const rootSessionOfTask = (tx, taskId) => (taskId ? table(tx, "tasks").byId(taskId)?.root_session_id : null) || "piline";
const agentIdOfInstance = (tx, id) => id ? table(tx, "agent_sessions").byId(id)?.agent_id || null : null;
const sessionIdOfInstance = (tx, id) => id ? table(tx, "agent_sessions").byId(id)?.session_id || null : null;
const l1SessionOf = (db, taskId) => {
  const t = table(db, "tasks").byId(taskId);
  const direct = t?.l1_session_id ? table(db, "agent_sessions").byId(t.l1_session_id)?.session_id : null;
  if (direct) return direct;
  return db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND session_id IS NOT NULL ORDER BY spawned_at, seq LIMIT 1").get(taskId)?.session_id || null;
};
const insertHumanAsk = (tx, p) => putRow(tx, "task_requests", {
  ...actorMeta(tx, { ...p, kind: "ask" }),
  title: String(p.question || "").slice(0, 2e3),
  body: String(p.detail || "").slice(0, 2e3),
  options_json: JSON.stringify(Array.isArray(p.options) ? p.options : []).slice(0, 8e3),
  multi: p.multi ? 1 : 0,
  batch_id: String(p.batchId || ""),
  seq: Number(p.seq) || 0,
  status: p.status || "pending",
  timeout_at: p.timeoutAt ?? null
});
const insertTaskNotice = (tx, p) => putRow(tx, "task_requests", {
  ...actorMeta(tx, { ...p, kind: "notice" }),
  variant: ["notify", "escalate", "report"].includes(p.kind) ? p.kind : "notify",
  level: ["info", "warn", "error"].includes(p.level) ? p.level : "info",
  status: "none",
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
const insertConsult = (tx, p) => putRow(tx, "task_requests", {
  kind: "consult",
  recipient_kind: "agent",
  status: p.status || "pending",
  root_session_id: p.rootSessionId || "piline",
  task_id: p.taskId,
  node_id: p.fromNodeId ?? null,
  actor_agent_id: p.fromAgentId ?? null,
  actor_session_id: p.fromInstanceId ?? null,
  actor_runtime_session_id: p.fromSessionId ?? null,
  target_node_id: p.targetNodeId,
  target_agent_id: p.targetAgentId ?? null,
  target_session_id: p.targetInstanceId ?? null,
  target_runtime_session_id: p.targetSessionId ?? null,
  title: String(p.title || "").trim().slice(0, 2e3),
  body: p.question
});
const listConsultsForActor = (db, actorInstanceId, sessionId, messageId) => db.prepare(
  `SELECT c.id,c.task_id taskId,c.body question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,c.target_runtime_session_id targetSessionId,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply,c.replied_at replyAt
   FROM task_requests c LEFT JOIN nodes fn ON fn.id=c.node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id
   WHERE c.kind='consult' AND (c.actor_session_id=? OR c.target_runtime_session_id=?) ${messageId ? "AND c.id=?" : ""} ORDER BY c.created_at DESC LIMIT 50`
).all(...messageId ? [actorInstanceId, sessionId, String(messageId)] : [actorInstanceId, sessionId]);
const askBatchLabels = (db, taskId) => db.prepare("SELECT batch_id, MIN(created_at) firstAt FROM task_requests WHERE kind='ask' AND task_id=? AND batch_id<>'' GROUP BY batch_id ORDER BY firstAt, MIN(rowid)").all(taskId);
const askTaskBatchIds = (db, taskId) => db.prepare("SELECT DISTINCT batch_id FROM task_requests WHERE kind='ask' AND task_id=? AND batch_id<>''").all(taskId).map((r) => r.batch_id);
function getSetting(db, tableName, key) {
  try {
    const row = db?.prepare?.(`SELECT value FROM ${tableName} WHERE key=?`).get(key);
    return typeof row?.value === "string" ? row.value : "";
  } catch {
    return "";
  }
}
const setSetting = (db, tableName, key, value) => db.prepare(`INSERT OR REPLACE INTO ${tableName} (key,value,updated_at) VALUES (?,?,?)`).run(key, value, Date.now());
const deleteSetting = (db, tableName, key) => db.prepare(`DELETE FROM ${tableName} WHERE key=?`).run(key);
const settingsWithPrefix = (db, tableName, prefix) => table(db, tableName).findAll("key LIKE ?", `${prefix}%`).map((r) => [String(r.key).slice(prefix.length), String(r.value ?? "")]);
const CHAT_MODEL_KEY_PREFIX = "agent_chat_model.";
const CHAT_EFFORT_KEY_PREFIX = "agent_chat_effort.";
const chatModelKey = (ref) => `${CHAT_MODEL_KEY_PREFIX}${ref}`;
const chatEffortKey = (ref) => `${CHAT_EFFORT_KEY_PREFIX}${ref}`;
const chatModelOf = (wctx, ref) => getSetting(wctx.db, "workspace_settings", chatModelKey(ref));
const chatModelsOf = (wctx) => Object.fromEntries(settingsWithPrefix(wctx.db, "workspace_settings", CHAT_MODEL_KEY_PREFIX));
const rememberChatModel = (tx, ref, model) => model ? setSetting(tx, "workspace_settings", chatModelKey(ref), model) : deleteSetting(tx, "workspace_settings", chatModelKey(ref));
const chatEffortOf = (wctx, ref) => getSetting(wctx.db, "workspace_settings", chatEffortKey(ref));
const chatEffortsOf = (wctx) => Object.fromEntries(settingsWithPrefix(wctx.db, "workspace_settings", CHAT_EFFORT_KEY_PREFIX));
const rememberChatEffort = (tx, ref, effort) => effort ? setSetting(tx, "workspace_settings", chatEffortKey(ref), effort) : deleteSetting(tx, "workspace_settings", chatEffortKey(ref));
function upsertSessionBinding(tx, workspaceId, p) {
  if (!p.sessionId) return null;
  const sid = String(p.sessionId), now = Date.now(), sessions = table(tx, "agent_sessions");
  let row = null;
  if (p.agentInstanceId) row = sessions.byId(String(p.agentInstanceId)) || null;
  if (!row) row = sessions.findOne("session_id=?", sid) || null;
  if (!row && p.taskId && p.role === "L1") row = sessions.findOne("task_id=? AND role='L1' ORDER BY spawned_at, seq LIMIT 1", String(p.taskId)) || null;
  if (row) {
    const role2 = p.role === "L1" || p.role === "L2" ? p.role : row.role;
    const parent = role2 === "L1" ? null : p.parentSessionId != null ? String(p.parentSessionId) : row.parent_session_id ?? null;
    const taskId2 = p.taskId ?? row.task_id ?? null;
    sessions.patchWhere("id=?", {
      role: role2,
      task_id: taskId2,
      parent_session_id: parent,
      agent_id: p.agentId ?? row.agent_id,
      session_id: sid,
      status: "running",
      last_active_at: now,
      closed_at: null,
      is_task_owner: role2 === "L1" ? 1 : 0
    }, row.id);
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
  CHAT_EFFORT_KEY_PREFIX,
  CHAT_MODEL_KEY_PREFIX,
  agentIdOfInstance,
  askBatchLabels,
  askTaskBatchIds,
  chatEffortKey,
  chatEffortOf,
  chatEffortsOf,
  chatModelKey,
  chatModelOf,
  chatModelsOf,
  deleteSetting,
  getSetting,
  insertConsult,
  insertHumanAsk,
  insertTaskEvent,
  insertTaskNotice,
  insertToolAudit,
  l1SessionOf,
  listConsultsForActor,
  rememberChatEffort,
  rememberChatModel,
  requestsOf,
  rootSessionOfTask,
  sessionIdOfInstance,
  setSetting,
  settingsWithPrefix,
  upsertSessionBinding
};
