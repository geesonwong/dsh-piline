const wfSizeOf = (role) => role === "start" || role === "end" ? { w: 46, h: 46 } : { w: 240, h: 108 };
const wfHasPos = (n) => Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)) && !(Number(n.x) === 0 && Number(n.y) === 0);
function wfLevels(nodes, edges) {
  const flow = (edges || []).filter((e) => (e.kind || "flow") === "flow");
  const keys = new Set(nodes.map((n) => n.key));
  const level = new Map(nodes.map((n) => [n.key, null]));
  const start = nodes.find((n) => n.nodeRole === "start");
  if (start) level.set(start.key, 0);
  for (let pass = 0; pass <= nodes.length; pass++) {
    let changed = false;
    for (const e of flow) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null) continue;
      if (a >= nodes.length) continue;
      const b = level.get(e.toKey);
      if (b == null || b < a + 1) {
        level.set(e.toKey, a + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const reworkIn = (edges || []).filter((e) => (e.kind || "flow") === "rework");
  const placed = new Set([...level].filter(([, v]) => v != null).map(([k]) => k));
  for (let pass = 0; pass <= nodes.length; pass++) {
    let changed = false;
    for (const e of reworkIn) {
      if (placed.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null) continue;
      level.set(e.toKey, a + 1);
      placed.add(e.toKey);
      changed = true;
    }
    if (!changed) break;
  }
  nodes.forEach((n, i) => {
    const lv = level.get(n.key);
    if (lv == null || lv > nodes.length) level.set(n.key, Math.min(nodes.length, i + 1));
  });
  return level;
}
function wfRows(nodes, edges) {
  const level = wfLevels(nodes, edges);
  const order = nodes.map((n, i) => ({ n, i, l: Number(level.get(n.key)) || 0 })).sort((a, b) => a.l - b.l || a.i - b.i);
  const rows = /* @__PURE__ */ new Map();
  order.forEach(({ n }, row) => rows.set(n.key, row));
  return rows;
}
function wfReworkBulge(rows, edges, fromKey, toKey) {
  const all = (edges || []).filter((e) => (e.kind || "flow") === "rework");
  const span = Math.abs((rows.get(fromKey) ?? 0) - (rows.get(toKey) ?? 0));
  const tier = Math.min(4, Math.max(1, span));
  const sameSpan = all.filter((e) => Math.abs((rows.get(e.fromKey) ?? 0) - (rows.get(e.toKey) ?? 0)) === span);
  const idx = Math.max(0, sameSpan.findIndex((e) => e.fromKey === fromKey && e.toKey === toKey));
  return 40 + tier * 22 + idx * 12;
}
function wfLayout(nodes, edges) {
  const level = wfLevels(nodes, edges);
  const order = nodes.map((n, i) => ({ n, i, l: Number(level.get(n.key)) || 0 })).sort((a, b) => a.l - b.l || a.i - b.i);
  const width = Math.max(360, ...nodes.map((n) => wfSizeOf(n.nodeRole).w + 56));
  const pos = /* @__PURE__ */ new Map();
  let bottom = 0;
  order.forEach(({ n }, row) => {
    const s = wfSizeOf(n.nodeRole);
    const y = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s.w) / 2), y });
    bottom = Math.max(bottom, y + s.h);
  });
  return { pos, width, height: bottom + 34 };
}
const wfClash = (a, b) => {
  const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
  const margin = 10;
  return a.x < b.x + sb.w + margin && b.x < a.x + sa.w + margin && a.y < b.y + sb.h + margin && b.y < a.y + sa.h + margin;
};
function wfNormalizeCoords(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map((n) => {
    if (wfHasPos(n)) return { ...n, x: Number(n.x), y: Number(n.y) };
    const p = pos.get(n.key) || { x: 40, y: 40 };
    return { ...n, x: p.x, y: p.y };
  });
  let overlap = false;
  for (let i = 0; i < placed.length && !overlap; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (wfHasPos(list[i]) && wfHasPos(list[j]) && wfClash(placed[i], placed[j])) {
        overlap = true;
        break;
      }
    }
  }
  if (!overlap) return { nodes: placed, changed: false };
  return {
    nodes: list.map((n) => wfHasPos(n) ? { ...n, ...pos.get(n.key) || { x: 40, y: 40 } } : n),
    changed: true
  };
}
function wfRelayoutAll(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  return list.map((n) => ({ ...n, ...pos.get(n.key) || { x: 40, y: 40 } }));
}
export {
  wfHasPos,
  wfLayout,
  wfNormalizeCoords,
  wfRelayoutAll,
  wfReworkBulge,
  wfRows,
  wfSizeOf
};
