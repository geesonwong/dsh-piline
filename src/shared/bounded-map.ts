/* 有界 Map（TTL + 最大条目，get 刷新 LRU 时戳）——Host 与 Client 唯一实现（T014 S6 · ST-25 合一）。 */
export class BoundedMap<K, V> extends Map<K, V> {
  private stamps = new Map<K, number>();
  readonly maxEntries: number; readonly ttlMs: number;
  constructor(maxEntries = 1000, ttlMs = 0) { super(); this.maxEntries = maxEntries; this.ttlMs = ttlMs; }
  private evict(): void {
    const now = Date.now();
    if (this.ttlMs > 0) for (const [k, t] of this.stamps) if (now - t > this.ttlMs) { this.stamps.delete(k); super.delete(k); }
    while (super.size > this.maxEntries) {
      const oldest = this.stamps.keys().next();
      if (oldest.done) break;
      this.stamps.delete(oldest.value); super.delete(oldest.value);
    }
  }
  override set(key: K, value: V): this { this.stamps.set(key, Date.now()); super.set(key, value); this.evict(); return this; }
  override get(key: K): V | undefined { this.evict(); return super.get(key); }
  override get size(): number { this.evict(); return super.size; }
  override delete(key: K): boolean { this.stamps.delete(key); return super.delete(key); }
  override clear(): void { this.stamps.clear(); super.clear(); }
}
