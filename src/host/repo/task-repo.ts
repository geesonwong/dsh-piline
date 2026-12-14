// Task / Node / Edge / Run / Lease / Artifact repository with O(1) batch hydration.
import { randomUUID } from 'node:crypto';
import { parseStoredOptions } from '../../shared/ask-batch.js';
import { mustGet } from '../core/errors.js';
import { insertRow } from '../core/db.js';
import { deriveNodeDisplayStatus } from '../../shared/status.js';

export const statusOf = (s: string) => (({ not_started: 'todo', running: 'running', paused: 'paused', blocked: 'blocked', completed: 'done', terminated: 'terminated' } as any)[s] || s);

export function padDisplayId(d: any): string {
  const s = String(d || '').trim(), m = /^T(\d+)$/i.exec(s);
  return m ? `T${m[1].padStart(3, '0')}` : s;
}

export function parseTaskNote(raw: any): Record<string, string> {
  if (raw == null || raw === '') return {};
  if (typeof raw === 'object') return raw as Record<string, string>;
  try { const v = JSON.parse(String(raw)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}

const NODE_SELECT = `SELECT n.id,n.task_id taskId,n.display_id displayId,n.template_node_key templateKey,n.name,n.kind,n.node_role nodeRole,n.status,n.is_ready isReady,n.assignee_agent_id assigneeAgentId,n.assignee_agent_instance_id assigneeAgentInstanceId,n.blocked_reason blockedReason,n.layout_x x,n.layout_y y,n.updated_at updatedAt,ag.display_name assigneeName,ag.kind assigneeKind,ag.avatar_seed assigneeAvatarSeed,ag.avatar_color assigneeAvatarColor FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id`;
const NODE_ORDER = "ORDER BY CASE n.node_role WHEN 'start' THEN 0 WHEN 'end' THEN 3 ELSE 1 END, n.display_id";
const CONSULT_SELECT = `SELECT c.id,c.task_id taskId,c.question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,COALESCE(NULLIF(fa.display_name,''),fa.name,'Agent') fromName,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply FROM agent_consults c LEFT JOIN nodes fn ON fn.id=c.from_node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id LEFT JOIN agent_instances fi ON fi.id=c.from_agent_instance_id LEFT JOIN agents fa ON fa.id=COALESCE(c.from_agent_id, fi.agent_id)`;

function hydrateNode(n: any, sessByNode: Map<string, string>, instSess: Map<string, string>, task: any = null) {
  const st = statusOf(n.status), { taskId: _tid, ...rest } = n;
  const assigneeSessionId = n.assigneeKind === 'human' ? null : (sessByNode.get(n.id) || (st === 'running' && n.assigneeAgentInstanceId ? (instSess.get(n.assigneeAgentInstanceId) || null) : null));
  /* v0.4.0 M1：displayStatus 是派生显示态（含待确认 / 未执行 / 已暂停覆盖），原 status 字段保持给既有消费者。 */
  const displayStatus = deriveNodeDisplayStatus(n, task || { status: 'running' });
  return { ...rest, status: st, statusLabel: st, displayStatus, assigneeSessionId };
}

function groupCapped<T>(rows: any[], cap: number, mapFn?: (r: any) => T): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    if (!r.taskId) continue;
    let list = map.get(r.taskId);
    if (cap > 0 && list && list.length >= cap) continue;
    if (!list) { list = []; map.set(r.taskId, list); }
    const { taskId: _tid, ...rest } = r;
    list.push(mapFn ? mapFn(r) : (rest as T));
  }
  return map;
}

export function loadWorkspaceSnapshot(db: any) {
  const tasks = db.prepare(`SELECT t.id,t.display_id displayId,t.title,t.description,t.graph_id graphId,t.graph_version_id graphVersionId,t.l1_agent_id l1AgentId,t.status,t.status_reason statusReason,t.outcome,t.priority,t.cycle,t.module,t.temp_dir tempDir,t.revision,t.archived_at archivedAt,t.note,t.created_at createdAt,t.updated_at updatedAt,g.name graphName,gv.version graphVersion,ag.display_name ownerName FROM tasks t JOIN graphs g ON g.id=t.graph_id JOIN graph_versions gv ON gv.id=t.graph_version_id LEFT JOIN agents ag ON ag.id=t.l1_agent_id ORDER BY t.created_at DESC, t.display_id DESC`).all();
  const nodeRows = db.prepare(`${NODE_SELECT} ${NODE_ORDER}`).all();
  const edgeRows = db.prepare('SELECT id,task_id taskId,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges ORDER BY created_at').all();
  const instanceRows = db.prepare("SELECT ai.*, COALESCE(NULLIF(a.display_name,''),a.name) agentName, t.display_id taskDisplay, t.status taskStatus, gs.name sessionName FROM agent_instances ai JOIN agents a ON a.id=ai.agent_id LEFT JOIN tasks t ON t.id=ai.task_id LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=t.graph_version_id AND gs.key=ai.session_key ORDER BY ai.spawned_at DESC").all();
  const sessionRows = db.prepare('SELECT * FROM agent_sessions ORDER BY bound_at DESC').all();
  const leaseRows = db.prepare('SELECT * FROM node_leases').all();
  const consultRows = db.prepare(`${CONSULT_SELECT} ORDER BY c.created_at DESC`).all();
  const noticeRows = db.prepare("SELECT id,task_id taskId,node_id nodeId,title summary,body,level,created_at createdAt FROM task_notices WHERE kind IN ('notify','escalate') ORDER BY created_at DESC").all();
  const eventRows = db.prepare("SELECT id,task_id taskId,type,note,actor_kind actorKind,actor_session actorSession,created_at createdAt FROM task_events WHERE task_id IS NOT NULL AND type<>'task.l1-start-prompt' ORDER BY created_at DESC, rowid DESC").all();
  const askRows = db.prepare("SELECT a.id,a.task_id taskId,a.node_id nodeId,a.question title,a.detail,a.options_json optionsJson,a.multi,a.status,a.answer,a.created_at createdAt,a.timeout_at timeoutAt,a.batch_id batchId,a.seq,a.rowid rid,t.display_id taskDisplayId,COALESCE(NULLIF(ag.display_name,''),ag.name,NULLIF(ai.display_name,''),ai.runtime_name,'Agent') fromName,t.title taskTitle,n.name nodeName FROM human_asks a LEFT JOIN tasks t ON t.id=a.task_id LEFT JOIN nodes n ON n.id=a.node_id LEFT JOIN agent_instances ai ON ai.id=a.actor_agent_instance_id LEFT JOIN agents ag ON ag.id=COALESCE(a.actor_agent_id, ai.agent_id) WHERE a.status IN ('pending','expired') ORDER BY a.created_at DESC LIMIT 200").all();
  const settings = new Map<string, string>(db.prepare('SELECT key, value FROM workspace_settings').all().map((r: any) => [r.key, r.value]));
  /* v0.4.0 M3：关注标记来源集中批量查询（固定查询数，禁止逐任务 N+1）。 */
  const pendingAskTasks = new Set<string>(db.prepare("SELECT DISTINCT task_id FROM human_asks WHERE status='pending' AND task_id IS NOT NULL").all().map((r: any) => String(r.task_id)));
  const reworkLimitTasks = new Set<string>(db.prepare("SELECT DISTINCT e.task_id FROM task_events e JOIN nodes n ON n.id=e.node_id WHERE e.type='node.reject' AND json_extract(e.payload_json,'$.limitExceeded')=1 AND n.status='blocked'").all().map((r: any) => String(r.task_id)));
  const ownerUnavailableTasks = new Set<string>(db.prepare("SELECT DISTINCT task_id FROM task_events WHERE type='owner.unavailable' AND task_id IS NOT NULL").all().map((r: any) => String(r.task_id)));

  const latestSessByNode = new Map<string, string>(), instSess = new Map<string, string>(), runningCount = new Map<string, number>();
  for (const s of sessionRows) if (s.node_id && s.session_id && !latestSessByNode.has(s.node_id)) latestSessByNode.set(s.node_id, s.session_id);
  for (const ai of instanceRows) {
    if (ai.session_id) instSess.set(ai.id, ai.session_id);
    if (ai.task_id && ai.status === 'active' && ai.session_id) runningCount.set(ai.task_id, (runningCount.get(ai.task_id) || 0) + 1);
  }
  /* 节点显示态依赖所属任务状态（已关闭→未执行，暂停→已暂停覆盖），所以按任务延迟到组装时再 hydrate。 */
  const rawNodesByTask = groupCapped(nodeRows, 0, n => n);
  const edgesByTask = groupCapped(edgeRows, 0), consultsByTask = groupCapped(consultRows, 5), noticesByTask = groupCapped(noticeRows, 8), eventsByTask = groupCapped(eventRows, 5);
  const decisions = new Set(['node.complete', 'task.rework', 'task.terminate']);
  const decisionsByTask = groupCapped(eventRows.filter((e: any) => e.actorKind === 'human' && decisions.has(e.type)), 8, e => ({ type: e.type, note: e.note, createdAt: e.createdAt }));

  return {
    tasks: tasks.map((t: any) => {
      const gid = String(t.graphId), st = statusOf(t.status);
      const nodes = (rawNodesByTask.get(t.id) || []).map((n: any) => hydrateNode(n, latestSessByNode, instSess, t));
      /* v0.4.0 M2（D10）：暂停分两段显示——仍有环节在收尾（running）→ draining（收尾中），否则 paused（已暂停）。 */
      const pausePhase = st === 'paused' ? (nodes.some((n: any) => n.status === 'running') ? 'draining' : 'paused') : null;
      const attention: string[] = [];
      if (nodes.some((n: any) => n.displayStatus === 'awaiting')) attention.push('awaiting_confirm');
      if (nodes.some((n: any) => n.status === 'blocked' && n.blockedReason !== 'human')) attention.push('needs_handling');
      if (pendingAskTasks.has(String(t.id))) attention.push('ask_pending');
      if (reworkLimitTasks.has(String(t.id))) attention.push('rework_limit');
      if (ownerUnavailableTasks.has(String(t.id))) attention.push('owner_unavailable');
      return {
        ...t, graphId: gid.startsWith('clone:graph:') ? `shared:graph:${gid.slice('clone:graph:'.length)}` : t.graphId,
        note: parseTaskNote(t.note), status: st, statusLabel: st, displayId: padDisplayId(t.displayId), pausePhase, attention,
        nodes, edges: edgesByTask.get(t.id) || [], runningAgents: runningCount.get(t.id) || 0,
        consults: consultsByTask.get(t.id) || [], notices: noticesByTask.get(t.id) || [],
        events: (eventsByTask.get(t.id) || []).slice().reverse(), decisions: (decisionsByTask.get(t.id) || []).slice().reverse(),
      };
    }),
    instances: instanceRows.map((ai: any) => ({ id: ai.id, kind: ai.kind, runtimeName: ai.runtime_name, displayName: ai.display_name, status: ai.status, sessionId: ai.session_id, taskId: ai.task_id, agentId: ai.agent_id, isTaskOwner: ai.is_task_owner, agentName: ai.agentName, taskDisplay: ai.taskDisplay, sessionKey: ai.session_key ?? null, sessionName: ai.sessionName ?? null, model: ai.model || '' })),
    asks: withBatchLabels(askRows.map((m: any) => ({ ...m, batchId: m.batchId || m.id, question: m.title, options: parseStoredOptions(m.optionsJson), multi: !!m.multi })), batchOrderOf(db)),
    settings, raw: { tasks, nodes: nodeRows, instances: instanceRows, sessions: sessionRows, leases: leaseRows },
  };
}

/** 提问组编号（T004-1）：同任务各组按首发时间与插入先后定序，已答的组也占号，保证编号稳定。 */
export function batchOrderOf(db: any): any[] {
  return db.prepare("SELECT COALESCE(NULLIF(batch_id,''), id) batchId, task_id taskId, MIN(created_at) firstAt, MIN(rowid) rid, COUNT(*) total FROM human_asks GROUP BY COALESCE(NULLIF(batch_id,''), id), task_id ORDER BY task_id, firstAt, rid").all();
}
/** 行上附 batchLabel / batchCount / batchPending / batchExpired 供卡片与弹框使用。 */
export function withBatchLabels(rows: any[], order: any[]): any[] {
  const labelOf = new Map<string, string>(), totalOf = new Map<string, number>();
  for (const tid of [...new Set(order.map((o: any) => o.taskId))]) order.filter((o: any) => o.taskId === tid).forEach((o: any, i: number) => { labelOf.set(o.batchId, `${rows.find((r: any) => r.taskId === tid)?.taskDisplayId || 'T'}-${i + 1}`); totalOf.set(o.batchId, o.total); });
  const open = (bid: string) => rows.filter((r: any) => r.batchId === bid);
  return rows.map((r: any) => { const all = open(r.batchId), first = all.slice().sort((x: any, y: any) => (x.seq || 0) - (y.seq || 0))[0] || r; return { ...r, batchLabel: labelOf.get(r.batchId) || r.batchLabel, batchCount: totalOf.get(r.batchId) || all.length, batchPending: all.length, batchExpired: all.some((x: any) => x.status === 'expired'), batchFirstAt: Math.min(...all.map((x: any) => x.createdAt)), batchFromName: first.fromName, batchNodeName: first.nodeName }; });
}
export const getTaskById = (db: any, taskId: string) => mustGet(db.prepare('SELECT * FROM tasks WHERE id=?').get(String(taskId)), 'task/not-found', 'Task not found.');

export function loadScopedTaskState(db: any, taskId: string, serverTime: string) {
  const id = String(taskId), t = getTaskById(db, id), sessByNode = new Map<string, string>();
  for (const s of db.prepare('SELECT node_id,session_id FROM agent_sessions WHERE task_id=? AND node_id IS NOT NULL ORDER BY bound_at DESC').all(id)) if (!sessByNode.has(s.node_id)) sessByNode.set(s.node_id, s.session_id);
  const instances = db.prepare("SELECT ai.id,ai.kind,ai.runtime_name runtimeName,ai.display_name displayName,ai.status,ai.session_id sessionId,ai.agent_id agentId,COALESCE(ai.model,'') model,COALESCE(NULLIF(a.display_name,''),a.name) agentName FROM agent_instances ai JOIN agents a ON a.id=ai.agent_id WHERE ai.task_id=? ORDER BY ai.spawned_at DESC").all(id);
  const instSess = new Map<string, string>(instances.filter((i: any) => i.sessionId).map((i: any) => [i.id, i.sessionId]));
  const nodes = db.prepare(`${NODE_SELECT} WHERE n.task_id=? ${NODE_ORDER}`).all(id).map((n: any) => hydrateNode(n, sessByNode, instSess, t));
  const edges = db.prepare('SELECT id,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges WHERE task_id=? ORDER BY created_at').all(id);
  const events = db.prepare("SELECT id,type,note,actor_kind actorKind,actor_session actorSession,created_at createdAt FROM task_events WHERE task_id=? AND type<>'task.l1-start-prompt' ORDER BY created_at DESC, rowid DESC LIMIT 10").all(id).reverse();
  const notices = db.prepare("SELECT id,node_id nodeId,title summary,body,level,created_at createdAt FROM task_notices WHERE task_id=? AND kind IN ('notify','escalate') ORDER BY created_at DESC LIMIT 8").all(id);
  const consults = db.prepare(`${CONSULT_SELECT} WHERE c.task_id=? ORDER BY c.created_at DESC LIMIT 10`).all(id).map(({ taskId: _tid, ...r }: any) => r);
  const agentIds = [...new Set([t.l1_agent_id, ...nodes.map((n: any) => n.assigneeAgentId), ...instances.map((i: any) => i.agentId)].filter(Boolean))];
  const agents = agentIds.length ? db.prepare(`SELECT id,name,display_name displayName,kind,role FROM agents WHERE id IN (${agentIds.map(() => '?').join(',')})`).all(...agentIds) : [];
  const st = statusOf(t.status), pausePhase = st === 'paused' ? (nodes.some((n: any) => n.status === 'running') ? 'draining' : 'paused') : null;
  const attention: string[] = [];
  if (nodes.some((n: any) => n.displayStatus === 'awaiting')) attention.push('awaiting_confirm');
  if (nodes.some((n: any) => n.status === 'blocked' && n.blockedReason !== 'human')) attention.push('needs_handling');
  if (db.prepare("SELECT 1 FROM human_asks WHERE task_id=? AND status='pending' LIMIT 1").get(id)) attention.push('ask_pending');
  if (db.prepare("SELECT 1 FROM task_events e JOIN nodes n ON n.id=e.node_id WHERE e.task_id=? AND e.type='node.reject' AND json_extract(e.payload_json,'$.limitExceeded')=1 AND n.status='blocked' LIMIT 1").get(id)) attention.push('rework_limit');
  if (db.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='owner.unavailable' LIMIT 1").get(id)) attention.push('owner_unavailable');
  return {
    scope: 'task', taskId: id, instances, agents, serverTime,
    tasks: [{
      id: t.id, displayId: padDisplayId(t.display_id), title: t.title, description: t.description, status: st, statusReason: t.status_reason,
      pausePhase, outcome: t.outcome, attention,
      priority: t.priority, cycle: t.cycle, module: t.module, revision: t.revision, note: parseTaskNote(t.note), tempDir: t.temp_dir,
      nodes, edges, events, notices, consults, runningAgents: instances.filter((i: any) => i.status === 'active' && i.sessionId).length,
    }],
  };
}

export function resolveTaskRef(db: any, ref: any) {
  const want = String(ref || '').trim();
  if (!want) return null;
  const byId = db.prepare('SELECT * FROM tasks WHERE id=?').get(want);
  if (byId) return byId;
  const m = /^T(\d+)$/i.exec(want);
  const aliases = m ? [...new Set([want, `T${m[1].padStart(3, '0')}`, `T${m[1].slice(-2).padStart(2, '0')}`, `T${String(Number(m[1]))}`])] : [want];
  for (const a of aliases) { const hit = db.prepare('SELECT * FROM tasks WHERE UPPER(display_id)=UPPER(?) ORDER BY created_at DESC LIMIT 1').get(a); if (hit) return hit; }
  return null;
}

export const listReworkTargets = (db: any, taskId: string, nodeId: string) =>
  db.prepare("SELECT no.id AS nodeId, no.name AS name FROM node_edges ne JOIN nodes no ON no.id=ne.to_node_id AND no.task_id=? WHERE ne.task_id=? AND ne.from_node_id=? AND ne.kind='rework' ORDER BY ne.id LIMIT 5").all(taskId, taskId, nodeId);

export function insertArtifact(db: any, { taskId, nodeId = null, kind = 'evidence', title = '', value, agentInstanceId = null }: any) {
  const id = randomUUID();
  insertRow(db, 'task_artifacts', { id, task_id: taskId, node_id: nodeId, kind: String(kind || 'evidence').slice(0, 64), title: String(title || '').slice(0, 200), value: String(value).slice(0, 200000), created_by_agent_instance_id: agentInstanceId });
  return id;
}
