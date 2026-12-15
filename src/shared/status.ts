// Shared status wordbook (v0.4.0 state-machine rework, M0).
// Single source of truth for Task / Node / Session statuses, display labels,
// attention flags and the allowed transition tables from docs/design/state-machine-rework.md.
// Client and Host both import this module; no Node/DOM dependencies.

export const TASK_STATUSES = ['not_started', 'running', 'paused', 'completed', 'terminated'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const NODE_DB_STATUSES = ['not_started', 'running', 'blocked', 'completed'] as const;
export type NodeDbStatus = (typeof NODE_DB_STATUSES)[number];
/** Node 显示状态（7 个）：未开始 / 待领取 / 进行中 / 待确认 / 受阻 / 已完成 / 未执行。 */
export const NODE_DISPLAY_STATUSES = ['not_started', 'ready', 'running', 'awaiting', 'blocked', 'completed', 'unexecuted'] as const;
export type NodeDisplayStatus = (typeof NODE_DISPLAY_STATUSES)[number];
/** 覆盖显示层：任务暂停时，未开始 / 待领取 / 受阻 的环节显示为「已暂停」。 */
export const NODE_OVERLAY_STATUSES = ['paused'] as const;
export type NodeOverlayStatus = (typeof NODE_OVERLAY_STATUSES)[number];
export const NODE_STATUSES = [...NODE_DISPLAY_STATUSES, ...NODE_OVERLAY_STATUSES] as const;
export type NodeStatus = NodeDisplayStatus | NodeOverlayStatus;
export const SESSION_STATUSES = ['planned', 'running', 'idle', 'closed', 'failed'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];
/** Agent 树行文字直接用会话枚举；筛选条 = 「全部」+ 这里的两项（已完成含 failed）。 */
export const TREE_FILTER_STATES: readonly SessionStatus[] = ['running', 'closed'];
/** 任务页「需要你关注」的 5 个正交标记。 */
export const ATTENTION_FLAGS = ['awaiting_confirm', 'needs_handling', 'ask_pending', 'rework_limit', 'owner_unavailable'] as const;
export type AttentionFlag = (typeof ATTENTION_FLAGS)[number];

/* LEGACY 边界（全仓唯一一处）：Host 任务视图的 status 仍输出旧 UI 名（todo / done），
   界面层一律经 taskStatusOf(task) 取枚举值。 */
export const LEGACY_TASK_VIEW_STATUS: Record<TaskStatus, string> = { not_started: 'todo', running: 'running', paused: 'paused', completed: 'done', terminated: 'terminated' };
const TASK_STATUS_FROM_VIEW: Record<string, TaskStatus> = Object.fromEntries(Object.entries(LEGACY_TASK_VIEW_STATUS).map(([k, v]) => [v, k as TaskStatus])) as Record<string, TaskStatus>;
export function taskStatusOf(task: any): string {
  const s = String(task?.status ?? '');
  return TASK_STATUS_FROM_VIEW[s] || s;
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  not_started: 'task.status.not_started', running: 'task.status.running', paused: 'task.status.paused', completed: 'task.status.completed', terminated: 'task.status.terminated',
};
export const NODE_STATUS_LABEL: Record<NodeStatus, string> = {
  not_started: 'canvas.nodeStatus.todo', ready: 'canvas.nodeStatus.ready', running: 'canvas.nodeStatus.running', awaiting: 'canvas.nodeStatus.awaiting',
  blocked: 'canvas.nodeStatus.stuck', completed: 'canvas.nodeStatus.done', unexecuted: 'canvas.nodeStatus.unexecuted', paused: 'canvas.nodeStatus.paused',
};
export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  planned: 'agents.tree.st.planned', running: 'agents.tree.st.running', idle: 'agents.tree.st.idle', closed: 'agents.tree.st.completed', failed: 'agents.tree.st.failed',
};
export const ATTENTION_LABEL: Record<AttentionFlag, string> = {
  awaiting_confirm: 'attention.awaitingConfirm', needs_handling: 'attention.needsHandling', ask_pending: 'attention.askPending', rework_limit: 'attention.reworkLimit', owner_unavailable: 'attention.ownerUnavailable',
};
/** LEGACY：Host 视图里环节的旧 UI 状态名 → 词表键，只用于显示兜底，不作判断键。 */
export const LEGACY_STATUS_LABEL: Record<string, string> = {
  todo: 'canvas.nodeStatus.todo', running: 'canvas.nodeStatus.running', blocked: 'canvas.nodeStatus.stuck', paused: 'canvas.nodeStatus.paused', done: 'canvas.nodeStatus.done', terminated: 'canvas.nodeStatus.terminated',
};

const setMap = <K extends string>(o: Record<K, readonly K[]>): Record<K, ReadonlySet<K>> =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new Set(v as readonly K[])])) as unknown as Record<K, ReadonlySet<K>>;
/** Task state machine (§3.2). Archive is a marker, not a status transition. */
export const TASK_TRANSITIONS: Record<TaskStatus, ReadonlySet<TaskStatus>> = setMap<TaskStatus>({
  not_started: ['running'], running: ['paused', 'completed', 'terminated'], paused: ['running', 'completed', 'terminated'], completed: ['running'], terminated: [],
});
/** Node display-state transitions (§4.3, union of collab / human / machine tables + cross-table). */
export const NODE_TRANSITIONS: Record<NodeDisplayStatus, ReadonlySet<NodeDisplayStatus>> = setMap<NodeDisplayStatus>({
  not_started: ['ready', 'awaiting', 'unexecuted'], ready: ['running', 'unexecuted'], running: ['awaiting', 'completed', 'blocked', 'ready', 'unexecuted'],
  awaiting: ['completed', 'not_started', 'unexecuted'], blocked: ['completed', 'ready', 'unexecuted'], completed: ['ready'], unexecuted: [],
});

export const isClosedTaskStatus = (s: unknown): boolean => s === 'completed' || s === 'terminated';
/** v0.4.0 M2：暂停是 Task 的一等状态。 */
export const isTaskPaused = (task: any): boolean => task?.status === 'paused';

/** Node 显示状态推导：库状态 + is_ready + blocked_reason + 所属任务状态 → displayStatus。 */
export function deriveNodeDisplayStatus(node: any, task: any): NodeStatus {
  const taskStatus = String(task?.status ?? '');
  if ((taskStatus === 'completed' || taskStatus === 'terminated') && node?.status !== 'completed') return 'unexecuted';
  const base: NodeDisplayStatus = node?.status === 'completed' ? 'completed'
    : node?.status === 'running' ? 'running'
    : node?.status === 'blocked' ? (((node?.blockedReason ?? node?.blocked_reason) === 'human') ? 'awaiting' : 'blocked')
    : ((node?.isReady ?? node?.is_ready) ? 'ready' : 'not_started');
  if (isTaskPaused(task) && (base === 'not_started' || base === 'ready' || base === 'blocked')) return 'paused';
  return base;
}

/** 客户端样式/图标色调用：显示状态 → 既有语义色类名（按词表）。 */
export const STATUS_TONE: Record<string, string> = {
  not_started: 'todo', ready: 'ready', running: 'running', awaiting: 'awaiting', blocked: 'blocked', completed: 'done', unexecuted: 'unexecuted', paused: 'paused',
  todo: 'todo', done: 'done', terminated: 'terminated', planned: 'planned', idle: 'idle', closed: 'closed', failed: 'failed',
};
export const statusTone = (s: unknown): string => STATUS_TONE[String(s ?? '')] || String(s ?? '');

export const TASK_OUTCOME_LABEL: Record<string, string> = { success: 'task.outcome.success', cancel: 'task.outcome.cancel', abort: 'task.outcome.abort' };
export const PAUSE_PHASE_LABEL: Record<string, string> = { draining: 'task.pausePhase.draining', paused: 'task.pausePhase.paused' };
