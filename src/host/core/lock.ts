// Race-free directory lock via tmp + linkSync (no 0-byte window) and guarded
// inode/token re-verified rename-then-unlink dead-lock reclaim.

import { linkSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const WAIT = new Int32Array(new SharedArrayBuffer(4));
const RECLAIM_STALE_MS = 5000;

function alive(pid: any): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e: any) { return e?.code === 'EPERM'; }
}

function readLockInfo(path: string): { stat: any; data: any } | null {
  try {
    const stat = statSync(path);
    let data: any = null;
    try { data = JSON.parse(readFileSync(path, 'utf8')); } catch {}
    return { stat, data };
  } catch { return null; }
}

function atomicCreateJson(dataDir: string, targetPath: string, payload: string): boolean {
  const tmpPath = join(dataDir, `.piline.lock.${process.pid}.${randomUUID()}.tmp`);
  writeFileSync(tmpPath, payload, { mode: 0o600 });
  try {
    linkSync(tmpPath, targetPath);
    return true;
  } catch (e: any) {
    if (e?.code === 'EEXIST') return false;
    throw e;
  } finally {
    try { unlinkSync(tmpPath); } catch {}
  }
}

function tryReclaimDeadLock(dataDir: string, lockPath: string, expectedIno: number, expectedToken: string | null) {
  const reclaimPath = join(dataDir, '.piline.lock.reclaim');
  const guardPayload = JSON.stringify({ pid: process.pid, startedAt: Date.now() });
  let acquired = atomicCreateJson(dataDir, reclaimPath, guardPayload);
  if (!acquired) {
    const g = readLockInfo(reclaimPath);
    if (g && (!g.data || !alive(g.data.pid) || Date.now() - Number(g.data.startedAt || 0) > RECLAIM_STALE_MS)) {
      const stale = join(dataDir, `.piline.reclaim.stale.${process.pid}.${randomUUID()}`);
      try { renameSync(reclaimPath, stale); unlinkSync(stale); } catch {}
      acquired = atomicCreateJson(dataDir, reclaimPath, guardPayload);
    }
    if (!acquired) return;
  }
  try {
    const cur = readLockInfo(lockPath);
    if (!cur || cur.stat.ino !== expectedIno || (cur.data?.token ?? null) !== expectedToken) return;
    if (cur.data && alive(cur.data.pid)) return;
    const stale = join(dataDir, `.piline.lock.stale.${process.pid}.${randomUUID()}`);
    try { renameSync(lockPath, stale); try { unlinkSync(stale); } catch {} } catch {}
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
          const info = readLockInfo(lockPath);
          if (info && (ownIno === null || info.stat.ino === ownIno) && info.data?.token === token) {
            try { unlinkSync(lockPath); } catch {}
          }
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
    Atomics.wait(WAIT, 0, 0, pollMs);
  }
}
