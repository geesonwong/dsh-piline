const TAB_ID = "piline.workspace";
const TAB_KIND = "pilineWorkspace";
const DEFAULT_DELAY_MS = 150;
const DEFAULT_RETRY_MS = 100;
const DEFAULT_MAX_RETRIES = 20;
function isPilineSession(state, sessionId) {
  if (!state || typeof sessionId !== "string" || !sessionId) return false;
  const flat = state.agentTree?.flat;
  if (Array.isArray(flat) && flat.some((node) => !!node && node.sessionId === sessionId && (node.role === "L1" || node.role === "L2" || node.role === "solo"))) return true;
  return Array.isArray(state.agentChats) && state.agentChats.some((c) => !!c && c.sessionId === sessionId);
}
function shouldAutoOpen(input) {
  const { mounted, isExpanded, activeKind, wide } = input;
  if (!mounted || !wide) return false;
  return !isExpanded || activeKind !== (input.tabKind || TAB_KIND);
}
function createAutoOpenSidebar(opts) {
  const { sidebarRight, loadState, wideQuery } = opts;
  const tabKind = opts.tabKind || TAB_KIND;
  const delayMs = typeof opts.delayMs === "number" ? opts.delayMs : DEFAULT_DELAY_MS;
  const retryMs = typeof opts.retryMs === "number" ? opts.retryMs : DEFAULT_RETRY_MS;
  const maxRetries = Math.max(1, typeof opts.maxRetries === "number" ? Math.floor(opts.maxRetries) : DEFAULT_MAX_RETRIES);
  const setTimeoutFn = opts.setTimeoutFn || ((fn, ms) => setTimeout(fn, ms));
  const clearTimeoutFn = opts.clearTimeoutFn || ((id) => clearTimeout(id));
  const opened = /* @__PURE__ */ new Set();
  let observed = false;
  let disposed = false;
  let unsubscribe = null;
  let lastMounted;
  let timer = null;
  let pendingSession = null;
  let retryTimer = null;
  let retrySession = null;
  let attempts = 0;
  const currentSession = () => {
    const raw = sidebarRight.mounted.getSnapshot();
    return typeof raw === "string" && raw ? raw : null;
  };
  const isOpen = () => sidebarRight.isExpanded() && sidebarRight.active()?.kind === tabKind;
  const cancelRetry = () => {
    if (retryTimer !== null) {
      clearTimeoutFn(retryTimer);
      retryTimer = null;
    }
    retrySession = null;
  };
  const cancelPending = () => {
    if (timer !== null) {
      clearTimeoutFn(timer);
      timer = null;
    }
    pendingSession = null;
    cancelRetry();
  };
  const attemptOpen = (sessionId) => {
    if (disposed || retrySession !== sessionId) return;
    if (currentSession() !== sessionId) {
      cancelRetry();
      return;
    }
    if (isOpen()) {
      opened.add(sessionId);
      cancelRetry();
      return;
    }
    attempts += 1;
    try {
      sidebarRight.openTabIn(sessionId, tabKind);
    } catch {
      cancelRetry();
      return;
    }
    if (attempts >= maxRetries) {
      cancelRetry();
      return;
    }
    retryTimer = setTimeoutFn(() => {
      retryTimer = null;
      attemptOpen(sessionId);
    }, retryMs);
  };
  const openIfPiline = async (sessionId) => {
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
        tabKind
      })) {
        if (isOpen()) opened.add(sessionId);
        return;
      }
      if (retrySession === sessionId) return;
      retrySession = sessionId;
      attempts = 0;
      attemptOpen(sessionId);
    } catch {
    }
  };
  const evaluate = () => {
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
  const observe = () => {
    if (observed || disposed) return;
    observed = true;
    unsubscribe = sidebarRight.mounted.subscribe(evaluate);
    evaluate();
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    observed = false;
    if (unsubscribe) {
      try {
        unsubscribe();
      } catch {
      }
      unsubscribe = null;
    }
    cancelPending();
  };
  return { observe, dispose };
}
export {
  TAB_ID,
  TAB_KIND,
  createAutoOpenSidebar,
  isPilineSession,
  shouldAutoOpen
};
