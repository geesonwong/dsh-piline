import { randomUUID } from "node:crypto";
import { assertCond } from "../core/errors.js";
import { insertRow, table, withImmediateTx } from "../core/db.js";
import { BoundedMap } from "../core/change-bus.js";
import { enqueueDispatch, recordRevision } from "../repo/session-repo.js";
import { getTaskById } from "../repo/execution-repo.js";
import { insertTaskEvent, insertTaskNotice, insertToolAudit, upsertSessionBinding } from "../repo/collab-repo.js";
import { absorbDiscoveryRow, activeNodeOfInstance, sessionKnownToTask, agentListRows, taskIndexRows } from "../repo/session-repo.js";
const sessionRowBySessionId = (db, id) => table(db, "agent_sessions").findOne("session_id=?", id) || null;
const liveAgentById = (db, id) => table(db, "agents").findOne("deleted_at IS NULL AND kind='agent' AND id=?", id) || null;
const liveAgentByIdOrName = (db, key) => table(db, "agents").findOne("deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)", key, key, key) || null;
import { agentBasePrompt, projectPromptOfDb } from "./skills-config.js";
import { blockNodeForHuman, ensureTaskDir, l2HandoffLines, layeredPrompt, nodeDispatchCause } from "./task-engine.js";
const SESSION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const byIdMap = (rows) => new Map(rows.map((r) => [r.id, r]));
const createSessionRuntimeState = () => ({ dshChildren: new BoundedMap(500), auditSeen: new BoundedMap(2e3), treeSnapshots: /* @__PURE__ */ new Map() });
function roleOfDb(db, sessionId) {
  const r = table(db, "agent_sessions").findOne("session_id=?", String(sessionId));
  if (!r) return { role: "L0", sessionId: String(sessionId), taskId: null };
  const nodeRow = r.task_id ? activeNodeOfInstance(db, r.task_id, r.id) : null;
  return { role: r.role, sessionId: String(sessionId), taskId: r.task_id, nodeId: nodeRow?.id || null, agentId: r.agent_id || null, agentInstanceId: r.id, status: r.status };
}
function setSessionArchivedDomain(wctx, p, archived) {
  const id = String(p?.id ?? "").trim();
  assertCond(id, "session/required", "id is required.", 400);
  const row = table(wctx.db, "agent_sessions").byId(id) || null;
  assertCond(row, "session/not-found", `会话不存在：${id}`, 404);
  const archivedAt = archived ? Date.now() : null;
  table(wctx.db, "agent_sessions").patch(id, { archived_at: archivedAt });
  return { id: String(row.id), role: String(row.role), archivedAt };
}
const classifyRunEnd = (stopReason) => ["completed", "max-tokens"].includes(String(stopReason || "")) ? "turn-end" : "exit";
const AUTO_RESPAWN_LIMIT = () => process.env.PILINE_L2_AUTO_RESPAWN_MAX !== void 0 && Number(process.env.PILINE_L2_AUTO_RESPAWN_MAX) >= 0 ? Number(process.env.PILINE_L2_AUTO_RESPAWN_MAX) : 2;
const autoRespawnStalledNode = (tx, taskId, n, now) => {
  const autoCount = Number(table(tx, "task_events").count("task_id=? AND node_id=? AND type='node.respawn' AND json_extract(payload_json,'$.auto')=1", taskId, n.id) || 0);
  if (autoCount >= AUTO_RESPAWN_LIMIT()) return false;
  const inst = n.assignee_session_id ? table(tx, "agent_sessions").byId(n.assignee_session_id) : null;
  const previousSessionId = inst?.session_id || null;
  const run = table(tx, "node_runs").findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", n.id);
  if (run) table(tx, "node_runs").patch(run.id, { status: "failed", ended_at: now, result_json: JSON.stringify({ verdict: "stalled", by: "engine", reason: "执行者停下后未交付，自动重试仍停止" }) });
  table(tx, "node_leases").delWhere("node_id=?", n.id);
  table(tx, "nodes").patch(n.id, { status: "not_started", is_ready: 1, blocked_reason: null, updated_at: now });
  if (inst) table(tx, "agent_sessions").patch(inst.id, { session_id: null, status: "planned", closed_at: null, last_active_at: now });
  recordRevision(tx, { taskId, nodeId: n.id, eventType: "node.respawn", from: "running", to: "ready", note: `执行者两次停下未交付，自动派生新会话接手「${n.name}」（第 ${autoCount + 1} 次）`, payload: { previousSessionId, auto: true, attempt: autoCount + 1 }, actorKind: "engine" });
  insertTaskNotice(tx, { taskId, nodeId: n.id, kind: "notify", level: "warn", title: `执行者两次停下未交付，已自动派生新会话接手「${n.name}」`, body: "这是运行异常，不需要人工处理；系统已自动继续。" });
  return true;
};
function onAgentStatusDomain(_state, timer, payload, onChange, isClosed, storeManager) {
  const id = payload?.agent?.id;
  if (!id) return;
  const key = String(id), running = payload.status === "running", now = Date.now();
  for (const store of storeManager?.stores?.values?.() || []) {
    const row = table(store.db, "agent_sessions").findOne("session_id=?", key);
    if (row) table(store.db, "agent_sessions").patch(row.id, { status: running ? "running" : "idle", last_active_at: now });
  }
  if (timer.current || isClosed()) return;
  timer.current = setTimeout(() => {
    timer.current = null;
    if (!isClosed()) try {
      onChange();
    } catch (e) {
      console.warn("[piline] session best-effort step failed:", e?.message || e);
    }
  }, 1e3);
  timer.current?.unref?.();
}
function auditWriteDomain(state, db, role, sessionId, tool, args, ok, error = "", callId = null) {
  if (callId) state.auditSeen.set(String(callId), true);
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
  if (!runtimeKids.some((c) => c.id === childId) && !(SESSION_UUID_RE.test(childId) && table(wctx.db, "agent_sessions").exists("session_id=? AND parent_session_id=?", childId, actor.sessionId))) {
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
  let agentRow = p.agentId ? liveAgentByIdOrName(wctx.db, String(p.agentId)) : null;
  const nodeId = p.nodeId ? String(p.nodeId) : null, nodeRow = nodeId ? table(wctx.db, "nodes").findOne("id=? AND task_id=?", nodeId, t.id) : null;
  if (nodeId) assertCond(nodeRow && (nodeRow.kind === "agent" || nodeRow.kind === "collab"), "bind/node", "nodeId must be an agent node of this task.");
  if (!agentRow && nodeRow) {
    const derivedId = nodeRow.assignee_agent_id || (nodeRow.template_node_key && (table(wctx.db, "node_assignments").findOne("graph_version_id=? AND node_key=?", t.graph_version_id, nodeRow.template_node_key)?.assignee_kind ?? null) === "l1_owner" ? t.l1_agent_id : null);
    if (derivedId) agentRow = liveAgentById(wctx.db, derivedId);
  }
  agentRow = assertAgentRow(agentRow);
  const nodeSessKey = nodeRow ? table(wctx.db, "node_assignments").findOne("graph_version_id=? AND node_key=?", t.graph_version_id, nodeRow.template_node_key)?.session_key ?? null : null;
  let instance = (nodeSessKey ? table(wctx.db, "agent_sessions").findOne("task_id=? AND session_key=?", t.id, nodeSessKey) || null : null) || table(wctx.db, "agent_sessions").findOne("task_id=? AND agent_id=? AND role='L2' ORDER BY (session_key IS NOT NULL) DESC, spawned_at LIMIT 1", t.id, agentRow.id) || null;
  const boundRow = sessionRowBySessionId(wctx.db, childId);
  const reusedSessionId = instance?.session_id && !["closed", "failed"].includes(String(instance.status)) ? String(instance.session_id) : null;
  let dropBoundRow = null;
  if (boundRow && (!instance || instance.id !== boundRow.id)) {
    if (!instance) instance = boundRow;
    else if (!reusedSessionId) dropBoundRow = boundRow;
  }
  let refilled = [];
  withImmediateTx(wctx.db, (tx) => {
    const now = Date.now();
    if (dropBoundRow) absorbDiscoveryRow(tx, childId, instance.id, t.id, now);
    if (!reusedSessionId) {
      if (instance) {
        const prevInst = table(tx, "agent_sessions").byId(instance.id);
        table(tx, "agent_sessions").patch(instance.id, { session_id: childId, status: "running", parent_session_id: prevInst?.parent_session_id ?? actor.sessionId, agent_id: agentRow.id, last_active_at: now, closed_at: null });
      } else {
        const rid = upsertSessionBinding(tx, wctx.workspaceId, { taskId: t.id, role: "L2", sessionId: childId, parentSessionId: actor.sessionId, agentId: agentRow.id, nodeId });
        if (rid) instance = table(tx, "agent_sessions").byId(rid);
      }
    } else if (instance) {
      table(tx, "agent_sessions").patch(instance.id, { agent_id: agentRow.id, status: "running", last_active_at: now, closed_at: null });
    }
    if (instance && nodeId) {
      table(tx, "nodes").patchWhere("id=? AND task_id=?", { assignee_session_id: instance.id, assignee_agent_id: agentRow.id, updated_at: now }, nodeId, t.id);
      if (!table(tx, "task_events").exists("task_id=? AND node_id=? AND type='node.bind' AND json_extract(payload_json,'$.sessionId')=?", t.id, nodeId, childId)) insertTaskEvent(tx, { taskId: t.id, nodeId, type: "node.bind", payload: { nodeId, sessionId: childId } });
    }
    if (instance) {
      const cands = nodeId ? table(tx, "nodes").findAll("id=? AND task_id=?", nodeId, t.id) : table(tx, "nodes").findAll("task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal'", t.id, instance.id);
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
function insertDiscoverySession(db, meta) {
  insertRow(db, "agent_sessions", {
    id: meta.id,
    workspace_id: meta.workspaceId,
    task_id: meta.taskId,
    session_key: null,
    role: "L2",
    parent_session_id: meta.parentId,
    agent_id: null,
    session_id: meta.childId,
    status: meta.status,
    last_active_at: meta.now,
    model: "",
    display_name: "",
    runtime_name: meta.runtimeName,
    seq: 0,
    is_task_owner: 0,
    spawned_at: meta.now,
    closed_at: null
  });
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
    const existing = sessionRowBySessionId(store.db, childId);
    if (existing) {
      table(store.db, "agent_sessions").patch(existing.id, { status: "running", last_active_at: now, closed_at: null });
      return void onChange();
    }
    const parentRow = sessionRowBySessionId(store.db, parent);
    if (!parentRow) continue;
    if (parentRow.task_id && sessionKnownToTask(store.db, parentRow.task_id, childId) && !table(store.db, "agent_sessions").exists("session_key IS NOT NULL AND session_id=?", childId)) return;
    insertDiscoverySession(store.db, { id: randomUUID(), workspaceId: store.workspaceId, taskId: parentRow.task_id, childId, parentId: parentRow.session_id, status: "running", runtimeName: `runtime-${childId}-${randomUUID().slice(0, 8)}`, now });
    return void onChange();
  }
}
function onSubagentEndDomain(storeManager, _state, info, onChange) {
  if (!info?.id) return;
  const childId = String(info.id), kind = classifyRunEnd(info.stopReason), now = Date.now();
  for (const store of storeManager.stores.values()) {
    const row = sessionRowBySessionId(store.db, childId);
    if (!row) continue;
    const taskRow = row.task_id ? table(store.db, "tasks").byId(row.task_id) : null;
    const closedTask = ["completed", "terminated"].includes(String(taskRow?.status || ""));
    const aborted = info.stopReason === "aborted";
    const status = closedTask ? "closed" : kind === "turn-end" || aborted ? "idle" : ["error", "refusal"].includes(info.stopReason) ? "failed" : "closed";
    withImmediateTx(store.db, (tx) => {
      table(tx, "agent_sessions").patch(row.id, { status, last_active_at: now, closed_at: status === "idle" ? null : now });
      if (row.role === "L2" && row.task_id && kind === "turn-end" && status === "idle") {
        const open = table(tx, "nodes").findAll("task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND status='running'", row.task_id, row.id);
        for (const n of open) {
          const waiting = table(tx, "human_asks").count("task_id=? AND node_id=? AND status IN ('pending','expired')", row.task_id, n.id);
          if (waiting > 0) continue;
          const lastReset = table(tx, "task_events").findOne("task_id=? AND node_id=? AND type IN ('node.respawn','node.resolve','node.reassign') ORDER BY seq DESC LIMIT 1", row.task_id, n.id);
          const tries = Number(table(tx, "task_events").count("task_id=? AND node_id=? AND type=? AND seq > ?", row.task_id, n.id, "node.resume", Number(lastReset?.seq || 0)) || 0);
          if (tries >= 2) {
            if (autoRespawnStalledNode(tx, row.task_id, n, now)) continue;
            blockNodeForHuman(tx, row.task_id, n, `执行者多次停下未交付，已自动更换会话仍失败，需要人介入`);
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
  const l1Roots = table(wctx.db, "agent_sessions").findAll("role='L1' AND parent_session_id IS NULL AND session_id IS NOT NULL").map((r) => String(r.session_id));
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
        const rows = table(tx, "agent_sessions").findAll();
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
            insertDiscoverySession(tx, { id, workspaceId: wctx.workspaceId, taskId, childId: eid, parentId: e.parentId ? String(e.parentId) : String(rootId), status: "idle", runtimeName: `runtime-${eid}-${id.slice(0, 8)}`, now });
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
  const agentsById = byIdMap(preloaded?.agents || agentListRows(db));
  const tasksById = byIdMap(preloaded?.tasks || taskIndexRows(db));
  const rows = (preloaded?.sessions || table(db, "agent_sessions").findAll("task_id IS NOT NULL")).filter((r) => r.task_id);
  const taskClosed = new Set([...tasksById.values()].filter((t) => ["completed", "terminated"].includes(t.status)).map((t) => String(t.id)));
  const nodes = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const ag = r.agent_id ? agentsById.get(r.agent_id) : null, task = tasksById.get(r.task_id), planned = !r.session_id || r.status === "planned";
    const treeState = planned ? "planned" : r.status === "failed" ? "failed" : r.status === "closed" || taskClosed.has(String(r.task_id)) ? "closed" : r.status === "running" ? "running" : "idle";
    nodes.set(r.id, {
      sessionId: r.session_id || null,
      key: r.id,
      name: r.display_name || r.runtime_name || r.session_key || r.id,
      label: r.display_name || r.runtime_name || null,
      role: r.role,
      tier: r.role,
      depth: 0,
      parentSessionId: r.parent_session_id || null,
      taskId: r.task_id,
      taskDisplayId: task?.displayId || null,
      taskTitle: task?.title || null,
      nodeId: null,
      nodeName: null,
      nodeDisplayId: null,
      agentId: r.agent_id || null,
      avatarSeed: ag?.avatarSeed || r.display_name || r.runtime_name || r.id,
      avatarColor: ag?.avatarColor || null,
      sessionRowId: r.id,
      sessionIdRef: r.id,
      runtimeName: r.runtime_name || null,
      bound: !!r.session_id,
      runtime: !!r.session_id,
      status: r.status,
      planned,
      childrenCount: 0,
      state: treeState,
      lastActive: r.last_active_at || null,
      taskClosed: taskClosed.has(String(r.task_id)),
      archivedAt: r.archived_at ?? null,
      children: [],
      _parentKey: null
    });
  }
  const bySid = /* @__PURE__ */ new Map();
  for (const n of nodes.values()) if (n.sessionId) bySid.set(String(n.sessionId), n);
  const l1ByTask = /* @__PURE__ */ new Map();
  for (const n of nodes.values()) if (n.role === "L1" && !l1ByTask.has(n.taskId)) l1ByTask.set(n.taskId, n);
  for (const n of nodes.values()) {
    if (n.role === "L1") continue;
    const p = n.parentSessionId ? bySid.get(String(n.parentSessionId)) : null;
    if (p && p !== n) n._parentKey = p.key;
    else {
      const l1 = l1ByTask.get(n.taskId);
      if (l1 && l1 !== n) n._parentKey = l1.key;
    }
  }
  const roots = [];
  for (const n of nodes.values()) {
    const p = n._parentKey ? nodes.get(n._parentKey) : null;
    if (p && p !== n) p.children.push(n);
    else if (n.role === "L1") roots.push(n);
  }
  const sortTree = (list, depth = 0) => {
    list.sort((a, b) => Number(b.lastActive || 0) - Number(a.lastActive || 0) || a.key.localeCompare(b.key));
    for (const n of list) {
      n.depth = depth;
      n.childrenCount = n.children.length;
      delete n._parentKey;
      sortTree(n.children, depth + 1);
    }
  };
  sortTree(roots);
  const flat = [];
  const walk = (list) => {
    for (const n of list) {
      flat.push(n);
      walk(n.children);
    }
  };
  walk(roots);
  return { roots, flat, builtAt: Date.now(), source: "sessions" };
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
