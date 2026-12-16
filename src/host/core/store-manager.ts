// Database connection, file-lock, and workspace-resolution manager keyed by canonicalPath(ws.path).
import { acquireLock, type LockHandle } from './lock.js';
import { ensureDatabase } from './migrator.js';
import { canonicalPath, ensureGlobalDataDir, ensureWorkspaceDataDir, prepareGlobalDbPath, prepareWorkspaceDbPath, resolveWorkspaceDataDir } from './paths.js';
import { PilineError } from './errors.js';
import type { Row } from '../../shared/action-contracts.js';
type Db = { prepare(sql: string): { get(...p: unknown[]): Row | undefined; all(...p: unknown[]): Row[]; run(...p: unknown[]): unknown }; close(): unknown };

export interface WorkspaceStore { db: Db; workspace: Row; workspaceId: string; canonicalRoot: string; configDiag?: Row; [key: string]: any; }
export interface WorkspaceContext { readonly db: Db; readonly workspaceId: string; readonly workspace: Row; readonly globalDb: Db; readonly sessionId: string | null; readonly canonicalRoot: string; readonly store: WorkspaceStore; }

export class StoreManager {
  globalDb: Db | null = null; globalReady = false; closed = false;
  stores = new Map<string, WorkspaceStore>();
  locks = new Map<string, LockHandle>();

  private withDirLock<T>(dataDir: string, owner: Record<string, any>, fn: () => T): T {
    const lockKey = canonicalPath(dataDir), isNew = !this.locks.has(lockKey);
    if (isNew) this.locks.set(lockKey, acquireLock(dataDir, { owner }));
    try { return fn(); }
    catch (error) {
      if (isNew) { const lock = this.locks.get(lockKey); if (lock) { try { lock.release(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } this.locks.delete(lockKey); } }
      throw error;
    }
  }
  openGlobal(ctx: Row, { schemaPath, seedPath, instanceId, pluginVersion = __PLUGIN_VERSION__ }: Row) {
    if (this.closed) throw new Error('StoreManager is closed');
    if (this.globalReady && this.globalDb) return { db: this.globalDb, created: false };
    return this.withDirLock(ensureGlobalDataDir(ctx), { owner: 'piline-global' }, () => {
      const opened = ensureDatabase(prepareGlobalDbPath(ctx), { kind: 'global', schemaPath, seedPath, instanceId: instanceId || ctx?.profileContext?.name || 'local', pluginVersion });
      this.globalDb = opened.db; this.globalReady = true;
      return { db: opened.db, created: opened.created };
    });
  }
  getStore(workspacePath: string): WorkspaceStore | null { return workspacePath ? (this.stores.get(canonicalPath(workspacePath)) || null) : null; }
  resolveWorkspace(ctx: Row, sessionId?: string | null) {
    const valid = (ctx.workspaceRegistry?.list?.() || []).filter((w: Row) => typeof w?.path === 'string' && w.path.trim() !== '');
    if (!valid.length) throw new PilineError('workspace/none', 'Open a workspace first; PiLine needs a workspace for task data.', 503);
    if (!sessionId) return valid[0];
    const hit = valid.find((w: Row) => Array.isArray(w.sessionIds) && w.sessionIds.includes(sessionId)) || this.findStoreBySession(sessionId)?.workspace;
    if (hit) return hit;
    throw new PilineError('workspace/session', 'This session is not attached to a workspace.', 404);
  }
  openWorkspace(ws: Row, { schemaPath, seedPath, onOpened }: Row): WorkspaceStore {
    if (this.closed) throw new Error('StoreManager is closed');
    const canonicalRoot = canonicalPath(ws.path), existing = this.stores.get(canonicalRoot);
    if (existing) { existing.workspace = ws; return existing; }
    ensureWorkspaceDataDir(ws.path);
    return this.withDirLock(resolveWorkspaceDataDir(ws.path), { owner: 'piline-workspace', workspace: canonicalRoot }, () => {
      const opened = ensureDatabase(prepareWorkspaceDbPath(ws.path), { kind: 'workspace', schemaPath, seedPath, workspaceId: ws.id, workspacePath: ws.path });
      const workspaceId = opened.db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id || ws.id;
      const store: WorkspaceStore = { db: opened.db, workspace: ws, workspaceId, canonicalRoot };
      if (typeof onOpened === 'function') onOpened(store, opened);
      this.stores.set(canonicalRoot, store);
      return store;
    });
  }
  findStoreBySession(sessionId: string): WorkspaceStore | null {
    const sid = String(sessionId);
    for (const store of this.stores.values()) if (store.db.prepare('SELECT 1 FROM agent_sessions WHERE session_id=?').get(sid)) return store;
    return null;
  }
  contextFor(store: WorkspaceStore, sessionId: string | null = null): WorkspaceContext {
    return Object.freeze({ db: store.db, workspaceId: store.workspaceId, workspace: store.workspace, globalDb: this.globalDb as Db, sessionId: sessionId ?? null, canonicalRoot: store.canonicalRoot, store });
  }
  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const store of this.stores.values()) { try { store.db.close(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
    this.stores.clear();
    try { this.globalDb?.close(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    this.globalDb = null; this.globalReady = false;
    const locks = [...this.locks.values()].reverse();
    this.locks.clear();
    for (const lock of locks) { try { lock.release(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
  }
}
