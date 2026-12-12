export const PRIORITY_COLOR_KEYS = ['p0', 'p1', 'p2', 'p3', 'p4'];
export function priorityColorKey(value: any) {
  if (value == null || value === '' || value === ' ') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}
export function bulkExpandState(tasks: any, groupIds: any) {
  const ids = Array.isArray(tasks) ? tasks.filter(t => (t?.nodes || []).length).map(t => t.id) : [];
  return { openNodes: ids, openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
export function collapseToTasksState(groupIds: any) {
  return { openNodes: [], openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
