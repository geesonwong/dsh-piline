const TRACK_TONES = {
  completed: { tone: "success", lit: true, dim: false },
  running: { tone: "current", lit: true, dim: false },
  paused: { tone: "current", lit: true, dim: true },
  awaiting: { tone: "warn", lit: true, dim: false },
  blocked: { tone: "danger", lit: true, dim: false },
  not_started: { tone: "off", lit: false, dim: false },
  ready: { tone: "off", lit: false, dim: false },
  unexecuted: { tone: "skip", lit: false, dim: false }
};
function trackToneOf(status) {
  return TRACK_TONES[String(status || "")] || TRACK_TONES.not_started;
}
const isLiveTrackStatus = (status) => ["running", "paused", "awaiting", "blocked"].includes(String(status || ""));
function trackToneClass(status) {
  const t = trackToneOf(status);
  const live = isLiveTrackStatus(status);
  const running = String(status || "") === "running";
  return `tone-${t.tone}${t.lit ? " lit" : ""}${t.dim ? " is-dim" : ""}${live ? " is-live" : ""}${running ? " is-running" : ""}`;
}
const TRACK_CELL_MIN_WIDTH = 170;
const TRACK_CELL_MIN_EXPANDED = 250;
const TRACK_CELL_OVERLAP = 20;
const TRACK_TILT_RISE = 5;
const TRACK_TILT_DIP_RISE = 12;
const TRACK_FLIP_BACK_MS = 300;
const TRACK_ARM_MS = 1e3;
const TRACK_DISARM_MS = 1e3;
const RUNNER_ENTER_MS = 1e3;
const RUNNER_TERMINAL_ENTER_MS = 200;
const RUNNER_TERMINAL_ENTER_OFFSET = 200;
function parseTrackPx(raw, fallback) {
  const m = /^\s*(-?(?:\d+\.?\d*|\.\d+))px\s*$/.exec(String(raw ?? ""));
  if (!m) return fallback;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : fallback;
}
function parseTrackMs(raw, fallback) {
  const m = /^\s*(-?(?:\d+\.?\d*|\.\d+))(ms|s)\s*$/.exec(String(raw ?? ""));
  if (!m) return fallback;
  const n = Number(m[1]) * (m[2] === "s" ? 1e3 : 1);
  return Number.isFinite(n) ? n : fallback;
}
function trackTiltDipDeg(width) {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0) return 0;
  return Math.atan(TRACK_TILT_DIP_RISE / w) * 180 / Math.PI;
}
function trackTiltDeg(width) {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0) return 0;
  return Math.atan2(TRACK_TILT_RISE, w) * 180 / Math.PI;
}
function trackExpandedBox(box, containerWidth, minWidth = TRACK_CELL_MIN_EXPANDED) {
  const cw = Math.max(0, Number(containerWidth) || 0);
  const width = Math.max(box.width, Math.min(minWidth, cw));
  return { width, left: Math.max(0, Math.min(box.left, cw - width)) };
}
function trackCardLayout(containerWidth, count, minWidth = TRACK_CELL_MIN_WIDTH, overlap = TRACK_CELL_OVERLAP) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const min = Number.isFinite(minWidth) && minWidth > 0 ? minWidth : TRACK_CELL_MIN_WIDTH;
  const extra = Number.isFinite(overlap) && overlap >= 0 ? overlap : TRACK_CELL_OVERLAP;
  if (!n) return { boxes: [], topZ: 1, overlap: false };
  const box = (width, left, z) => ({ width, left, z, tiltDeg: trackTiltDeg(width), dipDeg: trackTiltDipDeg(width) });
  let w = Number(containerWidth);
  if (!Number.isFinite(w) || w <= 0) w = n * min;
  if (w >= n * min) {
    const each = w / n;
    return { boxes: Array.from({ length: n }, (_, i) => box(i === n - 1 ? each : each + extra, each * i, i + 1)), topZ: n + 1, overlap: n > 1 };
  }
  if (n === 1) return { boxes: [box(min, 0, 1)], topZ: 2, overlap: false };
  const step = (w - min) / (n - 1);
  return { boxes: Array.from({ length: n }, (_, i) => box(i === n - 1 ? min : min + extra, step * i, i + 1)), topZ: n + 1, overlap: true };
}
const isCurrentTrackStatus = (status) => {
  const s = String(status || "");
  return s === "running" || s === "awaiting" || s === "blocked";
};
function trackCells(task, statusOf) {
  const raw = Array.isArray(task?.nodes) ? task.nodes : [];
  const normal = raw.filter((n) => !!n && n.nodeRole === "normal");
  const mapped = normal.map((node, i) => {
    const rawSeq = node.displayId == null ? "" : String(node.displayId).trim();
    const seq = rawSeq || String(i + 1);
    const status = String(statusOf(node) || "");
    return { order: i, cell: { id: String(node.id ?? node.displayId ?? seq), seq, status, node } };
  });
  mapped.sort((a, b) => {
    const na = Number(a.cell.seq), nb = Number(b.cell.seq);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.order - b.order;
  });
  return mapped.map((x) => x.cell);
}
function runnerAnchor(taskStatus, cells) {
  if (!cells.length) return null;
  const st = String(taskStatus || "");
  if (st === "not_started") return { mode: "start", cellIndex: -1, cellId: null, running: true };
  if (st === "completed") return { mode: "end", cellIndex: cells.length, cellId: null, running: false };
  if (st === "terminated") return { mode: "start", cellIndex: -1, cellId: null, running: false };
  const current = cells.findIndex((c) => isCurrentTrackStatus(c.status));
  if (current >= 0) {
    return { mode: "cell", cellIndex: current, cellId: cells[current].id, running: st !== "paused" };
  }
  if (st === "paused") {
    const paused = cells.findIndex((c) => c.status === "paused");
    if (paused >= 0) return { mode: "cell", cellIndex: paused, cellId: cells[paused].id, running: false };
  }
  const ready = cells.findIndex((c) => c.status === "ready");
  if (ready >= 0) return { mode: "cell", cellIndex: ready, cellId: cells[ready].id, running: st !== "paused" };
  const next = cells.findIndex((c) => c.status !== "completed" && c.status !== "terminated" && c.status !== "unexecuted");
  const idx = next >= 0 ? next : cells.length - 1;
  return { mode: "cell", cellIndex: idx, cellId: cells[idx].id, running: st !== "paused" };
}
function runnerX(anchor, boxes) {
  if (!anchor || !boxes.length) return null;
  if (anchor.mode === "start") return boxes[0].left + boxes[0].width / 2;
  if (anchor.mode === "end") {
    const last = boxes[boxes.length - 1];
    return last.left + last.width / 2;
  }
  const box = boxes[anchor.cellIndex];
  return box ? box.left + box.width / 2 : null;
}
function trackNodeTiming(node, now = Date.now()) {
  const pos = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const startedAt = pos(node.startedAt), completedAt = pos(node.completedAt);
  const isCompleted = String(node.displayStatus || node.status || "") === "completed";
  const durationMs = startedAt == null ? null : isCompleted ? completedAt == null ? null : Math.max(0, completedAt - startedAt) : Math.max(0, now - startedAt);
  return { startedAt, completedAt, isCompleted, durationMs };
}
function trackDuration(ms) {
  const v = Number(ms);
  if (!Number.isFinite(v) || v < 0) return null;
  const u = (unit, n) => ({ unit, n });
  if (v < 6e4) return { major: u("sec", Math.floor(v / 1e3)), minor: null };
  if (v < 36e5) return { major: u("min", Math.floor(v / 6e4)), minor: null };
  if (v < 864e5) return { major: u("hour", Math.floor(v / 36e5)), minor: u("min", Math.floor(v % 36e5 / 6e4)) };
  return { major: u("day", Math.floor(v / 864e5)), minor: u("hour", Math.floor(v % 864e5 / 36e5)) };
}
function trackGrassPercent(trackWidth, runnerPos, fullGrass) {
  if (fullGrass) return 100;
  const w = Number(trackWidth);
  if (!Number.isFinite(w) || w <= 0) return 0;
  const x = Number(runnerPos);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(100, x / w * 100));
}
function trackSessionIdOf(node, instances) {
  const n = node;
  if (!n) return null;
  if (String(n.kind ?? "") === "human" || String(n.assigneeKind ?? "") === "human") return null;
  const direct = String(n.assigneeRuntimeSessionId ?? "").trim();
  if (direct) return direct;
  const instId = String(n.assigneeSessionId ?? "").trim();
  if (!instId || n.startedAt == null || !Array.isArray(instances)) return null;
  for (const raw of instances) {
    const inst = raw;
    if (!inst || String(inst.id ?? "") !== instId) continue;
    const sid = String(inst.sessionId ?? "").trim();
    return sid || null;
  }
  return null;
}
export {
  RUNNER_ENTER_MS,
  RUNNER_TERMINAL_ENTER_MS,
  RUNNER_TERMINAL_ENTER_OFFSET,
  TRACK_ARM_MS,
  TRACK_CELL_MIN_EXPANDED,
  TRACK_CELL_MIN_WIDTH,
  TRACK_CELL_OVERLAP,
  TRACK_DISARM_MS,
  TRACK_FLIP_BACK_MS,
  TRACK_TILT_DIP_RISE,
  TRACK_TILT_RISE,
  isCurrentTrackStatus,
  isLiveTrackStatus,
  parseTrackMs,
  parseTrackPx,
  runnerAnchor,
  runnerX,
  trackCardLayout,
  trackCells,
  trackDuration,
  trackExpandedBox,
  trackGrassPercent,
  trackNodeTiming,
  trackSessionIdOf,
  trackTiltDeg,
  trackTiltDipDeg,
  trackToneClass,
  trackToneOf
};
