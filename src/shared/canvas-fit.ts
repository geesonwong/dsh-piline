/* 任务抽屉画布：居中缩放 + 流程式自动布局 —— 纯函数，client bundle 与 node --test
   共用（U7）。不依赖 React / i18n / DOM。 */

import { wfSizeOf } from './wf-coords.js';

export const FIT_MIN_SCALE = 0.35;

/* 居中适配：给定容器与内容尺寸，返回等比 scale 与内容左/上偏移。
   内容比容器大时 scale 收缩到下限 0.35 并允许等量溢出两侧（左右留白差恒为 0）；
   内容比容器小时放溢上下左右留白，差值 ≤1px（整数舍入残差）。 */
export function fitCenter(containerW: number, containerH: number, contentW: number, contentH: number, minScale = FIT_MIN_SCALE) {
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

/* 流程式自动布局（U7）：同列纵向排列、列间水平分层、间距统一。
   分层按 flow 边最长路径深度（rework 不参与分层）；同层节点纵向堆叠，
   统一列宽与行距，起点列在最左。返回 pos Map + 整体 width/height。

   `opts.vertical` 竖排（2026-12-08 Lead 补）：抽屉是窄而高的容器，横排一条
   线性流水线会被缩到 0.35 下限还被两侧裁掉；竖排让层数落在纵轴，宽度只剩
   单列宽度，窄面板反而能按接近 1.0 的比例完整显示。 */
export function taskFlowLayout(nodes: any[], edges: any[], opts: any = {}) {
  const list = (nodes || []).map((n: any, i: any) => ({ n, i }));
  const flow = (edges || []).filter((e: any) => (e.kind || 'flow') === 'flow');
  const keys = new Set(list.map(({ n }: any) => n.key));
  const level: any = new Map(list.map(({ n }: any) => [n.key, null]));
  const start = list.find(({ n }: any) => n.nodeRole === 'start');
  if (start) level.set(start.n.key, 0);
  /* 最长路径分层：反复松弛 flow 边（节点数上限内），环由上限兜底。 */
  for (let pass = 0; pass <= list.length; pass++) {
    let changed = false;
    for (const e of flow) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null || a >= list.length) continue;
      const b = level.get(e.toKey);
      if (b == null || b < a + 1) { level.set(e.toKey, a + 1); changed = true; }
    }
    if (!changed) break;
  }
  /* 没分到层的节点（不可达/反向）挂到最后一列之后，按原顺序排。 */
  let maxLv = 0;
  for (const v of level.values()) if (v != null && v > maxLv) maxLv = v;
  const tail = list.filter(({ n }: any) => level.get(n.key) == null).map(({ n }: any) => n);
  for (const n of tail) level.set(n.key, tail.length ? maxLv + 1 : 0);
  /* 列内排序：同层按原始顺序；列 = level。 */
  const columns: any[] = [];
  for (const { n } of list) {
    const lv = Number(level.get(n.key)) || 0;
    (columns[lv] = columns[lv] || []).push(n);
  }
  for (let i = 0; i < columns.length; i++) if (!columns[i]) columns[i] = [];
  /* 统一间距：列宽取全图最大节点宽，行距固定。 */
  const COL_GAP = 56, ROW_GAP = 44, PAD = 24;
  const colW = Math.max(...list.map(({ n }: any) => wfSizeOf(n.nodeRole).w), 46);
  const pos: any = new Map();
  let width = 0;
  let height = 0;
  if (opts && opts.vertical === true) {
    /* 竖排：每个 level 一行，行内节点横向并排；行高取该层最高节点（逐层自适应，
       不按全图最高节点留白，否则 start/end 这种矮节点会撑出大片空白）。 */
    const V_GAP = 40;
    let y = PAD;
    columns.forEach((col) => {
      const levelH = Math.max(...col.map((n: any) => wfSizeOf(n.nodeRole).h), 24);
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
  return { pos, width, height, columns: columns.map(c => c.length) };
}
