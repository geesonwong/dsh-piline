// 任务域门面：service.ts / actions.ts 以 `import * as Task` 聚合引用任务域，保持单一调用面。
// 2026-12-23 由原 1029 行 task-engine.ts 按职责拆分为 task-fields / task-prompts / task-skills / node-advance / task-lifecycle / task-actions，此处只做纯 re-export。
export { applyTaskPatchDomain, pickTaskPatch, updateTaskFieldsDomain } from './task-fields.js';
export { assertTaskSkillsAvailableDomain, effectiveNodeRuntime, pendingSkillsForTask } from './task-skills.js';
export { reconcileTasks } from './node-advance.js';
export { applyHumanGateDomain, applyReworkDomain, archiveTaskDomain, completeTaskDomain, createTaskRowDomain, pauseTaskDomain, resolveBlockedDomain, resumeTaskDomain, runTaskDomain, startTaskDomain, terminateTaskDomain, upgradeTaskDomain } from './task-lifecycle.js';
export { agentNoteDomain, blockNodeDomain, claimNodeDomain, completeNodeDomain, getTaskForAgentDomain, listArtifactsDomain, putArtifactDomain, taskDirForDomain, taskNoteGetDomain, taskNoteSetDomain } from './task-actions.js';
