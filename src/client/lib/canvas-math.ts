// Canvas geometry pure logic: workflow DAG layout, edge paths, drawer auto-layout & fit.

export type CanvasNode = Record<string, any> & {
  key?: any; id?: any; nodeRole?: any; x?: any; y?: any; name?: any;
};
export type CanvasEdge = Record<string, any> & { fromKey?: any; toKey?: any; kind?: any };
export type CanvasPoint = { x: number; y: number };

export const FIT_MIN_SCALE = 0.35;

export const wfSizeOf = (role?: any) => (role === 'start' || role === 'end' ? { w: 46, h: 46 } : { w: 240, h: 108 });
export const wfHasPos = (n: CanvasNode) => Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)) && !(Number(n.x) === 0 && Number(n.y) === 0);

export function wfFlowLevels(nodes: CanvasNode[], edges: CanvasEdge[], includeRework = false): Map<string, number | null> {
  const keys = new Set(nodes.map(n => n.key));
  const level = new Map<string, number | null>(nodes.map(n => [n.key, null]));
  const start = nodes.find(n => n.nodeRole === 'start');
  if (start) level.set(start.key, 0);
  const relax = (subset: CanvasEdge[], onlyUnplaced: boolean) => {
    for (let pass = 0; pass <= nodes.length; pass++) {
      let changed = false;
      for (const e of subset) {
        if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
        const a = level.get(e.fromKey), b = level.get(e.toKey);
        if (a == null || a >= nodes.length) continue;
        if (onlyUnplaced ? b == null : (b == null || b < a + 1)) {
          level.set(e.toKey, a + 1);
          changed = true;
        }
      }
      if (!changed) break;
    }
  };
  relax((edges || []).filter(e => (e.kind || 'flow') === 'flow'), false);
  if (includeRework) {
    relax((edges || []).filter(e => (e.kind || 'flow') === 'rework'), true);
    nodes.forEach((n, i) => {
      const lv = level.get(n.key);
      if (lv == null || lv > nodes.length) level.set(n.key, Math.min(nodes.length, i + 1));
    });
  }
  return level;
}

const ordered = (nodes: CanvasNode[], edges: CanvasEdge[]) => {
  const lv = wfFlowLevels(nodes, edges, true);
  return nodes.map((n, i) => ({ n, i, l: Number(lv.get(n.key)) || 0 })).sort((a, b) => (a.l - b.l) || (a.i - b.i));
};

export const wfRows = (nodes: CanvasNode[], edges: CanvasEdge[]) =>
  new Map(ordered(nodes, edges).map(({ n }, row) => [n.key, row] as const));

export function wfReworkBulge(rows: Map<any, number>, edges: CanvasEdge[], fromKey: string, toKey: string): number {
  const all = (edges || []).filter(e => (e.kind || 'flow') === 'rework');
  const spanOf = (a: string, b: string) => Math.abs((rows.get(a) ?? 0) - (rows.get(b) ?? 0));
  const span = spanOf(fromKey, toKey);
  const same = all.filter(e => spanOf(e.fromKey, e.toKey) === span);
  const idx = Math.max(0, same.findIndex(e => e.fromKey === fromKey && e.toKey === toKey));
  return 40 + Math.min(4, Math.max(1, span)) * 22 + idx * 12;
}

export function wfLayout(nodes: CanvasNode[], edges: CanvasEdge[]) {
  const width = Math.max(360, ...nodes.map(n => wfSizeOf(n.nodeRole).w + 56));
  const pos = new Map<string, CanvasPoint>();
  let bottom = 0;
  ordered(nodes, edges).forEach(({ n }, row) => {
    const s = wfSizeOf(n.nodeRole);
    const y = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s.w) / 2), y });
    bottom = Math.max(bottom, y + s.h);
  });
  return { pos, width, height: bottom + 34 };
}

export function wfNormalizeCoords(nodes: CanvasNode[], edges: CanvasEdge[]) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map(n => (wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) }));
  const clash = (a: CanvasNode, b: CanvasNode) => {
    const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
    return a.x < b.x + sb.w + 10 && b.x < a.x + sa.w + 10 && a.y < b.y + sb.h + 10 && b.y < a.y + sa.h + 10;
  };
  let overlap = false;
  for (let i = 0; i < placed.length && !overlap; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (wfHasPos(list[i]) && wfHasPos(list[j]) && clash(placed[i], placed[j])) { overlap = true; break; }
    }
  }
  return overlap
    ? { nodes: list.map(n => (wfHasPos(n) ? { ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) } : n)), changed: true }
    : { nodes: placed, changed: false };
}

export function wfRelayoutAll(nodes: CanvasNode[], edges: CanvasEdge[]) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  return list.map(n => ({ ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) }));
}

export const wfAxisX = (nodes: CanvasNode[], edges: CanvasEdge[]) =>
  Math.round((wfLayout(nodes, edges).width - wfSizeOf('normal').w) / 2);

export function wfPlace(nodes: CanvasNode[], edges: CanvasEdge[]) {
  const { pos } = wfLayout(nodes, edges);
  return nodes.map(n => wfHasPos(n)
    ? { ...n, x: Number(n.x), y: Number(n.y) }
    : { ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) });
}

export function wfEdgePath(a: CanvasNode, b: CanvasNode, kind?: string, bulge?: number) {
  const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
  if (kind === 'rework') {
    const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2;
    const mid = Math.max(x1, x2) + (bulge || 44);
    return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, lx: mid - 8, ly: (y1 + y2) / 2 - 6 };
  }
  const x1 = a.x + sa.w / 2, y1 = a.y + sa.h, x2 = b.x + sb.w / 2, y2 = b.y, my = (y1 + y2) / 2;
  return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, lx: (x1 + x2) / 2, ly: my };
}

export function fitCenter(containerW: number, containerH: number, contentW: number, contentH: number, minScale = FIT_MIN_SCALE) {
  const cw = Math.max(1, Number(contentW) || 1), ch = Math.max(1, Number(contentH) || 1);
  const aw = Math.max(0, Number(containerW) || 0), ah = Math.max(0, Number(containerH) || 0);
  const raw = Math.min(aw / cw, ah / ch, 1);
  const scale = Math.max(minScale, Number.isFinite(raw) && raw > 0 ? raw : minScale);
  return { scale, dx: Math.round((aw - cw * scale) / 2), dy: Math.round((ah - ch * scale) / 2) };
}

export function taskFlowLayout(nodes: CanvasNode[], edges: CanvasEdge[], opts: { vertical?: boolean } = {}) {
  const list = Array.isArray(nodes) ? nodes : [];
  const level = wfFlowLevels(list, edges, false);
  const maxLv = Math.max(0, ...[...level.values()].filter((v): v is number => v != null));
  const tail = list.filter(n => level.get(n.key) == null);
  for (const n of tail) level.set(n.key, tail.length ? maxLv + 1 : 0);

  const columns: CanvasNode[][] = [];
  for (const n of list) {
    const lv = Number(level.get(n.key)) || 0;
    (columns[lv] = columns[lv] || []).push(n);
  }
  for (let i = 0; i < columns.length; i++) columns[i] = columns[i] || [];

  const COL_GAP = 56, ROW_GAP = 44, PAD = 24;
  const colW = Math.max(...list.map(n => wfSizeOf(n.nodeRole).w), 46);
  const pos = new Map<string, CanvasPoint>();
  let width = 0, height = 0;

  if (opts?.vertical === true) {
    let y = PAD;
    for (const col of columns) {
      const levelH = Math.max(...col.map(n => wfSizeOf(n.nodeRole).h), 24);
      let x = PAD;
      for (const n of col) {
        const s = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x), y: Math.round(y + (levelH - s.h) / 2) });
        x += s.w + ROW_GAP;
      }
      width = Math.max(width, x - ROW_GAP + PAD);
      y += levelH + 40;
    }
    height = Math.max(height, y - 40 + PAD);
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
  return { pos, width, height, columns: columns.map(c => c.length) };
}
