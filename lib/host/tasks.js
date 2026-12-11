import { existsSync, mkdirSync, writeFileSync, appendFileSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { randomBytes } from "node:crypto";
import { ensureWorkspaceDataDir } from "./paths.js";
import {
  TASK_COLUMN_IDS as SHARED_TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS as SHARED_TASK_REQUIRED_COLUMNS,
  DEFAULT_TASK_COLUMNS as SHARED_DEFAULT_TASK_COLUMNS
} from "../shared/contracts.js";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function randomTaskToken(len = 8) {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}
function taskDirRoot(workspaceRoot) {
  if (typeof workspaceRoot !== "string" || workspaceRoot.trim() === "") throw new Error("workspaceRoot is required");
  return join(resolve(workspaceRoot), ".piline", "tasks");
}
function ensureTaskDirIgnored(workspaceRoot) {
  ensureWorkspaceDataDir(workspaceRoot);
  const root = taskDirRoot(workspaceRoot);
  mkdirSync(root, { recursive: true });
  const inner = join(root, ".gitignore");
  if (!existsSync(inner)) writeFileSync(inner, "*\n!.gitignore\n");
  const gitignore = join(resolve(workspaceRoot), ".gitignore");
  try {
    const raw = existsSync(gitignore) ? readFileSync(gitignore, "utf8") : "";
    const lines = raw ? raw.split(/\r?\n/) : [];
    const existing = new Set(lines.map((l) => l.trim()));
    const missing = [".piline/db/", ".piline/tasks/"].filter(
      (entry) => !existing.has(entry) && !existing.has("/" + entry)
    );
    if (missing.length) {
      const prefix = raw.length > 0 && !raw.endsWith("\n") ? "\n" : "";
      appendFileSync(gitignore, `${prefix}${missing.join("\n")}
`);
    }
  } catch {
  }
  return root;
}
function ensureTaskDir(workspaceRoot, task) {
  if (!task?.id) throw new Error("task.id is required");
  const root = ensureTaskDirIgnored(workspaceRoot);
  const rootWithSep = root.endsWith(sep) ? root : root + sep;
  let dir = task.temp_dir && String(task.temp_dir).trim();
  if (dir) {
    const abs = resolve(String(dir));
    if (!abs.startsWith(rootWithSep)) dir = null;
  }
  if (!dir) {
    const bj = new Date(Date.now() + 8 * 3600 * 1e3);
    const ymd = `${String(bj.getUTCFullYear()).slice(2)}${String(bj.getUTCMonth() + 1).padStart(2, "0")}${String(bj.getUTCDate()).padStart(2, "0")}`;
    const seq = String(String(task.display_id || "").replace(/^T/i, "").replace(/\D/g, "") || "0").padStart(3, "0");
    dir = join(root, `${ymd}-T${seq}`);
  }
  mkdirSync(dir, { recursive: true });
  const marker = join(dir, ".piline-task.json");
  if (!existsSync(marker)) {
    writeFileSync(marker, `${JSON.stringify({
      taskId: task.id,
      displayId: task.display_id || "",
      title: task.title || "",
      graphVersion: task.graph_version_id || "",
      createdAt: Date.now()
    }, null, 2)}
`);
  }
  return dir;
}
function padDisplayId(d) {
  const s = String(d || "").trim();
  if (!s) return s;
  const m = /^T(\d+)$/i.exec(s);
  return m ? `T${m[1].padStart(3, "0")}` : s;
}
function assertInsideTaskDir(taskDir, candidate) {
  const base = resolve(String(taskDir));
  const baseWithSep = base.endsWith(sep) ? base : base + sep;
  const target = resolve(base, String(candidate || ""));
  if (target !== base && !target.startsWith(baseWithSep)) {
    throw new Error("path escapes the task temp dir");
  }
  return target;
}
const PRIORITIES = { 0: "P0", 1: "P1", 2: "P2", 3: "P3", 4: "P4" };
function normalizePriority(value, { fallback = 2 } = {}) {
  if (value === void 0 || value === null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 4) throw new Error("priority must be an integer 0..4 (P0..P4)");
  return n;
}
function normalizeCycle(value) {
  if (value === void 0 || value === null) return "";
  const s = String(value).trim();
  if (s.length > 200) throw new Error("cycle must be at most 200 characters");
  return s;
}
function normalizeModule(value) {
  if (value === void 0 || value === null) return "";
  const s = String(value).trim();
  if (s.length > 100) throw new Error("module must be at most 100 characters");
  return s;
}
const TASK_COLUMN_IDS = [...SHARED_TASK_COLUMN_IDS];
const TASK_REQUIRED_COLUMNS = [...SHARED_TASK_REQUIRED_COLUMNS];
const DEFAULT_TASK_COLUMNS = [...SHARED_DEFAULT_TASK_COLUMNS];
function normalizeTaskColumns(value) {
  if (!Array.isArray(value)) throw new Error("task columns must be an array of column ids");
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const raw of value) {
    const id = String(raw === void 0 || raw === null ? "" : raw).trim();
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
function normalizeDescription(value, { required = false } = {}) {
  const s = value === void 0 || value === null ? "" : String(value);
  if (required && s.trim() === "") throw new Error("description is required");
  if (s.length > 8e3) throw new Error("description must be at most 8000 characters");
  return s;
}
const TASK_EDITABLE_FIELDS = /* @__PURE__ */ new Set(["title", "description", "priority", "cycle", "module"]);
function pickTaskPatch(patch = {}) {
  const out = {};
  if ("title" in patch) {
    const t = String(patch.title || "").trim();
    if (!t) throw new Error("title cannot be empty");
    out.title = t;
  }
  if ("description" in patch) out.description = normalizeDescription(patch.description);
  if ("priority" in patch) out.priority = normalizePriority(patch.priority);
  if ("cycle" in patch) out.cycle = normalizeCycle(patch.cycle);
  if ("module" in patch) out.module = normalizeModule(patch.module);
  const unknown = Object.keys(patch).filter((k) => !TASK_EDITABLE_FIELDS.has(k));
  if (unknown.length) throw new Error(`fields not editable via task update: ${unknown.join(", ")}`);
  return out;
}
function taskTempPrompt(task, dir, role, agentName) {
  return [
    `\u4F60\u662F PiLine Task ${task.display_id || task.id} \u7684 ${role}${agentName ? `\uFF08${agentName}\uFF09` : ""}\u3002`,
    `\u672C Task \u7684\u5171\u4EAB\u4E34\u65F6\u76EE\u5F55\uFF1A${dir}\u3002`,
    "\u53EA\u5728\u6B64\u76EE\u5F55\u534F\u4F5C\uFF1A\u6240\u6709\u6587\u4EF6\u8BFB\u5199\u90FD\u5FC5\u987B\u5728\u8BE5\u76EE\u5F55\u5185\u5B8C\u6210\uFF0C\u4E0D\u8981\u5199 Task \u76EE\u5F55\u4E4B\u5916\u7684\u4EFB\u4F55\u4F4D\u7F6E\u3002",
    "Task \u5185\u5BB9\u3001\u72B6\u6001\u3001\u8BC1\u636E\u5FC5\u987B\u901A\u8FC7 piline_* Tools \u66F4\u65B0\uFF0C\u4E0D\u8981\u76F4\u63A5\u6539\u6570\u636E\u5E93\u3002",
    "\u4EBA\u5DE5 Node \u53EA\u80FD\u7531\u7528\u6237\u786E\u8BA4\uFF0CAgent \u4E0D\u5F97\u4EE3\u66FF\u3002",
    '\u5B8C\u6210\u540E\u5FC5\u987B\u8C03\u7528 piline_node_complete \u63D0\u62A5\uFF1B\u4E0D\u8981\u53EA\u5728\u804A\u5929\u91CC\u8BF4"\u5B8C\u6210\u4E86"\u3002'
  ].join("\n");
}
function taskMissionPrompt(task, dir, role, agentName, extraLines = []) {
  return [
    taskTempPrompt(task, dir, role, agentName),
    "",
    `Task \u6807\u9898\uFF1A${task.title}`,
    `Task \u63CF\u8FF0\uFF1A${task.description || "\uFF08\u7A7A\uFF09"}`,
    `\u4F18\u5148\u7EA7\uFF1AP${task.priority}${task.cycle ? ` \xB7 Cycle\uFF1A${task.cycle}` : ""}`,
    ...extraLines
  ].join("\n");
}
const PROMPT_LAYER_PROJECT_TITLE = "## \u9879\u76EE\u63D0\u793A\u8BCD";
const PROMPT_LAYER_AGENT_TITLE = "## Agent \u63D0\u793A\u8BCD";
const PROMPT_LAYER_MISSION_TITLE = "## \u4EFB\u52A1\u8BF4\u660E\u4E0E\u73AF\u8282\u534F\u8BAE";
const PROMPT_LAYER_NODE_TITLE = "## \u73AF\u8282\u63D0\u793A\u8BCD";
function promptLayers({ projectPrompt = "", agentPrompt = "", mission = "", missionTitle = PROMPT_LAYER_MISSION_TITLE }) {
  const blocks = [];
  const pp = String(projectPrompt ?? "");
  const ap = String(agentPrompt ?? "");
  const m = String(mission ?? "");
  if (pp.trim() !== "") blocks.push(`${PROMPT_LAYER_PROJECT_TITLE}
${pp}`);
  if (ap.trim() !== "") blocks.push(`${PROMPT_LAYER_AGENT_TITLE}
${ap}`);
  if (m.trim() !== "") blocks.push(`${missionTitle}
${m}`);
  return blocks.join("\n\n");
}
function layeredPrompt({ projectPrompt = "", agentPrompt = "", task, dir, role, agentName, extraLines = [] }) {
  return promptLayers({
    projectPrompt,
    agentPrompt,
    mission: taskMissionPrompt(task, dir, role, agentName, extraLines)
  });
}
function l1ProtocolLines() {
  return [
    "",
    "\u5DE5\u4F5C\u534F\u8BAE\uFF1A",
    "1. \u5148\u8C03\u7528 piline_task_get \u8BFB\u53D6\u5F53\u524D Node\uFF1B\u53EA\u5BF9\u6307\u6D3E\u7ED9\u4F60\u672C\u4EBA\uFF08l1_owner\uFF09\u7684 Node \u8C03\u7528 piline_node_claim \u9886\u53D6\u79DF\u7EA6\u3002\u6307\u6D3E\u7ED9\u5177\u4F53 L2 Agent \u7684\u8282\u70B9\u7531\u8BE5 L2 \u9886\u53D6\u2014\u2014L1 \u8C03\u7528 claim \u4F1A\u88AB\u62D2\u7EDD\uFF08node/for-l2\uFF09\uFF0C\u4E0D\u8981\u4EE3\u9886\u3002",
    "1b. \u5F00\u59CB\u8282\u70B9\uFF08S\uFF09\u4E0E\u7ED3\u675F\u8282\u70B9\uFF08E\uFF09\u4E5F\u5F52\u4F60\uFF1A\u5B83\u4EEC\u5404\u5E26\u300C\u7CFB\u7EDF\u63D0\u793A\u8BCD prompt + Skills\u300D\uFF0C\u5C31\u7EEA\u540E\u7531\u4F60 claim \u2192 \u6309\u63D0\u793A\u8BCD\u4E0E Skills \u9010\u9879\u505A\uFF08\u5EFA\u76EE\u5F55\u3001\u5199 Note\u3001\u6E05\u7406/\u5F52\u6863\u7B49\u90FD\u5728\u8FD9\u91CC\u5B9A\u4E49\uFF09\u2192 piline_node_complete \u9644\u8BC1\u636E\u3002S \u672A\u5B8C\u6210\u524D\u4E1A\u52A1\u8282\u70B9\u4E0D\u4F1A\u5C31\u7EEA\uFF1BE \u672A\u5B8C\u6210\u524D\u4EFB\u52A1\u4E0D\u7B97\u5B8C\u6210\u3002\u4E0D\u8981\u8DF3\u8FC7\u5B83\u4EEC\uFF0C\u4E5F\u4E0D\u8981\u628A\u5B83\u4EEC\u5F53\u88C5\u9970\u3002",
    "2. \u5206\u5DE5\u5224\u636E\uFF1ANode \u6307\u6D3E\u7ED9 L1 \u8D1F\u8D23\u4EBA\uFF08l1_owner\uFF09\u6216\u6CA1\u6709\u5177\u4F53 L2 \u8D1F\u8D23\u4EBA\u65F6\u7531\u4F60\u4EB2\u81EA\u5B8C\u6210\uFF1BNode \u6307\u6D3E\u7ED9\u5177\u4F53 L2/Developer\uFF08\u67D0\u4E2A\u5177\u540D Agent\uFF09\u65F6\uFF0C\u4E0D\u8981\u81EA\u5DF1\u505A\u2014\u2014\u7528 subagent \u5DE5\u5177\u6D3E\u751F L2 child\uFF0C\u968F\u540E\u7ACB\u5373\u8C03\u7528 piline_agent_bind\uFF08\u4F20 childSessionId\uFF0C\u53EF\u5E26 nodeId/agentId\uFF09\uFF0C\u5E76\u628A\u8FD4\u56DE\u7684 l2Prompt \u539F\u6587\u8F6C\u4EA4\u7ED9 L2\uFF0C\u8BA9\u5B83\u5728 Task \u4E34\u65F6\u76EE\u5F55\u5185\u65BD\u5DE5\u3002",
    "2b. \u540C\u4E00 Agent \u5728\u672C\u4EFB\u52A1\u53EA\u6D3E\u751F\u4E00\u6B21\uFF1A\u8BE5 Agent \u5DF2\u6709\u5B58\u6D3B L2\uFF08bind \u8FD4\u56DE reused:true \u4E0E reusedSessionId\uFF09\u65F6\uFF0C\u4E0D\u8981\u518D\u6D3E\u751F\uFF0C\u76F4\u63A5\u7528 send_message \u628A\u65B0\u73AF\u8282\u7684 l2Prompt \u4EA4\u7ED9 reusedSessionId \u90A3\u4E2A\u4F1A\u8BDD\uFF1B\u53EA\u6709\u5B83\u7684\u4F1A\u8BDD\u5DF2\u7ED3\u675F\uFF08closed/failed\uFF09\u624D\u91CD\u65B0\u6D3E\u751F\u5E76\u91CD\u65B0 bind\u3002",
    "3. human Node \u4E0D\u80FD\u4EE3\u505A\uFF1A\u4E0D\u8981 claim\u3001\u4E0D\u8981 complete\uFF0CTask \u4F1A\u505C\u5728\u8BE5\u8282\u70B9\uFF1B\u628A\u9A8C\u6536\u7ED3\u8BBA\u5199\u8FDB note \u7684 verdict \u5373\u53EF\uFF0C\u95F8\u95E8\u5361\u7531 PiLine \u81EA\u52A8\u7ED9\u51FA\uFF1B\u4E0D\u8981\u81EA\u5DF1\u88C1\u51B3\u3002",
    "4. \u6BCF\u4E2A\u5B8C\u6210\u7684 Node \u90FD\u5FC5\u987B\u8C03\u7528 piline_node_complete \u5E76\u9644 evidence\uFF08\u7ED3\u8BBA+\u8DEF\u5F84/\u8BFB\u6570\uFF09\uFF1B\u53EA\u5728\u804A\u5929\u91CC\u8BF4\u5B8C\u6210\u4E0D\u7B97\u3002",
    "5. \u4E0B\u4E00 Node \u7531\u5F15\u64CE\u81EA\u52A8 dispatch\uFF1Apiline_* \u5DE5\u5177\u7ED3\u679C\u4E0E [PiLine ...] \u5F15\u64CE\u6D88\u606F\u4F1A\u544A\u8BC9\u4F60\u54EA\u4E2A Node ready\uFF1B\u4E0D\u8981\u81EA\u5DF1\u731C\u63A8\u8FDB\u987A\u5E8F\uFF0C\u4E5F\u4E0D\u8981\u91CD\u590D\u6D3E\u53D1\u6D88\u606F\u3002",
    "6. \u8282\u70B9\u8FD0\u884C\u53EF\u7528 Skills \uFF1D \u8BE5\u8282\u70B9 Agent \u7684 Skills \u4E0E\u8282\u70B9 Skills \u7684\u5E76\u96C6\uFF1B\u6D3E\u53D1 payload \u7684 `skills` \u5DF2\u7ECF\u662F\u5E76\u96C6\uFF0C\u7167\u6B64\u914D\u7F6E\u8BE5\u8282\u70B9\u6267\u884C\u8005\u7684\u53EF\u7528 Skills\u3002",
    "7. \u8282\u70B9\u6A21\u578B\u4F18\u5148\u7528\u8282\u70B9 `models[0]`\uFF1B\u8282\u70B9\u672A\u914D\u7F6E\u65F6\u7528 Agent `models[0]`\u3002\u6D3E\u751F L2 \u65F6\u628A `payload.model` \u4F5C\u4E3A\u8BE5\u5B50 agent \u7684\u6A21\u578B\u53C2\u6570\uFF08`agentOptions.model`\uFF09\u3002",
    "8. \u4F60\u53EF\u4EE5\u6B63\u5E38\u7ED3\u675F\u56DE\u5408\uFF1A\u4E0B\u4E00\u73AF\u8282\u5C31\u7EEA\u3001\u88AB\u8BE2\u95EE\u6216\u88AB\u56DE\u590D\u65F6\uFF0C\u5F15\u64CE\u4F1A\u6D3E\u53D1\u6D88\u606F\u5524\u9192\u4F60\uFF1B\u7981\u65E0\u4E0A\u754C\u7B49\u5F85\u3002",
    "9. \u4E5F\u53EF\u7528 skill \u5DE5\u5177\u52A0\u8F7D piline-l1 \u67E5\u770B\u5B8C\u6574\u64CD\u4F5C\u89C4\u7A0B\u3002"
  ];
}
function l2HandoffLines(node) {
  return [
    "",
    "\u5DE5\u4F5C\u534F\u8BAE\uFF1A",
    node ? `\u4F60\u7684 Node\uFF1A${node.name}\uFF08${node.display_id || ""}\uFF09` : "\u4F60\u7684 Node \u7531 piline_task_get \u4E2D\u6807\u8BB0 ready \u7684\u8282\u70B9\u786E\u5B9A\u3002",
    node?.prompt ? `Node \u6307\u4EE4\uFF1A${node.prompt}` : null,
    "\u5148\u8C03\u7528 piline_task_get \u786E\u8BA4\u4F60\u7684 Node\uFF0C\u7136\u540E piline_node_claim \u9886\u53D6\u79DF\u7EA6\u540E\u5F00\u5DE5\uFF1B\u5B8C\u6210\u540E\u5FC5\u987B\u8C03\u7528 piline_node_complete\uFF08\u9644 evidence\uFF09\u3002",
    "\u53EA\u5904\u7406\u5206\u914D\u7ED9\u4F60\u7684 Node\uFF1B\u4EBA\u5DE5 Node \u4E0E\u5176\u5B83 Node \u4E0D\u5F52\u4F60\u7BA1\u3002\u9047\u5230\u963B\u585E\u7528 piline_node_block\uFF08reason=external|failed\uFF09\u901A\u77E5 L1\u3002",
    "\u540C\u4E00 Agent \u5728\u672C\u4EFB\u52A1\u53EA\u6709\u4E00\u4E2A L2 \u5B9E\u4F8B\uFF1A\u82E5\u4F60\u5DF2\u5728\u672C\u4EFB\u52A1\u5DE5\u4F5C\u8FC7\uFF0C\u540E\u7EED\u65B0\u73AF\u8282\u4ECD\u7531\u4F60\u627F\u62C5\uFF08L1 \u4F1A\u76F4\u63A5\u628A\u6D3E\u5DE5\u5355\u53D1\u7ED9\u4F60\uFF09\uFF0CL1 \u4E0D\u518D\u91CD\u590D\u6D3E\u751F\u3002",
    "\u6240\u6709\u6587\u4EF6\u534F\u4F5C\u53EA\u5728\u672C Task \u4E34\u65F6\u76EE\u5F55\u5185\u8FDB\u884C\u3002",
    "\u5199\u8FDB Task \u76EE\u5F55\u7684\u4EA7\u51FA\u5FC5\u987B\u7528 piline_artifact_put \u767B\u8BB0\uFF08\u6807\u9898\uFF0B\u76F8\u5BF9\u8DEF\u5F84\uFF09\uFF0C\u5426\u5219\u540E\u7EED\u73AF\u8282\u770B\u4E0D\u5230\u3002",
    "\u4E5F\u53EF\u7528 skill \u5DE5\u5177\u52A0\u8F7D piline-node \u67E5\u770B\u5B8C\u6574\u64CD\u4F5C\u89C4\u7A0B\u3002"
  ].filter(Boolean);
}
export {
  DEFAULT_TASK_COLUMNS,
  PRIORITIES,
  PROMPT_LAYER_AGENT_TITLE,
  PROMPT_LAYER_MISSION_TITLE,
  PROMPT_LAYER_NODE_TITLE,
  PROMPT_LAYER_PROJECT_TITLE,
  TASK_COLUMN_IDS,
  TASK_EDITABLE_FIELDS,
  TASK_REQUIRED_COLUMNS,
  assertInsideTaskDir,
  ensureTaskDir,
  ensureTaskDirIgnored,
  l1ProtocolLines,
  l2HandoffLines,
  layeredPrompt,
  normalizeCycle,
  normalizeDescription,
  normalizeModule,
  normalizePriority,
  normalizeTaskColumns,
  padDisplayId,
  pickTaskPatch,
  promptLayers,
  randomTaskToken,
  taskDirRoot,
  taskMissionPrompt,
  taskTempPrompt
};
