// Thin HTTP JSON + SSE routes over PilineService.

import { PilineError } from '../core/errors.js';
import { isReadonlyAction } from '../../shared/contracts.js';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const ok = (data: any) => Response.json({ ok: true, data }, { headers: JSON_HEADERS });
const writeOk = (service: any, data: any) => Response.json({ ok: true, data, rev: service.noteChange() }, { headers: JSON_HEADERS });

function fail(error: any) {
  const status = error instanceof PilineError ? error.status : 500;
  const code = error instanceof PilineError ? error.code : 'internal';
  const message = error instanceof Error ? error.message : String(error);
  return Response.json({ ok: false, error: { code, message } }, { status, headers: JSON_HEADERS });
}

async function readJson(request: any) {
  try { return await request.json(); } catch { throw new PilineError('request/json', 'Request body must be JSON.'); }
}

export function registerRoutes(ctx: any, service: any) {
  const disposers: Array<() => void> = [];
  const register = (options: any) => { disposers.push(ctx.connection.fetch.register(options)); };
  const route = (path: string, method: string, handler: (req: any) => Promise<any>) => {
    register({
      path, methods: [method], requestBody: 'buffered',
      fetch: async (req: any) => { try { return await handler(req); } catch (e) { return fail(e); } },
    });
  };
  const q = (req: any, key: string) => new URL(req.url).searchParams.get(key) || undefined;

  try {
    route('/api/piline/state', 'GET', async req => ok(service.state(q(req, 'sessionId'))));
    route('/api/piline/catalog', 'GET', async req => ok(await service.catalog(q(req, 'sessionId'))));
    route('/api/piline/global/state', 'GET', async () => ok(service.globalDesignState()));
    route('/api/piline/global', 'GET', async () => ok(service.globalState()));
    route('/api/piline/global/export', 'GET', async req => ok(service.exportGlobalWorkflow({ graphId: q(req, 'graphId') })));
    route('/api/piline/export', 'GET', async req => ok(service.exportWorkflow({ graphId: q(req, 'graphId'), sessionId: q(req, 'sessionId') })));
    route('/api/piline/global/import', 'POST', async req => writeOk(service, service.importGlobalWorkflow(await readJson(req))));
    route('/api/piline/import', 'POST', async req => writeOk(service, service.importWorkflow(await readJson(req))));
    route('/api/piline/global/action', 'POST', async req => {
      const body = await readJson(req);
      const data = await service.globalAction(body);
      return isReadonlyAction('global', body?.type, body?.payload) ? ok(data) : writeOk(service, data);
    });
    route('/api/piline/action', 'POST', async req => {
      const body = await readJson(req);
      const data = await service.action(body);
      return isReadonlyAction('workspace', body?.type, body?.payload) ? ok(data) : writeOk(service, data);
    });

    const webServer = ctx.get ? ctx.get('webServer') : undefined;
    if (webServer && typeof webServer.register === 'function') {
      disposers.push(webServer.register({
        kind: 'exact', path: '/api/piline/events/v2', auth: 'required',
        handler: (req: any, res: any, peer: any) => {
          if (req?.method && String(req.method).toUpperCase() !== 'GET') {
            res.writeHead(405, { ...JSON_HEADERS, allow: 'GET' });
            try { res.end(JSON.stringify({ ok: false, error: { code: 'method/not-allowed', message: 'GET required.' } })); } catch {}
            return;
          }
          if (peer?.signal?.aborted || service.closed) { try { res.end(); } catch {} return; }
          let closed = false;
          const pingMs = Number(process.env.PILINE_SSE_PING_MS) > 0 ? Number(process.env.PILINE_SSE_PING_MS) : 15000;
          res.writeHead(200, {
            'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store',
            'connection': 'keep-alive', 'x-accel-buffering': 'no',
          });
          const send = () => { if (!closed) try { res.write(`data: ${JSON.stringify({ rev: service.currentRevision() })}\n\n`); } catch { cleanup(); } };
          const ping: any = setInterval(() => {
            if (!closed) try { res.write(`data: ${JSON.stringify({ t: 'heartbeat', rev: service.currentRevision() })}\n\n`); } catch { cleanup(); }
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
  } catch (error) {
    for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
    throw error;
  }
  return () => { for (const dispose of disposers) { try { dispose(); } catch {} } };
}
