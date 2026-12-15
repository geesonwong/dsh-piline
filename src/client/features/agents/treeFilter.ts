// Agent 树的默认收口规则与筛选（纯逻辑、零依赖；AgentTree 与单测共用）。
import { isClosedTaskStatus, taskStatusOf } from '../../../shared/status.js';

/** 任意输入 → 合法勾选态；只有字面 true 算勾选（旧偏好没有这个字段 → false）。 */
export const normalizeTreeShowClosed = (v: unknown): boolean => v === true;

/** 根（任务的 L1 会话）所属任务是否已收口：优先用 state.tasks 里的任务状态（经 taskStatusOf，兼容旧 UI 名），
 *  任务表里没有时退回 Host 树数据自带的 taskClosed 标记。 */
export function rootTaskClosed(root: any, taskById: Map<string, any> | null | undefined): boolean {
  const t = taskById?.get(String(root?.taskId ?? ''));
  if (t) return isClosedTaskStatus(taskStatusOf(t));
  return root?.taskClosed === true;
}

/** 根是否在当前生效范围内：
 *  - 给了任务表时，所属任务不在表里的根一律隐藏（已归档任务的会话不随树数据漏进来）；
 *  - 已收口（已完成 / 已终止）任务的根默认隐藏，勾选「显示已完成任务的会话」后才显示；
 *  - 未收口（未开始 / 进行中 / 暂停中）任务的根始终显示。返回新数组，原数组不改。 */
export function visibleTreeRoots<T>(roots: readonly T[], opts: { showClosed: boolean; taskById?: Map<string, any> | null }): T[] {
  const byId = opts.taskById ?? null;
  return roots.filter((root: any) => {
    if (byId && !byId.has(String(root?.taskId ?? ''))) return false;
    return !!opts.showClosed || !rootTaskClosed(root, byId);
  });
}

/** 筛选项与根的匹配：「全部」不过滤；「已完成」= 会话 closed 或 failed（failed 的行仍显示「失败」词）；其余按会话状态相等。 */
export function matchesTreeState(state: unknown, filter: string): boolean {
  if (filter === 'all') return true;
  if (filter === 'closed') return state === 'closed' || state === 'failed';
  return String(state ?? '') === filter;
}

/** 一批根内所有行（含子会话）按会话状态计数；只给五个会话枚举建键。 */
export function countTreeStates(nodes: readonly any[]): Record<string, number> {
  const counts: Record<string, number> = { planned: 0, running: 0, idle: 0, closed: 0, failed: 0 };
  for (const n of nodes) { const s = String(n?.state ?? ''); if (s in counts) counts[s]++; }
  return counts;
}

/** 按会话状态剪枝一棵子树：命中或子树里有命中的行才保留（保留行的子节点只留命中的那一支）；都不命中返回 null。 */
export function pruneTree(node: any, pred: (n: any) => boolean): any {
  const kids = (node?.children || []).map((c: any) => pruneTree(c, pred)).filter(Boolean);
  return pred(node) || kids.length ? { ...node, children: kids } : null;
}
