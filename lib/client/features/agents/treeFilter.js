import { isClosedTaskStatus, taskStatusOf } from "../../../shared/status.js";
const normalizeTreeShowClosed = (v) => v === true;
const normalizeTreeShowArchived = (v) => v === true;
const isArchived = (node) => node?.archivedAt != null;
function pruneArchivedRows(nodes, showArchived) {
  if (!Array.isArray(nodes)) return [];
  if (showArchived) return [...nodes];
  const out = [];
  for (const node of nodes) {
    if (isArchived(node)) continue;
    const kids = node?.children;
    if (Array.isArray(kids) && kids.length) {
      const kept = pruneArchivedRows(kids, false);
      if (kept.length !== kids.length || kept.some((k, i) => k !== kids[i])) {
        out.push({ ...node, children: kept });
        continue;
      }
    }
    out.push(node);
  }
  return out;
}
const hasArchivedRows = (nodes) => (Array.isArray(nodes) ? nodes : []).some((n) => isArchived(n) || Array.isArray(n?.children) && hasArchivedRows(n.children));
function rootTaskClosed(root, taskById) {
  const t = taskById?.get(String(root?.taskId ?? ""));
  if (t) return isClosedTaskStatus(taskStatusOf(t));
  return root?.taskClosed === true;
}
function visibleTreeRoots(roots, opts) {
  const byId = opts.taskById ?? null, showArchived = opts.showArchived === true;
  const kept = roots.filter((root) => {
    if (!showArchived && isArchived(root)) return false;
    if (byId && !byId.has(String(root?.taskId ?? ""))) return false;
    return !!opts.showClosed || !rootTaskClosed(root, byId);
  });
  return pruneArchivedRows(kept, showArchived);
}
function matchesTreeState(state, filter) {
  if (filter === "all") return true;
  if (filter === "closed") return state === "closed" || state === "failed";
  return String(state ?? "") === filter;
}
function countTreeStates(nodes, opts = {}) {
  const counts = { planned: 0, running: 0, idle: 0, closed: 0, failed: 0 };
  const showArchived = opts.showArchived === true;
  for (const n of nodes) {
    if (!showArchived && isArchived(n)) continue;
    const s = String(n?.state ?? "");
    if (s in counts) counts[s]++;
  }
  return counts;
}
function pruneTree(node, pred) {
  const kids = (node?.children || []).map((c) => pruneTree(c, pred)).filter(Boolean);
  return pred(node) || kids.length ? { ...node, children: kids } : null;
}
function chatTreeRoots(chats, statuses) {
  return (Array.isArray(chats) ? chats : []).filter((c) => c && c.sessionId).map((c) => {
    const name = String(c.agentName || c.displayName || c.sessionId), state = statuses.includes(String(c.status)) ? String(c.status) : "idle";
    return {
      key: `chat-${String(c.id)}`,
      chat: true,
      sessionId: String(c.sessionId),
      sessionRowId: String(c.id),
      role: "solo",
      name,
      label: name,
      agentRef: c.agentRef || null,
      agentName: name,
      avatarSeed: c.avatarSeed || name,
      avatarColor: c.avatarColor || null,
      state,
      status: state,
      lastActive: Number(c.lastActiveAt || c.spawnedAt || 0) || null,
      archivedAt: c.archivedAt ?? null,
      taskId: null,
      taskTitle: null,
      taskClosed: false,
      agentRole: null,
      children: [],
      depth: 0
    };
  });
}
const visibleChatRoots = (roots, opts) => roots.filter((r) => (opts.showArchived === true || !isArchived(r)) && (!!opts.showClosed || !(r?.state === "closed" || r?.state === "failed")));
const TREE_TABS = ["tasks", "solo"];
const normalizeTreeTab = (v) => v === "solo" ? "solo" : "tasks";
const readTreeTab = (prefs) => normalizeTreeTab(prefs && typeof prefs === "object" ? prefs.tab : void 0);
const readOpenTaskId = (prefs) => {
  const raw = prefs && typeof prefs === "object" ? prefs.tasks : void 0;
  if (!Array.isArray(raw)) return null;
  const first = raw[0];
  return typeof first === "string" && first ? first : null;
};
const toggleOpenTaskId = (current, id) => {
  const key = String(id ?? "");
  return !key ? current : current === key ? null : key;
};
function scopedTreeGroups(roots, scope, opts = {}) {
  const byTask = /* @__PURE__ */ new Map();
  for (const r of Array.isArray(roots) ? roots : []) {
    const id = String(r?.taskId ?? "");
    if (!id) continue;
    const list = byTask.get(id);
    if (list) list.push(r);
    else byTask.set(id, [r]);
  }
  const showArchived = opts.showArchived === true, seen = /* @__PURE__ */ new Set();
  const groups = [];
  for (const g of Array.isArray(scope) ? scope : []) {
    const ids = [];
    for (const raw of Array.isArray(g?.taskIds) ? g.taskIds : []) {
      const id = String(raw);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    const picked = [];
    for (const id of ids) for (const r of byTask.get(id) || []) picked.push(r);
    groups.push({
      graphId: String(g?.graphId ?? ""),
      graphName: String(g?.graphName ?? ""),
      taskIds: ids,
      taskCount: ids.length,
      roots: pruneArchivedRows(picked, showArchived)
    });
  }
  return groups;
}
const countTaskTabRoots = (roots, scope, opts = {}) => scopedTreeGroups(roots, scope, opts).reduce((n, g) => n + g.roots.length, 0);
const countSoloTabRoots = (chatRoots, opts) => visibleChatRoots(chatRoots, opts).length;
const TREE_SORTS = ["recent", "title"];
const normalizeTreeSort = (v) => v === "title" ? "title" : "recent";
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const collate = new Intl.Collator("zh-Hans-CN", { numeric: true, sensitivity: "base" });
function sortTreeRoots(roots, sort, pick) {
  const list = roots.map((node, i) => ({ node, i }));
  if (sort === "title") {
    list.sort((a, b) => {
      const ta = String(pick(a.node).title ?? "").trim(), tb = String(pick(b.node).title ?? "").trim();
      if (!ta || !tb) return ta === tb ? a.i - b.i : ta ? -1 : 1;
      return collate.compare(ta, tb) || a.i - b.i;
    });
  } else {
    list.sort((a, b) => {
      const la = num(pick(a.node).lastActive), lb = num(pick(b.node).lastActive);
      if (!la || !lb) return la === lb ? a.i - b.i : la ? -1 : 1;
      return lb - la || a.i - b.i;
    });
  }
  return list.map((x) => x.node);
}
export {
  TREE_SORTS,
  TREE_TABS,
  chatTreeRoots,
  countSoloTabRoots,
  countTaskTabRoots,
  countTreeStates,
  hasArchivedRows,
  isArchived,
  matchesTreeState,
  normalizeTreeShowArchived,
  normalizeTreeShowClosed,
  normalizeTreeSort,
  normalizeTreeTab,
  pruneArchivedRows,
  pruneTree,
  readOpenTaskId,
  readTreeTab,
  rootTaskClosed,
  scopedTreeGroups,
  sortTreeRoots,
  toggleOpenTaskId,
  visibleChatRoots,
  visibleTreeRoots
};
