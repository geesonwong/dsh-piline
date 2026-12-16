import { isReadonlyAction } from '../../shared/contracts';
import { cacheFor, normalizeState, notify, announceChange, refreshLoadedScopesCore } from './store-core';
import { reportClientError } from './client-errors';
import type { ActionPayload } from '../../shared/action-contracts.js';

type ActionResult<T = any> = { ok: true; data: T } | { ok: false; error: string; code?: string };

export async function call(path: string, options: ActionPayload = {}): Promise<any> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: { accept: 'application/json', ...(options?.body ? { 'content-type': 'application/json' } : {}) },
    ...options,
  }); let body: any = null;
  try { body = await response.json(); } catch { throw new Error(`HTTP ${response.status}`); }
  if (!body.ok) { const err: any = new Error(body.error?.message || `HTTP ${response.status}`); err.code = body.error?.code; throw err; }
  return body;
}

const actionPath = (scope: string) => scope === 'workspace' ? '/api/piline/action' : '/api/piline/global/action';
const post = (scope: string, type: string, payload: any, sessionId?: string) => call(actionPath(scope), { method: 'POST', body: JSON.stringify({ type, payload, sessionId }) });
const failed = (e: any): ActionResult => { reportClientError(e, 'action'); return { ok: false, error: e?.message || String(e), code: e?.code }; };

/** 只读动作通道：从不触碰 state 缓存、revision 或 BroadcastChannel。 */
export async function queryAction(scope: string, type: string, payload?: ActionPayload, sessionId?: string): Promise<ActionResult> {
  try { return { ok: true, data: (await post(scope, type, payload, sessionId)).data }; } catch (e: any) { return failed(e); }
}

export async function postAction(scope: string, type: string, payload?: ActionPayload, sessionId?: string): Promise<ActionResult> {
  const target = scope === 'global' ? 'globalDesign' : scope;
  const readonly = isReadonlyAction(scope === 'global' ? 'global' : 'workspace', type, payload);
  try {
    const res = await post(scope, type, payload, sessionId); if (readonly) return { ok: true, data: res.data };
    const sid = target === 'workspace' ? sessionId : undefined, c = cacheFor(target, sid);
    const rev = typeof res.rev === 'number' ? res.rev : null;
    if (rev === null || c.rev === null || rev >= c.rev) {
      c.state = normalizeState(c.state, res.data, target);
      if (rev !== null) c.rev = rev;
    }
    c.error = null; notify(target, sid);
    if (rev !== null) {
      const scopes = scope === 'global' ? ['global', 'globalDesign'] : ['workspace'];
      /* 不抢先把 rev 写进 sseState.lastRev：同页其它已加载缓存（别的会话面板/global/globalDesign）也要刷新；本缓存靠 c.rev 去重。 */
      refreshLoadedScopesCore({ rev, scopes });
      announceChange({ rev, scopes });
    }
    return { ok: true, data: res.data };
  } catch (e: any) { return failed(e); }
}

export async function skillAction(scopeOrType: string, typeOrPayload?: any, payloadOrSessionId?: any, maybeSessionId?: string): Promise<ActionResult> {
  const hasScope = scopeOrType === 'workspace' || scopeOrType === 'global';
  const scope = hasScope ? scopeOrType : 'workspace', type = hasScope ? String(typeOrPayload || '') : scopeOrType;
  const payload = hasScope ? payloadOrSessionId : typeOrPayload, sessionId = hasScope ? maybeSessionId : payloadOrSessionId;
  try {
    const res = await post(scope, type, payload, sessionId);
    if (!isReadonlyAction(scope, type, payload) && typeof res.rev === 'number') {
      const scopes = scope === 'global' ? ['global', 'globalDesign'] : ['workspace'];
      refreshLoadedScopesCore({ rev: res.rev, scopes });
      announceChange({ rev: res.rev, scopes });
    }
    return { ok: true, data: res.data };
  } catch (e: any) { return failed(e); }
}

const CATALOG_TTL_MS = 30_000, EMPTY_CATALOG = { providers: [] as any[], skills: [] as any[] };
const catalogCache = new Map<string, { data: { providers: ActionPayload[]; skills: ActionPayload[] }; at: number }>();
const catalogInflight = new Map<string, Promise<{ providers: ActionPayload[]; skills: ActionPayload[] }>>();

export async function fetchCatalog(sessionId?: string, opts: { force?: boolean } = {}): Promise<{ providers: ActionPayload[]; skills: ActionPayload[] }> {
  const key = String(sessionId || ''), now = Date.now();
  if (!opts.force) {
    const hit = catalogCache.get(key); if (hit && now - hit.at < CATALOG_TTL_MS) return hit.data;
    const pending = catalogInflight.get(key); if (pending) return pending;
  }
  const req = call('/api/piline/catalog' + (key ? `?sessionId=${encodeURIComponent(key)}` : ''))
    .then(r => { const data = (r && r.data) || { providers: [], skills: [] }; catalogCache.set(key, { data, at: Date.now() }); return data; })
    .catch(() => EMPTY_CATALOG).finally(() => { catalogInflight.delete(key); }); catalogInflight.set(key, req);
  return req;
}
