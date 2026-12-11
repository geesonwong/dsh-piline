import { linkSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const WAIT = new Int32Array(new SharedArrayBuffer(4));
const RECLAIM_STALE_MS = 5e3;
function sleepSync(ms) {
  Atomics.wait(WAIT, 0, 0, ms);
}
function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
}
function readLockInfo(path) {
  let stat;
  try {
    stat = statSync(path);
  } catch {
    return null;
  }
  let data = null;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    data = null;
  }
  return { stat, data };
}
function atomicCreateJson(dataDir, targetPath, payload) {
  const tmpPath = join(dataDir, `.piline.lock.${process.pid}.${randomUUID()}.tmp`);
  writeFileSync(tmpPath, payload, { mode: 384 });
  try {
    linkSync(tmpPath, targetPath);
    return true;
  } catch (error) {
    if (error?.code === "EEXIST") return false;
    throw error;
  } finally {
    try {
      unlinkSync(tmpPath);
    } catch {
    }
  }
}
function tryReclaimDeadLock(dataDir, lockPath, expectedIno, expectedToken) {
  const reclaimPath = join(dataDir, ".piline.lock.reclaim");
  const guardPayload = JSON.stringify({ pid: process.pid, startedAt: Date.now() });
  let acquiredGuard = atomicCreateJson(dataDir, reclaimPath, guardPayload);
  if (!acquiredGuard) {
    const guardInfo = readLockInfo(reclaimPath);
    if (guardInfo && (!guardInfo.data || !alive(guardInfo.data.pid) || Date.now() - Number(guardInfo.data.startedAt || 0) > RECLAIM_STALE_MS)) {
      const deadGuard = join(dataDir, `.piline.reclaim.stale.${process.pid}.${randomUUID()}`);
      try {
        renameSync(reclaimPath, deadGuard);
        unlinkSync(deadGuard);
      } catch {
      }
      acquiredGuard = atomicCreateJson(dataDir, reclaimPath, guardPayload);
    }
    if (!acquiredGuard) return false;
  }
  try {
    const current = readLockInfo(lockPath);
    if (!current) return true;
    if (current.stat.ino !== expectedIno) return false;
    const currentToken = current.data?.token ?? null;
    if (currentToken !== expectedToken) return false;
    if (current.data && alive(current.data.pid)) return false;
    const stalePath = join(dataDir, `.piline.lock.stale.${process.pid}.${randomUUID()}`);
    try {
      renameSync(lockPath, stalePath);
      try {
        unlinkSync(stalePath);
      } catch {
      }
      return true;
    } catch {
      return false;
    }
  } finally {
    try {
      unlinkSync(reclaimPath);
    } catch {
    }
  }
}
function acquireLock(dataDir, { timeoutMs = 3e3, pollMs = 50, owner = {} } = {}) {
  mkdirSync(dataDir, { recursive: true });
  const lockPath = join(dataDir, "piline.lock");
  const token = randomUUID();
  const payload = JSON.stringify({ token, pid: process.pid, startedAt: Date.now(), ...owner });
  const deadline = Date.now() + timeoutMs;
  for (; ; ) {
    if (atomicCreateJson(dataDir, lockPath, payload)) {
      let ownIno = null;
      try {
        ownIno = statSync(lockPath).ino;
      } catch {
      }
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
          } catch {
          }
        }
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
export {
  acquireLock
};
