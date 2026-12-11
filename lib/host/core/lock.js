import { linkSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const WAIT = new Int32Array(new SharedArrayBuffer(4));
const RECLAIM_STALE_MS = 5e3;
function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === "EPERM";
  }
}
function readLockInfo(path) {
  try {
    const stat = statSync(path);
    let data = null;
    try {
      data = JSON.parse(readFileSync(path, "utf8"));
    } catch {
    }
    return { stat, data };
  } catch {
    return null;
  }
}
function atomicCreateJson(dataDir, targetPath, payload) {
  const tmpPath = join(dataDir, `.piline.lock.${process.pid}.${randomUUID()}.tmp`);
  writeFileSync(tmpPath, payload, { mode: 384 });
  try {
    linkSync(tmpPath, targetPath);
    return true;
  } catch (e) {
    if (e?.code === "EEXIST") return false;
    throw e;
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
  let acquired = atomicCreateJson(dataDir, reclaimPath, guardPayload);
  if (!acquired) {
    const g = readLockInfo(reclaimPath);
    if (g && (!g.data || !alive(g.data.pid) || Date.now() - Number(g.data.startedAt || 0) > RECLAIM_STALE_MS)) {
      const stale = join(dataDir, `.piline.reclaim.stale.${process.pid}.${randomUUID()}`);
      try {
        renameSync(reclaimPath, stale);
        unlinkSync(stale);
      } catch {
      }
      acquired = atomicCreateJson(dataDir, reclaimPath, guardPayload);
    }
    if (!acquired) return;
  }
  try {
    const cur = readLockInfo(lockPath);
    if (!cur || cur.stat.ino !== expectedIno || (cur.data?.token ?? null) !== expectedToken) return;
    if (cur.data && alive(cur.data.pid)) return;
    const stale = join(dataDir, `.piline.lock.stale.${process.pid}.${randomUUID()}`);
    try {
      renameSync(lockPath, stale);
      try {
        unlinkSync(stale);
      } catch {
      }
    } catch {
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
          const info = readLockInfo(lockPath);
          if (info && (ownIno === null || info.stat.ino === ownIno) && info.data?.token === token) {
            try {
              unlinkSync(lockPath);
            } catch {
            }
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
    Atomics.wait(WAIT, 0, 0, pollMs);
  }
}
export {
  acquireLock
};
