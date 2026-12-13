// Session binding, subagent hooks, BoundedMap caches, and Agent Tree builder.
import { randomUUID } from 'node:crypto';
import { isTopLevelL1 } from './l1-session.js';
import { assertCond, mustGet } from '../core/errors.js';
import { insertRow, withImmediateTx } from '../core/db.js';
import { BoundedMap } from '../core/change-bus.js';
import { type StoreManager, type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch, recordRevision } from '../dispatch.js';
import { getTaskById } from '../repo/task-repo.js';
import { insertTaskNotice, insertToolAudit, upsertSessionBinding } from '../repo/collab-repo.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { blockNodeForHuman, ensureTaskDir, l2HandoffLines, layeredPrompt, nodeDispatchCause } from './task-engine.js';

const SESSION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const normId = (sid: any) => String(sid || '').replace(/^session-/, '');
const pushMap = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
const byIdMap = (rows: any[]) => new Map<string, any>(rows.map(r => [r.id, r]));

export interface SessionRuntimeState {
  dshChildren: BoundedMap<string, Array<{ id: string; name: string; at: number }>>;
  dshActivity: BoundedMap<string, { running: boolean; at: number }>;
  auditSeen: BoundedMap<string, boolean>;
  treeSnapshots: Map<string, { map: Map<string, any[]>; refreshedAt: number; refreshing: boolean; sig: string }>;
}
export const createSessionRuntimeState = (): SessionRuntimeState => ({ dshChildren: new BoundedMap(500), dshActivity: new BoundedMap(2000), auditSeen: new BoundedMap(2000), treeSnapshots: new Map() });
export function roleOfDb(db: any, sessionId: any) {
  const r = db.prepare('SELECT role,status,task_id,node_id,agent_id,agent_instance_id FROM agent_sessions WHERE session_id=?').get(String(sessionId));
  return r ? { role: r.role, sessionId: String(sessionId), taskId: r.task_id, nodeId: r.node_id, agentId: r.agent_id, agentInstanceId: r.agent_instance_id, status: r.status } : { role: 'L0', sessionId: String(sessionId), taskId: null };
}
export const classifyRunEnd = (stopReason: any): 'turn-end' | 'exit' => (['completed', 'max-tokens'].includes(String(stopReason || '')) ? 'turn-end' : 'exit');
export function onAgentStatusDomain(state: SessionRuntimeState, timer: { current: any }, payload: any, onChange: () => void, isClosed: () => boolean) {
  const id = payload?.agent?.id;
  if (!id) return;
  const key = String(id), running = payload.status === 'running', prev = state.dshActivity.get(key);
  state.dshActivity.set(key, { running, at: Date.now() });
  if ((prev && prev.running === running) || timer.current || isClosed()) return;
  timer.current = setTimeout(() => { timer.current = null; if (!isClosed()) try { onChange(); } catch {} }, 1000);
  timer.current?.unref?.();
}
export function auditWriteDomain(state: SessionRuntimeState, db: any, role: string, sessionId: any, tool: string, args: any, ok: boolean, error = '', callId: any = null) {
  if (callId) state.auditSeen.set(callId, true);
  try { insertToolAudit(db, { sessionId: sessionId || '', role: role || '', tool, args, ok, error }); } catch {}
}
export function resumeIfL1ExitedInDb(db: any, taskId: any): boolean {
  if (!taskId) return false;
  const t = db.prepare('SELECT status,status_reason FROM tasks WHERE id=?').get(String(taskId));
  if (!t || t.status !== 'blocked' || t.status_reason !== 'l1-exited') return false;
  withImmediateTx(db, tx => {
    tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=? WHERE id=?").run(Date.now(), taskId);
    recordRevision(tx, { taskId, eventType: 'task.resumed', to: 'running', note: 'L1 恢复活动，Task 自动恢复推进', payload: { reason: 'l1-active-again' } });
  });
  return true;
}
export function requireTaskActorInDb(db: any, sessionId: any, roles: string[], taskId: string | null = null, onResumed?: () => void) {
  const actor = roleOfDb(db, sessionId);
  if (actor.taskId) try { if (resumeIfL1ExitedInDb(db, actor.taskId) && onResumed) onResumed(); } catch {}
  assertCond(actor.status !== 'closed' && actor.status !== 'failed', 'actor/inactive', 'This session binding is closed or failed.', 403);
  assertCond(roles.includes(actor.role), 'actor/role', `This tool requires role ${roles.join(' or ')}.`, 403);
  if (actor.role !== 'L0') {
    assertCond(actor.taskId, 'actor/unbound', 'This session is not bound to a task.', 403);
    assertCond(!taskId || taskId === actor.taskId, 'actor/task', 'Cross-task access is forbidden.', 403);
  }
  return actor;
}

export async function bindL2Domain(wctx: WorkspaceContext, actor: any, p: any, callerAgent: any, runtime: any, state: SessionRuntimeState) {
  const t = getTaskById(wctx.db, actor.taskId);
  let childId = String(p.childSessionId || '').trim();
  assertCond(childId, 'bind/child', 'childSessionId is required.');
  const runtimeKids = state.dshChildren.get(actor.sessionId) || [];
  if (!runtimeKids.some(c => c.id === childId) && !(SESSION_UUID_RE.test(childId) && wctx.db.prepare('SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?').get(childId, actor.sessionId))) {
    const sub = runtime?.subagents;
    let resolved: any = null;
    if (sub?.resolveName && callerAgent) try { resolved = await sub.resolveName(callerAgent, childId); } catch {}
    if (!resolved && sub?.listDescendants) for (const root of [...new Set([actor.sessionId, wctx.workspace.sessionIds?.[0]].filter(Boolean))]) { try { resolved = (await sub.listDescendants(root)).find((d: any) => String(d.id) === childId || String(d.name || '') === childId)?.id || null; } catch {} if (resolved) break; }
    if (!resolved) {
      let names = ''; try { const nm = sub?.namesOf?.(callerAgent); if (nm) names = JSON.stringify(nm); } catch {}
      assertCond(false, 'bind/unknown-child', 'childSessionId 不是本 L1 的已知子会话；可用子 Agent：' + (names || '(运行时未提供名单)') + '。如果传的是名字（如 luna-t002），请改传派生子会话的 id，不是名字。', 403);
    }
    state.dshChildren.set(actor.sessionId, [...runtimeKids.filter(c => c.id !== resolved), { id: String(resolved), name: childId, at: Date.now() }]);
    childId = String(resolved);
  }
  let agentRow: any = p.agentId ? mustGet(wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)").get(String(p.agentId), String(p.agentId), String(p.agentId)), 'bind/agent', 'agentId must be a workspace agent (id, name or display name).', 400) : null;
  const nodeId = p.nodeId ? String(p.nodeId) : null, nodeRow = nodeId ? wctx.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(nodeId, t.id) : null;
  if (nodeId) assertCond(nodeRow && (nodeRow.kind === 'agent' || nodeRow.kind === 'collab'), 'bind/node', 'nodeId must be an agent node of this task.');
  if (!agentRow && nodeRow) {
    const derivedId = nodeRow.assignee_agent_id || (nodeRow.template_node_key && wctx.db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(t.graph_version_id, nodeRow.template_node_key)?.assignee_kind === 'l1_owner' ? t.l1_agent_id : null);
    if (derivedId) agentRow = wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(derivedId) || null;
  }
  agentRow = mustGet(agentRow, 'agent/unresolved', '无法确定该 L2 的 Agent 身份：请补传 agentId，或传 nodeId（按节点指派自动推导指派 Agent / 任务负责人 Agent）。', 400);
  /* v0.4 M2：优先按节点的 session_key 找实例（同 Agent 多会话各自独立）；
     拿不到 session_key 或该键无实例（老数据）时回落 (task_id, agent_id)，保持兼容。 */
  const nodeSessKey = nodeRow ? (wctx.db.prepare('SELECT session_key FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(t.graph_version_id, nodeRow.template_node_key)?.session_key || null) : null;
  const instance = (nodeSessKey ? wctx.db.prepare('SELECT * FROM agent_instances WHERE task_id=? AND session_key=?').get(t.id, nodeSessKey) : null)
    || wctx.db.prepare('SELECT * FROM agent_instances WHERE task_id=? AND agent_id=?').get(t.id, agentRow.id) || null;
  const reusedSessionId = instance?.session_id && wctx.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND status NOT IN ('closed','failed')").get(instance.session_id) ? String(instance.session_id) : null;
  let refilled: any[] = [];
  withImmediateTx(wctx.db, tx => {
    const now = Date.now();
    if (!reusedSessionId) {
      upsertSessionBinding(tx, wctx.workspaceId, { taskId: t.id, role: 'L2', sessionId: childId, parentSessionId: actor.sessionId, agentId: agentRow.id, agentInstanceId: instance?.id || null, nodeId });
      if (instance) tx.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=?").run(childId, instance.id);
    } else {
      tx.prepare('UPDATE agent_sessions SET agent_id=COALESCE(?, agent_id), agent_instance_id=COALESCE(?, agent_instance_id), updated_at=? WHERE session_id=?').run(agentRow.id, instance?.id || null, now, childId);
      if (nodeId) tx.prepare("UPDATE agent_sessions SET node_id=?, status='active', updated_at=? WHERE session_id=?").run(nodeId, now, reusedSessionId);
    }
    if (instance) {
      const cands = nodeId ? tx.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').all(nodeId, t.id) : tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_agent_instance_id=? AND kind IN ('agent','collab') AND node_role='normal'").all(t.id, instance.id);
      refilled = cands.filter((n: any) => n && n.kind !== 'human' && n.node_role !== 'end' && n.status !== 'completed' && (n.is_ready === 1 || n.status === 'running'));
      for (const n of refilled) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: reusedSessionId || childId, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, t.id, n.id), payload: { nodeName: n.name, requires: 'self' } });
    }
  });
  const dir = t.temp_dir || ensureTaskDir(wctx.workspace.path, t);
  const l2Prompt = layeredPrompt({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(agentRow), task: t, dir, role: 'L2', agentName: agentRow?.display_name || agentRow?.name || 'L2', extraLines: l2HandoffLines(nodeRow) });
  return { taskId: t.id, childSessionId: childId, nodeId, agentId: agentRow.id, readyNodeIds: refilled.map(n => n.id), l2Prompt, ...(reusedSessionId ? { reused: true, reusedSessionId } : {}) };
}

export function onSubagentStartDomain(storeManager: StoreManager, state: SessionRuntimeState, info: any, onChange: () => void) {
  if (!info?.id) return;
  const childId = String(info.id);
  const parent = [info.parentSessionId, info.parentId, typeof info.parent === 'string' ? info.parent : (info.parent?.sessionId ?? info.parent?.id), info.agent?.parentSessionId, info.session?.parentSessionId].find(v => typeof v === 'string' && v);
  if (parent) { const kids = [...(state.dshChildren.get(parent) || [])]; if (!kids.some(c => c.id === childId)) kids.push({ id: childId, name: '', at: Date.now() }); state.dshChildren.set(parent, kids); }
  state.dshActivity.set(childId, { running: true, at: Date.now() });
  if (!parent) return;
  for (const store of storeManager.stores.values()) {
    const row = store.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(parent);
    if (!row) continue;
    insertRow(store.db, 'agent_sessions', { id: randomUUID(), workspace_id: store.workspaceId, task_id: row.task_id ?? null, role: row.role === 'L0' ? 'L1' : 'L2', session_id: childId, parent_session_id: parent, status: 'active' }, true);
    if (row.task_id) try { resumeIfL1ExitedInDb(store.db, row.task_id); } catch {}
    return void onChange();
  }
}
export function onSubagentEndDomain(storeManager: StoreManager, state: SessionRuntimeState, info: any, onChange: () => void) {
  if (!info?.id) return;
  const childId = String(info.id), kind = classifyRunEnd(info.stopReason);
  state.dshActivity.set(childId, { running: false, at: Date.now() });
  const status = kind === 'turn-end' ? 'idle' : (['error', 'refusal'].includes(info.stopReason) ? 'failed' : 'closed');
  for (const store of storeManager.stores.values()) {
    const row = store.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(childId);
    if (!row) continue;
    withImmediateTx(store.db, tx => {
      tx.prepare('UPDATE agent_sessions SET status=?, updated_at=? WHERE id=?').run(status, Date.now(), row.id);
      if (row.role === 'L1' && row.task_id && kind === 'exit' && !isTopLevelL1(store.db, childId)) {
        const t = tx.prepare('SELECT * FROM tasks WHERE id=?').get(row.task_id);
        if (t && !['completed', 'terminated'].includes(t.status)) {
          tx.prepare("UPDATE tasks SET status='blocked', status_reason='l1-exited', updated_at=? WHERE id=?").run(Date.now(), t.id);
          recordRevision(tx, { taskId: t.id, eventType: 'agent.exited', note: `L1 退出（${info.stopReason || 'unknown'}），Task blocked`, payload: { role: 'L1', stopReason: info.stopReason || '' } });
          insertTaskNotice(tx, { taskId: t.id, actorSessionId: 'engine', kind: 'escalate', level: 'warn', title: `L1 已退出（${info.stopReason || 'unknown'}），Task 已阻塞，需要人工介入` });
        }
      }
      /* v0.4.0 消息机制：L2 结束不再叫醒 L1（没有 agent.exited）。
         D2：L2 正常回合停下、但它名下还有没做完的环节 → 给同一个 L2 会话发「继续本环节」，不另派。
         异常终止由引擎的恢复巡检处理（l2-spawn.ts）。 */
      if (row.role === 'L2' && row.task_id && kind === 'turn-end' && status === 'idle') {
        const open = tx.prepare("SELECT n.* FROM nodes n WHERE n.task_id=? AND n.assignee_agent_instance_id=? AND n.kind IN ('agent','collab') AND n.status='running'").all(row.task_id, row.agent_instance_id || '');
        for (const n of open) {
          const tries = Number(tx.prepare('SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type=?').get(row.task_id, n.id, 'node.resume')?.c || 0);
          if (tries >= 2) { blockNodeForHuman(tx, row.task_id, n, `执行者两次停下后环节仍未完成，需要人介入`); continue; }
          recordRevision(tx, { taskId: row.task_id, nodeId: n.id, eventType: 'node.resume', note: `L2 正常回合结束但环节未完成，让同一个 L2 继续（第 ${tries + 1} 次）`, actorKind: 'engine' });
          enqueueDispatch(tx, { taskId: row.task_id, nodeId: n.id, targetSessionId: childId, targetRole: 'L2', type: 'node.ready', causeId: `resume:${childId}:${tries + 1}`, payload: { nodeName: n.name, requires: 'self', resume: true, note: '你上一轮结束了，但这个环节还没有用 piline_node_complete 交付。请接着完成并交付；如确有做不下去的原因，用 piline_node_block 说明。' } });
        }
      }
    });
    return void onChange();
  }
}
export async function refreshAgentTreeDomain(wctx: WorkspaceContext, runtime: any, state: SessionRuntimeState, onChange: () => void) {
  const sub = runtime?.subagents, ws = wctx.workspace;
  if (!sub?.listDescendants || !ws) return;
  let slot = state.treeSnapshots.get(wctx.canonicalRoot);
  if (!slot) { slot = { map: new Map(), refreshedAt: 0, refreshing: false, sig: '' }; state.treeSnapshots.set(wctx.canonicalRoot, slot); }
  const l1Roots: string[] = wctx.db.prepare("SELECT session_id FROM agent_sessions WHERE role='L1' AND parent_session_id IS NULL").all().map((r: any) => String(r.session_id));
  const rootIds: string[] = [...new Set<string>([...(ws.sessionIds || []), ...l1Roots].map(String).filter(Boolean))];
  if (slot.refreshing || Date.now() - slot.refreshedAt < 1500 || !rootIds.length) return;
  slot.refreshing = true;
  try {
    const next = new Map<string, any[]>();
    for (const rootId of rootIds) try { next.set(rootId, (await sub.listDescendants(rootId)) || []); } catch {}
    const sig = [...next].map(([r, list]) => r + ':' + [...list].sort((x, y) => String(x.id).localeCompare(String(y.id))).map(e => `${e.id}<${e.parentId || ''}`).join(',')).join('|');
    const had = slot.map.size > 0;
    slot.map = next; slot.refreshedAt = Date.now();
    if (sig !== slot.sig) { slot.sig = sig; if (had) onChange(); }
  } finally { slot.refreshing = false; }
}

const treeStatusOf = (b: any, act: any) => b?.status === 'failed' ? 'failed' : (b?.status === 'closed' || b?.status === 'completed') ? 'completed' : act?.running === true ? 'running' : act?.running === false ? 'idle' : (b?.status === 'active' ? 'idle' : (b?.status || 'inactive'));
export function buildAgentTreeFromContext(wctx: WorkspaceContext, state: SessionRuntimeState, preloaded?: any) {
  const db = wctx.db;
  const agentsById = byIdMap(preloaded?.agents || db.prepare('SELECT id,name,display_name displayName,role,avatar_seed avatarSeed,avatar_color avatarColor FROM agents').all());
  const tasksById = byIdMap(preloaded?.tasks || db.prepare('SELECT id,display_id displayId,title,status FROM tasks').all());
  const nodeList = preloaded?.nodes || db.prepare('SELECT id,display_id displayId,name,assignee_agent_instance_id assigneeAgentInstanceId,updated_at updatedAt FROM nodes').all();
  const nodesById = byIdMap(nodeList), taskClosed = new Set([...tasksById.values()].filter(t => ['completed', 'terminated'].includes(t.status)).map(t => t.id));
  const leaseBySession = new Map<string, any>(), nodesByInst = new Map<string, number[]>(), nodes = new Map<string, any>();
  for (const l of (preloaded?.leases || db.prepare('SELECT * FROM node_leases').all())) if (!leaseBySession.has(l.session_id)) leaseBySession.set(l.session_id, l);
  const bindings = preloaded?.sessions ? [...preloaded.sessions].reverse() : db.prepare('SELECT * FROM agent_sessions ORDER BY bound_at').all();
  const instances = preloaded?.instances ? [...preloaded.instances].filter((i: any) => i.task_id).reverse() : db.prepare('SELECT ai.*, t.display_id taskDisplay FROM agent_instances ai LEFT JOIN tasks t ON t.id=ai.task_id WHERE ai.task_id IS NOT NULL ORDER BY ai.spawned_at').all();
  const instById = byIdMap(instances);
  for (const nn of nodeList) if (nn.assigneeAgentInstanceId) pushMap(nodesByInst, nn.assigneeAgentInstanceId, Number(nn.updatedAt) || 0);
  const push = (openId: any, key?: string) => {
    if (!openId) return null;
    const k = key || normId(openId);
    return nodes.get(k) || nodes.set(k, { key: k, openId: String(openId), name: '', role: null, tier: null, parentKey: null, taskId: null, nodeId: null, status: 'inactive', boundAt: 0, children: [], planned: false, runtime: false, depth: 0 }).get(k);
  };
  const snapshot = state.treeSnapshots.get(wctx.canonicalRoot)?.map || null, rootIds: string[] = [];
  if (snapshot?.size) {
    for (const [rootId, entries] of snapshot) {
      if (!Array.isArray(entries)) continue;
      const root = Object.assign(push(rootId), { role: 'L0', tier: 'L0', runtime: true });
      rootIds.push(root.key);
      for (const e of entries) Object.assign(push(e.id), { runtime: true, parentKey: e.parentId ? normId(e.parentId) : root.key, depth: Number(e.depth) || 0, runtimeName: e.path || e.name || e.label || '' });
    }
  } else for (const sid of wctx.workspace?.sessionIds || []) { const r = Object.assign(push(sid), { role: 'L0', tier: 'L0' }); rootIds.push(r.key); }
  for (const r of bindings) {
    let n = nodes.get(normId(r.session_id));
    if (!n) { if (snapshot?.size && (!r.task_id || taskClosed.has(r.task_id))) continue; n = Object.assign(push(r.session_id), { parentKey: r.parent_session_id ? normId(r.parent_session_id) : null }); }
    Object.assign(n, { binding: r, role: r.role || n.role, tier: n.tier || r.role, taskId: n.taskId || r.task_id || null, nodeId: n.nodeId || r.node_id || leaseBySession.get(r.session_id)?.node_id || null, boundAt: r.bound_at || n.boundAt });
    if (r.parent_session_id && !n.runtime) n.parentKey = normId(r.parent_session_id);
  }
  for (const ai of instances) {
    if (ai.session_id && nodes.has(normId(ai.session_id))) { const n = nodes.get(normId(ai.session_id)); Object.assign(n, { instanceId: ai.id, tier: n.tier || ai.kind, role: n.role || ai.kind, taskId: n.taskId || ai.task_id }); }
    else if (!ai.session_id) {
      const pSid = ai.parent_agent_instance_id ? instById.get(ai.parent_agent_instance_id)?.session_id : null;
      Object.assign(push(`planned:${ai.id}`, `planned:${ai.id}`), { role: ai.kind, tier: ai.kind, taskId: ai.task_id, taskDisplayId: ai.taskDisplay || null, displayName: ai.display_name || '', runtimeName: ai.runtime_name, status: 'unbound', planned: true, instanceId: ai.id, parentKey: pSid && nodes.has(normId(pSid)) ? normId(pSid) : null });
    }
  }
  const l0ByTask = new Map<string, any>(), l1ByTask = new Map<string, any[]>();
  for (const n of nodes.values()) { if (!n.taskId) continue; if (n.role === 'L0' && !l0ByTask.has(n.taskId)) l0ByTask.set(n.taskId, n); if (n.role === 'L1') pushMap(l1ByTask, n.taskId, n); }
  for (const n of nodes.values()) {
    if (n.role !== 'L0' && (!n.parentKey || !nodes.has(n.parentKey) || nodes.get(n.parentKey) === n)) {
      n.parentKey = null;
      /* v0.4.0：顶层 L1（parent_session_id 为 NULL）与主对话平级，留作根；只有旧的子代理形态 L1 挂在 L0 下。 */
      if (n.role === 'L1' && n.binding && n.binding.parent_session_id) n.parentKey = (n.taskId && l0ByTask.get(n.taskId)?.key) || (rootIds.length === 1 ? rootIds[0] : null);
      else if (n.role === 'L2' || n.role === 'L3') {
        const l1s = n.taskId ? (l1ByTask.get(n.taskId) || []) : [];
        const lease = l1s.length > 1 && n.nodeId ? [...leaseBySession.values()].find(l => l.node_id === n.nodeId && l1s.some(p => p.key === normId(l.session_id))) : null;
        n.parentKey = ((lease && l1s.find(p => p.key === normId(lease.session_id))) || l1s[0])?.key || null;
      }
    }
    const ai = n.instanceId ? instById.get(n.instanceId) : null, agentId = ai?.agent_id || n.binding?.agent_id || null;
    const ag = agentId ? agentsById.get(agentId) : null, task = n.taskId ? tasksById.get(n.taskId) : null, act = state.dshActivity.get(n.openId) || state.dshActivity.get(n.key);
    Object.assign(n, {
      agentId: agentId || undefined, avatarSeed: ag?.avatarSeed || ai?.display_name || ag?.name || n.runtimeName || n.key, avatarColor: ag?.avatarColor || undefined,
      displayName: ai?.display_name || ag?.displayName || ag?.name || '', instanceHandle: ai?.runtime_name || null, taskDisplayId: task?.displayId || n.taskDisplayId || null,
      taskTitle: task?.title || null, nodeName: n.nodeId ? (nodesById.get(n.nodeId)?.name || null) : null, bound: Boolean(ai || n.binding?.agent_id), agentRole: ag?.role || null,
      instanceClosed: ai?.status === 'closed', lastActive: Math.max(Number(n.binding?.updated_at) || 0, Number(ai?.spawned_at) || 0, ...(n.instanceId ? (nodesByInst.get(n.instanceId) || []) : [])),
      status: n.planned ? (act?.running === true ? 'running' : 'unbound') : (n.runtime && !n.binding) ? (act?.running === true ? 'running' : 'idle') : (n.openId === String(wctx.sessionId || '') ? 'running' : treeStatusOf(n.binding, act)),
    });
    n.name = n.displayName || n.runtimeName || ''; delete n.binding;
  }
  for (const n of [...nodes.values()]) if (!n.bound && n.role !== 'L0') nodes.delete(n.key);
  const roots: any[] = [];
  for (const n of nodes.values()) { const p = n.parentKey ? nodes.get(n.parentKey) : null; if (p && p !== n) p.children.push(n); else roots.push(n); }
  const touch = (n: any): number => { for (const c of n.children) n.lastActive = Math.max(n.lastActive || 0, touch(c)); return n.lastActive || 0; };
  const sortTree = (list: any[], d = 0) => { list.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0) || (a.boundAt || 0) - (b.boundAt || 0) || a.key.localeCompare(b.key)); for (const n of list) { n.depth = d; sortTree(n.children, d + 1); } };
  roots.forEach(touch); sortTree(roots);
  const serialize = (n: any): any => ({
    sessionId: n.openId, key: n.key, name: n.name || '', label: n.name || null, role: n.role, tier: n.tier, depth: n.depth,
    parentSessionId: n.parentKey || null, taskId: n.taskId, taskDisplayId: n.taskDisplayId, taskTitle: n.taskTitle || null,
    nodeId: n.nodeId, nodeName: n.nodeName, nodeDisplayId: n.nodeId || null, agentId: n.agentId || null, avatarSeed: n.avatarSeed, avatarColor: n.avatarColor || null,
    instanceId: n.instanceHandle, bound: n.bound, runtime: n.runtime, status: n.status, planned: n.planned, childrenCount: n.children.length,
    state: n.role === 'L0' ? (n.status === 'running' ? 'running' : 'idle') : n.planned ? 'planned' : (n.instanceClosed || (n.taskId && taskClosed.has(n.taskId)) || n.status === 'completed') ? 'done' : n.status === 'running' ? 'running' : 'idle',
    agentRole: n.agentRole, lastActive: n.lastActive || null, taskClosed: n.taskId ? taskClosed.has(n.taskId) : false, children: n.children.map(serialize),
  });
  const flatten = (list: any[]): any[] => list.flatMap(n => [serialize(n), ...flatten(n.children)]);
  return { roots: roots.map(serialize), flat: flatten(roots), builtAt: Date.now(), source: snapshot?.size ? 'runtime' : 'bindings' };
}
