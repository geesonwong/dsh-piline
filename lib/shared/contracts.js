const TASK_COLUMN_IDS = ["id", "title", "priority", "module", "stage", "owner", "progress", "updated", "status"];
const TASK_REQUIRED_COLUMNS = ["id", "title", "stage", "status"];
const DEFAULT_TASK_COLUMNS = [...TASK_COLUMN_IDS];
import { READONLY_WORKSPACE_ACTIONS, READONLY_GLOBAL_ACTIONS, isReadonlyAction } from "./action-contracts.js";
const sessionKeyBase = (agentId) => String(agentId || "").replace(/^clone:agent:/i, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "x";
const sessionKeyOf = (agentId) => "s_" + sessionKeyBase(agentId);
export {
  DEFAULT_TASK_COLUMNS,
  READONLY_GLOBAL_ACTIONS,
  READONLY_WORKSPACE_ACTIONS,
  TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS,
  isReadonlyAction,
  sessionKeyBase,
  sessionKeyOf
};
