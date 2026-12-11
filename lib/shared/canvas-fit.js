import { wfSizeOf } from "./wf-coords.js";
const FIT_MIN_SCALE = 0.35;
function fitCenter(containerW, containerH, contentW, contentH, minScale = FIT_MIN_SCALE) {
  const cw = Math.max(1, Number(contentW) || 1);
  const ch = Math.max(1, Number(contentH) || 1);
  const aw = Math.max(0, Number(containerW) || 0);
  const ah = Math.max(0, Number(containerH) || 0);
  const raw = Math.min(aw / cw, ah / ch, 1);
  const scale = Math.max(minScale, Number.isFinite(raw) && raw > 0 ? raw : minScale);
  const dx = Math.round((aw - cw * scale) / 2);
  const dy = Math.round((ah - ch * scale) / 2);
  return { scale, dx, dy };
}
function taskFlowLayout(nodes, edges, opts = {}) {
  const list = (nodes || []).map((n, i) => ({ n, i }));
  const flow = (edges || []).filter((e) => (e.kind || "flow") === "flow");
  const keys = new Set(list.map(({ n }) => n.key));
  const level = new Map(list.map(({ n }) => [n.key, null]));
  const start = list.find(({ n }) => n.nodeRole === "start");
  if (start) level.set(start.n.key, 0);
  for (let pass = 0; pass <= list.length; pass++) {
    let changed = false;
    for (const e of flow) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null || a >= list.length) continue;
      const b = level.get(e.toKey);
      if (b == null || b < a + 1) {
        level.set(e.toKey, a + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }
  let maxLv = 0;
  for (const v of level.values()) if (v != null && v > maxLv) maxLv = v;
  const tail = list.filter(({ n }) => level.get(n.key) == null).map(({ n }) => n);
  for (const n of tail) level.set(n.key, tail.length ? maxLv + 1 : 0);
  const columns = [];
  for (const { n } of list) {
    const lv = Number(level.get(n.key)) || 0;
    (columns[lv] = columns[lv] || []).push(n);
  }
  for (let i = 0; i < columns.length; i++) if (!columns[i]) columns[i] = [];
  const COL_GAP = 56, ROW_GAP = 44, PAD = 24;
  const colW = Math.max(...list.map(({ n }) => wfSizeOf(n.nodeRole).w), 46);
  const pos = /* @__PURE__ */ new Map();
  let width = 0;
  let height = 0;
  if (opts && opts.vertical === true) {
    const V_GAP = 40;
    let y = PAD;
    columns.forEach((col) => {
      const levelH = Math.max(...col.map((n) => wfSizeOf(n.nodeRole).h), 24);
      let x = PAD;
      for (const n of col) {
        const s = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x), y: Math.round(y + (levelH - s.h) / 2) });
        x += s.w + ROW_GAP;
      }
      width = Math.max(width, x - ROW_GAP + PAD);
      y += levelH + V_GAP;
    });
    height = Math.max(height, y - V_GAP + PAD);
  } else {
    columns.forEach((col, lv) => {
      const x = PAD + lv * (colW + COL_GAP);
      let y = PAD;
      for (const n of col) {
        const s = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x + (colW - s.w) / 2), y });
        y += s.h + ROW_GAP;
      }
      height = Math.max(height, y - ROW_GAP + PAD);
    });
    width = PAD * 2 + Math.max(1, columns.length) * colW + Math.max(0, columns.length - 1) * COL_GAP;
  }
  return { pos, width, height, columns: columns.map((c) => c.length) };
}
export {
  FIT_MIN_SCALE,
  fitCenter,
  taskFlowLayout
};
