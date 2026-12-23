/* 调整 23：待决策停靠栏纯逻辑单测——分类映射、计数与细栏文案、筛选叠加（类型 × 任务编号）、高度钳制、偏好读写。跑的是 lib/ 产物，须先 build。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inboxCategoryOf, inboxCounts, inboxFilterCards, inboxTasks } from '../../lib/client/lib/inbox-dock.js';

const card = (kind, taskId, taskLabel) => ({ key: `${kind}:${taskId}`, kind, taskId, taskLabel });
const cards = [
  card('blocked', 't2', 'T010 发布失败的任务'),
  card('blocked', 't1', 'T005 首页改版'),
  card('heavy', 't1', 'T005 首页改版'),
  card('light', 't3', 'T2 短剧工坊'),
  card('light', 't3', 'T2 短剧工坊'),
];
const label = (c) => ({ blocked: '受阻', heavy: '等待', light: '询问' })[c];
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, dump: () => m }; };

test('调整 23 分类：卡片类型字段取值 → 类别；未知取值归不了类就返回 null', () => {
  assert.equal(inboxCategoryOf('blocked'), 'blocked');
  assert.equal(inboxCategoryOf('heavy'), 'heavy');
  assert.equal(inboxCategoryOf('light'), 'light');
  assert.equal(inboxCategoryOf('gate'), null);
  assert.equal(inboxCategoryOf(undefined), null);
  assert.equal(inboxCategoryOf(null), null);
  assert.equal(inboxCategoryOf(''), null);
});

test('调整 23 任务编号：去重、按编号自然排序（T2 在 T10 前）、同编号按 id；没有 taskId 的卡不产生任务', () => {
  const tasks = inboxTasks([...cards, card('light', '', ''), card('light', 't4', 'T010 另一个同编号任务')]);
  /* T2 < T005 < T010（按数字比，不是按字符串）；同为 T010 的两张按 id：t2 在 t4 前 */
  assert.deepEqual(tasks.map((t) => t.id), ['t3', 't1', 't2', 't4']);
  assert.equal(tasks[0].label, 'T2 短剧工坊');
});

test('调整 23 筛选叠加：类型 × 任务编号；选中的任务在当前类型里没有卡时退回该类型全部', () => {
  assert.deepEqual(inboxFilterCards(cards, 'all', null).map((c) => c.key), cards.map((c) => c.key));
  assert.deepEqual(inboxFilterCards(cards, 'blocked', null).map((c) => c.taskId), ['t2', 't1']);
  assert.deepEqual(inboxFilterCards(cards, 'blocked', 't1').map((c) => c.key), ['blocked:t1']);
  /* 任务选了不存在的编号：类型选受阻 → 退回受阻全部，不给空列表 */
  assert.deepEqual(inboxFilterCards(cards, 'blocked', 't1x').map((c) => c.key), ['blocked:t2', 'blocked:t1']);
  /* T005 有受阻卡但没有询问卡：类型选询问、任务选 T005 → 退回询问全部 */
  assert.deepEqual(inboxFilterCards(cards, 'light', 't1').map((c) => c.key), ['light:t3', 'light:t3']);
});
