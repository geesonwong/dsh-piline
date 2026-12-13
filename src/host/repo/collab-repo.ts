// Orthogonal collaboration, session, event, settings, and audit repository.
import { randomUUID } from 'node:crypto';
import { insertRow } from '../core/db.js';
import { normalizeActorKind } from '../dispatch.js';

const putRow = (tx: any, table: string, row: Record<string, any>) => { const id = randomUUID(); insertRow(tx, table, { id, ...row }); return id; };
const actorMeta = (tx: any, p: any) => ({
  root_session_id: rootSessionOfTask(tx, p.taskId), task_id: p.taskId ?? null, node_id: p.nodeId ?? null,
  actor_agent_id: p.actorAgentId || agentIdOfInstance(tx, p.actorInstanceId),
  actor_agent_instance_id: p.actorInstanceId || null, actor_session_id: p.actorSessionId ? String(p.actorSessionId) : null,
});

export const rootSessionOfTask = (tx: any, taskId: any): string => (taskId ? tx.prepare('SELECT root_session_id FROM tasks WHERE id=?').get(taskId)?.root_session_id : null) || 'piline';
export const agentIdOfInstance = (tx: any, id: any): string | null => (id ? (tx.prepare('SELECT agent_id FROM agent_instances WHERE id=?').get(id)?.agent_id || null) : null);
export const sessionIdOfInstance = (tx: any, id: any): string | null => (id ? (tx.prepare('SELECT session_id FROM agent_instances WHERE id=?').get(id)?.session_id || null) : null);
export const l1SessionOf = (db: any, taskId: string): string | null =>
  db.prepare('SELECT ai.session_id FROM agent_instances ai JOIN tasks t ON t.l1_agent_instance_id=ai.id WHERE t.id=? AND ai.session_id IS NOT NULL').get(taskId)?.session_id
  || db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(taskId)?.session_id || null;

export const insertHumanAsk = (tx: any, p: any) => putRow(tx, 'human_asks', {
  ...actorMeta(tx, p), question: String(p.question || '').slice(0, 2000),
  detail: String(p.detail || '').slice(0, 2000),
  options_json: JSON.stringify(Array.isArray(p.options) ? p.options : []).slice(0, 8000),
  multi: p.multi ? 1 : 0, batch_id: String(p.batchId || ''), seq: Number(p.seq) || 0,
  status: p.status || 'pending', timeout_at: p.timeoutAt ?? null,
});

export const insertTaskNotice = (tx: any, p: any) => putRow(tx, 'task_notices', {
  ...actorMeta(tx, p), kind: ['notify', 'escalate', 'report'].includes(p.kind) ? p.kind : 'notify',
  level: ['info', 'warn', 'error'].includes(p.level) ? p.level : 'info',
  title: String(p.title || '').slice(0, 2000), body: String(p.body || '').slice(0, 4000),
});

export const insertTaskEvent = (tx: any, p: any) => putRow(tx, 'task_events', {
  task_id: p.taskId ?? null, seq: 0, node_id: p.nodeId ?? null, subject_kind: String(p.subject || (p.nodeId ? 'node' : 'task')),
  type: String(p.type), from_status: p.from ?? null, to_status: p.to ?? null, note: String(p.note ?? ''),
  actor_session: p.actorSession ? String(p.actorSession) : null, actor_kind: normalizeActorKind(p.actorKind), payload_json: JSON.stringify(p.payload ?? {}),
});

export const insertConsult = (tx: any, p: any) => putRow(tx, 'agent_consults', {
  root_session_id: p.rootSessionId || 'piline', task_id: p.taskId, from_node_id: p.fromNodeId ?? null,
  from_agent_id: p.fromAgentId ?? null, from_agent_instance_id: p.fromInstanceId ?? null, from_session_id: p.fromSessionId ?? null,
  target_node_id: p.targetNodeId, target_agent_id: p.targetAgentId ?? null, target_agent_instance_id: p.targetInstanceId ?? null,
  target_session_id: p.targetSessionId ?? null, question: p.question, status: p.status || 'pending',
});

export const listConsultsForActor = (db: any, actorInstanceId: string, sessionId: string, messageId?: string) => db.prepare(
  `SELECT c.id,c.task_id taskId,c.question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,c.target_session_id targetSessionId,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply,c.replied_at replyAt
   FROM agent_consults c LEFT JOIN nodes fn ON fn.id=c.from_node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id
   WHERE (c.from_agent_instance_id=? OR c.target_session_id=?) ${messageId ? 'AND c.id=?' : ''} ORDER BY c.created_at DESC LIMIT 50`,
).all(...(messageId ? [actorInstanceId, sessionId, String(messageId)] : [actorInstanceId, sessionId]));

export function getSetting(db: any, table: 'workspace_settings' | 'global_settings', key: string): string {
  try { const row = db?.prepare?.(`SELECT value FROM ${table} WHERE key=?`).get(key); return typeof row?.value === 'string' ? row.value : ''; } catch { return ''; }
}
export const setSetting = (db: any, table: 'workspace_settings' | 'global_settings', key: string, value: string) =>
  db.prepare(`INSERT OR REPLACE INTO ${table} (key,value,updated_at) VALUES (?,?,?)`).run(key, value, Date.now());
export const deleteSetting = (db: any, table: 'workspace_settings' | 'global_settings', key: string) =>
  db.prepare(`DELETE FROM ${table} WHERE key=?`).run(key);

export function upsertSessionBinding(tx: any, workspaceId: string, p: any): string | null {
  if (!p.sessionId) return null;
  const sid = String(p.sessionId), existing = tx.prepare('SELECT id FROM agent_sessions WHERE session_id=?').get(sid);
  if (existing) {
    tx.prepare(`UPDATE agent_sessions SET role=?, task_id=COALESCE(?, task_id), node_id=COALESCE(?, node_id), parent_session_id=COALESCE(?, parent_session_id), agent_id=COALESCE(?, agent_id), agent_instance_id=COALESCE(?, agent_instance_id), status='active', updated_at=? WHERE id=?`)
      .run(p.role, p.taskId ?? null, p.nodeId ?? null, p.parentSessionId ?? null, p.agentId ?? null, p.agentInstanceId ?? null, Date.now(), existing.id);
    return existing.id;
  }
  return putRow(tx, 'agent_sessions', {
    workspace_id: workspaceId, task_id: p.taskId ?? null, node_id: p.nodeId ?? null, role: p.role,
    session_id: sid, parent_session_id: p.parentSessionId ?? null, agent_id: p.agentId ?? null, agent_instance_id: p.agentInstanceId ?? null, status: 'active',
  });
}

export const insertToolAudit = (db: any, { sessionId = '', role = '', tool, args = {}, ok, error = '' }: any) => putRow(db, 'agent_tool_audit', {
  session_id: String(sessionId), role: String(role), tool: String(tool), args_json: JSON.stringify(args ?? {}).slice(0, 2000), ok: ok ? 1 : 0, error: String(error).slice(0, 400),
});
