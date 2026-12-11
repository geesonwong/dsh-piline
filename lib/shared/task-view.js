const PRIORITY_COLOR_KEYS = ["p0", "p1", "p2", "p3", "p4"];
function priorityColorKey(value) {
  if (value === null || value === void 0 || value === "" || value === " ") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}
function bulkExpandState(tasks, groupIds) {
  const ids = Array.isArray(tasks) ? tasks.filter((t) => (t && t.nodes || []).length).map((t) => t.id) : [];
  return { openNodes: ids, openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
function collapseToTasksState(groupIds) {
  return { openNodes: [], openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
export {
  PRIORITY_COLOR_KEYS,
  bulkExpandState,
  collapseToTasksState,
  priorityColorKey
};
