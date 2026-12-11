// Thin compatibility re-export over src/host/domain/task-engine.ts.
export {
  randomTaskToken, taskDirRoot, ensureTaskDirIgnored, ensureTaskDir,
  padDisplayId, assertInsideTaskDir, PRIORITIES, normalizePriority,
  normalizeCycle, normalizeModule, TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS,
  DEFAULT_TASK_COLUMNS, normalizeTaskColumns, normalizeDescription,
  TASK_EDITABLE_FIELDS, pickTaskPatch, taskTempPrompt, taskMissionPrompt,
  PROMPT_LAYER_PROJECT_TITLE, PROMPT_LAYER_AGENT_TITLE,
  PROMPT_LAYER_MISSION_TITLE, PROMPT_LAYER_NODE_TITLE,
  promptLayers, layeredPrompt, l1ProtocolLines, l2HandoffLines,
} from './domain/task-engine.js';
