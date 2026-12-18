import { TASK_STATUSES, taskStatusOf } from "../../shared/status.js";
const INCOMPLETE_STATUSES = ["not_started", "running", "paused"];
function normalizeStatusSet(v) {
  const picked = Array.isArray(v) ? v : [];
  const list = TASK_STATUSES.filter((s) => picked.includes(s));
  return list.length ? list : [...TASK_STATUSES];
}
const isAllStatuses = (set) => TASK_STATUSES.every((s) => set.includes(s));
const isIncompleteStatusSet = (set) => set.length === INCOMPLETE_STATUSES.length && INCOMPLETE_STATUSES.every((s) => set.includes(s));
const toggleAllStatuses = (_set) => [...TASK_STATUSES];
function toggleStatus(set, s) {
  if (!set.includes(s)) return TASK_STATUSES.filter((x) => x === s || set.includes(x));
  const kept = set.filter((x) => x !== s);
  return kept.length ? TASK_STATUSES.filter((x) => kept.includes(x)) : [...set];
}
function focusOnlyStatus(set, s) {
  return set.length === 1 && set.includes(s) ? [...TASK_STATUSES] : [s];
}
function readTaskFilterPrefs(prefs) {
  const p = prefs && typeof prefs === "object" ? prefs : {};
  if (Array.isArray(p.statusSet)) return { statusSet: normalizeStatusSet(p.statusSet) };
  const legacyZen = p.zenMode === "todo" || p.zen === true ? "todo" : p.zenMode === "focus" ? "focus" : "";
  if (legacyZen === "todo") return { statusSet: [...INCOMPLETE_STATUSES] };
  if (legacyZen === "focus") return { statusSet: [...TASK_STATUSES] };
  const legacy = String(p.filter ?? "all");
  const statusSet = TASK_STATUSES.includes(legacy) ? [legacy] : [...TASK_STATUSES];
  return { statusSet };
}
const resetTaskFilter = () => ({ statusSet: [...TASK_STATUSES] });
function matchesTaskFilter(task, statusSet) {
  return statusSet.includes(taskStatusOf(task));
}
function priorityColorKey(value) {
  if (value == null || value === "" || value === " ") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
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
const taskHumanBlocked = (t) => (t?.nodes || []).filter((n) => n.status === "blocked" && n.blockedReason === "human");
const taskAnyBlocked = (t) => (t?.nodes || []).some((n) => n.status === "blocked");
const taskRank = (t) => {
  const st = taskStatusOf(t ?? {});
  return taskHumanBlocked(t).length ? 0 : taskAnyBlocked(t) ? 1 : st === "running" ? 2 : st === "not_started" ? 3 : 4;
};
function buildTaskGroups(visible, labels = {}) {
  const ts = (v) => Number(new Date(v || 0));
  const map = /* @__PURE__ */ new Map();
  for (const t of visible) {
    const gid = String(t.graphId || "ungrouped");
    if (!map.has(gid)) map.set(gid, { gid, name: String(t.graphName || labels.noWorkflow || ""), tasks: [], latest: t.updatedAt });
    const g = map.get(gid);
    g.tasks.push(t);
    if (ts(t.updatedAt) > ts(g.latest)) g.latest = t.updatedAt;
  }
  const groups = Array.from(map.values());
  groups.forEach((g) => g.tasks.sort((a, b) => taskRank(a) - taskRank(b) || ts(b.updatedAt) - ts(a.updatedAt)));
  const blocked = (g) => g.tasks.some((t) => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0;
  return groups.sort((a, b) => blocked(b) - blocked(a) || ts(b.latest) - ts(a.latest));
}
const readOpenTaskId = (prefs) => {
  const raw = prefs && typeof prefs === "object" ? prefs.tasks : void 0;
  if (!Array.isArray(raw)) return null;
  const first = raw[0];
  return typeof first === "string" && first ? first : null;
};
const toggleOpenTaskId = (current, id) => {
  const key = String(id ?? "");
  return !key ? current : current === key ? null : key;
};
const isArchived = (node) => {
  const n = node;
  return n?.archivedAt != null;
};
function ownerSessionIdOf(task, instances) {
  const t = task;
  const direct = typeof t?.l1SessionId === "string" ? t.l1SessionId.trim() : "";
  if (direct) return direct;
  const taskId = String(t?.id ?? "");
  if (!taskId || !Array.isArray(instances)) return null;
  for (const raw of instances) {
    const inst = raw;
    if (!inst || String(inst.taskId ?? "") !== taskId) continue;
    const owner = inst.kind === "L1" || inst.isTaskOwner === true || inst.isTaskOwner === 1;
    const sid = typeof inst.sessionId === "string" ? inst.sessionId.trim() : "";
    if (owner && sid) return sid;
  }
  return null;
}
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
  INCOMPLETE_STATUSES,
  MACARON_COLORS,
  avatarBg,
  buildTaskGroups,
  diffLines,
  focusOnlyStatus,
  isAllStatuses,
  isArchived,
  isIncompleteStatusSet,
  macaronFor,
  matchesTaskFilter,
  normalizeStatusSet,
  ownerSessionIdOf,
  priorityColorKey,
  randomSeed,
  readOpenTaskId,
  readTaskFilterPrefs,
  resetTaskFilter,
  taskAnyBlocked,
  taskHumanBlocked,
  taskNormalNodes,
  taskRank,
  taskSegments,
  toggleAllStatuses,
  toggleOpenTaskId,
  toggleStatus
};
