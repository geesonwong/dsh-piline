import { randomUUID } from "node:crypto";
import { assertCond } from "../core/errors.js";
import { insertRow, withImmediateTx } from "../core/db.js";
import { BoundedMap } from "../core/change-bus.js";
import { enqueueDispatch, recordRevision } from "../dispatch.js";
import { getTaskById } from "../repo/task-repo.js";
import { getAgentSessionById, setAgentSessionArchivedAt } from "../repo/agent-chat-repo.js";
import { insertTaskEvent, insertToolAudit, upsertSessionBinding } from "../repo/collab-repo.js";
import { agentBasePrompt, projectPromptOfDb } from "./skills-config.js";
import { blockNodeForHuman, ensureTaskDir, l2HandoffLines, layeredPrompt, nodeDispatchCause } from "./task-engine.js";
const SESSION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const normId = (sid) => String(sid || "").replace(/^session-/, "");
const byIdMap = (rows) => new Map(rows.map((r) => [r.id, r]));
const createSessionRuntimeState = () => ({ dshChildren: new BoundedMap(500), auditSeen: new BoundedMap(2e3), treeSnapshots: /* @__PURE__ */ new Map() });
function roleOfDb(db, sessionId) {
  const r = db.prepare("SELECT id,role,status,task_id,agent_id FROM agent_sessions WHERE session_id=?").get(String(sessionId));
  if (!r) return { role: "L0", sessionId: String(sessionId), taskId: null };
  const nodeRow = r.task_id ? db.prepare("SELECT id FROM nodes WHERE task_id=? AND assignee_session_id=? ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 WHEN 'not_started' THEN 2 ELSE 3 END, updated_at DESC LIMIT 1").get(r.task_id, r.id) : null;
  return { role: r.role, sessionId: String(sessionId), taskId: r.task_id, nodeId: nodeRow?.id || null, agentId: r.agent_id || null, agentInstanceId: r.id, status: r.status };
}
function setSessionArchivedDomain(wctx, p, archived) {
  const id = String(p?.id ?? "").trim();
  assertCond(id, "session/required", "id is required.", 400);
  const row = getAgentSessionById(wctx, id);
  assertCond(row, "session/not-found", `会话不存在：${id}`, 404);
  const archivedAt = archived ? Date.now() : null;
  setAgentSessionArchivedAt(wctx, id, archivedAt);
  return { id: String(row.id), role: String(row.role), archivedAt };
}
const classifyRunEnd = (stopReason) => ["completed", "max-tokens"].includes(String(stopReason || "")) ? "turn-end" : "exit";
function onAgentStatusDomain(state, timer, payload, onChange, isClosed, storeManager) {
  const id = payload?.agent?.id;
  if (!id) return;
  const key = String(id), running = payload.status === "running", now = Date.now();
  for (const store of storeManager?.stores?.values?.() || []) {
    const row = store.db.prepare("SELECT id FROM agent_sessions WHERE session_id=?").get(key);
    if (row) store.db.prepare("UPDATE agent_sessions SET status=?, last_active_at=? WHERE id=?").run(running ? "running" : "idle", now, row.id);
  }
  if (timer.current || isClosed()) return;
  timer.current = setTimeout(() => {
    timer.current = null;
    if (!isClosed()) try {
      onChange();
    } catch {
    }
  }, 1e3);
  timer.current?.unref?.();
}
function auditWriteDomain(state, db, role, sessionId, tool, args, ok, error = "", callId = null) {
  if (callId) state.auditSeen.set(callId, true);
  try {
    insertToolAudit(db, { sessionId: sessionId || "", role: role || "", tool, args, ok, error });
  } catch {
  }
}
function requireTaskActorInDb(db, sessionId, roles, taskId = null) {
  const actor = roleOfDb(db, sessionId);
  assertCond(actor.status !== "closed" && actor.status !== "failed", "actor/inactive", "This session binding is closed or failed.", 403);
  assertCond(roles.includes(actor.role), "actor/role", `This tool requires role ${roles.join(" or ")}.`, 403);
  if (actor.role !== "L0") {
    assertCond(actor.taskId, "actor/unbound", "This session is not bound to a task.", 403);
    assertCond(!taskId || taskId === actor.taskId, "actor/task", "Cross-task access is forbidden.", 403);
  }
  return actor;
}
async function bindL2Domain(wctx, actor, p, callerAgent, runtime, state) {
  const t = getTaskById(wctx.db, actor.taskId);
  let childId = String(p.childSessionId || "").trim();
  assertCond(childId, "bind/child", "childSessionId is required.");
  const runtimeKids = state.dshChildren.get(actor.sessionId) || [];
  if (!runtimeKids.some((c) => c.id === childId) && !(SESSION_UUID_RE.test(childId) && wctx.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?").get(childId, actor.sessionId))) {
    const sub = runtime?.subagents;
    let resolved = null;
    if (sub?.resolveName && callerAgent) try {
      resolved = await sub.resolveName(callerAgent, childId);
    } catch {
    }
    if (!resolved && sub?.listDescendants) for (const root of [...new Set([actor.sessionId, wctx.workspace.sessionIds?.[0]].filter(Boolean))]) {
      try {
        resolved = (await sub.listDescendants(root)).find((d) => String(d.id) === childId || String(d.name || "") === childId)?.id || null;
      } catch {
      }
      if (resolved) break;
    }
    if (!resolved) {
      let names = "";
      try {
        const nm = sub?.namesOf?.(callerAgent);
        if (nm) names = JSON.stringify(nm);
      } catch {
      }
      assertCond(false, "bind/unknown-child", "childSessionId 不是本 L1 的已知子会话；可用子 Agent：" + (names || "(运行时未提供名单)") + "。如果传的是名字（如 luna-t002），请改传派生子会话的 id，不是名字。", 403);
    }
    state.dshChildren.set(actor.sessionId, [...runtimeKids.filter((c) => c.id !== resolved), { id: String(resolved), name: childId, at: Date.now() }]);
    childId = String(resolved);
  }
  let agentRow = p.agentId ? wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)").get(String(p.agentId), String(p.agentId), String(p.agentId)) : null;
  const nodeId = p.nodeId ? String(p.nodeId) : null, nodeRow = nodeId ? wctx.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, t.id) : null;
  if (nodeId) assertCond(nodeRow && (nodeRow.kind === "agent" || nodeRow.kind === "collab"), "bind/node", "nodeId must be an agent node of this task.");
  if (!agentRow && nodeRow) {
    const derivedId = nodeRow.assignee_agent_id || (nodeRow.template_node_key && wctx.db.prepare("SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(t.graph_version_id, nodeRow.template_node_key)?.assignee_kind === "l1_owner" ? t.l1_agent_id : null);
    if (derivedId) agentRow = wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(derivedId) || null;
  }
  agentRow = assertAgentRow(agentRow);
  const nodeSessKey = nodeRow ? wctx.db.prepare("SELECT session_key FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(t.graph_version_id, nodeRow.template_node_key)?.session_key || null : null;
  let instance = (nodeSessKey ? wctx.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND session_key=?").get(t.id, nodeSessKey) : null) || wctx.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' ORDER BY (session_key IS NOT NULL) DESC, spawned_at LIMIT 1").get(t.id, agentRow.id) || null;
  const boundRow = wctx.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(childId) || null;
  const reusedSessionId = instance?.session_id && !["closed", "failed"].includes(String(instance.status)) ? String(instance.session_id) : null;
  let dropBoundRow = null;
  if (boundRow && (!instance || instance.id !== boundRow.id)) {
    if (!instance) instance = boundRow;
    else if (!reusedSessionId) dropBoundRow = boundRow;
  }
  let refilled = [];
  withImmediateTx(wctx.db, (tx) => {
    const now = Date.now();
    if (dropBoundRow) {
      tx.prepare("UPDATE nodes SET assignee_session_id=?, updated_at=? WHERE task_id=? AND assignee_session_id=?").run(instance.id, now, t.id, dropBoundRow.id);
      tx.prepare("DELETE FROM agent_sessions WHERE id=?").run(dropBoundRow.id);
    }
    if (!reusedSessionId) {
      if (instance) {
        tx.prepare("UPDATE agent_sessions SET session_id=?, status='running', parent_session_id=COALESCE(parent_session_id, ?), agent_id=COALESCE(?, agent_id), last_active_at=?, closed_at=NULL WHERE id=?").run(childId, actor.sessionId, agentRow.id, now, instance.id);
      } else {
        const rid = upsertSessionBinding(tx, wctx.workspaceId, { taskId: t.id, role: "L2", sessionId: childId, parentSessionId: actor.sessionId, agentId: agentRow.id, nodeId });
        if (rid) instance = tx.prepare("SELECT * FROM agent_sessions WHERE id=?").get(rid);
      }
    } else if (instance) {
      tx.prepare("UPDATE agent_sessions SET agent_id=COALESCE(?, agent_id), status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(agentRow.id, now, instance.id);
    }
    if (instance && nodeId) {
      tx.prepare("UPDATE nodes SET assignee_session_id=?, assignee_agent_id=?, updated_at=? WHERE id=? AND task_id=?").run(instance.id, agentRow.id, now, nodeId, t.id);
      if (!tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=? LIMIT 1").get(t.id, nodeId, childId)) insertTaskEvent(tx, { taskId: t.id, nodeId, type: "node.bind", payload: { nodeId, sessionId: childId } });
    }
    if (instance) {
      const cands = nodeId ? tx.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").all(nodeId, t.id) : tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal'").all(t.id, instance.id);
      refilled = cands.filter((n) => n && n.kind !== "human" && n.node_role !== "end" && n.status !== "completed" && (n.is_ready === 1 || n.status === "running"));
      for (const n of refilled) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: reusedSessionId || childId, targetRole: "L2", type: "node.ready", causeId: nodeDispatchCause(tx, t.id, n.id), payload: { nodeName: n.name, requires: "self" } });
    }
  });
  const dir = t.temp_dir || ensureTaskDir(wctx.workspace.path, t);
  const l2Prompt = layeredPrompt({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(agentRow), task: t, dir, role: "L2", agentName: agentRow?.display_name || agentRow?.name || "L2", extraLines: l2HandoffLines(nodeRow) });
  return { taskId: t.id, childSessionId: childId, nodeId, agentId: agentRow.id, readyNodeIds: refilled.map((n) => n.id), l2Prompt, ...reusedSessionId ? { reused: true, reusedSessionId } : {} };
}
function assertAgentRow(row) {
  assertCond(row, "agent/unresolved", "无法确定该 L2 的 Agent 身份：请补传 agentId，或传 nodeId（按节点指派自动推导指派 Agent / 任务负责人 Agent）。", 400);
  return row;
}
function onSubagentStartDomain(storeManager, state, info, onChange) {
  if (!info?.id) return;
  const childId = String(info.id);
  const parent = [info.parentSessionId, info.parentId, typeof info.parent === "string" ? info.parent : info.parent?.sessionId ?? info.parent?.id, info.agent?.parentSessionId, info.session?.parentSessionId].find((v) => typeof v === "string" && v);
  if (parent) {
    const kids = [...state.dshChildren.get(parent) || []];
    if (!kids.some((c) => c.id === childId)) kids.push({ id: childId, name: "", at: Date.now() });
    state.dshChildren.set(parent, kids);
  }
  if (!parent) return;
  for (const store of storeManager.stores.values()) {
    const now = Date.now();
    const existing = store.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(childId);
    if (existing) {
      store.db.prepare("UPDATE agent_sessions SET status='running', last_active_at=?, closed_at=NULL WHERE id=?").run(now, existing.id);
      return void onChange();
    }
    const parentRow = store.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(parent);
    if (!parentRow) continue;
    insertRow(store.db, "agent_sessions", {
      id: randomUUID(),
      workspace_id: store.workspaceId,
      task_id: parentRow.task_id,
      session_key: null,
      role: "L2",
      parent_session_id: parentRow.session_id,
      agent_id: null,
      session_id: childId,
      status: "running",
      last_active_at: now,
      model: "",
      display_name: "",
      runtime_name: `runtime-${childId}-${randomUUID().slice(0, 8)}`,
      seq: 0,
      is_task_owner: 0,
      spawned_at: now,
      closed_at: null
    });
    return void onChange();
  }
}
function onSubagentEndDomain(storeManager, state, info, onChange) {
  if (!info?.id) return;
  const childId = String(info.id), kind = classifyRunEnd(info.stopReason), now = Date.now();
  for (const store of storeManager.stores.values()) {
    const row = store.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(childId);
    if (!row) continue;
    const taskRow = row.task_id ? store.db.prepare("SELECT status FROM tasks WHERE id=?").get(row.task_id) : null;
    const closedTask = ["completed", "terminated"].includes(String(taskRow?.status || ""));
    const aborted = info.stopReason === "aborted";
    const status = closedTask ? "closed" : kind === "turn-end" || aborted ? "idle" : ["error", "refusal"].includes(info.stopReason) ? "failed" : "closed";
    withImmediateTx(store.db, (tx) => {
      tx.prepare("UPDATE agent_sessions SET status=?, last_active_at=?, closed_at=? WHERE id=?").run(status, now, status === "idle" ? null : now, row.id);
      if (row.role === "L2" && row.task_id && kind === "turn-end" && status === "idle") {
        const open = tx.prepare("SELECT n.* FROM nodes n WHERE n.task_id=? AND n.assignee_session_id=? AND n.kind IN ('agent','collab') AND n.status='running'").all(row.task_id, row.id);
        for (const n of open) {
          const tries = Number(tx.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type=?").get(row.task_id, n.id, "node.resume")?.c || 0);
          if (tries >= 2) {
            blockNodeForHuman(tx, row.task_id, n, `执行者两次停下后环节仍未完成，需要人介入`);
            continue;
          }
          recordRevision(tx, { taskId: row.task_id, nodeId: n.id, eventType: "node.resume", note: `L2 正常回合结束但环节未完成，让同一个 L2 继续（第 ${tries + 1} 次）`, actorKind: "engine" });
          enqueueDispatch(tx, { taskId: row.task_id, nodeId: n.id, targetSessionId: childId, targetRole: "L2", type: "node.ready", causeId: `resume:${childId}:${tries + 1}`, payload: { nodeName: n.name, requires: "self", resume: true, note: "你上一轮结束了，但这个环节还没有用 piline_node_complete 交付。请接着完成并交付；如确有做不下去的原因，用 piline_node_block 说明。" } });
        }
      }
    });
    return void onChange();
  }
}
async function refreshAgentTreeDomain(wctx, runtime, state, onChange) {
  const sub = runtime?.subagents, ws = wctx.workspace;
  if (!sub?.listDescendants || !ws) return;
  let slot = state.treeSnapshots.get(wctx.canonicalRoot);
  if (!slot) {
    slot = { map: /* @__PURE__ */ new Map(), refreshedAt: 0, refreshing: false, sig: "" };
    state.treeSnapshots.set(wctx.canonicalRoot, slot);
  }
  const l1Roots = wctx.db.prepare("SELECT session_id FROM agent_sessions WHERE role='L1' AND parent_session_id IS NULL AND session_id IS NOT NULL").all().map((r) => String(r.session_id));
  const rootIds = [...new Set([...ws.sessionIds || [], ...l1Roots].map(String).filter(Boolean))];
  if (slot.refreshing || Date.now() - slot.refreshedAt < 1500 || !rootIds.length) return;
  slot.refreshing = true;
  try {
    const next = /* @__PURE__ */ new Map();
    for (const rootId of rootIds) try {
      next.set(rootId, await sub.listDescendants(rootId) || []);
    } catch {
    }
    let added = 0;
    try {
      withImmediateTx(wctx.db, (tx) => {
        const rows = tx.prepare("SELECT id,task_id,role,session_id FROM agent_sessions").all();
        const bySid = /* @__PURE__ */ new Map();
        for (const r of rows) if (r.session_id) bySid.set(String(r.session_id), r);
        const taskOfSid = /* @__PURE__ */ new Map();
        for (const r of rows) if (r.session_id && r.task_id) taskOfSid.set(String(r.session_id), String(r.task_id));
        for (const [rootId, entries] of next) {
          if (!Array.isArray(entries)) continue;
          for (const e of entries) {
            const eid = String(e?.id || "");
            if (!eid || bySid.has(eid)) continue;
            let parent = e.parentId ? String(e.parentId) : null, taskId = taskOfSid.get(String(rootId)) || null, guard = 0;
            const chain = [];
            while (parent && guard++ < 20 && !taskId) {
              chain.push(parent);
              if (taskOfSid.has(parent)) {
                taskId = taskOfSid.get(parent);
                break;
              }
              const pe = entries.find((x) => String(x.id) === parent);
              parent = pe?.parentId ? String(pe.parentId) : null;
            }
            if (!taskId) continue;
            const id = randomUUID(), now = Date.now();
            insertRow(tx, "agent_sessions", {
              id,
              workspace_id: wctx.workspaceId,
              task_id: taskId,
              session_key: null,
              role: "L2",
              parent_session_id: e.parentId ? String(e.parentId) : String(rootId),
              agent_id: null,
              session_id: eid,
              status: "idle",
              last_active_at: now,
              model: "",
              display_name: "",
              runtime_name: `runtime-${eid}-${id.slice(0, 8)}`,
              seq: 0,
              is_task_owner: 0,
              spawned_at: now,
              closed_at: null
            });
            bySid.set(eid, { id, task_id: taskId, role: "L2", session_id: eid });
            taskOfSid.set(eid, taskId);
            added++;
          }
        }
      });
    } catch {
    }
    const sig = [...next].map(([r, list]) => r + ":" + [...list].sort((x, y) => String(x.id).localeCompare(String(y.id))).map((e) => `${e.id}<${e.parentId || ""}`).join(",")).join("|");
    const had = slot.map.size > 0;
    slot.map = next;
    slot.refreshedAt = Date.now();
    if (sig !== slot.sig || added) {
      slot.sig = sig;
      if (had || added) onChange();
    }
  } finally {
    slot.refreshing = false;
  }
}
function buildAgentTreeFromContext(wctx, _state, preloaded) {
  const db = wctx.db;
  const agentsById = byIdMap(preloaded?.agents || db.prepare("SELECT id,name,display_name displayName,role,avatar_seed avatarSeed,avatar_color avatarColor FROM agents").all());
  const tasksById = byIdMap(preloaded?.tasks || db.prepare("SELECT id,display_id displayId,title,status FROM tasks").all());
  const rows = (preloaded?.sessions || db.prepare("SELECT * FROM agent_sessions WHERE task_id IS NOT NULL").all()).filter((r) => r.task_id);
  const taskClosed = new Set([...tasksById.values()].filter((t) => ["completed", "terminated"].includes(t.status)).map((t) => String(t.id)));
  const nodes = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const ag = r.agent_id ? agentsById.get(r.agent_id) : null, task = tasksById.get(r.task_id);
    const planned = !r.session_id || r.status === "planned";
    const treeState = planned ? "planned" : r.status === "failed" ? "failed" : r.status === "closed" || taskClosed.has(String(r.task_id)) ? "closed" : r.status === "running" ? "running" : "idle";
    nodes.set(r.id, {
      key: r.id,
      row: r,
      name: r.display_name || r.runtime_name || r.session_key || r.id,
      label: r.display_name || r.runtime_name || null,
      role: r.role,
      tier: r.role,
      taskId: r.task_id,
      taskDisplayId: task?.displayId || null,
      taskTitle: task?.title || null,
      agentId: r.agent_id || null,
      avatarSeed: ag?.avatarSeed || r.display_name || r.runtime_name || r.id,
      avatarColor: ag?.avatarColor || null,
      sessionId: r.session_id || null,
      sessionRowId: r.id,
      bound: !!r.session_id,
      runtime: !!r.session_id,
      planned,
      status: r.status,
      state: treeState,
      agentRole: ag?.role || null,
      lastActive: r.last_active_at || null,
      taskClosed: taskClosed.has(String(r.task_id)),
      archivedAt: r.archived_at ?? null,
      parentKey: null,
      children: []
    });
  }
  const bySid = /* @__PURE__ */ new Map();
  for (const n of nodes.values()) if (n.sessionId) bySid.set(String(n.sessionId), n);
  const l1ByTask = /* @__PURE__ */ new Map();
  for (const n of nodes.values()) if (n.role === "L1" && !l1ByTask.has(n.taskId)) l1ByTask.set(n.taskId, n);
  for (const n of nodes.values()) {
    if (n.role === "L1") {
      n.parentKey = null;
      continue;
    }
    const p = n.row.parent_session_id ? bySid.get(String(n.row.parent_session_id)) : null;
    if (p && p !== n) n.parentKey = p.key;
    else {
      const l1 = l1ByTask.get(n.taskId);
      if (l1 && l1 !== n) n.parentKey = l1.key;
    }
  }
  const roots = [];
  for (const n of nodes.values()) {
    const p = n.parentKey ? nodes.get(n.parentKey) : null;
    if (p && p !== n) p.children.push(n);
    else if (n.role === "L1") roots.push(n);
  }
  const sortTree = (list, depth = 0) => {
    list.sort((a, b) => Number(b.lastActive || 0) - Number(a.lastActive || 0) || a.key.localeCompare(b.key));
    for (const n of list) {
      n.depth = depth;
      for (const c of n.children) c.parentKey = n.key;
      sortTree(n.children, depth + 1);
    }
  };
  sortTree(roots);
  const serialize = (n) => ({
    sessionId: n.sessionId,
    key: n.key,
    name: n.name || "",
    label: n.label || null,
    role: n.role,
    tier: n.tier,
    depth: n.depth,
    parentSessionId: n.row.parent_session_id || null,
    taskId: n.taskId,
    taskDisplayId: n.taskDisplayId,
    taskTitle: n.taskTitle || null,
    nodeId: null,
    nodeName: null,
    nodeDisplayId: null,
    agentId: n.agentId || null,
    avatarSeed: n.avatarSeed,
    avatarColor: n.avatarColor || null,
    sessionRowId: n.sessionRowId,
    sessionIdRef: n.sessionRowId,
    runtimeName: n.row.runtime_name || null,
    bound: n.bound,
    runtime: n.runtime,
    status: n.status,
    planned: n.planned,
    childrenCount: n.children.length,
    state: n.state,
    agentRole: n.agentRole,
    lastActive: n.lastActive || null,
    taskClosed: n.taskClosed,
    archivedAt: n.archivedAt ?? null,
    children: n.children.map(serialize)
  });
  const flatten = (list) => list.flatMap((n) => [serialize(n), ...flatten(n.children)]);
  return { roots: roots.map(serialize), flat: flatten(roots), builtAt: Date.now(), source: "sessions" };
}
export {
  auditWriteDomain,
  bindL2Domain,
  buildAgentTreeFromContext,
  classifyRunEnd,
  createSessionRuntimeState,
  onAgentStatusDomain,
  onSubagentEndDomain,
  onSubagentStartDomain,
  refreshAgentTreeDomain,
  requireTaskActorInDb,
  roleOfDb,
  setSessionArchivedDomain
};
