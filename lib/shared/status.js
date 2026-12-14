const TASK_STATUSES = ["not_started", "running", "paused", "completed", "terminated"];
const NODE_DB_STATUSES = ["not_started", "running", "blocked", "completed"];
const NODE_DISPLAY_STATUSES = ["not_started", "ready", "running", "awaiting", "blocked", "completed", "unexecuted"];
const NODE_OVERLAY_STATUSES = ["paused"];
const NODE_STATUSES = [...NODE_DISPLAY_STATUSES, ...NODE_OVERLAY_STATUSES];
const SESSION_STATUSES = ["planned", "running", "idle", "closed", "failed"];
const TREE_STATES = ["running", "idle", "done", "planned"];
const ATTENTION_FLAGS = ["awaiting_confirm", "needs_handling", "ask_pending", "rework_limit", "owner_unavailable"];
const TASK_UI_STATUS = {
  not_started: "todo",
  running: "running",
  paused: "paused",
  completed: "done",
  terminated: "terminated"
};
const TASK_STATUS_LABEL = {
  not_started: "canvas.nodeStatus.todo",
  running: "canvas.nodeStatus.running",
  paused: "canvas.nodeStatus.paused",
  completed: "canvas.nodeStatus.done",
  terminated: "canvas.nodeStatus.terminated"
};
const NODE_STATUS_LABEL = {
  not_started: "canvas.nodeStatus.todo",
  ready: "canvas.nodeStatus.ready",
  running: "canvas.nodeStatus.running",
  awaiting: "canvas.nodeStatus.awaiting",
  blocked: "canvas.nodeStatus.stuck",
  completed: "canvas.nodeStatus.done",
  unexecuted: "canvas.nodeStatus.unexecuted",
  paused: "canvas.nodeStatus.paused"
};
const SESSION_STATUS_LABEL = {
  planned: "agents.tree.st.planned",
  running: "agents.tree.st.running",
  idle: "agents.tree.st.idle",
  closed: "agents.tree.st.completed",
  failed: "agents.tree.st.failed"
};
const TREE_STATE_LABEL = {
  running: SESSION_STATUS_LABEL.running,
  idle: SESSION_STATUS_LABEL.idle,
  done: SESSION_STATUS_LABEL.closed,
  planned: SESSION_STATUS_LABEL.planned
};
const ATTENTION_LABEL = {
  awaiting_confirm: "attention.awaitingConfirm",
  needs_handling: "attention.needsHandling",
  ask_pending: "attention.askPending",
  rework_limit: "attention.reworkLimit",
  owner_unavailable: "attention.ownerUnavailable"
};
const LEGACY_STATUS_LABEL = {
  todo: "canvas.nodeStatus.todo",
  running: "canvas.nodeStatus.running",
  blocked: "canvas.nodeStatus.blocked",
  paused: "canvas.nodeStatus.paused",
  done: "canvas.nodeStatus.done",
  terminated: "canvas.nodeStatus.terminated"
};
const TASK_FILTERS = [
  ["all", "common.all"],
  ["running", TASK_STATUS_LABEL.running],
  ["pending", "tasks.filterPending"],
  ["done", TASK_STATUS_LABEL.completed]
];
const TASK_STATUS_FILTERS = [
  ["all", "common.all"],
  ["running", TASK_STATUS_LABEL.running],
  ["paused", TASK_STATUS_LABEL.paused],
  ["completed", TASK_STATUS_LABEL.completed],
  ["terminated", TASK_STATUS_LABEL.terminated]
];
const TASK_TRANSITIONS = {
  not_started: /* @__PURE__ */ new Set(["running"]),
  running: /* @__PURE__ */ new Set(["paused", "completed", "terminated"]),
  paused: /* @__PURE__ */ new Set(["running", "completed", "terminated"]),
  completed: /* @__PURE__ */ new Set(["running"]),
  terminated: /* @__PURE__ */ new Set([])
};
const TASK_ARCHIVABLE_STATUSES = ["completed", "terminated"];
const NODE_TRANSITIONS = {
  not_started: /* @__PURE__ */ new Set(["ready", "awaiting", "unexecuted"]),
  ready: /* @__PURE__ */ new Set(["running", "unexecuted"]),
  running: /* @__PURE__ */ new Set(["awaiting", "completed", "blocked", "ready", "unexecuted"]),
  awaiting: /* @__PURE__ */ new Set(["completed", "not_started", "unexecuted"]),
  blocked: /* @__PURE__ */ new Set(["completed", "ready", "unexecuted"]),
  completed: /* @__PURE__ */ new Set(["ready"]),
  unexecuted: /* @__PURE__ */ new Set([])
};
const isClosedTaskStatus = (s) => s === "completed" || s === "terminated";
function isTaskPaused(task) {
  return task?.status === "paused";
}
function deriveNodeDisplayStatus(node, task) {
  const taskStatus = String(task?.status ?? "");
  if ((taskStatus === "completed" || taskStatus === "terminated") && node?.status !== "completed") return "unexecuted";
  let base;
  if (node?.status === "completed") base = "completed";
  else if (node?.status === "running") base = "running";
  else if (node?.status === "blocked") base = (node?.blockedReason ?? node?.blocked_reason) === "human" ? "awaiting" : "blocked";
  else base = node?.isReady ?? node?.is_ready ? "ready" : "not_started";
  if (isTaskPaused(task) && (base === "not_started" || base === "ready" || base === "blocked")) return "paused";
  return base;
}
const STATUS_TONE = {
  not_started: "todo",
  ready: "ready",
  running: "running",
  awaiting: "awaiting",
  blocked: "blocked",
  completed: "done",
  unexecuted: "unexecuted",
  paused: "paused",
  todo: "todo",
  done: "done",
  terminated: "terminated"
};
const statusTone = (s) => STATUS_TONE[String(s ?? "")] || String(s ?? "");
const TASK_OUTCOME_LABEL = {
  success: "task.outcome.success",
  cancel: "task.outcome.cancel",
  abort: "task.outcome.abort"
};
const PAUSE_PHASE_LABEL = {
  draining: "task.pausePhase.draining",
  paused: "task.pausePhase.paused"
};
export {
  ATTENTION_FLAGS,
  ATTENTION_LABEL,
  LEGACY_STATUS_LABEL,
  NODE_DB_STATUSES,
  NODE_DISPLAY_STATUSES,
  NODE_OVERLAY_STATUSES,
  NODE_STATUSES,
  NODE_STATUS_LABEL,
  NODE_TRANSITIONS,
  PAUSE_PHASE_LABEL,
  SESSION_STATUSES,
  SESSION_STATUS_LABEL,
  STATUS_TONE,
  TASK_ARCHIVABLE_STATUSES,
  TASK_FILTERS,
  TASK_OUTCOME_LABEL,
  TASK_STATUSES,
  TASK_STATUS_FILTERS,
  TASK_STATUS_LABEL,
  TASK_TRANSITIONS,
  TASK_UI_STATUS,
  TREE_STATES,
  TREE_STATE_LABEL,
  deriveNodeDisplayStatus,
  isClosedTaskStatus,
  isTaskPaused,
  statusTone
};
