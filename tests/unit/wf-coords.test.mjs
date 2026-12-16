// 画布坐标归整纯函数（spec §8.5）：shared/wf-coords。
//  1) 重叠的旧坐标 → 归整后无重叠且全部有坐标（changed=true）；
//  2) 归整后的坐标再传入 → 原样返回（changed=false，手动坐标永不被覆盖）；
//  3) 无坐标节点补自动布局坐标，但不触发 changed（不落库）。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wfNormalizeCoords, wfSizeOf, wfHasPos, wfLayout } from '../../lib/client/lib/canvas-math.js';

const normal = wfSizeOf('normal');
const nodes = [
  { key: 'start', name: '开始', nodeRole: 'start', x: 100, y: 0 },
  { key: 'n1', name: '旧坐标A', nodeRole: 'normal', x: 100, y: 8 },   // 与 n2 重叠（旧 120x68 时代的坐标）
  { key: 'n2', name: '旧坐标B', nodeRole: 'normal', x: 130, y: 40 },
  { key: 'end', name: '完成', nodeRole: 'end', x: 100, y: 600 },
];
const edges = [
  { fromKey: 'start', toKey: 'n1', kind: 'flow' },
  { fromKey: 'n1', toKey: 'n2', kind: 'flow' },
  { fromKey: 'n2', toKey: 'end', kind: 'flow' },
];

const overlap = (list) => {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
      if (a.x < b.x + sb.w + 10 && b.x < a.x + sa.w + 10 && a.y < b.y + sb.h + 10 && b.y < a.y + sa.h + 10) return true;
    }
  }
  return false;
};

test('wfNormalizeCoords: overlapping legacy coords are normalized once (changed=true, no overlap)', () => {
  const r1 = wfNormalizeCoords(nodes, edges);
  assert.equal(r1.changed, true, 'overlap detected → changed');
  assert.equal(r1.nodes.length, nodes.length);
  for (const n of r1.nodes) assert.ok(wfHasPos(n), `node ${n.key} has coords`);
  assert.equal(overlap(r1.nodes), false, 'normalized coords no longer overlap');

  // 归整结果再传入：手动坐标原样返回，不再触发归整
  const r2 = wfNormalizeCoords(r1.nodes, edges);
  assert.equal(r2.changed, false, 'normalized coords pass through unchanged');
  for (const n of r1.nodes) {
    const m = r2.nodes.find(x => x.key === n.key);
    assert.equal(m.x, n.x);
    assert.equal(m.y, n.y);
  }
});

test('wfNormalizeCoords: clean manual coords are never touched', () => {
  const clean = [
    { key: 'start', nodeRole: 'start', x: 120, y: 0 },
    { key: 'n1', nodeRole: 'normal', x: 60, y: 160 },
    { key: 'n2', nodeRole: 'normal', x: 400, y: 320 },
    { key: 'end', nodeRole: 'end', x: 120, y: 520 },
  ];
  const r = wfNormalizeCoords(clean, edges);
  assert.equal(r.changed, false);
  for (const n of clean) {
    const m = r.nodes.find(x => x.key === n.key);
    assert.deepEqual({ x: m.x, y: m.y }, { x: n.x, y: n.y }, `manual coords kept for ${n.key}`);
  }
});

test('wfNormalizeCoords: nodes without coords get layout coords but do not mark dirty', () => {
  const partial = [
    { key: 'start', nodeRole: 'start', x: 0, y: 0 },
    { key: 'n1', nodeRole: 'normal' },                       // 无坐标 → 仅渲染用
    { key: 'end', nodeRole: 'end', x: 0, y: 900 },
  ];
  const r = wfNormalizeCoords(partial, edges);
  assert.equal(r.changed, false, 'auto-filled coords do not write back');
  const n1 = r.nodes.find(n => n.key === 'n1');
  assert.ok(wfHasPos(n1), 'render coords assigned');
  const { pos } = wfLayout(partial, edges);
  assert.equal(n1.x, pos.get('n1').x);
});

/* §8.7（D1=A）：保存即整图重排——wfRelayoutAll 覆盖全部手动坐标。 */
import { wfRelayoutAll } from '../../lib/client/lib/canvas-math.js';

const flowEdges = [
  { fromKey: 'start', toKey: 'n1', kind: 'flow' },
  { fromKey: 'n1', toKey: 'n2', kind: 'flow' },
  { fromKey: 'n2', toKey: 'end', kind: 'flow' },
];

test('wfRelayoutAll: save-payload coords are recomputed, dragged positions are not kept', () => {
  const dragged = [
    { key: 'start', nodeRole: 'start', x: 300, y: 0 },
    { key: 'n1', nodeRole: 'normal', x: 520, y: 160 },   // 拖到完全错位
    { key: 'n2', nodeRole: 'normal', x: 60, y: 330 },
    { key: 'end', nodeRole: 'end', x: 300, y: 900 },
  ];
  const out = wfRelayoutAll(dragged, flowEdges);
  // 全部回到列居中 + 分层：x 一致居中、y 递增按层
  const xs = out.map(n => n.x);
  assert.ok(new Set(xs.map((x, i) => `${x}@${out[i].nodeRole}`)).size <= 3, 'each kind centers to the column');
  const ys = out.map(n => n.y);
  assert.deepEqual(ys, [...ys].sort((a, b) => a - b), 'layered top→bottom');
  assert.notDeepEqual(out.map(n => [n.x, n.y]), dragged.map(n => [n.x, n.y]), 'dragged coords overridden');
  // 与 wfLayout 口径一致：普通节点列宽 360 内居中
  const n1 = out.find(n => n.key === 'n1');
  assert.equal(n1.x, Math.round((360 - 240) / 2));
});

test('wfRelayoutAll: Start/End center by their own size (wfAxisX口径)', () => {
  const out = wfRelayoutAll([
    { key: 'start', nodeRole: 'start', x: 9, y: 3 },
    { key: 'n1', nodeRole: 'normal', x: 1, y: 2 },
    { key: 'end', nodeRole: 'end', x: 7, y: 7 },
  ], flowEdges);
  const width = 360;
  assert.equal(out.find(n => n.key === 'start').x, Math.round((width - 46) / 2), 'start centers by 46px');
  assert.equal(out.find(n => n.key === 'end').x, Math.round((width - 46) / 2), 'end centers by 46px');
  assert.equal(out.find(n => n.key === 'n1').x, Math.round((width - 240) / 2), 'normal centers by 240px');
});

test('wfRelayoutAll: rework edges do not affect layering or coords', () => {
  const plain = wfRelayoutAll([
    { key: 'start', nodeRole: 'start' },
    { key: 'n1', nodeRole: 'normal' },
    { key: 'n2', nodeRole: 'normal' },
    { key: 'end', nodeRole: 'end' },
  ], flowEdges);
  const withRework = wfRelayoutAll([
    { key: 'start', nodeRole: 'start' },
    { key: 'n1', nodeRole: 'normal' },
    { key: 'n2', nodeRole: 'normal' },
    { key: 'end', nodeRole: 'end' },
  ], [...flowEdges, { fromKey: 'n2', toKey: 'n1', kind: 'rework', maxIterations: 2 }]);
  assert.deepEqual(withRework.map(n => [n.key, n.x, n.y]), plain.map(n => [n.key, n.x, n.y]), 'rework edge is layering-neutral');
});

/* 2026-12-11 Geeson：只靠打回边进入的节点要紧挨来源排，不被扔到末尾；多条打回边按跨度分档弧度。 */
import { wfRows, wfReworkBulge } from '../../lib/client/lib/canvas-math.js';

const releaseNodes = [
  { key: 'start', nodeRole: 'start' }, { key: 'r1', nodeRole: 'normal' }, { key: 'r2', nodeRole: 'normal' }, { key: 'g2', nodeRole: 'normal' },
  { key: 'r3', nodeRole: 'normal' }, { key: 'g3', nodeRole: 'normal' }, { key: 'r5', nodeRole: 'normal' }, { key: 'r4', nodeRole: 'normal' }, { key: 'end', nodeRole: 'end' },
];
const releaseEdges = [
  { fromKey: 'start', toKey: 'r1' }, { fromKey: 'r1', toKey: 'r2' }, { fromKey: 'r2', toKey: 'g2' }, { fromKey: 'g2', toKey: 'r3' }, { fromKey: 'r3', toKey: 'r4' }, { fromKey: 'r4', toKey: 'end' },
  { fromKey: 'g2', toKey: 'r2', kind: 'rework' }, { fromKey: 'r3', toKey: 'g3', kind: 'rework' }, { fromKey: 'r3', toKey: 'r5', kind: 'rework' },
  { fromKey: 'g3', toKey: 'r3', kind: 'rework' }, { fromKey: 'g3', toKey: 'r5', kind: 'rework' }, { fromKey: 'g3', toKey: 'r1', kind: 'rework' }, { fromKey: 'r5', toKey: 'r2' },
];

test('rework-only nodes sit right after the node that reworks into them, not at the end', () => {
  const { pos } = wfLayout(releaseNodes, releaseEdges);
  const y = k => pos.get(k).y;
  assert.ok(y('g3') > y('r3') && y('r5') > y('r3'), 'g3 and r5 come after r3');
  assert.ok(y('g3') < y('end') && y('r5') < y('end'), 'and before end');
  assert.ok(Math.abs(y('g3') - y('r3')) <= 3 * 148 && Math.abs(y('r5') - y('r3')) <= 3 * 148, 'within three rows of r3');
  // 流程主干顺序不变
  assert.ok(y('start') < y('r1') && y('r1') < y('r2') && y('r2') < y('g2') && y('g2') < y('r3') && y('r3') < y('r4') && y('r4') < y('end'), 'flow trunk order intact');
});

test('wfReworkBulge: farther spans bulge further out; same-span edges are staggered', () => {
  const rows = wfRows(releaseNodes, releaseEdges);
  const near = wfReworkBulge(rows, releaseEdges, 'g2', 'r2');     // 跨 1 行
  const far = wfReworkBulge(rows, releaseEdges, 'g3', 'r1');      // 跨多行
  assert.ok(far > near, `far (${far}) should bulge more than near (${near})`);
  // 两条从 g3 出发、跨度不同的边，弧度不同
  const a = wfReworkBulge(rows, releaseEdges, 'r3', 'g3'), b = wfReworkBulge(rows, releaseEdges, 'r3', 'r5');
  assert.notEqual(a, b, 'two rework edges sharing a source get different bulges');
  // 全部打回边的弧度两两不同
  const all = releaseEdges.filter(e => e.kind === 'rework').map(e => wfReworkBulge(rows, releaseEdges, e.fromKey, e.toKey));
  assert.equal(new Set(all).size, all.length, 'every rework edge has its own lane: ' + all.join(','));
});
