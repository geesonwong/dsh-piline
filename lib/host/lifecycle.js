import {
  GLOBAL_SCHEMA_VERSION,
  WORKSPACE_SCHEMA_VERSION,
  SCHEMA_VERSION,
  pruneBackups,
  backupWithRotation,
  syncGlobalSkillPackages,
  ensureDatabase,
  openGlobalLifecycle,
  openWorkspaceLifecycle
} from "./core/migrator.js";
export {
  GLOBAL_SCHEMA_VERSION,
  SCHEMA_VERSION,
  WORKSPACE_SCHEMA_VERSION,
  backupWithRotation,
  ensureDatabase,
  openGlobalLifecycle,
  openWorkspaceLifecycle,
  pruneBackups,
  syncGlobalSkillPackages
};
