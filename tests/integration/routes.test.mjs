import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { openDemo, seedDemo } from '../fixtures/demo-fixture.mjs';
import { registerRoutes } from '../../lib/host/routes.js';
import { RUNNER_ASSET_ROUTE_PREFIX, RUNNER_EXTERNAL_CLIP_FILES, RUNNER_EXTERNAL_CLIP_NAMES, runnerAssetFileName, runnerAssetPath } from '../../lib/shared/runner-assets.js';

/* 版本号唯一真身在 package.json（构建期注入 Host），测试读同一份，改版本不再红。 */
const PKG_VERSION = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-route-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const routes = new Map();
  const webRoutes = new Map();
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    connection: { fetch: { register: options => { routes.set(options.path, options); return () => routes.delete(options.path); } } },
    get(name) { return name === 'webServer' ? { register: options => { webRoutes.set(options.path, options); return () => webRoutes.delete(options.path); } } : undefined; },
  };
  const service = newTestService(ctx, {}, { sharedGraph: true });
  const dispose = registerRoutes(ctx, service);
  return { root, routes, webRoutes, service, dispose };
}
function done(x) { try { x.dispose(); } catch {} try { x.service.close(); } finally { rmSync(x.root, { recursive: true, force: true }); } }

test('the legacy iframe HTML route is gone; the UI renders in Host page slots', () => {
  const x = make();
  try { assert.equal(x.routes.has('/api/piline/ui'), false); }
  finally { done(x); }
});

/* Minimal Node-shaped res double so the SSE handler can be driven without a
   real socket; it records every written chunk and the end() call. */
function makeRes() {
  const chunks = [];
  const listeners = new Map();
  return {
    chunks, ended: false, head: null,
    writeHead(status, headers) { this.head = { status, headers }; },
    write(chunk) { chunks.push(String(chunk)); return true; },
    end() { this.ended = true; },
    on(event, fn) { listeners.set(event, fn); },
    emit(event) { listeners.get(event)?.(); },
  };
}

test('SSE /api/piline/events/v2 streams the revision, wakeups after writes, heartbeats, and cleans up', async () => {
  const x = make();
  // The handler reads the ping interval when it opens the stream: set it
  // before the handler runs so heartbeats land inside this test's window.
  process.env.PILINE_SSE_PING_MS = '20';
  let res; const abort = new AbortController();
  try {
    const sse = x.webRoutes.get('/api/piline/events/v2');
    assert.ok(sse, 'SSE route registered on webServer');
    assert.equal(sse.auth, 'required');
    assert.equal(sse.kind, 'exact');

    res = makeRes();
    sse.handler({}, res, { signal: abort.signal });
    assert.equal(res.head.status, 200);
    assert.match(res.head.headers['content-type'], /text\/event-stream/);
    // initial frame carries the current revision
    assert.equal(res.chunks.length, 1);
    const first = JSON.parse(res.chunks[0].replace(/^data: /, '').trim());
    assert.equal(first.rev, x.service.currentRevision());

    // a write through the JSON route bumps the revision and wakes the stream
    const before = x.service.currentRevision();
    const lastData = () => res.chunks.filter(c => c.startsWith('data:')).pop();
    const actionRes = await x.routes.get('/api/piline/action').fetch(new Request('http://local/api/piline/action', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: 'main-1', type: 'graph.create', payload: { name: 'SSE 推送流程' } }),
    }));
    const actionBody = await actionRes.json();
    assert.equal(actionBody.ok, true);
    assert.equal(actionBody.rev, before + 1, 'write envelope carries the post-commit revision');
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.ok(res.chunks.length >= 2, 'SSE frame pushed after write');
    const pushed = JSON.parse(lastData().replace(/^data: /, '').trim());
    assert.equal(pushed.rev, before + 1);

    // Heartbeats land inside the short interval window as real data frames
    // ({"t":"heartbeat","rev":N}) so the client can watch liveness instead of
    // relying on SSE comment frames it cannot see.
    await new Promise(resolve => setTimeout(resolve, 60));
    const frames = res.chunks.filter(c => c.startsWith('data:')).map(c => {
      const raw = c.replace(/^data: /, '').trim();
      assert.doesNotThrow(() => JSON.parse(raw), `SSE frame is valid JSON: ${raw}`);
      return JSON.parse(raw);
    });
    const heartbeats = frames.filter(f => f && f.t === 'heartbeat');
    assert.ok(heartbeats.length >= 1, 'heartbeat data frame sent');
    for (const hb of heartbeats) {
      assert.equal(typeof hb.rev, 'number', 'heartbeat carries a numeric revision');
      assert.equal(hb.rev, x.service.currentRevision(), 'heartbeat revision is the current revision');
    }
    assert.equal(res.chunks.some(c => c.startsWith(': ')), false, 'no SSE comment frames left');
    assert.ok(x.service.changeListeners.size >= 1);

    // socket close also cleans up its own stream
    const res2 = makeRes();
    x.webRoutes.get('/api/piline/events/v2').handler({}, res2, { signal: new AbortController().signal });
    res2.emit('close');
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal(res2.ended, true);
    assert.equal(x.service.changeListeners.size, 1, 'first stream still subscribed');

    // peer abort ends the stream and releases the subscription
    abort.abort();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(res.ended, true, 'peer abort ends the stream');
    assert.equal(x.service.changeListeners.size, 0, 'subscription released');
  } finally {
    abort.abort();
    delete process.env.PILINE_SSE_PING_MS;
    await new Promise(resolve => setTimeout(resolve, 5));
    done(x);
  }
});

test('without webServer the routes still register and the plugin reports the gap', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-route-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const routes = new Map();
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    connection: { fetch: { register: options => { routes.set(options.path, options); return () => routes.delete(options.path); } } },
    get() { return undefined; },
  };
  const service = newTestService(ctx, {}, { sharedGraph: true });
  const dispose = registerRoutes(ctx, service);
  try {
    assert.ok(routes.has('/api/piline/state'));
    assert.ok(routes.has('/api/piline/action'));
    assert.equal(service.currentRevision(), 0);
    assert.equal(service.noteChange(), 1, 'revision still advances for in-process consumers');
  } finally {
    try { dispose(); } catch {}
    try { service.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  }
});

test('GET state, POST action, export and import through the JSON routes', async () => {
  const x = make();
  try {
    openDemo(x.service);
    const globalRes = await x.routes.get('/api/piline/global').fetch(new Request('http://local/api/piline/global'));
    const globalBody = await globalRes.json();
    assert.equal(globalRes.status, 200);
    assert.equal(globalBody.data.global.meta.pluginVersion, PKG_VERSION);
    assert.equal(globalBody.data.workspaces.length, 1);

    const sharedRes = await x.routes.get('/api/piline/global/state').fetch(new Request('http://local/api/piline/global/state'));
    const sharedBody = await sharedRes.json();
    assert.equal(sharedRes.status, 200);
    assert.ok(sharedBody.data.graphs.some(g => g.id === 'g-test-flow'));
    const sharedAction = await x.routes.get('/api/piline/global/action').fetch(new Request('http://local/api/piline/global/action', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'graph.create', payload: { name: '路由全局流程' } }),
    }));
    const sharedActionBody = await sharedAction.json();
    assert.equal(sharedActionBody.ok, true);
    assert.ok(sharedActionBody.data.graphs.some(g => g.name === '路由全局流程'));
    const sharedExport = await x.routes.get('/api/piline/global/export').fetch(new Request('http://local/api/piline/global/export?graphId=g-test-flow'));
    const sharedExportBody = await sharedExport.json();
    assert.equal(sharedExportBody.data.format, 'piline.workflow');

    const stateRes = await x.routes.get('/api/piline/state').fetch(new Request('http://local/api/piline/state'));
    const stateBody = await stateRes.json();
    assert.equal(stateRes.status, 200);
    assert.equal(stateBody.ok, true);
    assert.equal(stateBody.rev, x.service.currentRevision(), 'state GET carries the revision of its snapshot');
    assert.equal(typeof globalBody.rev, 'number', 'global state GET carries a revision');
    assert.equal(typeof sharedBody.rev, 'number', 'shared design state GET carries a revision');
    assert.equal(stateBody.data.tasks.length, 1);

    const t = stateBody.data.tasks[0];
    const n1 = t.nodes.find(n => n.displayId === '1');
    const actionRes = await x.routes.get('/api/piline/action').fetch(new Request('http://local/api/piline/action', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: 'main-1', type: 'task.complete', payload: { taskId: t.id, nodeId: n1.id } }),
    }));
    const actionBody = await actionRes.json();
    assert.equal(actionBody.ok, true);
    const gate = actionBody.data.tasks[0].nodes.find(n => n.displayId === '2');
    assert.equal(gate.status, 'blocked');
    assert.equal(gate.isReady, 0);

    const graph = stateBody.data.graphs[0];
    const exportRes = await x.routes.get('/api/piline/export').fetch(new Request(`http://local/api/piline/export?graphId=${graph.id}`));
    const exported = (await exportRes.json()).data;
    const importRes = await x.routes.get('/api/piline/import').fetch(new Request('http://local/api/piline/import', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workflow: exported }),
    }));
    const imported = await importRes.json();
    assert.equal(imported.ok, true);
    assert.ok(imported.data.graphs.some(g => g.key === 'dev-2'));
  } finally { done(x); }
});

test('runner clip assets: the shared manifest whitelist (six external clips incl. summit/meditate) is served with immutable caching, anything else is 404', async () => {
  const x = make();
  try {
    assert.equal(x.routes.has(RUNNER_ASSET_ROUTE_PREFIX), false, 'no prefix route: the host only accepts exact fetch routes');
    assert.deepEqual([...RUNNER_EXTERNAL_CLIP_NAMES], ['pant', 'cheer', 'wipe', 'drink', 'summit', 'meditate'], 'manifest covers four actions + two terminal loops');
    assert.deepEqual([...RUNNER_EXTERNAL_CLIP_FILES], RUNNER_EXTERNAL_CLIP_NAMES.map(runnerAssetFileName));
    const registered = [...x.routes.keys()].filter((path) => path.startsWith(RUNNER_ASSET_ROUTE_PREFIX)).sort();
    assert.deepEqual(registered, RUNNER_EXTERNAL_CLIP_NAMES.map(runnerAssetPath).sort(), 'exactly one exact route per external clip (run is inline)');
    assert.equal(registered.length, 6, 'six external clip routes registered');
    for (const name of RUNNER_EXTERNAL_CLIP_NAMES) {
      const file = runnerAssetFileName(name);
      const path = runnerAssetPath(name);
      const route = x.routes.get(path);
      assert.ok(route, `exact route for ${file}`);
      assert.deepEqual([...route.methods], ['GET', 'HEAD']);
      const hit = await route.fetch(new Request(`http://local${path}`));
      assert.equal(hit.status, 200, `${name}: served`);
      assert.match(hit.headers.get('content-type') || '', /^image\/svg\+xml/);
      assert.equal(hit.headers.get('cache-control'), 'public, max-age=31536000, immutable');
      const disk = readFileSync(new URL(`../../assets/runner/${file}`, import.meta.url));
      const served = new Uint8Array(await hit.arrayBuffer());
      assert.deepEqual([...served], [...disk], `${name}: served bytes equal the packaged asset`);
      const head = await route.fetch(new Request(`http://local${path}`, { method: 'HEAD' }));
      assert.equal(head.status, 200);
      assert.equal(await head.text(), '', 'HEAD carries headers only');
    }
    const route = x.routes.get(runnerAssetPath('pant'));
    assert.equal((await route.fetch(new Request(`http://local${runnerAssetPath('pant')}?v=1`))).status, 200, 'query string is ignored');
    /* 路径不做文件系统拼接：URL 规范化后剩下的那段必须恰好是白名单文件名，否则一律 404。 */
    /* 非白名单名字没有对应的精确路由（宿主直接 404）；即使有人拿已注册的 handler 处理别的 URL，也按白名单拒绝。 */
    for (const bad of ['ink-runner-run.svg', '../../package.json', '..%2F..%2Fpackage.json', 'index.js', 'ink-runner-PANT.svg', 'ink-runner-pant.svg/', '']) {
      assert.equal(x.routes.has(`${RUNNER_ASSET_ROUTE_PREFIX}${bad}`), false, `${bad} has no route`);
      const res = await route.fetch(new Request(`http://local${RUNNER_ASSET_ROUTE_PREFIX}${bad}`));
      assert.equal(res.status, 404, `${bad} must be 404`);
      assert.equal((await res.json()).ok, false);
    }
  } finally { done(x); }
});
