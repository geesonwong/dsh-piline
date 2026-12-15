// Change notification bus (SSE revision feed) and bounded memory Map with TTL.
export class ChangeBus {
  revision = 0; closed = false;
  changeListeners = new Set<(rev: number, meta?: { scopes?: string[] }) => void>();
  closeListeners = new Set<() => void>();
  currentRevision() { return this.revision; }
  lastChangeMeta: { scopes?: string[] } | null = null;
  /* T014 S3（C1）：noteChange 可携带受影响 scope（缺省 = 全量，客户端回退全刷）。 */
  noteChange(meta?: { scopes?: string[] }) { this.revision += 1; this.lastChangeMeta = meta ?? null; for (const fn of [...this.changeListeners]) { try { fn(this.revision, meta); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } } return this.revision; }
  subscribeChanges(fn: (rev: number) => void, onClose?: () => void) {
    this.changeListeners.add(fn); if (typeof onClose === 'function') this.closeListeners.add(onClose);
    return () => { this.changeListeners.delete(fn); if (typeof onClose === 'function') this.closeListeners.delete(onClose); };
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    for (const fn of [...this.closeListeners]) { try { fn(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
    this.closeListeners.clear();
    for (const fn of [...this.changeListeners]) { try { fn(this.revision); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
    this.changeListeners.clear();
  }
}

export class BoundedMap<K = any, V = any> {
  private map = new Map<K, { value: V; at: number }>();
  private maxEntries: number; private ttlMs: number;
  constructor(maxEntries = 1000, ttlMs = 0) { this.maxEntries = Math.max(1, Math.floor(maxEntries)); this.ttlMs = Math.max(0, Math.floor(ttlMs)); }
  private expired(e: { value: V; at: number }, now: number) { return this.ttlMs > 0 && now - e.at > this.ttlMs; }
  private evict(now: number) {
    if (this.ttlMs > 0) for (const [k, e] of this.map) if (this.expired(e, now)) this.map.delete(k);
    while (this.map.size > this.maxEntries) { const oldest = this.map.keys().next(); if (oldest.done) break; this.map.delete(oldest.value); }
  }
  get size() { if (this.ttlMs > 0) this.evict(Date.now()); return this.map.size; }
  get(key: K): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (this.expired(e, Date.now())) { this.map.delete(key); return undefined; }
    return e.value;
  }
  has(key: K) { return this.get(key) !== undefined; }
  set(key: K, value: V): this { const now = Date.now(); this.map.delete(key); this.map.set(key, { value, at: now }); this.evict(now); return this; }
  delete(key: K) { return this.map.delete(key); }
  clear() { this.map.clear(); }
  *entries(): IterableIterator<[K, V]> { const now = Date.now(); for (const [k, e] of this.map) if (!this.expired(e, now)) yield [k, e.value]; }
  *keys(): IterableIterator<K> { for (const [k] of this.entries()) yield k; }
  *values(): IterableIterator<V> { for (const [, v] of this.entries()) yield v; }
  [Symbol.iterator]() { return this.entries(); }
}
