/* PiLine 会话（任务派生的 L1/L2，以及 v29 Agent 直接对话 solo）自动打开 PiLine 侧栏的纯逻辑（无 React / DOM 依赖，可由构建单独产出供单测导入）。
   宿主 DSH 的 sidebarRight 与官方 dsh-timeline 同源：mounted 快照 → 延迟等布局就绪 →
   取状态确认是 PiLine 的会话（L1/L2/solo）→ openTabIn。宿主未 adopt 时 openTabIn 静默空转，所以打开动作是有限重试。 */
/* 标签类型的 id 与 kind 是宿主里两个不同的标识符，切勿混用：
   id 用于 sidebarRightTabs.register({ id }) 与 slots.register({ key })； kind 用于 sidebarRight.openTabIn(sessionId, kind) 与 sidebarRight.active()?.kind。 */
export const TAB_ID = 'piline.workspace';
export const TAB_KIND = 'pilineWorkspace';

export type AutoOpenState = { agentTree?: { flat?: Array<{ sessionId?: string | null; role?: string | null }> | null } | null;
  /** v29：本工作区的 Agent 直接对话（solo）。solo 不进任务树 agentTree，所以自动打开侧栏还要认这里。 */
  agentChats?: Array<{ sessionId?: string | null }> | null;
} | null | undefined;
export type AutoOpenSidebarRight = { mounted: { getSnapshot(): string | null | undefined; subscribe(listener: () => void): () => void; }; isExpanded(): boolean;
  active(): { kind?: string | null } | null | undefined; openTabIn(sessionId: string, tabKind: string): void;
};
export type ShouldAutoOpenInput = { mounted?: string | null; isExpanded?: boolean | null; activeKind?: string | null; wide?: boolean; tabKind?: string; };
export type CreateAutoOpenSidebarOptions = { sidebarRight: AutoOpenSidebarRight; loadState: (sessionId: string) => Promise<AutoOpenState> | AutoOpenState;
  /** 传给宿主 openTabIn 的标签 kind（不是标签 id）；默认 TAB_KIND。 */
  tabKind?: string; wideQuery: () => boolean; delayMs?: number; retryMs?: number; maxRetries?: number;
  setTimeoutFn?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>; clearTimeoutFn?: (id: ReturnType<typeof setTimeout>) => void;
};
const DEFAULT_DELAY_MS = 150, DEFAULT_RETRY_MS = 100, DEFAULT_MAX_RETRIES = 20;

export function isPilineSession(state: AutoOpenState, sessionId?: string | null): boolean {
  if (!state || typeof sessionId !== 'string' || !sessionId) return false; const flat = state.agentTree?.flat;
  if (Array.isArray(flat) && flat.some(node => !!node && node.sessionId === sessionId && (node.role === 'L1' || node.role === 'L2' || node.role === 'solo'))) return true;
  return Array.isArray(state.agentChats) && state.agentChats.some(c => !!c && c.sessionId === sessionId);
}
export const shouldAutoOpen = (input: ShouldAutoOpenInput): boolean => Boolean(input.mounted && input.wide) && (!input.isExpanded || input.activeKind !== (input.tabKind || TAB_KIND));

export function createAutoOpenSidebar(opts: CreateAutoOpenSidebarOptions): { observe(): void; dispose(): void } {
  const { sidebarRight, loadState, wideQuery } = opts;
  const tabKind = opts.tabKind || TAB_KIND;
  const delayMs = typeof opts.delayMs === 'number' ? opts.delayMs : DEFAULT_DELAY_MS;
  const retryMs = typeof opts.retryMs === 'number' ? opts.retryMs : DEFAULT_RETRY_MS;
  const maxRetries = Math.max(1, typeof opts.maxRetries === 'number' ? Math.floor(opts.maxRetries) : DEFAULT_MAX_RETRIES);
  const setTimeoutFn = opts.setTimeoutFn || ((fn, ms) => setTimeout(fn, ms)), clearTimeoutFn = opts.clearTimeoutFn || ((id) => clearTimeout(id));
  const opened = new Set<string>(); let observed = false, disposed = false, unsubscribe: (() => void) | null = null, lastMounted: string | null | undefined;
  let timer: ReturnType<typeof setTimeout> | null = null, pendingSession: string | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null, retrySession: string | null = null, attempts = 0;

  const currentSession = (): string | null => { const raw = sidebarRight.mounted.getSnapshot(); return typeof raw === 'string' && raw ? raw : null; };
  const isOpen = (): boolean => sidebarRight.isExpanded() && sidebarRight.active()?.kind === tabKind;
  const cancelRetry = (): void => { if (retryTimer !== null) { clearTimeoutFn(retryTimer); retryTimer = null; } retrySession = null; };
  const cancelPending = (): void => { if (timer !== null) { clearTimeoutFn(timer); timer = null; } pendingSession = null; cancelRetry(); };

  /* 宿主面板未 adopt 时 openTabIn 静默空转，所以要有限重试：每个 tick 先看是否已打开，没打开再调一次；切走、dispose、用尽次数、宿主抛错都立即停。 */
  const attemptOpen = (sessionId: string): void => { if (disposed || retrySession !== sessionId) return;
    if (currentSession() !== sessionId) { cancelRetry(); return; } if (isOpen()) { opened.add(sessionId); cancelRetry(); return; } attempts += 1;
    try { sidebarRight.openTabIn(sessionId, tabKind); } catch { cancelRetry(); return; } if (attempts >= maxRetries) { cancelRetry(); return; }
    retryTimer = setTimeoutFn(() => { retryTimer = null; attemptOpen(sessionId); }, retryMs);
  };

  const openIfPiline = async (sessionId: string): Promise<void> => { try { if (disposed || !wideQuery()) return; const state = await loadState(sessionId);
      if (disposed || currentSession() !== sessionId) return; if (!isPilineSession(state, sessionId) || opened.has(sessionId)) return;
      if (!shouldAutoOpen({ mounted: sessionId, isExpanded: sidebarRight.isExpanded(), activeKind: sidebarRight.active()?.kind, wide: true, tabKind })) {
        if (isOpen()) opened.add(sessionId); return;
      }
      if (retrySession === sessionId) return; retrySession = sessionId; attempts = 0; attemptOpen(sessionId);
    } catch {
      // 非 PiLine 工作区、宿主布局未就绪或状态请求失败：静默放弃，不影响当前会话。
    }
  };

  const evaluate = (): void => { if (disposed) return; const sessionId = currentSession(); if (sessionId === lastMounted) return;
    lastMounted = sessionId; cancelPending(); if (!sessionId || opened.has(sessionId)) return; pendingSession = sessionId; timer = setTimeoutFn(() => {
      timer = null;
      if (disposed || pendingSession !== sessionId) return; pendingSession = null; void openIfPiline(sessionId);
    }, delayMs);
  };
  const observe = (): void => { if (observed || disposed) return; observed = true; unsubscribe = sidebarRight.mounted.subscribe(evaluate); evaluate(); };
  const dispose = (): void => { if (disposed) return; disposed = true; observed = false;
    if (unsubscribe) { try { unsubscribe(); } catch { /* ignore */ } unsubscribe = null; } cancelPending();
  };
  return { observe, dispose };
}
