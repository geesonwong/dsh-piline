import { isClosedTaskStatus, taskStatusOf } from "../../../shared/status.js";
const normalizeTreeShowClosed = (v) => v === true;
function rootTaskClosed(root, taskById) {
  const t = taskById?.get(String(root?.taskId ?? ""));
  if (t) return isClosedTaskStatus(taskStatusOf(t));
  return root?.taskClosed === true;
}
function visibleTreeRoots(roots, opts) {
  const byId = opts.taskById ?? null;
  return roots.filter((root) => {
    if (byId && !byId.has(String(root?.taskId ?? ""))) return false;
    return !!opts.showClosed || !rootTaskClosed(root, byId);
  });
}
function matchesTreeState(state, filter) {
  if (filter === "all") return true;
  if (filter === "closed") return state === "closed" || state === "failed";
  return String(state ?? "") === filter;
}
function countTreeStates(nodes) {
  const counts = { planned: 0, running: 0, idle: 0, closed: 0, failed: 0 };
  for (const n of nodes) {
    const s = String(n?.state ?? "");
    if (s in counts) counts[s]++;
  }
  return counts;
}
function pruneTree(node, pred) {
  const kids = (node?.children || []).map((c) => pruneTree(c, pred)).filter(Boolean);
  return pred(node) || kids.length ? { ...node, children: kids } : null;
}
export {
  countTreeStates,
  matchesTreeState,
  normalizeTreeShowClosed,
  pruneTree,
  rootTaskClosed,
  visibleTreeRoots
};
