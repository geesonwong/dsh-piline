const TASK_COLUMN_IDS = ["id", "title", "priority", "module", "stage", "owner", "progress", "updated", "status"];
const TASK_REQUIRED_COLUMNS = ["id", "title", "stage", "status"];
const DEFAULT_TASK_COLUMNS = [...TASK_COLUMN_IDS];
const READONLY_WORKSPACE_ACTIONS = /* @__PURE__ */ new Set([
  "skills.stats",
  "skill.read",
  "skill.get",
  "skill.list",
  "task.dir",
  "task.note.get",
  "task.columns.get",
  "workspace.prompt.preview",
  "config.status",
  "piline.diagnostics",
  "workspace.taskDirs.get",
  "agent.chats",
  "agent.chat.preview"
]);
const READONLY_GLOBAL_ACTIONS = /* @__PURE__ */ new Set(["skills.stats", "skill.read"]);
function isReadonlyAction(scope, type, payload) {
  const t = String(type || "");
  if (scope === "global") return READONLY_GLOBAL_ACTIONS.has(t);
  if (READONLY_WORKSPACE_ACTIONS.has(t)) return true;
  return t === "file.open" && (Boolean(payload?.probe) || !payload?.mode || payload.mode === "probe");
}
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
