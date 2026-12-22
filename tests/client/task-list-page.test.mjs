// 任务列表纯函数与文案守卫（A6 校准：源码形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pluralText, taskBreakpoint } from '../../lib/client/lib/text-utils.js';

const here = fileURLToPath(new URL('../..', import.meta.url)); // 反推仓根须解码，路径含中文/空格时不 percent-encode
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('plural function handles 0/1/2/5 in both languages', () => {
  for (const [n, en] of [[0, '0 tasks'], [1, '1 task'], [2, '2 tasks'], [5, '5 tasks']]) {
    assert.equal(pluralText(n, '{n} task', '{n} tasks'), en);
  }
  assert.equal(pluralText(1, '1 rework edge', '{n} rework edges'), '1 rework edge');
  assert.equal(pluralText(2, '1 rework edge', '{n} rework edges'), '2 rework edges');
  assert.equal(pluralText(3, 'used by 1 node', 'used by {n} nodes'), 'used by 3 nodes');
  for (const k of ['plural.nodeOne', 'plural.node', 'plural.reworkEdgeOne', 'plural.reworkEdge', 'plural.usedByOne', 'plural.usedBy']) {
    assert.ok(dict.zh[k] && dict.en[k], `plural key missing: ${k}`);
  }
});

test('breakpoint classes: narrow <520, medium 520-760, wide >760', () => {
  assert.equal(taskBreakpoint(0), 'narrow');
  assert.equal(taskBreakpoint(382), 'narrow');
  assert.equal(taskBreakpoint(519), 'narrow');
  assert.equal(taskBreakpoint(520), 'medium');
  assert.equal(taskBreakpoint(760), 'medium');
  assert.equal(taskBreakpoint(761), 'wide');
  assert.equal(taskBreakpoint(900), 'wide');
});

test('G2: dictionary totals updated and new keys present', () => {
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh);
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en);
  for (const k of ['common.none', 'tasks.currentNode', 'workflows.scopeOwn', 'workflows.scopeGlobal', 'workflows.statusDraft', 'workflows.statusPublished', 'workflows.readyToPublish',
    /* T020：版本 / 模块 / 优先级筛选与「未填写」文案。 */
    'tasks.filter.cycle', 'tasks.filter.module', 'tasks.filter.priority', 'tasks.filter.listTitle', 'tasks.filter.listN', 'tasks.filter.unfilled', 'tasks.filter.priorityOption',
    /* T020：分组下拉、本机地址映射、链接打开提示。 */
    'tasks.group.title', 'tasks.group.button', 'tasks.group.buttonN', 'tasks.group.mode.none', 'tasks.group.mode.workflow', 'tasks.group.mode.cycle', 'tasks.group.mode.module', 'tasks.group.mode.priority',
    'tasks.group.dirLabel', 'tasks.group.dirAsc', 'tasks.group.dirDesc', 'settings.localMappingLabel', 'settings.localMappingHint', 'settings.localMappingPlaceholder', 'toast.linkBlocked', 'toast.linkOpenFailed', 'toast.linkTypeBlocked']) {
    assert.ok(dict.zh[k] && dict.en[k], `key missing: ${k}`);
  }
  assert.equal(dict.zh['common.none'], '无');
  assert.equal(dict.en['common.none'], 'None');
});
