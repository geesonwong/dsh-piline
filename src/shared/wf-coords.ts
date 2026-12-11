/* Workflow canvas geometry — pure functions shared by the client bundle and
   node --test (spec §8.5). No React/i18n dependencies. */

export const wfSizeOf = (role: any) => (role === 'start' || role === 'end') ? { w: 46, h: 46 } : { w: 240, h: 108 };
export const wfHasPos = (n: any) => Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)) && !(Number(n.x) === 0 && Number(n.y) === 0);

/* Flow depth per node (longest-path layering used by wfLayout). */
function wfLevels(nodes: any[], edges: any[]) {
  const flow = (edges || []).filter((e: any) => (e.kind || 'flow') === 'flow');
  const keys = new Set(nodes.map(n => n.key));
  const level: any = new Map(nodes.map((n: any) => [n.key, null]));
  const start = nodes.find((n: any) => n.nodeRole === 'start');
  if (start) level.set(start.key, 0);
  for (let pass = 0; pass <= nodes.length; pass++) {
    let changed = false;
    for (const e of flow) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
      const a = level.get(e.fromKey); if (a == null) continue;
      if (a >= nodes.length) continue;
      const b = level.get(e.toKey);
      if (b == null || b < a + 1) { level.set(e.toKey, a + 1); changed = true; }
    }
    if (!changed) break;
  }
  /* 只靠打回边进入的节点（发布线的「失败裁决」「快速修复」）没有流程入边，上面算不出层级。
     2026-12-11 Geeson：它们不该被扔到列表末尾，而要紧挨着「打回它的那个节点」——
     取来源层级 +1，按来源顺序排。有流程层级的节点不受影响。 */
  const reworkIn = (edges || []).filter((e: any) => (e.kind || 'flow') === 'rework');
  const placed: any = new Set([...level].filter(([, v]: any) => v != null).map(([k]: any) => k));
  for (let pass = 0; pass <= nodes.length; pass++) {
    let changed = false;
    for (const e of reworkIn) {
      if (placed.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null) continue;
      level.set(e.toKey, a + 1); placed.add(e.toKey); changed = true;
    }
    if (!changed) break;
  }
  nodes.forEach((n: any, i) => {
    const lv = level.get(n.key);
    if (lv == null || lv > nodes.length) level.set(n.key, Math.min(nodes.length, i + 1));
  });
  return level;
}

/* 画布行号（按 wfLayout 的排序）：用于给打回边分档弧度。 */
export function wfRows(nodes: any[], edges: any[]) {
  const level = wfLevels(nodes, edges);
  const order = nodes.map((n: any, i) => ({ n, i, l: Number(level.get(n.key)) || 0 }))
    .sort((a, b) => (a.l - b.l) || (a.i - b.i));
  const rows: any = new Map();
  order.forEach(({ n }, row) => rows.set(n.key, row));
  return rows;
}

/* 打回边弧度分档：跨 1 行的弧最贴身，跨得越远弧越靠外，多条打回边不会叠成一条竖带。
   同一跨度档内再按出现顺序细错开（+10px/条），标签跟着弧顶走。 */
export function wfReworkBulge(rows: any, edges: any[], fromKey: string, toKey: string) {
  const all = (edges || []).filter((e: any) => (e.kind || 'flow') === 'rework');
  const span = Math.abs((rows.get(fromKey) ?? 0) - (rows.get(toKey) ?? 0));
  const tier = Math.min(4, Math.max(1, span));
  const sameSpan = all.filter((e: any) => Math.abs((rows.get(e.fromKey) ?? 0) - (rows.get(e.toKey) ?? 0)) === span);
  const idx = Math.max(0, sameSpan.findIndex((e: any) => e.fromKey === fromKey && e.toKey === toKey));
  return 40 + tier * 22 + idx * 12;
}

/* Strictly vertical layout: one node per row, ordered by flow depth. Keeps
   a single column even for parallel branches, so a 420px preview never needs
   horizontal scrolling. */
export function wfLayout(nodes: any[], edges: any[]) {
  const level = wfLevels(nodes, edges);
  const order = nodes.map((n: any, i) => ({ n, i, l: Number(level.get(n.key)) || 0 }))
    .sort((a, b) => (a.l - b.l) || (a.i - b.i));
  const width = Math.max(360, ...nodes.map((n: any) => wfSizeOf(n.nodeRole).w + 56));
  const pos: any = new Map();
  let bottom = 0;
  order.forEach(({ n }, row) => {
    const s = wfSizeOf(n.nodeRole);
    const y = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s.w) / 2), y });
    bottom = Math.max(bottom, y + s.h);
  });
  return { pos, width, height: bottom + 34 };
}

const wfClash = (a: any, b: any) => {
  const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
  const margin = 10;
  return a.x < b.x + sb.w + margin && b.x < a.x + sa.w + margin
    && a.y < b.y + sb.h + margin && b.y < a.y + sa.h + margin;
};

/* 一次性归整（spec §8.5）：打开草稿时检测已定位节点是否按当前卡片尺寸重叠。
   重叠 → 返回 layered 坐标写入的节点副本且 changed=true（调用方据此标脏，用户
   保存后落库）；无重叠 → 坐标原样返回。无坐标的节点补自动布局坐标但不算 changed
   （不落库，纯渲染）。此后画布自由拖动，不再有「重叠即全图回退」。 */
export function wfNormalizeCoords(nodes: any[], edges: any[]) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map((n: any) => {
    if (wfHasPos(n)) return { ...n, x: Number(n.x), y: Number(n.y) };
    const p = pos.get(n.key) || { x: 40, y: 40 };
    return { ...n, x: p.x, y: p.y };
  });
  let overlap = false;
  for (let i = 0; i < placed.length && !overlap; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (wfHasPos(list[i]) && wfHasPos(list[j]) && wfClash(placed[i], placed[j])) { overlap = true; break; }
    }
  }
  if (!overlap) return { nodes: placed, changed: false };
  return {
    nodes: list.map((n: any) => (wfHasPos(n) ? { ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) } : n)),
    changed: true,
  };
}

/* 保存即整图重排（spec §8.7，Geeson D1=A）：保存草稿时用 wfLayout 的纵向单列
   坐标覆盖全部节点坐标——手动拖动的位置不保留；Start/End 与普通节点按各自尺寸
   在列内居中；返工边不参与分层（wfLayout 只吃 flow 边）。返回新 nodes 数组。 */
export function wfRelayoutAll(nodes: any[], edges: any[]) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  return list.map((n: any) => ({ ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) }));
}
