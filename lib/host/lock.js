import { closeSync, mkdirSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const WAIT = new Int32Array(new SharedArrayBuffer(4));
function sleepSync(ms) {
  Atomics.wait(WAIT, 0, 0, ms);
}
function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}
function acquireLock(dataDir, { timeoutMs = 3e3, pollMs = 50, owner = {} } = {}) {
  mkdirSync(dataDir, { recursive: true });
  const lockPath = join(dataDir, "piline.lock");
  const token = randomUUID();
  const deadline = Date.now() + timeoutMs;
  for (; ; ) {
    try {
      const fd = openSync(lockPath, "wx", 384);
      writeSync(fd, JSON.stringify({ token, pid: process.pid, startedAt: Date.now(), ...owner }));
      return {
        path: lockPath,
        token,
        release() {
          try {
            closeSync(fd);
          } catch {
          }
          try {
            const current = JSON.parse(readFileSync(lockPath, "utf8"));
            if (current.token === token) unlinkSync(lockPath);
          } catch {
          }
        }
      };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      let current = null;
      try {
        current = JSON.parse(readFileSync(lockPath, "utf8"));
      } catch {
      }
      if (!current || !alive(current.pid)) {
        try {
          unlinkSync(lockPath);
        } catch {
        }
        continue;
      }
      if (Date.now() >= deadline) {
        throw new Error(`PiLine data is already open by process ${current.pid}; close the other window or wait.`);
      }
      sleepSync(pollMs);
    }
  }
}
export {
  acquireLock
};
