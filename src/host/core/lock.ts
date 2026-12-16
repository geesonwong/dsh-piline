// Race-free directory lock via tmp + linkSync and inode/token-verified dead-lock reclaim.
import { linkSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import type { Row } from '../../shared/action-contracts.js';

const WAIT = new Int32Array(new SharedArrayBuffer(4)), RECLAIM_STALE_MS = 5000;
const rmQuiet = (p: string) => { try { unlinkSync(p); } catch (e) { console.warn('[piline] lock best-effort step failed:', (e as { message?: string })?.message || e); } };
const renameUnlink = (src: string, dst: string) => { try { renameSync(src, dst); rmQuiet(dst); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
function alive(pid: unknown): boolean {
  if (!Number.isInteger(pid) || Number(pid) <= 0) return false;
  try { process.kill(Number(pid), 0); return true; } catch (e) { return (e as { code?: string })?.code === 'EPERM'; }
}
function readLockInfo(path: string): { stat: ReturnType<typeof statSync>; data: Row | null } | null {
  try { const stat = statSync(path); let data: Row | null = null; try { data = JSON.parse(readFileSync(path, 'utf8')); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } return { stat, data }; } catch { return null; }
}
function atomicCreateJson(dataDir: string, targetPath: string, payload: string): boolean {
  const tmpPath = join(dataDir, `.piline.lock.${process.pid}.${randomUUID()}.tmp`);
  writeFileSync(tmpPath, payload, { mode: 0o600 });
  try { linkSync(tmpPath, targetPath); return true; }
  catch (e) { if ((e as { code?: string })?.code === 'EEXIST') return false; throw e; }
  finally { rmQuiet(tmpPath); }
}
function tryReclaimDeadLock(dataDir: string, lockPath: string, expectedIno: number, expectedToken: string | null) {
  const reclaimPath = join(dataDir, '.piline.lock.reclaim'), guardPayload = JSON.stringify({ pid: process.pid, startedAt: Date.now() });
  let acquired = atomicCreateJson(dataDir, reclaimPath, guardPayload);
  if (!acquired) {
    const g = readLockInfo(reclaimPath);
    if (g && (!g.data || !alive(g.data.pid) || Date.now() - Number(g.data.startedAt || 0) > RECLAIM_STALE_MS)) {
      renameUnlink(reclaimPath, join(dataDir, `.piline.reclaim.stale.${process.pid}.${randomUUID()}`));
      acquired = atomicCreateJson(dataDir, reclaimPath, guardPayload);
    }
    if (!acquired) return;
  }
  try {
    const cur = readLockInfo(lockPath);
    if (!cur || cur.stat.ino !== expectedIno || (cur.data?.token ?? null) !== expectedToken || (cur.data && alive(cur.data.pid))) return;
    renameUnlink(lockPath, join(dataDir, `.piline.lock.stale.${process.pid}.${randomUUID()}`));
  } finally { rmQuiet(reclaimPath); }
}

export interface LockHandle { path: string; token: string; release(): void; }
export function acquireLock(dataDir: string, { timeoutMs = 3000, pollMs = 50, owner = {} }: { timeoutMs?: number; pollMs?: number; owner?: Record<string, any> } = {}): LockHandle {
  mkdirSync(dataDir, { recursive: true });
  const lockPath = join(dataDir, 'piline.lock'), token = randomUUID(), deadline = Date.now() + timeoutMs;
  const payload = JSON.stringify({ token, pid: process.pid, startedAt: Date.now(), ...owner });
  for (;;) {
    if (atomicCreateJson(dataDir, lockPath, payload)) {
      let ownIno: number | null = null, released = false;
      try { ownIno = statSync(lockPath).ino; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
      return {
        path: lockPath, token,
        release() {
          if (released) return;
          released = true;
          const info = readLockInfo(lockPath);
          if (info && (ownIno === null || info.stat.ino === ownIno) && info.data?.token === token) rmQuiet(lockPath);
        },
      };
    }
    const existing = readLockInfo(lockPath);
    if (!existing) continue;
    if (!existing.data || !alive(existing.data.pid)) { tryReclaimDeadLock(dataDir, lockPath, existing.stat.ino, existing.data?.token ?? null); continue; }
    if (Date.now() >= deadline) throw new Error(`PiLine data is already open by process ${existing.data.pid}; close the other window or wait.`);
    Atomics.wait(WAIT, 0, 0, pollMs);
  }
}
