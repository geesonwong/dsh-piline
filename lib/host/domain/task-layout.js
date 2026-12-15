import { join, resolve, sep } from "node:path";
import { DEFAULT_TASK_COLUMNS as SHARED_DEF_COLS, TASK_COLUMN_IDS as SHARED_COL_IDS, TASK_REQUIRED_COLUMNS as SHARED_REQ_COLS } from "../../shared/contracts.js";
const TASK_COLUMN_IDS = [...SHARED_COL_IDS], TASK_REQUIRED_COLUMNS = [...SHARED_REQ_COLS], DEFAULT_TASK_COLUMNS = [...SHARED_DEF_COLS];
const PROMPT_LAYER_PROJECT_TITLE = "## 项目提示词", PROMPT_LAYER_AGENT_TITLE = "## Agent 提示词";
const PROMPT_LAYER_MISSION_TITLE = "## 任务说明与环节协议", PROMPT_LAYER_NODE_TITLE = "## 环节提示词";
const withSep = (p) => p.endsWith(sep) ? p : p + sep;
function taskDirRoot(ws) {
  if (typeof ws !== "string" || !ws.trim()) throw new Error("workspaceRoot is required");
  return join(resolve(ws), ".piline", "tasks");
}
function assertInsideTaskDir(taskDir, candidate) {
  const base = resolve(String(taskDir)), target = resolve(base, String(candidate || ""));
  if (target !== base && !target.startsWith(withSep(base))) throw new Error("path escapes the task temp dir");
  return target;
}
function normalizeTaskColumns(value) {
  if (!Array.isArray(value)) throw new Error("task columns must be an array of column ids");
  const out = [], seen = /* @__PURE__ */ new Set();
  for (const raw of value) {
    const id = String(raw ?? "").trim();
    if (!id) throw new Error("task columns contains an empty column id");
    if (!TASK_COLUMN_IDS.includes(id)) throw new Error(`unknown task column: ${id}`);
    if (seen.has(id)) throw new Error(`duplicate task column: ${id}`);
    seen.add(id);
    out.push(id);
  }
  const missing = TASK_REQUIRED_COLUMNS.filter((id) => !seen.has(id));
  if (missing.length) throw new Error(`required task columns cannot be removed: ${missing.join(", ")}`);
  return out;
}
const promptLayers = ({ projectPrompt = "", agentPrompt = "", mission = "", missionTitle = PROMPT_LAYER_MISSION_TITLE }) => [String(projectPrompt ?? "").trim() && `${PROMPT_LAYER_PROJECT_TITLE}
${projectPrompt}`, String(agentPrompt ?? "").trim() && `${PROMPT_LAYER_AGENT_TITLE}
${agentPrompt}`, String(mission ?? "").trim() && `${missionTitle}
${mission}`].filter(Boolean).join("\n\n");
export {
  DEFAULT_TASK_COLUMNS,
  PROMPT_LAYER_AGENT_TITLE,
  PROMPT_LAYER_MISSION_TITLE,
  PROMPT_LAYER_NODE_TITLE,
  PROMPT_LAYER_PROJECT_TITLE,
  TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS,
  assertInsideTaskDir,
  normalizeTaskColumns,
  promptLayers,
  taskDirRoot,
  withSep
};
