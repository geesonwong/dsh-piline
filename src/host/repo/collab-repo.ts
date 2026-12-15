// Orthogonal collaboration, session, event, settings, and audit repository.
import { SqlDb, SqlRow } from './sql-types.js';
import { randomUUID } from 'node:crypto';
import { insertRow } from '../core/db.js';
import { normalizeActorKind } from './dispatch-repo.js';

const putRow = (tx: SqlDb, table: string, row: Record<string, any>) => { const id = randomUUID(); insertRow(tx, table, { id, ...row }); return id; };
/* v0.4.0 M4：actor_session_id 指向 agent_sessions(id)（会话行）；actor_runtime_session_id 存 DSH 会话 id 字符串。 */
const actorMeta = (tx: SqlDb, p: SqlRow) => ({
  root_session_id: rootSessionOfTask(tx, p.taskId), task_id: p.taskId ?? null, node_id: p.nodeId ?? null,
  actor_agent_id: p.actorAgentId || agentIdOfInstance(tx, p.actorInstanceId),
  actor_session_id: p.actorInstanceId || null, actor_runtime_session_id: p.actorSessionId ? String(p.actorSessionId) : null,
});

export const rootSessionOfTask = (tx: SqlDb, taskId: SqlRow): string => (taskId ? tx.prepare('SELECT root_session_id FROM tasks WHERE id=?').get(taskId)?.root_session_id : null) || 'piline';
export const agentIdOfInstance = (tx: SqlDb, id: SqlRow): string | null => (id ? (tx.prepare('SELECT agent_id FROM agent_sessions WHERE id=?').get(id)?.agent_id || null) : null);
export const sessionIdOfInstance = (tx: SqlDb, id: SqlRow): string | null => (id ? (tx.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(id)?.session_id || null) : null);
export const l1SessionOf = (db: SqlDb, taskId: string): string | null => {
  const t = db.prepare('SELECT l1_session_id FROM tasks WHERE id=?').get(taskId);
  const direct = t?.l1_session_id ? db.prepare('SELECT session_id FROM agent_sessions WHERE id=?').get(t.l1_session_id)?.session_id : null;
  if (direct) return direct;
  return db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND session_id IS NOT NULL ORDER BY spawned_at, seq LIMIT 1").get(taskId)?.session_id || null;
};

export const insertHumanAsk = (tx: SqlDb, p: SqlRow) => putRow(tx, 'human_asks', {
  ...actorMeta(tx, p), question: String(p.question || '').slice(0, 2000),
  detail: String(p.detail || '').slice(0, 2000),
  options_json: JSON.stringify(Array.isArray(p.options) ? p.options : []).slice(0, 8000),
  multi: p.multi ? 1 : 0, batch_id: String(p.batchId || ''), seq: Number(p.seq) || 0,
  status: p.status || 'pending', timeout_at: p.timeoutAt ?? null,
});

export const insertTaskNotice = (tx: SqlDb, p: SqlRow) => putRow(tx, 'task_notices', {
  ...actorMeta(tx, p), kind: ['notify', 'escalate', 'report'].includes(p.kind) ? p.kind : 'notify',
  level: ['info', 'warn', 'error'].includes(p.level) ? p.level : 'info',
  title: String(p.title || '').slice(0, 2000), body: String(p.body || '').slice(0, 4000),
});

export const insertTaskEvent = (tx: SqlDb, p: SqlRow) => putRow(tx, 'task_events', {
  task_id: p.taskId ?? null, seq: 0, node_id: p.nodeId ?? null, subject_kind: String(p.subject || (p.nodeId ? 'node' : 'task')),
  type: String(p.type), from_status: p.from ?? null, to_status: p.to ?? null, note: String(p.note ?? ''),
  actor_session: p.actorSession ? String(p.actorSession) : null, actor_kind: normalizeActorKind(p.actorKind), payload_json: JSON.stringify(p.payload ?? {}),
});

export const insertConsult = (tx: SqlDb, p: SqlRow) => putRow(tx, 'agent_consults', {
  root_session_id: p.rootSessionId || 'piline', task_id: p.taskId, from_node_id: p.fromNodeId ?? null,
  from_agent_id: p.fromAgentId ?? null, from_session_id: p.fromInstanceId ?? null, from_runtime_session_id: p.fromSessionId ?? null,
  target_node_id: p.targetNodeId, target_agent_id: p.targetAgentId ?? null, target_session_id: p.targetInstanceId ?? null,
  target_runtime_session_id: p.targetSessionId ?? null, question: p.question, status: p.status || 'pending',
});

export const listConsultsForActor = (db: SqlDb, actorInstanceId: string, sessionId: string, messageId?: string) => db.prepare(
  `SELECT c.id,c.task_id taskId,c.question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,c.target_runtime_session_id targetSessionId,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply,c.replied_at replyAt
   FROM agent_consults c LEFT JOIN nodes fn ON fn.id=c.from_node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id
   WHERE (c.from_session_id=? OR c.target_runtime_session_id=?) ${messageId ? 'AND c.id=?' : ''} ORDER BY c.created_at DESC LIMIT 50`,
).all(...(messageId ? [actorInstanceId, sessionId, String(messageId)] : [actorInstanceId, sessionId]));

export function getSetting(db: SqlDb, table: 'workspace_settings' | 'global_settings', key: string): string {
  try { const row = db?.prepare?.(`SELECT value FROM ${table} WHERE key=?`).get(key); return typeof row?.value === 'string' ? row.value : ''; } catch { return ''; }
}
export const setSetting = (db: SqlDb, table: 'workspace_settings' | 'global_settings', key: string, value: string) =>
  db.prepare(`INSERT OR REPLACE INTO ${table} (key,value,updated_at) VALUES (?,?,?)`).run(key, value, Date.now());
export const deleteSetting = (db: SqlDb, table: 'workspace_settings' | 'global_settings', key: string) =>
  db.prepare(`DELETE FROM ${table} WHERE key=?`).run(key);

/** v0.4.0 M4：把一条 DSH 会话绑定到合并后的 agent_sessions 行。
 *  优先按 agentInstanceId（会话行 id）定位；否则按 session_id；再否则按节点所属会话 / 任务的 L1 行寻找；
 *  都找不到且在任务内（role L1/L2 + taskId）时补一行临时会话行（session_key NULL 不占工作流会话键）。
 *  不再写 node_id / updated_at（会话不记环节；updated_at 由 last_active_at 取代）。 */
export function upsertSessionBinding(tx: SqlDb, workspaceId: string, p: SqlRow): string | null {
  if (!p.sessionId) return null;
  const sid = String(p.sessionId), now = Date.now();
  let row: SqlRow = null;
  if (p.agentInstanceId) row = tx.prepare('SELECT * FROM agent_sessions WHERE id=?').get(String(p.agentInstanceId)) || null;
  if (!row) row = tx.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(sid) || null;
  /* v0.4 M4：只按 session_id 或显式 agentInstanceId 合并到既有行；带 nodeId 但没给会话行时
     不抢占节点现有执行者的会话行，而是新建一条 ad-hoc 会话行（session_key NULL）。 */
  if (!row && p.taskId && p.role === 'L1') row = tx.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND role='L1' ORDER BY spawned_at, seq LIMIT 1").get(String(p.taskId)) || null;
  if (row) {
    const role = p.role === 'L1' || p.role === 'L2' ? p.role : row.role;
    const parent = role === 'L1' ? null : (p.parentSessionId != null ? String(p.parentSessionId) : (row.parent_session_id ?? null));
    const taskId = p.taskId ?? row.task_id ?? null;
    tx.prepare(`UPDATE agent_sessions SET role=?, task_id=?, parent_session_id=?, agent_id=COALESCE(?, agent_id), session_id=?, status=?, last_active_at=?, closed_at=NULL, is_task_owner=? WHERE id=?`)
      .run(role, taskId, parent, p.agentId ?? null, sid, 'running', now, role === 'L1' ? 1 : 0, row.id);
    return row.id;
  }
  const role = p.role === 'L1' ? 'L1' : (p.role === 'L2' ? 'L2' : null);
  const taskId = p.taskId ? String(p.taskId) : null;
  /* v28 的 CHECK 要求 L1/L2 行必有 task_id；无任务的裸绑定不再落表（调用方按 L0 处理）。 */
  if (!role || !taskId) return null;
  const id = randomUUID();
  insertRow(tx, 'agent_sessions', {
    id, workspace_id: workspaceId, task_id: taskId, session_key: null, role,
    parent_session_id: role === 'L1' ? null : (p.parentSessionId != null ? String(p.parentSessionId) : null),
    agent_id: p.agentId ?? null, session_id: sid, status: 'running', last_active_at: now,
    model: '', display_name: '', runtime_name: `session-${id}`, seq: 0,
    is_task_owner: role === 'L1' ? 1 : 0, spawned_at: now, closed_at: null,
  });
  return id;
}

export const insertToolAudit = (db: SqlDb, { sessionId = '', role = '', tool, args = {}, ok, error = '' }: SqlRow) => putRow(db, 'agent_tool_audit', {
  session_id: String(sessionId), role: String(role), tool: String(tool), args_json: JSON.stringify(args ?? {}).slice(0, 2000), ok: ok ? 1 : 0, error: String(error).slice(0, 400),
});
