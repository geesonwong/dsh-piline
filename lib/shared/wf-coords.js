const wfSizeOf = (role) => role === "start" || role === "end" ? { w: 46, h: 46 } : { w: 240, h: 108 };
const wfHasPos = (n) => Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)) && !(Number(n.x) === 0 && Number(n.y) === 0);
function wfFlowLevels(nodes, edges, includeRework = false) {
  const keys = new Set(nodes.map((n) => n.key));
  const level = new Map(nodes.map((n) => [n.key, null]));
  const start = nodes.find((n) => n.nodeRole === "start");
  if (start) level.set(start.key, 0);
  const relax = (subset, onlyUnplaced) => {
    for (let pass = 0; pass <= nodes.length; pass++) {
      let changed = false;
      for (const e of subset) {
        if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
        const a = level.get(e.fromKey), b = level.get(e.toKey);
        if (a == null || a >= nodes.length) continue;
        if (onlyUnplaced ? b == null : b == null || b < a + 1) {
          level.set(e.toKey, a + 1);
          changed = true;
        }
      }
      if (!changed) break;
    }
  };
  relax((edges || []).filter((e) => (e.kind || "flow") === "flow"), false);
  if (includeRework) {
    relax((edges || []).filter((e) => (e.kind || "flow") === "rework"), true);
    nodes.forEach((n, i) => {
      const lv = level.get(n.key);
      if (lv == null || lv > nodes.length) level.set(n.key, Math.min(nodes.length, i + 1));
    });
  }
  return level;
}
const ordered = (nodes, edges) => {
  const lv = wfFlowLevels(nodes, edges, true);
  return nodes.map((n, i) => ({ n, i, l: Number(lv.get(n.key)) || 0 })).sort((a, b) => a.l - b.l || a.i - b.i);
};
const wfRows = (nodes, edges) => new Map(ordered(nodes, edges).map(({ n }, row) => [n.key, row]));
function wfReworkBulge(rows, edges, fromKey, toKey) {
  const all = (edges || []).filter((e) => (e.kind || "flow") === "rework");
  const spanOf = (a, b) => Math.abs((rows.get(a) ?? 0) - (rows.get(b) ?? 0));
  const span = spanOf(fromKey, toKey);
  const same = all.filter((e) => spanOf(e.fromKey, e.toKey) === span);
  const idx = Math.max(0, same.findIndex((e) => e.fromKey === fromKey && e.toKey === toKey));
  return 40 + Math.min(4, Math.max(1, span)) * 22 + idx * 12;
}
function wfLayout(nodes, edges) {
  const width = Math.max(360, ...nodes.map((n) => wfSizeOf(n.nodeRole).w + 56));
  const pos = /* @__PURE__ */ new Map();
  let bottom = 0;
  ordered(nodes, edges).forEach(({ n }, row) => {
    const s = wfSizeOf(n.nodeRole);
    const y = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s.w) / 2), y });
    bottom = Math.max(bottom, y + s.h);
  });
  return { pos, width, height: bottom + 34 };
}
function wfNormalizeCoords(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map((n) => wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...pos.get(n.key) || { x: 40, y: 40 } });
  const clash = (a, b) => {
    const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
    return a.x < b.x + sb.w + 10 && b.x < a.x + sa.w + 10 && a.y < b.y + sb.h + 10 && b.y < a.y + sa.h + 10;
  };
  let overlap = false;
  for (let i = 0; i < placed.length && !overlap; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (wfHasPos(list[i]) && wfHasPos(list[j]) && clash(placed[i], placed[j])) {
        overlap = true;
        break;
      }
    }
  }
  return overlap ? { nodes: list.map((n) => wfHasPos(n) ? { ...n, ...pos.get(n.key) || { x: 40, y: 40 } } : n), changed: true } : { nodes: placed, changed: false };
}
function wfRelayoutAll(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  return list.map((n) => ({ ...n, ...pos.get(n.key) || { x: 40, y: 40 } }));
}
export {
  wfFlowLevels,
  wfHasPos,
  wfLayout,
  wfNormalizeCoords,
  wfRelayoutAll,
  wfReworkBulge,
  wfRows,
  wfSizeOf
};
