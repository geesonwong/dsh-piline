import { useState, useEffect } from 'react';
import { call } from './api';
import { sseState, getSseState, adoptRevision } from './sse';

export { sseState, getSseState, adoptRevision };

export const TAB_ID = 'piline.workspace';
export const SCOPES = ['workspace', 'global', 'globalDesign'] as const;

export interface ScopeCacheEntry {
  key: string; scope: string; sessionId?: string; state: any; error: string | null;
  loading: boolean; failed: boolean; reqToken: number; updatedAt: string | null;
}

/** LRU 上限缓存：get 提升为最近使用，set 超限淘汰最旧。 */
class BoundedMap<K, V> extends Map<K, V> {
  private readonly max: number;
  constructor(max: number) { super(); this.max = max; }
  override get(key: K): V | undefined {
    if (!super.has(key)) return undefined;
    const val = super.get(key)!;
    super.delete(key); super.set(key, val);
    return val;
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
let storeTick = 0;

const cacheKeyOf = (scope: string, sessionId?: string) => `${scope}::${scope === 'workspace' ? (sessionId || '') : ''}`;
const pathFor = (scope: string, sessionId?: string) =>
  scope === 'workspace' ? '/api/piline/state' + (sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '')
    : scope === 'global' ? '/api/piline/global' : '/api/piline/global/state';
const newest = (pred: (c: ScopeCacheEntry) => boolean) => {
  let best: ScopeCacheEntry | null = null;
  for (const c of cache.values()) if (pred(c) && (!best || (c.updatedAt || '') > (best.updatedAt || ''))) best = c;
  return best;
};
function ensureChannel() {
  if (channel || typeof BroadcastChannel === 'undefined') return;
  try { channel = new BroadcastChannel('piline:changed'); channel.onmessage = () => refreshLoadedScopes(); } catch { channel = null; }
}

export function cacheFor(scope: string, sessionId?: string): ScopeCacheEntry {
  const key = cacheKeyOf(scope, sessionId);
  let c = cache.get(key);
  if (!c) {
    c = { key, scope, sessionId: scope === 'workspace' ? sessionId : undefined, state: null, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null };
    cache.set(key, c);
  }
  return c;
}

export const latestWorkspaceSessionId = (): string | undefined => newest(c => c.scope === 'workspace' && !!c.sessionId)?.sessionId;
export const latestStateOf = (scope: string): any => newest(c => c.scope === scope && !!c.state)?.state ?? null;
export const cachedWorkspaceStates = (): any[] => [...cache.values()].filter(c => c.scope === 'workspace' && c.state).map(c => c.state);
export const subscribeStore = (scope: string, fn: () => void): () => void => {
  (listeners[scope] ||= new Set()).add(fn);
  ensureChannel();
  return () => { listeners[scope].delete(fn); };
};

export function notify(scope: string, sessionId?: string): void {
  cacheFor(scope, sessionId).updatedAt = new Date().toISOString();
  const bucket = listeners[scope];
  if (bucket) for (const fn of Array.from(bucket)) { try { fn(); } catch {} }
}
export const announceChange = (): void => { ensureChannel(); try { channel?.postMessage({ t: Date.now() }); } catch {} };

/** 缺数组字段时沿用上一次的值（首次为 []），绝不让 state 变成半张快照。 */
export function normalizeState(prev, incoming, scope) {
  const base = (prev && typeof prev === 'object') ? prev : {};
  const merged: any = { ...base, ...((incoming && typeof incoming === 'object') ? incoming : {}) };
  const missing = STATE_ARRAY_KEYS.filter(key => {
    if (Array.isArray(merged[key])) return false;
    merged[key] = Array.isArray(base[key]) ? base[key] : [];
    return true;
  });
  if (missing.length) { try { console.warn('[piline] state payload missing arrays:', scope, missing.join(',')); } catch {} }
  return merged;
}

export async function load(scope: string, sessionId?: string, opts: { silent?: boolean } = {}): Promise<void> {
  const c = cacheFor(scope, sessionId);
  const token = (c.reqToken || 0) + 1;
  c.reqToken = token;
  if (!opts.silent) { c.loading = true; c.failed = false; notify(scope, sessionId); }
  try {
    const res = await call(pathFor(scope, sessionId));
    if (c.reqToken !== token) return;
    c.state = normalizeState(c.state, res.data, scope);
    c.error = null; c.failed = false;
  } catch (e: any) {
    if (c.reqToken !== token) return;
    c.error = e?.message || String(e); c.failed = true;
  }
  if (c.reqToken !== token) return;
  c.loading = false;
  notify(scope, sessionId);
}

export const refreshLoadedScopes = (): void => { for (const c of cache.values()) if (c.state) load(c.scope, c.sessionId, { silent: true }); };

export function adoptState(scope: string, envelope: any, sessionId?: string): void {
  const c = cacheFor(scope, sessionId);
  c.state = normalizeState(c.state, envelope?.data, scope);
  c.error = null; c.failed = false;
  adoptRevision(envelope?.rev);
  notify(scope, sessionId);
  announceChange();
}

/** 订阅某个 scope 的快照；首次挂载自动加载，失败键返回 error 让错误面板出现。 */
export function usePiline(scope: string, sessionId?: string) {
  const [, force] = useState(0);
  useEffect(() => {
    ensureChannel();
    const un = subscribeStore(scope, () => force((x: number) => x + 1));
    if (!cacheFor(scope, sessionId).state) load(scope, sessionId);
    return un;
  }, [scope, sessionId]);
  const c = cacheFor(scope, sessionId);
  const failed = !c.state && (c.failed || c.error);
  return { state: c.state, error: failed ? c.error : null, loading: c.loading, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
}

/** 任一 scope 更新即递增的计数器，用于「数据已在他处更新」提示。 */
export function useStoreTick(): number {
  const [tick, setTick] = useState(storeTick);
  useEffect(() => {
    const bump = () => setTick(++storeTick);
    const uns = SCOPES.map(s => subscribeStore(s, bump));
    return () => { uns.forEach(un => un()); };
  }, []);
  return tick;
}

/** 每 ms 毫秒触发一次重渲染（相对时间「走秒」用）。 */
export const useTick = (ms: number): void => {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x: number) => x + 1), ms); return () => clearInterval(t); }, [ms]);
};
