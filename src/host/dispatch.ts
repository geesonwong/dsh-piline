// Dispatch outbox: one SQLite table + one sender loop. Business writes enqueue
// rows inside their own transaction; the loop claims due rows, delivers them
// through the injected DSH runtime (subagents.sendMessage), and settles
// state (pending -> sent, retry with backoff, dead after the attempt cap).
// At-least-once: a crash between claim and settle leaves the row pending, so
// delivery is retried; causal dedupe_key keeps one row per (event, target, cause).

const MAX_ATTEMPTS = Number(process.env.PILINE_DISPATCH_MAX_ATTEMPTS) > 0
  ? Number(process.env.PILINE_DISPATCH_MAX_ATTEMPTS) : 5;
const BASE_BACKOFF_MS = Number(process.env.PILINE_DISPATCH_BACKOFF_MS) > 0
  ? Number(process.env.PILINE_DISPATCH_BACKOFF_MS) : 2000;
const SEND_TIMEOUT_MS = Number(process.env.PILINE_DISPATCH_SEND_TIMEOUT_MS) > 0
  ? Number(process.env.PILINE_DISPATCH_SEND_TIMEOUT_MS) : 8000;
const BATCH = 10;

const ALLOWED_ACTOR_KINDS = new Set(['agent', 'human', 'l0', 'engine', 'system']);

export function normalizeActorKind(raw: any): string | null {
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  if (s === 'ui') return 'human';
  return ALLOWED_ACTOR_KINDS.has(s) ? s : null;
}

export function enqueueDispatch(tx: any, {
  taskId, nodeId = null, targetSessionId, targetRole, type, payload = {}, actorSession = null, causeId = null, now = Date.now(),
}: any = {}) {
  if (!taskId || !targetSessionId || !targetRole || !type) throw new Error('dispatch requires taskId/targetSessionId/targetRole/type');
  const cause = causeId !== undefined && causeId !== null && String(causeId).trim() !== '' ? String(causeId).trim() : null;
  const dedupeKey = cause
    ? `${taskId}:${nodeId || '-'}:${type}:${targetSessionId}:${cause}`
    : `${taskId}:${nodeId || '-'}:${type}:${targetSessionId}`;
  const info = tx.prepare(`INSERT OR IGNORE INTO dispatches
      (id,task_id,node_id,target_session_id,target_role,type,payload_json,actor_session,cause_id,dedupe_key,state,next_at,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?, 'pending', 0, ?, ?)`)
    .run(String(randomId()), String(taskId), nodeId, String(targetSessionId), String(targetRole),
      String(type), JSON.stringify(payload ?? {}), actorSession ? String(actorSession) : null, cause, dedupeKey, now, now);
  return info.changes === 1 ? 'enqueued' : 'duplicate';
}

function randomId() {
  return globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/* Increment tasks.revision and append the unified event row into task_events
   with monotonic (task_id, seq). */
export function recordRevision(tx: any, {
  taskId, eventType, payload = {}, nodeId = null, runId = null, subject = null,
  from = null, to = null, note = '', actorAgentId = null, actorAgentInstanceId = null,
  actorSession = null, actorKind = 'engine', now = Date.now(),
}: any = {}) {
  const row = tx.prepare('SELECT revision FROM tasks WHERE id=?').get(taskId);
  const revision = (row?.revision || 0) + 1;
  tx.prepare('UPDATE tasks SET revision=?, updated_at=? WHERE id=?').run(revision, now, taskId);
  const subjectKind = String(subject || (nodeId ? 'node' : 'task'));
  tx.prepare(`INSERT INTO task_events
      (id,task_id,seq,node_id,run_id,subject_kind,type,from_status,to_status,actor_agent_id,actor_agent_instance_id,actor_session,actor_kind,note,payload_json,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(
      randomId(),
      String(taskId),
      revision,
      nodeId ?? null,
      runId ?? null,
      subjectKind,
      String(eventType),
      from ?? null,
      to ?? null,
      actorAgentId ?? null,
      actorAgentInstanceId ?? null,
      actorSession ? String(actorSession) : null,
      normalizeActorKind(actorKind),
      String(note ?? ''),
      JSON.stringify(payload ?? {}),
      now,
    );
  return revision;
}

export function envelopeOf(row: any, taskRevision: number) {
  return {
    protocol: 'piline/1',
    dispatchId: row.id,
    type: row.type,
    taskId: row.task_id,
    nodeId: row.node_id,
    revision: taskRevision,
    actor: 'engine',
    target: { sessionId: row.target_session_id, role: row.target_role },
    payload: safeParse(row.payload_json),
    createdAt: row.created_at,
  };
}

function safeParse(text: any) {
  try { return JSON.parse(text || '{}'); } catch { return {}; }
}

/* One sweep over every open workspace store. Returns the number of dispatches
   that settled as sent. Without an injected runtime (tests, bare service) the
   sweep is a no-op so writes never block on delivery. */
export async function sweepOnce(service: any) {
  const runtime = service.runtime;
  const subagents = runtime?.subagents;
  if (!subagents || typeof subagents.sendMessage !== 'function') return 0;
  let sent = 0;
  for (const store of service.stores.values()) {
    const db = store.db;
    const due = db.prepare("SELECT * FROM dispatches WHERE state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT ?")
      .all(Date.now(), BATCH);
    for (const row of due) {
      const now = Date.now();
      db.prepare("UPDATE dispatches SET attempts=attempts+1, updated_at=? WHERE id=? AND state='pending'").run(now, row.id);
      const attempts = row.attempts + 1;
      const l0 = db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L0' ORDER BY bound_at LIMIT 1").get(row.task_id);
      const sender = l0 ? runtime.agents?.get?.(l0.session_id) : undefined;
      try {
        if (!sender) throw new Error(`L0 sender session ${l0?.session_id || '?'} is not live`);
        const task = db.prepare('SELECT revision FROM tasks WHERE id=?').get(row.task_id);
        const env = envelopeOf(row, task?.revision ?? 0);
        const label = env.payload?.nodeName ? `（${env.payload.nodeName}）` : '';
        const text = `[PiLine ${row.type}]${label} task=${row.task_id}${row.node_id ? ` node=${row.node_id}` : ''}\n${JSON.stringify(env)}`;
        await subagents.sendMessage(sender, row.target_session_id, [{ type: 'text', text }], {
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        });
        db.prepare("UPDATE dispatches SET state='sent', sent_at=?, last_error='', updated_at=? WHERE id=?").run(Date.now(), Date.now(), row.id);
        sent++;
      } catch (error: any) {
        const message = String(error?.message || error).slice(0, 400);
        if (attempts >= MAX_ATTEMPTS) {
          db.prepare("UPDATE dispatches SET state='dead', last_error=?, updated_at=? WHERE id=?").run(message, Date.now(), row.id);
        } else {
          db.prepare("UPDATE dispatches SET state='pending', next_at=?, last_error=?, updated_at=? WHERE id=?")
            .run(Date.now() + BASE_BACKOFF_MS * attempts, message, Date.now(), row.id);
        }
      }
    }
    if (due.length) service.noteChange();
  }
  return sent;
}

/* RP R2/R3: lazily expire pending asks whose deadline passed (host restarts
   leave them pending). Passes store.db explicitly so multi-workspace expiry
   always targets the owning workspace DB. */
export async function sweepExpiredAsks(service: any) {
  let expired = 0;
  for (const store of service.stores.values()) {
    const due = store.db.prepare("SELECT id FROM human_asks WHERE status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20")
      .all(Date.now());
    for (const { id } of due) {
      try { if (service.expireAsk(id, store.db)?.expired) expired += 1; }
      catch (error: any) { console.warn(`[piline] ask expiry sweep failed for ${id}: ${String(error?.message || error)}`); }
    }
  }
  return expired;
}

export function createDispatcher(service: any) {
  let timer: any = null;
  let sweeping = false;
  const intervalMs = () => Number(process.env.PILINE_DISPATCH_INTERVAL_MS) > 0
    ? Number(process.env.PILINE_DISPATCH_INTERVAL_MS) : 1500;
  const tick = async () => {
    if (sweeping) return;
    sweeping = true;
    try { await sweepExpiredAsks(service); } catch { /* keep the loop alive */ }
    try { await sweepOnce(service); } catch { /* keep the loop alive */ }
    finally { sweeping = false; }
  };
  return {
    start() {
      if (timer) return;
      timer = setInterval(tick, intervalMs());
      timer.unref?.();
    },
    stop() {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
    },
    sweep: tick,
  };
}
