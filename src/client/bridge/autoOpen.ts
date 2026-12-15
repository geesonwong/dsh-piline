/* 派生会话自动打开 PiLine 侧栏的纯逻辑（无 React / DOM 依赖，可由构建单独产出供单测导入）。
   宿主 DSH 的 sidebarRight 与官方 dsh-timeline 同源：mounted 快照 → 延迟等布局就绪 →
   取状态确认是 PiLine 的 L1/L2 会话 → openTabIn。 */

export const TAB_ID = 'piline.workspace';

export type AutoOpenState = {
  agentTree?: {
    flat?: Array<{ sessionId?: string | null; role?: string | null }> | null;
  } | null;
} | null | undefined;

export type AutoOpenSidebarRight = {
  mounted: {
    getSnapshot(): string | null | undefined;
    subscribe(listener: () => void): () => void;
  };
  isExpanded(): boolean;
  active(): { kind?: string | null } | null | undefined;
  openTabIn(sessionId: string, tabId: string): void;
};

export type ShouldAutoOpenInput = {
  mounted?: string | null;
  isExpanded?: boolean | null;
  activeKind?: string | null;
  wide?: boolean;
  tabId?: string;
};

export type CreateAutoOpenSidebarOptions = {
  sidebarRight: AutoOpenSidebarRight;
  loadState: (sessionId: string) => Promise<AutoOpenState> | AutoOpenState;
  tabId?: string;
  wideQuery: () => boolean;
  delayMs?: number;
  setTimeoutFn?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeoutFn?: (id: ReturnType<typeof setTimeout>) => void;
};

const DEFAULT_DELAY_MS = 150;

export function isPilineSession(state: AutoOpenState, sessionId?: string | null): boolean {
  if (!state || typeof sessionId !== 'string' || !sessionId) return false;
  const flat = state.agentTree?.flat;
  if (!Array.isArray(flat)) return false;
  return flat.some(node => !!node && node.sessionId === sessionId && (node.role === 'L1' || node.role === 'L2'));
}

export function shouldAutoOpen(input: ShouldAutoOpenInput): boolean {
  const { mounted, isExpanded, activeKind, wide } = input;
  if (!mounted || !wide) return false;
  return !isExpanded || activeKind !== (input.tabId || TAB_ID);
}

export function createAutoOpenSidebar(opts: CreateAutoOpenSidebarOptions): { observe(): void; dispose(): void } {
  const { sidebarRight, loadState, wideQuery } = opts;
  const tabId = opts.tabId || TAB_ID;
  const delayMs = typeof opts.delayMs === 'number' ? opts.delayMs : DEFAULT_DELAY_MS;
  const setTimeoutFn = opts.setTimeoutFn || ((fn, ms) => setTimeout(fn, ms));
  const clearTimeoutFn = opts.clearTimeoutFn || ((id) => clearTimeout(id));

  const opened = new Set<string>();
  let observed = false;
  let disposed = false;
  let unsubscribe: (() => void) | null = null;
  let lastMounted: string | null | undefined;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingSession: string | null = null;

  const currentSession = (): string | null => {
    const raw = sidebarRight.mounted.getSnapshot();
    return typeof raw === 'string' && raw ? raw : null;
  };

  const cancelPending = (): void => {
    if (timer !== null) { clearTimeoutFn(timer); timer = null; }
    pendingSession = null;
  };

  const openIfPiline = async (sessionId: string): Promise<void> => {
    try {
      if (disposed || !wideQuery()) return;
      const state = await loadState(sessionId);
      if (disposed || currentSession() !== sessionId) return;
      if (!isPilineSession(state, sessionId) || opened.has(sessionId)) return;
      if (!shouldAutoOpen({
        mounted: sessionId,
        isExpanded: sidebarRight.isExpanded(),
        activeKind: sidebarRight.active()?.kind,
        wide: true,
        tabId,
      })) return;
      opened.add(sessionId);
      sidebarRight.openTabIn(sessionId, tabId);
    } catch {
      // 非 PiLine 工作区、宿主布局未就绪或状态请求失败：静默放弃，不影响当前会话。
    }
  };

  const evaluate = (): void => {
    if (disposed) return;
    const sessionId = currentSession();
    if (sessionId === lastMounted) return;
    lastMounted = sessionId;
    cancelPending();
    if (!sessionId || opened.has(sessionId)) return;
    pendingSession = sessionId;
    timer = setTimeoutFn(() => {
      timer = null;
      if (disposed || pendingSession !== sessionId) return;
      pendingSession = null;
      void openIfPiline(sessionId);
    }, delayMs);
  };

  const observe = (): void => {
    if (observed || disposed) return;
    observed = true;
    unsubscribe = sidebarRight.mounted.subscribe(evaluate);
    evaluate();
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    observed = false;
    if (unsubscribe) { try { unsubscribe(); } catch { /* ignore */ } unsubscribe = null; }
    cancelPending();
  };

  return { observe, dispose };
}
