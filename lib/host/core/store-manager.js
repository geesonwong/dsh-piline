import { acquireLock } from "./lock.js";
import { ensureDatabase } from "./migrator.js";
import {
  canonicalPath,
  ensureGlobalDataDir,
  ensureWorkspaceDataDir,
  prepareGlobalDbPath,
  prepareWorkspaceDbPath,
  resolveWorkspaceDataDir
} from "./paths.js";
import { PilineError } from "./errors.js";
class StoreManager {
  globalDb = null;
  globalReady = false;
  stores = /* @__PURE__ */ new Map();
  locks = /* @__PURE__ */ new Map();
  closed = false;
  acquireInto(lockKey, dataDir, owner) {
    const existing = this.locks.get(lockKey);
    if (existing) return existing;
    const lock = acquireLock(dataDir, { owner });
    this.locks.set(lockKey, lock);
    return lock;
  }
  releaseKey(lockKey) {
    const lock = this.locks.get(lockKey);
    if (lock) {
      try {
        lock.release();
      } catch {
      }
      this.locks.delete(lockKey);
    }
  }
  openGlobal(ctx, { schemaPath, seedPath, instanceId, pluginVersion = "0.9.0" }) {
    if (this.closed) throw new Error("StoreManager is closed");
    if (this.globalReady && this.globalDb) return { db: this.globalDb, created: false };
    const globalDir = ensureGlobalDataDir(ctx);
    const lockKey = canonicalPath(globalDir);
    const isNewLock = !this.locks.has(lockKey);
    this.acquireInto(lockKey, globalDir, { owner: "piline-global" });
    try {
      const opened = ensureDatabase(prepareGlobalDbPath(ctx), {
        kind: "global",
        schemaPath,
        seedPath,
        instanceId: instanceId || ctx?.profileContext?.name || "local",
        pluginVersion
      });
      this.globalDb = opened.db;
      this.globalReady = true;
      return { db: opened.db, created: opened.created };
    } catch (error) {
      if (isNewLock) this.releaseKey(lockKey);
      throw error;
    }
  }
  getStore(workspacePath) {
    return workspacePath ? this.stores.get(canonicalPath(workspacePath)) || null : null;
  }
  /* Resolve the workspace object for a session: registry sessionIds first,
     then any opened store whose agent_sessions binding matches. */
  resolveWorkspace(ctx, sessionId) {
    const valid = (ctx.workspaceRegistry?.list?.() || []).filter((w) => typeof w?.path === "string" && w.path.trim() !== "");
    if (!valid.length) throw new PilineError("workspace/none", "Open a workspace first; PiLine needs a workspace for task data.", 503);
    if (!sessionId) return valid[0];
    const hit = valid.find((w) => Array.isArray(w.sessionIds) && w.sessionIds.includes(sessionId));
    if (hit) return hit;
    const bound = this.findStoreBySession(sessionId);
    if (bound) return bound.workspace;
    throw new PilineError("workspace/session", "This session is not attached to a workspace.", 404);
  }
  openWorkspace(ws, { schemaPath, seedPath, onOpened }) {
    if (this.closed) throw new Error("StoreManager is closed");
    const canonicalRoot = canonicalPath(ws.path);
    const existing = this.stores.get(canonicalRoot);
    if (existing) {
      existing.workspace = ws;
      return existing;
    }
    ensureWorkspaceDataDir(ws.path);
    const dataDir = resolveWorkspaceDataDir(ws.path);
    const lockKey = canonicalPath(dataDir);
    this.acquireInto(lockKey, dataDir, { owner: "piline-workspace", workspace: canonicalRoot });
    try {
      const opened = ensureDatabase(prepareWorkspaceDbPath(ws.path), {
        kind: "workspace",
        schemaPath,
        seedPath,
        workspaceId: ws.id,
        workspacePath: ws.path
      });
      const workspaceId = opened.db.prepare("SELECT workspace_id FROM workspace_meta WHERE id=1").get()?.workspace_id || ws.id;
      const store = { db: opened.db, workspace: ws, workspaceId, canonicalRoot };
      if (typeof onOpened === "function") onOpened(store, opened);
      this.stores.set(canonicalRoot, store);
      return store;
    } catch (error) {
      this.releaseKey(lockKey);
      throw error;
    }
  }
  findStoreBySession(sessionId) {
    const sid = String(sessionId);
    for (const store of this.stores.values()) {
      if (store.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=?").get(sid)) return store;
    }
    return null;
  }
  contextFor(store, sessionId = null) {
    return Object.freeze({
      db: store.db,
      workspaceId: store.workspaceId,
      workspace: store.workspace,
      globalDb: this.globalDb,
      sessionId: sessionId ?? null,
      canonicalRoot: store.canonicalRoot,
      store
    });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    for (const store of this.stores.values()) {
      try {
        store.db.close();
      } catch {
      }
    }
    this.stores.clear();
    try {
      this.globalDb?.close();
    } catch {
    }
    this.globalDb = null;
    this.globalReady = false;
    const locks = [...this.locks.values()].reverse();
    this.locks.clear();
    for (const lock of locks) {
      try {
        lock.release();
      } catch {
      }
    }
  }
}
export {
  StoreManager
};
