// Change notification bus (SSE revision feed + graceful close) and bounded
// memory collections for long-lived host caches. Zero business dependencies.

export class ChangeBus {
  revision = 0;
  changeListeners: Set<(rev: number) => void> = new Set();
  closeListeners: Set<() => void> = new Set();
  closed = false;

  currentRevision(): number {
    return this.revision;
  }

  noteChange(): number {
    this.revision += 1;
    for (const fn of [...this.changeListeners]) {
      try { fn(this.revision); } catch {}
    }
    return this.revision;
  }

  subscribeChanges(fn: (rev: number) => void, onClose?: () => void): () => void {
    this.changeListeners.add(fn);
    if (typeof onClose === 'function') this.closeListeners.add(onClose);
    return () => {
      this.changeListeners.delete(fn);
      if (typeof onClose === 'function') this.closeListeners.delete(onClose);
    };
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const onClose of [...this.closeListeners]) {
      try { onClose(); } catch {}
    }
    this.closeListeners.clear();
    for (const fn of [...this.changeListeners]) {
      try { fn(this.revision); } catch {}
    }
    this.changeListeners.clear();
  }
}

/* Bounded insertion-ordered Map with optional TTL. Prevents unbounded growth
   on long-running host processes while keeping standard Map ergonomics. */
export class BoundedMap<K = any, V = any> {
  private map = new Map<K, { value: V; at: number }>();
  private maxEntries: number;
  private ttlMs: number;

  constructor(maxEntries = 1000, ttlMs = 0) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
    this.ttlMs = Math.max(0, Math.floor(ttlMs));
  }

  private isExpired(entry: { value: V; at: number }, now: number): boolean {
    return this.ttlMs > 0 && now - entry.at > this.ttlMs;
  }

  private evict(now: number): void {
    if (this.ttlMs > 0) {
      for (const [k, entry] of this.map) {
        if (this.isExpired(entry, now)) this.map.delete(k);
      }
    }
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next();
      if (oldest.done) break;
      this.map.delete(oldest.value);
    }
  }

  get size(): number {
    if (this.ttlMs > 0) this.evict(Date.now());
    return this.map.size;
  }

  get(key: K): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    const now = Date.now();
    if (this.isExpired(entry, now)) {
      this.map.delete(key);
      return undefined;
    }
    return entry.value;
  }

  has(key: K): boolean {
    return this.get(key) !== undefined;
  }

  set(key: K, value: V): this {
    const now = Date.now();
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, at: now });
    this.evict(now);
    return this;
  }

  delete(key: K): boolean {
    return this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  *keys(): IterableIterator<K> {
    const now = Date.now();
    for (const [k, entry] of this.map) {
      if (!this.isExpired(entry, now)) yield k;
    }
  }

  *values(): IterableIterator<V> {
    const now = Date.now();
    for (const [, entry] of this.map) {
      if (!this.isExpired(entry, now)) yield entry.value;
    }
  }

  *entries(): IterableIterator<[K, V]> {
    const now = Date.now();
    for (const [k, entry] of this.map) {
      if (!this.isExpired(entry, now)) yield [k, entry.value];
    }
  }

  [Symbol.iterator](): IterableIterator<[K, V]> {
    return this.entries();
  }
}
