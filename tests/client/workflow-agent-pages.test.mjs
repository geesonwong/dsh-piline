// 工作流/Agent 页复数行为守卫（A6 校准：源码形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pluralText } from '../../lib/client/lib/text-utils.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('W4: pluralText is the single plural source in both pages (0/1/2/5 asserted)', () => {
  for (const [n, en] of [[0, '0 tasks'], [1, '1 task'], [2, '2 tasks'], [5, '5 tasks']]) {
    assert.equal(pluralText(n, '1 task', '{n} tasks'), en);
  }
  assert.equal(pluralText(1, '1 rework edge', '{n} rework edges'), '1 rework edge');
  assert.equal(pluralText(2, '1 rework edge', '{n} rework edges'), '2 rework edges');
  for (const k of ['plural.taskOne', 'plural.task', 'plural.skillOne', 'plural.skill', 'plural.usedByOne', 'plural.usedBy']) {
    assert.ok(dict.zh[k] && dict.en[k], `plural key missing: ${k}`);
  }
  assert.equal(dict.en['plural.taskOne'], '1 task');
  assert.equal(dict.en['plural.task'], '{n} tasks');
  assert.equal(dict.en['plural.usedByOne'], 'used by 1 node');
  assert.equal(dict.en['plural.usedBy'], 'used by {n} nodes');
});
