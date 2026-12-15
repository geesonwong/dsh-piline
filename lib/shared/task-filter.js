import { ATTENTION_FLAGS, TASK_STATUSES, taskStatusOf } from "./status.js";
const ZEN_MODES = ["off", "todo", "focus"];
const isZenMode = (v) => ZEN_MODES.includes(v);
const ZEN_MODE_LABEL = { todo: "tasks.zenMode.todo", focus: "tasks.zenMode.focus" };
const ZEN_TODO_STATUSES = ["not_started", "running", "paused"];
function normalizeStatusSet(v) {
  const picked = Array.isArray(v) ? v : [];
  const list = TASK_STATUSES.filter((s) => picked.includes(s));
  return list.length ? list : [...TASK_STATUSES];
}
const isAllStatuses = (set) => TASK_STATUSES.every((s) => set.includes(s));
const isTodoStatusSet = (set) => set.length === ZEN_TODO_STATUSES.length && ZEN_TODO_STATUSES.every((s) => set.includes(s));
const toggleAllStatuses = (_set) => [...TASK_STATUSES];
function toggleStatus(set, s) {
  if (!set.includes(s)) return TASK_STATUSES.filter((x) => x === s || set.includes(x));
  const kept = set.filter((x) => x !== s);
  return kept.length ? TASK_STATUSES.filter((x) => kept.includes(x)) : [...set];
}
const nextZenMode = (mode) => ZEN_MODES[(ZEN_MODES.indexOf(mode) + 1) % ZEN_MODES.length];
function nextFilterOnZenClick(state) {
  const mode = nextZenMode(state.zenMode);
  return { statusSet: mode === "todo" ? [...ZEN_TODO_STATUSES] : [...state.statusSet], zenMode: mode };
}
const zenAfterStatusChange = (mode, nextSet) => mode === "focus" ? "focus" : isTodoStatusSet(nextSet) ? "todo" : "off";
function reconcileTaskFilter(state) {
  const zenMode = state.zenMode === "todo" || state.zenMode === "off" && isTodoStatusSet(state.statusSet) ? "todo" : state.zenMode;
  return { statusSet: zenMode === "todo" ? [...ZEN_TODO_STATUSES] : [...state.statusSet], zenMode };
}
function readTaskFilterPrefs(prefs) {
  const p = prefs && typeof prefs === "object" ? prefs : {};
  const legacy = String(p.filter ?? "all");
  const statusSet = Array.isArray(p.statusSet) ? normalizeStatusSet(p.statusSet) : TASK_STATUSES.includes(legacy) ? [legacy] : [...TASK_STATUSES];
  const zenMode = isZenMode(p.zenMode) ? p.zenMode : p.zen === true ? "todo" : "off";
  return { statusSet, zenMode };
}
const resetTaskFilter = () => ({ statusSet: [...TASK_STATUSES], zenMode: "off" });
function hasAttention(task) {
  const att = Array.isArray(task?.attention) ? task.attention : [];
  return att.some((k) => ATTENTION_FLAGS.includes(k));
}
function matchesTaskFilter(task, statusSet, zenMode) {
  const st = taskStatusOf(task);
  if (zenMode === "todo") return ZEN_TODO_STATUSES.includes(st);
  if (zenMode === "focus") return hasAttention(task);
  return statusSet.includes(st);
}
export {
  ZEN_MODES,
  ZEN_MODE_LABEL,
  ZEN_TODO_STATUSES,
  hasAttention,
  isAllStatuses,
  isTodoStatusSet,
  isZenMode,
  matchesTaskFilter,
  nextFilterOnZenClick,
  nextZenMode,
  normalizeStatusSet,
  readTaskFilterPrefs,
  reconcileTaskFilter,
  resetTaskFilter,
  toggleAllStatuses,
  toggleStatus,
  zenAfterStatusChange
};
