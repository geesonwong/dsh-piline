// Thin compatibility re-export over src/host/core/paths.ts.

export {
  canonicalPath,
  resolveProfileDir,
  resolveGlobalDataDir,
  resolveGlobalDbPath,
  resolveWorkspaceDataDir,
  resolveWorkspaceDbPath,
  resolveWorkspaceTasksDir,
  legacyWorkspaceDbPaths,
  legacyGlobalDbPaths,
  legacyWorkspaceDbPath,
  legacyGlobalDbPath,
  adoptLegacyDatabase,
  prepareGlobalDbPath,
  prepareWorkspaceDbPath,
  ensureGlobalDataDir,
  ensureWorkspaceDataDir,
  WORKSPACE_GITIGNORE_CONTENT,
  resolvePaths,
} from './core/paths.js';
