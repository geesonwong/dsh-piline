// Same-origin JSON routes used by the panel. The Connection fetch registry is
// the authenticated Host surface; no credentials are accepted from the body.

import { PilineError } from './service.mjs';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

function fail(error) {
  const status = error instanceof PilineError ? error.status : 500;
  const code = error instanceof PilineError ? error.code : 'internal';
  const message = error instanceof Error ? error.message : String(error);
  return Response.json({ ok: false, error: { code, message } }, { status, headers: JSON_HEADERS });
}

async function readJson(request) {
  try { return await request.json(); } catch { throw new PilineError('request/json', 'Request body must be JSON.'); }
}

export function registerRoutes(ctx, service) {
  const disposers = [];
  const register = options => { disposers.push(ctx.connection.fetch.register(options)); };
  register({
    path: '/api/piline/state', methods: ['GET'], requestBody: 'buffered',
    fetch: async () => {
      try { return Response.json({ ok: true, data: service.state() }, { headers: JSON_HEADERS }); }
      catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/action', methods: ['POST'], requestBody: 'buffered',
    fetch: async request => {
      try { return Response.json({ ok: true, data: service.action(await readJson(request)) }, { headers: JSON_HEADERS }); }
      catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/export', methods: ['GET'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const graphId = new URL(request.url).searchParams.get('graphId');
        return Response.json({ ok: true, data: service.exportWorkflow({ graphId }) }, { headers: JSON_HEADERS });
      } catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/import', methods: ['POST'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const body = await readJson(request);
        return Response.json({ ok: true, data: service.importWorkflow(body) }, { headers: JSON_HEADERS });
      } catch (error) { return fail(error); }
    },
  });
  return () => { for (const dispose of disposers) { try { dispose(); } catch {} } };
}
