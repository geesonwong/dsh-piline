function statusOf(binding, activity) {
  if (binding?.status === "failed") return "failed";
  if (binding?.status === "closed") return "completed";
  if (binding?.status === "completed") return "completed";
  if (activity?.running === true) return "running";
  if (activity?.running === false) return "idle";
  return binding?.status === "active" ? "idle" : binding?.status || "inactive";
}
function buildAgentTree(service) {
  const db = service.db;
  const ws = service.workspaceObj;
  const activity = service.dshActivity instanceof Map ? service.dshActivity : /* @__PURE__ */ new Map();
  const agentsById = new Map(db.prepare("SELECT id,tier,name,display_name FROM agents").all().map((a) => [a.id, a]));
  const tasksById = new Map(db.prepare("SELECT id,display_id,title FROM tasks").all().map((t) => [t.id, t]));
  const nodesById = new Map(db.prepare("SELECT id,display_id,name FROM nodes").all().map((n) => [n.id, n]));
  const live = new Set((service.runtime?.agents?.list?.() || []).map((a) => String(a.id)));
  const bound = new Set(db.prepare("SELECT session_id FROM agent_sessions WHERE session_id IS NOT NULL").all().map((r) => String(r.session_id)));
  const leaseBySession = /* @__PURE__ */ new Map();
  for (const l of db.prepare("SELECT * FROM node_leases").all()) {
    if (!leaseBySession.has(l.session_id)) leaseBySession.set(l.session_id, l);
  }
  const nodes = /* @__PURE__ */ new Map();
  const push = (sessionId) => {
    if (!sessionId) return null;
    let node = nodes.get(String(sessionId));
    if (!node) {
      node = {
        sessionId: String(sessionId),
        name: "",
        role: "L0",
        tier: null,
        parentSessionId: null,
        taskId: null,
        nodeId: null,
        status: "inactive",
        boundAt: 0,
        children: [],
        planned: false
      };
      nodes.set(node.sessionId, node);
    }
    return node;
  };
  for (const r of db.prepare("SELECT * FROM agent_sessions ORDER BY bound_at").all()) {
    const node = push(r.session_id);
    node.role = r.role;
    node._binding = { status: r.status };
    node.taskId = r.task_id || node.taskId;
    node.nodeId = r.node_id || leaseBySession.get(r.session_id)?.node_id || node.nodeId;
    node.parentSessionId = r.parent_session_id || node.parentSessionId;
    node.agentId = r.agent_id || void 0;
    node.boundAt = r.bound_at || node.boundAt;
    node.displayName = node.displayName || (r.agent_id ? (() => {
      const a = agentsById.get(r.agent_id);
      return a ? a.display_name || a.name : "";
    })() : "");
    const agent = r.agent_id ? agentsById.get(r.agent_id) : null;
    node.tier = agent?.tier || node.tier;
  }
  for (const ai of db.prepare(`SELECT ai.*, t.display_id taskDisplay FROM agent_instances ai
      LEFT JOIN tasks t ON t.id=ai.task_id WHERE ai.task_id IS NOT NULL ORDER BY ai.spawned_at`).all()) {
    if (ai.session_id) {
      const node = push(ai.session_id);
      node.tier = node.tier || ai.kind;
      node.taskId = node.taskId || ai.task_id;
      node.instanceId = node.instanceId || ai.id;
      node.displayName = node.displayName || ai.display_name || "";
    } else {
      const node = push(`planned:${ai.id}`);
      node.role = ai.kind;
      node.tier = ai.kind;
      node.taskId = ai.task_id;
      node.taskDisplayId = ai.taskDisplay || null;
      node.displayName = ai.display_name || "";
      node.runtimeName = ai.runtime_name;
      node.status = "unbound";
      node.planned = true;
    }
  }
  const children = service.dshChildren instanceof Map ? service.dshChildren : /* @__PURE__ */ new Map();
  const current = String(service.currentSessionId || "");
  for (const sid of ws?.sessionIds || []) {
    const id = String(sid);
    if (live.size > 0 && !live.has(id) && !bound.has(id)) continue;
    push(id).role = "L0";
  }
  for (const [parentSessionId, kids] of children) {
    for (const kid of kids || []) {
      if (live.size > 0 && !live.has(String(kid.id)) && !bound.has(String(kid.id))) continue;
      const node = push(kid.id);
      if (!node.parentSessionId) node.parentSessionId = parentSessionId;
      node.name = node.name || kid.name || "";
    }
  }
  for (const node of nodes.values()) {
    const task = node.taskId ? tasksById.get(node.taskId) : null;
    node.taskDisplayId = node.taskDisplayId || task?.display_id || null;
    node.taskTitle = node.taskTitle || task?.title || null;
    const n = node.nodeId ? nodesById.get(node.nodeId) : null;
    node.nodeDisplayId = n?.display_id || null;
    node.name = node.name || node.displayName || node.runtimeName || "";
    const roleName = node.displayName || (node.agentId ? agentsById.get(node.agentId)?.display_name || agentsById.get(node.agentId)?.name : "") || (node.role && node.role !== "L0" ? node.role : "");
    const taskTitle = node.taskId ? tasksById.get(node.taskId)?.title : null;
    if (roleName && taskTitle) node.label = `${roleName} \xB7 ${taskTitle} \xB7 ${node.role}`;
    else node.fallback = true;
    const act = activity.get(node.sessionId);
    if (node.planned) node.status = act?.running === true ? "running" : "unbound";
    else node.status = node.sessionId === String(service.currentSessionId || "") ? "running" : statusOf(node._binding, act);
    delete node._binding;
  }
  const l0ByTask = /* @__PURE__ */ new Map();
  const l1sByTask = /* @__PURE__ */ new Map();
  for (const node of nodes.values()) {
    if (!node.taskId || node.planned) continue;
    if (node.role === "L0" && !l0ByTask.has(node.taskId)) l0ByTask.set(node.taskId, node);
    if (node.role === "L1") {
      if (!l1sByTask.has(node.taskId)) l1sByTask.set(node.taskId, []);
      l1sByTask.get(node.taskId).push(node);
    }
  }
  const leases = [...leaseBySession.values()];
  for (const node of nodes.values()) {
    if (node.parentSessionId || !node.taskId || node.role === "L0") continue;
    if (node.role === "L1") {
      const l0 = l0ByTask.get(node.taskId);
      if (l0 && l0 !== node) node.parentSessionId = l0.sessionId;
    } else if (node.role === "L2") {
      const l1s = l1sByTask.get(node.taskId) || [];
      let pick = null;
      if (l1s.length > 1 && node.nodeId) {
        const lease = leases.find((l) => l.node_id === node.nodeId && l1s.some((p) => p.sessionId === String(l.session_id)));
        if (lease) pick = l1s.find((p) => p.sessionId === String(lease.session_id));
      }
      if (!pick && l1s.length) pick = l1s[0];
      if (pick && pick !== node) node.parentSessionId = pick.sessionId;
    }
  }
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parentSessionId ? nodes.get(node.parentSessionId) : null;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }
  const order = (list) => {
    list.sort((a, b) => (a.boundAt || 0) - (b.boundAt || 0) || a.sessionId.localeCompare(b.sessionId));
    for (const n of list) order(n.children);
  };
  order(roots);
  const serialize = (n) => ({
    sessionId: n.sessionId,
    name: n.name || n.sessionId,
    label: n.label || null,
    fallback: !!n.fallback,
    role: n.role,
    tier: n.tier,
    parentSessionId: n.parentSessionId,
    taskId: n.taskId,
    taskDisplayId: n.taskDisplayId,
    taskTitle: n.taskTitle || null,
    nodeId: n.nodeId,
    nodeDisplayId: n.nodeDisplayId,
    status: n.status,
    planned: n.planned,
    childrenCount: n.children.length
  });
  const flatten = (list) => list.flatMap((n) => [serialize(n), ...flatten(n.children)]);
  return { roots: roots.map(serialize), flat: flatten(roots), builtAt: Date.now() };
}
export {
  buildAgentTree
};
