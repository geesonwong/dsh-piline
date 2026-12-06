import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../src/host/service.mjs';
import { registerRoutes } from '../src/host/routes.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-route-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const routes = new Map();
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws }] },
    connection: { fetch: { register: options => { routes.set(options.path, options); return () => routes.delete(options.path); } } },
  };
  const service = new PilineService(ctx, {});
  const dispose = registerRoutes(ctx, service);
  return { root, routes, service, dispose };
}
function done(x) { try { x.dispose(); } catch {} try { x.service.close(); } finally { rmSync(x.root, { recursive: true, force: true }); } }

test('GET state, POST action, export and import through the JSON routes', async () => {
  const x = make();
  try {
    const stateRes = await x.routes.get('/api/piline/state').fetch(new Request('http://local/api/piline/state'));
    const stateBody = await stateRes.json();
    assert.equal(stateRes.status, 200);
    assert.equal(stateBody.ok, true);
    assert.equal(stateBody.data.tasks.length, 1);

    const t = stateBody.data.tasks[0];
    const n1 = t.nodes.find(n => n.displayId === '1');
    const actionRes = await x.routes.get('/api/piline/action').fetch(new Request('http://local/api/piline/action', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'task.complete', payload: { taskId: t.id, nodeId: n1.id } }),
    }));
    const actionBody = await actionRes.json();
    assert.equal(actionBody.ok, true);
    assert.equal(actionBody.data.tasks[0].nodes.find(n => n.displayId === '2').isReady, 1);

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
