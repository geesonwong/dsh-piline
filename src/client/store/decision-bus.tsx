/* 决策唤起总线：DSH 会保留多个已打开会话的侧栏面板（旧面板 0×0 但仍挂载）。
   open() 通知全部订阅者，只有处于可见 .pl-root 的面板接受并返回 true；隐藏面板忽略，
   既不会吞掉当前点击，也不会留下切回旧会话才冒出的残留弹框。
   pendingTarget 消除「open() 早于 DecisionPanel 挂载」的竞态：无人接受时目标先入队。 */
type DecisionListener = (target: any) => boolean;

export function isInVisiblePlRoot(anchor: any): boolean {
  const root = anchor?.closest?.('.pl-root');
  const rect = root?.getBoundingClientRect?.();
  return !!rect && rect.width > 0 && rect.height > 0;
}

export const decisionBus = {
  listeners: new Set<DecisionListener>(),
  pendingTarget: null as any,
  open(target: any) {
    let handled = false;
    for (const fn of Array.from(this.listeners)) {
      try { if (fn(target)) handled = true; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    }
    this.pendingTarget = handled ? null : target;
  },
  subscribe(fn: DecisionListener): () => void {
    this.listeners.add(fn);
    if (this.pendingTarget !== null) {
      const q = this.pendingTarget;
      try { if (fn(q)) this.pendingTarget = null; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    }
    return () => { this.listeners.delete(fn); };
  },
  clearPending() { this.pendingTarget = null; },
};
