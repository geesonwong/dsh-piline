import { isReadonlyAction } from '../../shared/contracts';
import { cacheFor, normalizeState, adoptRevision, notify, announceChange } from './piline-store';

export type ActionResult<T = any> = { ok: true; data: T } | { ok: false; error: string; code?: string };

/** 带错误码保留的 fetch：非 ok 响应抛出携带 Host code 的 Error，供界面做本地化映射。 */
export async function call(path: string, options: any = {}): Promise<any> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: { accept: 'application/json', ...(options?.body ? { 'content-type': 'application/json' } : {}) },
    ...options,
  });
  let body: any = null;
  try { body = await response.json(); } catch { throw new Error(`HTTP ${response.status}`); }
  if (!body.ok) {
    const err: any = new Error(body.error?.message || `HTTP ${response.status}`);
    err.code = body.error?.code;
    throw err;
  }
  return body;
}

const actionPath = (scope: string) => scope === 'workspace' ? '/api/piline/action' : '/api/piline/global/action';
const post = (scope: string, type: string, payload: any, sessionId?: string) =>
  call(actionPath(scope), { method: 'POST', body: JSON.stringify({ type, payload, sessionId }) });
const failed = (e: any): ActionResult => ({ ok: false, error: e?.message || String(e), code: e?.code });

/** 只读动作通道：从不触碰 state 缓存、revision 或 BroadcastChannel。 */
export async function queryAction(scope: string, type: string, payload?: any, sessionId?: string): Promise<ActionResult> {
  try { return { ok: true, data: (await post(scope, type, payload, sessionId)).data }; } catch (e: any) { return failed(e); }
}

/** 写动作通道：成功后安装快照、采用 revision、通知同页与其它页签；只读动作走兜底分支。 */
export async function postAction(scope: string, type: string, payload?: any, sessionId?: string): Promise<ActionResult> {
  const target = scope === 'global' ? 'globalDesign' : scope;
  const readonly = isReadonlyAction(scope === 'global' ? 'global' : 'workspace', type, payload);
  try {
    const res = await post(scope, type, payload, sessionId);
    if (readonly) return { ok: true, data: res.data };
    const sid = target === 'workspace' ? sessionId : undefined;
    const c = cacheFor(target, sid);
    c.state = normalizeState(c.state, res.data, target);
    c.error = null;
    adoptRevision(res.rev);
    notify(target, sid);
    announceChange();
    return { ok: true, data: res.data };
  } catch (e: any) { return failed(e); }
}

/** Skill 目录/文件动作（绝不覆盖面板快照）。兼容 (scope,type,payload,sid) 与旧式 (type,payload,sid) 两种参数形态。 */
export async function skillAction(scopeOrType: string, typeOrPayload?: any, payloadOrSessionId?: any, maybeSessionId?: string): Promise<ActionResult> {
  const hasScope = scopeOrType === 'workspace' || scopeOrType === 'global';
  const scope = hasScope ? scopeOrType : 'workspace';
  const type = hasScope ? String(typeOrPayload || '') : scopeOrType;
  const payload = hasScope ? payloadOrSessionId : typeOrPayload;
  const sessionId = hasScope ? maybeSessionId : payloadOrSessionId;
  try {
    const res = await post(scope, type, payload, sessionId);
    if (!isReadonlyAction(scope, type, payload)) adoptRevision(res.rev);
    return { ok: true, data: res.data };
  } catch (e: any) { return failed(e); }
}

const CATALOG_TTL_MS = 30_000;
const EMPTY_CATALOG = { providers: [] as any[], skills: [] as any[] };
const catalogCache = new Map<string, { data: { providers: any[]; skills: any[] }; at: number }>();
const catalogInflight = new Map<string, Promise<{ providers: any[]; skills: any[] }>>();

/** Provider/模型目录：30s TTL + 并发去重；失败回空目录而不抛错。 */
export async function fetchCatalog(sessionId?: string, opts: { force?: boolean } = {}): Promise<{ providers: any[]; skills: any[] }> {
  const key = String(sessionId || ''), now = Date.now();
  if (!opts.force) {
    const hit = catalogCache.get(key);
    if (hit && now - hit.at < CATALOG_TTL_MS) return hit.data;
    const pending = catalogInflight.get(key);
    if (pending) return pending;
  }
  const req = call('/api/piline/catalog' + (key ? `?sessionId=${encodeURIComponent(key)}` : ''))
    .then(r => { const data = (r && r.data) || { providers: [], skills: [] }; catalogCache.set(key, { data, at: Date.now() }); return data; })
    .catch(() => EMPTY_CATALOG)
    .finally(() => { catalogInflight.delete(key); });
  catalogInflight.set(key, req);
  return req;
}
