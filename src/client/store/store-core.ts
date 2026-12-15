// Store low-level primitives: scope cache, notify/broadcast, state normalize, SSE revision state.
// 破环（T014 S1）：从 piline-store.tsx / sse.tsx 下沉，供 api / piline-store / sse 单向依赖，本模块无向上 import。
export const SCOPES = ['workspace', 'global', 'globalDesign'] as const;
export type ScopeCacheEntry = { key: string; scope: string; sessionId?: string; state: any; error: string | null; loading: boolean; failed: boolean; reqToken: number; updatedAt: string | null; rev: number | null };

/* 变更帧：rev 必为数字；scopes 缺省 = 全量（旧宿主兼容回退）。 */
export type ChangeFrame = { rev: number; scopes?: string[] };

export class BoundedMap<K, V> extends Map<K, V> {
  readonly max: number;
  constructor(max: number) { super(); this.max = max; }
  override get(key: K): V | undefined {
    if (!super.has(key)) return undefined;
    const val = super.get(key)!; super.delete(key); super.set(key, val); return val;
  }
  override set(key: K, value: V): this {
    if (super.has(key)) super.delete(key);
    else if (this.size >= this.max) { const oldest = this.keys().next().value; if (oldest !== undefined) super.delete(oldest); }
    return super.set(key, value);
  }
}

export const WS_TREE_CACHE = new BoundedMap<string, any>(50);
export const cache = new Map<string, ScopeCacheEntry>();
const listeners: Record<string, Set<() => void>> = Object.fromEntries(SCOPES.map(s => [s, new Set<() => void>()]));
const STATE_ARRAY_KEYS = ['tasks', 'agents', 'graphs', 'instances', 'workflows', 'taskColumns', 'skills', 'members'];
let channel: BroadcastChannel | null = null;
let channelMessageHandler: ((payload: any) => void) | null = null;

/* 通道消息的响应（刷新已加载 scope）由上层注册，核心层不反向依赖。 */
export const setChannelMessageHandler = (fn: ((payload: any) => void) | null): void => { channelMessageHandler = fn; };
export const ensureChannel = () => {
  if (channel || typeof BroadcastChannel === 'undefined') return;
  try { channel = new BroadcastChannel('piline:changed'); channel.onmessage = (ev: MessageEvent) => channelMessageHandler?.(ev?.data ?? null); } catch { channel = null; }
};

export const newest = (pred: (c: ScopeCacheEntry) => boolean) => {
  let best: ScopeCacheEntry | null = null;
  for (const c of cache.values()) if (pred(c) && (!best || (c.updatedAt || '') > (best.updatedAt || ''))) best = c;
  return best;
};

export function cacheFor(scope: string, sessionId?: string): ScopeCacheEntry {
  const key = `${scope}::${scope === 'workspace' ? (sessionId || '') : ''}`;
  let c = cache.get(key);
  if (!c) { c = { key, scope, sessionId: scope === 'workspace' ? sessionId : undefined, state: null, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null, rev: null }; cache.set(key, c); }
  return c;
}

export const latestWorkspaceSessionId = (): string | undefined => newest(c => c.scope === 'workspace' && !!c.sessionId)?.sessionId;
export const latestStateOf = (scope: string): any => newest(c => c.scope === scope && !!c.state)?.state ?? null;
export const cachedWorkspaceStates = (): any[] => [...cache.values()].filter(c => c.scope === 'workspace' && c.state).map(c => c.state);
export const subscribeStore = (scope: string, fn: () => void): () => void => { (listeners[scope] ||= new Set()).add(fn); ensureChannel(); return () => { listeners[scope].delete(fn); }; };

export function notify(scope: string, sessionId?: string): void {
  cacheFor(scope, sessionId).updatedAt = new Date().toISOString();
  const bucket = listeners[scope];
  if (bucket) for (const fn of Array.from(bucket)) { try { fn(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
}
export const announceChange = (meta?: ChangeFrame): void => { ensureChannel(); try { channel?.postMessage({ t: Date.now(), ...(meta || {}) }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };

/* C1（ST-08/09）：按变更帧挑要刷新的 scope——帧带 scopes 只刷受影响项；同 rev 去重（每 scope 记 rev）。无帧 = 全量（兼容回退）。 */
type ScopeLoader = (scope: string, sessionId?: string, opts?: { silent?: boolean }) => Promise<void>;
let scopeLoader: ScopeLoader | null = null;
export const setScopeLoader = (fn: ScopeLoader | null): void => { scopeLoader = fn; };
export function refreshLoadedScopesCore(frame?: ChangeFrame | null): void {
  if (!scopeLoader) return;
  for (const c of selectRefreshTargets([...cache.values()], frame || null)) {
    if (typeof frame?.rev === 'number') c.rev = frame.rev;
    void scopeLoader(c.scope, c.sessionId, { silent: true });
  }
}
export function selectRefreshTargets(entries: ScopeCacheEntry[], frame?: ChangeFrame | null): ScopeCacheEntry[] {
  let out = entries.filter(c => c.state);
  if (frame?.scopes?.length) out = out.filter(c => frame.scopes!.includes(c.scope));
  if (typeof frame?.rev === 'number') out = out.filter(c => (c.rev ?? 0) < frame.rev!);
  return out;
}

export function normalizeState(prev: any, incoming: any, scope: any) {
  const base = (prev && typeof prev === 'object') ? prev : {}, merged: any = { ...base, ...((incoming && typeof incoming === 'object') ? incoming : {}) };
  const missing = STATE_ARRAY_KEYS.filter(key => { if (Array.isArray(merged[key])) return false; merged[key] = Array.isArray(base[key]) ? base[key] : []; return true; });
  if (missing.length) { try { console.warn('[piline] state payload missing arrays:', scope, missing.join(',')); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
  return merged;
}

/* SSE 版本状态（从 sse.tsx 下沉，供 api/piline-store/sse 共用）。 */
export const sseState = { opens: 0, errors: 0, lastRev: null as number | null, phase: 'idle', lastEventAt: null as number | null, reconnects: 0, lastRebuildAt: 0 };
export const getSseState = () => sseState;
export const adoptRevision = (rev: any): void => { if (typeof rev === 'number' && (sseState.lastRev === null || rev > sseState.lastRev)) sseState.lastRev = rev; };
