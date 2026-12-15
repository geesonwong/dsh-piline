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
class BoundedMap {
  map = /* @__PURE__ */ new Map();
  maxEntries;
  ttlMs;
  constructor(maxEntries = 1e3, ttlMs = 0) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
    this.ttlMs = Math.max(0, Math.floor(ttlMs));
  }
  expired(e, now) {
    return this.ttlMs > 0 && now - e.at > this.ttlMs;
  }
  evict(now) {
    if (this.ttlMs > 0) {
      for (const [k, e] of this.map) if (this.expired(e, now)) this.map.delete(k);
    }
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next();
      if (oldest.done) break;
      this.map.delete(oldest.value);
    }
  }
  get size() {
    if (this.ttlMs > 0) this.evict(Date.now());
    return this.map.size;
  }
  get(key) {
    const e = this.map.get(key);
    if (!e) return void 0;
    if (this.expired(e, Date.now())) {
      this.map.delete(key);
      return void 0;
    }
    return e.value;
  }
  has(key) {
    return this.get(key) !== void 0;
  }
  set(key, value) {
    const now = Date.now();
    this.map.delete(key);
    this.map.set(key, { value, at: now });
    this.evict(now);
    return this;
  }
  delete(key) {
    return this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
  *entries() {
    const now = Date.now();
    for (const [k, e] of this.map) if (!this.expired(e, now)) yield [k, e.value];
  }
  *keys() {
    for (const [k] of this.entries()) yield k;
  }
  *values() {
    for (const [, v] of this.entries()) yield v;
  }
  [Symbol.iterator]() {
    return this.entries();
  }
}
export {
  BoundedMap,
  ChangeBus
};
