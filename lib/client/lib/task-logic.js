import { ATTENTION_FLAGS, TASK_STATUSES, taskStatusOf } from "../../shared/status.js";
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
function zenAfterStatusChange(mode, nextSet) {
  if (mode === "focus") return "focus";
  return isTodoStatusSet(nextSet) ? "todo" : "off";
}
function reconcileTaskFilter(state) {
  if (state.zenMode === "todo") return { statusSet: [...ZEN_TODO_STATUSES], zenMode: "todo" };
  if (state.zenMode === "off" && isTodoStatusSet(state.statusSet)) return { statusSet: [...state.statusSet], zenMode: "todo" };
  return { statusSet: [...state.statusSet], zenMode: state.zenMode };
}
function readTaskFilterPrefs(prefs) {
  const p = prefs && typeof prefs === "object" ? prefs : {};
  let statusSet;
  if (Array.isArray(p.statusSet)) statusSet = normalizeStatusSet(p.statusSet);
  else {
    const legacy = String(p.filter ?? "all");
    statusSet = TASK_STATUSES.includes(legacy) ? [legacy] : [...TASK_STATUSES];
  }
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
function priorityColorKey(value) {
  if (value == null || value === "" || value === " ") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}
function bulkExpandState(tasks, groupIds) {
  const ids = Array.isArray(tasks) ? tasks.filter((t) => (t?.nodes || []).length).map((t) => t.id) : [];
  return { openNodes: ids, openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
function collapseToTasksState(groupIds) {
  return { openNodes: [], openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
const MACARON_COLORS = ["#FCA5A5", "#FDBA74", "#FDE68A", "#BEF264", "#86EFAC", "#5EEAD4", "#7DD3FC", "#93C5FD", "#A5B4FC", "#C4B5FD", "#F0ABFC", "#F9A8D4"];
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function macaronFor(seed) {
  let x = 0;
  for (const ch of String(seed || "?")) x = x * 31 + ch.charCodeAt(0) >>> 0;
  return MACARON_COLORS[x % MACARON_COLORS.length];
}
const avatarBg = (agent) => {
  const c = String(agent?.avatarColor || "").toUpperCase();
  return MACARON_COLORS.includes(c) ? c : macaronFor(agent?.avatarSeed || agent?.name || "?");
};
const randomSeed = () => Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join("");
const taskNormalNodes = (t) => (t?.nodes || []).filter((n) => n.nodeRole === "normal");
function taskSegments(t) {
  const ns = taskNormalNodes(t), count = (st) => ns.filter((n) => n.status === st).length;
  const done = count("done"), running = count("running"), blocked = count("blocked");
  return { total: ns.length, done, running, blocked, todo: Math.max(0, ns.length - done - running - blocked) };
}
const DIFF_MAX_LINES = 2e3;
function diffLines(aText, bText) {
  const a = String(aText ?? "").split("\n"), b = String(bText ?? "").split("\n");
  const left = [], right = [];
  let added = 0, removed = 0, coarse = false, start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    left.push({ text: a[start], kind: "equal" });
    right.push({ text: b[start], kind: "equal" });
    start++;
  }
  let endA = a.length - 1, endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA + 1), midB = b.slice(start, endB + 1);
  const n = midA.length, m = midB.length;
  if (n > 0 && m > 0 && n + m <= DIFF_MAX_LINES) {
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i2 = n - 1; i2 >= 0; i2--) {
      for (let j2 = m - 1; j2 >= 0; j2--) {
        dp[i2][j2] = midA[i2] === midB[j2] ? dp[i2 + 1][j2 + 1] + 1 : Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && midA[i] === midB[j]) {
        left.push({ text: midA[i++], kind: "equal" });
        right.push({ text: midB[j++], kind: "equal" });
      } else if (i < n && (j >= m || dp[i + 1][j] >= dp[i][j + 1])) {
        left.push({ text: midA[i++], kind: "del" });
        removed++;
      } else {
        right.push({ text: midB[j++], kind: "add" });
        added++;
      }
    }
  } else if (n > 0 || m > 0) {
    coarse = n + m > DIFF_MAX_LINES;
    for (const text of midA) {
      left.push({ text, kind: "del" });
      removed++;
    }
    for (const text of midB) {
      right.push({ text, kind: "add" });
      added++;
    }
  }
  for (let k = endA + 1; k < a.length; k++) left.push({ text: a[k], kind: "equal" });
  for (let k = endB + 1; k < b.length; k++) right.push({ text: b[k], kind: "equal" });
  return { left, right, added, removed, coarse };
}
export {
  DIFF_MAX_LINES,
  MACARON_COLORS,
  ZEN_MODES,
  ZEN_MODE_LABEL,
  ZEN_TODO_STATUSES,
  avatarBg,
  bulkExpandState,
  collapseToTasksState,
  diffLines,
  hasAttention,
  isAllStatuses,
  isTodoStatusSet,
  isZenMode,
  macaronFor,
  matchesTaskFilter,
  nextFilterOnZenClick,
  nextZenMode,
  normalizeStatusSet,
  priorityColorKey,
  randomSeed,
  readTaskFilterPrefs,
  reconcileTaskFilter,
  resetTaskFilter,
  taskNormalNodes,
  taskSegments,
  toggleAllStatuses,
  toggleStatus,
  zenAfterStatusChange
};
