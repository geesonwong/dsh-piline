// 任务视图纯逻辑守卫（A6 校准：源码/CSS 形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priorityColorKey } from '../../lib/client/lib/task-logic.js';

test('priorityColorKey maps P0..P4 to p0..p4 and rejects everything else', () => {
  for (let p = 0; p <= 4; p += 1) assert.equal(priorityColorKey(p), `p${p}`);
  assert.equal(priorityColorKey('3'), 'p3', 'numeric strings are accepted (form select value)');
  for (const bad of [-1, 5, 1.5, 'x', null, undefined, '']) assert.equal(priorityColorKey(bad), null);
});
