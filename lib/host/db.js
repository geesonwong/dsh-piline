import { openDatabase, withImmediateTx, readSchemaVersion, backupDatabase, safeVacuumAdopt } from "./core/db.js";
import { openDatabase as openDatabase2 } from "./core/db.js";
import { ensureWorkspaceDataDir, prepareGlobalDbPath, prepareWorkspaceDbPath } from "./core/paths.js";
const openGlobalDatabase = (ctx, env = process.env, home) => openDatabase2(prepareGlobalDbPath(ctx, env, home));
const openWorkspaceDatabase = (ws) => {
  ensureWorkspaceDataDir(ws);
  return openDatabase2(prepareWorkspaceDbPath(ws));
};
export {
  backupDatabase,
  openDatabase,
  openGlobalDatabase,
  openWorkspaceDatabase,
  readSchemaVersion,
  safeVacuumAdopt,
  withImmediateTx
};
