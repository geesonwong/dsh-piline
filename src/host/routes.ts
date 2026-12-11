// Same-origin JSON routes used by the panel, plus one SSE push route. The
// Connection fetch registry is the authenticated Host surface for request/
// response data; the SSE route rides the webServer carrier (Node res stream)
// because the fetch registry buffers bodies and cannot stream a response.
// No credentials are accepted from the body.

import { PilineError } from './core/errors.js';
import { isReadonlyAction } from '../shared/contracts.js';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

function ok(data) {
  return Response.json({ ok: true, data }, { headers: JSON_HEADERS });
}

function fail(error) {
  const status = error instanceof PilineError ? error.status : 500;
  const code = error instanceof PilineError ? error.code : 'internal';
  const message = error instanceof Error ? error.message : String(error);
  return Response.json({ ok: false, error: { code, message } }, { status, headers: JSON_HEADERS });
}

async function readJson(request) {
  try { return await request.json(); } catch { throw new PilineError('request/json', 'Request body must be JSON.'); }
}

/* Write envelopes carry the post-commit revision so the writing page can skip
   the redundant refetch its own SSE frame would otherwise trigger. */
function writeOk(service, data) {
  const rev = service.noteChange();
  return Response.json({ ok: true, data, rev }, { headers: JSON_HEADERS });
}

export function registerRoutes(ctx, service) {
  const disposers = [];
  const register = options => { disposers.push(ctx.connection.fetch.register(options)); };
  try {
    registerRoutesInner(ctx, service, register, disposers);
  } catch (error) {
    // Re-entrant activation: unwind partial registrations so a retry (HMR,
    // repeated set_plugin) cannot collide with stale exact routes.
    for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
    throw error;
  }
  return () => { for (const dispose of disposers) { try { dispose(); } catch {} } };
}

function registerRoutesInner(ctx, service, register, disposers) {
  register({
    path: '/api/piline/state', methods: ['GET'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const sessionId = new URL(request.url).searchParams.get('sessionId') || undefined;
        return Response.json({ ok: true, data: service.state(sessionId) }, { headers: JSON_HEADERS });
      } catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/catalog', methods: ['GET'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const sessionId = new URL(request.url).searchParams.get('sessionId') || undefined;
        return Response.json({ ok: true, data: await service.catalog(sessionId) }, { headers: JSON_HEADERS });
      } catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/global/state', methods: ['GET'], requestBody: 'buffered',
    fetch: async () => {
      try { return Response.json({ ok: true, data: service.globalDesignState() }, { headers: JSON_HEADERS }); }
      catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/global/action', methods: ['POST'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const body = await readJson(request);
        const data = await service.globalAction(body);
        return isReadonlyAction('global', body?.type, body?.payload) ? ok(data) : writeOk(service, data);
      } catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/global/export', methods: ['GET'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const graphId = new URL(request.url).searchParams.get('graphId');
        return ok(service.exportGlobalWorkflow({ graphId }));
      } catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/global/import', methods: ['POST'], requestBody: 'buffered',
    fetch: async request => {
      try { return writeOk(service, service.importGlobalWorkflow(await readJson(request))); }
      catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/global', methods: ['GET'], requestBody: 'buffered',
    fetch: async () => {
      try { return ok(service.globalState()); }
      catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/action', methods: ['POST'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const body = await readJson(request);
        const data = await service.action(body);
        return isReadonlyAction('workspace', body?.type, body?.payload) ? ok(data) : writeOk(service, data);
      } catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/export', methods: ['GET'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const query = new URL(request.url).searchParams;
        const graphId = query.get('graphId');
        const sessionId = query.get('sessionId') || undefined;
        return ok(service.exportWorkflow({ graphId, sessionId }));
      } catch (error) { return fail(error); }
    },
  });
  register({
    path: '/api/piline/import', methods: ['POST'], requestBody: 'buffered',
    fetch: async request => {
      try {
        const body = await readJson(request);
        return writeOk(service, service.importWorkflow(body));
      } catch (error) { return fail(error); }
    },
  });

  /* Host -> Client push: one SSE stream per connected page. Every committed
     write bumps the revision and every stream forwards it; the client pulls
     state once per unseen revision. The heartbeat is a real data frame
     ({"t":"heartbeat","rev":N}) rather than a `: comment`, so the client can
     see liveness and run a watchdog; older clients drop it on the existing
     "rev is not a number" guard. Peer scope ends, socket closes, and plugin
     shutdown (service.close) all dispose the subscription and timer. */
  const webServer = ctx.get ? ctx.get('webServer') : undefined;
  if (webServer && typeof webServer.register === 'function') {
    disposers.push(webServer.register({
      kind: 'exact', path: '/api/piline/events/v2', auth: 'required',
      handler: (req, res, peer) => {
        if (req?.method && String(req.method).toUpperCase() !== 'GET') {
          res.writeHead(405, { ...JSON_HEADERS, allow: 'GET' });
          try { res.end(JSON.stringify({ ok: false, error: { code: 'method/not-allowed', message: 'GET required.' } })); } catch {}
          return;
        }
        if (peer?.signal?.aborted || service.closed) {
          try { res.end(); } catch {}
          return;
        }
        let closed = false;
        const pingMs = Number(process.env.PILINE_SSE_PING_MS) > 0 ? Number(process.env.PILINE_SSE_PING_MS) : 15000;
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-store',
          'connection': 'keep-alive',
          'x-accel-buffering': 'no',
        });
        const send = () => {
          if (closed) return;
          try { res.write(`data: ${JSON.stringify({ rev: service.currentRevision() })}\n\n`); } catch { cleanup(); }
        };
        const ping: any = setInterval(() => {
          if (closed) return;
          try { res.write(`data: ${JSON.stringify({ t: 'heartbeat', rev: service.currentRevision() })}\n\n`); } catch { cleanup(); }
        }, pingMs);
        if (typeof ping?.unref === 'function') ping.unref();
        const unsubscribe = service.subscribeChanges(send, cleanup);
        function cleanup() {
          if (closed) return;
          closed = true;
          clearInterval(ping);
          peer?.signal?.removeEventListener?.('abort', cleanup);
          res.off?.('close', cleanup);
          res.off?.('error', cleanup);
          unsubscribe();
          try { res.end(); } catch {}
        }
        peer?.signal?.addEventListener?.('abort', cleanup, { once: true });
        res.on('close', cleanup);
        res.on('error', cleanup);
        send();
      },
    }));
  } else {
    console.warn('[piline] ctx.webServer unavailable; /api/piline/events/v2 SSE push not registered (writes still work, clients fall back to write-response refresh)');
  }
}
