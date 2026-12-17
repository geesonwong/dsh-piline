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

/* BoundedMap（TTL+LRU 有界 Map）唯一真身在 src/shared/bounded-map.ts（T014 S6 · ST-25 合一）。 */
export { BoundedMap } from '../../shared/bounded-map.js';
