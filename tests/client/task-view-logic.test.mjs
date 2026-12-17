// 任务视图纯逻辑守卫（A6 校准：源码/CSS 形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priorityColorKey, bulkExpandState, collapseToTasksState } from '../../lib/client/lib/task-logic.js';

test('priorityColorKey maps P0..P4 to p0..p4 and rejects everything else', () => {
  for (let p = 0; p <= 4; p += 1) assert.equal(priorityColorKey(p), `p${p}`);
  assert.equal(priorityColorKey('3'), 'p3', 'numeric strings are accepted (form select value)');
  for (const bad of [-1, 5, 1.5, 'x', null, undefined, '']) assert.equal(priorityColorKey(bad), null);
});

test('bulkExpandState opens every task that has nodes, and leaves groups open', () => {
  const tasks = [{ id: 'a', nodes: [{ id: 'n1' }] }, { id: 'b', nodes: [] }, { id: 'c' }, { id: 'd', nodes: [{ id: 'n2' }] }];
  const st = bulkExpandState(tasks, ['g1', 'g2']);
  assert.deepEqual(st.openNodes, ['a', 'd']);
  assert.deepEqual(st.openedGroups, ['g1', 'g2']);
  assert.deepEqual(st.closedGroups, []);
});

test('collapseToTasksState keeps groups open and clears every node subrow', () => {
  const st = collapseToTasksState(['g1', 'g2']);
  assert.deepEqual(st.openNodes, [], 'no node subrow stays open');
  assert.deepEqual(st.openedGroups, ['g1', 'g2'], 'workflow groups stay expanded (task level)');
  assert.deepEqual(st.closedGroups, []);
  assert.deepEqual(collapseToTasksState().openedGroups, [], 'no group ids degrades safely');
});
