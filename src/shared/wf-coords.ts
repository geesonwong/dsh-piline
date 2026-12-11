// Workflow canvas geometry — pure functions shared by Client & Host tests.

export const wfSizeOf = (role: any) => (role === 'start' || role === 'end' ? { w: 46, h: 46 } : { w: 240, h: 108 });
export const wfHasPos = (n: any) => Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)) && !(Number(n.x) === 0 && Number(n.y) === 0);

/* Longest-path layering on flow edges; shared by wfLayout and taskFlowLayout. */
export function wfFlowLevels(nodes: any[], edges: any[], includeRework = false): Map<string, number | null> {
  const flow = (edges || []).filter((e: any) => (e.kind || 'flow') === 'flow');
  const keys = new Set(nodes.map(n => n.key));
  const level = new Map<string, number | null>(nodes.map(n => [n.key, null]));
  const start = nodes.find(n => n.nodeRole === 'start');
  if (start) level.set(start.key, 0);
  for (let pass = 0; pass <= nodes.length; pass++) {
    let changed = false;
    for (const e of flow) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null || a >= nodes.length) continue;
      const b = level.get(e.toKey);
      if (b == null || b < a + 1) { level.set(e.toKey, a + 1); changed = true; }
    }
    if (!changed) break;
  }
  if (includeRework) {
    const rework = (edges || []).filter((e: any) => (e.kind || 'flow') === 'rework');
    const placed = new Set([...level].filter(([, v]) => v != null).map(([k]) => k));
    for (let pass = 0; pass <= nodes.length; pass++) {
      let changed = false;
      for (const e of rework) {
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
  }
  return level;
}

function orderedNodes(nodes: any[], edges: any[]) {
  const level = wfFlowLevels(nodes, edges, true);
  return nodes.map((n, i) => ({ n, i, l: Number(level.get(n.key)) || 0 })).sort((a, b) => (a.l - b.l) || (a.i - b.i));
}

export function wfRows(nodes: any[], edges: any[]) {
  const rows = new Map<string, number>();
  orderedNodes(nodes, edges).forEach(({ n }, row) => rows.set(n.key, row));
  return rows;
}

export function wfReworkBulge(rows: any, edges: any[], fromKey: string, toKey: string) {
  const all = (edges || []).filter((e: any) => (e.kind || 'flow') === 'rework');
  const span = Math.abs((rows.get(fromKey) ?? 0) - (rows.get(toKey) ?? 0));
  const tier = Math.min(4, Math.max(1, span));
  const sameSpan = all.filter((e: any) => Math.abs((rows.get(e.fromKey) ?? 0) - (rows.get(e.toKey) ?? 0)) === span);
  const idx = Math.max(0, sameSpan.findIndex((e: any) => e.fromKey === fromKey && e.toKey === toKey));
  return 40 + tier * 22 + idx * 12;
}

export function wfLayout(nodes: any[], edges: any[]) {
  const width = Math.max(360, ...nodes.map(n => wfSizeOf(n.nodeRole).w + 56));
  const pos = new Map<string, { x: number; y: number }>();
  let bottom = 0;
  orderedNodes(nodes, edges).forEach(({ n }, row) => {
    const s = wfSizeOf(n.nodeRole);
    const y = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s.w) / 2), y });
    bottom = Math.max(bottom, y + s.h);
  });
  return { pos, width, height: bottom + 34 };
}

function wfClash(a: any, b: any) {
  const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole), m = 10;
  return a.x < b.x + sb.w + m && b.x < a.x + sa.w + m && a.y < b.y + sb.h + m && b.y < a.y + sa.h + m;
}

export function wfNormalizeCoords(nodes: any[], edges: any[]) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map(n => (wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) }));
  let overlap = false;
  for (let i = 0; i < placed.length && !overlap; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (wfHasPos(list[i]) && wfHasPos(list[j]) && wfClash(placed[i], placed[j])) { overlap = true; break; }
    }
  }
  if (!overlap) return { nodes: placed, changed: false };
  return { nodes: list.map(n => (wfHasPos(n) ? { ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) } : n)), changed: true };
}

export function wfRelayoutAll(nodes: any[], edges: any[]) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  return list.map(n => ({ ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) }));
}
