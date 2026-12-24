// Task page pure logic: status filters, view state, avatar/segments, line diff.
import { TASK_STATUSES, taskStatusOf } from '../../shared/status.js';
import type { TaskStatus } from '../../shared/status.js';
import { trackSessionIdOf } from './node-track.js';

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

/* ===== 列表扩展筛选：版本 / 模块 / 优先级（T020）。状态筛选沿用上面的 TaskFilterState，这里只叠加三列多选。 ===== */
/** 「未填写」在筛选选项与分组键里的统一取值（版本或模块为空、优先级解析不出）。 */
export const FILTER_NONE = '__none__';
export type TaskListField = 'cycle' | 'module' | 'priority';
export interface TaskListFilterState extends TaskFilterState { cycle: string[]; module: string[]; priority: string[] }

const readValues = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))] : []);
export const resetTaskListFilter = (): TaskListFilterState => ({ ...resetTaskFilter(), cycle: [], module: [], priority: [] });
/** 读取工作区偏好里的四项筛选；没有扩展筛选字段时与 readTaskFilterPrefs 等价。 */
export function readTaskListFilterPrefs(prefs: Record<string, any> | null | undefined): TaskListFilterState {
  const base = readTaskFilterPrefs(prefs), p = prefs && typeof prefs === 'object' ? prefs : {};
  return { ...base, cycle: readValues(p.cycle), module: readValues(p.module), priority: readValues(p.priority) };
}
export const isTaskListFilterActive = (f: TaskListFilterState): boolean => !isAllStatuses(f.statusSet) || f.cycle.length > 0 || f.module.length > 0 || f.priority.length > 0;
/** 多选里勾 / 取消一个值。 */
export const toggleListValue = (list: readonly string[], value: string): string[] => (list.includes(value) ? list.filter(v => v !== value) : [...list, value]);

/** 任务在某列的筛选取值：cycle / module 取去空白后的原文，优先级取 0–4；取不到一律 FILTER_NONE。 */
export function taskFilterValue(t: TaskLike | null | undefined, field: TaskListField): string {
  if (field === 'priority') { const n = Number(t?.priority); return t?.priority != null && String(t.priority).trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 4 ? String(n) : FILTER_NONE; }
  const raw = t?.[field], s = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw).trim();
  return s || FILTER_NONE;
}
/** 四项筛选叠加（取交集）：不选＝不限制。 */
export function matchesTaskListFilter(task: TaskLike, f: TaskListFilterState): boolean {
  return matchesTaskFilter(task, f.statusSet)
    && (!f.cycle.length || f.cycle.includes(taskFilterValue(task, 'cycle')))
    && (!f.module.length || f.module.includes(taskFilterValue(task, 'module')))
    && (!f.priority.length || f.priority.includes(taskFilterValue(task, 'priority')));
}
/** 某列的筛选选项与出现次数：按对应分组顺序排列，「未填写」若有则排最后。 */
export function taskFilterOptions(tasks: readonly TaskLike[], field: TaskListField): Array<{ value: string; count: number }> {
  const counts = new Map<string, number>();
  for (const t of tasks) { const v = taskFilterValue(t, field); counts.set(v, (counts.get(v) || 0) + 1); }
  return sortGroupKeys([...counts.keys()], field).map(value => ({ value, count: counts.get(value) || 0 }));
}
export const compareCycleKeys = (a: string, b: string): number => {
  const parse = (raw: string) => { const body = raw.replace(/^[vV]/, ''), m = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(body); return m ? { nums: [m[1], m[2] || '0', m[3] || '0'].map(Number), suffix: body.slice(m[0].length) } : null; };
  const textDesc = (x: string, y: string) => (x < y ? 1 : x > y ? -1 : 0), pa = parse(a), pb = parse(b);
  if (!pa || !pb) return pa ? -1 : pb ? 1 : textDesc(a, b);
  for (let i = 0; i < 3; i++) if (pa.nums[i] !== pb.nums[i]) return pb.nums[i] - pa.nums[i];
  const aPre = pa.suffix !== '', bPre = pb.suffix !== '';
  return aPre !== bPre ? (aPre ? 1 : -1) : pa.suffix !== pb.suffix ? textDesc(pa.suffix, pb.suffix) : textDesc(a, b);
};

/* ===== Task view state ===== */
export function priorityColorKey(value: unknown): string | null {
  if (value == null || value === '' || value === ' ') return null; const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}

/* ===== Avatar colors & task progress segments ===== */
/* T022：色值集中在 avatar-palette.ts；这里只留取值逻辑。 */
import { paletteColorFor } from './avatar-palette.js';
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/* 已保存的底色原样显示（含色板外的旧值，不迁移）；没保存过底色的按名字推导出色板内的固定色。 */
export const avatarBg = (agent: TaskLike | null | undefined): string => {
  const c = String(agent?.avatarColor || '').trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(c) ? c : paletteColorFor(agent?.name || agent?.avatarSeed || '?'); };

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

/** 分组模式与组间方向（T020）：workflow 为默认；none 不分组平铺。 */
export type TaskGroupMode = 'none' | 'workflow' | 'cycle' | 'module' | 'priority';
export type TaskGroupDir = 'asc' | 'desc';
export const TASK_GROUP_MODES: readonly TaskGroupMode[] = ['none', 'workflow', 'cycle', 'module', 'priority'];
export const TASK_GROUP_DIRS: readonly TaskGroupDir[] = ['asc', 'desc'];
export interface TaskGroupPrefs { mode: TaskGroupMode; dir: TaskGroupDir }
/** 读工作区偏好里的分组模式与方向；没写过或值非法 → 默认「按工作流、正序」（与改动前一致）。 */
export function readTaskGroupPrefs(prefs: Record<string, any> | null | undefined): TaskGroupPrefs {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  return { mode: (TASK_GROUP_MODES as readonly string[]).includes(p.groupMode) ? (p.groupMode as TaskGroupMode) : 'workflow', dir: p.groupDir === 'desc' ? 'desc' : 'asc' };
}

/** 版本 / 模块 / 优先级三列的组键正序（「未填写」恒排最后）：模块按名称码点升序（不随浏览器语言排序变），版本新的在前，优先级 P0 → P4。 */
// 版本键比较（T020 C-6③，2026-12-22 契约口径）：先比数字段（缺位补 0），数字大者在前；数字段相同，无后缀者在前、带后缀者在后，
// 都有或都无后缀时按文字降序；解析不出的排在可解析之后、「未填写」之前，彼此按文字降序。
export function sortGroupKeys(keys: readonly string[], mode: 'cycle' | 'module' | 'priority'): string[] {
  const none = keys.filter(k => k === FILTER_NONE), rest = keys.filter(k => k !== FILTER_NONE);
  const cmp = mode === 'cycle' ? compareCycleKeys
    : mode === 'priority' ? (x: string, y: string) => Number(x) - Number(y)
    : (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  return [...rest.sort(cmp), ...none];
}

/** 组间顺序：倒序只反转「未填写」以外的组，「未填写」恒在末位。 */
export function orderGroupKeys(keys: readonly string[], mode: TaskGroupMode, dir: TaskGroupDir): string[] {
  if (mode === 'none') return [];
  if (mode === 'workflow') return dir === 'desc' ? [...keys].reverse() : [...keys];
  const none = keys.filter(k => k === FILTER_NONE), rest = keys.filter(k => k !== FILTER_NONE);
  return dir === 'desc' ? [...rest.reverse(), ...none] : [...rest, ...none];
}

/** 任务列表分组：默认按 graphId 分组（缺省 ungrouped），组内按 rank + updatedAt 倒序，组间受阻优先 + 最新更新倒序。
 *  传入 opts.mode / opts.dir 时按版本、模块、优先级或「无」分组（T020）：组内排序规则不变；组间顺序由 sortGroupKeys 定，倒序经 orderGroupKeys。
 *  纯函数；缺省分组名由视图层传入（tr('tasks.detail.noWorkflow') / tr('tasks.filter.unfilled')），不反向依赖 i18n / format。
 *  组带 key（分组键，「未填写」= FILTER_NONE）；mode=none 时返回单个 key 为空串的平铺组，视图层不渲染组标题。 */
export function buildTaskGroups(visible: readonly TaskLike[], labels: { noWorkflow?: string; unfilled?: string } = {}, opts: { mode?: TaskGroupMode; dir?: TaskGroupDir } = {}): TaskGroup[] {
  const ts = (v: unknown) => Number(new Date((v as any) || 0));
  const mode = opts.mode || 'workflow', dir = opts.dir || 'asc';
  const keyOf = (t: TaskLike) => (mode === 'cycle' || mode === 'module' || mode === 'priority' ? taskFilterValue(t, mode) : String(t.graphId || 'ungrouped'));
  const map = new Map<string, TaskGroup>();
  if (mode === 'none') {
    const tasks = [...visible].sort((a, b) => (taskRank(a) - taskRank(b)) || ts(b.updatedAt) - ts(a.updatedAt));
    const flat = dir === 'desc' ? tasks.reverse() : tasks;
    return [{ gid: '__flat__', key: '', name: '', tasks: flat, latest: flat[0]?.updatedAt }];
  }
  for (const t of visible) {
    const key = keyOf(t);
    if (!map.has(key)) map.set(key, { gid: key, key, name: mode === 'workflow' ? String(t.graphName || labels.noWorkflow || '') : key === FILTER_NONE ? String(labels.unfilled || '') : mode === 'priority' ? `P${key}` : key, tasks: [], latest: t.updatedAt });
    const g = map.get(key)!;
    g.tasks.push(t);
    if (ts(t.updatedAt) > ts(g.latest)) g.latest = t.updatedAt;
  }
  const groups = Array.from(map.values());
  groups.forEach(g => g.tasks.sort((a, b) => (taskRank(a) - taskRank(b)) || ts(b.updatedAt) - ts(a.updatedAt)));
  if (mode === 'workflow') {
    const blocked = (g: TaskGroup) => (g.tasks.some(t => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0);
    const asc = groups.sort((a, b) => blocked(b) - blocked(a) || ts(b.latest) - ts(a.latest));
    return dir === 'desc' ? asc.reverse() : asc;
  }
  const rank = new Map(orderGroupKeys(sortGroupKeys(groups.map(g => String(g.key)), mode), mode, dir).map((k, i) => [k, i]));
  return groups.sort((a, b) => (rank.get(String(a.key)) ?? 0) - (rank.get(String(b.key)) ?? 0));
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

/* ---------- T025 M3：负责人会话浮层的条目纯逻辑 ---------- */

export interface OwnerPopoverSession {
  sessionId: string;
  /** 条目主文字：L1 会话 = 负责人名；环节会话 = 环节执行者名。 */
  label: string;
  /** 条目附注：环节会话为环节名；L1 会话为空。 */
  sub: string;
  /** 头像用的 Agent 形对象（human 节点无 Agent 时回退真人名）。 */
  agent: { name?: string; displayName?: string; avatarSeed?: string; avatarColor?: string; kind?: string };
}

/** 任务快照里的负责人头像：真 Agent 不在列表（如已软删）时的唯一兜底来源。
    不再按名字 / id 现算头像；kind 取快照 ownerKind，不写死 human。形状与 OwnerPopoverSession.agent 一致。 */
export type OwnerSnapshot = { name: string; displayName: string; avatarSeed?: string; avatarColor?: string; kind?: string };
export function ownerSnapshotOf(task: unknown): OwnerSnapshot {
  const t = (task ?? {}) as { l1AgentId?: unknown; ownerName?: unknown; ownerAvatarSeed?: unknown; ownerAvatarColor?: unknown; ownerKind?: unknown };
  const name = String(t.ownerName || t.l1AgentId || '');
  return {
    name, displayName: name,
    avatarSeed: t.ownerAvatarSeed == null ? undefined : String(t.ownerAvatarSeed),
    avatarColor: t.ownerAvatarColor == null ? undefined : String(t.ownerAvatarColor),
    ...(t.ownerKind ? { kind: String(t.ownerKind) } : {}),
  };
}

/** 会话列表口径（契约 C-12）：L1 会话 ＋ 已开工环节的会话；会话 id 解析与环节卡同源（trackSessionIdOf）。 */
export function ownerPopoverSessions(task: unknown, agents: unknown, instances: unknown): OwnerPopoverSession[] {
  const out: OwnerPopoverSession[] = [];
  const agentOf = (id: unknown) => (agents instanceof Map ? agents.get(id) : null);
  const nameOf = (a: { displayName?: unknown; name?: unknown } | null | undefined) => String(a?.displayName || a?.name || '');
  const l1sid = ownerSessionIdOf(task, instances);
  const t = task as { l1AgentId?: unknown; ownerName?: unknown } | null;
  if (l1sid) {
    const a = agentOf(t?.l1AgentId) as { displayName?: string; name?: string; avatarSeed?: string; avatarColor?: string } | null;
    out.push({ sessionId: l1sid, label: nameOf(a) || String(t?.ownerName || 'L1'), sub: '', agent: a || ownerSnapshotOf(t) });
  }
  const nodes = Array.isArray((task as { nodes?: unknown })?.nodes) ? ((task as { nodes?: unknown[] }).nodes as Record<string, unknown>[]) : [];
  for (const n of nodes) {
    if (!n || n.nodeRole !== 'normal' || n.startedAt == null) continue;
    const sid = trackSessionIdOf(n as Parameters<typeof trackSessionIdOf>[0], instances);
    if (!sid) continue;
    const raw = agentOf(n.assigneeAgentId || n.agentId) as { displayName?: string; name?: string; avatarSeed?: string; avatarColor?: string } | null;
    /* 头像以环节记录为准（任务节点直接带出的种子与底色），避免退回「按名字生成」。 */
    const agent = raw || { name: String(n.assigneeName || ''), displayName: String(n.assigneeName || ''), avatarSeed: n.assigneeAvatarSeed as string | undefined, avatarColor: n.assigneeAvatarColor as string | undefined };
    const isHuman = String(n.kind || '') === 'human' || String(n.assigneeKind || '') === 'human';
    const label = isHuman ? String(n.assigneeName || '').trim() : nameOf(agent) || String(n.assigneeName || '').trim();
    out.push({ sessionId: sid, label: label || '—', sub: String(n.name || ''), agent: agent || { name: label, displayName: label, kind: 'human' } });
  }
  return out;
}
