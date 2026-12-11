// Database connection, file-lock, and workspace-resolution manager keyed by
// canonicalPath(ws.path). Produces immutable WorkspaceContext snapshots.

import { acquireLock, type LockHandle } from './lock.js';
import { ensureDatabase } from './migrator.js';
import {
  canonicalPath, ensureGlobalDataDir, ensureWorkspaceDataDir,
  prepareGlobalDbPath, prepareWorkspaceDbPath, resolveWorkspaceDataDir,
} from './paths.js';
import { PilineError } from './errors.js';

export interface WorkspaceStore {
  db: any;
  workspace: any;
  workspaceId: string;
  canonicalRoot: string;
  configDiag?: any;
  [key: string]: any;
}

export interface WorkspaceContext {
  readonly db: any;
  readonly workspaceId: string;
  readonly workspace: any;
  readonly globalDb: any;
  readonly sessionId: string | null;
  readonly canonicalRoot: string;
  readonly store: WorkspaceStore;
}

export class StoreManager {
  globalDb: any = null;
  globalReady = false;
  stores: Map<string, WorkspaceStore> = new Map();
  locks: Map<string, LockHandle> = new Map();
  closed = false;

  private acquireInto(lockKey: string, dataDir: string, owner: Record<string, any>): LockHandle {
    const existing = this.locks.get(lockKey);
    if (existing) return existing;
    const lock = acquireLock(dataDir, { owner });
    this.locks.set(lockKey, lock);
    return lock;
  }

  private releaseKey(lockKey: string) {
    const lock = this.locks.get(lockKey);
    if (lock) { try { lock.release(); } catch {} this.locks.delete(lockKey); }
  }

  openGlobal(ctx: any, { schemaPath, seedPath, instanceId, pluginVersion = '0.9.0' }: any) {
    if (this.closed) throw new Error('StoreManager is closed');
    if (this.globalReady && this.globalDb) return { db: this.globalDb, created: false };
    const globalDir = ensureGlobalDataDir(ctx);
    const lockKey = canonicalPath(globalDir);
    const isNewLock = !this.locks.has(lockKey);
    this.acquireInto(lockKey, globalDir, { owner: 'piline-global' });
    try {
      const opened = ensureDatabase(prepareGlobalDbPath(ctx), {
        kind: 'global', schemaPath, seedPath,
        instanceId: instanceId || ctx?.profileContext?.name || 'local', pluginVersion,
      });
      this.globalDb = opened.db;
      this.globalReady = true;
      return { db: opened.db, created: opened.created };
    } catch (error) {
      if (isNewLock) this.releaseKey(lockKey);
      throw error;
    }
  }

  getStore(workspacePath: string): WorkspaceStore | null {
    return workspacePath ? (this.stores.get(canonicalPath(workspacePath)) || null) : null;
  }

  /* Resolve the workspace object for a session: registry sessionIds first,
     then any opened store whose agent_sessions binding matches. */
  resolveWorkspace(ctx: any, sessionId?: string | null) {
    const valid = (ctx.workspaceRegistry?.list?.() || []).filter((w: any) => typeof w?.path === 'string' && w.path.trim() !== '');
    if (!valid.length) throw new PilineError('workspace/none', 'Open a workspace first; PiLine needs a workspace for task data.', 503);
    if (!sessionId) return valid[0];
    const hit = valid.find((w: any) => Array.isArray(w.sessionIds) && w.sessionIds.includes(sessionId));
    if (hit) return hit;
    const bound = this.findStoreBySession(sessionId);
    if (bound) return bound.workspace;
    throw new PilineError('workspace/session', 'This session is not attached to a workspace.', 404);
  }

  openWorkspace(ws: any, { schemaPath, seedPath, onOpened }: any): WorkspaceStore {
    if (this.closed) throw new Error('StoreManager is closed');
    const canonicalRoot = canonicalPath(ws.path);
    const existing = this.stores.get(canonicalRoot);
    if (existing) { existing.workspace = ws; return existing; }

    ensureWorkspaceDataDir(ws.path);
    const dataDir = resolveWorkspaceDataDir(ws.path);
    const lockKey = canonicalPath(dataDir);
    this.acquireInto(lockKey, dataDir, { owner: 'piline-workspace', workspace: canonicalRoot });
    try {
      const opened = ensureDatabase(prepareWorkspaceDbPath(ws.path), {
        kind: 'workspace', schemaPath, seedPath, workspaceId: ws.id, workspacePath: ws.path,
      });
      const workspaceId = opened.db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id || ws.id;
      const store: WorkspaceStore = { db: opened.db, workspace: ws, workspaceId, canonicalRoot };
      if (typeof onOpened === 'function') onOpened(store, opened);
      this.stores.set(canonicalRoot, store);
      return store;
    } catch (error) {
      this.releaseKey(lockKey);
      throw error;
    }
  }

  findStoreBySession(sessionId: string): WorkspaceStore | null {
    const sid = String(sessionId);
    for (const store of this.stores.values()) {
      if (store.db.prepare('SELECT 1 FROM agent_sessions WHERE session_id=?').get(sid)) return store;
    }
    return null;
  }

  contextFor(store: WorkspaceStore, sessionId: string | null = null): WorkspaceContext {
    return Object.freeze({
      db: store.db, workspaceId: store.workspaceId, workspace: store.workspace,
      globalDb: this.globalDb, sessionId: sessionId ?? null,
      canonicalRoot: store.canonicalRoot, store,
    });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const store of this.stores.values()) { try { store.db.close(); } catch {} }
    this.stores.clear();
    try { this.globalDb?.close(); } catch {}
    this.globalDb = null;
    this.globalReady = false;
    const locks = [...this.locks.values()].reverse();
    this.locks.clear();
    for (const lock of locks) { try { lock.release(); } catch {} }
  }
}
