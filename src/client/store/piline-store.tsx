import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { call } from './api';
import { SCOPES, announceChange, cacheFor, notify, normalizeState, subscribeStore, adoptRevision, sseState, getSseState, setChannelMessageHandler, refreshLoadedScopesCore, setScopeLoader } from './store-core';
import type { ChangeFrame } from './store-core';

export { WS_TREE_CACHE, cacheFor, latestWorkspaceSessionId, latestStateOf, cachedWorkspaceStates } from './store-core';
export { sseState, getSseState, adoptRevision };
export { TAB_ID } from '../bridge/autoOpen';

const pathFor = (scope: string, sid?: string) => scope === 'workspace'
  ? '/api/piline/state' + (sid ? `?sessionId=${encodeURIComponent(sid)}` : '')
  : scope === 'global' ? '/api/piline/global' : '/api/piline/global/state'; let storeTick = 0;

export async function load(scope: string, sessionId?: string, opts: { silent?: boolean } = {}): Promise<void> {
  const c = cacheFor(scope, sessionId), token = (c.reqToken || 0) + 1; c.reqToken = token;
  if (!opts.silent) { c.loading = true; c.failed = false; notify(scope, sessionId); }
  let catchUp = false;
  try {
    const res = await call(pathFor(scope, sessionId)); if (c.reqToken !== token) return;
    const serverRev = typeof res.rev === 'number' ? res.rev : null;
    /* 快照带 rev：旧于本缓存已应用状态的快照（如动作响应之后才回来的静默刷新）直接丢弃，不能覆盖新数据。 */
    if (serverRev === null || c.rev === null || serverRev >= c.rev) {
      c.state = normalizeState(c.state, res.data, scope);
      if (serverRev !== null) c.rev = serverRev;
    }
    c.error = null; c.failed = false;
    if (serverRev !== null) {
      adoptRevision(serverRev);
      /* 加载期间 SSE 已到的更高 rev 帧可能因为当时 c.state 为空被跳过：补一次刷新追平，避免初始加载永远停在旧快照。 */
      catchUp = sseState.lastRev !== null && c.rev !== null && sseState.lastRev > c.rev;
    }
  } catch (e: any) { if (c.reqToken !== token) return; c.error = e?.message || String(e); c.failed = true; }
  if (c.reqToken !== token) return; c.loading = false; notify(scope, sessionId);
  if (catchUp) void load(scope, sessionId, { silent: true });
}

export const refreshLoadedScopes = (frame?: ChangeFrame | null): void => refreshLoadedScopesCore(frame);
setScopeLoader(load);
setChannelMessageHandler((payload: any) => refreshLoadedScopes(payload && typeof payload === 'object' ? payload : null));

export function adoptState(scope: string, envelope: any, sessionId?: string): void {
  const c = cacheFor(scope, sessionId), rev = typeof envelope?.rev === 'number' ? envelope.rev : null;
  if (rev === null || c.rev === null || rev >= c.rev) {
    c.state = normalizeState(c.state, envelope?.data, scope);
    if (rev !== null) c.rev = rev;
  }
  c.error = null; c.failed = false; notify(scope, sessionId);
  if (rev !== null) {
    /* 不抢先推进 sseState.lastRev：同 rev 的 SSE 帧还要负责刷新本页其它已加载 scope；目标 scope 靠 c.rev 去重。 */
    refreshLoadedScopes({ rev, scopes: [scope] });
    announceChange({ rev, scopes: [scope] });
  }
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
  useEffect(() => { const t = setInterval(() => set((x: number) => x + 1), ms); return () => clearInterval(t); }, [ms]); };

/** ST-09：外部 store（listeners Set）订阅的唯一骨架。 */
export function useStoreSync(store: { listeners: Set<() => void> }): void {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((x: number) => x + 1); store.listeners.add(fn);
    return () => { store.listeners.delete(fn); }; }, [store]);
}

/** ST-08：元素尺寸观察的唯一实现（ResizeObserver + window resize 回退）。调用点只传 ref 与测量回调。 */
export function useResize<T extends Element>(
  ref: { current: T | null },
  apply: () => void,
  deps: readonly unknown[],
  targets?: (el: T) => Array<Element | null | undefined>,
): void {
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const list = (targets ? targets(el) : [el]).filter(Boolean) as Element[]; if (!list.length) return;
    apply(); window.addEventListener('resize', apply);
    if (typeof ResizeObserver === 'undefined') return () => window.removeEventListener('resize', apply);
    const ro = new ResizeObserver(apply); for (const node of list) ro.observe(node);
    return () => { ro.disconnect(); window.removeEventListener('resize', apply); }; }, deps);
}

/** v0.5 调整 15：元素是否在视口内（IntersectionObserver 的唯一实现，不在别处再写一份）。
    没有 IntersectionObserver 时恒为 true（按可见处理）；返回 [ref, inView]，ref 挂到要观察的元素上。 */
export function useInViewport<T extends Element>(): [{ current: T | null }, boolean] {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(true);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return; }
    const io = new IntersectionObserver((entries) => { for (const entry of entries) setInView(entry.isIntersecting); }, { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView];
}

/** 减少动态效果：查询与订阅的唯一共享实现（NodeTrack / RunnerClip 共用，不在别处再写 matchMedia）。 */
export const prefersReducedMotion = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(prefersReducedMotion);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);
  return reduce;
}

/** ST-07：点外关闭的唯一实现（pointerdown/mousedown/focusin 由调用方按原语义指定；escape / resize 为 T023 新增的默认关闭能力）。 */
export function useOutsideClose(
  ref: { current: Node | null } | null,
  onOutside: (e: Event) => void,
  opts: { active?: boolean; event?: string; capture?: boolean; ignore?: (t: EventTarget | null) => boolean; escape?: boolean; resize?: boolean } = {},
): void {
  const { active = true, event = 'mousedown', capture = false, ignore, escape = false, resize = false } = opts; const handler = useRef(onOutside);
  handler.current = onOutside;
  useEffect(() => {
    if (!active) return;
    const on = (e: Event) => {
      const t = e.target; if (ignore ? ignore(t) : ref?.current?.contains(t as Node)) return;
      handler.current(e); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handler.current(e); };
    const onResize = () => handler.current(new Event('resize'));
    document.addEventListener(event, on, capture);
    if (escape) document.addEventListener('keydown', onKey);
    if (resize) window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener(event, on, capture);
      if (escape) document.removeEventListener('keydown', onKey);
      if (resize) window.removeEventListener('resize', onResize);
    };
  }, [active, event, capture, escape, resize]);
}
