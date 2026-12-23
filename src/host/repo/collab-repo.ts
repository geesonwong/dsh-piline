// Collaboration (asks / consults / notices / events), settings KV and tool audit data access.
import { SqlDb, SqlRow } from './sql-types.js';
import { randomUUID } from 'node:crypto';
import { insertRow, table } from '../core/db.js';
import { normalizeActorKind } from './session-repo.js';

export type RequestKind = 'notice' | 'ask' | 'consult';
/* v33（T019）：通知 / 提问 / 互问共用请求表 task_requests，kind 区分；这里把单表底座限定到一种类型，调用方的 where 条件不用每处重复 kind。 */
export function requestsOf(db: SqlDb, kind: RequestKind) {
  /* where 里可带 ORDER BY / LIMIT，所以不加括号：调用方的条件不得出现顶层 OR。 */
  const base = table(db, 'task_requests'), scoped = (where = '1=1') => `kind='${kind}' AND ${where}`;
  return {
    ...base,
    findOne: (where = '1=1', ...p: unknown[]) => base.findOne(scoped(where), ...p),
    findAll: (where = '1=1', ...p: unknown[]) => base.findAll(scoped(where), ...p),
    exists: (where = '1=1', ...p: unknown[]) => base.exists(scoped(where), ...p),
    count: (where = '1=1', ...p: unknown[]) => base.count(scoped(where), ...p),
    patchWhere: (where: string, fields: SqlRow, ...p: unknown[]) => base.patchWhere(scoped(where), fields, ...p),
  };
}

const putRow = (tx: SqlDb, tableName: string, row: Record<string, any>) => { const id = randomUUID(); insertRow(tx, tableName, { id, ...row }); return id; };
/* v0.4.0 M4：actor_session_id 指向 agent_sessions(id)（会话行）；actor_runtime_session_id 存 DSH 会话 id 字符串。 */
const actorMeta = (tx: SqlDb, p: SqlRow) => ({
  kind: p.kind, recipient_kind: p.kind === 'consult' ? 'agent' : 'human',
  root_session_id: rootSessionOfTask(tx, p.taskId), task_id: p.taskId ?? null, node_id: p.nodeId ?? null,
  actor_agent_id: p.actorAgentId || agentIdOfInstance(tx, p.actorInstanceId),
  actor_session_id: p.actorInstanceId || null, actor_runtime_session_id: p.actorSessionId ? String(p.actorSessionId) : null,
});

export const rootSessionOfTask = (tx: SqlDb, taskId: SqlRow): string => (taskId ? table(tx, 'tasks').byId(taskId)?.root_session_id : null) || 'piline';
export const agentIdOfInstance = (tx: SqlDb, id: SqlRow): string | null => (id ? (table(tx, 'agent_sessions').byId(id)?.agent_id || null) : null);
export const sessionIdOfInstance = (tx: SqlDb, id: SqlRow): string | null => (id ? (table(tx, 'agent_sessions').byId(id)?.session_id || null) : null);
export const l1SessionOf = (db: SqlDb, taskId: string): string | null => {
  const t = table(db, 'tasks').byId(taskId);
  const direct = t?.l1_session_id ? table(db, 'agent_sessions').byId(t.l1_session_id)?.session_id : null;
  if (direct) return direct;
  return db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND session_id IS NOT NULL ORDER BY spawned_at, seq LIMIT 1").get(taskId)?.session_id || null;
};

export const insertHumanAsk = (tx: SqlDb, p: SqlRow) => putRow(tx, 'task_requests', {
  ...actorMeta(tx, { ...p, kind: 'ask' }), title: String(p.question || '').slice(0, 2000),
  body: String(p.detail || '').slice(0, 2000),
  options_json: JSON.stringify(Array.isArray(p.options) ? p.options : []).slice(0, 8000),
  multi: p.multi ? 1 : 0, batch_id: String(p.batchId || ''), seq: Number(p.seq) || 0,
  status: p.status || 'pending', timeout_at: p.timeoutAt ?? null,
});

export const insertTaskNotice = (tx: SqlDb, p: SqlRow) => putRow(tx, 'task_requests', {
  ...actorMeta(tx, { ...p, kind: 'notice' }), variant: ['notify', 'escalate', 'report'].includes(p.kind) ? p.kind : 'notify',
  level: ['info', 'warn', 'error'].includes(p.level) ? p.level : 'info', status: 'none',
  title: String(p.title || '').slice(0, 2000), body: String(p.body || '').slice(0, 4000),
});

export const insertTaskEvent = (tx: SqlDb, p: SqlRow) => putRow(tx, 'task_events', {
  task_id: p.taskId ?? null, seq: 0, node_id: p.nodeId ?? null, subject_kind: String(p.subject || (p.nodeId ? 'node' : 'task')),
  type: String(p.type), from_status: p.from ?? null, to_status: p.to ?? null, note: String(p.note ?? ''),
  actor_session: p.actorSession ? String(p.actorSession) : null, actor_kind: normalizeActorKind(p.actorKind), payload_json: JSON.stringify(p.payload ?? {}),
});

export const insertConsult = (tx: SqlDb, p: SqlRow) => putRow(tx, 'task_requests', {
  kind: 'consult', recipient_kind: 'agent', status: p.status || 'pending',
  root_session_id: p.rootSessionId || 'piline', task_id: p.taskId, node_id: p.fromNodeId ?? null,
  actor_agent_id: p.fromAgentId ?? null, actor_session_id: p.fromInstanceId ?? null, actor_runtime_session_id: p.fromSessionId ?? null,
  target_node_id: p.targetNodeId, target_agent_id: p.targetAgentId ?? null, target_session_id: p.targetInstanceId ?? null,
  target_runtime_session_id: p.targetSessionId ?? null, title: String(p.title || '').trim().slice(0, 2000), body: p.question,
});

export const listConsultsForActor = (db: SqlDb, actorInstanceId: string, sessionId: string, messageId?: string) => db.prepare(
  `SELECT c.id,c.task_id taskId,c.body question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,c.target_runtime_session_id targetSessionId,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply,c.replied_at replyAt
   FROM task_requests c LEFT JOIN nodes fn ON fn.id=c.node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id
   WHERE c.kind='consult' AND (c.actor_session_id=? OR c.target_runtime_session_id=?) ${messageId ? 'AND c.id=?' : ''} ORDER BY c.created_at DESC LIMIT 50`,
).all(...(messageId ? [actorInstanceId, sessionId, String(messageId)] : [actorInstanceId, sessionId]));

export const askBatchLabels = (db: SqlDb, taskId: SqlRow) => db.prepare("SELECT batch_id, MIN(created_at) firstAt FROM task_requests WHERE kind='ask' AND task_id=? AND batch_id<>'' GROUP BY batch_id ORDER BY firstAt, MIN(rowid)").all(taskId);
export const askTaskBatchIds = (db: SqlDb, taskId: SqlRow) => db.prepare("SELECT DISTINCT batch_id FROM task_requests WHERE kind='ask' AND task_id=? AND batch_id<>''").all(taskId).map((r: SqlRow) => r.batch_id);

export function getSetting(db: SqlDb, tableName: 'workspace_settings' | 'global_settings', key: string): string {
  try { const row = db?.prepare?.(`SELECT value FROM ${tableName} WHERE key=?`).get(key); return typeof row?.value === 'string' ? row.value : ''; } catch { return ''; }
}
export const setSetting = (db: SqlDb, tableName: 'workspace_settings' | 'global_settings', key: string, value: string) =>
  db.prepare(`INSERT OR REPLACE INTO ${tableName} (key,value,updated_at) VALUES (?,?,?)`).run(key, value, Date.now());
export const deleteSetting = (db: SqlDb, tableName: 'workspace_settings' | 'global_settings', key: string) =>
  db.prepare(`DELETE FROM ${tableName} WHERE key=?`).run(key);
export const settingsWithPrefix = (db: SqlDb, tableName: 'workspace_settings' | 'global_settings', prefix: string): Array<[string, string]> =>
  table(db, tableName).findAll('key LIKE ?', `${prefix}%`).map((r: SqlRow) => [String(r.key).slice(prefix.length), String(r.value ?? '')]);

/* 按 Agent 记住上次选的模型 / 思考强度：存 workspace_settings（键值表，无需迁移）。空串＝清除记忆。 */
export const CHAT_MODEL_KEY_PREFIX = 'agent_chat_model.';
export const CHAT_EFFORT_KEY_PREFIX = 'agent_chat_effort.';
export const chatModelKey = (ref: string) => `${CHAT_MODEL_KEY_PREFIX}${ref}`;
export const chatEffortKey = (ref: string) => `${CHAT_EFFORT_KEY_PREFIX}${ref}`;
export const chatModelOf = (wctx: { db: SqlDb }, ref: string): string => getSetting(wctx.db, 'workspace_settings', chatModelKey(ref));
export const chatModelsOf = (wctx: { db: SqlDb }): Record<string, string> => Object.fromEntries(settingsWithPrefix(wctx.db, 'workspace_settings', CHAT_MODEL_KEY_PREFIX));
export const rememberChatModel = (tx: SqlDb, ref: string, model: string) =>
  model ? setSetting(tx, 'workspace_settings', chatModelKey(ref), model) : deleteSetting(tx, 'workspace_settings', chatModelKey(ref));
export const chatEffortOf = (wctx: { db: SqlDb }, ref: string): string => getSetting(wctx.db, 'workspace_settings', chatEffortKey(ref));
export const chatEffortsOf = (wctx: { db: SqlDb }): Record<string, string> => Object.fromEntries(settingsWithPrefix(wctx.db, 'workspace_settings', CHAT_EFFORT_KEY_PREFIX));
export const rememberChatEffort = (tx: SqlDb, ref: string, effort: string) =>
  effort ? setSetting(tx, 'workspace_settings', chatEffortKey(ref), effort) : deleteSetting(tx, 'workspace_settings', chatEffortKey(ref));

/** v0.4.0 M4：把一条 DSH 会话绑定到合并后的 agent_sessions 行。
 *  优先按 agentInstanceId（会话行 id）定位；否则按 session_id；再否则按节点所属会话 / 任务的 L1 行寻找；
 *  都找不到且在任务内（role L1/L2 + taskId）时补一行临时会话行（session_key NULL 不占工作流会话键）。 */
export function upsertSessionBinding(tx: SqlDb, workspaceId: string, p: SqlRow): string | null {
  if (!p.sessionId) return null;
  const sid = String(p.sessionId), now = Date.now(), sessions = table(tx, 'agent_sessions');
  let row: SqlRow = null;
  if (p.agentInstanceId) row = sessions.byId(String(p.agentInstanceId)) || null;
  if (!row) row = sessions.findOne('session_id=?', sid) || null;
  if (!row && p.taskId && p.role === 'L1') row = sessions.findOne("task_id=? AND role='L1' ORDER BY spawned_at, seq LIMIT 1", String(p.taskId)) || null;
  if (row) {
    const role = p.role === 'L1' || p.role === 'L2' ? p.role : row.role;
    const parent = role === 'L1' ? null : (p.parentSessionId != null ? String(p.parentSessionId) : (row.parent_session_id ?? null));
    const taskId = p.taskId ?? row.task_id ?? null;
    sessions.patchWhere('id=?', {
      role, task_id: taskId, parent_session_id: parent, agent_id: p.agentId ?? row.agent_id, session_id: sid, status: 'running',
      last_active_at: now, closed_at: null, is_task_owner: role === 'L1' ? 1 : 0,
    }, row.id);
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
