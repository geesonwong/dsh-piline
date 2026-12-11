/* 决策唤起总线：open() 只唤起第一个订阅者（页面与侧栏同时挂载也不会弹两个）。
   pendingTarget 队列消除「open() 早于 DecisionPanel 挂载」的竞态：目标先入队，
   首个 subscribe() 时立即投递并清空，不再依赖 setTimeout。 */
export const decisionBus = {
  listeners: new Set<(target: any) => void>(),
  pendingTarget: null as any,
  open(target: any) {
    const first = [...this.listeners][0];
    if (first) { this.pendingTarget = null; first(target); } else { this.pendingTarget = target; }
  },
  subscribe(fn: (target: any) => void): () => void {
    this.listeners.add(fn);
    if (this.pendingTarget !== null) {
      const queued = this.pendingTarget;
      this.pendingTarget = null;
      try { fn(queued); } catch {}
    }
    return () => { this.listeners.delete(fn); };
  },
  clearPending() { this.pendingTarget = null; },
};
