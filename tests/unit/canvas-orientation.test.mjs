import test from 'node:test';
import assert from 'node:assert/strict';

import { taskFlowLayout } from '../../lib/client/lib/canvas-math.js';

/* 7 节点线性流水线：start → 5 normal → end（模拟 T004/T006 的真实形态） */
const chain = () => {
  const nodes = [{ key: 'n0', nodeRole: 'start' }];
  for (let i = 1; i <= 5; i++) nodes.push({ key: `n${i}`, nodeRole: 'normal' });
  nodes.push({ key: 'n6', nodeRole: 'end' });
  const edges = [];
  for (let i = 0; i < 6; i++) edges.push({ fromKey: `n${i}`, toKey: `n${i + 1}`, kind: 'flow' });
  return { nodes, edges };
};

test('canvas orientation: horizontal keeps the chain in one row', () => {
  const { nodes, edges } = chain();
  const laid = taskFlowLayout(nodes, edges);
  const ys = [...laid.pos.values()].map((p) => p.y);
  assert.equal(new Set(ys).size, 1, 'horizontal layout puts one level per column, all at row 0');
  assert.ok(laid.width > laid.height, `horizontal is wider than tall (${laid.width}x${laid.height})`);
});

test('canvas orientation: vertical stacks levels down the y axis', () => {
  const { nodes, edges } = chain();
  const laid = taskFlowLayout(nodes, edges, { vertical: true });
  const ys = [...laid.pos.values()].map((p) => p.y);
  assert.equal(new Set(ys).size, 7, 'each level owns its own row');
  assert.ok(laid.height > laid.width, `vertical is taller than wide (${laid.width}x${laid.height})`);
});

test('canvas orientation: vertical is dramatically narrower for narrow drawers', () => {
  const { nodes, edges } = chain();
  const h = taskFlowLayout(nodes, edges);
  const v = taskFlowLayout(nodes, edges, { vertical: true });
  assert.ok(v.width * 3 < h.width, `vertical width ${v.width} should be far below horizontal ${h.width}`);
  assert.ok(v.width <= 320, `vertical width ${v.width} must fit a 328px drawer pane`);
});

test('canvas orientation: vertical keeps sibling nodes side by side on one row', () => {
  const nodes = [
    { key: 's', nodeRole: 'start' },
    { key: 'a', nodeRole: 'normal' },
    { key: 'b', nodeRole: 'normal' },
    { key: 'e', nodeRole: 'end' },
  ];
  const edges = [
    { fromKey: 's', toKey: 'a', kind: 'flow' },
    { fromKey: 's', toKey: 'b', kind: 'flow' },
    { fromKey: 'a', toKey: 'e', kind: 'flow' },
    { fromKey: 'b', toKey: 'e', kind: 'flow' },
  ];
  const laid = taskFlowLayout(nodes, edges, { vertical: true });
  assert.equal(laid.pos.get('a').y, laid.pos.get('b').y, 'siblings share the same row');
  assert.notEqual(laid.pos.get('a').x, laid.pos.get('b').x, 'siblings are spread horizontally');
  assert.ok(laid.pos.get('s').y < laid.pos.get('a').y, 'start sits above its successors');
});

test('canvas orientation: two-argument calls keep the horizontal default (back-compat)', () => {
  const { nodes, edges } = chain();
  const a = taskFlowLayout(nodes, edges);
  const b = taskFlowLayout(nodes, edges, {});
  assert.deepEqual([a.width, a.height], [b.width, b.height]);
});
