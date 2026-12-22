/* 无会话拒绝守卫（TD-T019-04 / 契约 C-13；依据 AGENTS §5-R3 防串库，落点经 L1 2026-12-22 批准在 routes.ts HTTP 入口）：
   工作区 action 不带 sessionId（缺省 / 空串）必须被拒为 workspace/unresolved，
   不返回任何工作区数据、不推 rev；global action 不受本判断约束；带合法 sessionId 照常。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { registerRoutes } from '../../lib/host/routes.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-sessionless-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const routes = new Map();
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    connection: { fetch: { register: options => { routes.set(options.path, options); return () => routes.delete(options.path); } } },
    get() { return undefined; },
  };
  const service = newTestService(ctx, {}, {});
  const dispose = registerRoutes(ctx, service);
  const post = async (path, body) => {
    const res = await routes.get(path).fetch({ json: async () => body, url: `http://x${path}` });
    const payload = res && typeof res.json === 'function' ? await res.json() : res;
    return { res, payload };
  };
  return { root, routes, service, dispose, post };
}
function done(x) { try { x.dispose(); } catch {} try { x.service.close(); } finally { rmSync(x.root, { recursive: true, force: true }); } }

test('C-13 守卫：工作区 action 不带 sessionId 被拒为 workspace/unresolved，响应无工作区数据', async () => {
  const x = make(); try {
    const r1 = await x.post('/api/piline/action', { type: "task.columns.get", payload: {} });
    assert.ok(r1.payload?.error || r1.payload?.__err, `应返回错误形态，实际：${JSON.stringify(r1.payload).slice(0, 200)}`);
    const err = r1.payload?.error || r1.payload?.__err;
    assert.equal(err.code, 'workspace/unresolved');
    assert.equal(r1.payload.data, undefined, '不得携带工作区数据字段');
    const r2 = await x.post('/api/piline/action', { sessionId: '', type: 'task.list', payload: {} });
    const err2 = r2.payload?.error || r2.payload?.__err;
    assert.equal(err2.code, 'workspace/unresolved', '空串 sessionId 同样被拒');
  } finally { done(x); }
});

test('C-13 对照：global action 不带 sessionId 不受影响；带合法 sessionId 的工作区 action 照常', async () => {
  const x = make(); try {
    const g = await x.post('/api/piline/global/action', { type: 'skills.stats', payload: {} });
    assert.equal((g.payload?.error || g.payload?.__err)?.code, undefined, `global action 不受无会话判断影响：${JSON.stringify(g.payload).slice(0, 200)}`);
    const okCall = await x.post('/api/piline/action', { sessionId: 'main-1', type: 'task.columns.get', payload: {} });
    assert.equal((okCall.payload?.error || okCall.payload?.__err)?.code, undefined, `带合法会话号应照常：${JSON.stringify(okCall.payload).slice(0, 200)}`);
    assert.ok(Array.isArray(okCall.payload?.data?.tasks ?? okCall.payload?.data), '返回工作区数据');
  } finally { done(x); }
});
