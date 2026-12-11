// Thin compatibility re-export over src/host/domain/skills-config.ts.
export {
  AGENT_FILE_FORMAT, WORKFLOW_FILE_FORMAT, resolveConfigDir, resolveConfigDirs,
  ensureConfigDirs, safeFileStem, shortHash, writeJsonAtomic, removeJsonFile,
  listConfigFiles, readConfigFile, fileExists,
} from './domain/skills-config.js';
