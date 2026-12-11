// Thin compatibility re-export over src/host/core/db.ts.

export { openDatabase, withImmediateTx, readSchemaVersion, backupDatabase, safeVacuumAdopt } from './core/db.js';
import { openDatabase } from './core/db.js';
import { ensureWorkspaceDataDir, prepareGlobalDbPath, prepareWorkspaceDbPath } from './core/paths.js';

export function openGlobalDatabase(ctx: any, env: any = process.env, home?: string) {
  return openDatabase(prepareGlobalDbPath(ctx, env, home));
}

export function openWorkspaceDatabase(workspaceRoot: string) {
  ensureWorkspaceDataDir(workspaceRoot);
  return openDatabase(prepareWorkspaceDbPath(workspaceRoot));
}
