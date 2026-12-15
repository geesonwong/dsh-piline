// 任务页筛选规则：状态多选 + ZEN 档位（off / todo / focus）。
// 纯函数、零依赖；TasksView 与单测共用。偏好迁移（旧 filter / zen → statusSet / zenMode）也只在这里做。
import { ATTENTION_FLAGS, TASK_STATUSES, taskStatusOf } from './status.js';
import type { TaskStatus } from './status.js';

export const ZEN_MODES = ['off', 'todo', 'focus'] as const;
export type ZenMode = (typeof ZEN_MODES)[number];
export const isZenMode = (v: unknown): v is ZenMode => (ZEN_MODES as readonly string[]).includes(v as ZenMode);

/** ZEN 档位文字（待办 / 待推进），走 i18n。 */
export const ZEN_MODE_LABEL: Record<Exclude<ZenMode, 'off'>, string> = { todo: 'tasks.zenMode.todo', focus: 'tasks.zenMode.focus' };
/** ZEN「待办」保留的任务状态：去掉已完成、已终止。 */
export const ZEN_TODO_STATUSES: readonly TaskStatus[] = ['not_started', 'running', 'paused'];

export interface TaskFilterState { statusSet: TaskStatus[]; zenMode: ZenMode }

/** 任意输入 → 合法的非空状态子集（按枚举顺序）；空或全非法回到全选。 */
export function normalizeStatusSet(v: unknown): TaskStatus[] {
  const picked = Array.isArray(v) ? (v as unknown[]) : [];
  const list = TASK_STATUSES.filter(s => picked.includes(s));
  return list.length ? list : [...TASK_STATUSES];
}
export const isAllStatuses = (set: readonly TaskStatus[]): boolean => set.length === TASK_STATUSES.length;

/** 勾选切换：已勾 → 取消（至少保留一个，取消最后一个时原样返回，界面层据此把该项置灰）；未勾 → 加上。结果按枚举顺序。 */
export function toggleStatus(set: readonly TaskStatus[], s: TaskStatus): TaskStatus[] {
  if (!set.includes(s)) return TASK_STATUSES.filter(x => x === s || set.includes(x));
  const kept = set.filter(x => x !== s);
  return kept.length ? TASK_STATUSES.filter(x => kept.includes(x)) : [...set];
}

/** 点击循环：关 → 待办 → 待推进 → 关。 */
export function nextZenMode(mode: ZenMode): ZenMode {
  return ZEN_MODES[(ZEN_MODES.indexOf(mode) + 1) % ZEN_MODES.length];
}

/** 偏好迁移：新字段存在时优先；否则旧 filter（单值，'all' 或枚举值）→ statusSet，旧 zen（布尔）→ zenMode。 */
export function readTaskFilterPrefs(prefs: Record<string, any> | null | undefined): TaskFilterState {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  let statusSet: TaskStatus[];
  if (Array.isArray(p.statusSet)) statusSet = normalizeStatusSet(p.statusSet);
  else {
    const legacy = String(p.filter ?? 'all');
    statusSet = (TASK_STATUSES as readonly string[]).includes(legacy) ? [legacy as TaskStatus] : [...TASK_STATUSES];
  }
  let zenMode: ZenMode;
  if (isZenMode(p.zenMode)) zenMode = p.zenMode;
  else zenMode = p.zen === true ? 'todo' : 'off';
  return { statusSet, zenMode };
}

export const resetTaskFilter = (): TaskFilterState => ({ statusSet: [...TASK_STATUSES], zenMode: 'off' });

export function hasAttention(task: any): boolean {
  const att: unknown[] = Array.isArray(task?.attention) ? task.attention : [];
  return att.some(k => (ATTENTION_FLAGS as readonly unknown[]).includes(k));
}

/**
 * 状态多选与 ZEN 的叠加关系：
 *  - off   ：按状态多选取交集（全选 = 不过滤）；
 *  - todo  ：只留 未开始 / 进行中 / 暂停中，不受多选影响；
 *  - focus ：只留带任一关注标记的任务，不受多选影响。
 */
export function matchesTaskFilter(task: any, statusSet: readonly TaskStatus[], zenMode: ZenMode): boolean {
  const st = taskStatusOf(task);
  if (zenMode === 'todo') return (ZEN_TODO_STATUSES as readonly string[]).includes(st);
  if (zenMode === 'focus') return hasAttention(task);
  return (statusSet as readonly string[]).includes(st);
}
