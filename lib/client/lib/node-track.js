const trackPhaseOf = (status) => {
  const s = String(status || "");
  if (s === "completed" || s === "unexecuted") return "before";
  if (s === "running" || s === "awaiting" || s === "blocked") return "current";
  return "after";
};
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
    return { order: i, cell: { id: String(node.id ?? node.displayId ?? seq), seq, status, phase: trackPhaseOf(status), node } };
  });
  mapped.sort((a, b) => {
    const na = Number(a.cell.seq), nb = Number(b.cell.seq);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.order - b.order;
  });
  return mapped.map((x) => x.cell);
}
function defaultExpandedCellIds(taskStatus, cells) {
  if (!cells.length) return [];
  const st = String(taskStatus || "");
  if (st === "not_started") return [cells[0].id];
  if (st === "completed" || st === "terminated") return [cells[cells.length - 1].id];
  const running = cells.filter((c) => c.status === "running");
  if (running.length) return running.map((c) => c.id);
  const stuck = cells.find((c) => c.status === "awaiting" || c.status === "blocked");
  if (stuck) return [stuck.id];
  if (st === "paused") {
    const paused = cells.find((c) => c.status === "paused");
    return [paused ? paused.id : cells[0].id];
  }
  return [cells[0].id];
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
export {
  defaultExpandedCellIds,
  isCurrentTrackStatus,
  runnerAnchor,
  runnerX,
  trackCells,
  trackPhaseOf
};
