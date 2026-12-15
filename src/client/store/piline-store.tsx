import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { call } from './api';
import { SCOPES, announceChange, cacheFor, notify, normalizeState, subscribeStore, adoptRevision, sseState, getSseState, setChannelMessageHandler, refreshLoadedScopesCore, setScopeLoader } from './store-core';
import type { ChangeFrame } from './store-core';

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

export const refreshLoadedScopes = (frame?: ChangeFrame | null): void => refreshLoadedScopesCore(frame);
setScopeLoader(load);
setChannelMessageHandler((payload: any) => refreshLoadedScopes(payload && typeof payload === 'object' ? payload : null));

export function adoptState(scope: string, envelope: any, sessionId?: string): void {
  const c = cacheFor(scope, sessionId);
  c.state = normalizeState(c.state, envelope?.data, scope); c.error = null; c.failed = false;
  if (typeof envelope?.rev === 'number') c.rev = envelope.rev;
  adoptRevision(envelope?.rev); notify(scope, sessionId); announceChange(typeof envelope?.rev === 'number' ? { rev: envelope.rev, scopes: [scope] } : undefined);
}

export function usePiline(scope: string, sessionId?: string) {
  const [, force] = useState(0);
  useEffect(() => { setChannelMessageHandler((payload: any) => refreshLoadedScopes(payload && typeof payload === 'object' ? payload : null)); const un = subscribeStore(scope, () => force((x: number) => x + 1)); if (!cacheFor(scope, sessionId).state) load(scope, sessionId); return un; }, [scope, sessionId]);
  const c = cacheFor(scope, sessionId), failed = !c.state && (c.failed || c.error);
  return { state: c.state, error: failed ? c.error : null, loading: c.loading, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
}
export function useStoreTick(): number {
  const [tick, setTick] = useState(storeTick);
  useEffect(() => { setChannelMessageHandler((payload: any) => refreshLoadedScopes(payload && typeof payload === 'object' ? payload : null)); const uns = SCOPES.map(s => subscribeStore(s, () => setTick(++storeTick))); return () => { uns.forEach(un => un()); }; }, []);
  return tick;
}
export const useTick = (ms: number): void => {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x: number) => x + 1), ms); return () => clearInterval(t); }, [ms]);
};

/** ST-09：外部 store（listeners Set）订阅的唯一骨架。 */
export function useStoreSync(store: { listeners: Set<() => void> }): void {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((x: number) => x + 1);
    store.listeners.add(fn);
    return () => { store.listeners.delete(fn); };
  }, [store]);
}

/** ST-08：元素尺寸观察的唯一实现（ResizeObserver + window resize 回退）。调用点只传 ref 与测量回调。 */
export function useResize<T extends Element>(
  ref: { current: T | null },
  apply: () => void,
  deps: readonly unknown[],
  targets?: (el: T) => Array<Element | null | undefined>,
): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const list = (targets ? targets(el) : [el]).filter(Boolean) as Element[];
    if (!list.length) return;
    apply();
    window.addEventListener('resize', apply);
    if (typeof ResizeObserver === 'undefined') return () => window.removeEventListener('resize', apply);
    const ro = new ResizeObserver(apply);
    for (const node of list) ro.observe(node);
    return () => { ro.disconnect(); window.removeEventListener('resize', apply); };
  }, deps);
}

/** ST-07：点外关闭的唯一实现（pointerdown/mousedown/focusin 由调用方按原语义指定）。 */
export function useOutsideClose(
  ref: { current: Node | null } | null,
  onOutside: (e: Event) => void,
  opts: { active?: boolean; event?: string; capture?: boolean; ignore?: (t: EventTarget | null) => boolean } = {},
): void {
  const { active = true, event = 'mousedown', capture = false, ignore } = opts;
  const handler = useRef(onOutside);
  handler.current = onOutside;
  useEffect(() => {
    if (!active) return;
    const on = (e: Event) => {
      const t = e.target;
      if (ignore ? ignore(t) : ref?.current?.contains(t as Node)) return;
      handler.current(e);
    };
    document.addEventListener(event, on, capture);
    return () => document.removeEventListener(event, on, capture);
  }, [active, event, capture]);
}
