// Task page pure logic: status filters, view state, avatar/segments, line diff.
import { TASK_STATUSES, taskStatusOf } from '../../shared/status.js';
import type { TaskStatus } from '../../shared/status.js';

export type TaskLike = Record<string, any> & { id?: any; status?: any; attention?: unknown[]; nodes?: any[] };

/* ===== Status filters ===== */
export const INCOMPLETE_STATUSES: readonly TaskStatus[] = ['not_started', 'running', 'paused'];

export interface TaskFilterState { statusSet: TaskStatus[] }

export function normalizeStatusSet(v: unknown): TaskStatus[] {
  const picked = Array.isArray(v) ? v : []; const list = TASK_STATUSES.filter(s => picked.includes(s));
  return list.length ? list : [...TASK_STATUSES];
}

export const isAllStatuses = (set: readonly TaskStatus[]): boolean => TASK_STATUSES.every(s => set.includes(s));

export const isIncompleteStatusSet = (set: readonly TaskStatus[]): boolean =>
  set.length === INCOMPLETE_STATUSES.length && INCOMPLETE_STATUSES.every(s => set.includes(s));

export const toggleAllStatuses = (_set: readonly TaskStatus[]): TaskStatus[] => [...TASK_STATUSES];

export function toggleStatus(set: readonly TaskStatus[], s: TaskStatus): TaskStatus[] {
  if (!set.includes(s)) return TASK_STATUSES.filter(x => x === s || set.includes(x)); const kept = set.filter(x => x !== s);
  return kept.length ? TASK_STATUSES.filter(x => kept.includes(x)) : [...set];
}

/** 聚焦单个状态：已只选中它时恢复全选，否则只保留它。 */
export function focusOnlyStatus(set: readonly TaskStatus[], s: TaskStatus): TaskStatus[] {
  return set.length === 1 && set.includes(s) ? [...TASK_STATUSES] : [s];
}

export function readTaskFilterPrefs(prefs: Record<string, any> | null | undefined): TaskFilterState {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  if (Array.isArray(p.statusSet)) return { statusSet: normalizeStatusSet(p.statusSet) };
  const legacyZen = p.zenMode === 'todo' || p.zen === true ? 'todo' : p.zenMode === 'focus' ? 'focus' : '';
  if (legacyZen === 'todo') return { statusSet: [...INCOMPLETE_STATUSES] };
  if (legacyZen === 'focus') return { statusSet: [...TASK_STATUSES] };
  const legacy = String(p.filter ?? 'all');
  const statusSet = (TASK_STATUSES as readonly string[]).includes(legacy) ? [legacy as TaskStatus] : [...TASK_STATUSES];
  return { statusSet };
}

export const resetTaskFilter = (): TaskFilterState => ({ statusSet: [...TASK_STATUSES] });

export function matchesTaskFilter(task: TaskLike, statusSet: readonly TaskStatus[]): boolean {
  return (statusSet as readonly string[]).includes(taskStatusOf(task));
}

/* ===== Task view state ===== */
export function priorityColorKey(value: unknown): string | null {
  if (value == null || value === '' || value === ' ') return null; const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}

export function bulkExpandState(tasks: unknown, groupIds: unknown) {
  const ids = Array.isArray(tasks) ? tasks.filter(t => (t?.nodes || []).length).map(t => t.id) : [];
  return { openNodes: ids, openedGroups: (groupIds as string[] | null | undefined || []).slice(), closedGroups: [] as string[] };
}

export function collapseToTasksState(groupIds: unknown) {
  return { openNodes: [] as string[], openedGroups: (groupIds as string[] | null | undefined || []).slice(), closedGroups: [] as string[] };
}

/* ===== Avatar colors & task progress segments ===== */
export const MACARON_COLORS = ['#FCA5A5', '#FDBA74', '#FDE68A', '#BEF264', '#86EFAC', '#5EEAD4', '#7DD3FC', '#93C5FD', '#A5B4FC', '#C4B5FD', '#F0ABFC', '#F9A8D4'];
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function macaronFor(seed: unknown): string {
  let x = 0; for (const ch of String(seed || '?')) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return MACARON_COLORS[x % MACARON_COLORS.length];
}

export const avatarBg = (agent: TaskLike | null | undefined): string => {
  const c = String(agent?.avatarColor || '').toUpperCase();
  return MACARON_COLORS.includes(c) ? c : macaronFor(agent?.avatarSeed || agent?.name || '?'); };

export const randomSeed = (): string => Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

export const taskNormalNodes = (t: TaskLike | null | undefined): any[] => (t?.nodes || []).filter((n: any) => n.nodeRole === 'normal');

export function taskSegments(t: TaskLike | null | undefined) {
  const ns = taskNormalNodes(t), count = (st: string) => ns.filter((n: any) => n.status === st).length;
  const done = count('done'), running = count('running'), blocked = count('blocked');
  return { total: ns.length, done, running, blocked, todo: Math.max(0, ns.length - done - running - blocked) };
}

/* ===== Line-level LCS diff with prefix/suffix trimming and coarse fallback ===== */
export type DiffKind = 'equal' | 'add' | 'del';

export interface DiffLine { text: string; kind: DiffKind; }

export interface LineDiff { left: DiffLine[]; right: DiffLine[]; added: number; removed: number; coarse: boolean; }

export const DIFF_MAX_LINES = 2000;

export function diffLines(aText: unknown, bText: unknown): LineDiff {
  const a = String(aText ?? '').split('\n'), b = String(bText ?? '').split('\n'); const left: DiffLine[] = [], right: DiffLine[] = [];
  let added = 0, removed = 0, coarse = false, start = 0;

  while (start < a.length && start < b.length && a[start] === b[start]) {
    left.push({ text: a[start], kind: 'equal' }); right.push({ text: b[start], kind: 'equal' });
    start++;
  }
  let endA = a.length - 1, endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) { endA--; endB--; }

  const midA = a.slice(start, endA + 1), midB = b.slice(start, endB + 1); const n = midA.length, m = midB.length;
  if (n > 0 && m > 0 && n + m <= DIFF_MAX_LINES) {
    const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && midA[i] === midB[j]) {
        left.push({ text: midA[i++], kind: 'equal' }); right.push({ text: midB[j++], kind: 'equal' });
      } else if (i < n && (j >= m || dp[i + 1][j] >= dp[i][j + 1])) {
        left.push({ text: midA[i++], kind: 'del' }); removed++;
      } else {
        right.push({ text: midB[j++], kind: 'add' }); added++;
      }
    }
  } else if (n > 0 || m > 0) {
    coarse = n + m > DIFF_MAX_LINES;
    for (const text of midA) { left.push({ text, kind: 'del' }); removed++; }
    for (const text of midB) { right.push({ text, kind: 'add' }); added++; }
  }
  for (let k = endA + 1; k < a.length; k++) left.push({ text: a[k], kind: 'equal' });
  for (let k = endB + 1; k < b.length; k++) right.push({ text: b[k], kind: 'equal' }); return { left, right, added, removed, coarse };
}
