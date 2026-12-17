class BoundedMap extends Map {
  stamps = /* @__PURE__ */ new Map();
  maxEntries;
  ttlMs;
  constructor(maxEntries = 1e3, ttlMs = 0) {
    super();
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
  }
  evict() {
    const now = Date.now();
    if (this.ttlMs > 0) {
      for (const [k, t] of this.stamps) if (now - t > this.ttlMs) {
        this.stamps.delete(k);
        super.delete(k);
      }
    }
    while (super.size > this.maxEntries) {
      const oldest = this.stamps.keys().next();
      if (oldest.done) break;
      this.stamps.delete(oldest.value);
      super.delete(oldest.value);
    }
  }
  set(key, value) {
    this.stamps.set(key, Date.now());
    super.set(key, value);
    this.evict();
    return this;
  }
  get(key) {
    this.evict();
    return super.get(key);
  }
  get size() {
    this.evict();
    return super.size;
  }
  delete(key) {
    this.stamps.delete(key);
    return super.delete(key);
  }
  clear() {
    this.stamps.clear();
    super.clear();
  }
}
export {
  BoundedMap
};
