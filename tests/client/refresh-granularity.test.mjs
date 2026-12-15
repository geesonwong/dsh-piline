// T014 S3 守卫（C1：ST-08/09）：一次 workspace 写后，未受影响 scope 全量 GET = 0、受影响 ≤1 轮；同 rev 双通道重复刷新 ≤1 轮。
// 直接以 strip-types 导入 store-core 真身（无 react/jsx 依赖），loader 注入 mock 计数断言。
import { test } from 'node:test';
import assert from 'node:assert/strict';

// node strip-types 不解析 .js 说明符：以仅路径改写（.js→.ts）的方式加载 store-core 真身，不改任何代码。
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const loadStoreCore = async () => {
  const srcDir = dirname(fileURLToPath(new URL('../../src/client/store/store-core.ts', import.meta.url)));
  const src = readFileSync(join(srcDir, 'store-core.ts'), 'utf8')
    .replaceAll("'../../shared/bounded-map.js'", JSON.stringify(join(srcDir, '../../shared/bounded-map.ts'))).replaceAll("'../../shared/bounded-map'", JSON.stringify(join(srcDir, '../../shared/bounded-map.ts')));
  const dir = mkdtempSync(join(tmpdir(), 'piline-store-core-'));
  const file = join(dir, 'store-core.ts');
  writeFileSync(file, src);
  return import(pathToFileURL(file).href);
};
const core = await loadStoreCore();

const { cache, cacheFor, selectRefreshTargets, refreshLoadedScopesCore, announceChange, setChannelMessageHandler, setScopeLoader } = core;

const seedCaches = () => {
  cache.clear();
  for (const [scope, sid] of [['workspace', 's1'], ['global', undefined], ['globalDesign', undefined]]) {
    const c = cacheFor(scope, sid);
    c.state = { loaded: true }; // 有 state 才会进刷新候选
  }
  return cache;
};

const loaderCounter = () => {
  const calls = [];
  setScopeLoader(async (scope, sessionId, opts) => { calls.push({ scope, sessionId, silent: !!opts?.silent }); });
  return { calls, restore: () => setScopeLoader(null) };
};

test('ST-08a: workspace 写后（帧 scopes=[workspace] rev=5）只刷 workspace，global/globalDesign 不刷（全量 GET = 0）', () => {
  const { calls, restore } = loaderCounter();
  try {
    seedCaches();
    refreshLoadedScopesCore({ rev: 5, scopes: ['workspace'] });
    assert.deepEqual(calls.map(c => c.scope), ['workspace'], `受影响恰好 1 次、未受影响 0 次，实测 ${JSON.stringify(calls)}`);
    assert.equal(cacheFor('workspace', 's1').rev, 5, '刷新时记录 scope 级 rev');
  } finally { restore(); cache.clear(); }
});

test('ST-08b: 无帧（兼容回退）仍全量刷新所有已加载 scope', () => {
  const { calls, restore } = loaderCounter();
  try {
    seedCaches();
    refreshLoadedScopesCore(null);
    assert.deepEqual(calls.map(c => c.scope).sort(), ['global', 'globalDesign', 'workspace'], `无帧回退应刷 3 个 scope，实测 ${calls.length}`);
  } finally { restore(); cache.clear(); }
});

test('ST-09: 同一 rev 经 SSE 与 BroadcastChannel 先后到达，重复刷新 ≤1 轮（rev 去重后第二轮 0 次）', () => {
  const { calls, restore } = loaderCounter();
  try {
    seedCaches();
    refreshLoadedScopesCore({ rev: 7, scopes: ['workspace'] }); // 第一轮（SSE）
    const firstRound = calls.length;
    refreshLoadedScopesCore({ rev: 7, scopes: ['workspace'] }); // 第二轮（BC 同 rev）
    assert.equal(firstRound, 1);
    assert.equal(calls.length, 1, `同 rev 第二轮应 0 次，实测共 ${calls.length}`);
  } finally { restore(); cache.clear(); }
});

test('ST-09b: selectRefreshTargets 纯函数：帧 scopes 过滤 + rev 去重（宿主/客户端同一真身）', () => {
  const entries = [
    { key: 'workspace::s1', scope: 'workspace', sessionId: 's1', state: {}, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null, rev: 7 },
    { key: 'global::', scope: 'global', state: {}, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null, rev: 3 },
    { key: 'globalDesign::', scope: 'globalDesign', state: {}, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null, rev: null },
  ];
  assert.deepEqual(selectRefreshTargets(entries, { rev: 8, scopes: ['workspace'] }).map(c => c.key), ['workspace::s1']);
  assert.deepEqual(selectRefreshTargets(entries, { rev: 7, scopes: ['workspace'] }).map(c => c.key), [], '同 rev 不重刷');
  assert.deepEqual(selectRefreshTargets(entries, { rev: 8 }).map(c => c.key).sort(), ['global::', 'globalDesign::', 'workspace::s1'], '无 scopes 帧 = 全量（rev 去重仍生效；rev=null 视为未刷过）');
  assert.equal(selectRefreshTargets(entries, null).length, 3, '无帧回退全量');
});

test('ST-08c: BroadcastChannel 消息携带 rev/scopes（announceChange 帧透传、handler 收到载荷）', async () => {
  cache.clear();
  let got = 'unset';
  setChannelMessageHandler((payload) => { got = payload; });
  const origBC = globalThis.BroadcastChannel;
  class FakeChannel { constructor() {} postMessage(m) { queueMicrotask(() => this.onmessage && this.onmessage({ data: m })); } onmessage = null; close() {} }
  globalThis.BroadcastChannel = FakeChannel;
  try {
    announceChange({ rev: 9, scopes: ['workspace'] });
    await new Promise(r => setTimeout(r, 10));
    assert.ok(got && typeof got === 'object' && got.rev === 9 && JSON.stringify(got.scopes) === JSON.stringify(['workspace']), `BC 载荷应含 rev/scopes，实测 ${JSON.stringify(got)}`);
  } finally { globalThis.BroadcastChannel = origBC; cache.clear(); }
});

test('SSE 重连必补刷：首次连上不刷，之后每次重新连上（自动重连或看门狗重建）都全量刷新已加载 scope', () => {
  const { shouldRefetchOnOpen } = core;
  assert.equal(shouldRefetchOnOpen(1, false), false, 'first open: scopes were just loaded');
  assert.equal(shouldRefetchOnOpen(2, false), true, 'browser auto-reconnect: frames emitted while disconnected are lost');
  assert.equal(shouldRefetchOnOpen(1, true), true, 'watchdog rebuild always refetches');
  const sse = readFileSync(new URL('../../src/client/store/sse.tsx', import.meta.url), 'utf8');
  assert.match(sse, /if \(shouldRefetchOnOpen\(sseState\.opens, rebuildNeedsRefetch\)\) \{ rebuildNeedsRefetch = false; refreshLoadedScopes\(\); \}/, 'sse onopen routes through the rule');
  const panel = readFileSync(new URL('../../src/client/features/gate/DecisionPanel.tsx', import.meta.url), 'utf8');
  assert.equal((panel.match(/if \(!answeredElsewhere\(r\.code\)\) setError\(errText\(r\.error, r\.code\)\)/g) || []).length, 2, 'ask/answered on submit and on ignore is treated as handled elsewhere');
  assert.ok(panel.includes("if (code !== 'ask/answered') return false; refreshLoadedScopes();"), 'and it refreshes the stale cache');
});
