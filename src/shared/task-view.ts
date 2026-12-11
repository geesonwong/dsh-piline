/* WT 任务表（第 16 轮）纯逻辑：优先级配色键与展开/折叠归一化。
   客户端用顶层 ESM import 引入（esbuild 打包，禁止 require 本地模块）；
   node 测试用 esbuild transform 直接加载本文件（tests/wt-round16.test.mjs）。 */

export const PRIORITY_COLOR_KEYS = ['p0', 'p1', 'p2', 'p3', 'p4'];

/* P0..P4 -> 配色类名 p0..p4；越界或非整数返回 null（调用方给占位符）。 */
export function priorityColorKey(value) {
  if (value === null || value === undefined || value === '' || value === ' ') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}

/* 「展开」快捷按钮：打开全部组 + 展开所有含环节的任务。 */
export function bulkExpandState(tasks, groupIds) {
  const ids = Array.isArray(tasks) ? tasks.filter(t => (t && t.nodes || []).length).map(t => t.id) : [];
  return { openNodes: ids, openedGroups: (groupIds || []).slice(), closedGroups: [] };
}

/* 「折叠」快捷按钮：折叠到任务级——分组全开、任务行保留、环节子行全关。 */
export function collapseToTasksState(groupIds) {
  return { openNodes: [], openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
