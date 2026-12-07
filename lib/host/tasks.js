import { existsSync, mkdirSync, writeFileSync, appendFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function randomTaskToken(len = 8) {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}
function taskDirRoot(workspaceRoot) {
  if (typeof workspaceRoot !== "string" || workspaceRoot.trim() === "") throw new Error("workspaceRoot is required");
  return join(resolve(workspaceRoot), "dsh-piline");
}
function ensureTaskDirIgnored(workspaceRoot) {
  const root = taskDirRoot(workspaceRoot);
  mkdirSync(root, { recursive: true });
  const inner = join(root, ".gitignore");
  if (!existsSync(inner)) writeFileSync(inner, "*\n!.gitignore\n");
  const gitignore = join(resolve(workspaceRoot), ".gitignore");
  try {
    let lines = [];
    if (existsSync(gitignore)) lines = readFileSync(gitignore, "utf8").split("\n");
    if (!lines.some((l) => l.trim() === "dsh-piline/" || l.trim() === "/dsh-piline/")) {
      appendFileSync(gitignore, lines.length && lines[lines.length - 1].trim() !== "" ? "\ndsh-piline/\n" : "dsh-piline/\n");
    }
  } catch {
  }
  return root;
}
function ensureTaskDir(workspaceRoot, task) {
  if (!task?.id) throw new Error("task.id is required");
  const root = ensureTaskDirIgnored(workspaceRoot);
  let dir = task.temp_dir && String(task.temp_dir).trim();
  if (dir) {
    const abs = resolve(String(dir));
    if (!abs.startsWith(root)) dir = null;
  }
  if (!dir) {
    dir = join(root, randomTaskToken(8));
    let guard = 0;
    while (existsSync(dir) && guard++ < 8) dir = join(root, randomTaskToken(8));
  }
  mkdirSync(dir, { recursive: true });
  for (const sub of ["notes", "artifacts", "work"]) mkdirSync(join(dir, sub), { recursive: true });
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
function assertInsideTaskDir(taskDir, candidate) {
  const base = resolve(String(taskDir));
  const target = resolve(base, String(candidate || ""));
  if (target !== base && !target.startsWith(base + "/")) {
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
function normalizeDescription(value, { required = false } = {}) {
  const s = value === void 0 || value === null ? "" : String(value);
  if (required && s.trim() === "") throw new Error("description is required");
  if (s.length > 8e3) throw new Error("description must be at most 8000 characters");
  return s;
}
const TASK_EDITABLE_FIELDS = /* @__PURE__ */ new Set(["title", "description", "priority", "cycle"]);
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
function l1ProtocolLines() {
  return [
    "",
    "\u5DE5\u4F5C\u534F\u8BAE\uFF1A",
    "1. \u5148\u8C03\u7528 piline_task_get \u8BFB\u53D6\u5F53\u524D Node\uFF1B\u5BF9\u4F60\u8981\u505A\u7684 Node \u5148\u8C03\u7528 piline_node_claim \u9886\u53D6\u79DF\u7EA6\uFF0C\u518D\u5F00\u5DE5\u3002",
    "2. \u5206\u5DE5\u5224\u636E\uFF1ANode \u6307\u6D3E\u7ED9 L1 \u8D1F\u8D23\u4EBA\uFF08l1_owner\uFF09\u6216\u6CA1\u6709\u5177\u4F53 L2 \u8D1F\u8D23\u4EBA\u65F6\u7531\u4F60\u4EB2\u81EA\u5B8C\u6210\uFF1BNode \u6307\u6D3E\u7ED9\u5177\u4F53 L2/Developer\uFF08\u5982 developer/designer/researcher\uFF09\u65F6\uFF0C\u4E0D\u8981\u81EA\u5DF1\u505A\u2014\u2014\u7528 subagent \u5DE5\u5177\u6D3E\u751F L2 child\uFF0C\u968F\u540E\u7ACB\u5373\u8C03\u7528 piline_agent_bind\uFF08\u4F20 childSessionId\uFF0C\u53EF\u5E26 nodeId/agentId\uFF09\uFF0C\u5E76\u628A\u8FD4\u56DE\u7684 l2Prompt \u539F\u6587\u8F6C\u4EA4\u7ED9 L2\uFF0C\u8BA9\u5B83\u5728 Task \u4E34\u65F6\u76EE\u5F55\u5185\u65BD\u5DE5\u3002",
    "3. human Node \u4E0D\u80FD\u4EE3\u505A\uFF1A\u4E0D\u8981 claim\u3001\u4E0D\u8981 complete\uFF0CTask \u4F1A\u505C\u5728\u8BE5\u8282\u70B9\uFF1B\u7528 piline_human_card \u63A8\u9001\u81EA\u5B9A\u4E49\u4EBA\u5DE5\u95F8\u95E8\u5361\uFF08\u9996\u9009\uFF09\u6216 piline_human_gate\uFF1B\u4E0D\u8981\u81EA\u5DF1\u88C1\u51B3\u3002",
    "4. \u6BCF\u4E2A\u5B8C\u6210\u7684 Node \u90FD\u5FC5\u987B\u8C03\u7528 piline_node_complete \u5E76\u9644 evidence\uFF08\u7ED3\u8BBA+\u8DEF\u5F84/\u8BFB\u6570\uFF09\uFF1B\u53EA\u5728\u804A\u5929\u91CC\u8BF4\u5B8C\u6210\u4E0D\u7B97\u3002",
    "5. \u4E0B\u4E00 Node \u7531\u5F15\u64CE\u81EA\u52A8 dispatch\uFF1Apiline_* \u5DE5\u5177\u7ED3\u679C\u4E0E [PiLine ...] \u5F15\u64CE\u6D88\u606F\u4F1A\u544A\u8BC9\u4F60\u54EA\u4E2A Node ready\uFF1B\u4E0D\u8981\u81EA\u5DF1\u731C\u63A8\u8FDB\u987A\u5E8F\uFF0C\u4E5F\u4E0D\u8981\u91CD\u590D\u6D3E\u53D1\u6D88\u606F\u3002"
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
    "\u6240\u6709\u6587\u4EF6\u534F\u4F5C\u53EA\u5728\u672C Task \u4E34\u65F6\u76EE\u5F55\u5185\u8FDB\u884C\u3002"
  ].filter(Boolean);
}
export {
  PRIORITIES,
  TASK_EDITABLE_FIELDS,
  assertInsideTaskDir,
  ensureTaskDir,
  ensureTaskDirIgnored,
  l1ProtocolLines,
  l2HandoffLines,
  normalizeCycle,
  normalizeDescription,
  normalizePriority,
  pickTaskPatch,
  randomTaskToken,
  taskDirRoot,
  taskMissionPrompt,
  taskTempPrompt
};
