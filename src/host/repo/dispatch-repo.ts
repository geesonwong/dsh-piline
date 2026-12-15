// Dispatch outbox row writers + task revision/event writer (repo layer: the only SQL home for outbox writes).
// 破环（T014 S1）：从 src/host/dispatch.ts 下沉，供 domain 与 repo 直接依赖，不再绕根模块成环。
import { SqlDb, SqlRow } from './sql-types.js';
import { insertRow } from '../core/db.js';

const ALLOWED_ACTOR_KINDS = new Set(['agent', 'human', 'l0', 'engine', 'system']);
const randomId = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function normalizeActorKind(raw: SqlRow): string | null {
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  return s === 'ui' ? 'human' : (ALLOWED_ACTOR_KINDS.has(s) ? s : null);
}
export function enqueueDispatch(tx: SqlDb, { taskId, nodeId = null, targetSessionId, targetRole, type, payload = {}, actorSession = null, causeId = null, now = Date.now() }: SqlRow = {}) {
  if (!taskId || !targetSessionId || !targetRole || !type) throw new Error('dispatch requires taskId/targetSessionId/targetRole/type');
  const cause = causeId != null && String(causeId).trim() !== '' ? String(causeId).trim() : null;
  const info = insertRow(tx, 'dispatches', {
    id: String(randomId()), task_id: String(taskId), node_id: nodeId, target_session_id: String(targetSessionId), target_role: String(targetRole),
    type: String(type), payload_json: JSON.stringify(payload ?? {}), actor_session: actorSession ? String(actorSession) : null, cause_id: cause,
    dedupe_key: `${taskId}:${nodeId || '-'}:${type}:${targetSessionId}${cause ? `:${cause}` : ''}`, state: 'pending', next_at: 0, created_at: now, updated_at: now,
  }, true);
  return info.changes === 1 ? 'enqueued' : 'duplicate';
}
export function recordRevision(tx: SqlDb, { taskId, eventType, payload = {}, nodeId = null, runId = null, subject = null, from = null, to = null, note = '', actorAgentId = null, actorAgentInstanceId = null, actorSession = null, actorKind = 'engine', now = Date.now() }: SqlRow = {}) {
  const revision = (tx.prepare('SELECT revision FROM tasks WHERE id=?').get(taskId)?.revision || 0) + 1;
  tx.prepare('UPDATE tasks SET revision=?, updated_at=? WHERE id=?').run(revision, now, taskId);
  insertRow(tx, 'task_events', {
    id: randomId(), task_id: String(taskId), seq: revision, node_id: nodeId ?? null, run_id: runId ?? null, subject_kind: String(subject || (nodeId ? 'node' : 'task')),
    type: String(eventType), from_status: from ?? null, to_status: to ?? null, actor_agent_id: actorAgentId ?? null, actor_session_id: actorAgentInstanceId ?? null,
    actor_session: actorSession ? String(actorSession) : null, actor_kind: normalizeActorKind(actorKind), note: String(note ?? ''), payload_json: JSON.stringify(payload ?? {}), created_at: now,
  });
  return revision;
}

// —— sweep 查询（T014 S2 从 dispatch.ts 收口；SQL 原样搬移，不改列清单/语义） ——
export const dispatchDueRows = (db: SqlDb, now: number) => db.prepare("SELECT * FROM dispatches WHERE state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT 10").all(now);
export const dispatchMarkAttempt = (db: SqlDb, now: number, id: string) => db.prepare("UPDATE dispatches SET attempts=attempts+1, updated_at=? WHERE id=? AND state='pending'").run(now, id);
export const dispatchTaskMetaOf = (db: SqlDb, taskId: string) => db.prepare('SELECT revision, display_id, title FROM tasks WHERE id=?').get(taskId);
export const dispatchL1SessionIdOf = (db: SqlDb, taskId: string) => db.prepare("SELECT s.session_id FROM agent_sessions s JOIN tasks t ON t.l1_session_id=s.id WHERE t.id=?").get(taskId)?.session_id || null;
export const dispatchMarkSent = (db: SqlDb, now: number, id: string) => db.prepare("UPDATE dispatches SET state='sent', sent_at=?, last_error='', updated_at=? WHERE id=?").run(now, now, id);
export const dispatchMarkDead = (db: SqlDb, msg: string, now: number, id: string) => db.prepare("UPDATE dispatches SET state='dead', last_error=?, updated_at=? WHERE id=?").run(msg, now, id);
export const ownerUnavailableExists = (tx: SqlDb, taskId: string) => !!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='owner.unavailable' LIMIT 1").get(taskId);
export const dispatchBackoff = (db: SqlDb, nextAt: number, msg: string, now: number, id: string) => db.prepare("UPDATE dispatches SET state='pending', next_at=?, last_error=?, updated_at=? WHERE id=?").run(nextAt, msg, now, id);
export const dueHumanAskIds = (db: SqlDb, now: number) => db.prepare("SELECT id FROM human_asks WHERE status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20").all(now);
