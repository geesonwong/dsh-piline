import { table, withImmediateTx } from "./core/db.js";
import { requestsOf } from "./repo/collab-repo.js";
import { recordRevision } from "./repo/session-repo.js";
import { formatDispatchText } from "./domain/dispatch-message.js";
import { canOpenTopLevelL1, followupTopLevelSession, isTopLevelL1, liveAgentOfSession, promptTopLevelSession } from "./domain/l1-session.js";
import { blockReactivationFailure, recoverCrashedL2, sweepSpawnL2, sweepSupersededDiscoverySessions } from "./domain/l2-spawn.js";
const envPos = (k, def) => Number(process.env[k]) > 0 ? Number(process.env[k]) : def;
const MAX_ATTEMPTS = envPos("PILINE_DISPATCH_MAX_ATTEMPTS", 5), BASE_BACKOFF_MS = envPos("PILINE_DISPATCH_BACKOFF_MS", 2e3), SEND_TIMEOUT_MS = envPos("PILINE_DISPATCH_SEND_TIMEOUT_MS", 8e3);
const safeParse = (text) => {
  try {
    return JSON.parse(typeof text === "string" && text ? text : "{}");
  } catch {
    return {};
  }
};
const dispatchL1SessionIdOf = (db, taskId) => {
  const t = table(db, "tasks").byId(taskId);
  return t?.l1_session_id && table(db, "agent_sessions").byId(t.l1_session_id)?.session_id || null;
};
import { enqueueDispatch, normalizeActorKind, recordRevision as recordRevision2 } from "./repo/session-repo.js";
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
    const db = store.db, due = table(db, "dispatches").findAll("state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT 10", Date.now());
    for (const row of due) {
      table(db, "dispatches").patchWhere("id=? AND state='pending'", { attempts: row.attempts + 1, updated_at: Date.now() }, row.id);
      const attempts = row.attempts + 1;
      const mainSessionId = (store.workspace?.sessionIds || [])[0] || null;
      try {
        const taskRow = table(db, "tasks").byId(row.task_id);
        const env = envelopeOf(row, taskRow?.revision ?? 0);
        const text = formatDispatchText(env, taskRow);
        if (row.target_role === "L1" && isTopLevelL1(db, row.target_session_id) && canOpenTopLevelL1(runtime)) {
          const delivered = await followupTopLevelSession(runtime, row.target_session_id, text) === "followup";
          if (!delivered && !await promptTopLevelSession(runtime, row.target_session_id, text, AbortSignal.timeout(SEND_TIMEOUT_MS))) throw new Error("宿主未提供会话消息接口，无法投递给顶层 L1");
        } else {
          const l1 = dispatchL1SessionIdOf(db, row.task_id);
          let sender = l1 && String(l1) !== String(row.target_session_id) ? await liveAgentOfSession(runtime, l1) : void 0;
          if (!sender) sender = mainSessionId ? runtime.agents?.get?.(mainSessionId) : void 0;
          if (!sender) throw new Error(`no live sender for tree of session ${row.target_session_id} (L1 ${l1 || "?"} / L0 ${mainSessionId || "?"})`);
          if (!subagents?.sendMessage) throw new Error("subagent sendMessage unavailable");
          await subagents.sendMessage(sender, row.target_session_id, [{ type: "text", text }], { signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
        }
        const now = Date.now();
        table(db, "dispatches").patch(row.id, { state: "sent", sent_at: now, last_error: "", updated_at: now });
        sent++;
      } catch (error) {
        const msg = String(error?.message || error).slice(0, 400), now = Date.now();
        if (attempts >= MAX_ATTEMPTS) {
          table(db, "dispatches").patch(row.id, { state: "dead", last_error: msg, updated_at: now });
          if (row.target_role === "L1") try {
            withImmediateTx(db, (tx) => {
              if (table(tx, "task_events").exists("task_id=? AND type='owner.unavailable'", row.task_id)) return;
              recordRevision(tx, { taskId: row.task_id, nodeId: row.node_id || null, eventType: "owner.unavailable", note: `派活投递失败：${msg}`, payload: { reason: "dispatch-dead", dispatchId: row.id }, actorKind: "engine" });
            });
          } catch {
          }
          else if (row.target_role === "L2" && row.node_id && safeParse(row.payload_json).reactivate) {
            try {
              if (blockReactivationFailure(db, row.task_id, row.node_id, msg)) service.noteChange();
            } catch {
            }
          }
        } else table(db, "dispatches").patch(row.id, { state: "pending", next_at: now + BASE_BACKOFF_MS * attempts, last_error: msg, updated_at: now });
      }
    }
    if (due.length) service.noteChange();
  }
  return sent;
}
async function sweepExpiredAsks(service) {
  let expired = 0;
  for (const store of service.stores.values()) {
    for (const { id } of requestsOf(store.db, "ask").findAll("status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20", Date.now())) {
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
      if (sweepSupersededDiscoverySessions(service)) service.noteChange();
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
  recordRevision2 as recordRevision,
  sweepExpiredAsks,
  sweepOnce
};
