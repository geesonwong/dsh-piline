// Shared status wordbook (v0.4.0 state-machine rework, M0).
// Single source of truth for Task / Node / Session statuses, display labels,
// attention flags and the allowed transition tables from
// docs/design/state-machine-rework.md (§3.2 / §4.3). Client and Host both import
// this module; no Node/DOM dependencies.

export const TASK_STATUSES = ['not_started', 'running', 'paused', 'completed', 'terminated'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const NODE_DB_STATUSES = ['not_started', 'running', 'blocked', 'completed'] as const;
export type NodeDbStatus = (typeof NODE_DB_STATUSES)[number];

/** Node 显示状态（7 个）：未开始 / 待领取 / 进行中 / 待确认 / 受阻 / 已完成 / 未执行。 */
export const NODE_DISPLAY_STATUSES = ['not_started', 'ready', 'running', 'awaiting', 'blocked', 'completed', 'unexecuted'] as const;
export type NodeDisplayStatus = (typeof NODE_DISPLAY_STATUSES)[number];

/** 覆盖显示层：任务暂停时，未开始 / 待领取 / 受阻 的环节显示为「已暂停」（D11）。 */
export const NODE_OVERLAY_STATUSES = ['paused'] as const;
export type NodeOverlayStatus = (typeof NODE_OVERLAY_STATUSES)[number];
export const NODE_STATUSES = [...NODE_DISPLAY_STATUSES, ...NODE_OVERLAY_STATUSES] as const;
export type NodeStatus = NodeDisplayStatus | NodeOverlayStatus;

export const SESSION_STATUSES = ['planned', 'running', 'idle', 'closed', 'failed'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Agent 树筛选的四个显示态。 */
export const TREE_STATES = ['running', 'idle', 'done', 'planned'] as const;
export type TreeState = (typeof TREE_STATES)[number];

/** 任务页「需要你关注」的 5 个正交标记（D3）。 */
export const ATTENTION_FLAGS = ['awaiting_confirm', 'needs_handling', 'ask_pending', 'rework_limit', 'owner_unavailable'] as const;
export type AttentionFlag = (typeof ATTENTION_FLAGS)[number];

/** Task 的旧 UI 状态名（Host 任务视图 status 字段沿用）：用于任务页筛选把词表状态映射到视图状态。 */
export const TASK_UI_STATUS: Record<TaskStatus, string> = {
  not_started: 'todo',
  running: 'running',
  paused: 'paused',
  completed: 'done',
  terminated: 'terminated',
};

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  not_started: 'canvas.nodeStatus.todo',
  running: 'canvas.nodeStatus.running',
  paused: 'canvas.nodeStatus.paused',
  completed: 'canvas.nodeStatus.done',
  terminated: 'canvas.nodeStatus.terminated',
};

export const NODE_STATUS_LABEL: Record<NodeStatus, string> = {
  not_started: 'canvas.nodeStatus.todo',
  ready: 'canvas.nodeStatus.ready',
  running: 'canvas.nodeStatus.running',
  awaiting: 'canvas.nodeStatus.awaiting',
  blocked: 'canvas.nodeStatus.stuck',
  completed: 'canvas.nodeStatus.done',
  unexecuted: 'canvas.nodeStatus.unexecuted',
  paused: 'canvas.nodeStatus.paused',
};

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  planned: 'agents.tree.st.planned',
  running: 'agents.tree.st.running',
  idle: 'agents.tree.st.idle',
  closed: 'agents.tree.st.completed',
  failed: 'agents.tree.st.failed',
};

export const TREE_STATE_LABEL: Record<TreeState, string> = {
  running: SESSION_STATUS_LABEL.running,
  idle: SESSION_STATUS_LABEL.idle,
  done: SESSION_STATUS_LABEL.closed,
  planned: SESSION_STATUS_LABEL.planned,
};

export const ATTENTION_LABEL: Record<AttentionFlag, string> = {
  awaiting_confirm: 'attention.awaitingConfirm',
  needs_handling: 'attention.needsHandling',
  ask_pending: 'attention.askPending',
  rework_limit: 'attention.reworkLimit',
  owner_unavailable: 'attention.ownerUnavailable',
};

/** Legacy UI status names (todo/done/blocked/terminated) kept for existing consumers. */
export const LEGACY_STATUS_LABEL: Record<string, string> = {
  todo: 'canvas.nodeStatus.todo',
  running: 'canvas.nodeStatus.running',
  blocked: 'canvas.nodeStatus.blocked',
  paused: 'canvas.nodeStatus.paused',
  done: 'canvas.nodeStatus.done',
  terminated: 'canvas.nodeStatus.terminated',
};

/** M0 active task-list filters (behaviour unchanged until M3). */
export const TASK_FILTERS = [
  ['all', 'common.all'],
  ['running', TASK_STATUS_LABEL.running],
  ['pending', 'tasks.filterPending'],
  ['done', TASK_STATUS_LABEL.completed],
] as const;

/** Target task-list status groups (M3): 全部 / 进行中 / 暂停中 / 已完成 / 已终止. */
export const TASK_STATUS_FILTERS = [
  ['all', 'common.all'],
  ['running', TASK_STATUS_LABEL.running],
  ['paused', TASK_STATUS_LABEL.paused],
  ['completed', TASK_STATUS_LABEL.completed],
  ['terminated', TASK_STATUS_LABEL.terminated],
] as const;

/** Task state machine (§3.2). Archive is a marker, not a status transition. */
export const TASK_TRANSITIONS: Record<TaskStatus, ReadonlySet<TaskStatus>> = {
  not_started: new Set<TaskStatus>(['running']),
  running: new Set<TaskStatus>(['paused', 'completed', 'terminated']),
  paused: new Set<TaskStatus>(['running', 'completed', 'terminated']),
  completed: new Set<TaskStatus>(['running']),
  terminated: new Set<TaskStatus>([]),
};

/** Only completed / terminated tasks may be archived (D15). */
export const TASK_ARCHIVABLE_STATUSES: readonly TaskStatus[] = ['completed', 'terminated'];

/** Node display-state transitions (§4.3, union of collab / human / machine tables + cross-table). */
export const NODE_TRANSITIONS: Record<NodeDisplayStatus, ReadonlySet<NodeDisplayStatus>> = {
  not_started: new Set<NodeDisplayStatus>(['ready', 'awaiting', 'unexecuted']),
  ready: new Set<NodeDisplayStatus>(['running', 'unexecuted']),
  running: new Set<NodeDisplayStatus>(['awaiting', 'completed', 'blocked', 'ready', 'unexecuted']),
  awaiting: new Set<NodeDisplayStatus>(['completed', 'not_started', 'unexecuted']),
  blocked: new Set<NodeDisplayStatus>(['completed', 'ready', 'unexecuted']),
  completed: new Set<NodeDisplayStatus>(['ready']),
  unexecuted: new Set<NodeDisplayStatus>([]),
};

export const isClosedTaskStatus = (s: unknown): boolean => s === 'completed' || s === 'terminated';

/** v0.4.0 M2：暂停是 Task 的一等状态（迁移 027 起不再用 blocked + status_reason='paused'）。 */
export function isTaskPaused(task: any): boolean {
  return task?.status === 'paused';
}

/** Node 显示状态推导（M1）：库状态 + is_ready + blocked_reason + 所属任务状态 → displayStatus。
 *  - 任务已关闭且环节未完成 → unexecuted；
 *  - blocked + human → awaiting；
 *  - 任务暂停时 未开始 / 待领取 / 受阻 → paused 覆盖（进行中 / 待确认 / 已完成不覆盖，D11）。 */
export function deriveNodeDisplayStatus(node: any, task: any): NodeStatus {
  const taskStatus = String(task?.status ?? '');
  if ((taskStatus === 'completed' || taskStatus === 'terminated') && node?.status !== 'completed') return 'unexecuted';
  let base: NodeDisplayStatus;
  if (node?.status === 'completed') base = 'completed';
  else if (node?.status === 'running') base = 'running';
  else if (node?.status === 'blocked') base = ((node?.blockedReason ?? node?.blocked_reason) === 'human') ? 'awaiting' : 'blocked';
  else base = (node?.isReady ?? node?.is_ready) ? 'ready' : 'not_started';
  if (isTaskPaused(task) && (base === 'not_started' || base === 'ready' || base === 'blocked')) return 'paused';
  return base;
}

/** 客户端样式/图标色调用：显示状态 → 既有语义色类名（按词表）。 */
export const STATUS_TONE: Record<string, string> = {
  not_started: 'todo',
  ready: 'ready',
  running: 'running',
  awaiting: 'awaiting',
  blocked: 'blocked',
  completed: 'done',
  unexecuted: 'unexecuted',
  paused: 'paused',
  todo: 'todo',
  done: 'done',
  terminated: 'terminated',
};
export const statusTone = (s: unknown): string => STATUS_TONE[String(s ?? '')] || String(s ?? '');

/** 任务完成时的结果标签（outcome：成功 / 取消 / 中止）。 */
export const TASK_OUTCOME_LABEL: Record<string, string> = {
  success: 'task.outcome.success',
  cancel: 'task.outcome.cancel',
  abort: 'task.outcome.abort',
};

/** 暂停两段显示（D10）：draining = 收尾中（仍有环节 running）；paused = 已暂停。 */
export const PAUSE_PHASE_LABEL: Record<string, string> = {
  draining: 'task.pausePhase.draining',
  paused: 'task.pausePhase.paused',
};
