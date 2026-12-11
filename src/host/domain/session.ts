// Session binding, subagent hooks, BoundedMap caches, and Agent Tree builder.
// Keys dshTreeSnapshot by canonicalRoot to isolate concurrent workspaces.

import { randomUUID } from 'node:crypto';
import { PilineError } from '../core/errors.js';
import { insertRow, withImmediateTx } from '../core/db.js';
import { BoundedMap } from '../core/change-bus.js';
import { type StoreManager, type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch, recordRevision } from '../dispatch.js';
import { getTaskById } from '../repo/task-repo.js';
import { insertTaskNotice, insertToolAudit, upsertSessionBinding } from '../repo/collab-repo.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { ensureTaskDir, l2HandoffLines, layeredPrompt, nodeDispatchCause } from './task-engine.js';

const SESSION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const normId = (sid: any) => String(sid || '').replace(/^session-/, '');

export interface SessionRuntimeState {
  dshChildren: BoundedMap<string, Array<{ id: string; name: string; at: number }>>;
  dshActivity: BoundedMap<string, { running: boolean; at: number }>;
  auditSeen: BoundedMap<string, boolean>;
  treeSnapshots: Map<string, { map: Map<string, any[]>; refreshedAt: number; refreshing: boolean; sig: string }>;
}

export const createSessionRuntimeState = (): SessionRuntimeState => ({
  dshChildren: new BoundedMap(500),
  dshActivity: new BoundedMap(2000),
  auditSeen: new BoundedMap(2000),
  treeSnapshots: new Map(),
});

export function roleOfDb(db: any, sessionId: any) {
  const r = db.prepare('SELECT role,status,task_id,node_id,agent_id,agent_instance_id FROM agent_sessions WHERE session_id=?').get(String(sessionId));
  return r
    ? { role: r.role, sessionId: String(sessionId), taskId: r.task_id, nodeId: r.node_id, agentId: r.agent_id, agentInstanceId: r.agent_instance_id, status: r.status }
    : { role: 'L0', sessionId: String(sessionId), taskId: null };
}

export const classifyRunEnd = (stopReason: any): 'turn-end' | 'exit' =>
  (['completed', 'max-tokens'].includes(String(stopReason || '')) ? 'turn-end' : 'exit');

/* Coalesce running/idle flips inside a trailing 1s window so an L2 churn burst
   costs a single revision bump instead of one push per hook tick. */
export function onAgentStatusDomain(state: SessionRuntimeState, timer: { current: any }, payload: any, onChange: () => void, isClosed: () => boolean) {
  const id = payload?.agent?.id;
  if (!id) return;
  const key = String(id), running = payload.status === 'running', prev = state.dshActivity.get(key);
  state.dshActivity.set(key, { running, at: Date.now() });
  if ((prev && prev.running === running) || timer.current || isClosed()) return;
  timer.current = setTimeout(() => { timer.current = null; if (!isClosed()) try { onChange(); } catch {} }, 1000);
  if (typeof timer.current?.unref === 'function') timer.current.unref();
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
  if (actor.status === 'closed' || actor.status === 'failed') throw new PilineError('actor/inactive', 'This session binding is closed or failed.', 403);
  if (!roles.includes(actor.role)) throw new PilineError('actor/role', `This tool requires role ${roles.join(' or ')}.`, 403);
  if (actor.role !== 'L0') {
    if (!actor.taskId) throw new PilineError('actor/unbound', 'This session is not bound to a task.', 403);
    if (taskId && taskId !== actor.taskId) throw new PilineError('actor/task', 'Cross-task access is forbidden.', 403);
  }
  return actor;
}

export async function bindL2Domain(wctx: WorkspaceContext, actor: any, p: any, callerAgent: any, runtime: any, state: SessionRuntimeState) {
  const t = getTaskById(wctx.db, actor.taskId);
  let childId = String(p.childSessionId || '').trim();
  if (!childId) throw new PilineError('bind/child', 'childSessionId is required.');

  const runtimeKids = state.dshChildren.get(actor.sessionId) || [];
  const known = runtimeKids.some(c => c.id === childId)
    || (SESSION_UUID_RE.test(childId) && !!wctx.db.prepare('SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?').get(childId, actor.sessionId));
  if (!known) {
    const sub = runtime?.subagents;
    let resolved: any = null;
    if (sub?.resolveName && callerAgent) try { resolved = await sub.resolveName(callerAgent, childId); } catch {}
    if (!resolved && sub?.listDescendants) {
      try {
        const hit = (await sub.listDescendants(wctx.workspace.sessionIds?.[0] || actor.sessionId)).find((d: any) => String(d.id) === childId || String(d.name || '') === childId);
        if (hit) resolved = hit.id;
      } catch {}
    }
    if (!resolved) {
      let names = '';
      try { const nm = sub?.namesOf?.(callerAgent); if (nm) names = JSON.stringify(nm); } catch {}
      throw new PilineError('bind/unknown-child', 'childSessionId 不是本 L1 的已知子会话；可用子 Agent：' + (names || '(运行时未提供名单)') + '。如果传的是名字（如 luna-t002），请改传派生子会话的 id，不是名字。', 403);
    }
    const kids = [...runtimeKids];
    if (!kids.some(c => c.id === resolved)) kids.push({ id: String(resolved), name: childId, at: Date.now() });
    state.dshChildren.set(actor.sessionId, kids);
    childId = String(resolved);
  }

  let agentRow: any = null;
  if (p.agentId) {
    const want = String(p.agentId);
    agentRow = wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)").get(want, want, want);
    if (!agentRow) throw new PilineError('bind/agent', 'agentId must be a workspace agent (id, name or display name).', 400);
  }
  const nodeId = p.nodeId ? String(p.nodeId) : null;
  const nodeRow = nodeId ? wctx.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(nodeId, t.id) : null;
  if (nodeId && (!nodeRow || (nodeRow.kind !== 'agent' && nodeRow.kind !== 'collab'))) throw new PilineError('bind/node', 'nodeId must be an agent node of this task.', 400);
  if (!agentRow && nodeRow) {
    const derivedId = nodeRow.assignee_agent_id
      || (nodeRow.template_node_key && wctx.db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(t.graph_version_id, nodeRow.template_node_key)?.assignee_kind === 'l1_owner' ? t.l1_agent_id : null);
    if (derivedId) agentRow = wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(derivedId) || null;
  }
  if (!agentRow) throw new PilineError('agent/unresolved', '无法确定该 L2 的 Agent 身份：请补传 agentId，或传 nodeId（按节点指派自动推导指派 Agent / 任务负责人 Agent）。', 400);

  const instance = wctx.db.prepare('SELECT * FROM agent_instances WHERE task_id=? AND agent_id=?').get(t.id, agentRow.id);
  const reusedSessionId = instance?.session_id && wctx.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND status NOT IN ('closed','failed')").get(instance.session_id)
    ? String(instance.session_id) : null;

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
      const candidates = nodeId
        ? tx.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').all(nodeId, t.id)
        : tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_agent_instance_id=? AND kind IN ('agent','collab') AND node_role='normal'").all(t.id, instance.id);
      refilled = candidates.filter((n: any) => n && n.kind !== 'human' && n.node_role !== 'end' && n.status !== 'completed' && (n.is_ready === 1 || n.status === 'running'));
      for (const n of refilled) {
        enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: reusedSessionId || childId, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, t.id, n.id), payload: { nodeName: n.name, requires: 'self' } });
      }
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
  if (parent) {
    const kids = [...(state.dshChildren.get(parent) || [])];
    if (!kids.some(c => c.id === childId)) kids.push({ id: childId, name: '', at: Date.now() });
    state.dshChildren.set(parent, kids);
  }
  state.dshActivity.set(childId, { running: true, at: Date.now() });
  if (!parent) return;
  for (const store of storeManager.stores.values()) {
    const row = store.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(parent);
    if (!row) continue;
    insertRow(store.db, 'agent_sessions', { id: randomUUID(), workspace_id: store.workspaceId, task_id: row.task_id ?? null, role: row.role === 'L0' ? 'L1' : 'L2', session_id: childId, parent_session_id: parent, status: 'active' }, true);
    if (row.task_id) try { resumeIfL1ExitedInDb(store.db, row.task_id); } catch {}
    onChange();
    return;
  }
}

export function onSubagentEndDomain(storeManager: StoreManager, state: SessionRuntimeState, info: any, onChange: () => void) {
  if (!info?.id) return;
  const childId = String(info.id);
  state.dshActivity.set(childId, { running: false, at: Date.now() });
  const kind = classifyRunEnd(info.stopReason);
  const status = kind === 'turn-end' ? 'idle' : (['error', 'refusal'].includes(info.stopReason) ? 'failed' : 'closed');
  for (const store of storeManager.stores.values()) {
    const row = store.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(childId);
    if (!row) continue;
    withImmediateTx(store.db, tx => {
      tx.prepare('UPDATE agent_sessions SET status=?, updated_at=? WHERE id=?').run(status, Date.now(), row.id);
      if (row.role === 'L1' && row.task_id && kind === 'exit') {
        const t = tx.prepare('SELECT * FROM tasks WHERE id=?').get(row.task_id);
        if (t && !['completed', 'terminated'].includes(t.status)) {
          tx.prepare("UPDATE tasks SET status='blocked', status_reason='l1-exited', updated_at=? WHERE id=?").run(Date.now(), t.id);
          recordRevision(tx, { taskId: t.id, eventType: 'agent.exited', note: `L1 退出（${info.stopReason || 'unknown'}），Task blocked`, payload: { role: 'L1', stopReason: info.stopReason || '' } });
          insertTaskNotice(tx, { taskId: t.id, actorSessionId: 'engine', kind: 'escalate', level: 'warn', title: `L1 已退出（${info.stopReason || 'unknown'}），Task 已阻塞，需要人工介入` });
        }
      }
      if (row.role === 'L2' && row.task_id) {
        const l1 = tx.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(row.task_id)?.session_id;
        if (l1) enqueueDispatch(tx, { taskId: row.task_id, targetSessionId: l1, targetRole: 'L1', type: 'agent.exited', causeId: `exit:${childId}:${Date.now()}`, payload: { role: 'L2', stopReason: info.stopReason || '' } });
      }
    });
    onChange();
    return;
  }
}

export async function refreshAgentTreeDomain(wctx: WorkspaceContext, runtime: any, state: SessionRuntimeState, onChange: () => void) {
  const sub = runtime?.subagents, ws = wctx.workspace;
  if (!sub?.listDescendants || !ws) return;
  let slot = state.treeSnapshots.get(wctx.canonicalRoot);
  if (!slot) { slot = { map: new Map(), refreshedAt: 0, refreshing: false, sig: '' }; state.treeSnapshots.set(wctx.canonicalRoot, slot); }
  if (slot.refreshing || Date.now() - slot.refreshedAt < 1500) return;
  const rootIds: string[] = [...new Set<string>((ws.sessionIds || []).map(String).filter(Boolean))];
  if (!rootIds.length) return;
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

function treeStatusOf(binding: any, act: any) {
  if (binding?.status === 'failed') return 'failed';
  if (binding?.status === 'closed' || binding?.status === 'completed') return 'completed';
  if (act?.running === true) return 'running';
  if (act?.running === false) return 'idle';
  return binding?.status === 'active' ? 'idle' : (binding?.status || 'inactive');
}

export function buildAgentTreeFromContext(wctx: WorkspaceContext, state: SessionRuntimeState, preloaded?: any) {
  const db = wctx.db;
  const agentsById = new Map<string, any>((preloaded?.agents || db.prepare('SELECT id,name,display_name displayName,role,avatar_seed avatarSeed,avatar_color avatarColor FROM agents').all()).map((a: any) => [a.id, a]));
  const tasksById = new Map<string, any>((preloaded?.tasks || db.prepare('SELECT id,display_id displayId,title,status FROM tasks').all()).map((t: any) => [t.id, t]));
  const nodeList = preloaded?.nodes || db.prepare('SELECT id,display_id displayId,name,assignee_agent_instance_id assigneeAgentInstanceId,updated_at updatedAt FROM nodes').all();
  const nodesById = new Map<string, any>(nodeList.map((n: any) => [n.id, n]));
  const taskClosed = new Set([...tasksById.values()].filter(t => ['completed', 'terminated'].includes(t.status)).map(t => t.id));
  const leaseBySession = new Map<string, any>();
  for (const l of (preloaded?.leases || db.prepare('SELECT * FROM node_leases').all())) if (!leaseBySession.has(l.session_id)) leaseBySession.set(l.session_id, l);
  const bindings = preloaded?.sessions ? [...preloaded.sessions].reverse() : db.prepare('SELECT * FROM agent_sessions ORDER BY bound_at').all();
  const instances = preloaded?.instances ? [...preloaded.instances].filter((i: any) => i.task_id).reverse() : db.prepare('SELECT ai.*, t.display_id taskDisplay FROM agent_instances ai LEFT JOIN tasks t ON t.id=ai.task_id WHERE ai.task_id IS NOT NULL ORDER BY ai.spawned_at').all();
  const instById = new Map<string, any>(instances.map((i: any) => [i.id, i]));
  const nodesByInst = new Map<string, number[]>();
  for (const nn of nodeList) {
    if (!nn.assigneeAgentInstanceId) continue;
    const arr = nodesByInst.get(nn.assigneeAgentInstanceId) || []; arr.push(Number(nn.updatedAt) || 0); nodesByInst.set(nn.assigneeAgentInstanceId, arr);
  }

  const nodes = new Map<string, any>();
  const push = (openId: any, key?: string) => {
    if (!openId) return null;
    const k = key || normId(openId);
    let node = nodes.get(k);
    if (!node) { node = { key: k, openId: String(openId), name: '', role: null, tier: null, parentKey: null, taskId: null, nodeId: null, status: 'inactive', boundAt: 0, children: [], planned: false, runtime: false, depth: 0 }; nodes.set(k, node); }
    return node;
  };

  const snapshot = state.treeSnapshots.get(wctx.canonicalRoot)?.map || null;
  const rootIds: string[] = [];
  if (snapshot && snapshot.size > 0) {
    for (const [rootId, entries] of snapshot) {
      if (!Array.isArray(entries)) continue;
      const root = push(rootId); root.role = 'L0'; root.tier = 'L0'; root.runtime = true; rootIds.push(root.key);
      for (const e of entries) { const n = push(e.id); n.runtime = true; n.parentKey = e.parentId ? normId(e.parentId) : root.key; n.depth = Number(e.depth) || 0; n.runtimeName = e.path || e.name || e.label || ''; }
    }
  } else {
    for (const sid of wctx.workspace?.sessionIds || []) { const r = push(sid); r.role = 'L0'; r.tier = 'L0'; rootIds.push(r.key); }
  }

  for (const r of bindings) {
    let n = nodes.get(normId(r.session_id));
    if (!n) {
      if (snapshot && snapshot.size > 0 && (!r.task_id || taskClosed.has(r.task_id))) continue;
      n = push(r.session_id); n.parentKey = r.parent_session_id ? normId(r.parent_session_id) : null;
    }
    n.binding = r; n.role = r.role || n.role; n.tier = n.tier || r.role;
    n.taskId = n.taskId || r.task_id || null; n.nodeId = n.nodeId || r.node_id || leaseBySession.get(r.session_id)?.node_id || null;
    if (r.parent_session_id && !n.runtime) n.parentKey = normId(r.parent_session_id);
    n.boundAt = r.bound_at || n.boundAt;
  }
  for (const ai of instances) {
    if (ai.session_id && nodes.has(normId(ai.session_id))) {
      const n = nodes.get(normId(ai.session_id));
      n.instanceId = ai.id; n.tier = n.tier || ai.kind; n.role = n.role || ai.kind; n.taskId = n.taskId || ai.task_id;
    }
  }

  const l0ByTask = new Map<string, any>(), l1ByTask = new Map<string, any[]>();
  for (const n of nodes.values()) {
    if (!n.taskId) continue;
    if (n.role === 'L0' && !l0ByTask.has(n.taskId)) l0ByTask.set(n.taskId, n);
    if (n.role === 'L1') { const arr = l1ByTask.get(n.taskId) || []; arr.push(n); l1ByTask.set(n.taskId, arr); }
  }
  for (const n of nodes.values()) {
    if (n.role === 'L0' || (n.parentKey && nodes.has(n.parentKey) && nodes.get(n.parentKey) !== n)) continue;
    n.parentKey = null;
    if (n.role === 'L1') n.parentKey = (n.taskId && l0ByTask.get(n.taskId)?.key) || (rootIds.length === 1 ? rootIds[0] : null);
    else if (n.role === 'L2' || n.role === 'L3') {
      const l1s = n.taskId ? (l1ByTask.get(n.taskId) || []) : [];
      const lease = l1s.length > 1 && n.nodeId ? [...leaseBySession.values()].find(l => l.node_id === n.nodeId && l1s.some(p => p.key === normId(l.session_id))) : null;
      const pick = (lease && l1s.find(p => p.key === normId(lease.session_id))) || l1s[0];
      if (pick) n.parentKey = pick.key;
    }
  }
  for (const ai of instances) {
    if (ai.session_id) continue;
    const pSid = ai.parent_agent_instance_id ? instById.get(ai.parent_agent_instance_id)?.session_id : null;
    const n = push(`planned:${ai.id}`, `planned:${ai.id}`);
    Object.assign(n, { role: ai.kind, tier: ai.kind, taskId: ai.task_id, taskDisplayId: ai.taskDisplay || null, displayName: ai.display_name || '', runtimeName: ai.runtime_name, status: 'unbound', planned: true, instanceId: ai.id, parentKey: pSid && nodes.has(normId(pSid)) ? normId(pSid) : null });
  }

  for (const n of nodes.values()) {
    const ai = n.instanceId ? instById.get(n.instanceId) : null;
    const agentId = ai?.agent_id || n.binding?.agent_id || null;
    const ag = agentId ? agentsById.get(agentId) : null;
    const task = n.taskId ? tasksById.get(n.taskId) : null;
    const act = state.dshActivity.get(n.openId) || state.dshActivity.get(n.key);
    n.agentId = agentId || undefined;
    n.avatarSeed = ag?.avatarSeed || ai?.display_name || ag?.name || n.runtimeName || n.key;
    n.avatarColor = ag?.avatarColor || undefined;
    n.displayName = ai?.display_name || ag?.displayName || ag?.name || '';
    n.instanceHandle = ai?.runtime_name || null;
    n.taskDisplayId = task?.displayId || n.taskDisplayId || null;
    n.taskTitle = task?.title || null;
    n.nodeName = n.nodeId ? (nodesById.get(n.nodeId)?.name || null) : null;
    n.name = n.displayName || n.runtimeName || '';
    n.bound = Boolean(ai || n.binding?.agent_id);
    n.agentRole = ag?.role || null;
    n.instanceClosed = ai?.status === 'closed';
    n.lastActive = Math.max(Number(n.binding?.updated_at) || 0, Number(ai?.spawned_at) || 0, ...(n.instanceId ? (nodesByInst.get(n.instanceId) || []) : []));
    n.status = n.planned ? (act?.running === true ? 'running' : 'unbound')
      : (n.runtime && !n.binding) ? (act?.running === true ? 'running' : 'idle')
      : (n.openId === String(wctx.sessionId || '') ? 'running' : treeStatusOf(n.binding, act));
    delete n.binding;
  }

  for (const n of [...nodes.values()]) if (!n.bound && n.role !== 'L0') nodes.delete(n.key);
  const roots: any[] = [];
  for (const n of nodes.values()) {
    const parent = n.parentKey ? nodes.get(n.parentKey) : null;
    if (parent && parent !== n) parent.children.push(n); else roots.push(n);
  }
  const touch = (n: any): number => { for (const c of n.children) n.lastActive = Math.max(n.lastActive || 0, touch(c)); return n.lastActive || 0; };
  const order = (list: any[]) => { list.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0) || (a.boundAt || 0) - (b.boundAt || 0) || a.key.localeCompare(b.key)); for (const n of list) order(n.children); };
  const setDepth = (n: any, d: number) => { n.depth = d; for (const c of n.children) setDepth(c, d + 1); };
  roots.forEach(touch); order(roots); roots.forEach(r => setDepth(r, 0));

  const serialize = (n: any): any => ({
    sessionId: n.openId, key: n.key, name: n.name || '', label: n.name || null, role: n.role, tier: n.tier, depth: n.depth,
    parentSessionId: n.parentKey || null, taskId: n.taskId, taskDisplayId: n.taskDisplayId, taskTitle: n.taskTitle || null,
    nodeId: n.nodeId, nodeName: n.nodeName, nodeDisplayId: n.nodeId || null, agentId: n.agentId || null,
    avatarSeed: n.avatarSeed, avatarColor: n.avatarColor || null, instanceId: n.instanceHandle, bound: n.bound, runtime: n.runtime,
    status: n.status, planned: n.planned, childrenCount: n.children.length,
    state: n.role === 'L0' ? (n.status === 'running' ? 'running' : 'idle') : n.planned ? 'planned' : (n.instanceClosed || (n.taskId && taskClosed.has(n.taskId)) || n.status === 'completed') ? 'done' : n.status === 'running' ? 'running' : 'idle',
    agentRole: n.agentRole, lastActive: n.lastActive || null, taskClosed: n.taskId ? taskClosed.has(n.taskId) : false,
    children: n.children.map(serialize),
  });
  const flatten = (list: any[]): any[] => list.flatMap(n => [serialize(n), ...flatten(n.children)]);
  return { roots: roots.map(serialize), flat: flatten(roots), builtAt: Date.now(), source: snapshot && snapshot.size > 0 ? 'runtime' : 'bindings' };
}
