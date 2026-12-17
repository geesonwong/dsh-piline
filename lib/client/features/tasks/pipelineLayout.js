const PIPELINE_OTHER = "__other__";
const UNGROUPED = "ungrouped";
const str = (v) => String(v ?? "");
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const ts = (v) => {
  const n = Date.parse(str(v));
  return Number.isFinite(n) ? n : 0;
};
const isOpen = (t) => {
  const s = str(t?.status);
  return s !== "done" && s !== "completed" && s !== "terminated";
};
const nodeKeyOf = (n) => str(n?.templateKey || n?.key || n?.id);
function fallbackNodes(nodes) {
  return nodes.map((n, i) => ({ n, i })).sort((a, b) => num(a.n.x) - num(b.n.x) || num(a.n.y) - num(b.n.y) || a.i - b.i).map((x) => x.n);
}
const arr = (v) => Array.isArray(v) ? v : [];
function orderColumns(nodes, edges) {
  const list = arr(nodes).map((n, i) => ({ n, i }));
  const byKey = /* @__PURE__ */ new Map();
  for (const item of list) {
    const k = nodeKeyOf(item.n);
    if (k && !byKey.has(k)) byKey.set(k, item);
  }
  const order = [...byKey.values()];
  const allEdges = arr(edges).map((e) => ({ a: str(e?.fromKey), b: str(e?.toKey), kind: str(e?.kind) || "flow" })).filter((e) => byKey.has(e.a) && byKey.has(e.b) && e.a !== e.b);
  const flowIn = new Set(allEdges.filter((e) => e.kind !== "rework").map((e) => e.b));
  const reworkOnly = new Set(allEdges.filter((e) => e.kind === "rework" && !flowIn.has(e.b)).map((e) => e.b));
  const fb = fallbackNodes(order.map((x) => x.n)), fbIdx = new Map(fb.map((n, i) => [nodeKeyOf(n), i]));
  const noFlowIn = fb.filter((x) => !flowIn.has(nodeKeyOf(x)));
  const entryKey = noFlowIn.length ? nodeKeyOf(noFlowIn.find((x) => x.nodeRole === "start") || noFlowIn[0]) : void 0;
  if (entryKey) reworkOnly.delete(entryKey);
  const reworkSrc = /* @__PURE__ */ new Map();
  for (const e of allEdges) if (e.kind === "rework" && reworkOnly.has(e.b) && !reworkSrc.has(e.b)) reworkSrc.set(e.b, e.a);
  const succ = /* @__PURE__ */ new Map(), indeg = /* @__PURE__ */ new Map();
  for (const k of byKey.keys()) {
    succ.set(k, /* @__PURE__ */ new Set());
    indeg.set(k, 0);
  }
  for (const e of allEdges) {
    if (e.kind === "rework" || reworkOnly.has(e.a) || reworkOnly.has(e.b) || succ.get(e.a).has(e.b)) continue;
    succ.get(e.a).add(e.b);
    indeg.set(e.b, (indeg.get(e.b) || 0) + 1);
  }
  const less = (a, b) => (fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0);
  const ready = [...byKey.keys()].filter((k) => !indeg.get(k) && !reworkOnly.has(k)).sort(less);
  const out = [];
  while (ready.length) {
    const k = ready.shift();
    out.push(k);
    for (const s of succ.get(k)) {
      const d = (indeg.get(s) || 1) - 1;
      indeg.set(s, d);
      if (!d) {
        ready.push(s);
        ready.sort(less);
      }
    }
  }
  let cyclic = false;
  if (out.length < byKey.size - reworkOnly.size) {
    cyclic = true;
    out.push(...fallbackNodes(order.filter((x) => !out.includes(nodeKeyOf(x.n)) && !reworkOnly.has(nodeKeyOf(x.n))).map((x) => x.n)).map(nodeKeyOf));
  }
  const posOf = (k) => {
    const i = out.indexOf(k);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  out.push(...[...reworkOnly].sort((a, b) => posOf(reworkSrc.get(a) || "") - posOf(reworkSrc.get(b) || "") || (fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0)));
  return { columns: out.map((key, index) => {
    const n = byKey.get(key).n;
    return { key, name: str(n.name) || key, optional: false, rework: reworkOnly.has(key), index };
  }), cyclic };
}
function optionalKeys(nodes, edges) {
  const keys = new Set(arr(nodes).map(nodeKeyOf).filter(Boolean));
  const flow = arr(edges).filter((e) => e?.kind !== "rework").map((e) => [str(e?.fromKey), str(e?.toKey)]);
  const has = new Set(flow.map(([a, b]) => a + "\0" + b)), preds = /* @__PURE__ */ new Map(), succs = /* @__PURE__ */ new Map();
  for (const [a, b] of flow) {
    if (!keys.has(a) || !keys.has(b) || a === b) continue;
    if (!preds.has(b)) preds.set(b, /* @__PURE__ */ new Set());
    preds.get(b).add(a);
    if (!succs.has(a)) succs.set(a, /* @__PURE__ */ new Set());
    succs.get(a).add(b);
  }
  const out = /* @__PURE__ */ new Set();
  for (const b of keys) for (const u of preds.get(b) || []) for (const w of succs.get(b) || []) if (has.has(u + "\0" + w)) {
    out.add(b);
    break;
  }
  return out;
}
function columnTemplate(graph, tasks) {
  let nodes = arr(graph?.nodes), edges = arr(graph?.edges), source = "graph";
  const pubVid = str(graph?.publishedVersionId), latestIsPublished = !graph || !pubVid || graph.versionStatus === "published" || str(graph?.versionId) === pubVid;
  if (!latestIsPublished || !nodes.length) {
    const list = arr(tasks).filter((t) => !pubVid || str(t?.graphVersionId) === pubVid);
    const rebuilt = rebuildFromTasks(pubVid ? list : arr(tasks));
    if (rebuilt.nodes.length) {
      nodes = rebuilt.nodes;
      edges = rebuilt.edges;
      source = "tasks";
    } else if (!nodes.length) source = "none";
  }
  const { columns, cyclic } = orderColumns(nodes, edges);
  const opt = optionalKeys(nodes, edges);
  return { columns: columns.map((c) => ({ ...c, optional: opt.has(c.key) })), source, cyclic };
}
function rebuildFromTasks(tasks) {
  const seen = /* @__PURE__ */ new Set(), nodes = [], edges = [], edgeSeen = /* @__PURE__ */ new Set();
  for (const t of tasks) {
    const idToKey = /* @__PURE__ */ new Map();
    for (const n of arr(t?.nodes)) {
      const k = nodeKeyOf(n);
      if (!k) continue;
      if (n?.id != null) idToKey.set(str(n.id), k);
      if (!seen.has(k)) {
        seen.add(k);
        nodes.push({ key: k, name: n?.name, nodeRole: n?.nodeRole, x: n?.x, y: n?.y });
      }
    }
    for (const e of arr(t?.edges)) {
      const a = idToKey.get(str(e?.fromId)) || str(e?.fromKey), b = idToKey.get(str(e?.toId)) || str(e?.toKey), sig = a + "\0" + b + "\0" + str(e?.kind);
      if (!a || !b || edgeSeen.has(sig)) continue;
      edgeSeen.add(sig);
      edges.push({ fromKey: a, toKey: b, kind: e?.kind });
    }
  }
  return { nodes, edges };
}
function currentKeyOf(task) {
  const ns = arr(task?.nodes), normal = ns.filter((n) => n?.nodeRole === "normal");
  const notDone = (n) => n?.status !== "done" && n?.status !== "completed" && n?.status !== "terminated";
  const cur = normal.find((n) => n?.status === "running") || normal.find((n) => n?.status === "blocked") || normal.find((n) => notDone(n) && n?.isReady);
  if (cur) return nodeKeyOf(cur);
  if (str(task?.status) !== "terminated") {
    const act = (n) => n?.status === "running" || n?.status === "blocked";
    const start = ns.find((n) => n?.nodeRole === "start"), end = ns.find((n) => n?.nodeRole === "end");
    if (start && act(start)) return nodeKeyOf(start);
    if (end && act(end)) return nodeKeyOf(end);
    return null;
  }
  const next = normal.find(notDone);
  if (next) return nodeKeyOf(next);
  const done = [...normal].reverse().find((n) => !notDone(n));
  return done ? nodeKeyOf(done) : null;
}
function taskColumnKey(task, columns) {
  if (!columns.length) return "";
  const first = columns[0].key, last = columns[columns.length - 1].key, s = str(task?.status);
  if (s === "todo" || s === "not_started") return first;
  if (s === "done" || s === "completed") return last;
  const key = currentKeyOf(task);
  if (s === "terminated") return key && columns.some((c) => c.key === key) ? key : "";
  if (key) {
    if (columns.some((c) => c.key === key)) return key;
    const role = arr(task?.nodes).find((n) => nodeKeyOf(n) === key)?.nodeRole;
    return role === "start" ? first : role === "end" ? last : "";
  }
  return arr(task?.nodes).some((n) => n?.status === "done" || n?.status === "completed") ? last : first;
}
function placeTasks(tasks, columns) {
  const out = /* @__PURE__ */ new Map();
  arr(tasks).forEach((t, order) => {
    if (!t?.id) return;
    const s = str(t?.status);
    out.set(str(t.id), { columnKey: taskColumnKey(t, columns) || PIPELINE_OTHER, rank: { attention: Array.isArray(t?.attention) && t.attention.length > 0, active: s === "running" || s === "paused", updatedAt: ts(t?.updatedAt), order } });
  });
  return out;
}
function compareByRank(a, b) {
  return Number(b.attention) - Number(a.attention) || Number(b.active) - Number(a.active) || b.updatedAt - a.updatedAt || a.order - b.order;
}
function pipelineWorkflows(tasks, graphs) {
  const nameOf = new Map(arr(graphs).map((g) => [str(g?.id), str(g?.name)]));
  const map = /* @__PURE__ */ new Map();
  for (const t of arr(tasks)) {
    const id = str(t?.graphId);
    if (!id || id === UNGROUPED) continue;
    if (!map.has(id)) map.set(id, { id, name: str(t?.graphName) || nameOf.get(id) || id, taskCount: 0, openCount: 0, latest: 0 });
    const o = map.get(id);
    o.taskCount++;
    if (isOpen(t)) o.openCount++;
    o.latest = Math.max(o.latest, ts(t?.updatedAt));
  }
  return [...map.values()].sort((a, b) => b.openCount - a.openCount || b.taskCount - a.taskCount || b.latest - a.latest || a.id.localeCompare(b.id));
}
function pickWorkflow(options, preferred) {
  const p = str(preferred);
  return p && options.some((o) => o.id === p) ? p : options.length ? options[0].id : "";
}
function leadIdOf(t) {
  const l1 = str(t?.l1AgentId);
  if (l1) return l1;
  return str(arr(t?.nodes).find((x) => x?.nodeRole === "normal" && str(x?.assigneeAgentId))?.assigneeAgentId);
}
function columnLeadIds(list) {
  const out = [];
  for (const t of list) {
    const id = leadIdOf(t);
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}
export {
  PIPELINE_OTHER,
  columnLeadIds,
  columnTemplate,
  compareByRank,
  currentKeyOf,
  leadIdOf,
  optionalKeys,
  orderColumns,
  pickWorkflow,
  pipelineWorkflows,
  placeTasks,
  taskColumnKey
};
