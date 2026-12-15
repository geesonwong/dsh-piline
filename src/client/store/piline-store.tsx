import { useState, useEffect } from 'react';
import { call } from './api';
import { SCOPES, WS_TREE_CACHE, announceChange, cache, cacheFor, latestStateOf, latestWorkspaceSessionId, notify, normalizeState, subscribeStore, adoptRevision, sseState, getSseState, setChannelMessageHandler } from './store-core';

export { WS_TREE_CACHE, cacheFor, latestWorkspaceSessionId, latestStateOf, cachedWorkspaceStates } from './store-core';
export { sseState, getSseState, adoptRevision };
export { TAB_ID } from '../bridge/autoOpen';

const pathFor = (scope: string, sid?: string) => scope === 'workspace'
  ? '/api/piline/state' + (sid ? `?sessionId=${encodeURIComponent(sid)}` : '')
  : scope === 'global' ? '/api/piline/global' : '/api/piline/global/state';
let storeTick = 0;

export async function load(scope: string, sessionId?: string, opts: { silent?: boolean } = {}): Promise<void> {
  const c = cacheFor(scope, sessionId), token = (c.reqToken || 0) + 1; c.reqToken = token;
  if (!opts.silent) { c.loading = true; c.failed = false; notify(scope, sessionId); }
  try {
    const res = await call(pathFor(scope, sessionId));
    if (c.reqToken !== token) return;
    c.state = normalizeState(c.state, res.data, scope); c.error = null; c.failed = false;
  } catch (e: any) { if (c.reqToken !== token) return; c.error = e?.message || String(e); c.failed = true; }
  if (c.reqToken !== token) return;
  c.loading = false; notify(scope, sessionId);
}

export const refreshLoadedScopes = (): void => { for (const c of cache.values()) if (c.state) load(c.scope, c.sessionId, { silent: true }); };
setChannelMessageHandler(refreshLoadedScopes);

export function adoptState(scope: string, envelope: any, sessionId?: string): void {
  const c = cacheFor(scope, sessionId);
  c.state = normalizeState(c.state, envelope?.data, scope); c.error = null; c.failed = false;
  adoptRevision(envelope?.rev); notify(scope, sessionId); announceChange();
}

export function usePiline(scope: string, sessionId?: string) {
  const [, force] = useState(0);
  useEffect(() => { setChannelMessageHandler(refreshLoadedScopes); const un = subscribeStore(scope, () => force((x: number) => x + 1)); if (!cacheFor(scope, sessionId).state) load(scope, sessionId); return un; }, [scope, sessionId]);
  const c = cacheFor(scope, sessionId), failed = !c.state && (c.failed || c.error);
  return { state: c.state, error: failed ? c.error : null, loading: c.loading, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
}
export function useStoreTick(): number {
  const [tick, setTick] = useState(storeTick);
  useEffect(() => { setChannelMessageHandler(refreshLoadedScopes); const uns = SCOPES.map(s => subscribeStore(s, () => setTick(++storeTick))); return () => { uns.forEach(un => un()); }; }, []);
  return tick;
}
export const useTick = (ms: number): void => {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x: number) => x + 1), ms); return () => clearInterval(t); }, [ms]);
};
