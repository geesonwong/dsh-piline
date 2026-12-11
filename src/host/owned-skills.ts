// Thin compatibility re-export over src/host/domain/skills-config.ts.
export {
  protocolSkillNames, defaultSystemSkillDirs, discoverSystemSkillNames,
  discoverSystemSkills, fallbackReservedSkillNames, findProjectRoot,
  workspaceSkillDir, workspaceSkillDirs, writeSkillDirAtomic, writeOwnedSkills,
  writeWorkspaceSkill, removeWorkspaceSkill, readWorkspaceSkill,
  findSystemSkillDir, findWorkspaceSkillDir, readSkillDirContents,
  discoverWorkspaceSkills,
} from './domain/skills-config.js';
export * from '../shared/owned-skills.js';
