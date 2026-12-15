const TAB_ID = "piline.workspace";
const DEFAULT_DELAY_MS = 150;
function isPilineSession(state, sessionId) {
  if (!state || typeof sessionId !== "string" || !sessionId) return false;
  const flat = state.agentTree?.flat;
  if (!Array.isArray(flat)) return false;
  return flat.some((node) => !!node && node.sessionId === sessionId && (node.role === "L1" || node.role === "L2"));
}
function shouldAutoOpen(input) {
  const { mounted, isExpanded, activeKind, wide } = input;
  if (!mounted || !wide) return false;
  return !isExpanded || activeKind !== (input.tabId || TAB_ID);
}
function createAutoOpenSidebar(opts) {
  const { sidebarRight, loadState, wideQuery } = opts;
  const tabId = opts.tabId || TAB_ID;
  const delayMs = typeof opts.delayMs === "number" ? opts.delayMs : DEFAULT_DELAY_MS;
  const setTimeoutFn = opts.setTimeoutFn || ((fn, ms) => setTimeout(fn, ms));
  const clearTimeoutFn = opts.clearTimeoutFn || ((id) => clearTimeout(id));
  const opened = /* @__PURE__ */ new Set();
  let observed = false;
  let disposed = false;
  let unsubscribe = null;
  let lastMounted;
  let timer = null;
  let pendingSession = null;
  const currentSession = () => {
    const raw = sidebarRight.mounted.getSnapshot();
    return typeof raw === "string" && raw ? raw : null;
  };
  const cancelPending = () => {
    if (timer !== null) {
      clearTimeoutFn(timer);
      timer = null;
    }
    pendingSession = null;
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
        tabId
      })) return;
      opened.add(sessionId);
      sidebarRight.openTabIn(sessionId, tabId);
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
  createAutoOpenSidebar,
  isPilineSession,
  shouldAutoOpen
};
