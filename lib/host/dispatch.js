import { insertRow, withImmediateTx } from "./core/db.js";
import { formatDispatchText } from "./domain/dispatch-message.js";
import { canOpenTopLevelL1, followupTopLevelSession, isTopLevelL1, liveAgentOfSession, promptTopLevelSession } from "./domain/l1-session.js";
import { recoverCrashedL2, sweepSpawnL2 } from "./domain/l2-spawn.js";
const envPos = (k, def) => Number(process.env[k]) > 0 ? Number(process.env[k]) : def;
const MAX_ATTEMPTS = envPos("PILINE_DISPATCH_MAX_ATTEMPTS", 5), BASE_BACKOFF_MS = envPos("PILINE_DISPATCH_BACKOFF_MS", 2e3), SEND_TIMEOUT_MS = envPos("PILINE_DISPATCH_SEND_TIMEOUT_MS", 8e3);
const ALLOWED_ACTOR_KINDS = /* @__PURE__ */ new Set(["agent", "human", "l0", "engine", "system"]);
const randomId = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const safeParse = (text) => {
  try {
    return JSON.parse(text || "{}");
  } catch {
    return {};
  }
};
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
    actor_agent_instance_id: actorAgentInstanceId ?? null,
    actor_session: actorSession ? String(actorSession) : null,
    actor_kind: normalizeActorKind(actorKind),
    note: String(note ?? ""),
    payload_json: JSON.stringify(payload ?? {}),
    created_at: now
  });
  return revision;
}
const envelopeOf = (row, taskRevision) => ({
  protocol: "piline/1",
  dispatchId: row.id,
  type: row.type,
  taskId: row.task_id,
  nodeId: row.node_id,
  revision: taskRevision,
  actor: "engine",
  target: { sessionId: row.target_session_id, role: row.target_role },
  payload: safeParse(row.payload_json),
  createdAt: row.created_at
});
async function sweepOnce(service) {
  const runtime = service.runtime, subagents = runtime?.subagents;
  if (!subagents?.sendMessage && !canOpenTopLevelL1(runtime)) return 0;
  let sent = 0;
  for (const store of service.stores.values()) {
    const db = store.db, due = db.prepare("SELECT * FROM dispatches WHERE state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT 10").all(Date.now());
    for (const row of due) {
      db.prepare("UPDATE dispatches SET attempts=attempts+1, updated_at=? WHERE id=? AND state='pending'").run(Date.now(), row.id);
      const attempts = row.attempts + 1, l0 = db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L0' ORDER BY bound_at LIMIT 1").get(row.task_id);
      try {
        const taskRow = db.prepare("SELECT revision, display_id, title FROM tasks WHERE id=?").get(row.task_id);
        const env = envelopeOf(row, taskRow?.revision ?? 0);
        const text = formatDispatchText(env, taskRow);
        if (row.target_role === "L1" && isTopLevelL1(db, row.target_session_id) && canOpenTopLevelL1(runtime)) {
          const delivered = await followupTopLevelSession(runtime, row.target_session_id, text) === "followup";
          if (!delivered && !await promptTopLevelSession(runtime, row.target_session_id, text, AbortSignal.timeout(SEND_TIMEOUT_MS))) throw new Error("宿主未提供会话消息接口，无法投递给顶层 L1");
        } else {
          const l1 = db.prepare("SELECT ai.session_id FROM agent_instances ai JOIN tasks t ON t.l1_agent_instance_id=ai.id WHERE t.id=?").get(row.task_id)?.session_id || null;
          let sender = l1 && String(l1) !== String(row.target_session_id) ? await liveAgentOfSession(runtime, l1) : void 0;
          if (!sender) sender = l0 ? runtime.agents?.get?.(l0.session_id) : void 0;
          if (!sender) throw new Error(`no live sender for tree of session ${row.target_session_id} (L1 ${l1 || "?"} / L0 ${l0?.session_id || "?"})`);
          if (!subagents?.sendMessage) throw new Error("subagent sendMessage unavailable");
          await subagents.sendMessage(sender, row.target_session_id, [{ type: "text", text }], { signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
        }
        const now = Date.now();
        db.prepare("UPDATE dispatches SET state='sent', sent_at=?, last_error='', updated_at=? WHERE id=?").run(now, now, row.id);
        sent++;
      } catch (error) {
        const msg = String(error?.message || error).slice(0, 400), now = Date.now();
        if (attempts >= MAX_ATTEMPTS) {
          db.prepare("UPDATE dispatches SET state='dead', last_error=?, updated_at=? WHERE id=?").run(msg, now, row.id);
          if (row.target_role === "L1") try {
            withImmediateTx(db, (tx) => {
              if (tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='owner.unavailable' LIMIT 1").get(row.task_id)) return;
              recordRevision(tx, { taskId: row.task_id, nodeId: row.node_id || null, eventType: "owner.unavailable", note: `派活投递失败：${msg}`, payload: { reason: "dispatch-dead", dispatchId: row.id }, actorKind: "engine" });
            });
          } catch {
          }
        } else db.prepare("UPDATE dispatches SET state='pending', next_at=?, last_error=?, updated_at=? WHERE id=?").run(now + BASE_BACKOFF_MS * attempts, msg, now, row.id);
      }
    }
    if (due.length) service.noteChange();
  }
  return sent;
}
async function sweepExpiredAsks(service) {
  let expired = 0;
  for (const store of service.stores.values()) {
    for (const { id } of store.db.prepare("SELECT id FROM human_asks WHERE status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20").all(Date.now())) {
      try {
        if (service.expireAsk(id, store.db)?.expired) expired++;
      } catch (e) {
        console.warn(`[piline] ask expiry sweep failed for ${id}: ${String(e?.message || e)}`);
      }
    }
  }
  return expired;
}
function createDispatcher(service) {
  let timer = null, sweeping = false;
  const tick = async () => {
    if (sweeping) return;
    sweeping = true;
    try {
      await sweepExpiredAsks(service);
    } catch {
    }
    try {
      await sweepOnce(service);
    } catch {
    }
    try {
      if (recoverCrashedL2(service)) service.noteChange();
    } catch {
    }
    try {
      if (await sweepSpawnL2(service)) service.noteChange();
    } catch {
    } finally {
      sweeping = false;
    }
  };
  return { start() {
    if (!timer) {
      timer = setInterval(tick, envPos("PILINE_DISPATCH_INTERVAL_MS", 1500));
      timer.unref?.();
    }
  }, stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }, sweep: tick };
}
export {
  createDispatcher,
  enqueueDispatch,
  envelopeOf,
  normalizeActorKind,
  recordRevision,
  sweepExpiredAsks,
  sweepOnce
};
