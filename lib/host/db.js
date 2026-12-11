import { openDatabase, withImmediateTx, readSchemaVersion, backupDatabase, safeVacuumAdopt } from "./core/db.js";
import { openDatabase as openDatabase2 } from "./core/db.js";
import { ensureWorkspaceDataDir, prepareGlobalDbPath, prepareWorkspaceDbPath } from "./core/paths.js";
function openGlobalDatabase(ctx, env = process.env, home) {
  return openDatabase2(prepareGlobalDbPath(ctx, env, home));
}
function openWorkspaceDatabase(workspaceRoot) {
  ensureWorkspaceDataDir(workspaceRoot);
  return openDatabase2(prepareWorkspaceDbPath(workspaceRoot));
}
export {
  backupDatabase,
  openDatabase,
  openGlobalDatabase,
  openWorkspaceDatabase,
  readSchemaVersion,
  safeVacuumAdopt,
  withImmediateTx
};
