// Agent sessions (L1/L2/solo) + dispatches outbox + L2 spawn/crash-recovery data access.
import { SqlDb, SqlRow } from './sql-types.js';
import { insertRow, table } from '../core/db.js';
import { SCOPE_TABLES } from './design-repo.js';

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
  table(tx, 'tasks').patch(taskId, { revision, updated_at: now });
  insertRow(tx, 'task_events', {
    id: randomId(), task_id: String(taskId), seq: revision, node_id: nodeId ?? null, run_id: runId ?? null, subject_kind: String(subject || (nodeId ? 'node' : 'task')),
    type: String(eventType), from_status: from ?? null, to_status: to ?? null, actor_agent_id: actorAgentId ?? null, actor_session_id: actorAgentInstanceId ?? null,
    actor_session: actorSession ? String(actorSession) : null, actor_kind: normalizeActorKind(actorKind), note: String(note ?? ''), payload_json: JSON.stringify(payload ?? {}), created_at: now,
  });
  return revision;
}

/* —— 会话树 / 运行态（跨表或聚合查询） —— */
export const activeNodeOfInstance = (db: SqlDb, taskId: SqlRow, instanceRowId: string) =>
  db.prepare("SELECT id FROM nodes WHERE task_id=? AND assignee_session_id=? ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 WHEN 'not_started' THEN 2 ELSE 3 END, updated_at DESC LIMIT 1").get(taskId, instanceRowId);
/* 真实宿主在 startActivation 返回前就触发 subagent/start，onSubagentStart 已为 childId 补了一行未绑定的「发现行」。
   这里把它的节点引用迁回预建实例并删掉该行，之后把 childId 写到实例行的 session_id 上才不会撞 UNIQUE(session_id)。 */
export const absorbDiscoveryRow = (tx: SqlDb, childId: string, instanceId: string, taskId: SqlRow, now: number) => {
  const row = table(tx, 'agent_sessions').findOne('session_id=? AND id<>?', childId, instanceId);
  if (!row) return null;
  table(tx, 'nodes').patchWhere('task_id=? AND assignee_session_id=?', { assignee_session_id: instanceId, updated_at: now }, taskId, row.id);
  table(tx, 'agent_sessions').delById(row.id);
  return String(row.id);
};
/* 「已被取代的运行时会话」：这个 childId 曾在本任务里接过活（派发过、绑定过或持有过租约），
   但现在没有任何带会话键的实例行承载它（实例已换绑到新会话）。 */
export const sessionKnownToTask = (db: SqlDb, taskId: SqlRow, sessionId: string) => Boolean(
  table(db, 'dispatches').exists('task_id=? AND target_session_id=?', taskId, sessionId)
  || db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(taskId, sessionId)
  || table(db, 'node_leases').exists('task_id=? AND session_id=?', taskId, sessionId));
/* 修复前已落库的孤儿发现行：L2、无会话键、无 Agent、没有节点指向它、最近一分钟无活动。 */
export const idleDiscoveryRows = (db: SqlDb, before: SqlRow) => db.prepare(`
  SELECT s.id, s.task_id, s.session_id FROM agent_sessions s
  WHERE s.role='L2' AND s.session_key IS NULL AND s.agent_id IS NULL AND s.session_id IS NOT NULL
    AND COALESCE(s.archived_at, 0) = 0 AND COALESCE(s.last_active_at, s.spawned_at) < ?
    AND NOT EXISTS (SELECT 1 FROM nodes n WHERE n.assignee_session_id = s.id)`).all(before);

/* —— L2 派生 / 崩溃恢复 —— */
export const l2SpawnCandidateRows = (db: SqlDb) => db.prepare(`
    SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.agent_id, ai.session_key, ai.runtime_name, ai.display_name, t.status task_status, t.status_reason task_status_reason
    FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
    JOIN tasks t ON t.id = n.task_id
    WHERE n.is_ready = 1 AND n.status = 'not_started' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
      AND t.status IN ('running','paused')
      AND ai.session_id IS NULL
      AND ai.id IS NOT t.l1_session_id
    ORDER BY n.updated_at ASC`).all();
export const respawnAfterPauseExists = (db: SqlDb, taskId: string, nodeId: string) =>
  Boolean(db.prepare("SELECT 1 FROM task_events r WHERE r.task_id=? AND r.node_id=? AND r.type='node.respawn' AND r.created_at >= COALESCE((SELECT MAX(p.created_at) FROM task_events p WHERE p.task_id=? AND p.type='task.pause'), 0) LIMIT 1").get(taskId, nodeId, taskId));
export const stuckL2Rows = (db: SqlDb) => db.prepare(`
      SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.session_id dead_session, t.status task_status, t.status_reason task_status_reason,
             ai.closed_at dead_closed_at, ai.last_active_at dead_active_at
      FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
      JOIN tasks t ON t.id = n.task_id
      WHERE n.status = 'running' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
        AND t.status IN ('running','paused')
        AND ai.status IN ('failed','closed')`).all();
export const respawnTryCount = (db: SqlDb, taskId: string, nodeId: string) =>
  Number(db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type='node.respawn'").get(taskId, nodeId)?.c || 0);
/* 同一运行时会话在本环节上被引擎「重新激活」的次数，以及最近一次重新激活所应对的崩溃时间（崩溃计数 = 重新激活次数 + 1）。 */
export const reactivateStats = (db: SqlDb, taskId: string, nodeId: string, sessionId: string) => {
  const r = db.prepare("SELECT count(*) c, COALESCE(MAX(created_at), 0) last_at, COALESCE(MAX(json_extract(payload_json,'$.crashedAt')), 0) last_crashed_at FROM task_events WHERE task_id=? AND node_id=? AND type='node.reactivate' AND json_extract(payload_json,'$.sessionId')=?").get(taskId, nodeId, sessionId) as SqlRow;
  return { count: Number(r?.c || 0), lastAt: Number(r?.last_at || 0), lastCrashedAt: Number(r?.last_crashed_at || 0) };
};

/* —— 直接对话（solo）会话 —— */
/** 同一 Agent 名下第几条直接对话（从 1 起），用于 session_key / runtime_name。 */
export const nextSoloSeq = (db: SqlDb, agentId: SqlRow, globalAgentId: SqlRow): number => Number(db.prepare("SELECT count(*) n FROM agent_sessions WHERE role='solo' AND ((? IS NOT NULL AND agent_id=?) OR (? IS NOT NULL AND global_agent_id=?))").get(agentId, agentId, globalAgentId, globalAgentId)?.n || 0) + 1;
/** 本工作区的直接对话会话列表（最新在前），供 Agent 页「最近对话」。
 *  Agent 显示名 / 头像：工作区 Agent 一次 JOIN 取到；共享 Agent 在另一个库，按 id 集合一次批量查。 */
export function listSoloChats(wctx: { db: SqlDb; globalDb: SqlDb }, limit = 100) {
  const rows = wctx.db.prepare(`
    SELECT s.id, s.session_id sessionId, s.agent_id agentId, s.global_agent_id globalAgentId, s.session_key sessionKey, s.status,
           s.model, s.display_name displayName, s.runtime_name runtimeName, s.last_active_at lastActiveAt, s.spawned_at spawnedAt, s.closed_at closedAt,
           s.archived_at archivedAt,
           COALESCE(NULLIF(a.display_name, ''), a.name) agentName, a.avatar_seed avatarSeed, a.avatar_color avatarColor
    FROM agent_sessions s LEFT JOIN agents a ON a.id = s.agent_id
    WHERE s.role = 'solo'
    ORDER BY COALESCE(s.last_active_at, s.spawned_at) DESC, s.spawned_at DESC LIMIT ?`).all(limit);
  const globalIds = [...new Set(rows.filter((r: SqlRow) => r.globalAgentId).map((r: SqlRow) => String(r.globalAgentId)))];
  const globalById = new Map<string, any>();
  if (globalIds.length) {
    for (const g of wctx.globalDb.prepare(`SELECT id, name, display_name, avatar_seed, avatar_color, deleted_at FROM global_agents WHERE id IN (${globalIds.map(() => '?').join(',')})`).all(...globalIds)) {
      globalById.set(String(g.id), { agentName: g.display_name || g.name, avatarSeed: g.avatar_seed, avatarColor: g.avatar_color, agentDeleted: g.deleted_at != null });
    }
  }
  return rows.map((r: SqlRow) => ({
    id: r.id, sessionId: r.sessionId, sessionKey: r.sessionKey, status: r.status, model: r.model, displayName: r.displayName, runtimeName: r.runtimeName,
    lastActiveAt: r.lastActiveAt, spawnedAt: r.spawnedAt, closedAt: r.closedAt, archivedAt: r.archivedAt ?? null,
    agentId: r.globalAgentId ? `shared:agent:${r.globalAgentId}` : r.agentId,
    agentRef: r.globalAgentId ? `shared:agent:${r.globalAgentId}` : r.agentId,
    scope: r.globalAgentId ? 'global' : 'workspace',
    agentName: r.globalAgentId ? (globalById.get(String(r.globalAgentId))?.agentName || String(r.globalAgentId)) : r.agentName,
    avatarSeed: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarSeed || null : r.avatarSeed,
    avatarColor: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarColor || null : r.avatarColor,
    agentGone: r.globalAgentId ? Boolean(globalById.get(String(r.globalAgentId))?.agentDeleted) : !r.agentName,
  }));
}
export const agentListRows = (db: SqlDb) => table(db, 'agents').findAll().map((a: SqlRow) => ({ id: a.id, name: a.name, displayName: a.display_name, role: a.role, avatarSeed: a.avatar_seed, avatarColor: a.avatar_color }));
export const taskIndexRows = (db: SqlDb) => table(db, 'tasks').findAll().map((t: SqlRow) => ({ id: t.id, displayId: t.display_id, title: t.title, status: t.status }));

export const activeNodePromptOf = (db: SqlDb, taskId: string, sessionId: string, sid: string) =>
  db.prepare("SELECT prompt FROM nodes WHERE task_id=? AND assignee_session_id=? AND node_role='normal' AND (status IN ('running','blocked') OR EXISTS (SELECT 1 FROM task_events e WHERE e.task_id=nodes.task_id AND e.node_id=nodes.id AND e.type='node.bind' AND json_extract(e.payload_json,'$.sessionId')=?)) ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END, updated_at DESC LIMIT 1").get(taskId, sessionId, sid);
export const runningAgentCountOf = (db: SqlDb, taskId: string) =>
  table(db, 'agent_sessions').count("task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL", String(taskId));
