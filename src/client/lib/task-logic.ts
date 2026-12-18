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

/* ===== 任务列表分组与排序（原 TasksView.buildGroups） ===== */

/** 人工闸门受阻的环节（blocked + blockedReason=human）。 */
export const taskHumanBlocked = (t: TaskLike | null | undefined): any[] =>
  (t?.nodes || []).filter((n: any) => n.status === 'blocked' && n.blockedReason === 'human');

/** 任意受阻环节。 */
export const taskAnyBlocked = (t: TaskLike | null | undefined): boolean =>
  (t?.nodes || []).some((n: any) => n.status === 'blocked');

/** 任务列表排序权重：人工受阻(0) < 任意受阻(1) < 进行中(2) < 未开始(3) < 其他(4)。 */
export const taskRank = (t: TaskLike | null | undefined): number => {
  const st = taskStatusOf(t ?? {});
  return taskHumanBlocked(t).length ? 0 : taskAnyBlocked(t) ? 1 : st === 'running' ? 2 : st === 'not_started' ? 3 : 4;
};

export type TaskGroup = Record<string, any> & { gid: string; name: string; tasks: TaskLike[]; latest: any };

/** 任务列表分组：按 graphId 分组（缺省 ungrouped），组内按 rank + updatedAt 倒序，组间受阻优先 + 最新更新倒序。
 *  纯函数；缺省分组名由视图层传入（tr('tasks.detail.noWorkflow')），不反向依赖 i18n / format。 */
export function buildTaskGroups(visible: readonly TaskLike[], labels: { noWorkflow?: string } = {}): TaskGroup[] {
  const ts = (v: unknown) => Number(new Date((v as any) || 0));
  const map = new Map<string, TaskGroup>();
  for (const t of visible) {
    const gid = String(t.graphId || 'ungrouped');
    if (!map.has(gid)) map.set(gid, { gid, name: String(t.graphName || labels.noWorkflow || ''), tasks: [], latest: t.updatedAt });
    const g = map.get(gid)!;
    g.tasks.push(t);
    if (ts(t.updatedAt) > ts(g.latest)) g.latest = t.updatedAt;
  }
  const groups = Array.from(map.values());
  groups.forEach(g => g.tasks.sort((a, b) => (taskRank(a) - taskRank(b)) || ts(b.updatedAt) - ts(a.updatedAt)));
  const blocked = (g: TaskGroup) => (g.tasks.some(t => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0);
  return groups.sort((a, b) => blocked(b) - blocked(a) || ts(b.latest) - ts(a.latest));
}

/* ===== 任务列表手风琴偏好、归档标记、负责人运行时入口 ===== */

/** 任务列表手风琴偏好：旧字段 tasks 是数组，取第一个作为当前展开的任务 id；其余情况视为全部折叠。 */
export const readOpenTaskId = (prefs: unknown): string | null => {
  const raw = prefs && typeof prefs === 'object' ? (prefs as Record<string, unknown>).tasks : undefined;
  if (!Array.isArray(raw)) return null;
  const first = raw[0];
  return typeof first === 'string' && first ? first : null;
};

/** 点击任务行：当前已展开它则折叠（允许全部折叠），否则只展开它。 */
export const toggleOpenTaskId = (current: string | null, id: unknown): string | null => {
  const key = String(id ?? '');
  return !key ? current : current === key ? null : key;
};

/** 会话归档判定：Host 读侧带出的 archivedAt 非空即已归档（null / undefined = 未归档）。 */
export const isArchived = (node: unknown): boolean => {
  const n = node as { archivedAt?: unknown } | null | undefined;
  return n?.archivedAt != null;
};

/** 任务负责人的运行时会话 id：优先任务行 l1SessionId，缺省时取 instances 里该任务的 L1 / 负责人实例。 */
export function ownerSessionIdOf(task: unknown, instances: unknown): string | null {
  const t = task as { id?: unknown; l1SessionId?: unknown } | null | undefined;
  const direct = typeof t?.l1SessionId === 'string' ? t.l1SessionId.trim() : '';
  if (direct) return direct;
  const taskId = String(t?.id ?? '');
  if (!taskId || !Array.isArray(instances)) return null;
  for (const raw of instances) {
    const inst = raw as { taskId?: unknown; kind?: unknown; isTaskOwner?: unknown; sessionId?: unknown } | null | undefined;
    if (!inst || String(inst.taskId ?? '') !== taskId) continue;
    const owner = inst.kind === 'L1' || inst.isTaskOwner === true || inst.isTaskOwner === 1;
    const sid = typeof inst.sessionId === 'string' ? inst.sessionId.trim() : '';
    if (owner && sid) return sid;
  }
  return null;
}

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
