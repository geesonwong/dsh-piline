// 任务页筛选规则：状态多选 + 聚焦档位（代码内仍叫 zen：off / todo / focus）。
// 两个控件联动：todo 档位 ≡ 下拉恰好等于「待办三件套」；focus（待推进）档位锁住下拉；其余组合都是 off。
// 纯函数、零依赖；TasksView 与单测共用。偏好迁移（旧 filter / zen → statusSet / zenMode）也只在这里做。
import { ATTENTION_FLAGS, TASK_STATUSES, taskStatusOf } from './status.js';
import type { TaskStatus } from './status.js';

export const ZEN_MODES = ['off', 'todo', 'focus'] as const;
export type ZenMode = (typeof ZEN_MODES)[number];
export const isZenMode = (v: unknown): v is ZenMode => (ZEN_MODES as readonly string[]).includes(v as ZenMode);

/** 聚焦档位文字（待办 / 待推进），走 i18n；键名沿用 tasks.zenMode.*。 */
export const ZEN_MODE_LABEL: Record<Exclude<ZenMode, 'off'>, string> = { todo: 'tasks.zenMode.todo', focus: 'tasks.zenMode.focus' };
/** 聚焦「待办」≡ 状态下拉恰好等于这 3 个状态（去掉已完成、已终止）。 */
export const ZEN_TODO_STATUSES: readonly TaskStatus[] = ['not_started', 'running', 'paused'];

export interface TaskFilterState { statusSet: TaskStatus[]; zenMode: ZenMode }

/** 任意输入 → 合法的非空状态子集（按枚举顺序）；空或全非法回到全选。 */
export function normalizeStatusSet(v: unknown): TaskStatus[] {
  const picked = Array.isArray(v) ? (v as unknown[]) : [];
  const list = TASK_STATUSES.filter(s => picked.includes(s));
  return list.length ? list : [...TASK_STATUSES];
}
export const isAllStatuses = (set: readonly TaskStatus[]): boolean => TASK_STATUSES.every(s => set.includes(s));
/** 下拉是否恰好等于「待办三件套」——聚焦「待办」档位与下拉的唯一等价判据。 */
export const isTodoStatusSet = (set: readonly TaskStatus[]): boolean => set.length === ZEN_TODO_STATUSES.length && ZEN_TODO_STATUSES.every(s => set.includes(s));
/** 下拉「全选」：回到 5 个全勾（按枚举顺序）；已全勾时集合不变（界面层把该项置灰）。 */
export const toggleAllStatuses = (_set: readonly TaskStatus[]): TaskStatus[] => [...TASK_STATUSES];

/** 勾选切换：已勾 → 取消（至少保留一个）；未勾 → 加上。结果按枚举顺序。 */
export function toggleStatus(set: readonly TaskStatus[], s: TaskStatus): TaskStatus[] {
  if (!set.includes(s)) return TASK_STATUSES.filter(x => x === s || set.includes(x));
  const kept = set.filter(x => x !== s);
  return kept.length ? TASK_STATUSES.filter(x => kept.includes(x)) : [...set];
}

/** 点击循环：关 → 待办 → 待推进 → 关。 */
export const nextZenMode = (mode: ZenMode): ZenMode => ZEN_MODES[(ZEN_MODES.indexOf(mode) + 1) % ZEN_MODES.length];

/** 点聚焦按钮后的整体状态：进「待办」时下拉同步成待办三件套；其余保持原勾选。 */
export function nextFilterOnZenClick(state: TaskFilterState): TaskFilterState {
  const mode = nextZenMode(state.zenMode);
  return { statusSet: mode === 'todo' ? [...ZEN_TODO_STATUSES] : [...state.statusSet], zenMode: mode };
}

/** 手动改下拉后的档位：改成别的组合 → 回「关」，恰好改成待办三件套 → 「待办」；「待推进」档位兜底保持锁定。 */
export const zenAfterStatusChange = (mode: ZenMode, nextSet: readonly TaskStatus[]): ZenMode => mode === 'focus' ? 'focus' : (isTodoStatusSet(nextSet) ? 'todo' : 'off');

/** 读入偏好后的自洽归一：待办档 → 下拉补成三件套；下拉已是三件套而档位记成关 → 归到待办。 */
export function reconcileTaskFilter(state: TaskFilterState): TaskFilterState {
  const zenMode = state.zenMode === 'todo' || (state.zenMode === 'off' && isTodoStatusSet(state.statusSet)) ? 'todo' : state.zenMode;
  return { statusSet: zenMode === 'todo' ? [...ZEN_TODO_STATUSES] : [...state.statusSet], zenMode };
}

/** 偏好迁移：新字段存在时优先；否则旧 filter（单值，'all' 或枚举值）→ statusSet，旧 zen（布尔）→ zenMode。 */
export function readTaskFilterPrefs(prefs: Record<string, any> | null | undefined): TaskFilterState {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  const legacy = String(p.filter ?? 'all');
  const statusSet = Array.isArray(p.statusSet) ? normalizeStatusSet(p.statusSet)
    : (TASK_STATUSES as readonly string[]).includes(legacy) ? [legacy as TaskStatus] : [...TASK_STATUSES];
  const zenMode: ZenMode = isZenMode(p.zenMode) ? p.zenMode : p.zen === true ? 'todo' : 'off';
  return { statusSet, zenMode };
}

export const resetTaskFilter = (): TaskFilterState => ({ statusSet: [...TASK_STATUSES], zenMode: 'off' });

export function hasAttention(task: any): boolean {
  const att: unknown[] = Array.isArray(task?.attention) ? task.attention : [];
  return att.some(k => (ATTENTION_FLAGS as readonly unknown[]).includes(k));
}

/** 状态多选与聚焦档位的叠加关系：off 按 statusSet；todo 只留待办三件套；focus 只留带关注标记的任务。 */
export function matchesTaskFilter(task: any, statusSet: readonly TaskStatus[], zenMode: ZenMode): boolean {
  const st = taskStatusOf(task);
  if (zenMode === 'todo') return (ZEN_TODO_STATUSES as readonly string[]).includes(st);
  if (zenMode === 'focus') return hasAttention(task);
  return (statusSet as readonly string[]).includes(st);
}
