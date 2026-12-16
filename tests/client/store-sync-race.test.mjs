/* 自动同步失步回归：状态 GET 带 rev；旧快照不能覆盖较新的动作响应；初始加载期间漏掉的 SSE 更高 rev 要补刷；
   本页写后不能抢先把 sseState.lastRev 推进而压掉同 rev 刷新（别的已加载会话面板还要同步）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

/* 测试进程里不需要真实 BroadcastChannel（它会保持事件循环不退出）；跨页广播由可选集成覆盖。 */
globalThis.BroadcastChannel = class { postMessage() {} close() {} addEventListener() {} removeEventListener() {} };

async function loadStore() {
  const out = await build({
    stdin: {
      contents: [
        "export { load, refreshLoadedScopes } from './src/client/store/piline-store.tsx';",
        "export { postAction } from './src/client/store/api.tsx';",
        "export { cache, cacheFor, sseState } from './src/client/store/store-core.ts';",
      ].join('\n'),
      resolveDir: new URL('../..', import.meta.url).pathname, loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', jsx: 'transform',
    plugins: [{
      name: 'stub-client-deps',
      setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'stub' }));
        b.onResolve({ filter: /\/bridge\/autoOpen$/ }, () => ({ path: 'autoOpen', namespace: 'stub' }));
        b.onLoad({ filter: /^react$/, namespace: 'stub' }, () => ({ contents: "export const useState=()=>[null,()=>{}]; export const useEffect=()=>{}; export const useLayoutEffect=()=>{}; export const useRef=()=>({current:null});", loader: 'js' }));
        b.onLoad({ filter: /^autoOpen$/, namespace: 'stub' }, () => ({ contents: "export const TAB_ID='piline.workspace';", loader: 'js' }));
      },
    }],
  });
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
}

function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }
const jsonResponse = body => ({ json: async () => body });
const tick = () => new Promise(r => setImmediate(r));

function setupFetch(handler) {
  const calls = [], prev = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => { const call = { url: String(url), method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null }; calls.push(call); return jsonResponse(await handler(call, calls.length)); };
  return { calls, restore: () => { globalThis.fetch = prev; } };
}

test('旧快照（动作响应之后才返回的静默刷新）不能覆盖新任务', async () => {
  const m = await loadStore(); m.cache.clear(); m.sseState.lastRev = null; const w = m.cacheFor('workspace', 's1');
  const inflight = deferred();
  let silentStarted = false, getCount = 0;
  const fetchCtl = setupFetch(async call => {
    if (call.method === 'POST') return { ok: true, data: { tasks: ['old', 'new'] }, rev: 12 };
    getCount += 1;
    if (getCount === 1) return { ok: true, data: { tasks: ['old'] }, rev: 10 };
    silentStarted = true; return await inflight.promise;
  });
  try {
    /* 初始状态 rev=10 已加载；随后收到 rev=11 帧并启动静默刷新（挂起） */
    const first = await m.load('workspace', 's1');
    assert.equal(w.rev, 10);
    m.refreshLoadedScopes({ rev: 11, scopes: ['workspace'] });
    m.sseState.lastRev = 11;
    await tick();
    assert.equal(silentStarted, true, 'silent refresh started for rev 11');
    assert.equal(w.rev, 11, 'frame rev recorded while refresh in flight');
    /* 用户在静默刷新返回前完成写入：动作响应 rev=12 带新任务 */
    const acted = await m.postAction('workspace', 'task.create', { title: 'new task' }, 's1');
    assert.equal(acted.ok, true);
    assert.deepEqual(w.state.tasks, ['old', 'new']);
    assert.equal(w.rev, 12);
    /* 迟到的静默刷新快照 rev=11 必须被丢弃，不能把新任务冲掉 */
    inflight.resolve({ ok: true, data: { tasks: ['old'] }, rev: 11 });
    await tick(); await tick();
    assert.deepEqual(w.state.tasks, ['old', 'new'], 'stale rev 11 snapshot must not overwrite applied rev 12');
    assert.equal(w.rev, 12);
  } finally { fetchCtl.restore(); }
});

test('初始加载期间收到更高 rev 帧：加载完成后自动补刷到最新', async () => {
  const m = await loadStore(); m.cache.clear(); m.sseState.lastRev = null; const w = m.cacheFor('workspace', 's2');
  const firstGet = deferred(); let getCount = 0;
  const fetchCtl = setupFetch(async call => {
    if (call.method === 'POST') throw new Error('unexpected POST');
    getCount += 1;
    if (getCount === 1) return await firstGet.promise;
    return { ok: true, data: { tasks: ['old', 'new'] }, rev: 11 };
  });
  try {
    const pending = m.load('workspace', 's2');
    await tick();
    /* GET rev=10 还没回来时，SSE 先送来 rev=11；此时 c.state 为空，旧实现会直接跳过刷新 */
    m.sseState.lastRev = 11;
    m.refreshLoadedScopes({ rev: 11, scopes: ['workspace'] });
    firstGet.resolve({ ok: true, data: { tasks: ['old'] }, rev: 10 });
    await pending;
    for (let i = 0; i < 5 && w.rev !== 11; i++) await tick();
    assert.equal(getCount, 2, 'initial stale snapshot triggers a catch-up GET');
    assert.deepEqual(w.state.tasks, ['old', 'new']);
    assert.equal(w.rev, 11);
  } finally { fetchCtl.restore(); m.sseState.lastRev = null; }
});

test('本页写入后：同页其它已加载的 workspace 缓存也要刷新', async () => {
  const m = await loadStore(); m.cache.clear(); m.sseState.lastRev = null;
  const states = { s1: { tasks: ['old'] }, s2: { tasks: ['old'] } };
  let currentRev = 10;
  const fetchCtl = setupFetch(async call => {
    if (call.method === 'POST') { states.s1 = { tasks: ['old', 'new'] }; states.s2 = { tasks: ['old', 'new'] }; currentRev = 12; return { ok: true, data: states.s1, rev: 12 }; }
    const u = new URL(call.url, 'http://x'); const sid = u.searchParams.get('sessionId');
    return { ok: true, data: states[sid] || { tasks: [] }, rev: currentRev };
  });
  try {
    /* 两个会话面板的 workspace scope 都已加载（不同缓存 key，同一 scope） */
    const c2 = m.cacheFor('workspace', 's2'); c2.state = null; c2.rev = null;
    await Promise.all([m.load('workspace', 's1'), m.load('workspace', 's2')]);
    const c1 = m.cacheFor('workspace', 's1');
    assert.deepEqual(c2.state.tasks, ['old']);
    const beforeGets = fetchCtl.calls.filter(c => c.method === 'GET').length;
    const r = await m.postAction('workspace', 'task.create', { title: 'new task' }, 's1');
    assert.equal(r.ok, true);
    assert.deepEqual(c1.state.tasks, ['old', 'new']);
    for (let i = 0; i < 8 && c2.state.tasks.length < 2; i++) await tick();
    await tick();
    assert.equal(fetchCtl.calls.filter(c => c.method === 'GET').length, beforeGets + 1, 'other loaded workspace cache refreshes once on local write');
    assert.deepEqual(c2.state.tasks, ['old', 'new']);
    assert.equal(c2.rev, 12);
  } finally { fetchCtl.restore(); m.sseState.lastRev = null; }
});
