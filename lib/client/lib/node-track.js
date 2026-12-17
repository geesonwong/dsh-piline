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
  return `tone-${t.tone}${t.lit ? " lit" : ""}${t.dim ? " is-dim" : ""}${live ? " is-live" : ""}`;
}
const TRACK_CELL_MIN_WIDTH = 200;
function trackCardLayout(containerWidth, count, minWidth = TRACK_CELL_MIN_WIDTH) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const min = Number.isFinite(minWidth) && minWidth > 0 ? minWidth : TRACK_CELL_MIN_WIDTH;
  if (!n) return { boxes: [], topZ: 1, overlap: false };
  let w = Number(containerWidth);
  if (!Number.isFinite(w) || w <= 0) w = n * min;
  if (w >= n * min) {
    const each = w / n;
    return { boxes: Array.from({ length: n }, (_, i) => ({ width: each, left: each * i, z: i + 1 })), topZ: n + 1, overlap: false };
  }
  if (n === 1) return { boxes: [{ width: min, left: 0, z: 1 }], topZ: 2, overlap: true };
  const step = (w - min) / (n - 1);
  return { boxes: Array.from({ length: n }, (_, i) => ({ width: min, left: step * i, z: i + 1 })), topZ: n + 1, overlap: true };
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
  if (st === "completed" || st === "terminated") return { mode: "end", cellIndex: cells.length, cellId: null, running: false };
  const current = cells.findIndex((c) => isCurrentTrackStatus(c.status));
  if (current >= 0) {
    return { mode: "cell", cellIndex: current, cellId: cells[current].id, running: st !== "paused" };
  }
  if (st === "paused") {
    const paused = cells.findIndex((c) => c.status === "paused");
    const idx = paused >= 0 ? paused : 0;
    return { mode: "cell", cellIndex: idx, cellId: cells[idx].id, running: false };
  }
  return { mode: "cell", cellIndex: 0, cellId: cells[0].id, running: st !== "paused" };
}
function runnerX(anchor, boxes, edgeGap = 10) {
  if (!anchor || !boxes.length) return null;
  if (anchor.mode === "start") return boxes[0].left - edgeGap;
  if (anchor.mode === "end") {
    const last = boxes[boxes.length - 1];
    return last.left + last.width + edgeGap;
  }
  const box = boxes[anchor.cellIndex];
  return box ? box.left + box.width / 2 : null;
}
const floraHash = (seed) => {
  let h = 2166136261 >>> 0;
  for (const ch of String(seed ?? "")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const floraRand = (hash, n) => {
  let x = (hash ^ Math.imul(n + 1, 2654435761)) >>> 0;
  x ^= x << 13;
  x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 5;
  x >>>= 0;
  return x / 4294967296;
};
function trackFlora(trackWidth, seed, passedX) {
  const w = Number(trackWidth);
  if (!Number.isFinite(w) || w <= 0) return [];
  const limit = Number.isFinite(passedX) ? passedX : 0;
  if (limit <= 0) return [];
  const hash = floraHash(seed);
  const items = [];
  let x = 6 + floraRand(hash, 0) * 6;
  let i = 0;
  while (x < w && i < 400) {
    const kindRand = floraRand(hash, i * 5 + 1);
    const heightRand = floraRand(hash, i * 5 + 2);
    const bladesRand = floraRand(hash, i * 5 + 3);
    const stepRand = floraRand(hash, i * 5 + 4);
    const kind = kindRand < 0.34 ? "flower" : "grass";
    const height = Math.round(kind === "flower" ? 11 + heightRand * 6 : 6 + heightRand * 6);
    const blades = 2 + Math.floor(bladesRand * 3);
    if (x <= limit) items.push({ x: Math.round(x * 10) / 10, kind, height, blades });
    x += (kind === "flower" ? 17 : 13) + stepRand * 9;
    i++;
  }
  return items;
}
export {
  TRACK_CELL_MIN_WIDTH,
  isCurrentTrackStatus,
  isLiveTrackStatus,
  runnerAnchor,
  runnerX,
  trackCardLayout,
  trackCells,
  trackFlora,
  trackToneClass,
  trackToneOf
};
