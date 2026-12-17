// Thin HTTP JSON + SSE routes over PilineService.
import { PilineError } from '../core/errors.js';
import { isReadonlyAction } from '../../shared/contracts.js';
import type { Row } from '../../shared/action-contracts.js';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const ok = (data: unknown) => Response.json({ ok: true, data }, { headers: JSON_HEADERS });
/* 状态 GET 必须带上与快照同一时刻的 rev：客户端据此丢弃“动作响应之后才返回的旧快照”，并识别加载期间漏掉的 SSE 帧。 */
const stateOk = (service: Row, build: () => unknown) => { const data = build(); return Response.json({ ok: true, data, rev: service.currentRevision() }, { headers: JSON_HEADERS }); };
const writeOk = (service: Row, data: unknown, scopes?: string[]) => Response.json({ ok: true, data, rev: service.noteChange(scopes) }, { headers: JSON_HEADERS });
const q = (req: Row, key: string) => new URL(req.url).searchParams.get(key) || undefined;
const fail = (error: unknown) => Response.json({ ok: false, error: { code: error instanceof PilineError ? error.code : 'internal', message: error instanceof Error ? error.message : String(error) } }, { status: error instanceof PilineError ? error.status : 500, headers: JSON_HEADERS });
const readJson = async (req: Row) => { try { return await req.json(); } catch { throw new PilineError('request/json', 'Request body must be JSON.'); } };

export function registerRoutes(ctx: Row, service: Row) {
  const disposers: Array<() => void> = [];
  const route = (path: string, method: string, handler: (req: Row) => Promise<unknown>) => disposers.push(ctx.connection.fetch.register({ path, methods: [method], requestBody: 'buffered', fetch: async (req: Row) => { try { return await handler(req); } catch (e) { return fail(e); } } }));
  const actionRoute = (path: string, scope: 'global' | 'workspace') => route(path, 'POST', async req => {
    const body = await readJson(req);
    /* T014 S3（ST-11）：客户端可随任意既有 action 顺带上报错误（body.clientErrors），不新增路由。 */
    if (Array.isArray(body?.clientErrors)) service.recordClientErrors(body.clientErrors);
    const data = await (scope === 'global' ? service.globalAction(body) : service.action(body));
    return isReadonlyAction(scope, body?.type, body?.payload) ? ok(data) : writeOk(service, data, scope === 'global' ? ['global', 'globalDesign'] : ['workspace']);
  });
  try {
    route('/api/piline/state', 'GET', async req => stateOk(service, () => service.state(q(req, 'sessionId'))));
    route('/api/piline/catalog', 'GET', async req => ok(await service.catalog(q(req, 'sessionId'))));
    route('/api/piline/global/state', 'GET', async () => stateOk(service, () => service.globalDesignState()));
    route('/api/piline/global', 'GET', async () => stateOk(service, () => service.globalState()));
    route('/api/piline/global/export', 'GET', async req => ok(service.exportGlobalWorkflow({ graphId: q(req, 'graphId') })));
    route('/api/piline/export', 'GET', async req => ok(service.exportWorkflow({ graphId: q(req, 'graphId'), sessionId: q(req, 'sessionId') })));
    route('/api/piline/global/import', 'POST', async req => writeOk(service, service.importGlobalWorkflow(await readJson(req)), ['global', 'globalDesign']));
    route('/api/piline/import', 'POST', async req => writeOk(service, service.importWorkflow(await readJson(req)), ['workspace']));
    actionRoute('/api/piline/global/action', 'global');
    actionRoute('/api/piline/action', 'workspace');
    const webServer = ctx.get?.('webServer');
    if (webServer?.register) {
      disposers.push(webServer.register({
        kind: 'exact', path: '/api/piline/events/v2', auth: 'required',
        handler: (req: Row, res: Row, peer: Row) => {
          const method = req?.method ? String(req.method).toUpperCase() : 'GET';
          if (method !== 'GET') { res.writeHead(405, { ...JSON_HEADERS, allow: 'GET' }); try { res.end(JSON.stringify({ ok: false, error: { code: 'method/not-allowed', message: 'GET required.' } })); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } return; }
          if (peer?.signal?.aborted || service.closed) { try { res.end(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } return; }
          let closed = false;
          const pingMs = Number(process.env.PILINE_SSE_PING_MS) > 0 ? Number(process.env.PILINE_SSE_PING_MS) : 15000;
          res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
          const emit = (payload: unknown) => { if (!closed) try { res.write(`data: ${JSON.stringify(payload)}\n\n`); } catch { cleanup(); } };
          const cleanup = () => { if (closed) return; closed = true; clearInterval(ping); peer?.signal?.removeEventListener?.('abort', cleanup); res.off?.('close', cleanup); res.off?.('error', cleanup); unsub(); try { res.end(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
          const send = (rev: number, meta?: { scopes?: string[] }) => emit({ rev, ...(meta?.scopes ? { scopes: meta.scopes } : {}) });
          const ping = setInterval(() => emit({ t: 'heartbeat', rev: service.currentRevision() }), pingMs);
          if (typeof (ping as { unref?: () => void })?.unref === 'function') (ping as { unref?: () => void }).unref?.();
          const unsub = service.subscribeChanges(send, cleanup);
          peer?.signal?.addEventListener?.('abort', cleanup, { once: true }); res.on('close', cleanup); res.on('error', cleanup);
          emit({ rev: service.currentRevision() });
        },
      }));
    } else console.warn('[piline] ctx.webServer unavailable; /api/piline/events/v2 SSE push not registered (writes still work, clients fall back to write-response refresh)');
  } catch (e) { for (const d of disposers.reverse()) { try { d(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } } throw e; }
  return () => { for (const d of disposers) { try { d(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } } };
}
