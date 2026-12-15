/* PiLine 会话自动打开右侧栏的纯逻辑：mounted 快照 → 延迟 → 确认是 PiLine 会话 → openTabIn（有限重试）。 */
export const TAB_ID = 'piline.workspace';
export const TAB_KIND = 'pilineWorkspace';

export type AutoOpenState = {
  agentTree?: { flat?: Array<{ sessionId?: string | null; role?: string | null }> | null } | null;
  agentChats?: Array<{ sessionId?: string | null }> | null;
} | null | undefined;

export type AutoOpenSidebarRight = {
  mounted: { getSnapshot(): string | null | undefined; subscribe(listener: () => void): () => void };
  isExpanded(): boolean; active(): { kind?: string | null } | null | undefined; openTabIn(sessionId: string, tabKind: string): void;
};
export type ShouldAutoOpenInput = { mounted?: string | null; isExpanded?: boolean | null; activeKind?: string | null; wide?: boolean; tabKind?: string };
export type CreateAutoOpenSidebarOptions = {
  sidebarRight: AutoOpenSidebarRight; loadState: (sessionId: string) => Promise<AutoOpenState> | AutoOpenState;
  tabKind?: string; wideQuery: () => boolean; delayMs?: number; retryMs?: number; maxRetries?: number;
  setTimeoutFn?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeoutFn?: (id: ReturnType<typeof setTimeout>) => void;
};

export function isPilineSession(state: AutoOpenState, sessionId?: string | null): boolean {
  if (!state || typeof sessionId !== 'string' || !sessionId) return false;
  const flat = state.agentTree?.flat;
  if (Array.isArray(flat) && flat.some(n => !!n && n.sessionId === sessionId && ['L1', 'L2', 'solo'].includes(String(n.role)))) return true;
  return Array.isArray(state.agentChats) && state.agentChats.some(c => !!c && c.sessionId === sessionId);
}

export function shouldAutoOpen(input: ShouldAutoOpenInput): boolean {
  const { mounted, isExpanded, activeKind, wide } = input;
  if (!mounted || !wide) return false;
  return !isExpanded || activeKind !== (input.tabKind || TAB_KIND);
}

export function createAutoOpenSidebar(opts: CreateAutoOpenSidebarOptions): { observe(): void; dispose(): void } {
  const { sidebarRight, loadState, wideQuery } = opts;
  const tabKind = opts.tabKind || TAB_KIND;
  const delayMs = typeof opts.delayMs === 'number' ? opts.delayMs : 150;
  const retryMs = typeof opts.retryMs === 'number' ? opts.retryMs : 100;
  const maxRetries = Math.max(1, typeof opts.maxRetries === 'number' ? Math.floor(opts.maxRetries) : 20);
  const setTimeoutFn = opts.setTimeoutFn || ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimeoutFn = opts.clearTimeoutFn || ((id: ReturnType<typeof setTimeout>) => clearTimeout(id));
  const opened = new Set<string>();
  let observed = false, disposed = false, unsubscribe: (() => void) | null = null, lastMounted: string | null | undefined;
  let timer: ReturnType<typeof setTimeout> | null = null, pending: string | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null, retrySession: string | null = null, attempts = 0;
  const currentSession = (): string | null => { const raw = sidebarRight.mounted.getSnapshot(); return typeof raw === 'string' && raw ? raw : null; };
  const isOpen = (): boolean => sidebarRight.isExpanded() && sidebarRight.active()?.kind === tabKind;
  const cancelRetry = (): void => { if (retryTimer !== null) { clearTimeoutFn(retryTimer); retryTimer = null; } retrySession = null; };
  const cancelPending = (): void => { if (timer !== null) { clearTimeoutFn(timer); timer = null; } pending = null; cancelRetry(); };

  /* 面板未 adopt 时 openTabIn 静默空转，有限重试：每个 tick 先确认是否已打开，没打开再调一次。 */
  const attemptOpen = (sessionId: string): void => {
    if (disposed || retrySession !== sessionId) return;
    if (currentSession() !== sessionId) { cancelRetry(); return; }
    if (isOpen()) { opened.add(sessionId); cancelRetry(); return; }
    attempts += 1;
    try { sidebarRight.openTabIn(sessionId, tabKind); } catch { cancelRetry(); return; }
    if (attempts >= maxRetries) { cancelRetry(); return; }
    retryTimer = setTimeoutFn(() => { retryTimer = null; attemptOpen(sessionId); }, retryMs);
  };
  const openIfPiline = async (sessionId: string): Promise<void> => {
    try {
      if (disposed || !wideQuery()) return;
      const state = await loadState(sessionId);
      if (disposed || currentSession() !== sessionId) return;
      if (!isPilineSession(state, sessionId) || opened.has(sessionId)) return;
      if (!shouldAutoOpen({ mounted: sessionId, isExpanded: sidebarRight.isExpanded(), activeKind: sidebarRight.active()?.kind, wide: true, tabKind })) {
        if (isOpen()) opened.add(sessionId);
        return;
      }
      if (retrySession === sessionId) return;
      retrySession = sessionId; attempts = 0; attemptOpen(sessionId);
    } catch { /* ignore: 非 PiLine 工作区、布局未就绪或状态请求失败都静默放弃 */ }
  };
  const evaluate = (): void => {
    if (disposed) return;
    const sessionId = currentSession();
    if (sessionId === lastMounted) return;
    lastMounted = sessionId; cancelPending();
    if (!sessionId || opened.has(sessionId)) return;
    pending = sessionId;
    timer = setTimeoutFn(() => {
      timer = null;
      if (disposed || pending !== sessionId) return;
      pending = null; void openIfPiline(sessionId);
    }, delayMs);
  };
  const observe = (): void => {
    if (observed || disposed) return;
    observed = true; unsubscribe = sidebarRight.mounted.subscribe(evaluate); evaluate();
  };
  const dispose = (): void => {
    if (disposed) return;
    disposed = true; observed = false;
    if (unsubscribe) { try { unsubscribe(); } catch { /* ignore: 宿主退订失败不影响清理 */ } unsubscribe = null; }
    cancelPending();
  };
  return { observe, dispose };
}
