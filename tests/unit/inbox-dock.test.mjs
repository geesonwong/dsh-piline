/* 调整 23：待决策停靠栏纯逻辑单测——分类映射、计数与细栏文案、筛选叠加（类型 × 任务编号）、高度钳制、偏好读写。跑的是 lib/ 产物，须先 build。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INBOX_DOCK, INBOX_DOCK_STORAGE_KEY, inboxBarParts, inboxCategoryOf, inboxCounts, inboxDockStore, inboxFilterCards, inboxMaxHeight, inboxTasks, clampInboxDockHeight, normalizeInboxDockPrefs, readInboxDockPrefs, writeInboxDockPrefs } from '../../lib/client/lib/inbox-dock.js';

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

test('调整 23 计数与细栏文案：三类各计各的；为 0 的类别不出片段；顺序固定受阻 → 等待 → 询问；归不了类的卡不计数', () => {
  const counts = inboxCounts([...cards, card('mystery', 't9', 'T9 ?')]);
  assert.deepEqual(counts, { blocked: 2, heavy: 1, light: 2 });
  assert.deepEqual(inboxBarParts(counts, label), ['受阻 2', '等待 1', '询问 2']);
  assert.deepEqual(inboxBarParts(inboxCounts([card('light', 't3', 'T2')]), label), ['询问 1']);
  assert.deepEqual(inboxBarParts(inboxCounts([]), label), []);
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

test('调整 23/24 高度钳制：最小 280（24 重算）、最大 = 面板 60%；面板未知只保底；面板比最小高度矮时以面板为上限', () => {
  assert.equal(INBOX_DOCK.barHeight, 36);
  assert.equal(INBOX_DOCK.minHeight, 280);
  assert.equal(INBOX_DOCK.defaultHeight, 372);
  assert.equal(INBOX_DOCK.maxHeightRatio, 0.6);
  assert.equal(inboxMaxHeight(800), 480);
  assert.equal(inboxMaxHeight(300), 280);
  assert.equal(inboxMaxHeight(200), 280);
  assert.equal(clampInboxDockHeight(9999, 800), 480);
  assert.equal(clampInboxDockHeight(10, 800), 280);
  assert.equal(clampInboxDockHeight(400, 800), 400);
  assert.equal(clampInboxDockHeight(9999, null), 9999);
  assert.equal(clampInboxDockHeight(10, null), 280);
  assert.equal(clampInboxDockHeight('abc', 800), 372);
  assert.equal(clampInboxDockHeight(9999, 200), 200);
  /* 面板高度 0 = 还没量出来，按未知处理：只保底 */
  assert.equal(clampInboxDockHeight(9999, 0), 9999);
  assert.equal(clampInboxDockHeight(10, 0), 280);
});

test('调整 23 偏好读写：键名 piline.inboxDock.ui.v1；四字段往返；坏数据逐字段回默认', () => {
  assert.equal(INBOX_DOCK_STORAGE_KEY, 'piline.inboxDock.ui.v1');
  const s = mem();
  writeInboxDockPrefs({ open: true, height: 412.4, kind: 'heavy', taskId: 't1' }, s);
  assert.equal(JSON.parse(s.dump().get(INBOX_DOCK_STORAGE_KEY)).height, 412);
  assert.deepEqual(readInboxDockPrefs(s), { open: true, height: 412, kind: 'heavy', taskId: 't1' });
  s.setItem(INBOX_DOCK_STORAGE_KEY, '{not json');
  assert.deepEqual(readInboxDockPrefs(s), { open: false, height: 372, kind: 'all', taskId: null });
  assert.deepEqual(normalizeInboxDockPrefs({ open: 'yes', height: -3, kind: 'gate', taskId: 7 }), { open: false, height: 372, kind: 'all', taskId: null });
  assert.deepEqual(normalizeInboxDockPrefs(null), { open: false, height: 372, kind: 'all', taskId: null });
  assert.deepEqual(readInboxDockPrefs({ getItem: () => { throw new Error('denied'); }, setItem: () => {} }), { open: false, height: 372, kind: 'all', taskId: null });
});

test('调整 23 偏好内存正本：set 合并字段、通知订阅者、未传字段保持不变', () => {
  const seen = [];
  inboxDockStore.set({ open: false, kind: 'all', taskId: null, height: 372 }, null);
  const l = () => seen.push(inboxDockStore.prefs.open);
  inboxDockStore.listeners.add(l);
  try {
    inboxDockStore.set({ open: true, kind: 'light' }, null);
    assert.deepEqual(seen, [true]);
    assert.equal(inboxDockStore.prefs.kind, 'light');
    assert.equal(inboxDockStore.prefs.height, 372);
  } finally { inboxDockStore.listeners.delete(l); }
});
