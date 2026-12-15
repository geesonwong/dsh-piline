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
export function toggleAllStatuses(_set: readonly TaskStatus[]): TaskStatus[] {
  return [...TASK_STATUSES];
}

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

/** 点聚焦按钮后的整体状态：进「待办」时下拉同步成待办三件套；进 / 出「待推进」与回「关」时下拉保持原勾选。 */
export function nextFilterOnZenClick(state: TaskFilterState): TaskFilterState {
  const mode = nextZenMode(state.zenMode);
  return { statusSet: mode === 'todo' ? [...ZEN_TODO_STATUSES] : [...state.statusSet], zenMode: mode };
}

/** 手动改下拉后的档位：改成别的组合 → 回「关」，恰好改成待办三件套 → 「待办」；「待推进」档位下拉被锁，不会走到这里，兜底保持锁定。 */
export function zenAfterStatusChange(mode: ZenMode, nextSet: readonly TaskStatus[]): ZenMode {
  if (mode === 'focus') return 'focus';
  return isTodoStatusSet(nextSet) ? 'todo' : 'off';
}

/** 读入偏好后的自洽归一（旧版两个控件互相独立，可能存下与新联动模型矛盾的组合）：待办档 → 下拉补成三件套；下拉已是三件套而档位记成关 → 归到待办。 */
export function reconcileTaskFilter(state: TaskFilterState): TaskFilterState {
  if (state.zenMode === 'todo') return { statusSet: [...ZEN_TODO_STATUSES], zenMode: 'todo' };
  if (state.zenMode === 'off' && isTodoStatusSet(state.statusSet)) return { statusSet: [...state.statusSet], zenMode: 'todo' };
  return { statusSet: [...state.statusSet], zenMode: state.zenMode };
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
 * 状态多选与聚焦档位的叠加关系：
 *  - off   ：按状态多选取交集（全选 = 不过滤）；
 *  - todo  ：只留 未开始 / 进行中 / 暂停中（此时下拉恒等于这三件套，两边同义）；
 *  - focus ：只留带任一关注标记的任务，下拉保持原勾选但被锁定。
 */
export function matchesTaskFilter(task: any, statusSet: readonly TaskStatus[], zenMode: ZenMode): boolean {
  const st = taskStatusOf(task);
  if (zenMode === 'todo') return (ZEN_TODO_STATUSES as readonly string[]).includes(st);
  if (zenMode === 'focus') return hasAttention(task);
  return (statusSet as readonly string[]).includes(st);
}
