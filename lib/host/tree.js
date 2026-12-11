const normId = (sid) => String(sid || "").replace(/^session-/, "");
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
  const agentsById = new Map(db.prepare("SELECT id,name,display_name,role,avatar_seed,avatar_color FROM agents").all().map((a) => [a.id, a]));
  const tasksById = new Map(db.prepare("SELECT id,display_id,title,status FROM tasks").all().map((t) => [t.id, t]));
  const nodesById = new Map(db.prepare("SELECT id,display_id,name FROM nodes").all().map((n) => [n.id, n]));
  const taskClosed = new Set([...tasksById.values()].filter((t) => ["completed", "terminated"].includes(t.status)).map((t) => t.id));
  const leaseBySession = /* @__PURE__ */ new Map();
  for (const l of db.prepare("SELECT * FROM node_leases").all()) {
    if (!leaseBySession.has(l.session_id)) leaseBySession.set(l.session_id, l);
  }
  const bindings = db.prepare("SELECT * FROM agent_sessions ORDER BY bound_at").all();
  const bindingByNorm = new Map(bindings.map((r) => [normId(r.session_id), r]));
  const instances = db.prepare(`SELECT ai.*, t.display_id taskDisplay, t.status taskStatus FROM agent_instances ai
      LEFT JOIN tasks t ON t.id=ai.task_id WHERE ai.task_id IS NOT NULL ORDER BY ai.spawned_at`).all();
  const instBySession = new Map(instances.filter((i) => i.session_id).map((i) => [normId(i.session_id), i]));
  const instById = new Map(instances.map((i) => [i.id, i]));
  const nodesByInstance = /* @__PURE__ */ new Map();
  for (const nn of db.prepare("SELECT assignee_agent_instance_id i, updated_at u FROM nodes WHERE assignee_agent_instance_id IS NOT NULL").all()) {
    if (!nodesByInstance.has(nn.i)) nodesByInstance.set(nn.i, []);
    nodesByInstance.get(nn.i).push(Number(nn.u) || 0);
  }
  const nodes = /* @__PURE__ */ new Map();
  const push = (openId, key) => {
    if (!openId) return null;
    const k = key || normId(openId);
    let node = nodes.get(k);
    if (!node) {
      node = {
        key: k,
        openId: String(openId),
        name: "",
        role: null,
        tier: null,
        parentKey: null,
        taskId: null,
        nodeId: null,
        status: "inactive",
        boundAt: 0,
        children: [],
        planned: false,
        runtime: false,
        depth: 0
      };
      nodes.set(k, node);
    }
    return node;
  };
  const snapshot = service.dshTreeSnapshot instanceof Map ? service.dshTreeSnapshot : null;
  const rootIds = [];
  if (snapshot && snapshot.size > 0) {
    for (const [rootId, entries] of snapshot) {
      if (!Array.isArray(entries)) continue;
      const root = push(rootId);
      root.role = "L0";
      root.tier = "L0";
      root.runtime = true;
      root.depth = 0;
      rootIds.push(root.key);
      for (const e of entries) {
        const node = push(e.id);
        node.runtime = true;
        node.parentKey = e.parentId ? normId(e.parentId) : root.key;
        node.depth = Number(e.depth) || 0;
        node.runtimeName = e.path || e.name || e.label || "";
        node.runtimeMode = e.mode || null;
        node.runtimeKind = e.kind || null;
      }
    }
  } else {
    for (const sid of ws?.sessionIds || []) {
      const root = push(sid);
      root.role = "L0";
      root.tier = "L0";
      root.depth = 0;
      rootIds.push(root.key);
    }
  }
  for (const r of bindings) {
    let node = nodes.get(normId(r.session_id));
    if (!node) {
      if (snapshot && snapshot.size > 0 && (!r.task_id || taskClosed.has(r.task_id))) continue;
      node = push(r.session_id);
      node.parentKey = r.parent_session_id ? normId(r.parent_session_id) : null;
    }
    node.binding = r;
    node.role = r.role || node.role;
    node.tier = node.tier || r.role;
    node.taskId = node.taskId || r.task_id || null;
    node.nodeId = node.nodeId || r.node_id || leaseBySession.get(r.session_id)?.node_id || null;
    if (r.parent_session_id && !node.runtime) node.parentKey = normId(r.parent_session_id);
    node.boundAt = r.bound_at || node.boundAt;
  }
  for (const ai of instances) {
    if (ai.session_id && nodes.has(normId(ai.session_id))) {
      const node = nodes.get(normId(ai.session_id));
      node.instanceId = ai.id;
      node.tier = node.tier || ai.kind;
      node.role = node.role || ai.kind;
      node.taskId = node.taskId || ai.task_id;
    }
  }
  const l0ByTask = /* @__PURE__ */ new Map(), l1ByTask = /* @__PURE__ */ new Map();
  for (const node of nodes.values()) {
    if (!node.taskId) continue;
    if (node.role === "L0" && !l0ByTask.has(node.taskId)) l0ByTask.set(node.taskId, node);
    if (node.role === "L1") {
      if (!l1ByTask.has(node.taskId)) l1ByTask.set(node.taskId, []);
      l1ByTask.get(node.taskId).push(node);
    }
  }
  for (const node of nodes.values()) {
    if (node.role === "L0") continue;
    if (node.parentKey && nodes.has(node.parentKey) && nodes.get(node.parentKey) !== node) continue;
    node.parentKey = null;
    if (node.role === "L1") {
      const l0 = node.taskId ? l0ByTask.get(node.taskId) : null;
      if (l0) node.parentKey = l0.key;
      else if (rootIds.length === 1) node.parentKey = rootIds[0];
    } else if (node.role === "L2" || node.role === "L3") {
      const l1s = node.taskId ? l1ByTask.get(node.taskId) || [] : [];
      let pick = null;
      if (l1s.length > 1 && node.nodeId) {
        const lease = [...leaseBySession.values()].find((l) => l.node_id === node.nodeId && l1s.some((p) => p.key === normId(l.session_id)));
        if (lease) pick = l1s.find((p) => p.key === normId(lease.session_id));
      }
      if (!pick && l1s.length) pick = l1s[0];
      if (pick) node.parentKey = pick.key;
    }
  }
  for (const ai of instances) {
    if (ai.session_id) continue;
    const parentNode = ai.parent_agent_instance_id ? instById.get(ai.parent_agent_instance_id)?.session_id ? nodes.get(normId(instById.get(ai.parent_agent_instance_id).session_id)) : null : null;
    const node = push(`planned:${ai.id}`, `planned:${ai.id}`);
    node.role = ai.kind;
    node.tier = ai.kind;
    node.taskId = ai.task_id;
    node.taskDisplayId = ai.taskDisplay || null;
    node.displayName = ai.display_name || "";
    node.runtimeName = ai.runtime_name;
    node.status = "unbound";
    node.planned = true;
    node.instanceId = ai.id;
    if (parentNode) node.parentKey = parentNode.key;
  }
  for (const node of nodes.values()) {
    const ai = node.instanceId ? instById.get(node.instanceId) : null;
    const agentId = ai?.agent_id || node.binding?.agent_id || null;
    const agent = agentId ? agentsById.get(agentId) : null;
    node.agentId = agentId || void 0;
    node.avatarSeed = agent?.avatar_seed || ai?.display_name || agent?.name || node.runtimeName || node.key;
    node.avatarColor = agent?.avatar_color || void 0;
    node.displayName = ai?.display_name || agent?.display_name || agent?.name || "";
    node.instanceHandle = ai?.runtime_name || null;
    const task = node.taskId ? tasksById.get(node.taskId) : null;
    node.taskDisplayId = task?.display_id || node.taskDisplayId || null;
    node.taskTitle = task?.title || null;
    const n = node.nodeId ? nodesById.get(node.nodeId) : null;
    node.nodeName = n?.name || null;
    node.name = node.displayName || node.runtimeName || node.runtimeHandleName || "";
    node.bound = Boolean(ai || node.binding?.agent_id);
    node.agentRole = agent?.role || null;
    node.instanceClosed = ai?.status === "closed";
    node.lastActive = Math.max(
      Number(node.binding?.updated_at) || 0,
      Number(ai?.spawned_at) || 0,
      ...node.instanceId ? nodesByInstance.get(node.instanceId) || [] : []
    );
    const act = activity.get(node.openId) || activity.get(node.key);
    if (node.planned) node.status = act?.running === true ? "running" : "unbound";
    else if (node.runtime && !node.binding) node.status = act?.running === true ? "running" : "idle";
    else node.status = node.openId === String(service.currentSessionId || "") ? "running" : statusOf(node.binding, act);
    delete node.binding;
  }
  for (const node of nodes.values()) if (!node.bound && node.role !== "L0") nodes.delete(node.key);
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parentKey ? nodes.get(node.parentKey) : null;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }
  const setDepth = (node, depth) => {
    node.depth = depth;
    for (const c of node.children) setDepth(c, depth + 1);
  };
  const touch = (node) => {
    for (const c of node.children) node.lastActive = Math.max(node.lastActive || 0, touch(c));
    return node.lastActive || 0;
  };
  roots.forEach(touch);
  const order = (list) => {
    list.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0) || (a.boundAt || 0) - (b.boundAt || 0) || a.key.localeCompare(b.key));
    for (const n of list) order(n.children);
  };
  order(roots);
  roots.forEach((r) => setDepth(r, 0));
  const serialize = (n) => ({
    sessionId: n.openId,
    key: n.key,
    name: n.name || "",
    label: n.name || null,
    role: n.role,
    tier: n.tier,
    depth: n.depth,
    parentSessionId: n.parentKey || null,
    taskId: n.taskId,
    taskDisplayId: n.taskDisplayId,
    taskTitle: n.taskTitle || null,
    nodeId: n.nodeId,
    nodeName: n.nodeName,
    nodeDisplayId: n.nodeId || null,
    agentId: n.agentId || null,
    avatarSeed: n.avatarSeed,
    avatarColor: n.avatarColor || null,
    instanceId: n.instanceHandle,
    bound: n.bound,
    runtime: n.runtime,
    status: n.status,
    planned: n.planned,
    childrenCount: n.children.length,
    /* 展示状态四档：主会话看自身会话状态；其余先看任务／实例是否已收口，再看是否在跑。 */
    state: n.role === "L0" ? n.status === "running" ? "running" : "idle" : n.planned ? "planned" : n.instanceClosed || n.taskId && taskClosed.has(n.taskId) || n.status === "completed" ? "done" : n.status === "running" ? "running" : "idle",
    agentRole: n.agentRole,
    lastActive: n.lastActive || null,
    taskClosed: n.taskId ? taskClosed.has(n.taskId) : false,
    children: n.children.map(serialize)
  });
  const nested = roots.map(serialize);
  const flatten = (list) => list.flatMap((n) => [serialize(n), ...flatten(n.children)]);
  return { roots: nested, flat: flatten(roots), builtAt: Date.now(), source: snapshot && snapshot.size > 0 ? "runtime" : "bindings" };
}
export {
  buildAgentTree
};
