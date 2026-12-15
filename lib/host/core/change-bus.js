class ChangeBus {
  revision = 0;
  closed = false;
  changeListeners = /* @__PURE__ */ new Set();
  closeListeners = /* @__PURE__ */ new Set();
  currentRevision() {
    return this.revision;
  }
  lastChangeMeta = null;
  /* T014 S3（C1）：noteChange 可携带受影响 scope（缺省 = 全量，客户端回退全刷）。 */
  noteChange(meta) {
    this.revision += 1;
    this.lastChangeMeta = meta ?? null;
    for (const fn of [...this.changeListeners]) {
      try {
        fn(this.revision, meta);
      } catch {
      }
    }
    return this.revision;
  }
  subscribeChanges(fn, onClose) {
    this.changeListeners.add(fn);
    if (typeof onClose === "function") this.closeListeners.add(onClose);
    return () => {
      this.changeListeners.delete(fn);
      if (typeof onClose === "function") this.closeListeners.delete(onClose);
    };
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    for (const fn of [...this.closeListeners]) {
      try {
        fn();
      } catch {
      }
    }
    this.closeListeners.clear();
    for (const fn of [...this.changeListeners]) {
      try {
        fn(this.revision);
      } catch {
      }
    }
    this.changeListeners.clear();
  }
}
import { BoundedMap } from "../../shared/bounded-map.js";
export {
  BoundedMap,
  ChangeBus
};
