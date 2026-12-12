/* 决策唤起总线：open() 只唤起第一个订阅者；pendingTarget 消除早于 DecisionPanel 挂载的竞态。 */
export const decisionBus = {
  listeners: new Set<(target: any) => void>(),
  pendingTarget: null as any,
  open(target: any) {
    const first = [...this.listeners][0];
    if (first) { this.pendingTarget = null; first(target); } else this.pendingTarget = target;
  },
  subscribe(fn: (target: any) => void): () => void {
    this.listeners.add(fn);
    if (this.pendingTarget !== null) { const q = this.pendingTarget; this.pendingTarget = null; try { fn(q); } catch {} }
    return () => { this.listeners.delete(fn); };
  },
  clearPending() { this.pendingTarget = null; },
};
