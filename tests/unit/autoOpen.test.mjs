/* 派生会话自动打开 PiLine 侧栏的纯逻辑守卫（src/client/bridge/autoOpen.ts → lib/client/bridge/autoOpen.js）。
   覆盖：isPilineSession 的 L1/L2 判定与空值；shouldAutoOpen 的宽屏/展开/当前页签组合；
   createAutoOpenSidebar 的挂载变化去重、延迟取消、dispose 与异步返回后的竞态；
   打开动作的有限重试（宿主面板未 adopt 时 openTabIn 静默空转）：按 retryMs 重试到切到 PiLine 页才停、
   用尽 maxRetries 静默放弃、重试期间切走或 dispose 立即停、打开成功后才记入 opened（每会话只自动打开一次）；
   标签 id（piline.workspace）与 kind（pilineWorkspace）是宿主里两个不同标识符：openTabIn 与 active().kind 只认 kind。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAB_ID, TAB_KIND, isPilineSession, shouldAutoOpen, createAutoOpenSidebar } from '../../lib/client/bridge/autoOpen.js';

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

/* noopCalls > 0：模拟宿主该会话的右侧面板尚未 adopt——前 N 次 openTabIn 静默空转（真机缺陷现场）；
   否则 openTabIn 像已 adopt 的宿主一样当场把侧栏展开并切到该页签。 */
function makeSidebarRight({ noopCalls = 0 } = {}) {
  let snapshot = null;
  let noops = noopCalls;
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
    openTabIn: (sessionId, tabKind) => {
      opened.push([sessionId, tabKind]);
      if (noops > 0) { noops -= 1; return; }
      view.expanded = true;
      view.activeKind = tabKind;
    },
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
    /* 只推进最早排队的那一个定时器（逐 tick 驱动重试链） */
    async runNext() {
      const id = [...pending.keys()][0];
      assert.equal(typeof id, 'number', 'expected exactly one scheduled timer to advance');
      await this.run(id);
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

test('auto open: isPilineSession 认任务树里同会话 ID 的 L1/L2/solo 节点，以及工作区状态 agentChats 里的 solo 会话', () => {
  assert.equal(isPilineSession(STATE, S_L1), true, 'L1 命中');
  assert.equal(isPilineSession(STATE, S_L2), true, 'L2 命中');
  assert.equal(isPilineSession(STATE, 'sess-l0'), false, 'L0 不是派生执行者会话');
  assert.equal(isPilineSession(STATE, 'main-session'), false, '主对话不在 flat 里');
  assert.equal(isPilineSession(STATE, 'sess-human'), false, 'human 角色不算 PiLine 派生会话');
  /* v29：Agent 直接对话（solo，顶层会话）同样自动打开 PiLine 侧栏。 */
  assert.equal(isPilineSession({ agentTree: { flat: [{ sessionId: 'sess-solo', role: 'solo' }] } }, 'sess-solo'), true, 'solo 命中');
  assert.equal(isPilineSession({ agentTree: { flat: [{ sessionId: 'sess-l0', role: 'L0' }, { sessionId: 'x', role: 'solo' }] } }, 'sess-l0'), false, 'solo 不会让别的角色沾光');
  /* solo 不进任务树：自动打开还要认工作区状态的 agentChats 里的会话 id。 */
  assert.equal(isPilineSession({ agentTree: { flat: [] }, agentChats: [{ sessionId: 'sess-solo' }] }, 'sess-solo'), true, 'agentChats 里的 solo 会话命中');
  assert.equal(isPilineSession({ agentChats: [{ sessionId: 'sess-solo' }] }, 'other'), false, '不是本工作区直接对话的会话不命中');
  assert.equal(isPilineSession({ agentChats: [] }, 'sess-solo'), false, '空 agentChats 不命中');
  assert.equal(isPilineSession({ agentTree: { flat: [{ sessionId: 'sess-l1', role: 'L1' }] } }, 'sess-l1'), true, '任务树 L1 照旧命中');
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
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: false, activeKind: TAB_KIND, wide: true }), true, '未展开即使停在 PiLine 也开');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: 'timeline', wide: true }), true, '展开但停在别的页签');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: undefined, wide: true }), true, '展开但没有激活标签');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: TAB_KIND, wide: true }), false, '已展开且当前就是 PiLine');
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
    tabKind: TAB_KIND,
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
  assert.deepEqual(fake.opened, [[S_L1, TAB_KIND]], '延迟后打开一次 PiLine 页签');
  assert.deepEqual(loaded, [S_L1]);
  assert.deepEqual(timers.scheduled, [150, 100], '调用后仍排一个重试 tick，用于确认是否真的打开');

  await timers.runAll();
  assert.equal(fake.opened.length, 1, '确认已在 PiLine 页后不再调用 openTabIn');
  assert.equal(timers.pending.size, 0, '打开成功后不再排定时器');

  fake.emit();
  assert.equal(timers.pending.size, 0, '同一挂载快照再次通知视为无变化');
  fake.setMounted(null);
  fake.setMounted(S_L1);
  assert.equal(timers.pending.size, 0, '已自动打开过的会话离开再回来也不再排定时器');
  await timers.runAll();
  assert.equal(fake.opened.length, 1, '每会话只自动打开一次');
  handle.dispose();
});

test('auto open: L2 会话同样触发，并使用调用方传入的 tabKind 与延迟', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    tabKind: 'custom.tab',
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
    tabKind: TAB_KIND,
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
    tabKind: TAB_KIND,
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
  assert.deepEqual(fake.opened, [[S_L2, TAB_KIND]], '展开但停在别的页签时切到 PiLine');
  handle.dispose();

  const timers2 = makeTimers();
  const already = makeSidebarRight();
  already.view.expanded = true;
  already.view.activeKind = TAB_KIND;
  const handle2 = createAutoOpenSidebar({
    sidebarRight: already.sidebarRight,
    loadState: async () => STATE,
    tabKind: TAB_KIND,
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
    tabKind: TAB_KIND,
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
  assert.deepEqual(fake.opened, [[S_L2, TAB_KIND]]);
  handle.dispose();
});

test('auto open: dispose 取消订阅与待触发定时器，之后挂载变化不再响应', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  let loads = 0;
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => { loads += 1; return STATE; },
    tabKind: TAB_KIND,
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
    tabKind: TAB_KIND,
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
  assert.deepEqual(fake.opened, [[S_L2, TAB_KIND]], '当前会话正常打开');

  fake.setMounted(S_L1);
  await timers.runAll();
  assert.equal(calls, 3, 'S_L1 未成功打开过，回来后再次请求状态');
  handle.dispose();
  third.resolve(STATE);
  await flushAsync();
  assert.equal(fake.opened.length, 1, 'dispose 后加载结果返回也不打开');
});

test('auto open: 面板未 adopt 时 openTabIn 静默空转——按 retryMs 重试，切到 PiLine 页后才停', async () => {
  const fake = makeSidebarRight({ noopCalls: 3 });
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    tabKind: TAB_KIND,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  assert.deepEqual(timers.scheduled, [150], '首次仍延迟 delayMs=150 才开始');

  await timers.runNext();
  assert.equal(fake.opened.length, 1, '第 1 次调用 openTabIn（宿主空转）');
  assert.deepEqual(timers.scheduled, [150, 100], '没打开就按 retryMs=100 排下一次');

  await timers.runNext();
  await timers.runNext();
  assert.equal(fake.opened.length, 3, '空转期间每个 tick 重试一次');
  assert.equal(fake.view.activeKind, null, '前 3 次调用都没生效');

  await timers.runNext();
  assert.equal(fake.opened.length, 4, '第 4 次调用生效');
  assert.equal(fake.view.activeKind, TAB_KIND);

  await timers.runNext();
  assert.equal(fake.opened.length, 4, '确认已在 PiLine 页后不再调用');
  assert.equal(timers.pending.size, 0, '打开成功后不再排定时器');
  assert.deepEqual(timers.scheduled, [150, 100, 100, 100, 100], '首次延迟 + 4 个重试间隔');
  assert.ok(fake.opened.every(([sid, tab]) => sid === S_L1 && tab === TAB_KIND), '每次都切同一会话的 PiLine 页');
  handle.dispose();
});

test('auto open: 重试满 maxRetries 次仍没打开就静默放弃，调用次数等于 maxRetries；没打开成功的会话再挂载可重试', async () => {
  const fake = makeSidebarRight({ noopCalls: Infinity });
  const timers = makeTimers();
  const loads = [];
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async sid => { loads.push(sid); return STATE; },
    tabKind: TAB_KIND,
    wideQuery: () => true,
    retryMs: 40,
    maxRetries: 5,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  for (let i = 0; i < 5; i += 1) await timers.runNext();
  assert.equal(fake.opened.length, 5, '调用次数 === maxRetries');
  assert.equal(timers.pending.size, 0, '用尽后不再排定时器');
  assert.deepEqual(timers.scheduled, [150, 40, 40, 40, 40], '自定义 retryMs 生效，最后一次调用后不再排');
  assert.deepEqual(loads, [S_L1], '整个重试过程只请求一次状态');

  fake.setMounted(null);
  fake.setMounted(S_L1);
  assert.equal(timers.pending.size, 1, '没打开成功的不记入 opened：同一会话再挂载会重新尝试');
  handle.dispose();
  assert.equal(timers.pending.size, 0);
});

test('auto open: 首次 openTabIn 就生效时只调用一次', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    tabKind: TAB_KIND,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  await timers.runNext();
  assert.deepEqual(fake.opened, [[S_L1, TAB_KIND]], '延迟后调用一次并生效');

  await timers.runNext();
  assert.equal(fake.opened.length, 1, '下一个 tick 只确认、不再调用');
  assert.equal(timers.pending.size, 0, '确认后不再排定时器');
  assert.deepEqual(timers.scheduled, [150, 100]);
  handle.dispose();
});

test('auto open: 重试期间切走会话立即停止，不再为旧会话调用；新会话照常处理', async () => {
  const fake = makeSidebarRight({ noopCalls: Infinity });
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    tabKind: TAB_KIND,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  await timers.runNext();
  assert.equal(fake.opened.length, 1, 'S_L1 调用 1 次（空转）');
  const retryTimer = [...timers.pending.keys()][0];
  assert.equal(typeof retryTimer, 'number', 'S_L1 的重试已排队');

  fake.setMounted(null);
  assert.deepEqual(timers.cleared, [retryTimer], '切走时立即取消重试定时器');
  assert.equal(timers.pending.size, 0);
  await flushAsync();
  assert.equal(fake.opened.length, 1, '旧会话不再调用');

  fake.setMounted(S_L2);
  await timers.runNext();
  assert.deepEqual(fake.opened, [[S_L1, TAB_KIND], [S_L2, TAB_KIND]], '新会话照常开始');
  handle.dispose();
});

test('auto open: 重试期间 dispose 立即停止，之后不再调用', async () => {
  const fake = makeSidebarRight({ noopCalls: Infinity });
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    tabKind: TAB_KIND,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  await timers.runNext();
  const retryTimer = [...timers.pending.keys()][0];
  assert.equal(typeof retryTimer, 'number', '重试已排队');
  handle.dispose();
  assert.deepEqual(timers.cleared, [retryTimer], 'dispose 取消重试定时器');
  assert.equal(timers.pending.size, 0);
  await flushAsync();
  assert.equal(fake.opened.length, 1, 'dispose 后不再调用');
  handle.dispose();
});

test('auto open: 状态请求期间 mounted 抖动（会话→空→会话）不会起两条重试链', async () => {
  const fake = makeSidebarRight({ noopCalls: Infinity });
  const timers = makeTimers();
  const first = deferred();
  const loads = [];
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: sid => { loads.push(sid); return loads.length === 1 ? first.promise : STATE; },
    tabKind: TAB_KIND,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  await timers.runNext();
  assert.deepEqual(loads, [S_L1], '第 1 次状态请求挂起中');

  fake.setMounted(null);
  fake.setMounted(S_L1);
  await timers.runNext();
  assert.deepEqual(loads, [S_L1, S_L1], '抖动回来后重新请求状态');
  assert.equal(fake.opened.length, 1, '第 2 次请求立即返回，起一条重试链');

  first.resolve(STATE);
  await flushAsync();
  assert.equal(fake.opened.length, 1, '晚到的第 1 次结果不重复起链、不重复调用');
  assert.deepEqual(timers.scheduled, [150, 150, 100], '只有一条重试链');
  handle.dispose();
});

test('auto open: 重试 tick 里宿主 openTabIn 抛错时静默停止，不产生未捕获异常', async () => {
  const fake = makeSidebarRight({ noopCalls: Infinity });
  fake.sidebarRight.openTabIn = (sessionId, tabKind) => {
    fake.opened.push([sessionId, tabKind]);
    if (fake.opened.length >= 2) throw new Error('host exploded');
  };
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    tabKind: TAB_KIND,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  await timers.runNext();
  await timers.runNext();
  assert.equal(fake.opened.length, 2, '第 2 次（重试 tick）抛错');
  assert.equal(timers.pending.size, 0, '抛错后不再排定时器');
  handle.dispose();
});

test('auto open: 标签 id 与 kind 是两个不同标识符——kind 传错成 id 时认不出「已在 PiLine 页」', () => {
  assert.equal(TAB_ID, 'piline.workspace', 'id 用于 register({ id }) 与 slots.register({ key })');
  assert.equal(TAB_KIND, 'pilineWorkspace', 'kind 用于 openTabIn(sessionId, kind) 与 active()?.kind');
  assert.notEqual(TAB_ID, TAB_KIND, 'id 与 kind 必须保持为两个不同的值');
  // 宿主 active().kind 是真正的 kind：调用方若把 kind 写回 id，比较不相等 → 不会被误判成「已在 PiLine 页」
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: TAB_KIND, wide: true, tabKind: TAB_ID }), true, 'kind 传成 id 时认不出自己所在的页');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: TAB_KIND, wide: true }), false, '默认 kind 能认出已在 PiLine 页');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: TAB_KIND, wide: true, tabKind: TAB_KIND }), false, '显式传对 kind 同样认得出');
  assert.equal(shouldAutoOpen({ mounted: S_L1, isExpanded: true, activeKind: TAB_ID, wide: true }), true, '宿主不会把 id 当 kind 返回：active().kind 等于 id 时不认');
});

test('auto open: 不传 tabKind 时 openTabIn 收到默认的 TAB_KIND（pilineWorkspace），绝不是 TAB_ID', async () => {
  const fake = makeSidebarRight();
  const timers = makeTimers();
  const handle = createAutoOpenSidebar({
    sidebarRight: fake.sidebarRight,
    loadState: async () => STATE,
    wideQuery: () => true,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });
  handle.observe();
  fake.setMounted(S_L1);
  await timers.runNext();
  assert.deepEqual(fake.opened, [[S_L1, TAB_KIND]], '默认 kind = TAB_KIND');
  assert.equal(fake.view.activeKind, TAB_KIND);
  handle.dispose();
});
