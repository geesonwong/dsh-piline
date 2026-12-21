import { LEGACY_TASK_VIEW_STATUS, deriveNodeDisplayStatus } from "../../shared/status.js";
import { randomUUID } from "node:crypto";
import { parseStoredOptions } from "../../shared/ask-batch.js";
import { mustGet } from "../core/errors.js";
import { insertRow, table } from "../core/db.js";
import { agentSlugExpr } from "./design-repo.js";
const statusOf = (s) => LEGACY_TASK_VIEW_STATUS[s] || s;
function padDisplayId(d) {
  const s = String(d || "").trim(), m = /^T(\d+)$/i.exec(s);
  return m ? `T${m[1].padStart(3, "0")}` : s;
}
function parseTaskNote(raw) {
  if (raw == null || raw === "") return {};
  if (typeof raw === "object") return raw;
  try {
    const v = JSON.parse(String(raw));
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}
const NODE_SELECT = `SELECT n.id,n.task_id taskId,n.display_id displayId,n.template_node_key templateKey,n.name,n.kind,n.node_role nodeRole,n.status,n.is_ready isReady,n.assignee_agent_id assigneeAgentId,n.assignee_session_id assigneeSessionId,an.session_id assigneeRuntimeSessionId,an.display_name assigneeSessionName,an.runtime_name assigneeRuntimeName,an.status assigneeRuntimeStatus,n.blocked_reason blockedReason,n.prompt,n.layout_x x,n.layout_y y,n.updated_at updatedAt,ag.display_name assigneeName,ag.kind assigneeKind,ag.avatar_seed assigneeAvatarSeed,ag.avatar_color assigneeAvatarColor,an.last_active_at assigneeLastActiveAt,COALESCE((SELECT MIN(nr.started_at) FROM node_runs nr WHERE nr.node_id=n.id),(SELECT MIN(e.created_at) FROM task_events e WHERE e.node_id=n.id AND (e.to_status='running' OR e.type IN ('node.claim','node.start','node.resume')))) startedAt,COALESCE((SELECT MAX(nr.ended_at) FROM node_runs nr WHERE nr.node_id=n.id AND nr.status='completed'),(SELECT MAX(e.created_at) FROM task_events e WHERE e.node_id=n.id AND e.type='node.complete'),CASE WHEN n.status='completed' THEN n.updated_at END) completedAt FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id LEFT JOIN agent_sessions an ON an.id=n.assignee_session_id`;
const NODE_ORDER = "ORDER BY CASE n.node_role WHEN 'start' THEN 0 WHEN 'end' THEN 3 ELSE 1 END, n.display_id";
const CONSULT_SELECT = `SELECT c.id,c.task_id taskId,c.body question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,COALESCE(NULLIF(fa.display_name,''),fa.name,'Agent') fromName,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply FROM task_requests c LEFT JOIN nodes fn ON fn.id=c.node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id LEFT JOIN agent_sessions fi ON fi.id=c.actor_session_id LEFT JOIN agents fa ON fa.id=COALESCE(c.actor_agent_id, fi.agent_id) WHERE c.kind='consult'`;
function hydrateNode(n, task = null) {
  const st = statusOf(n.status), { taskId: _tid, ...rest } = n;
  const displayStatus = deriveNodeDisplayStatus(n, task || { status: "running" });
  const { assigneeRuntimeStatus: _ars, ...rest2 } = rest;
  return { ...rest2, status: st, statusLabel: st, displayStatus, assigneeSessionId: n.assigneeKind === "human" ? null : n.assigneeSessionId ?? null, assigneeSessionStatus: n.assigneeRuntimeStatus == null ? null : String(n.assigneeRuntimeStatus), assigneeRuntimeSessionId: n.assigneeKind === "human" || !(st === "running" || st === "blocked" || ["closed", "failed"].includes(String(n.assigneeRuntimeStatus || ""))) ? null : n.assigneeRuntimeSessionId ?? null };
}
function groupCapped(rows, cap, mapFn) {
  const map = /* @__PURE__ */ new Map();
  for (const r of rows) {
    if (!r.taskId) continue;
    let list = map.get(r.taskId);
    if (cap > 0 && list && list.length >= cap) continue;
    if (!list) {
      list = [];
      map.set(r.taskId, list);
    }
    const { taskId: _tid, ...rest } = r;
    list.push(mapFn ? mapFn(r) : rest);
  }
  return map;
}
function attentionSets(db, taskId) {
  const ids = (sql, ...args) => new Set(db.prepare(sql).all(...args).map((r) => String(r.task_id)));
  return {
    ask: ids(`SELECT DISTINCT task_id FROM task_requests WHERE kind='ask' AND status='pending' AND task_id IS NOT NULL${taskId ? " AND task_id=?" : ""}`, ...taskId ? [taskId] : []),
    rework: ids(`SELECT DISTINCT e.task_id FROM task_events e JOIN nodes n ON n.id=e.node_id WHERE e.type='node.reject' AND json_extract(e.payload_json,'$.limitExceeded')=1 AND n.status='blocked'${taskId ? " AND e.task_id=?" : ""}`, ...taskId ? [taskId] : []),
    owner: ids(`SELECT DISTINCT task_id FROM task_events WHERE type='owner.unavailable' AND task_id IS NOT NULL${taskId ? " AND task_id=?" : ""}`, ...taskId ? [taskId] : [])
  };
}
function attentionList(nodes, taskId, sets) {
  const out = [];
  if (nodes.some((n) => n.displayStatus === "awaiting")) out.push("awaiting_confirm");
  if (nodes.some((n) => n.status === "blocked" && n.blockedReason !== "human")) out.push("needs_handling");
  if (sets.ask.has(taskId)) out.push("ask_pending");
  if (sets.rework.has(taskId)) out.push("rework_limit");
  if (sets.owner.has(taskId)) out.push("owner_unavailable");
  return out;
}
const pausePhaseOf = (status, nodes) => status === "paused" ? nodes.some((n) => n.status === "running") ? "draining" : "paused" : null;
function loadWorkspaceSnapshot(db) {
  const tasks = db.prepare(`SELECT t.id,t.display_id displayId,t.title,t.description,t.graph_id graphId,t.graph_version_id graphVersionId,t.l1_agent_id l1AgentId,t.status,t.status_reason statusReason,t.outcome,t.priority,t.cycle,t.module,t.temp_dir tempDir,t.revision,t.archived_at archivedAt,t.note,t.created_at createdAt,t.updated_at updatedAt,g.name graphName,gv.version graphVersion,ag.display_name ownerName FROM tasks t JOIN graphs g ON g.id=t.graph_id JOIN graph_versions gv ON gv.id=t.graph_version_id LEFT JOIN agents ag ON ag.id=t.l1_agent_id ORDER BY t.created_at DESC, t.display_id DESC`).all();
  const nodeRows = db.prepare(`${NODE_SELECT} ${NODE_ORDER}`).all();
  const edgeRows = db.prepare("SELECT id,task_id taskId,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges ORDER BY created_at").all();
  const instanceRows = db.prepare("SELECT ai.*, COALESCE(NULLIF(a.display_name,''),a.name) agentName, t.display_id taskDisplay, t.status taskStatus, gs.name sessionName FROM agent_sessions ai LEFT JOIN agents a ON a.id=ai.agent_id LEFT JOIN tasks t ON t.id=ai.task_id LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=t.graph_version_id AND gs.key=ai.session_key WHERE ai.task_id IS NOT NULL ORDER BY ai.spawned_at DESC").all();
  const consultRows = db.prepare(`${CONSULT_SELECT} ORDER BY c.created_at DESC`).all();
  const noticeRows = db.prepare("SELECT id,task_id taskId,node_id nodeId,variant kind,title summary,body,level,created_at createdAt FROM task_requests WHERE kind='notice' AND variant IN ('notify','escalate') ORDER BY created_at DESC").all();
  const eventRows = db.prepare("SELECT id,task_id taskId,node_id nodeId,type,note,payload_json payload,actor_kind actorKind,actor_session actorSession,created_at createdAt FROM task_events WHERE task_id IS NOT NULL AND type<>'task.l1-start-prompt' ORDER BY created_at DESC, rowid DESC").all().map((r) => ({ ...r, nodeId: r.nodeId ?? null, payload: parseTaskNote(r.payload), actorKind: r.actorKind ?? null, actorSession: r.actorSession ?? null }));
  const askRows = db.prepare("SELECT a.id,a.task_id taskId,a.node_id nodeId,a.actor_runtime_session_id actorRuntimeSessionId,a.title,a.body detail,a.options_json optionsJson,a.multi,a.status,a.reply_text answer,a.created_at createdAt,a.timeout_at timeoutAt,a.batch_id batchId,a.seq,a.rowid rid,t.display_id taskDisplayId,COALESCE(NULLIF(ag.display_name,''),ag.name,NULLIF(ai.display_name,''),ai.runtime_name,'Agent') fromName,t.title taskTitle,n.name nodeName FROM task_requests a LEFT JOIN tasks t ON t.id=a.task_id LEFT JOIN nodes n ON n.id=a.node_id LEFT JOIN agent_sessions ai ON ai.id=a.actor_session_id LEFT JOIN agents ag ON ag.id=COALESCE(a.actor_agent_id, ai.agent_id) WHERE a.kind='ask' AND a.status IN ('pending','expired') ORDER BY a.created_at DESC LIMIT 200").all();
  const settings = new Map(db.prepare("SELECT key, value FROM workspace_settings").all().map((r) => [r.key, r.value]));
  const marks = attentionSets(db);
  const runningCount = /* @__PURE__ */ new Map();
  for (const ai of instanceRows) {
    if (ai.task_id && (ai.status === "running" || ai.status === "idle") && ai.session_id) runningCount.set(ai.task_id, (runningCount.get(ai.task_id) || 0) + 1);
  }
  const rawNodesByTask = groupCapped(nodeRows, 0, (n) => n);
  const edgesByTask = groupCapped(edgeRows, 0), consultsByTask = groupCapped(consultRows, 5), noticesByTask = groupCapped(noticeRows, 8), eventsByTask = groupCapped(eventRows, 5);
  const decisions = /* @__PURE__ */ new Set(["node.complete", "task.rework", "task.terminate"]);
  const decisionsByTask = groupCapped(eventRows.filter((e) => e.actorKind === "human" && decisions.has(e.type)), 8, (e) => ({ type: e.type, note: e.note, createdAt: e.createdAt }));
  const latestPub = /* @__PURE__ */ new Map();
  for (const v of db.prepare("SELECT graph_id, id, version FROM graph_versions WHERE status='published' ORDER BY version").all()) latestPub.set(String(v.graph_id), v);
  return {
    tasks: tasks.map((t) => {
      const gid = String(t.graphId), st = statusOf(t.status);
      const nodes = (rawNodesByTask.get(t.id) || []).map((n) => hydrateNode(n, t));
      return {
        ...t,
        graphId: gid.startsWith("clone:graph:") ? `shared:graph:${gid.slice("clone:graph:".length)}` : t.graphId,
        note: parseTaskNote(t.note),
        status: st,
        statusLabel: st,
        displayId: padDisplayId(t.displayId),
        pausePhase: pausePhaseOf(st, nodes),
        attention: attentionList(nodes, t.id, marks),
        latestVersionId: latestPub.get(gid)?.id ?? null,
        latestVersion: latestPub.get(gid)?.version ?? null,
        nodes,
        edges: edgesByTask.get(t.id) || [],
        runningAgents: runningCount.get(t.id) || 0,
        consults: consultsByTask.get(t.id) || [],
        notices: noticesByTask.get(t.id) || [],
        events: (eventsByTask.get(t.id) || []).slice().reverse(),
        decisions: (decisionsByTask.get(t.id) || []).slice().reverse()
      };
    }),
    instances: instanceRows.map((ai) => ({ id: ai.id, kind: ai.role, runtimeName: ai.runtime_name, displayName: ai.display_name, status: ai.status, sessionId: ai.session_id, taskId: ai.task_id, agentId: ai.agent_id, isTaskOwner: ai.is_task_owner, agentName: ai.agentName, taskDisplay: ai.taskDisplay, sessionKey: ai.session_key ?? null, sessionName: ai.sessionName ?? null, model: ai.model || "" })),
    asks: withBatchLabels(askRows.map((m) => ({ ...m, batchId: m.batchId || m.id, question: m.title, options: parseStoredOptions(m.optionsJson), multi: !!m.multi })), batchOrderOf(db)),
    settings,
    raw: { tasks, nodes: nodeRows, sessions: instanceRows }
  };
}
function batchOrderOf(db) {
  return db.prepare("SELECT COALESCE(NULLIF(batch_id,''), id) batchId, task_id taskId, MIN(created_at) firstAt, MIN(rowid) rid, COUNT(*) total FROM task_requests WHERE kind='ask' GROUP BY COALESCE(NULLIF(batch_id,''), id), task_id ORDER BY task_id, firstAt, rid").all();
}
function withBatchLabels(rows, order) {
  const labelOf = /* @__PURE__ */ new Map(), totalOf = /* @__PURE__ */ new Map();
  for (const tid of [...new Set(order.map((o) => o.taskId))]) order.filter((o) => o.taskId === tid).forEach((o, i) => {
    labelOf.set(o.batchId, `${rows.find((r) => r.taskId === tid)?.taskDisplayId || "T"}-${i + 1}`);
    totalOf.set(o.batchId, o.total);
  });
  const open = (bid) => rows.filter((r) => r.batchId === bid);
  return rows.map((r) => {
    const all = open(r.batchId), first = all.slice().sort((x, y) => (x.seq || 0) - (y.seq || 0))[0] || r;
    return { ...r, batchLabel: labelOf.get(r.batchId) || r.batchLabel, batchCount: totalOf.get(r.batchId) || all.length, batchPending: all.length, batchExpired: all.some((x) => x.status === "expired"), batchFirstAt: Math.min(...all.map((x) => x.createdAt)), batchFromName: first.fromName, batchNodeName: first.nodeName };
  });
}
const getTaskById = (db, taskId) => mustGet(table(db, "tasks").byId(String(taskId)), "task/not-found", "Task not found.");
function nodeDiagnostics(db, taskId) {
  const by = /* @__PURE__ */ new Map();
  const rowOf = (nodeId) => {
    let r = by.get(nodeId);
    if (!r) {
      r = { nodeId, nudges: 0, reactivates: 0, spawnFailures: 0, lastSpawnError: null, deadLetters: 0, lastDeadError: null, lastAt: null };
      by.set(nodeId, r);
    }
    return r;
  };
  const touch = (x, at) => {
    x.lastAt = Math.max(Number(x.lastAt || 0), Number(at || 0));
  };
  const counted = (type) => db.prepare("SELECT node_id nodeId, COUNT(*) n, MAX(created_at) at FROM task_events WHERE task_id=? AND type=? AND node_id IS NOT NULL GROUP BY node_id").all(taskId, type);
  for (const r of counted("node.resume")) {
    const x = rowOf(r.nodeId);
    x.nudges = Number(r.n);
    touch(x, r.at);
  }
  for (const r of counted("node.reactivate")) {
    const x = rowOf(r.nodeId);
    x.reactivates = Number(r.n);
    touch(x, r.at);
  }
  const spawnRows = db.prepare("SELECT node_id nodeId, COUNT(*) n, MAX(created_at) at, (SELECT note FROM task_events f WHERE f.task_id=? AND f.type='node.spawn-failed' AND f.node_id=e.node_id ORDER BY created_at DESC LIMIT 1) err FROM task_events e WHERE task_id=? AND type='node.spawn-failed' AND node_id IS NOT NULL GROUP BY node_id").all(taskId, taskId);
  for (const r of spawnRows) {
    const x = rowOf(r.nodeId);
    x.spawnFailures = Number(r.n);
    x.lastSpawnError = r.err ? String(r.err).replace(/^引擎派生 L2 失败：/, "") : null;
    touch(x, r.at);
  }
  const deadRows = db.prepare("SELECT node_id nodeId, COUNT(*) n, MAX(updated_at) at, (SELECT last_error FROM dispatches d WHERE d.task_id=? AND d.node_id=s.node_id AND d.state='dead' ORDER BY updated_at DESC LIMIT 1) err FROM dispatches s WHERE task_id=? AND state='dead' AND node_id IS NOT NULL GROUP BY node_id").all(taskId, taskId);
  for (const r of deadRows) {
    const x = rowOf(r.nodeId);
    x.deadLetters = Number(r.n);
    x.lastDeadError = r.err ? String(r.err) : null;
    touch(x, r.at);
  }
  return [...by.values()];
}
function loadScopedTaskState(db, taskId, serverTime) {
  const id = String(taskId), t = getTaskById(db, id);
  const instances = db.prepare("SELECT ai.id,ai.role kind,ai.runtime_name runtimeName,ai.display_name displayName,ai.status,ai.session_id sessionId,ai.agent_id agentId,COALESCE(ai.model,'') model,COALESCE(NULLIF(a.display_name,''),a.name) agentName FROM agent_sessions ai LEFT JOIN agents a ON a.id=ai.agent_id WHERE ai.task_id=? ORDER BY ai.spawned_at DESC").all(id);
  const nodes = db.prepare(`${NODE_SELECT} WHERE n.task_id=? ${NODE_ORDER}`).all(id).map((n) => hydrateNode(n, t));
  const edges = db.prepare("SELECT id,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges WHERE task_id=? ORDER BY created_at").all(id);
  const events = db.prepare("SELECT id,type,note,actor_kind actorKind,actor_session actorSession,created_at createdAt FROM task_events WHERE task_id=? AND type<>'task.l1-start-prompt' ORDER BY created_at DESC, rowid DESC LIMIT 10").all(id).reverse();
  const notices = db.prepare("SELECT id,node_id nodeId,variant kind,title summary,body,level,created_at createdAt FROM task_requests WHERE task_id=? AND kind='notice' AND variant IN ('notify','escalate') ORDER BY created_at DESC LIMIT 8").all(id);
  const consults = db.prepare(`${CONSULT_SELECT} AND c.task_id=? ORDER BY c.created_at DESC LIMIT 10`).all(id).map(({ taskId: _tid, ...r }) => r);
  const graphOf = db.prepare("SELECT version FROM graph_versions WHERE id=?").get(t.graph_version_id), latest = db.prepare("SELECT id, version FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(t.graph_id);
  const agentIds = [...new Set([t.l1_agent_id, ...nodes.map((n) => n.assigneeAgentId), ...instances.map((i) => i.agentId)].filter(Boolean))];
  const agents = agentIds.length ? db.prepare(`SELECT id,name,display_name displayName,kind FROM agents WHERE id IN (${agentIds.map(() => "?").join(",")})`).all(...agentIds) : [];
  const st = statusOf(t.status), marks = attentionSets(db, id);
  return {
    scope: "task",
    taskId: id,
    instances,
    agents,
    serverTime,
    tasks: [{
      id: t.id,
      displayId: padDisplayId(t.display_id),
      title: t.title,
      description: t.description,
      status: st,
      statusReason: t.status_reason,
      pausePhase: pausePhaseOf(st, nodes),
      outcome: t.outcome,
      attention: attentionList(nodes, id, marks),
      priority: t.priority,
      cycle: t.cycle,
      module: t.module,
      revision: t.revision,
      note: parseTaskNote(t.note),
      tempDir: t.temp_dir,
      graphVersionId: t.graph_version_id,
      graphName: graphOf?.name || null,
      graphVersion: graphOf?.version ?? null,
      latestVersionId: latest?.id ?? null,
      latestVersion: latest?.version ?? null,
      nodes,
      edges,
      events,
      notices,
      consults,
      diagnostics: nodeDiagnostics(db, id),
      l1SessionId: t.l1_session_id || null,
      runningAgents: instances.filter((i) => (i.status === "running" || i.status === "idle") && i.sessionId).length
    }]
  };
}
function resolveTaskRef(db, ref) {
  const want = String(ref || "").trim();
  if (!want) return null;
  const byId = table(db, "tasks").byId(want);
  if (byId) return byId;
  const m = /^T(\d+)$/i.exec(want);
  const aliases = m ? [.../* @__PURE__ */ new Set([want, `T${m[1].padStart(3, "0")}`, `T${m[1].slice(-2).padStart(2, "0")}`, `T${String(Number(m[1]))}`])] : [want];
  for (const a of aliases) {
    const hit = table(db, "tasks").findOne("UPPER(display_id)=UPPER(?) ORDER BY created_at DESC LIMIT 1", a);
    if (hit) return hit;
  }
  return null;
}
function insertArtifact(db, { taskId, nodeId = null, kind = "evidence", title = "", value, agentInstanceId = null }) {
  const id = randomUUID();
  insertRow(db, "task_artifacts", { id, task_id: taskId, node_id: nodeId, kind: String(kind || "evidence").slice(0, 64), title: String(title || "").slice(0, 200), value: String(value).slice(0, 2e5), created_by_session_id: agentInstanceId });
  return id;
}
const edgeIterationsOf = (tx, taskId, nodeId) => tx.prepare("SELECT max(current_iterations) m FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.m ?? 0;
const maxRunIterationOf = (tx, nodeId) => Number(tx.prepare("SELECT COALESCE(MAX(iteration), 0) n FROM node_runs WHERE node_id=?").get(nodeId)?.n || 0);
const reworkSumOf = (tx, taskId, nodeId) => Number(tx.prepare("SELECT COALESCE(SUM(current_iterations), 0) n FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.n || 0);
const flowSourceStatuses = (tx, taskId, nodeId) => tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(taskId, nodeId);
const flowTargetsOf = (tx, taskId, nodeId) => tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(taskId, nodeId);
const closeAllTaskSessionsKeep = (tx, now, taskId) => tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=COALESCE(closed_at, ?) WHERE task_id=? AND status IN ('planned','running','idle')").run(now, taskId);
const l1SessionIdJoined = (db, taskId) => db.prepare("SELECT ai.session_id FROM agent_sessions ai JOIN tasks t ON t.l1_session_id=ai.id WHERE t.id=?").get(taskId)?.session_id ?? null;
const reopenTaskSessions = (tx, taskId) => tx.prepare("UPDATE agent_sessions SET status=CASE WHEN session_id IS NULL THEN 'planned' ELSE 'idle' END, closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
const incEdgeIteration = (tx, edgeId) => tx.prepare("UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?").run(edgeId);
const nodesWithAssigneeName = (db, taskId, nodeId) => db.prepare(`SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ${nodeId ? "AND n.id=?" : ""} ORDER BY n.display_id`).all(...nodeId ? [taskId, nodeId] : [taskId]);
const sessionRowsOfTask = (db, versionId, taskId) => db.prepare(`SELECT ai.session_key sessionKey, gs.name sessionName, ai.role kind, ai.agent_id agentId, COALESCE(NULLIF(a.display_name,''), a.name) agentName, ai.runtime_name runtimeName, ai.model
     FROM agent_sessions ai
     LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=? AND gs.key=ai.session_key
     LEFT JOIN agents a ON a.id=ai.agent_id
     WHERE ai.task_id=?
     ORDER BY (ai.role='L1') DESC, ai.seq, ai.spawned_at`).all(versionId, taskId);
const l1SlugRowOf = (tx, l1AgentId) => tx.prepare(`SELECT ${agentSlugExpr("agents")} n FROM agents a WHERE a.id=?`).get(l1AgentId)?.n || null;
const assignmentSlugRows = (tx, versionId) => tx.prepare(`SELECT na.*, ${agentSlugExpr("agents", "ag")} slug
    FROM node_assignments na LEFT JOIN agents ag ON ag.id=na.agent_id WHERE na.graph_version_id=? ORDER BY na.created_at, na.node_key`).all(versionId);
const recentActiveTasks = (db) => table(db, "tasks").findAll("status IN ('running','paused') ORDER BY created_at DESC LIMIT 10").map((r) => ({ displayId: r.display_id, title: r.title }));
const taskArtifactRows = (db, taskId) => table(db, "task_artifacts").findAll("task_id=? ORDER BY created_at DESC LIMIT 10", taskId).map((r) => ({ id: r.id, kind: r.kind, title: r.title, createdAt: r.created_at }));
const artifactListRows = (db, taskId, limit) => table(db, "task_artifacts").findAll("task_id=? ORDER BY created_at DESC LIMIT ?", taskId, limit).map((r) => ({ id: r.id, nodeId: r.node_id, kind: r.kind, title: r.title, value: r.value, createdAt: r.created_at }));
const TIMELINE_UNION = `(
  SELECT 'r' src, r.id, r.created_at at,
    CASE WHEN r.kind='notice' AND (r.actor_runtime_session_id='engine' OR r.variant='escalate' OR r.level IN ('warn','error')) THEN 'warn' ELSE r.kind END kind,
    NULL part, r.node_id nodeId, n.name nodeName, r.title, r.body, r.level, r.variant, r.status, r.reply_text replyText, r.replied_at repliedAt, r.answered_by_session answeredBy,
    r.options_json optionsJson, r.multi, r.batch_id batchId, r.seq, r.timeout_at timeoutAt, NULL type, NULL note, NULL actorKind, NULL evidence, NULL verdict, NULL verdictText, NULL targetVerdictNodeName,
    r.actor_agent_id actorAgentId, COALESCE(NULLIF(a.display_name,''),a.name) actorName, a.avatar_seed actorSeed, a.avatar_color actorColor, r.actor_runtime_session_id actorSession,
    ta.name targetNodeName, COALESCE(NULLIF(ta2.display_name,''),ta2.name) targetAgentName, r.target_runtime_session_id targetSessionId,
    CASE WHEN n.status='blocked' AND n.blocked_reason='human' THEN 1 ELSE 0 END waitingHuman
  FROM task_requests r LEFT JOIN nodes n ON n.id=r.node_id
  LEFT JOIN agent_sessions ai ON ai.id=r.actor_session_id LEFT JOIN agents a ON a.id=COALESCE(r.actor_agent_id, ai.agent_id)
  LEFT JOIN nodes ta ON ta.id=r.target_node_id LEFT JOIN agents ta2 ON ta2.id=r.target_agent_id
  WHERE r.task_id=?
  UNION ALL
  SELECT 'e' src, e.id, e.created_at at,
    CASE WHEN (e.type IN ('node.complete','node.collab-wait') AND e.actor_kind='agent' AND COALESCE(json_extract(e.payload_json,'$.evidence'),'')<>'')
           OR e.type IN ('node.complete','task.rework','task.terminate','node.collab-feedback') AND e.actor_kind='human' THEN 'verdict' ELSE 'system' END kind,
    CASE WHEN (e.type IN ('node.complete','node.collab-wait') AND e.actor_kind='agent' AND COALESCE(json_extract(e.payload_json,'$.evidence'),'')<>'') THEN 'delivery' ELSE 'verdict' END part,
    e.node_id nodeId, n.name nodeName, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL optionsJson, NULL, NULL, NULL, NULL, e.type, e.note, e.actor_kind actorKind, json_extract(e.payload_json,'$.evidence') evidence,
    CASE WHEN e.type='node.collab-feedback' THEN 'feedback' WHEN e.type='task.rework' THEN 'rework' WHEN e.type='task.terminate' THEN 'abort' ELSE 'approve' END verdict,
    COALESCE(json_extract(e.payload_json,'$.feedback'), json_extract(e.payload_json,'$.reason'), '') verdictText, tvn.name targetVerdictNodeName,
    e.actor_agent_id actorAgentId, COALESCE(NULLIF(a.display_name,''),a.name) actorName, a.avatar_seed actorSeed, a.avatar_color actorColor, e.actor_session actorSession,
    NULL, NULL, NULL,
    CASE WHEN n.status='blocked' AND n.blocked_reason='human' THEN 1 ELSE 0 END waitingHuman
  FROM task_events e LEFT JOIN nodes n ON n.id=e.node_id LEFT JOIN agents a ON a.id=COALESCE(e.actor_agent_id, (SELECT aes.agent_id FROM agent_sessions aes WHERE aes.session_id=e.actor_session AND e.actor_session IS NOT NULL LIMIT 1))
  LEFT JOIN nodes tvn ON tvn.id=json_extract(e.payload_json,'$.nodeId') AND e.type='task.rework'
  WHERE e.task_id=? AND e.type<>'task.l1-start-prompt'
)`;
const TIMELINE_KINDS = ["notice", "ask", "consult", "warn", "verdict", "system"];
const camel = (r) => {
  const o = {};
  for (const [k, v] of Object.entries(r)) if (v !== null || k !== "src") o[k] = v;
  return o;
};
function listTaskTimeline(db, taskId, p = {}) {
  const limit = Math.min(200, Math.max(1, Number(p.limit) || 50)), kind = TIMELINE_KINDS.includes(p.kind) ? String(p.kind) : null;
  const where = [], params = [taskId, taskId];
  if (kind) {
    where.push(kind === "notice" ? "kind IN ('notice','warn')" : "kind=?");
    if (kind !== "notice") params.push(kind);
  }
  let cursor = null;
  const m = /^(\d{1,15})\.(.+)$/.exec(String(p.cursor || ""));
  if (m) {
    cursor = { at: Number(m[1]), id: m[2] };
    where.push("(at<? OR (at=? AND id<?))");
    params.push(cursor.at, cursor.at, cursor.id);
  } else if (p.cursor != null || Object.prototype.hasOwnProperty.call(p, "cursor")) where.push("0=1");
  params.push(limit + 1);
  const rows = db.prepare(`SELECT * FROM ${TIMELINE_UNION} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY at DESC, id DESC LIMIT ?`).all(...params);
  const hasMore = rows.length > limit, page = (hasMore ? rows.slice(0, limit) : rows).reverse().map(camel);
  return { items: page, hasMore, nextCursor: hasMore && page.length ? `${page[0].at}.${page[0].id}` : null, kind };
}
function timelineCounts(db, taskId) {
  const out = { all: 0, notice: 0, ask: 0, consult: 0, warn: 0, verdict: 0, system: 0 };
  for (const r of db.prepare(`SELECT kind, count(*) n FROM ${TIMELINE_UNION} GROUP BY kind`).all(taskId, taskId)) {
    const k = String(r.kind);
    out[k] = Number(r.n);
    if (k === "warn") out.notice += Number(r.n);
    out.all += Number(r.n);
  }
  return out;
}
export {
  artifactListRows,
  assignmentSlugRows,
  closeAllTaskSessionsKeep,
  edgeIterationsOf,
  flowSourceStatuses,
  flowTargetsOf,
  getTaskById,
  incEdgeIteration,
  insertArtifact,
  l1SessionIdJoined,
  l1SlugRowOf,
  listTaskTimeline,
  loadScopedTaskState,
  loadWorkspaceSnapshot,
  maxRunIterationOf,
  nodeDiagnostics,
  nodesWithAssigneeName,
  padDisplayId,
  parseTaskNote,
  recentActiveTasks,
  reopenTaskSessions,
  resolveTaskRef,
  reworkSumOf,
  sessionRowsOfTask,
  statusOf,
  taskArtifactRows,
  timelineCounts
};
