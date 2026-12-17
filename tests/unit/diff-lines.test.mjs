/* 行级 diff 纯函数守卫（src/shared/diff-lines.ts → lib/shared/diff-lines.js）。
   覆盖：相等、单行替换、纯增、纯删、尾部换行、超限退化，以及左右行数与计数自洽。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffLines, DIFF_MAX_LINES } from '../../lib/client/lib/task-logic.js';

test('diff-lines: identical text is all equal and has zero counts', () => {
  const d = diffLines('a\nb\nc', 'a\nb\nc');
  assert.deepEqual(d.left.map(l => l.kind), ['equal', 'equal', 'equal']);
  assert.deepEqual(d.right.map(l => l.kind), ['equal', 'equal', 'equal']);
  assert.equal(d.added, 0);
  assert.equal(d.removed, 0);
  assert.equal(d.coarse, false);
});

test('diff-lines: a replaced middle line is del on the left and add on the right', () => {
  const d = diffLines('a\nb\nc', 'a\nB\nc');
  assert.deepEqual(d.left.map(l => [l.text, l.kind]), [['a', 'equal'], ['b', 'del'], ['c', 'equal']]);
  assert.deepEqual(d.right.map(l => [l.text, l.kind]), [['a', 'equal'], ['B', 'add'], ['c', 'equal']]);
  assert.equal(d.removed, 1);
  assert.equal(d.added, 1);
});

test('diff-lines: pure insertion keeps the left side untouched', () => {
  const d = diffLines('a\nc', 'a\nb\nc');
  assert.deepEqual(d.left.map(l => l.kind), ['equal', 'equal']);
  assert.deepEqual(d.right.map(l => [l.text, l.kind]), [['a', 'equal'], ['b', 'add'], ['c', 'equal']]);
  assert.equal(d.added, 1);
  assert.equal(d.removed, 0);
});

test('diff-lines: pure deletion keeps the right side untouched', () => {
  const d = diffLines('a\nb\nc', 'a\nc');
  assert.deepEqual(d.left.map(l => [l.text, l.kind]), [['a', 'equal'], ['b', 'del'], ['c', 'equal']]);
  assert.deepEqual(d.right.map(l => l.kind), ['equal', 'equal']);
  assert.equal(d.added, 0);
  assert.equal(d.removed, 1);
});

test('diff-lines: trailing newline is its own empty last line on both sides', () => {
  const d = diffLines('a\n', 'a\n');
  assert.equal(d.left.length, 2);
  assert.equal(d.right.length, 2);
  assert.equal(d.left[1].text, '');
  assert.equal(d.added + d.removed, 0);
});

test('diff-lines: empty original renders one empty line instead of throwing', () => {
  const d = diffLines('', 'x');
  assert.deepEqual(d.left.map(l => l.kind), ['del']);
  assert.deepEqual(d.right.map(l => [l.text, l.kind]), [['x', 'add']]);
  assert.equal(d.removed, 1);
  assert.equal(d.added, 1);
});

test('diff-lines: oversize middle degrades to whole-block replace and flags coarse', () => {
  const big = Array.from({ length: DIFF_MAX_LINES + 10 }, (_, i) => `old-${i}`);
  const big2 = Array.from({ length: DIFF_MAX_LINES + 10 }, (_, i) => `new-${i}`);
  const d = diffLines(big.join('\n'), big2.join('\n'));
  assert.equal(d.coarse, true);
  assert.equal(d.removed, big.length);
  assert.equal(d.added, big2.length);
  assert.ok(d.left.every(l => l.kind === 'del'));
  assert.ok(d.right.every(l => l.kind === 'add'));
});

test('diff-lines: counts always match the marked lines', () => {
  const cases = [
    ['', ''],
    ['# 标题\n\n正文', '# 标题\n\n改过的正文'],
    ['一\n二\n三\n四', '一\n三\n四\n五'],
    ['single', 'single\nsecond'],
  ];
  for (const [a, b] of cases) {
    const d = diffLines(a, b);
    assert.equal(d.left.filter(l => l.kind === 'del').length, d.removed, `removed count @ ${JSON.stringify(a)}`);
    assert.equal(d.right.filter(l => l.kind === 'add').length, d.added, `added count @ ${JSON.stringify(a)}`);
    /* 两侧 equal 行必须一一相同，否则对照会错位 */
    const eqL = d.left.filter(l => l.kind === 'equal').map(l => l.text);
    const eqR = d.right.filter(l => l.kind === 'equal').map(l => l.text);
    assert.deepEqual(eqL, eqR, `equal rows diverge @ ${JSON.stringify(a)}`);
  }
});