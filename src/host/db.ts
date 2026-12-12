// Thin compatibility re-export over src/host/core/db.ts.
export { openDatabase, withImmediateTx, readSchemaVersion, backupDatabase, safeVacuumAdopt } from './core/db.js';
import { openDatabase } from './core/db.js';
import { ensureWorkspaceDataDir, prepareGlobalDbPath, prepareWorkspaceDbPath } from './core/paths.js';

export const openGlobalDatabase = (ctx: any, env: any = process.env, home?: string) => openDatabase(prepareGlobalDbPath(ctx, env, home));
export const openWorkspaceDatabase = (ws: string) => { ensureWorkspaceDataDir(ws); return openDatabase(prepareWorkspaceDbPath(ws)); };
