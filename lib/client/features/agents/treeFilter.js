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
const DEFAULT_TREE_TAB_PREFS = { showArchived: false, showClosed: false, collapsed: [], sort: "recent" };
const normalizeTreeCollapsed = (v) => {
  if (!Array.isArray(v)) return [];
  const seen = /* @__PURE__ */ new Set(), out = [];
  for (const raw of v) {
    if (typeof raw !== "string" || !raw || seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw);
  }
  return out;
};
const readTabSection = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw;
  return {
    showArchived: normalizeTreeShowArchived(o.showArchived),
    showClosed: normalizeTreeShowClosed(o.showClosed),
    collapsed: normalizeTreeCollapsed(o.collapsed),
    sort: normalizeTreeSort(o.sort)
  };
};
function readTreeTabPrefs(prefs, tab) {
  const root = prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs : {};
  const scoped = readTabSection(root[tab]);
  if (scoped) return scoped;
  if (tab === "tasks") {
    const legacy = readTabSection(root);
    if (legacy) return legacy;
  }
  return { ...DEFAULT_TREE_TAB_PREFS, collapsed: [] };
}
function readTreePrefs(prefs) {
  return { tab: readTreeTab(prefs), tasks: readTreeTabPrefs(prefs, "tasks"), solo: readTreeTabPrefs(prefs, "solo") };
}
const childCountOf = (row) => {
  const kids = row?.children;
  return Array.isArray(kids) ? kids.length : 0;
};
const nodeNamesOf = (row) => {
  const r = row;
  const raw = Array.isArray(r?.nodeNames) ? r.nodeNames : r?.nodeName ? [r.nodeName] : [];
  return raw.map((x) => String(x ?? "").trim()).filter(Boolean);
};
function nodeNamesText(names, t) {
  const clean = names.map((x) => String(x ?? "").trim()).filter(Boolean);
  if (!clean.length) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return t("agents.tree.nodePair", { a: clean[0], b: clean[1] });
  return t("agents.tree.moreNodes", { a: clean[0], b: clean[1], n: clean.length });
}
function treeRowSubline(row, when, t) {
  const r = row;
  if (!r) return "";
  if (r.soloGroup) return t("agents.tree.chatCount", { n: childCountOf(r) });
  const time = when || t("agents.tree.noActivity");
  if (r.chat) return `${t("agents.tree.chatTag")} · ${time}`;
  const parts = [];
  if (Number(r.depth || 0) === 0) {
    if (r.taskDisplayId) parts.push(String(r.taskDisplayId));
    if (r.taskTitle) parts.push(String(r.taskTitle));
  } else {
    const names = nodeNamesOf(r);
    if (names.length) parts.push(nodeNamesText(names, t));
  }
  parts.push(time);
  return parts.join(" · ");
}
function soloAgentGroups(chats, statuses, opts = {}) {
  const sort = opts.sort || "recent";
  const visible = visibleChatRoots(chatTreeRoots(chats, statuses), { showClosed: opts.showClosed === true, showArchived: opts.showArchived === true });
  const buckets = /* @__PURE__ */ new Map();
  for (const chat of visible) {
    const ref = String(chat?.agentRef || "");
    const name = String(chat?.agentName || chat?.name || "");
    const gk = ref || name || String(chat?.key || "agent");
    let g = buckets.get(gk);
    if (!g) {
      g = { key: `agent-${gk}`, name, ref: ref || null, seed: chat?.avatarSeed, color: chat?.avatarColor, chats: [], last: 0 };
      buckets.set(gk, g);
    }
    if (!g.seed && chat?.avatarSeed) g.seed = chat.avatarSeed;
    if (!g.color && chat?.avatarColor) g.color = chat.avatarColor;
    g.chats.push(chat);
    g.last = Math.max(g.last, Number(chat?.lastActive) || 0);
  }
  const groups = [...buckets.values()].map((g) => {
    const children = sortTreeRoots(g.chats, sort, (c) => ({ title: c.label || c.name || c.agentName, lastActive: c.lastActive })).map((c) => ({ ...c, depth: 1 }));
    return {
      key: g.key,
      soloGroup: true,
      agentGroup: true,
      chat: false,
      agentRef: g.ref,
      ref: g.ref,
      name: g.name,
      label: g.name,
      agentName: g.name,
      avatarSeed: g.seed || g.name,
      avatarColor: g.color || null,
      state: null,
      status: null,
      lastActive: g.last || null,
      archivedAt: null,
      taskId: null,
      taskTitle: null,
      taskClosed: false,
      agentRole: null,
      children,
      depth: 0
    };
  });
  return sortTreeRoots(groups, sort, (g) => ({ title: g.label || g.name, lastActive: g.lastActive }));
}
export {
  DEFAULT_TREE_TAB_PREFS,
  TREE_SORTS,
  TREE_TABS,
  chatTreeRoots,
  childCountOf,
  countSoloTabRoots,
  countTaskTabRoots,
  countTreeStates,
  hasArchivedRows,
  isArchived,
  matchesTreeState,
  nodeNamesOf,
  nodeNamesText,
  normalizeTreeCollapsed,
  normalizeTreeShowArchived,
  normalizeTreeShowClosed,
  normalizeTreeSort,
  normalizeTreeTab,
  pruneArchivedRows,
  pruneTree,
  readOpenTaskId,
  readTreePrefs,
  readTreeTab,
  readTreeTabPrefs,
  rootTaskClosed,
  scopedTreeGroups,
  soloAgentGroups,
  sortTreeRoots,
  toggleOpenTaskId,
  treeRowSubline,
  visibleChatRoots,
  visibleTreeRoots
};
