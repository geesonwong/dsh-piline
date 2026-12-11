// One writer per workspace/profile data directory.
// Race-free lock acquisition:
//   1. Write complete JSON to a unique temp file, then atomically linkSync to
//      piline.lock and unlink the temp file (eliminates the 0-byte window).
//   2. Reclaim dead-owner locks under a short-lived reclaim guard + inode/token
//      re-verification + atomic rename-then-unlink so two waiters cannot delete
//      each other's freshly acquired live lock.

import { linkSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const WAIT = new Int32Array(new SharedArrayBuffer(4));
const RECLAIM_STALE_MS = 5000;

function sleepSync(ms: number): void {
  Atomics.wait(WAIT, 0, 0, ms);
}

function alive(pid: any): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (error: any) { return error?.code === 'EPERM'; }
}

function readLockInfo(path: string): { stat: any; data: any } | null {
  let stat: any;
  try { stat = statSync(path); } catch { return null; }
  let data: any = null;
  try { data = JSON.parse(readFileSync(path, 'utf8')); } catch { data = null; }
  return { stat, data };
}

/* Atomically create targetPath containing complete JSON via write-temp + linkSync.
   Returns true when this caller created targetPath, false on EEXIST. */
function atomicCreateJson(dataDir: string, targetPath: string, payload: string): boolean {
  const tmpPath = join(dataDir, `.piline.lock.${process.pid}.${randomUUID()}.tmp`);
  writeFileSync(tmpPath, payload, { mode: 0o600 });
  try {
    linkSync(tmpPath, targetPath);
    return true;
  } catch (error: any) {
    if (error?.code === 'EEXIST') return false;
    throw error;
  } finally {
    try { unlinkSync(tmpPath); } catch {}
  }
}

/* Safely reclaim a dead lock file without racing with another waiter that just
   acquired a fresh live lock. Uses a short-lived reclaim guard + inode/token
   recheck + atomic rename-then-unlink. */
function tryReclaimDeadLock(dataDir: string, lockPath: string, expectedIno: number, expectedToken: string | null): boolean {
  const reclaimPath = join(dataDir, '.piline.lock.reclaim');
  const guardPayload = JSON.stringify({ pid: process.pid, startedAt: Date.now() });
  let acquiredGuard = atomicCreateJson(dataDir, reclaimPath, guardPayload);
  if (!acquiredGuard) {
    // Check whether an older reclaim guard was abandoned by a crashed waiter.
    const guardInfo = readLockInfo(reclaimPath);
    if (guardInfo && (!guardInfo.data || !alive(guardInfo.data.pid) || Date.now() - Number(guardInfo.data.startedAt || 0) > RECLAIM_STALE_MS)) {
      const deadGuard = join(dataDir, `.piline.reclaim.stale.${process.pid}.${randomUUID()}`);
      try { renameSync(reclaimPath, deadGuard); unlinkSync(deadGuard); } catch {}
      acquiredGuard = atomicCreateJson(dataDir, reclaimPath, guardPayload);
    }
    if (!acquiredGuard) return false;
  }
  try {
    const current = readLockInfo(lockPath);
    if (!current) return true; // already gone
    if (current.stat.ino !== expectedIno) return false; // replaced by a newer lock
    const currentToken = current.data?.token ?? null;
    if (currentToken !== expectedToken) return false;
    if (current.data && alive(current.data.pid)) return false;
    const stalePath = join(dataDir, `.piline.lock.stale.${process.pid}.${randomUUID()}`);
    try {
      renameSync(lockPath, stalePath);
      try { unlinkSync(stalePath); } catch {}
      return true;
    } catch {
      return false;
    }
  } finally {
    try { unlinkSync(reclaimPath); } catch {}
  }
}

export interface LockHandle {
  path: string;
  token: string;
  release(): void;
}

export function acquireLock(
  dataDir: string,
  { timeoutMs = 3000, pollMs = 50, owner = {} }: { timeoutMs?: number; pollMs?: number; owner?: Record<string, any> } = {},
): LockHandle {
  mkdirSync(dataDir, { recursive: true });
  const lockPath = join(dataDir, 'piline.lock');
  const token = randomUUID();
  const payload = JSON.stringify({ token, pid: process.pid, startedAt: Date.now(), ...owner });
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    if (atomicCreateJson(dataDir, lockPath, payload)) {
      let ownIno: number | null = null;
      try { ownIno = statSync(lockPath).ino; } catch {}
      let released = false;
      return {
        path: lockPath,
        token,
        release() {
          if (released) return;
          released = true;
          try {
            const info = readLockInfo(lockPath);
            if (!info) return;
            if (ownIno !== null && info.stat.ino !== ownIno) return;
            if (info.data?.token === token) unlinkSync(lockPath);
          } catch {}
        },
      };
    }

    const existing = readLockInfo(lockPath);
    if (!existing) continue;
    if (!existing.data || !alive(existing.data.pid)) {
      tryReclaimDeadLock(dataDir, lockPath, existing.stat.ino, existing.data?.token ?? null);
      continue;
    }
    if (Date.now() >= deadline) {
      throw new Error(`PiLine data is already open by process ${existing.data.pid}; close the other window or wait.`);
    }
    sleepSync(pollMs);
  }
}
