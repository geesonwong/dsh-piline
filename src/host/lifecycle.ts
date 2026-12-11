// Thin compatibility re-export over src/host/core/migrator.ts.

export {
  GLOBAL_SCHEMA_VERSION,
  WORKSPACE_SCHEMA_VERSION,
  SCHEMA_VERSION,
  pruneBackups,
  backupWithRotation,
  syncGlobalSkillPackages,
  ensureDatabase,
  openGlobalLifecycle,
  openWorkspaceLifecycle,
} from './core/migrator.js';
