import { randomUUID } from 'node:crypto';
import { assertCond } from '../core/errors.js';
import { insertRow, table, withImmediateTx, type Row } from '../core/db.js';
import { BoundedMap } from '../core/change-bus.js';
import { type StoreManager, type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch, recordRevision } from '../repo/session-repo.js';
import { getTaskById } from '../repo/execution-repo.js';
import { insertTaskEvent, insertTaskNotice, insertToolAudit, upsertSessionBinding } from '../repo/collab-repo.js';
import { absorbDiscoveryRow, activeNodeOfInstance, sessionKnownToTask, idleDiscoveryRows, agentListRows, taskIndexRows } from '../repo/session-repo.js';
const sessionRowBySessionId = (db: unknown, id: string) => table(db, 'agent_sessions').findOne('session_id=?', id) || null;

const liveAgentById = (db: unknown, id: string) => table(db, 'agents').findOne("deleted_at IS NULL AND kind='agent' AND id=?", id) || null;

const liveAgentByIdOrName = (db: unknown, key: string) => table(db, 'agents').findOne("deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)", key, key, key) || null;
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { blockNodeForHuman, ensureTaskDir, l2HandoffLines, layeredPrompt, nodeDispatchCause } from './task-engine.js';
import { type SqlDb } from '../repo/sql-types.js';

const SESSION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const byIdMap = (rows: Row[]) => new Map<string, any>(rows.map(r => [r.id, r]));

export interface SessionRuntimeState {
  dshChildren: BoundedMap<string, Array<{ id: string; name: string; at: number }>>;
  auditSeen: BoundedMap<string, boolean>;
  treeSnapshots: Map<string, { map: Map<string, any[]>; refreshedAt: number; refreshing: boolean; sig: string }>;
}

export const createSessionRuntimeState = (): SessionRuntimeState => ({ dshChildren: new BoundedMap(500), auditSeen: new BoundedMap(2000), treeSnapshots: new Map() });
/** v0.4.0 M4：会话只有一张 agent_sessions 表；L0 主对话不进表（查不到即默认 L0）。
 *  actor.agentInstanceId 沿用旧 JS 字段名 = agent_sessions.id（行 id）；nodeId 由节点表的所属会话反查。 */

export function roleOfDb(db: unknown, sessionId: unknown) {
  const r = table(db, 'agent_sessions').findOne('session_id=?', String(sessionId));
  if (!r) return { role: 'L0', sessionId: String(sessionId), taskId: null };
  const nodeRow = r.task_id ? activeNodeOfInstance(db as SqlDb, r.task_id, r.id) : null;
  return { role: r.role, sessionId: String(sessionId), taskId: r.task_id, nodeId: nodeRow?.id || null, agentId: r.agent_id || null, agentInstanceId: r.id, status: r.status };
}
/** v30 会话归档：只是显示标记（archived_at = Date.now() / NULL），不是状态；覆盖 solo / L1 / L2，不限制角色与状态。
 *  入参 { id } = agent_sessions.id 行 id；校验行存在。返回被归档行 id / 角色 / 新标记。 */

export function setSessionArchivedDomain(wctx: WorkspaceContext, p: Row, archived: boolean) {
  const id = String(p?.id ?? '').trim();
  assertCond(id, 'session/required', 'id is required.', 400);
  const row = table(wctx.db, 'agent_sessions').byId(id) || null;
  assertCond(row, 'session/not-found', `会话不存在：${id}`, 404);
  const archivedAt = archived ? Date.now() : null;
  table(wctx.db, 'agent_sessions').patch(id, { archived_at: archivedAt });
  return { id: String(row.id), role: String(row.role), archivedAt };
}

export const classifyRunEnd = (stopReason: unknown): 'turn-end' | 'exit' => (['completed', 'max-tokens'].includes(String(stopReason || '')) ? 'turn-end' : 'exit');

/** v0.6：执行者反复正常停下但不交付，不是要人点卡处理的业务阻塞。
 *  前两次自动催办，第三次起自动换一个新 L2 会话接手；同一环节最多自动换 2 次会话，
 *  仍反复停下才升级为受阻卡（此时确实需要人决定重新改派或终止，而不是单纯点“继续”）。 */
const AUTO_RESPAWN_LIMIT = () => (process.env.PILINE_L2_AUTO_RESPAWN_MAX !== undefined && Number(process.env.PILINE_L2_AUTO_RESPAWN_MAX) >= 0 ? Number(process.env.PILINE_L2_AUTO_RESPAWN_MAX) : 2);

const autoRespawnStalledNode = (tx: SqlDb, taskId: string, n: Row, now: number): boolean => {
  const autoCount = Number(table(tx, 'task_events').count("task_id=? AND node_id=? AND type='node.respawn' AND json_extract(payload_json,'$.auto')=1", taskId, n.id) || 0);
  if (autoCount >= AUTO_RESPAWN_LIMIT()) return false;
  const inst = n.assignee_session_id ? table(tx, 'agent_sessions').byId(n.assignee_session_id) : null;
  const previousSessionId = inst?.session_id || null;
  const run = table(tx, 'node_runs').findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", n.id);
  if (run) table(tx, 'node_runs').patch(run.id, { status: 'failed', ended_at: now, result_json: JSON.stringify({ verdict: 'stalled', by: 'engine', reason: '执行者停下后未交付，自动重试仍停止' }) });
  table(tx, 'node_leases').delWhere('node_id=?', n.id);
  table(tx, 'nodes').patch(n.id, { status: 'not_started', is_ready: 1, blocked_reason: null, updated_at: now });
  if (inst) table(tx, 'agent_sessions').patch(inst.id, { session_id: null, status: 'planned', closed_at: null, last_active_at: now });
  recordRevision(tx, { taskId, nodeId: n.id, eventType: 'node.respawn', from: 'running', to: 'ready', note: `执行者两次停下未交付，自动派生新会话接手「${n.name}」（第 ${autoCount + 1} 次）`, payload: { previousSessionId, auto: true, attempt: autoCount + 1 }, actorKind: 'engine' });
  insertTaskNotice(tx, { taskId, nodeId: n.id, kind: 'notify', level: 'warn', title: `执行者两次停下未交付，已自动派生新会话接手「${n.name}」`, body: '这是运行异常，不需要人工处理；系统已自动继续。' });
  return true;
};

export function onAgentStatusDomain(_state: SessionRuntimeState, timer: { current: ReturnType<typeof setTimeout> | null }, payload: Row, onChange: () => void, isClosed: () => boolean, storeManager?: StoreManager) {
  const id = payload?.agent?.id;
  if (!id) return;
  const key = String(id), running = payload.status === 'running', now = Date.now();
  for (const store of storeManager?.stores?.values?.() || []) {
    const row = table(store.db, 'agent_sessions').findOne('session_id=?', key);
    if (row) table(store.db, 'agent_sessions').patch(row.id, { status: running ? 'running' : 'idle', last_active_at: now });
  }
  if (timer.current || isClosed()) return;
  timer.current = setTimeout(() => { timer.current = null; if (!isClosed()) try { onChange(); } catch (e) { console.warn('[piline] session best-effort step failed:', (e as { message?: string })?.message || e); } }, 1000);
  (timer.current as unknown as { unref?: () => void })?.unref?.();
}

export function auditWriteDomain(state: SessionRuntimeState, db: SqlDb, role: string, sessionId: unknown, tool: string, args: unknown, ok: boolean, error = '', callId: unknown = null) {
  if (callId) state.auditSeen.set(String(callId), true);
  try { insertToolAudit(db, { sessionId: sessionId || '', role: role || '', tool, args, ok, error }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
}

export function requireTaskActorInDb(db: unknown, sessionId: unknown, roles: string[], taskId: string | null = null) {
  const actor = roleOfDb(db, sessionId);
  assertCond(actor.status !== 'closed' && actor.status !== 'failed', 'actor/inactive', 'This session binding is closed or failed.', 403);
  assertCond(roles.includes(actor.role), 'actor/role', `This tool requires role ${roles.join(' or ')}.`, 403);
  if (actor.role !== 'L0') {
    assertCond(actor.taskId, 'actor/unbound', 'This session is not bound to a task.', 403);
    assertCond(!taskId || taskId === actor.taskId, 'actor/task', 'Cross-task access is forbidden.', 403);
  }
  return actor;
}

export async function bindL2Domain(wctx: WorkspaceContext, actor: Row, p: Row, callerAgent: Row | null, runtime: Row | null, state: SessionRuntimeState) {
  const t = getTaskById(wctx.db, actor.taskId);
  let childId = String(p.childSessionId || '').trim();
  assertCond(childId, 'bind/child', 'childSessionId is required.');
  const runtimeKids = state.dshChildren.get(actor.sessionId) || [];
  if (!runtimeKids.some(c => c.id === childId) && !(SESSION_UUID_RE.test(childId) && table(wctx.db, 'agent_sessions').exists('session_id=? AND parent_session_id=?', childId, actor.sessionId))) {
    const sub = runtime?.subagents;
    let resolved: unknown = null;
    if (sub?.resolveName && callerAgent) try { resolved = await sub.resolveName(callerAgent, childId); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    if (!resolved && sub?.listDescendants) for (const root of [...new Set([actor.sessionId, wctx.workspace.sessionIds?.[0]].filter(Boolean))]) { try { resolved = (await sub.listDescendants(root)).find((d: Row) => String(d.id) === childId || String(d.name || '') === childId)?.id || null; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } if (resolved) break; }
    if (!resolved) {
      let names = ''; try { const nm = sub?.namesOf?.(callerAgent); if (nm) names = JSON.stringify(nm); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
      assertCond(false, 'bind/unknown-child', 'childSessionId 不是本 L1 的已知子会话；可用子 Agent：' + (names || '(运行时未提供名单)') + '。如果传的是名字（如 luna-t002），请改传派生子会话的 id，不是名字。', 403);
    }
    state.dshChildren.set(actor.sessionId, [...runtimeKids.filter(c => c.id !== resolved), { id: String(resolved), name: childId, at: Date.now() }]);
    childId = String(resolved);
  }
  let agentRow: Row = p.agentId ? liveAgentByIdOrName(wctx.db, String(p.agentId)) : null;
  const nodeId = p.nodeId ? String(p.nodeId) : null, nodeRow = nodeId ? table(wctx.db, 'nodes').findOne('id=? AND task_id=?', nodeId, t.id) : null;
  if (nodeId) assertCond(nodeRow && (nodeRow.kind === 'agent' || nodeRow.kind === 'collab'), 'bind/node', 'nodeId must be an agent node of this task.');
  if (!agentRow && nodeRow) {
    const derivedId = nodeRow.assignee_agent_id || (nodeRow.template_node_key && (table(wctx.db, 'node_assignments').findOne('graph_version_id=? AND node_key=?', t.graph_version_id, nodeRow.template_node_key)?.assignee_kind ?? null) === 'l1_owner' ? t.l1_agent_id : null);
    if (derivedId) agentRow = liveAgentById(wctx.db, derivedId);
  }
  agentRow = assertAgentRow(agentRow);
  const nodeSessKey = nodeRow ? (table(wctx.db, 'node_assignments').findOne('graph_version_id=? AND node_key=?', t.graph_version_id, nodeRow.template_node_key)?.session_key ?? null) : null;
  let instance = (nodeSessKey ? table(wctx.db, 'agent_sessions').findOne('task_id=? AND session_key=?', t.id, nodeSessKey) || null : null)
    || table(wctx.db, 'agent_sessions').findOne("task_id=? AND agent_id=? AND role='L2' ORDER BY (session_key IS NOT NULL) DESC, spawned_at LIMIT 1", t.id, agentRow.id) || null;
  /* v0.4.0 M4：同一张表后，运行时钩子 onSubagentStart 可能已给 childId 补了一行「发现行」。
     若工作流预建的会话行存在且没有可复用的活会话：丢弃那条发现行，把 childId 绑回预建行（保留 session_key/model/seq）。
     若已有活会话（reused）则保留发现行（旧用例要求冗余 child 的运行时行仍在），本次不绑新 session_id。 */
  const boundRow = sessionRowBySessionId(wctx.db, childId);
  const reusedSessionId = instance?.session_id && !['closed', 'failed'].includes(String(instance.status)) ? String(instance.session_id) : null;
  let dropBoundRow: Row | null = null;
  if (boundRow && (!instance || instance.id !== boundRow.id)) {
    if (!instance) instance = boundRow;
    else if (!reusedSessionId) dropBoundRow = boundRow;
  }
  let refilled: Row[] = [];
  withImmediateTx(wctx.db, tx => {
    const now = Date.now();
    if (dropBoundRow) absorbDiscoveryRow(tx, childId, instance.id, t.id, now);
    if (!reusedSessionId) {
      if (instance) {
        const prevInst = table(tx, 'agent_sessions').byId(instance.id);
        table(tx, 'agent_sessions').patch(instance.id, { session_id: childId, status: 'running', parent_session_id: prevInst?.parent_session_id ?? actor.sessionId, agent_id: agentRow.id, last_active_at: now, closed_at: null });
      } else {
        const rid = upsertSessionBinding(tx, wctx.workspaceId, { taskId: t.id, role: 'L2', sessionId: childId, parentSessionId: actor.sessionId, agentId: agentRow.id, nodeId });
        if (rid) instance = table(tx, 'agent_sessions').byId(rid);
      }
    } else if (instance) {
      table(tx, 'agent_sessions').patch(instance.id, { agent_id: agentRow.id, status: 'running', last_active_at: now, closed_at: null });
    }
    if (instance && nodeId) {
      table(tx, 'nodes').patchWhere('id=? AND task_id=?', { assignee_session_id: instance.id, assignee_agent_id: agentRow.id, updated_at: now }, nodeId, t.id);
      /* 记录「本会话被明确绑定到该环节」：合并表没有 node_id 绑定列，分区提示词据此在领取前也能注入环节层。 */
      if (!table(tx, 'task_events').exists("task_id=? AND node_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=?", t.id, nodeId, childId)) insertTaskEvent(tx, { taskId: t.id, nodeId, type: 'node.bind', payload: { nodeId, sessionId: childId } });
    }
    if (instance) {
      const cands = nodeId ? table(tx, 'nodes').findAll('id=? AND task_id=?', nodeId, t.id) : table(tx, 'nodes').findAll("task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal'", t.id, instance.id);
      refilled = cands.filter((n: Row) => n && n.kind !== 'human' && n.node_role !== 'end' && n.status !== 'completed' && (n.is_ready === 1 || n.status === 'running'));
      for (const n of refilled) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: reusedSessionId || childId, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, t.id, n.id), payload: { nodeName: n.name, requires: 'self' } });
    }
  });
  const dir = t.temp_dir || ensureTaskDir(wctx.workspace.path, t);
  const l2Prompt = layeredPrompt({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(agentRow), task: t, dir, role: 'L2', agentName: agentRow?.display_name || agentRow?.name || 'L2', extraLines: l2HandoffLines(nodeRow) });
  return { taskId: t.id, childSessionId: childId, nodeId, agentId: agentRow.id, readyNodeIds: refilled.map(n => n.id), l2Prompt, ...(reusedSessionId ? { reused: true, reusedSessionId } : {}) };
}

function assertAgentRow(row: Row) {
  assertCond(row, 'agent/unresolved', '无法确定该 L2 的 Agent 身份：请补传 agentId，或传 nodeId（按节点指派自动推导指派 Agent / 任务负责人 Agent）。', 400);
  return row;
}

function insertDiscoverySession(db: unknown, meta: { id: string; workspaceId: string; taskId: string | null; childId: string; parentId: string; status: string; runtimeName: string; now: number }) {
  insertRow(db, 'agent_sessions', {
    id: meta.id, workspace_id: meta.workspaceId, task_id: meta.taskId, session_key: null, role: 'L2',
    parent_session_id: meta.parentId, agent_id: null, session_id: meta.childId, status: meta.status, last_active_at: meta.now,
    model: '', display_name: '', runtime_name: meta.runtimeName, seq: 0, is_task_owner: 0, spawned_at: meta.now, closed_at: null,
  });
}

export function onSubagentStartDomain(storeManager: StoreManager, state: SessionRuntimeState, info: Row, onChange: () => void) {
  if (!info?.id) return;
  const childId = String(info.id);
  const parent = [info.parentSessionId, info.parentId, typeof info.parent === 'string' ? info.parent : (info.parent?.sessionId ?? info.parent?.id), info.agent?.parentSessionId, info.session?.parentSessionId].find(v => typeof v === 'string' && v);
  if (parent) { const kids = [...(state.dshChildren.get(parent) || [])]; if (!kids.some(c => c.id === childId)) kids.push({ id: childId, name: '', at: Date.now() }); state.dshChildren.set(parent, kids); }
  if (!parent) return;
  for (const store of storeManager.stores.values()) {
    const now = Date.now();
    const existing = sessionRowBySessionId(store.db, childId);
    if (existing) {
      table(store.db, 'agent_sessions').patch(existing.id, { status: 'running', last_active_at: now, closed_at: null });
      return void onChange();
    }
    const parentRow = sessionRowBySessionId(store.db, parent);
    if (!parentRow) continue;
    /* 该运行时会话曾属于本任务、但其实例已换绑到别的会话（崩溃重派后被取代）：不再为它补行。 */
    if (parentRow.task_id && sessionKnownToTask(store.db, parentRow.task_id, childId) && !table(store.db, 'agent_sessions').exists('session_key IS NOT NULL AND session_id=?', childId)) return;
    /* 运行时钩子发现新子会话（未预先绑定）：补一行 L2 会话（session_key 置空，不占工作流会话键）。 */
    insertDiscoverySession(store.db, { id: randomUUID(), workspaceId: store.workspaceId, taskId: parentRow.task_id, childId, parentId: parentRow.session_id, status: 'running', runtimeName: `runtime-${childId}-${randomUUID().slice(0, 8)}`, now });
    return void onChange();
  }
}

export function onSubagentEndDomain(storeManager: StoreManager, _state: SessionRuntimeState, info: Row, onChange: () => void) {
  if (!info?.id) return;
  const childId = String(info.id), kind = classifyRunEnd(info.stopReason), now = Date.now();
  for (const store of storeManager.stores.values()) {
    const row = sessionRowBySessionId(store.db, childId);
    if (!row) continue;
    const taskRow = row.task_id ? table(store.db, 'tasks').byId(row.task_id) : null;
    const closedTask = ['completed', 'terminated'].includes(String(taskRow?.status || ''));
    /* DSH 的「停止」按钮是用户中断当前回合（stopReason 'aborted'），会话本身仍可继续（切模型后「继续推进」）。
       只把它标 idle：保留 session_id / 节点状态 / 租约，不交给 recoverCrashedL2 当成崩溃退回「待领取」重新派生。 */
    const aborted = info.stopReason === 'aborted';
    const status = closedTask ? 'closed' : ((kind === 'turn-end' || aborted) ? 'idle' : (['error', 'refusal'].includes(info.stopReason) ? 'failed' : 'closed'));
    withImmediateTx(store.db, tx => {
      table(tx, 'agent_sessions').patch(row.id, { status, last_active_at: now, closed_at: status === 'idle' ? null : now });
      /* v0.4.0 消息机制 / D2：L2 正常回合停下、但它名下还有没做完的环节 → 给同一个 L2 会话发「继续本环节」，不另派。
         异常终止由引擎的恢复巡检处理（l2-spawn.ts）。 */
      if (row.role === 'L2' && row.task_id && kind === 'turn-end' && status === 'idle') {
        const open = table(tx, 'nodes').findAll("task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND status='running'", row.task_id, row.id);
        for (const n of open) {
          /* 已发问、正在等回答不是「停下未交付」：保持 running，不唤醒、不计续做次数，也不标受阻。
             否则 Agent 会在等答案期间被反复叫醒，只能调用 piline_node_block 把等待标成受阻，形成询问卡与受阻卡并存的假受阻。 */
          const waiting = table(tx, 'human_asks').count("task_id=? AND node_id=? AND status IN ('pending','expired')", row.task_id, n.id);
          if (waiting > 0) continue;
          /* 一次人工解除/自动换会话后重新计数，避免一次受阻后每停一次就立刻再受阻。 */
          const lastReset = table(tx, 'task_events').findOne("task_id=? AND node_id=? AND type IN ('node.respawn','node.resolve','node.reassign') ORDER BY seq DESC LIMIT 1", row.task_id, n.id);
          const tries = Number(table(tx, 'task_events').count('task_id=? AND node_id=? AND type=? AND seq > ?', row.task_id, n.id, 'node.resume', Number(lastReset?.seq || 0)) || 0);
          if (tries >= 2) {
            if (autoRespawnStalledNode(tx, row.task_id, n, now)) continue;
            blockNodeForHuman(tx, row.task_id, n, `执行者多次停下未交付，已自动更换会话仍失败，需要人介入`);
            continue;
          }
          recordRevision(tx, { taskId: row.task_id, nodeId: n.id, eventType: 'node.resume', note: `L2 正常回合结束但环节未完成，让同一个 L2 继续（第 ${tries + 1} 次）`, actorKind: 'engine' });
          enqueueDispatch(tx, { taskId: row.task_id, nodeId: n.id, targetSessionId: childId, targetRole: 'L2', type: 'node.ready', causeId: `resume:${childId}:${tries + 1}`, payload: { nodeName: n.name, requires: 'self', resume: true, note: '你上一轮结束了，但这个环节还没有用 piline_node_complete 交付。请接着完成并交付；如确有做不下去的原因，用 piline_node_block 说明。' } });
        }
      }
    });
    return void onChange();
  }
}
/** v0.4.0 M4：listDescendants 快照不再用于构建树（树直接读 agent_sessions）；仅用于校对——
 *  快照里有、表里没有 session_id、且能归属本工作区任务的会话 → 补一行 L2；快照里没有的运行态不主动改（D19-A）。 */

export async function refreshAgentTreeDomain(wctx: WorkspaceContext, runtime: Row | null, state: SessionRuntimeState, onChange: () => void) {
  const sub = runtime?.subagents, ws = wctx.workspace;
  if (!sub?.listDescendants || !ws) return;
  let slot = state.treeSnapshots.get(wctx.canonicalRoot);
  if (!slot) { slot = { map: new Map(), refreshedAt: 0, refreshing: false, sig: '' }; state.treeSnapshots.set(wctx.canonicalRoot, slot); }
  const l1Roots: string[] = table(wctx.db, 'agent_sessions').findAll("role='L1' AND parent_session_id IS NULL AND session_id IS NOT NULL").map((r: { session_id: unknown }) => String(r.session_id));
  const rootIds: string[] = [...new Set<string>([...(ws.sessionIds || []), ...l1Roots].map(String).filter(Boolean))];
  if (slot.refreshing || Date.now() - slot.refreshedAt < 1500 || !rootIds.length) return;
  slot.refreshing = true;
  try {
    const next = new Map<string, any[]>();
    for (const rootId of rootIds) try { next.set(rootId, (await sub.listDescendants(rootId)) || []); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    let added = 0;
    try { withImmediateTx(wctx.db, tx => {
      const rows = table(tx, 'agent_sessions').findAll();
      const bySid = new Map<string, any>(); for (const r of rows) if (r.session_id) bySid.set(String(r.session_id), r);
      const taskOfSid = new Map<string, string>(); for (const r of rows) if (r.session_id && r.task_id) taskOfSid.set(String(r.session_id), String(r.task_id));
      for (const [rootId, entries] of next) {
        if (!Array.isArray(entries)) continue;
        for (const e of entries) {
          const eid = String(e?.id || ''); if (!eid || bySid.has(eid)) continue;
          /* 归属本工作区任务：沿 parent 链找到表内会话；rootId 本身就是某任务的会话时也可归属。 */
          let parent = e.parentId ? String(e.parentId) : null, taskId = taskOfSid.get(String(rootId)) || null, guard = 0;
          const chain: string[] = [];
          while (parent && guard++ < 20 && !taskId) {
            chain.push(parent);
            if (taskOfSid.has(parent)) { taskId = taskOfSid.get(parent)!; break; }
            const pe = entries.find((x: Row) => String(x.id) === parent);
            parent = pe?.parentId ? String(pe.parentId) : null;
          }
          if (!taskId) continue;
          const id = randomUUID(), now = Date.now();
          insertDiscoverySession(tx, { id, workspaceId: wctx.workspaceId, taskId, childId: eid, parentId: e.parentId ? String(e.parentId) : String(rootId), status: 'idle', runtimeName: `runtime-${eid}-${id.slice(0, 8)}`, now });
          bySid.set(eid, { id, task_id: taskId, role: 'L2', session_id: eid });
          taskOfSid.set(eid, taskId);
          added++;
        }
      }
    }); } catch { /* 服务已关闭 / 库已关：校对失败不产生未处理拒绝（下次打开再校对） */ }
    const sig = [...next].map(([r, list]) => r + ':' + [...list].sort((x, y) => String(x.id).localeCompare(String(y.id))).map(e => `${e.id}<${e.parentId || ''}`).join(',')).join('|');
    const had = slot.map.size > 0;
    slot.map = next; slot.refreshedAt = Date.now();
    if (sig !== slot.sig || added) { slot.sig = sig; if (had || added) onChange(); }
  } finally { slot.refreshing = false; }
}

export function buildAgentTreeFromContext(wctx: WorkspaceContext, _state: SessionRuntimeState, preloaded?: Row) {
  const db = wctx.db;
  const agentsById = byIdMap(preloaded?.agents || agentListRows(db));
  const tasksById = byIdMap(preloaded?.tasks || taskIndexRows(db));
  const rows = (preloaded?.sessions || table(db, 'agent_sessions').findAll('task_id IS NOT NULL')).filter((r: Row) => r.task_id);
  const taskClosed = new Set<string>([...tasksById.values()].filter((t: Row) => ['completed', 'terminated'].includes(t.status)).map((t: Row) => String(t.id)));
  const nodes = new Map<string, Row>();
  for (const r of rows) {
    const ag = r.agent_id ? agentsById.get(r.agent_id) : null, task = tasksById.get(r.task_id), planned = !r.session_id || r.status === 'planned';
    /* 树状态直接用会话枚举：任务已关闭是终态，优先于 running/idle，该任务的会话统一 closed；会话自身 failed 保留 failed。 */
    const treeState = planned ? 'planned' : r.status === 'failed' ? 'failed' : (r.status === 'closed' || taskClosed.has(String(r.task_id))) ? 'closed' : r.status === 'running' ? 'running' : 'idle';
    nodes.set(r.id, {
      sessionId: r.session_id || null, key: r.id, name: r.display_name || r.runtime_name || r.session_key || r.id, label: r.display_name || r.runtime_name || null,
      role: r.role, tier: r.role, depth: 0, parentSessionId: r.parent_session_id || null, taskId: r.task_id, taskDisplayId: task?.displayId || null, taskTitle: task?.title || null,
      nodeId: null, nodeName: null, nodeDisplayId: null, agentId: r.agent_id || null, avatarSeed: ag?.avatarSeed || r.display_name || r.runtime_name || r.id,
      avatarColor: ag?.avatarColor || null, sessionRowId: r.id, sessionIdRef: r.id, runtimeName: r.runtime_name || null, bound: !!r.session_id, runtime: !!r.session_id,
      status: r.status, planned, childrenCount: 0, state: treeState, lastActive: r.last_active_at || null,
      taskClosed: taskClosed.has(String(r.task_id)), archivedAt: r.archived_at ?? null, children: [] as Row[], _parentKey: null as string | null,
    });
  }
  const bySid = new Map<string, Row>(); for (const n of nodes.values()) if (n.sessionId) bySid.set(String(n.sessionId), n);
  const l1ByTask = new Map<string, Row>(); for (const n of nodes.values()) if (n.role === 'L1' && !l1ByTask.has(n.taskId)) l1ByTask.set(n.taskId, n);
  for (const n of nodes.values()) {
    if (n.role === 'L1') continue;
    const p = n.parentSessionId ? bySid.get(String(n.parentSessionId)) : null;
    if (p && p !== n) n._parentKey = p.key;
    else { const l1 = l1ByTask.get(n.taskId); if (l1 && l1 !== n) n._parentKey = l1.key; }
  }
  const roots: Row[] = [];
  for (const n of nodes.values()) { const p = n._parentKey ? nodes.get(n._parentKey) : null; if (p && p !== n) p.children.push(n); else if (n.role === 'L1') roots.push(n); }
  const sortTree = (list: Row[], depth = 0) => {
    list.sort((a, b) => Number(b.lastActive || 0) - Number(a.lastActive || 0) || a.key.localeCompare(b.key));
    for (const n of list) { n.depth = depth; n.childrenCount = n.children.length; delete n._parentKey; sortTree(n.children, depth + 1); }
  };
  sortTree(roots);
  const flat: Row[] = [];
  const walk = (list: Row[]) => { for (const n of list) { flat.push(n); walk(n.children); } };
  walk(roots);
  return { roots, flat, builtAt: Date.now(), source: 'sessions' };
}
