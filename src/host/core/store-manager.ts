// Database connection & file-lock manager keyed by canonicalPath(ws.path).
// Produces immutable WorkspaceContext snapshots for request/tool execution and
// cleanly releases every database handle and lock on close().

import { acquireLock, type LockHandle } from './lock.js';
import { ensureDatabase } from './migrator.js';
import {
  canonicalPath,
  ensureGlobalDataDir,
  ensureWorkspaceDataDir,
  prepareGlobalDbPath,
  prepareWorkspaceDbPath,
  resolveWorkspaceDataDir,
} from './paths.js';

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

  openGlobal(ctx: any, { schemaPath, seedPath, instanceId, pluginVersion = '0.9.0' }: any): { db: any; created: boolean } {
    if (this.closed) throw new Error('StoreManager is closed');
    if (this.globalReady && this.globalDb) return { db: this.globalDb, created: false };

    const globalDir = ensureGlobalDataDir(ctx);
    const lockKey = canonicalPath(globalDir);
    let lock = this.locks.get(lockKey);
    const acquiredHere = !lock;
    if (!lock) {
      lock = acquireLock(globalDir, { owner: { owner: 'piline-global' } });
      this.locks.set(lockKey, lock);
    }
    try {
      const opened = ensureDatabase(prepareGlobalDbPath(ctx), {
        kind: 'global',
        schemaPath,
        seedPath,
        instanceId: instanceId || ctx?.profileContext?.name || 'local',
        pluginVersion,
      });
      this.globalDb = opened.db;
      this.globalReady = true;
      return { db: opened.db, created: opened.created };
    } catch (error) {
      if (acquiredHere && lock) {
        try { lock.release(); } catch {}
        this.locks.delete(lockKey);
      }
      throw error;
    }
  }

  getStore(workspacePath: string): WorkspaceStore | null {
    if (!workspacePath) return null;
    return this.stores.get(canonicalPath(workspacePath)) || null;
  }

  openWorkspace(ws: any, { schemaPath, seedPath, onOpened }: any): WorkspaceStore {
    if (this.closed) throw new Error('StoreManager is closed');
    const canonicalRoot = canonicalPath(ws.path);
    const existing = this.stores.get(canonicalRoot);
    if (existing) {
      existing.workspace = ws;
      return existing;
    }

    ensureWorkspaceDataDir(ws.path);
    const dataDir = resolveWorkspaceDataDir(ws.path);
    const lockKey = canonicalPath(dataDir);
    const lock = acquireLock(dataDir, { owner: { owner: 'piline-workspace', workspace: canonicalRoot } });
    this.locks.set(lockKey, lock);
    try {
      const opened = ensureDatabase(prepareWorkspaceDbPath(ws.path), {
        kind: 'workspace',
        schemaPath,
        seedPath,
        workspaceId: ws.id,
        workspacePath: ws.path,
      });
      const workspaceId = opened.db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id || ws.id;
      const store: WorkspaceStore = {
        db: opened.db,
        workspace: ws,
        workspaceId,
        canonicalRoot,
      };
      if (typeof onOpened === 'function') onOpened(store, opened);
      this.stores.set(canonicalRoot, store);
      return store;
    } catch (error) {
      try { lock.release(); } catch {}
      this.locks.delete(lockKey);
      throw error;
    }
  }

  findStoreBySession(sessionId: string): WorkspaceStore | null {
    const sid = String(sessionId);
    for (const store of this.stores.values()) {
      const bound = store.db.prepare('SELECT 1 FROM agent_sessions WHERE session_id=?').get(sid);
      if (bound) return store;
    }
    return null;
  }

  contextFor(store: WorkspaceStore, sessionId: string | null = null): WorkspaceContext {
    return Object.freeze({
      db: store.db,
      workspaceId: store.workspaceId,
      workspace: store.workspace,
      globalDb: this.globalDb,
      sessionId: sessionId ?? null,
      canonicalRoot: store.canonicalRoot,
      store,
    });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const store of this.stores.values()) {
      try { store.db.close(); } catch {}
    }
    this.stores.clear();
    try { this.globalDb?.close(); } catch {}
    this.globalDb = null;
    this.globalReady = false;
    const locks = [...this.locks.values()].reverse();
    this.locks.clear();
    for (const lock of locks) {
      try { lock.release(); } catch {}
    }
  }
}
