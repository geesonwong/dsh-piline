/* 派生会话自动打开 PiLine 侧栏的纯逻辑守卫（src/client/bridge/autoOpen.ts → lib/client/bridge/autoOpen.js）。
   覆盖：isPilineSession 的 L1/L2 判定与空值；shouldAutoOpen 的宽屏/展开/当前页签组合；
   createAutoOpenSidebar 的挂载变化去重、每会话只开一次、延迟取消、dispose 与异步返回后的竞态。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAB_ID, isPilineSession, shouldAutoOpen, createAutoOpenSidebar } from '../../lib/client/bridge/autoOpen.js';

const S_L1 = 'sess-l1';
const S_L2 = 'sess-l2';
const STATE = {
  agentTree: {
    flat: [
      { sessionId: S_L1, role: 'L1', state: 'running' },
      { sessionId: S_L2, role: 'L2', state: 'active' },
      { sessionId: 'sess-l0', role: 'L0', state: 'active' },
      { sessionId: 'sess-human', role: 'human', state: 'active' },
      { sessionId: null, role: 'L1', state: 'pending' },
    ],
  },
};

function makeSidebarRight() {
  let snapshot = null;
  const listeners = new Set();
  const opened = [];
  const view = { expanded: false, activeKind: null };
  const sidebarRight = {
    mounted: {
      getSnapshot: () => snapshot,
      subscribe: fn => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    },
    isExpanded: () => view.expanded,
    active: () => (view.activeKind == null ? undefined : { kind: view.activeKind }),
    openTabIn: (sessionId, tabId) => { opened.push([sessionId, tabId]); },
  };
  return {
    sidebarRight, opened, listeners, view,
    setMounted(next) { snapshot = next; for (const fn of [...listeners]) fn(); },
    emit() { for (const fn of [...listeners]) fn(); },
  };
}

function makeTimers() {
  let seq = 0;
  const pending = new Map();
  const cleared = [];
  const scheduled = [];
  return {
    pending, cleared, scheduled,
    setTimeoutFn(fn, ms) { const id = ++seq; pending.set(id, fn); scheduled.push(ms); return id; },
    clearTimeoutFn(id) { cleared.push(id); pending.delete(id); },
    async run(id) {
      const fn = pending.get(id);
      assert.equal(typeof fn, 'function', `timer ${id} should be pending`);
      pending.delete(id);
      fn();
      await flushAsync();
    },
    async runAll() {
      for (const id of [...pending.keys()]) await this.run(id);
    },
  };
}

async function flushAsync() {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise(resolve => setImmediate(resolve));
}

function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
}

test('auto open: isPilineSession 仅认 agentTree.flat 中同会话 ID 的 L1/L2 节点', () => {
  assert.equal(isPilineSession(STATE, S_L1), true, 'L1 命中');
  assert.equal(isPilineSession(STATE, S_L2), true, 'L2 命中');
  assert.equal(isPilineSession(STATE, 'sess-l0'), false, 'L0 不是派生执行者会话');
  assert.equal(isPilineSession(STATE, 'main-session'), false, '主对话不在 flat 里');
  assert.equal(isPilineSession(STATE, 'sess-human'), false, 'human 角色不算 PiLine 派生会话');
  assert.equal(isPilineSession(STATE, null), false, 'null sessionId');
  assert.equal(isPilineSession(STATE, undefined), false, 'undefined sessionId');
  assert.equal(isPilineSession(STATE, ''), false, '空 sessionId');
  assert.equal(isPilineSession(null, S_L1), false, 'state 为 null');
  assert.equal(isPilineSession(undefined, S_L1), false, 'state 为 undefined');
  assert.equal(isPilineSession({}, S_L1), false, '缺 agentTree');
  assert.equal(isPilineSession({ agentTree: { flat: [] } }, S_L1), false, '空 flat');
});

test('auto open: shouldAutoOpen 要求宽屏、已挂载会话，且侧栏未展开或当前不在 PiLine 页', () => {
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: false, activeKind: undefined, wide: true }), true, '未展开');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: false, activeKind: TAB_ID, wide: true }), true, '未展开即使停在 PiLine 也开');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: 'timeline', wide: true }), true, '展开但停在别的页签');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: undefined, wide: true }), true, '展开但没有激活标签');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: TAB_ID, wide: true }), false, '已展开且当前就是 PiLine');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: false, activeKind: undefined, wide: false }), false, '窄屏未展开');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: 'timeline', wide: false }), false, '窄屏展开');
  assert.equal(shouldAutoOpen({ mounted: '', isExpanded: false, activeKind: undefined, wide: true }), false, 'mounted 空串');
  assert.equal(shouldAutoOpen({ mounted: null, isExpanded: false, activeKind: undefined, wide: true }), false, 'mounted null');
  assert.equal(shouldAutoOpen({ mounted: undefined, isExpanded: false, activeKind: undefined, wide: true }), false, 'mounted undefined');
});

test('auto open: PiLine L1 会话挂载后延迟 150ms 打开一次 PiLine 页签；同一会话再挂载不重复', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const loaded = [];
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async sid => { loaded.push(sid); return STATE; },
    tabId: TAB_ID,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  assert.equal(fake.listeners.size, 1, 'observe() 订阅 mounted');

  fake.setMounted(S_L1);
  assert.deepEqual(timers.scheduled, [150], '默认延迟 150ms');
  assert.equal(loaded.length, 0, '延迟前不请求状态');
  assert.equal(fake.opened.length, 0, '延迟前不切换页签');

  await timers.runAll();
  assert.deepEqual(fake.opened, [[S_L1, TAB_ID]], '延迟后打开一次 PiLine 页签');
  assert.deepEqual(loaded, [S_L1]);

  fake.emit();
  assert.equal(timers.pending.size, 0, '同一挂载快照再次通知视为无变化');
  fake.setMounted(null);
  fake.setMounted(S_L1);
  assert.equal(timers.pending.size, 0, '已自动打开过的会话离开再回来也不再排定时器');
  await timers.runAll();
  assert.equal(fake.opened.length, 1, '每会话只自动打开一次');
  handle.dispose();
});

test('auto open: L2 会话同样触发，并使用调用方传入的 tabId 与延迟', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    tabId: 'custom.tab',
    wideQuery: () => true,
    delayMs: 30,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L2);
  assert.deepEqual(timers.scheduled, [30], '自定义 delayMs 生效');
  await timers.runAll();
  assert.deepEqual(fake.opened, [[S_L2, 'custom.tab']]);
  handle.dispose();
});

test('auto open: 非 PiLine 会话、loadState 返回 null 或抛错都不打开，也不抛错', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const loaded = [];
  let mode = 'state';
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async sid => {
      loaded.push(sid);
      if (mode === 'null') return null;
      if (mode === 'reject') throw new Error('not a piline workspace');
      return STATE;
    },
    tabId: TAB_ID,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();

  fake.setMounted('main-session');
  await timers.runAll();
  assert.equal(fake.opened.length, 0, '主对话即使返回状态也不打开');

  mode = 'null';
  fake.setMounted('ghost-null');
  await timers.runAll();
  assert.equal(fake.opened.length, 0, 'loadState 返回 null 视为非 PiLine 会话');

  mode = 'reject';
  fake.setMounted('ghost-reject');
  await timers.runAll();
  assert.equal(fake.opened.length, 0, 'loadState 抛错静默消化');
  assert.deepEqual(loaded, ['main-session', 'ghost-null', 'ghost-reject']);
  handle.dispose();
});

test('auto open: 窄屏不请求状态也不打开；延迟触发时重新读取侧栏状态', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  let wide = false;
  let loads = 0;
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => { loads += 1; return STATE; },
    tabId: TAB_ID,
    wideQuery: () => wide,
    delayMs: 10,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  await timers.runAll();
  assert.equal(loads, 0, '窄屏不请求状态');
  assert.equal(fake.opened.length, 0, '窄屏不打开');

  wide = true;
  fake.view.expanded = true;
  fake.view.activeKind = 'timeline';
  fake.setMounted(S_L2);
  await timers.runAll();
  assert.equal(loads, 1);
  assert.deepEqual(fake.opened, [[S_L2, TAB_ID]], '展开但停在别的页签时切到 PiLine');
  handle.dispose();

  const timers2 = makeTimers();
  const already = makeSidebarRight();
  already.view.expanded = true;
  already.view.activeKind = TAB_ID;
  const handle2 = createAutoOpenSidebar({
    sidebarRight: already.sidebarRight,
    loadState: async () => STATE,
    tabId: TAB_ID,
    wideQuery: () => true,
    setTimeoutFn: timers2.setTimeoutFn,
    clearTimeoutFn: timers2.clearTimeoutFn,
  });
  handle2.observe();
  already.setMounted(S_L1);
  await timers2.runAll();
  assert.deepEqual(already.opened, [], '已展开且当前就是 PiLine 页时不重复 openTabIn');
  handle2.dispose();
});

test('auto open: 延迟期间切换会话会取消旧定时器，旧会话不请求状态也不打开', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const loaded = [];
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async sid => { loaded.push(sid); return STATE; },
    tabId: TAB_ID,
    wideQuery: () => true,
    delayMs: 20,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  const firstTimer = [...timers.pending.keys()][0];
  assert.ok(firstTimer, 'S_L1 的定时器已排队');
  fake.setMounted(null);
  assert.deepEqual(timers.cleared, [firstTimer], '切走时 clearTimeout 旧定时器');
  assert.equal(timers.pending.size, 0);
  await flushAsync();
  assert.deepEqual(loaded, [], '被取消的会话不请求状态');
  assert.equal(fake.opened.length, 0, '被取消的会话不打开');

  fake.setMounted(S_L2);
  await timers.runAll();
  assert.deepEqual(loaded, [S_L2], '切走后可正常处理新会话');
  assert.deepEqual(fake.opened, [[S_L2, TAB_ID]]);
  handle.dispose();
});

test('auto open: dispose 取消订阅与待触发定时器，之后挂载变化不再响应', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  let loads = 0;
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => { loads += 1; return STATE; },
    tabId: TAB_ID,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  const pendingTimer = [...timers.pending.keys()][0];
  handle.dispose();
  assert.equal(fake.listeners.size, 0, 'dispose 解除 mounted 订阅');
  assert.deepEqual(timers.cleared, [pendingTimer], 'dispose 取消待触发定时器');
  assert.equal(timers.pending.size, 0);

  fake.setMounted(S_L2);
  await flushAsync();
  assert.equal(timers.pending.size, 0, 'dispose 后新挂载不再排定时器');
  assert.equal(loads, 0);
  assert.equal(fake.opened.length, 0);
  handle.dispose();
});

test('auto open: 状态返回前切走会话或 dispose，晚到的结果不会打开旧会话', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const first = deferred(), second = deferred(), third = deferred();
  let calls = 0;
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: () => [first.promise, second.promise, third.promise][calls++],
    tabId: TAB_ID,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();

  fake.setMounted(S_L1);
  await timers.runAll();
  assert.equal(calls, 1, 'S_L1 的状态请求已发出');
  fake.setMounted(S_L2);
  await timers.runAll();
  assert.equal(calls, 2, '切换后发出 S_L2 的状态请求');

  first.resolve(STATE);
  await flushAsync();
  assert.deepEqual(fake.opened, [], '旧会话晚到的状态不会打开侧栏');

  second.resolve(STATE);
  await flushAsync();
  assert.deepEqual(fake.opened, [[S_L2, TAB_ID]], '当前会话正常打开');

  fake.setMounted(S_L1);
  await timers.runAll();
  assert.equal(calls, 3, 'S_L1 未成功打开过，回来后再次请求状态');
  handle.dispose();
  third.resolve(STATE);
  await flushAsync();
  assert.equal(fake.opened.length, 1, 'dispose 后加载结果返回也不打开');
});
