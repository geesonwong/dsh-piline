const TASK_COLUMN_IDS = [
  "id",
  "title",
  "priority",
  "module",
  "stage",
  "owner",
  "progress",
  "updated",
  "status"
];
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
  "workspace.taskDirs.get"
]);
const READONLY_GLOBAL_ACTIONS = /* @__PURE__ */ new Set([
  "skills.stats",
  "skill.read"
]);
function isReadonlyAction(scope, type, payload) {
  const actionType = String(type || "");
  if (scope === "global") return READONLY_GLOBAL_ACTIONS.has(actionType);
  if (READONLY_WORKSPACE_ACTIONS.has(actionType)) return true;
  if (actionType === "file.open") {
    if (payload?.probe) return true;
    const mode = payload?.mode;
    return mode === void 0 || mode === null || mode === "" || mode === "probe";
  }
  return false;
}
export {
  DEFAULT_TASK_COLUMNS,
  READONLY_GLOBAL_ACTIONS,
  READONLY_WORKSPACE_ACTIONS,
  TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS,
  isReadonlyAction
};
