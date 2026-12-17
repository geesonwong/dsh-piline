import { linkSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const WAIT = new Int32Array(new SharedArrayBuffer(4)), RECLAIM_STALE_MS = 5e3;
const rmQuiet = (p) => {
  try {
    unlinkSync(p);
  } catch (e) {
    console.warn("[piline] lock best-effort step failed:", e?.message || e);
  }
};
const renameUnlink = (src, dst) => {
  try {
    renameSync(src, dst);
    rmQuiet(dst);
  } catch {
  }
};
function alive(pid) {
  if (!Number.isInteger(pid) || Number(pid) <= 0) return false;
  try {
    process.kill(Number(pid), 0);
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
    rmQuiet(tmpPath);
  }
}
function tryReclaimDeadLock(dataDir, lockPath, expectedIno, expectedToken) {
  const reclaimPath = join(dataDir, ".piline.lock.reclaim"), guardPayload = JSON.stringify({ pid: process.pid, startedAt: Date.now() });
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
    if (!cur || cur.stat.ino !== expectedIno || (cur.data?.token ?? null) !== expectedToken || cur.data && alive(cur.data.pid)) return;
    renameUnlink(lockPath, join(dataDir, `.piline.lock.stale.${process.pid}.${randomUUID()}`));
  } finally {
    rmQuiet(reclaimPath);
  }
}
function acquireLock(dataDir, { timeoutMs = 3e3, pollMs = 50, owner = {} } = {}) {
  mkdirSync(dataDir, { recursive: true });
  const lockPath = join(dataDir, "piline.lock"), token = randomUUID(), deadline = Date.now() + timeoutMs;
  const payload = JSON.stringify({ token, pid: process.pid, startedAt: Date.now(), ...owner });
  for (; ; ) {
    if (atomicCreateJson(dataDir, lockPath, payload)) {
      let ownIno = null, released = false;
      try {
        ownIno = statSync(lockPath).ino;
      } catch {
      }
      return {
        path: lockPath,
        token,
        release() {
          if (released) return;
          released = true;
          const info = readLockInfo(lockPath);
          if (info && (ownIno === null || info.stat.ino === ownIno) && info.data?.token === token) rmQuiet(lockPath);
        }
      };
    }
    const existing = readLockInfo(lockPath);
    if (!existing) continue;
    if (!existing.data || !alive(existing.data.pid)) {
      tryReclaimDeadLock(dataDir, lockPath, existing.stat.ino, existing.data?.token ?? null);
      continue;
    }
    if (Date.now() >= deadline) throw new Error(`PiLine data is already open by process ${existing.data.pid}; close the other window or wait.`);
    Atomics.wait(WAIT, 0, 0, pollMs);
  }
}
export {
  acquireLock
};
