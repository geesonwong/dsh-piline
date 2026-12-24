// Task / Node / Edge / Run / Lease / Artifact repository with O(1) batch hydration.
import { LEGACY_TASK_VIEW_STATUS, deriveNodeDisplayStatus } from '../../shared/status.js';
import { SqlDb, SqlRow } from './sql-types.js';
import { randomUUID } from 'node:crypto';
import { parseStoredOptions } from '../../shared/ask-batch.js';
import { mustGet } from '../core/errors.js';
import { insertRow, table } from '../core/db.js';
import { agentSlugExpr } from './design-repo.js';

/* ST-25：复用 shared/status 的 LEGACY_TASK_VIEW_STATUS，不再抄一份旧 UI 状态映射。 */
export const statusOf = (s: string) => (LEGACY_TASK_VIEW_STATUS as Record<string, string>)[s] || s;
export function padDisplayId(d: SqlRow): string {
  const s = String(d || '').trim(), m = /^T(\d+)$/i.exec(s);
  return m ? `T${m[1].padStart(3, '0')}` : s;
}
export function parseTaskNote(raw: SqlRow): Record<string, string> {
  if (raw == null || raw === '') return {};
  if (typeof raw === 'object') return raw as Record<string, string>;
  try { const v = JSON.parse(String(raw)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}

/* v0.4.0 M4：assigneeSessionId = agent_sessions(id) 行 id（实例外键改名列）；
   assigneeRuntimeSessionId = 该会话行的 DSH 会话 id（给界面打开会话用）。 */
const NODE_SELECT = `SELECT n.id,n.task_id taskId,n.display_id displayId,n.template_node_key templateKey,n.name,n.kind,n.node_role nodeRole,n.status,n.is_ready isReady,n.assignee_agent_id assigneeAgentId,n.assignee_session_id assigneeSessionId,an.session_id assigneeRuntimeSessionId,an.display_name assigneeSessionName,an.runtime_name assigneeRuntimeName,an.status assigneeRuntimeStatus,n.blocked_reason blockedReason,n.prompt,n.layout_x x,n.layout_y y,n.updated_at updatedAt,ag.display_name assigneeName,ag.kind assigneeKind,ag.avatar_seed assigneeAvatarSeed,ag.avatar_color assigneeAvatarColor,an.last_active_at assigneeLastActiveAt,COALESCE((SELECT MIN(nr.started_at) FROM node_runs nr WHERE nr.node_id=n.id),(SELECT MIN(e.created_at) FROM task_events e WHERE e.node_id=n.id AND (e.to_status='running' OR e.type IN ('node.claim','node.start','node.resume')))) startedAt,COALESCE((SELECT MAX(nr.ended_at) FROM node_runs nr WHERE nr.node_id=n.id AND nr.status='completed'),(SELECT MAX(e.created_at) FROM task_events e WHERE e.node_id=n.id AND e.type='node.complete'),CASE WHEN n.status='completed' THEN n.updated_at END) completedAt FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id LEFT JOIN agent_sessions an ON an.id=n.assignee_session_id`;
const NODE_ORDER = "ORDER BY CASE n.node_role WHEN 'start' THEN 0 WHEN 'end' THEN 3 ELSE 1 END, n.display_id";
const CONSULT_SELECT = `SELECT c.id,c.task_id taskId,c.body question,c.status,c.created_at createdAt,c.reply_text replyText,c.replied_at repliedAt,COALESCE(NULLIF(fa.display_name,''),fa.name,'Agent') fromName,fn.name fromNodeName,tn.name targetNodeName,c.reply_text reply FROM task_requests c LEFT JOIN nodes fn ON fn.id=c.node_id LEFT JOIN nodes tn ON tn.id=c.target_node_id LEFT JOIN agent_sessions fi ON fi.id=c.actor_session_id LEFT JOIN agents fa ON fa.id=COALESCE(c.actor_agent_id, fi.agent_id) WHERE c.kind='consult'`;

function hydrateNode(n: SqlRow, task: SqlRow = null) {
  const st = statusOf(n.status), { taskId: _tid, ...rest } = n;
  const displayStatus = deriveNodeDisplayStatus(n, task || { status: 'running' });
  const { assigneeRuntimeStatus: _ars, ...rest2 } = rest as any; /* 运行时会话的原始状态只用于派生下面的 assigneeSessionStatus，不直接透出 */
  return { ...rest2, status: st, statusLabel: st, displayStatus, assigneeSessionId: n.assigneeKind === 'human' ? null : (n.assigneeSessionId ?? null), assigneeSessionStatus: n.assigneeRuntimeStatus == null ? null : String(n.assigneeRuntimeStatus), assigneeRuntimeSessionId: n.assigneeKind === 'human' || !(st === 'running' || st === 'blocked' || ['closed','failed'].includes(String(n.assigneeRuntimeStatus || ''))) ? null : (n.assigneeRuntimeSessionId ?? null) };
}

/* 合并两组同任务事件行（均按 created_at 倒序取出的子集），按 id 去重后恢复「旧→新」顺序供界面直接渲染。 */
function mergeNewest(a: SqlRow[], b: SqlRow[]): SqlRow[] {
  const seen = new Set<unknown>(), rows: SqlRow[] = [];
  for (const r of [...a, ...b]) { if (seen.has(r.id)) continue; seen.add(r.id); rows.push(r); }
  return rows.sort((x: SqlRow, y: SqlRow) => Number(y.createdAt || 0) - Number(x.createdAt || 0)).reverse();
}
function groupCapped<T>(rows: SqlRow[], cap: number, mapFn?: (r: SqlRow) => T): Map<string, T[]> {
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

/* 关注标记来源集中批量查询（固定查询数，禁止逐任务 N+1）；快照与单任务视图共用同一份口径。 */
function attentionSets(db: SqlDb, taskId?: string) {
  const ids = (sql: string, ...args: unknown[]) => new Set<string>(db.prepare(sql).all(...args).map((r: SqlRow) => String(r.task_id)));
  return {
    ask: ids(`SELECT DISTINCT task_id FROM task_requests WHERE kind='ask' AND status='pending' AND task_id IS NOT NULL${taskId ? ' AND task_id=?' : ''}`, ...(taskId ? [taskId] : [])),
    rework: ids(`SELECT DISTINCT e.task_id FROM task_events e JOIN nodes n ON n.id=e.node_id WHERE e.type='node.reject' AND json_extract(e.payload_json,'$.limitExceeded')=1 AND n.status='blocked'${taskId ? ' AND e.task_id=?' : ''}`, ...(taskId ? [taskId] : [])),
    owner: ids(`SELECT DISTINCT task_id FROM task_events WHERE type='owner.unavailable' AND task_id IS NOT NULL${taskId ? ' AND task_id=?' : ''}`, ...(taskId ? [taskId] : [])),
  };
}
function attentionList(nodes: SqlRow[], taskId: string, sets: ReturnType<typeof attentionSets>) {
  const out: string[] = [];
  if (nodes.some((n: SqlRow) => n.displayStatus === 'awaiting')) out.push('awaiting_confirm');
  if (nodes.some((n: SqlRow) => n.status === 'blocked' && n.blockedReason !== 'human')) out.push('needs_handling');
  if (sets.ask.has(taskId)) out.push('ask_pending');
  if (sets.rework.has(taskId)) out.push('rework_limit');
  if (sets.owner.has(taskId)) out.push('owner_unavailable');
  return out;
}
const pausePhaseOf = (status: string, nodes: SqlRow[]) => status === 'paused' ? (nodes.some((n: SqlRow) => n.status === 'running') ? 'draining' : 'paused') : null;

export function loadWorkspaceSnapshot(db: SqlDb) {
  const tasks = db.prepare(`SELECT t.id,t.display_id displayId,t.title,t.description,t.graph_id graphId,t.graph_version_id graphVersionId,t.l1_agent_id l1AgentId,t.status,t.status_reason statusReason,t.outcome,t.priority,t.cycle,t.module,t.temp_dir tempDir,t.revision,t.archived_at archivedAt,t.note,t.created_at createdAt,t.updated_at updatedAt,g.name graphName,gv.version graphVersion,ag.display_name ownerName,ag.avatar_seed ownerAvatarSeed,ag.avatar_color ownerAvatarColor,ag.kind ownerKind FROM tasks t JOIN graphs g ON g.id=t.graph_id JOIN graph_versions gv ON gv.id=t.graph_version_id LEFT JOIN agents ag ON ag.id=t.l1_agent_id ORDER BY t.created_at DESC, t.display_id DESC`).all();
  const nodeRows = db.prepare(`${NODE_SELECT} ${NODE_ORDER}`).all();
  const edgeRows = db.prepare('SELECT id,task_id taskId,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges ORDER BY created_at').all();
  const instanceRows = db.prepare("SELECT ai.*, COALESCE(NULLIF(a.display_name,''),a.name) agentName, t.display_id taskDisplay, t.status taskStatus, gs.name sessionName FROM agent_sessions ai LEFT JOIN agents a ON a.id=ai.agent_id LEFT JOIN tasks t ON t.id=ai.task_id LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=t.graph_version_id AND gs.key=ai.session_key WHERE ai.task_id IS NOT NULL ORDER BY ai.spawned_at DESC").all();
  const consultRows = db.prepare(`${CONSULT_SELECT} ORDER BY c.created_at DESC`).all();
  const noticeRows = db.prepare("SELECT id,task_id taskId,node_id nodeId,variant kind,title summary,body,level,created_at createdAt FROM task_requests WHERE kind='notice' AND variant IN ('notify','escalate') ORDER BY created_at DESC").all();
  /* node_id / payload 一并带出：重决策弹框据此展示执行者交付环节时的证据（node.collab-wait 的 evidence）。 */
  const eventRows = db.prepare("SELECT id,task_id taskId,node_id nodeId,type,note,payload_json payload,actor_kind actorKind,actor_session actorSession,created_at createdAt FROM task_events WHERE task_id IS NOT NULL AND type<>'task.l1-start-prompt' ORDER BY created_at DESC, rowid DESC").all()
    .map((r: SqlRow) => ({ ...r, nodeId: r.nodeId ?? null, payload: parseTaskNote(r.payload), actorKind: r.actorKind ?? null, actorSession: r.actorSession ?? null }));
  const askRows = db.prepare("SELECT a.id,a.task_id taskId,a.node_id nodeId,a.actor_runtime_session_id actorRuntimeSessionId,a.title,a.body detail,a.options_json optionsJson,a.multi,a.status,a.reply_text answer,a.created_at createdAt,a.timeout_at timeoutAt,a.batch_id batchId,a.seq,a.rowid rid,t.display_id taskDisplayId,COALESCE(NULLIF(ag.display_name,''),ag.name,NULLIF(ai.display_name,''),ai.runtime_name,'Agent') fromName,ag.avatar_seed actorSeed,ag.avatar_color actorColor,COALESCE(a.actor_agent_id, ai.agent_id) actorAgentId,t.title taskTitle,n.name nodeName FROM task_requests a LEFT JOIN tasks t ON t.id=a.task_id LEFT JOIN nodes n ON n.id=a.node_id LEFT JOIN agent_sessions ai ON ai.id=a.actor_session_id LEFT JOIN agents ag ON ag.id=COALESCE(a.actor_agent_id, ai.agent_id) WHERE a.kind='ask' AND a.status IN ('pending','expired') ORDER BY a.created_at DESC LIMIT 200").all();
  const settings = new Map<string, string>(db.prepare('SELECT key, value FROM workspace_settings').all().map((r: SqlRow) => [r.key, r.value]));
  const marks = attentionSets(db);

  const runningCount = new Map<string, number>();
  for (const ai of instanceRows) {
    /* 活着的已绑定会话（running/idle 且有 DSH session id）计入 runningAgents，沿用旧「active + session」口径。 */
    if (ai.task_id && (ai.status === 'running' || ai.status === 'idle') && ai.session_id) runningCount.set(ai.task_id, (runningCount.get(ai.task_id) || 0) + 1);
  }
  /* 节点显示态依赖所属任务状态（已关闭→未执行，暂停→已暂停覆盖），所以按任务延迟到组装时再 hydrate。 */
  const rawNodesByTask = groupCapped(nodeRows, 0, n => n);
  const edgesByTask = groupCapped(edgeRows, 0), consultsByTask = groupCapped(consultRows, 5), noticesByTask = groupCapped(noticeRows, 8), eventsByTask = groupCapped(eventRows, 5);
  /* 带交付证据的事件（执行 Agent 交付／等待人裁决）不受「每任务最新 5 条」限制：被挤出后裁决弹框会静默回落成环节提示词，人看不到实际交付。 */
  const hasEvidence = (e: SqlRow) => ['node.collab-wait', 'node.complete'].includes(String(e.type)) && String(e.payload?.evidence || '').trim();
  const evidenceByTask = groupCapped(eventRows.filter(hasEvidence), 10);
  const diagByTask = nodeDiagnosticsByTask(db);
  const decisions = new Set(['node.complete', 'task.rework', 'task.terminate']);
  const decisionsByTask = groupCapped(eventRows.filter((e: SqlRow) => e.actorKind === 'human' && decisions.has(e.type)), 8, e => ({ type: e.type, note: e.note, createdAt: e.createdAt }));
  /* v0.6：每个工作流最新已发布版本——任务详情据此提示“有新版本，可手动升级”。 */
  const latestPub = new Map<string, SqlRow>();
  for (const v of db.prepare("SELECT graph_id, id, version FROM graph_versions WHERE status='published' ORDER BY version").all()) latestPub.set(String(v.graph_id), v);

  return {
    tasks: tasks.map((t: SqlRow) => {
      const gid = String(t.graphId), st = statusOf(t.status);
      const nodes = (rawNodesByTask.get(t.id) || []).map((n: SqlRow) => hydrateNode(n, t));
      return {
        ...t, graphId: gid.startsWith('clone:graph:') ? `shared:graph:${gid.slice('clone:graph:'.length)}` : t.graphId,
        note: parseTaskNote(t.note), status: st, statusLabel: st, displayId: padDisplayId(t.displayId), pausePhase: pausePhaseOf(st, nodes),
        attention: attentionList(nodes, t.id, marks),
        latestVersionId: latestPub.get(gid)?.id ?? null, latestVersion: latestPub.get(gid)?.version ?? null,
        nodes, edges: edgesByTask.get(t.id) || [], runningAgents: runningCount.get(t.id) || 0,
        consults: consultsByTask.get(t.id) || [], notices: noticesByTask.get(t.id) || [],
        events: mergeNewest(eventsByTask.get(t.id) || [], evidenceByTask.get(t.id) || []), diagnostics: diagByTask.get(t.id) || [], decisions: (decisionsByTask.get(t.id) || []).slice().reverse(),
      };
    }),
    instances: instanceRows.map((ai: SqlRow) => ({ id: ai.id, kind: ai.role, runtimeName: ai.runtime_name, displayName: ai.display_name, status: ai.status, sessionId: ai.session_id, taskId: ai.task_id, agentId: ai.agent_id, isTaskOwner: ai.is_task_owner, agentName: ai.agentName, taskDisplay: ai.taskDisplay, sessionKey: ai.session_key ?? null, sessionName: ai.sessionName ?? null, model: ai.model || '' })),
    asks: withBatchLabels(askRows.map((m: SqlRow) => ({ ...m, batchId: m.batchId || m.id, question: m.title, options: parseStoredOptions(m.optionsJson), multi: !!m.multi })), batchOrderOf(db)),
    settings, raw: { tasks, nodes: nodeRows, sessions: instanceRows },
  };
}

/** 提问组编号（T004-1）：同任务各组按首发时间与插入先后定序，已答的组也占号，保证编号稳定。 */
function batchOrderOf(db: SqlDb): SqlRow[] {
  return db.prepare("SELECT COALESCE(NULLIF(batch_id,''), id) batchId, task_id taskId, MIN(created_at) firstAt, MIN(rowid) rid, COUNT(*) total FROM task_requests WHERE kind='ask' GROUP BY COALESCE(NULLIF(batch_id,''), id), task_id ORDER BY task_id, firstAt, rid").all();
}
/** 行上附 batchLabel / batchCount / batchPending / batchExpired 供卡片与弹框使用。 */
function withBatchLabels(rows: SqlRow[], order: SqlRow[]): SqlRow[] {
  const labelOf = new Map<string, string>(), totalOf = new Map<string, number>();
  for (const tid of [...new Set(order.map((o: SqlRow) => o.taskId))]) order.filter((o: SqlRow) => o.taskId === tid).forEach((o: SqlRow, i: number) => { labelOf.set(o.batchId, `${rows.find((r: SqlRow) => r.taskId === tid)?.taskDisplayId || 'T'}-${i + 1}`); totalOf.set(o.batchId, o.total); });
  const open = (bid: string) => rows.filter((r: SqlRow) => r.batchId === bid);
  return rows.map((r: SqlRow) => { const all = open(r.batchId), first = all.slice().sort((x: SqlRow, y: SqlRow) => (x.seq || 0) - (y.seq || 0))[0] || r; return { ...r, batchLabel: labelOf.get(r.batchId) || r.batchLabel, batchCount: totalOf.get(r.batchId) || all.length, batchPending: all.length, batchExpired: all.some((x: SqlRow) => x.status === 'expired'), batchFirstAt: Math.min(...all.map((x: SqlRow) => x.createdAt)), batchFromName: first.fromName, batchNodeName: first.nodeName }; });
}
export const getTaskById = (db: SqlDb, taskId: string) => mustGet(table(db, 'tasks').byId(String(taskId)), 'task/not-found', 'Task not found.');

/** v0.6 运行诊断：每个环节的引擎自动动作读数——催办、崩溃后恢复、派生会话失败、投递死信，附最近一条错误。只读聚合，不改状态。
 *  2026-12-24：快照任务此前不带 diagnostics（只有单任务 scoped 状态带），任务详情抽屉读的是快照任务，诊断区块因此永不显示。
 *  现按任务分组一次取全（固定 4 条查询，不随任务数增长，R12）；taskId 传值时只返回该任务的环节。 */
export function nodeDiagnosticsByTask(db: SqlDb, taskId?: string): Map<string, SqlRow[]> {
  const by = new Map<string, SqlRow>(), out = new Map<string, SqlRow[]>();
  const keyOf = (tid: unknown, nodeId: unknown) => `${String(tid)}\u0000${String(nodeId)}`;
  const rowOf = (tid: unknown, nodeId: unknown) => { const k = keyOf(tid, nodeId); let r = by.get(k); if (!r) { r = { nodeId, nudges: 0, reactivates: 0, spawnFailures: 0, lastSpawnError: null, deadLetters: 0, lastDeadError: null, lastAt: null }; by.set(k, r); let l = out.get(String(tid)); if (!l) { l = []; out.set(String(tid), l); } l.push(r); } return r; };
  const touch = (x: SqlRow, at: unknown) => { x.lastAt = Math.max(Number(x.lastAt || 0), Number(at || 0)); };
  const filter = taskId === undefined ? '' : ' AND task_id=?', one = taskId === undefined ? [] : [taskId];
  const counted = (type: string) => db.prepare(`SELECT task_id taskId, node_id nodeId, COUNT(*) n, MAX(created_at) at FROM task_events WHERE type=?${filter} AND node_id IS NOT NULL GROUP BY task_id, node_id`).all(type, ...one);
  for (const r of counted('node.resume')) { const x = rowOf(r.taskId, r.nodeId); x.nudges = Number(r.n); touch(x, r.at); }
  for (const r of counted('node.reactivate')) { const x = rowOf(r.taskId, r.nodeId); x.reactivates = Number(r.n); touch(x, r.at); }
  const spawnRows = db.prepare(`SELECT e.task_id taskId, e.node_id nodeId, COUNT(*) n, MAX(e.created_at) at, (SELECT note FROM task_events f WHERE f.task_id=e.task_id AND f.type='node.spawn-failed' AND f.node_id=e.node_id ORDER BY created_at DESC LIMIT 1) err FROM task_events e WHERE e.type='node.spawn-failed'${filter.replace('task_id=?', 'e.task_id=?')} AND e.node_id IS NOT NULL GROUP BY e.task_id, e.node_id`).all(...one);
  for (const r of spawnRows) { const x = rowOf(r.taskId, r.nodeId); x.spawnFailures = Number(r.n); x.lastSpawnError = r.err ? String(r.err).replace(/^引擎派生 L2 失败：/, '') : null; touch(x, r.at); }
  const deadRows = db.prepare(`SELECT s.task_id taskId, s.node_id nodeId, COUNT(*) n, MAX(s.updated_at) at, (SELECT last_error FROM dispatches d WHERE d.task_id=s.task_id AND d.node_id=s.node_id AND d.state='dead' ORDER BY updated_at DESC LIMIT 1) err FROM dispatches s WHERE s.state='dead'${filter.replace('task_id=?', 's.task_id=?')} AND s.node_id IS NOT NULL GROUP BY s.task_id, s.node_id`).all(...one);
  for (const r of deadRows) { const x = rowOf(r.taskId, r.nodeId); x.deadLetters = Number(r.n); x.lastDeadError = r.err ? String(r.err) : null; touch(x, r.at); }
  return out;
}
export function nodeDiagnostics(db: SqlDb, taskId: string): SqlRow[] { return nodeDiagnosticsByTask(db, taskId).get(String(taskId)) || []; }

export function loadScopedTaskState(db: SqlDb, taskId: string, serverTime: string) {
  const id = String(taskId), t = getTaskById(db, id);
  const instances = db.prepare("SELECT ai.id,ai.role kind,ai.runtime_name runtimeName,ai.display_name displayName,ai.status,ai.session_id sessionId,ai.agent_id agentId,COALESCE(ai.model,'') model,COALESCE(NULLIF(a.display_name,''),a.name) agentName FROM agent_sessions ai LEFT JOIN agents a ON a.id=ai.agent_id WHERE ai.task_id=? ORDER BY ai.spawned_at DESC").all(id);
  const nodes = db.prepare(`${NODE_SELECT} WHERE n.task_id=? ${NODE_ORDER}`).all(id).map((n: SqlRow) => hydrateNode(n, t));
  const edges = db.prepare('SELECT id,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges WHERE task_id=? ORDER BY created_at').all(id);
  const events = db.prepare("SELECT id,type,note,actor_kind actorKind,actor_session actorSession,created_at createdAt FROM task_events WHERE task_id=? AND type<>'task.l1-start-prompt' ORDER BY created_at DESC, rowid DESC LIMIT 10").all(id).reverse();
  const notices = db.prepare("SELECT id,node_id nodeId,variant kind,title summary,body,level,created_at createdAt FROM task_requests WHERE task_id=? AND kind='notice' AND variant IN ('notify','escalate') ORDER BY created_at DESC LIMIT 8").all(id);
  const consults = db.prepare(`${CONSULT_SELECT} AND c.task_id=? ORDER BY c.created_at DESC LIMIT 10`).all(id).map(({ taskId: _tid, ...r }: SqlRow) => r);
  const graphOf = db.prepare('SELECT version FROM graph_versions WHERE id=?').get(t.graph_version_id), latest = db.prepare("SELECT id, version FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(t.graph_id);
  const agentIds = [...new Set([t.l1_agent_id, ...nodes.map((n: SqlRow) => n.assigneeAgentId), ...instances.map((i: SqlRow) => i.agentId)].filter(Boolean))];
  const agents = agentIds.length ? db.prepare(`SELECT id,name,display_name displayName,kind FROM agents WHERE id IN (${agentIds.map(() => '?').join(',')})`).all(...agentIds) : [];
  const st = statusOf(t.status), marks = attentionSets(db, id);
  return {
    scope: 'task', taskId: id, instances, agents, serverTime,
    tasks: [{
      id: t.id, displayId: padDisplayId(t.display_id), title: t.title, description: t.description, status: st, statusReason: t.status_reason,
      pausePhase: pausePhaseOf(st, nodes), outcome: t.outcome, attention: attentionList(nodes, id, marks),
      priority: t.priority, cycle: t.cycle, module: t.module, revision: t.revision, note: parseTaskNote(t.note), tempDir: t.temp_dir,
      graphVersionId: t.graph_version_id, graphName: graphOf?.name || null, graphVersion: graphOf?.version ?? null, latestVersionId: latest?.id ?? null, latestVersion: latest?.version ?? null,
      nodes, edges, events, notices, consults, diagnostics: nodeDiagnostics(db, id), l1SessionId: t.l1_session_id || null, runningAgents: instances.filter((i: SqlRow) => (i.status === 'running' || i.status === 'idle') && i.sessionId).length,
    }],
  };
}

export function resolveTaskRef(db: SqlDb, ref: SqlRow) {
  const want = String(ref || '').trim();
  if (!want) return null;
  const byId = table(db, 'tasks').byId(want);
  if (byId) return byId;
  const m = /^T(\d+)$/i.exec(want);
  const aliases = m ? [...new Set([want, `T${m[1].padStart(3, '0')}`, `T${m[1].slice(-2).padStart(2, '0')}`, `T${String(Number(m[1]))}`])] : [want];
  for (const a of aliases) { const hit = table(db, 'tasks').findOne('UPPER(display_id)=UPPER(?) ORDER BY created_at DESC LIMIT 1', a); if (hit) return hit; }
  return null;
}

export function insertArtifact(db: SqlDb, { taskId, nodeId = null, kind = 'evidence', title = '', value, agentInstanceId = null }: SqlRow) {
  const id = randomUUID();
  insertRow(db, 'task_artifacts', { id, task_id: taskId, node_id: nodeId, kind: String(kind || 'evidence').slice(0, 64), title: String(title || '').slice(0, 200), value: String(value).slice(0, 200000), created_by_session_id: agentInstanceId });
  return id;
}

/* —— 跨表 / 聚合查询（其余单表读写由调用方用 table() 完成） —— */
export const edgeIterationsOf = (tx: SqlDb, taskId: string, nodeId: string) => tx.prepare("SELECT max(current_iterations) m FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.m ?? 0;
export const maxRunIterationOf = (tx: SqlDb, nodeId: string) => Number(tx.prepare('SELECT COALESCE(MAX(iteration), 0) n FROM node_runs WHERE node_id=?').get(nodeId)?.n || 0);
export const reworkSumOf = (tx: SqlDb, taskId: string, nodeId: string) => Number(tx.prepare("SELECT COALESCE(SUM(current_iterations), 0) n FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.n || 0);
export const flowSourceStatuses = (tx: SqlDb, taskId: string, nodeId: string) => tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(taskId, nodeId);
export const flowTargetsOf = (tx: SqlDb, taskId: string, nodeId: string) => tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(taskId, nodeId);
export const closeAllTaskSessionsKeep = (tx: SqlDb, now: number, taskId: string) =>
  tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=COALESCE(closed_at, ?) WHERE task_id=? AND status IN ('planned','running','idle')").run(now, taskId);
export const l1SessionIdJoined = (db: SqlDb, taskId: string) => db.prepare('SELECT ai.session_id FROM agent_sessions ai JOIN tasks t ON t.l1_session_id=ai.id WHERE t.id=?').get(taskId)?.session_id ?? null;
export const reopenTaskSessions = (tx: SqlDb, taskId: string) =>
  tx.prepare("UPDATE agent_sessions SET status=CASE WHEN session_id IS NULL THEN 'planned' ELSE 'idle' END, closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
export const incEdgeIteration = (tx: SqlDb, edgeId: string) => tx.prepare('UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?').run(edgeId);
export const nodesWithAssigneeName = (db: SqlDb, taskId: string, nodeId: string | null) =>
  db.prepare(`SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ${nodeId ? 'AND n.id=?' : ''} ORDER BY n.display_id`).all(...(nodeId ? [taskId, nodeId] : [taskId]));
export const sessionRowsOfTask = (db: SqlDb, versionId: SqlRow, taskId: string) =>
  db.prepare(`SELECT ai.session_key sessionKey, gs.name sessionName, ai.role kind, ai.agent_id agentId, COALESCE(NULLIF(a.display_name,''), a.name) agentName, ai.runtime_name runtimeName, ai.model
     FROM agent_sessions ai
     LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=? AND gs.key=ai.session_key
     LEFT JOIN agents a ON a.id=ai.agent_id
     WHERE ai.task_id=?
     ORDER BY (ai.role='L1') DESC, ai.seq, ai.spawned_at`).all(versionId, taskId);
export const l1SlugRowOf = (tx: SqlDb, l1AgentId: string | null) => tx.prepare(`SELECT ${agentSlugExpr('agents')} n FROM agents a WHERE a.id=?`).get(l1AgentId)?.n || null;
export const assignmentSlugRows = (tx: SqlDb, versionId: string) => tx.prepare(`SELECT na.*, ${agentSlugExpr('agents', 'ag')} slug
    FROM node_assignments na LEFT JOIN agents ag ON ag.id=na.agent_id WHERE na.graph_version_id=? ORDER BY na.created_at, na.node_key`).all(versionId);

export const recentActiveTasks = (db: SqlDb) => table(db, 'tasks').findAll("status IN ('running','paused') ORDER BY created_at DESC LIMIT 10").map((r: SqlRow) => ({ displayId: r.display_id, title: r.title }));

export const taskArtifactRows = (db: SqlDb, taskId: string) =>
  table(db, 'task_artifacts').findAll('task_id=? ORDER BY created_at DESC LIMIT 10', taskId).map((r: SqlRow) => ({ id: r.id, kind: r.kind, title: r.title, createdAt: r.created_at }));
export const artifactListRows = (db: SqlDb, taskId: string, limit: number) =>
  table(db, 'task_artifacts').findAll('task_id=? ORDER BY created_at DESC LIMIT ?', taskId, limit).map((r: SqlRow) => ({ id: r.id, nodeId: r.node_id, kind: r.kind, title: r.title, value: r.value, createdAt: r.created_at }));

/* ===== 任务「动态」时间线（T019，只读） =====
   来源 = 请求表 task_requests ＋ 事件表 task_events，合成一条按时间升序的流。
   分类（kind）：notice 通知 / ask 提问 / consult 互问 / warn 引擎预警 / verdict 交付与裁决 / system 系统事件。
   取数次数固定（分页 1 次 + 计数 1 次），不随消息条数增长（R12）。 */
export type TimelineKind = 'notice' | 'ask' | 'consult' | 'warn' | 'verdict' | 'system';
const TIMELINE_UNION = `(
  SELECT 'r' src, r.id, r.created_at at,
    CASE WHEN r.kind='notice' AND (r.actor_runtime_session_id='engine' OR r.variant='escalate' OR r.level IN ('warn','error')) THEN 'warn' ELSE r.kind END kind,
    NULL part, r.node_id nodeId, n.name nodeName, r.title, r.body, r.level, r.variant, r.status, r.reply_text replyText, r.replied_at repliedAt, r.answered_by_session answeredBy,
    r.options_json optionsJson, r.multi, r.batch_id batchId, r.seq, r.timeout_at timeoutAt, NULL type, NULL note, NULL actorKind, NULL evidence, NULL verdict, NULL verdictText, NULL targetVerdictNodeName,
    r.actor_agent_id actorAgentId, COALESCE(NULLIF(a.display_name,''),a.name) actorName, a.avatar_seed actorSeed, a.avatar_color actorColor, r.actor_runtime_session_id actorSession,
    ta.name targetNodeName, COALESCE(NULLIF(ta2.display_name,''),ta2.name) targetAgentName, r.target_runtime_session_id targetSessionId, ta2.avatar_seed targetAgentSeed, ta2.avatar_color targetAgentColor,
    CASE WHEN n.status='blocked' AND n.blocked_reason='human' THEN 1 ELSE 0 END waitingHuman
  FROM task_requests r LEFT JOIN nodes n ON n.id=r.node_id
  LEFT JOIN agent_sessions ai ON ai.id=r.actor_session_id LEFT JOIN agents a ON a.id=COALESCE(r.actor_agent_id, ai.agent_id)
  LEFT JOIN nodes ta ON ta.id=r.target_node_id LEFT JOIN agents ta2 ON ta2.id=r.target_agent_id
  WHERE r.task_id=?
  UNION ALL
  SELECT 'e' src, e.id, e.created_at at,
    CASE WHEN (e.type IN ('node.complete','node.collab-wait') AND e.actor_kind='agent' AND COALESCE(json_extract(e.payload_json,'$.evidence'),'')<>'')
           OR e.type IN ('node.complete','task.rework','task.terminate','node.collab-feedback') AND e.actor_kind='human' THEN 'verdict' ELSE 'system' END kind,
    CASE WHEN (e.type IN ('node.complete','node.collab-wait') AND e.actor_kind='agent' AND COALESCE(json_extract(e.payload_json,'$.evidence'),'')<>'') THEN 'delivery' ELSE 'verdict' END part,
    e.node_id nodeId, n.name nodeName, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL optionsJson, NULL, NULL, NULL, NULL, e.type, e.note, e.actor_kind actorKind, json_extract(e.payload_json,'$.evidence') evidence,
    CASE WHEN e.type='node.collab-feedback' THEN 'feedback' WHEN e.type='task.rework' THEN 'rework' WHEN e.type='task.terminate' THEN 'abort' ELSE 'approve' END verdict,
    COALESCE(json_extract(e.payload_json,'$.feedback'), json_extract(e.payload_json,'$.reason'), '') verdictText, tvn.name targetVerdictNodeName,
    e.actor_agent_id actorAgentId, COALESCE(NULLIF(a.display_name,''),a.name) actorName, a.avatar_seed actorSeed, a.avatar_color actorColor, e.actor_session actorSession,
    NULL, NULL, NULL, NULL, NULL,
    CASE WHEN n.status='blocked' AND n.blocked_reason='human' THEN 1 ELSE 0 END waitingHuman
  FROM task_events e LEFT JOIN nodes n ON n.id=e.node_id LEFT JOIN agents a ON a.id=COALESCE(e.actor_agent_id, (SELECT aes.agent_id FROM agent_sessions aes WHERE aes.session_id=e.actor_session AND e.actor_session IS NOT NULL LIMIT 1))
  LEFT JOIN nodes tvn ON tvn.id=json_extract(e.payload_json,'$.nodeId') AND e.type='task.rework'
  WHERE e.task_id=? AND e.type<>'task.l1-start-prompt'
)`;
const TIMELINE_KINDS: TimelineKind[] = ['notice', 'ask', 'consult', 'warn', 'verdict', 'system'];
const camel = (r: SqlRow): SqlRow => { const o: SqlRow = {}; for (const [k, v] of Object.entries(r)) if (v !== null || k !== 'src') o[k] = v; return o; };
/** 一页时间线：旧→新（升序），cursor 取上一页最旧一条的 (at,id)，向更早翻。 */
export function listTaskTimeline(db: SqlDb, taskId: string, p: SqlRow = {}): SqlRow {
  const limit = Math.min(200, Math.max(1, Number(p.limit) || 50)), kind = TIMELINE_KINDS.includes(p.kind as TimelineKind) ? String(p.kind) : null;
  const where: string[] = [], params: unknown[] = [taskId, taskId];
  if (kind) { where.push(kind === 'notice' ? "kind IN ('notice','warn')" : 'kind=?'); if (kind !== 'notice') params.push(kind); } /* 「通知」档含引擎预警（同出请求表） */
  let cursor: { at: number; id: string } | null = null;
  const m = /^(\d{1,15})\.(.+)$/.exec(String(p.cursor || ''));
  if (m) { cursor = { at: Number(m[1]), id: m[2] }; where.push('(at<? OR (at=? AND id<?))'); params.push(cursor.at, cursor.at, cursor.id); }
  else if (p.cursor != null || Object.prototype.hasOwnProperty.call(p, 'cursor')) where.push('0=1'); /* 游标给了但不合法，或已到头（null）：返回空数组，不报错 */
  params.push(limit + 1);
  const rows = db.prepare(`SELECT * FROM ${TIMELINE_UNION} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY at DESC, id DESC LIMIT ?`).all(...params) as SqlRow[];
  const hasMore = rows.length > limit, page = (hasMore ? rows.slice(0, limit) : rows).reverse().map(camel);
  return { items: page, hasMore, nextCursor: hasMore && page.length ? `${page[0].at}.${page[0].id}` : null, kind };
}
/** 各类型条数（全任务范围，不受分页影响），供筛选条计数。 */
export function timelineCounts(db: SqlDb, taskId: string): SqlRow {
  const out: SqlRow = { all: 0, notice: 0, ask: 0, consult: 0, warn: 0, verdict: 0, system: 0 };
  for (const r of db.prepare(`SELECT kind, count(*) n FROM ${TIMELINE_UNION} GROUP BY kind`).all(taskId, taskId) as SqlRow[]) { const k = String(r.kind); out[k] = Number(r.n); if (k === 'warn') out.notice += Number(r.n); out.all += Number(r.n); } /* 预警单列，「通知」档含预警 */
  return out;
}
