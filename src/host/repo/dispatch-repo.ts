// Dispatch outbox row writers + task revision/event writer (repo layer: the only SQL home for outbox writes).
// 破环（T014 S1）：从 src/host/dispatch.ts 下沉，供 domain 与 repo 直接依赖，不再绕根模块成环。
import { insertRow } from '../core/db.js';

const ALLOWED_ACTOR_KINDS = new Set(['agent', 'human', 'l0', 'engine', 'system']);
const randomId = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function normalizeActorKind(raw: any): string | null {
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  return s === 'ui' ? 'human' : (ALLOWED_ACTOR_KINDS.has(s) ? s : null);
}
export function enqueueDispatch(tx: any, { taskId, nodeId = null, targetSessionId, targetRole, type, payload = {}, actorSession = null, causeId = null, now = Date.now() }: any = {}) {
  if (!taskId || !targetSessionId || !targetRole || !type) throw new Error('dispatch requires taskId/targetSessionId/targetRole/type');
  const cause = causeId != null && String(causeId).trim() !== '' ? String(causeId).trim() : null;
  const info = insertRow(tx, 'dispatches', {
    id: String(randomId()), task_id: String(taskId), node_id: nodeId, target_session_id: String(targetSessionId), target_role: String(targetRole),
    type: String(type), payload_json: JSON.stringify(payload ?? {}), actor_session: actorSession ? String(actorSession) : null, cause_id: cause,
    dedupe_key: `${taskId}:${nodeId || '-'}:${type}:${targetSessionId}${cause ? `:${cause}` : ''}`, state: 'pending', next_at: 0, created_at: now, updated_at: now,
  }, true);
  return info.changes === 1 ? 'enqueued' : 'duplicate';
}
export function recordRevision(tx: any, { taskId, eventType, payload = {}, nodeId = null, runId = null, subject = null, from = null, to = null, note = '', actorAgentId = null, actorAgentInstanceId = null, actorSession = null, actorKind = 'engine', now = Date.now() }: any = {}) {
  const revision = (tx.prepare('SELECT revision FROM tasks WHERE id=?').get(taskId)?.revision || 0) + 1;
  tx.prepare('UPDATE tasks SET revision=?, updated_at=? WHERE id=?').run(revision, now, taskId);
  insertRow(tx, 'task_events', {
    id: randomId(), task_id: String(taskId), seq: revision, node_id: nodeId ?? null, run_id: runId ?? null, subject_kind: String(subject || (nodeId ? 'node' : 'task')),
    type: String(eventType), from_status: from ?? null, to_status: to ?? null, actor_agent_id: actorAgentId ?? null, actor_session_id: actorAgentInstanceId ?? null,
    actor_session: actorSession ? String(actorSession) : null, actor_kind: normalizeActorKind(actorKind), note: String(note ?? ''), payload_json: JSON.stringify(payload ?? {}), created_at: now,
  });
  return revision;
}
