import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename, dirname, isAbsolute, join } from "node:path";
import { readSchemaVersion, withImmediateTx } from "./db.js";
import { acquireLock } from "./lock.js";
import { ensureDatabase } from "./lifecycle.js";
import { enqueueDispatch, recordRevision } from "./dispatch.js";
import { buildAgentTree } from "./tree.js";
import {
  ownedSkillNames,
  ownedSkillNamesNeedingCatalog,
  embeddedOwnedSkillNames,
  ownedSkillsConflictErrors,
  parseOwnedSkills,
  RESERVED_SKILL_SOURCES,
  looksBinary,
  fallbackReservedSkillNames,
  findProjectRoot,
  validateOwnedSkills,
  writeOwnedSkills,
  validateOwnedSkillRefs,
  compactOwnedSkills,
  skillDescriptionOf,
  discoverWorkspaceSkills,
  writeWorkspaceSkill,
  removeWorkspaceSkill,
  readWorkspaceSkill,
  SKILL_NAME_RE,
  discoverSystemSkills,
  protocolSkillNames,
  workspaceSkillDir,
  workspaceSkillDirs,
  defaultSystemSkillDirs,
  findSystemSkillDir,
  findWorkspaceSkillDir,
  readSkillDirContents
} from "./owned-skills.js";
import {
  ensureTaskDir,
  assertInsideTaskDir,
  normalizePriority,
  normalizeCycle,
  normalizeDescription,
  normalizeModule,
  padDisplayId,
  pickTaskPatch,
  taskTempPrompt,
  l1ProtocolLines,
  l2HandoffLines,
  layeredPrompt,
  promptLayers,
  PROMPT_LAYER_NODE_TITLE,
  DEFAULT_TASK_COLUMNS,
  TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS,
  normalizeTaskColumns,
  taskDirRoot
} from "./tasks.js";
import {
  ensureWorkspaceDataDir,
  prepareGlobalDbPath,
  prepareWorkspaceDbPath,
  resolveGlobalDataDir,
  resolveGlobalDbPath,
  resolveProfileDir,
  resolveWorkspaceDataDir,
  resolveWorkspaceDbPath
} from "./paths.js";
import {
  AGENT_FILE_FORMAT,
  WORKFLOW_FILE_FORMAT,
  ensureConfigDirs,
  listConfigFiles,
  readConfigFile,
  removeJsonFile,
  resolveConfigDirs,
  safeFileStem,
  shortHash,
  writeJsonAtomic
} from "./config-files.js";
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const GLOBAL_SCHEMA = join(ROOT, "db/global/schema.sql");
const WORKSPACE_SCHEMA = join(ROOT, "db/workspace/schema.sql");
const WORKSPACE_SEED = join(ROOT, "db/workspace/seed.sql");
const GLOBAL_DESIGN = join(ROOT, "db/global/design.sql");
const GLOBAL_SEED = join(ROOT, "db/global/seed.sql");
const BUILTIN_PRESETS = join(ROOT, "presets");
const BUILTIN_PRESETS_KEY = "builtin_presets";
const STATUS_PUSH_WINDOW_MS = 1e3;
const iso = (ms) => ms ? new Date(Number(ms)).toISOString() : null;
const statusOf = (s) => ({ not_started: "todo", running: "running", blocked: "blocked", completed: "done", terminated: "terminated" })[s] || s;
function parseTaskNote(raw) {
  if (raw == null || raw === "") return {};
  if (typeof raw === "object") return raw;
  try {
    const v = JSON.parse(String(raw));
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}
function validateNotePatch(patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new PilineError("task.note/invalid", "patch \u5FC5\u987B\u662F\u5355\u5C42\u5BF9\u8C61\uFF08key \u2192 \u5B57\u7B26\u4E32\u6216 null\uFF09\u3002", 400);
  const KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/;
  const entries = Object.entries(patch);
  if (entries.length > 200) throw new PilineError("task.note/invalid", `\u4E00\u6B21\u6700\u591A\u5199\u5165 200 \u4E2A\u952E\uFF08\u6536\u5230 ${entries.length}\uFF09\u3002`, 400);
  for (const [k, v] of entries) {
    if (!KEY_RE.test(k)) throw new PilineError("task.note/invalid", `\u7B14\u8BB0\u952E\u300C${k}\u300D\u4E0D\u5408\u6CD5\uFF1A\u957F\u5EA6 1\u201364 \u4E14\u53EA\u5141\u8BB8\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u70B9\u3001\u4E0B\u5212\u7EBF\u3001\u8FDE\u5B57\u7B26\u3002`, 400);
    if (v !== null && typeof v !== "string") throw new PilineError("task.note/invalid", `\u7B14\u8BB0\u952E\u300C${k}\u300D\u7684\u503C\u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u6216 null\uFF08\u5220\u9664\uFF09\u3002`, 400);
    if (typeof v === "string") {
      const bytes = Buffer.byteLength(v, "utf8");
      if (bytes > 4096) throw new PilineError("task.note/invalid", `\u7B14\u8BB0\u952E\u300C${k}\u300D\u7684\u503C\u8D85\u8FC7 4KB \u4E0A\u9650\uFF08${bytes} \u5B57\u8282\uFF09\u3002`, 400);
    }
  }
}
const parseModels = (raw) => {
  try {
    const v = JSON.parse(String(raw || "[]"));
    return Array.isArray(v) ? v.map((x) => String(x || "").trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
};
const sanitizeModels = (input) => {
  const list = Array.isArray(input) ? input : input === void 0 || input === null || input === "" ? [] : [input];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of list) {
    const v = String(raw || "").trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v.slice(0, 120));
    if (out.length >= 12) break;
  }
  return out;
};
const agentModels = (row) => {
  const models = parseModels(row?.models_json ?? row?.modelsJson);
  if (!models.length && row?.model) models.push(String(row.model));
  return models;
};
const ROLE_CN_TOKEN = { "\u4EA7\u54C1\u7B56\u5212": "pm", "\u5F00\u53D1": "dev", "\u9A8C\u6536": "aud", "\u67B6\u6784": "arch", "\u8BBE\u8BA1": "design", "\u8C03\u7814": "research" };
const asciiToken = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
function instanceRoleToken(a) {
  const paren = String(a?.display_name || "").match(/[（(]\s*([A-Za-z]{1,12})\s*[)）]/);
  if (paren && asciiToken(paren[1])) return asciiToken(paren[1]);
  const role = String(a?.role || "");
  const roleAscii = role.match(/[A-Za-z]{2,12}/g)?.map(asciiToken).filter((t) => t && t !== "agent");
  if (roleAscii?.length) return roleAscii[roleAscii.length - 1];
  for (const [cn, tok] of Object.entries(ROLE_CN_TOKEN)) if (role.includes(cn)) return tok;
  return asciiToken(a?.name) || "agent";
}
const taskNumOf = (displayId) => String(displayId || "").replace(/\D/g, "").padStart(3, "0") || "000";
const instanceHandleOf = (displayId, roleToken) => `T${taskNumOf(displayId)}-${roleToken}`;
const dshSpawnNameOf = (handle) => String(handle || "").toLowerCase().replace(/^[^a-z]+/, "");
const l1DisplayName = (displayId, title) => {
  const t = String(title || "").replace(/\s+/g, " ").trim();
  return `${taskNumOf(displayId)}-${t.length > 30 ? t.slice(0, 30) + "\u2026" : t}`;
};
const NODE_LIST_MAX = 50;
const NODE_ITEM_MAX = 120;
const RUNTIME_SKILL_MAX = 200;
const parseNodeList = (raw) => {
  if (Array.isArray(raw)) return raw;
  try {
    const value = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};
function sanitizeNodeList(input) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of parseNodeList(input)) {
    const value = String(item ?? "").trim().slice(0, NODE_ITEM_MAX);
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
    if (out.length >= NODE_LIST_MAX) break;
  }
  return out;
}
const nodeListJson = (input) => JSON.stringify(sanitizeNodeList(input));
const nodeSkills = (node) => sanitizeNodeList(node?.skills_json ?? node?.skillsJson ?? node?.skills);
const nodeModels = (node) => sanitizeNodeList(node?.models_json ?? node?.modelsJson ?? node?.models);
function mergeSkills(agentSkills, nodeSkillList) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of [...Array.isArray(agentSkills) ? agentSkills : [], ...Array.isArray(nodeSkillList) ? nodeSkillList : []]) {
    const value = String(item ?? "").trim().slice(0, NODE_ITEM_MAX);
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
    if (out.length >= RUNTIME_SKILL_MAX) break;
  }
  return out;
}
function nodeExportView(row) {
  const { skillsJson, modelsJson, ownedSkillsJson, skills_json, models_json, owned_skills_json, ...rest } = row || {};
  return {
    ...rest,
    skills: sanitizeNodeList(skillsJson ?? skills_json),
    models: sanitizeNodeList(modelsJson ?? models_json),
    ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json)
  };
}
function nodeView(row) {
  const { skillsJson, modelsJson, skills_json, models_json, ownedSkillsJson, owned_skills_json, ...rest } = row || {};
  return {
    ...rest,
    role: row?.nodeRole,
    skills: sanitizeNodeList(skillsJson ?? skills_json),
    models: sanitizeNodeList(modelsJson ?? models_json),
    ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json)
  };
}
const isProviderModel = (value) => {
  const text = String(value ?? "").trim();
  if (!text || text.length > NODE_ITEM_MAX || /\s/.test(text)) return false;
  const parts = text.split("/");
  return parts.length === 2 && parts.every((part) => part.length > 0);
};
function graphConfigWarnings(input = {}) {
  const warnings = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    const label = node?.key || node?.name || "?";
    for (const model of nodeModels(node)) {
      if (!isProviderModel(model)) warnings.push(`\u8282\u70B9 ${label} \u7684\u6A21\u578B ${model} \u4E0D\u662F provider/model \u5F62\u6001\uFF08\u4EC5\u8B66\u544A\uFF0C\u4E0D\u963B\u585E\u53D1\u5E03\uFF09\u3002`);
    }
    const rawSkills = parseNodeList(node?.skills_json ?? node?.skillsJson);
    if (rawSkills.some((item) => !String(item ?? "").trim())) warnings.push(`\u8282\u70B9 ${label} \u7684 Skills \u542B\u7A7A\u9879\uFF0C\u8FD0\u884C\u65F6\u4F1A\u5FFD\u7565\u3002`);
  }
  return warnings;
}
const PROJECT_PROMPT_KEY = "project_prompt";
const PROJECT_PROMPT_MAX_CHARS = 131072;
function normalizeProjectPrompt(input) {
  if (typeof input !== "string") {
    throw new PilineError("workspace.prompt/invalid", `\u9879\u76EE\u63D0\u793A\u8BCD\u5FC5\u987B\u662F\u5B57\u7B26\u4E32\uFF0C\u6536\u5230 ${input === null ? "null" : typeof input}\u3002`, 400);
  }
  if (input.length > PROJECT_PROMPT_MAX_CHARS) {
    throw new PilineError("workspace.prompt/invalid", `\u9879\u76EE\u63D0\u793A\u8BCD\u8D85\u8FC7\u4E0A\u9650\uFF1A${input.length}/${PROJECT_PROMPT_MAX_CHARS} \u5B57\u7B26\uFF08UTF-16 \u8BA1\u957F\uFF09\u3002`, 400);
  }
  return input.trim() === "" ? "" : input;
}
function projectPromptOfDb(db) {
  try {
    const row = db?.prepare?.("SELECT value FROM workspace_settings WHERE key=?").get(PROJECT_PROMPT_KEY);
    return typeof row?.value === "string" ? row.value : "";
  } catch {
    return "";
  }
}
const DEFAULT_L1_AGENT_KEY = "default_l1_agent";
function agentBasePrompt(agentRow) {
  const raw = agentRow?.base_prompt ?? agentRow?.basePrompt ?? "";
  return typeof raw === "string" ? raw.trim() : "";
}
const ASK_WAKE = { pilineAskWake: true };
class PilineError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "PilineError";
    this.code = code;
    this.status = status;
  }
}
function reconcileTasks(db) {
  let changed = 0;
  withImmediateTx(db, (tx) => {
    const tasks = tx.prepare("SELECT id FROM tasks WHERE status IN ('running','not_started')").all();
    for (const task of tasks) {
      const nodes = tx.prepare("SELECT * FROM nodes WHERE task_id=?").all(task.id);
      for (const n of nodes) {
        if (n.node_role === "normal" && n.status === "not_started" && !n.is_ready) {
          const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(task.id, n.id);
          if (incoming.length > 0 && incoming.every((x) => x.status === "completed")) {
            if (n.kind === "human") tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            else tx.prepare("UPDATE nodes SET is_ready=1, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            changed++;
          }
        }
        if (n.node_role === "end" && n.status !== "completed" && !n.is_ready) {
          const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(task.id, n.id);
          if (incoming.length > 0 && incoming.every((x) => x.status === "completed")) {
            tx.prepare("UPDATE nodes SET is_ready=1, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            tx.prepare("INSERT INTO events (id,task_id,node_id,subject_kind,type,note) VALUES (?,?,?,?,?,?)").run(randomUUID(), task.id, n.id, "task", "task.reconciled", "\u91CD\u542F\u6062\u590D\uFF1AEnd \u7F6E\u4E3A\u5C31\u7EEA\uFF0C\u7B49 L1 \u6536\u53E3");
            changed++;
          }
        }
      }
    }
  });
  return changed;
}
function validateGraphDefinition(input = {}) {
  const errors = [];
  const nodes = Array.isArray(input.nodes) ? input.nodes : [];
  const edges = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter((n) => n.nodeRole === "start");
  const ends = nodes.filter((n) => n.nodeRole === "end");
  if (starts.length !== 1) errors.push(`Workflow needs exactly one Start (found ${starts.length}).`);
  if (ends.length !== 1) errors.push(`Workflow needs exactly one End (found ${ends.length}).`);
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const flowOut = new Map(nodes.map((n) => [n.key, []]));
  const flowIn = new Map(nodes.map((n) => [n.key, []]));
  const seen = /* @__PURE__ */ new Set();
  for (const e of edges) {
    const kind = e.kind || "flow";
    if (!byKey.has(e.fromKey) || !byKey.has(e.toKey)) {
      errors.push(`Edge ${e.fromKey} \u2192 ${e.toKey} points at a missing node.`);
      continue;
    }
    if (e.fromKey === e.toKey) errors.push(`Edge ${e.fromKey} \u2192 ${e.toKey} is a self-loop.`);
    const sig = `${e.fromKey}>${e.toKey}>${kind}`;
    if (seen.has(sig)) errors.push(`Duplicate ${kind} edge ${e.fromKey} \u2192 ${e.toKey}.`);
    seen.add(sig);
    if (kind === "flow") {
      flowOut.get(e.fromKey).push(e.toKey);
      flowIn.get(e.toKey).push(e.fromKey);
    }
  }
  const start = starts[0], end = ends[0];
  if (start && edges.some((e) => e.toKey === start.key)) errors.push("Start must not have incoming edges.");
  if (end && edges.some((e) => e.fromKey === end.key)) errors.push("End must not have outgoing edges.");
  const visit = (map, root) => {
    const seenKeys = /* @__PURE__ */ new Set([root]);
    const queue2 = [root];
    while (queue2.length) for (const next of map.get(queue2.shift()) || []) if (!seenKeys.has(next)) {
      seenKeys.add(next);
      queue2.push(next);
    }
    return seenKeys;
  };
  const reachOut = new Map(nodes.map((n) => [n.key, [...flowOut.get(n.key) || []]]));
  for (const e of edges) if ((e.kind || "flow") === "rework" && byKey.has(e.fromKey) && byKey.has(e.toKey)) reachOut.get(e.fromKey).push(e.toKey);
  if (start) {
    const fromStart = visit(reachOut, start.key);
    for (const n of nodes) if (!fromStart.has(n.key)) errors.push(`Node ${n.key} is not reachable from Start.`);
  }
  const reachIn = new Map(nodes.map((n) => [n.key, [...flowIn.get(n.key) || []]]));
  for (const e of edges) if ((e.kind || "flow") === "rework" && byKey.has(e.fromKey) && byKey.has(e.toKey)) reachIn.get(e.toKey).push(e.fromKey);
  if (end) {
    const toEnd = visit(reachIn, end.key);
    for (const n of nodes) if (!toEnd.has(n.key)) errors.push(`Node ${n.key} cannot reach End.`);
  }
  const indeg = new Map(nodes.map((n) => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, (indeg.get(to) || 0) + 1);
  const queue = nodes.filter((n) => indeg.get(n.key) === 0).map((n) => n.key);
  let visited = 0;
  while (queue.length) {
    const key = queue.shift();
    visited++;
    for (const to of flowOut.get(key) || []) {
      indeg.set(to, indeg.get(to) - 1);
      if (indeg.get(to) === 0) queue.push(to);
    }
  }
  if (nodes.length && visited !== nodes.length) errors.push("Flow edges must not form a cycle.");
  for (const n of nodes) {
    if (n.nodeRole !== "normal") continue;
    const kind = n.kind;
    if (kind !== "agent" && kind !== "human" && kind !== "collab") {
      errors.push(`Node ${n.key} must be an agent, human or collab node.`);
      continue;
    }
    const assigneeKind = n.assigneeKind || null;
    if (kind === "agent" || kind === "collab") {
      if (assigneeKind === "l1_owner") {
        if (!String(n.prompt || "").trim()) errors.push(`Agent node ${n.key} needs a prompt.`);
        continue;
      }
      if (assigneeKind !== "agent" || !n.agentId) errors.push(`Node ${n.key} needs an Agent assignee.`);
      else if (n.agentKind && n.agentKind !== "agent") errors.push(`Node ${n.key} needs a matching agent assignee.`);
      if (!String(n.prompt || "").trim()) errors.push(`Agent node ${n.key} needs a prompt.`);
    } else {
      if (assigneeKind !== "human" || !n.agentId) errors.push(`Human node ${n.key} needs a human assignee.`);
      else if (n.agentKind && n.agentKind !== "human") errors.push(`Node ${n.key} needs a matching human assignee.`);
    }
  }
  if (input.defaultL1Kind !== "agent") errors.push("Default L1 must be an Agent.");
  for (const e of edges) {
    if ((e.kind || "flow") !== "rework") continue;
    const target = byKey.get(e.toKey);
    if (!target || target.nodeRole !== "normal") errors.push(`Rework edge ${e.fromKey} \u2192 ${e.toKey} must target a normal node.`);
    if (!String(e.guardJson || "").trim()) errors.push(`Rework edge ${e.fromKey} \u2192 ${e.toKey} needs a trigger condition.`);
    if (!(Number(e.maxIterations) >= 1)) errors.push(`Rework edge ${e.fromKey} \u2192 ${e.toKey} needs max iterations \u2265 1.`);
  }
  const reservedNames = Array.isArray(input.reservedSkillNames) ? input.reservedSkillNames : [];
  const owners = [];
  for (const n of nodes) {
    owners.push({ label: `\u8282\u70B9 ${n.key}`, raw: n.ownedSkillsJson ?? n.ownedSkills });
  }
  const seenAgents = /* @__PURE__ */ new Set();
  for (const n of nodes) {
    if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId);
    owners.push({ label: `Agent ${n.agentName || n.agentId}`, raw: n.agentOwnedSkillsJson });
  }
  if (input.defaultL1OwnedSkillsJson !== void 0) {
    owners.push({ label: `\u9ED8\u8BA4 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ""}`.trim(), raw: input.defaultL1OwnedSkillsJson });
  }
  const present = [];
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills;
  for (const owner of owners) {
    if (owner.raw === void 0 || owner.raw === null) continue;
    const result = validateOwner(owner.raw, { reservedNames, label: owner.label });
    errors.push(...result.errors);
    if (result.skills.length) present.push({ label: owner.label, skills: result.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}
function workspaceGraphDefinition(db, version, reservedSkillNames = []) {
  const nodes = db.prepare(`SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.prompt,n.skills_json skillsJson,n.models_json modelsJson,
      n.owned_skills_json ownedSkillsJson,
      a.assignee_kind assigneeKind,a.agent_id agentId,ag.kind agentKind,ag.display_name agentName,ag.owned_skills_json agentOwnedSkillsJson
    FROM graph_nodes n LEFT JOIN node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
    LEFT JOIN agents ag ON ag.id=a.agent_id
    WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(version.id);
  const edges = db.prepare("SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations FROM graph_edges WHERE graph_version_id=?").all(version.id);
  const defaultL1 = db.prepare("SELECT kind,name,owned_skills_json ownedSkillsJson FROM agents WHERE id=?").get(version.default_l1_agent_id);
  return {
    nodes,
    edges,
    defaultL1Kind: defaultL1 ? defaultL1.kind : null,
    defaultL1AgentId: version.default_l1_agent_id,
    defaultL1Name: defaultL1?.name || "",
    defaultL1OwnedSkillsJson: defaultL1?.ownedSkillsJson,
    reservedSkillNames,
    ownedSkillsRefs: true
  };
}
function globalGraphDefinition(db, version, reservedSkillNames = []) {
  const nodes = db.prepare(`SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.prompt,n.skills_json skillsJson,n.models_json modelsJson,
      n.owned_skills_json ownedSkillsJson,
      a.assignee_kind assigneeKind,a.agent_id agentId,ag.kind agentKind,ag.display_name agentName,ag.owned_skills_json agentOwnedSkillsJson
    FROM global_graph_nodes n LEFT JOIN global_node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
    LEFT JOIN global_agents ag ON ag.id=a.agent_id
    WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(version.id);
  const edges = db.prepare("SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations FROM global_graph_edges WHERE graph_version_id=?").all(version.id);
  const defaultL1 = db.prepare("SELECT kind,name,owned_skills_json ownedSkillsJson FROM global_agents WHERE id=?").get(version.default_l1_agent_id);
  return {
    nodes,
    edges,
    defaultL1Kind: defaultL1 ? defaultL1.kind : null,
    defaultL1AgentId: version.default_l1_agent_id,
    defaultL1Name: defaultL1?.name || "",
    defaultL1OwnedSkillsJson: defaultL1?.ownedSkillsJson,
    reservedSkillNames,
    ownedSkillsRefs: false
  };
}
function assertGraphPublishable(def) {
  const errors = validateGraphDefinition(def);
  if (errors.length) throw new PilineError("graph/invalid", errors.join("\uFF1B"));
}
class PilineService {
  constructor(ctx, config = {}) {
    this.ctx = ctx;
    this.config = config;
    this.globalReady = false;
    this.closed = false;
    this.db = null;
    this.global = null;
    this.locks = [];
    this.stores = /* @__PURE__ */ new Map();
    this.currentSessionId = null;
    this.changeListeners = /* @__PURE__ */ new Set();
    this.closeListeners = /* @__PURE__ */ new Set();
    this.revision = 0;
    this.runtime = null;
    this.dshChildren = /* @__PURE__ */ new Map();
    this.dshTreeSnapshot = /* @__PURE__ */ new Map();
    this.dshTreeRefreshedAt = 0;
    this.dshTreeRefreshing = false;
    this.dshTreeSig = "";
    this.dshActivity = /* @__PURE__ */ new Map();
    this.auditSeen = /* @__PURE__ */ new Map();
    this.askWaiters = /* @__PURE__ */ new Map();
    this.statusPushTimer = null;
    this.dispatcher = null;
    this.registrations = { commands: [], skills: [], tools: [], promptSection: [], registeredAt: null };
    this.promptSectionDiag = { state: "unregistered", error: null, textFailures: 0, lastTextError: null };
    this.commandRegistry = null;
    this.commandsInstanceInfo = null;
  }
  /* prompt-section diagnostics: promptSection = registered | unavailable | failed,
     with an error summary when not registered; every section-text failure bumps
     textFailures and keeps the last error. Surfaced through piline.diagnostics
     via the same registrations channel as commands/skills/tools. */
  recordPromptSection(state, error = null) {
    this.promptSectionDiag = { ...this.promptSectionDiag, state, error: error ? String(error).slice(0, 400) : null };
    this.recordRegistration("promptSection", state);
  }
  recordPromptSectionTextError(error) {
    const d = this.promptSectionDiag || (this.promptSectionDiag = { state: "unregistered", error: null, textFailures: 0, lastTextError: null });
    d.textFailures = (d.textFailures || 0) + 1;
    d.lastTextError = String(error || "").slice(0, 400);
  }
  recordRegistration(kind, name) {
    if (!this.registrations) this.registrations = { commands: [], skills: [], tools: [], registeredAt: null };
    const list = this.registrations[kind];
    if (Array.isArray(list) && !list.includes(name)) list.push(name);
    this.registrations.registeredAt = iso(Date.now());
  }
  /* piline.diagnostics action (RP R4): read-only view of what actually got
     registered into the host services (commands / skills / tools), based on
     successful register() results only. With a sessionId, additionally calls
     commands.list(agent) with the session's REAL agent (never fabricated) so
     the Web GUI menu contents can be verified against the registry directly. */
  diagnostics(sessionId = null) {
    const r = this.registrations || { commands: [], skills: [], tools: [], registeredAt: null };
    const out = {
      commands: [...r.commands],
      skills: [...r.skills],
      tools: [...r.tools],
      registeredAt: r.registeredAt
    };
    const outAny = out;
    outAny.promptSection = { ...this.promptSectionDiag };
    if (this.commandsInstanceInfo) outAny.commandsInstanceInfo = this.commandsInstanceInfo;
    if (sessionId) outAny.commandsForSession = this.commandsForSession(sessionId);
    const sub = this.runtime && this.runtime.subagents;
    outAny.runtime = {
      hasSubagents: !!sub,
      hasAgents: !!(this.runtime && this.runtime.agents),
      continuableProvider: this.runtime && this.runtime.continuableProvider || null,
      providers: sub && typeof sub.listProviders === "function" ? sub.listProviders() : null
    };
    return out;
  }
  /* Decisive probe: what does the runtime instance we hold actually list for
     one session's real agent? If our six commands are missing here while
     recordRegistration recorded them, we registered into a layer/instance the
     client menu does not view. The result is always the real list(agent)
     output — never a hardcoded list. */
  commandsForSession(sessionId) {
    const reg = this.commandRegistry;
    if (!reg || typeof reg.list !== "function") return { error: "commands registry not captured by the plugin" };
    let agent = null;
    try {
      agent = this.runtime?.agents?.get?.(String(sessionId)) || null;
    } catch {
      agent = null;
    }
    if (!agent) return { error: `no agent resolved for session ${sessionId} (runtime.agents unavailable or unknown session)` };
    try {
      const rows = reg.list(agent) || [];
      return {
        sessionId: String(sessionId),
        agentId: agent?.id != null ? String(agent.id) : null,
        commands: rows.map((row) => row?.name ?? row?.descriptor?.name).filter(Boolean)
      };
    } catch (error) {
      return { error: String(error?.message || error) };
    }
  }
  /* Attach live DSH service handles (real runtime or a test fake). Tools and
     the dispatcher degrade gracefully when a handle is absent. */
  attachRuntime(runtime) {
    this.runtime = runtime || null;
    return this;
  }
  /* 2026-12-10：Agent 树的骨架取自宿主（每个子 Agent 的父会话与深度），
     buildAgentTree 再往上贴 PiLine 的绑定。这里只是定时取快照：宿主服务不可用
     时不做；结构没变就不通知界面，避免自己触发自己。 */
  async refreshAgentTree() {
    const sub = this.runtime?.subagents;
    const ws = this.workspaceObj;
    if (!sub?.listDescendants || !ws || this.dshTreeRefreshing) return;
    if (Date.now() - this.dshTreeRefreshedAt < 1500) return;
    const rootIds = [...new Set((ws.sessionIds || []).map(String).filter(Boolean))];
    if (!rootIds.length) return;
    this.dshTreeRefreshing = true;
    try {
      const next = /* @__PURE__ */ new Map();
      for (const rootId of rootIds) {
        try {
          next.set(rootId, await sub.listDescendants(rootId) || []);
        } catch {
        }
      }
      const sig = [...next].map(([r, list]) => r + ":" + [...list].sort((x, y) => String(x.id).localeCompare(String(y.id))).map((e) => `${e.id}<${e.parentId || ""}`).join(",")).join("|");
      const had = this.dshTreeSnapshot.size > 0;
      this.dshTreeSnapshot = next;
      this.dshTreeRefreshedAt = Date.now();
      if (sig !== this.dshTreeSig) {
        this.dshTreeSig = sig;
        if (had) this.noteChange();
      }
    } finally {
      this.dshTreeRefreshing = false;
    }
  }
  workspace(sessionId) {
    const list = this.ctx.workspaceRegistry?.list?.() || [];
    const valid = list.filter((w) => typeof w?.path === "string" && w.path.trim() !== "");
    if (valid.length === 0) throw new PilineError("workspace/none", "Open a workspace first; PiLine needs a workspace for task data.", 503);
    if (sessionId) {
      const bySession = valid.find((w) => Array.isArray(w.sessionIds) && w.sessionIds.includes(sessionId));
      if (bySession) return bySession;
      for (const store of this.stores.values()) {
        const bound = store.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=?").get(String(sessionId));
        if (bound) return store.workspace;
      }
      throw new PilineError("workspace/session", "This session is not attached to a workspace.", 404);
    }
    return valid[0];
  }
  ensureGlobal() {
    if (this.closed) throw new PilineError("plugin/closed", "PiLine is shutting down.", 503);
    if (this.globalReady) return this;
    const profileDir = resolveProfileDir(this.ctx);
    const globalDir = resolveGlobalDataDir(this.ctx);
    this.locks.push(acquireLock(globalDir, { owner: { owner: "piline-global" } }));
    const g = ensureDatabase(prepareGlobalDbPath(this.ctx), { kind: "global", schemaPath: GLOBAL_SCHEMA, instanceId: this.ctx.profileContext?.name || "local", pluginVersion: "0.9.0" });
    this.global = g.db;
    this.global.exec(readFileSync(GLOBAL_DESIGN, "utf8"));
    this.global.exec(readFileSync(GLOBAL_SEED, "utf8"));
    this.global.prepare("UPDATE global_meta SET instance_id=? WHERE id=1 AND instance_id LIKE '/%'").run(this.ctx.profileContext?.name || "local");
    this.global.prepare("UPDATE global_meta SET plugin_version='0.9.0' WHERE id=1").run();
    this.globalReady = true;
    this.applyBuiltinPresets();
    return this;
  }
  /* The example workflows shipped in presets/*.json are imported once per
     profile, the first time its global library is opened, and published so a
     new installation can start a task right away. A workflow whose name already
     exists in the library is left alone, so an established library never gains
     duplicates; global_settings records the outcome so this never runs twice. */
  applyBuiltinPresets() {
    if (this.global.prepare("SELECT value FROM global_settings WHERE key=?").get(BUILTIN_PRESETS_KEY)) return null;
    const outcome = { applied: [], skipped: [], at: (/* @__PURE__ */ new Date()).toISOString() };
    const files = (existsSync(BUILTIN_PRESETS) ? readdirSync(BUILTIN_PRESETS) : []).filter((f) => f.endsWith(".json")).sort();
    for (const file of files) {
      try {
        const workflow = JSON.parse(readFileSync(join(BUILTIN_PRESETS, file), "utf8"));
        const name = String(workflow.graph?.name || "");
        if (!name) throw new Error("preset has no workflow name");
        if (this.global.prepare("SELECT 1 FROM global_graphs WHERE name=? AND archived_at IS NULL").get(name)) {
          outcome.skipped.push(file);
          continue;
        }
        this.importGlobalWorkflow({ workflow });
        const graph = this.global.prepare("SELECT id FROM global_graphs WHERE name=? ORDER BY rowid DESC LIMIT 1").get(name);
        const version = this.global.prepare("SELECT id FROM global_graph_versions WHERE graph_id=? AND status='draft' ORDER BY version DESC LIMIT 1").get(graph?.id);
        if (!version) throw new Error("imported workflow has no draft version");
        this.globalAction({ type: "graph.publish", payload: { versionId: version.id } });
        outcome.applied.push(file);
      } catch (error) {
        outcome.skipped.push(file);
        console.warn(`[piline] built-in preset ${file} not imported: ${error?.message || error}`);
      }
    }
    this.global.prepare("INSERT OR REPLACE INTO global_settings (key,value) VALUES (?,?)").run(BUILTIN_PRESETS_KEY, JSON.stringify(outcome));
    return outcome;
  }
  openWorkspace(ws) {
    ensureWorkspaceDataDir(ws.path);
    const dataDir = resolveWorkspaceDataDir(ws.path);
    const lock = acquireLock(dataDir, { owner: { owner: "piline-workspace", workspace: ws.path } });
    this.locks.push(lock);
    try {
      const w = ensureDatabase(prepareWorkspaceDbPath(ws.path), {
        kind: "workspace",
        schemaPath: WORKSPACE_SCHEMA,
        seedPath: WORKSPACE_SEED,
        workspaceId: ws.id,
        workspacePath: ws.path
      });
      reconcileTasks(w.db);
      const workspaceId = w.db.prepare("SELECT workspace_id FROM workspace_meta WHERE id=1").get()?.workspace_id;
      const store = { db: w.db, workspace: ws, workspaceId, configDiag: { dir: resolveConfigDirs(ws.path).dir, agentFiles: 0, workflowFiles: 0, errors: [], lastExportAt: null, lastImportAt: null, bootstrappedAt: null } };
      this.stores.set(ws.path, store);
      try {
        this.bootstrapConfigImport(store);
      } catch (error) {
        this.recordConfigError(store, "bootstrap", error);
      }
      return store;
    } catch (error) {
      try {
        lock.release();
      } catch {
      }
      this.locks = this.locks.filter((l) => l !== lock);
      throw error;
    }
  }
  ensure(sessionId) {
    if (this.closed) throw new PilineError("plugin/closed", "PiLine is shutting down.", 503);
    this.currentSessionId = sessionId ?? null;
    this.ensureGlobal();
    const ws = this.workspace(this.currentSessionId);
    let store = this.stores.get(ws.path);
    if (!store) store = this.openWorkspace(ws);
    this.db = store.db;
    this.workspaceObj = store.workspace;
    this.workspaceId = store.workspaceId;
    return this;
  }
  globalState() {
    this.ensureGlobal();
    const meta = this.global.prepare("SELECT schema_version schemaVersion,instance_id instanceId,plugin_version pluginVersion,created_at createdAt,updated_at updatedAt FROM global_meta WHERE id=1").get();
    const settings = this.global.prepare("SELECT key,value,updated_at updatedAt FROM global_settings ORDER BY key").all();
    const workspaces = (this.ctx.workspaceRegistry?.list?.() || []).map((w) => ({
      id: w.id,
      title: w.title,
      path: w.path,
      sessions: w.sessionIds?.length || 0,
      dbPath: resolveWorkspaceDbPath(w.path)
    }));
    return {
      global: { meta, settings, dbPath: resolveGlobalDbPath(this.ctx), profileDir: resolveProfileDir(this.ctx) },
      workspaces,
      serverTime: iso(Date.now())
    };
  }
  /* ===== WT 任务表列配置（第 15 轮） =====
     存储选型：复用已有的 global_settings 表，按工作区出键
     `task.columns.<workspaceId>`，不新造表、不动 workspace schema/verify 计数。
     理由：workspace 库没有 settings 表；列配置是 UI 偏好而非领域数据，且同一
     工作区可能从多台 DSH 打开，浏览器 localStorage 无法跨端同步。
     读取失败/脏数据一律回落到默认顺序，绝不把面板打空。 */
  taskColumnsKey() {
    return `task.columns.${this.workspaceId}`;
  }
  taskColumns() {
    this.ensureGlobal();
    let raw = "";
    try {
      raw = String(this.global.prepare("SELECT value FROM global_settings WHERE key=?").get(this.taskColumnsKey())?.value || "");
    } catch {
      raw = "";
    }
    if (!raw) return DEFAULT_TASK_COLUMNS.slice();
    try {
      return normalizeTaskColumns(JSON.parse(raw));
    } catch {
      return DEFAULT_TASK_COLUMNS.slice();
    }
  }
  /* 写入列配置：校验失败抛 400（必显列被移除 / 重复 / 未知列），成功返回最新 state。 */
  setTaskColumns(p = {}) {
    this.ensure(this.currentSessionId);
    let columns;
    try {
      columns = normalizeTaskColumns(p && p.columns !== void 0 ? p.columns : p);
    } catch (error) {
      throw new PilineError("task.columns/invalid", error?.message || "invalid task columns", 400);
    }
    this.ensureGlobal();
    this.global.prepare("INSERT OR REPLACE INTO global_settings (key,value,updated_at) VALUES (?,?,?)").run(this.taskColumnsKey(), JSON.stringify(columns), Date.now());
    return this.state(this.currentSessionId);
  }
  /* ===== 项目提示词（workspace.prompt.*，阶段 1）=====
     读：workspace_settings 里键 project_prompt 的原文；缺行/空串一律返回 ''。
     写：校验（normalizeProjectPrompt）→ 空串删行（清除）、非空 upsert；写一条
     events 记录（type workspace.prompt.save，note 只写字符数，不写正文）。 */
  projectPrompt() {
    this.ensure(this.currentSessionId);
    return projectPromptOfDb(this.db);
  }
  workspaceSettingsView() {
    const projectPrompt = this.projectPrompt();
    return { projectPrompt, projectPromptChars: [...projectPrompt].length, defaultL1Agent: this.defaultL1Agent() };
  }
  /* ===== WS 设置页（阶段 3b）默认任务负责人 =====
     读：workspace_settings 里键 default_l1_agent 的值；缺行/空串返回 ''（未设置）。 */
  defaultL1Agent() {
    try {
      const row = this.db?.prepare?.("SELECT value FROM workspace_settings WHERE key=?").get(DEFAULT_L1_AGENT_KEY);
      return typeof row?.value === "string" ? row.value : "";
    } catch {
      return "";
    }
  }
  /* 校验一个默认负责人候选：必须是本工作区的 Agent（全局 Agent 是模板，拒绝）、
     存在、未删除且 kind='agent'。失败抛 400。 */
  assertDefaultL1Agent(id, db = null) {
    this.assertWorkspaceAgentId(id);
    const store = db || this.db;
    const row = store.prepare("SELECT kind FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(String(id));
    if (!row) throw new PilineError("workspace.defaultL1Agent/invalid", `\u9ED8\u8BA4\u4EFB\u52A1\u8D1F\u8D23\u4EBA\u5FC5\u987B\u662F\u672C\u5DE5\u4F5C\u533A\u672A\u5220\u9664\u7684\u673A\u5668 Agent\uFF1A${id}`, 400);
    return String(id);
  }
  /* 写：空串/null/undefined＝清除（删行）；否则校验后 upsert。成功记一条 workspace 事件。 */
  setDefaultL1Agent(p = {}) {
    this.ensure(this.currentSessionId);
    const raw = p.agentId ?? p.defaultL1Agent ?? "";
    const value = String(raw ?? "").trim();
    if (value) this.assertDefaultL1Agent(value);
    withImmediateTx(this.db, (tx) => {
      if (!value) {
        tx.prepare("DELETE FROM workspace_settings WHERE key=?").run(DEFAULT_L1_AGENT_KEY);
      } else {
        tx.prepare("INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES (?,?,?)").run(DEFAULT_L1_AGENT_KEY, value, Date.now());
      }
      this.event(tx, { subject: "workspace", type: "workspace.defaultL1Agent.save", note: value ? `\u9ED8\u8BA4\u4EFB\u52A1\u8D1F\u8D23\u4EBA\u5DF2\u8BBE\u7F6E` : "\u9ED8\u8BA4\u4EFB\u52A1\u8D1F\u8D23\u4EBA\u5DF2\u6E05\u9664" });
    });
    this.noteChange();
    return this.state(this.currentSessionId);
  }
  /* ===== WS 设置页（阶段 3b）任务目录（只读）=====
     root 用与运行时相同的 taskDirRoot 解析（<工作区>/.piline/tasks）；列表取最近 10 个
     未归档任务，目录是否存在以真实文件系统为准。只读，不创建/移动/删除任何目录。 */
  taskDirsView() {
    this.ensure(this.currentSessionId);
    let root = "";
    try {
      root = this.workspaceObj?.path ? taskDirRoot(this.workspaceObj.path) : "";
    } catch {
      root = "";
    }
    let tasks = [];
    try {
      tasks = this.db.prepare(`SELECT id, display_id, title, status, temp_dir FROM tasks WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 10`).all().map((r) => {
        const dir = String(r.temp_dir || "");
        let exists = false;
        try {
          exists = dir !== "" && existsSync(dir);
        } catch {
          exists = false;
        }
        return { taskId: r.id, displayId: padDisplayId(r.display_id), title: r.title, status: r.status, dir, exists };
      });
    } catch {
      tasks = [];
    }
    return { root, tasks };
  }
  /* 新建工作流草稿的默认 L1 取值（阶段 3b，§6.30.6 D4，生效范围仅 graph.create）：
     ① 显式传 defaultL1AgentId → 必须是本工作区的 Agent（全局 Agent 是模板，拒绝）；
     ② 未显式传且工作区设置 default_l1_agent 有效 → 用设置值；
     ③ 其余（未设置/设置值已失效）→ 第一个可用 Agent（firstAvailableAgent）。 */
  resolveCreateGraphDefaultL1(tx, p = {}) {
    const explicit = p.defaultL1AgentId !== void 0 && String(p.defaultL1AgentId ?? "").trim() !== "";
    if (explicit) {
      return this.assertDefaultL1Agent(this.assertWorkspaceAgentId(p.defaultL1AgentId), tx);
    }
    const stored = String(this.defaultL1Agent() || "").trim();
    if (stored) {
      const ok = tx.prepare("SELECT 1 FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(stored);
      if (ok) return stored;
    }
    return this.firstAvailableAgent(tx);
  }
  /* 默认任务负责人兜底：取本工作区第一个可用的机器 Agent（全局 Agent 是模板，不进
     兜底；clone:agent: 遗留副本也不算工作区自有 Agent）。一个都没有时抛 400 中文
     错误，不静默塞一个不存在的名字。 */
  firstAvailableAgent(tx = null) {
    const store = tx || this.db;
    const own = store.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid").get();
    if (own) return own.id;
    throw new PilineError("agent/none-available", "\u6CA1\u6709\u53EF\u7528\u7684 Agent\uFF1A\u8BF7\u5148\u5728 Agent \u9875\u65B0\u5EFA\u4E00\u4E2A Agent\uFF0C\u6216\u4ECE\u5168\u5C40\u9762\u677F\u628A\u6A21\u677F\u590D\u5236\u5230\u5DE5\u4F5C\u533A\uFF0C\u518D\u65B0\u5EFA\u5DE5\u4F5C\u6D41\u6216\u4EFB\u52A1\u3002", 400);
  }
  /* ===== WS 设置页（阶段 3a）=====
     workspaceInfo：随 state 下发的只读工作区信息（路径 / 库文件 / 数据版本 /
     未归档任务数 / 未归档工作流数 / 未删除 Agent 按 kind 分计）。查询失败的字段
     降级为 0/空串，绝不把面板打空。 */
  workspaceInfoView() {
    const db = this.db;
    const safeCount = (sql, ...args) => {
      try {
        return Number(db.prepare(sql).get(...args)?.n || 0);
      } catch {
        return 0;
      }
    };
    let schemaVersion = null;
    try {
      schemaVersion = readSchemaVersion(db);
    } catch {
      schemaVersion = null;
    }
    return {
      workspacePath: this.workspaceObj?.path || "",
      dbPath: this.workspaceObj?.path ? resolveWorkspaceDbPath(this.workspaceObj.path) : "",
      schemaVersion,
      taskCount: safeCount("SELECT count(*) n FROM tasks WHERE archived_at IS NULL"),
      graphCount: safeCount("SELECT count(*) n FROM graphs WHERE archived_at IS NULL"),
      agentCount: safeCount("SELECT count(*) n FROM agents WHERE deleted_at IS NULL AND kind='agent'"),
      humanCount: safeCount("SELECT count(*) n FROM agents WHERE deleted_at IS NULL AND kind='human'")
    };
  }
  /* 提示词预览（只读 action workspace.prompt.preview）：payload { agentId, nodeId? }。
     返回 { text }——text 用与运行时完全相同的 promptLayers 拼装（项目提示词 →
     agentBasePrompt → 节点 prompt），层序与标题同 tasks.ts 常量；无任务上下文，
     任务说明层省略。nodeId 必须指向本工作区已发布工作流的 graph_nodes 行，
     否则 400；agentId 必须是本工作区未删除且 kind='agent' 的 Agent。 */
  previewProjectPrompt(p = {}) {
    this.ensure(this.currentSessionId);
    const agentId = String(p.agentId ?? "").trim();
    if (!agentId) throw new PilineError("workspace.prompt/invalid", "\u7F3A\u5C11 agentId\u3002", 400);
    const agentRow = this.db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(agentId);
    if (!agentRow) throw new PilineError("workspace.prompt/invalid", `Agent \u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u9009\uFF1A${agentId}`, 400);
    const nodePrompt = (() => {
      const nodeId = String(p.nodeId ?? "").trim();
      if (!nodeId) return "";
      const row = this.db.prepare(`SELECT n.prompt, n.name
        FROM graph_nodes n
        JOIN graph_versions gv ON gv.id=n.graph_version_id
        JOIN graphs g ON g.id=gv.graph_id
        WHERE n.id=? AND gv.status='published' AND g.workspace_id=? AND g.archived_at IS NULL`).get(nodeId, this.workspaceId);
      if (!row) throw new PilineError("workspace.prompt/invalid", `\u8282\u70B9\u4E0D\u5B58\u5728\u6216\u4E0D\u5C5E\u4E8E\u672C\u5DE5\u4F5C\u533A\u5DF2\u53D1\u5E03\u5DE5\u4F5C\u6D41\uFF1A${nodeId}`, 400);
      return typeof row.prompt === "string" ? row.prompt : "";
    })();
    return {
      text: promptLayers({
        projectPrompt: this.projectPrompt(),
        agentPrompt: agentBasePrompt(agentRow),
        mission: nodePrompt,
        missionTitle: PROMPT_LAYER_NODE_TITLE
      })
    };
  }
  setProjectPrompt(p = {}) {
    this.ensure(this.currentSessionId);
    const prompt = normalizeProjectPrompt(p.prompt ?? p);
    withImmediateTx(this.db, (tx) => {
      if (prompt === "") {
        tx.prepare("DELETE FROM workspace_settings WHERE key=?").run(PROJECT_PROMPT_KEY);
      } else {
        tx.prepare("INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES (?,?,?)").run(PROJECT_PROMPT_KEY, prompt, Date.now());
      }
      this.event(tx, { subject: "workspace", type: "workspace.prompt.save", note: `\u9879\u76EE\u63D0\u793A\u8BCD\u5DF2\u4FDD\u5B58\uFF08${[...prompt].length} \u5B57\u7B26${prompt === "" ? "\uFF0C\u5DF2\u6E05\u9664" : ""}\uFF09` });
    });
    this.noteChange();
    return this.state(this.currentSessionId);
  }
  /* Live catalog for the Agent editor: registered LLM providers/models and the
     skills visible from the current workspace. Both services are optional; an
     unavailable catalog returns empty arrays and the UI falls back to free text. */
  async catalog(sessionId) {
    const llm = this.ctx.get?.("llm") || this.ctx.llm;
    const skills = this.ctx.get?.("skills") || this.ctx.skills;
    const providers = [];
    if (llm && typeof llm.listProviders === "function") {
      let list = [];
      try {
        list = llm.listProviders() || [];
      } catch {
        list = [];
      }
      for (const p of list) {
        let models = [];
        try {
          models = await llm.listModels(p.id);
        } catch {
          models = [];
        }
        providers.push({
          id: p.id,
          name: p.name || p.id,
          models: (models || []).map((m) => ({ id: m.id, name: m.name || m.id, description: m.description || "" }))
        });
      }
    }
    let skillList = [];
    if (skills && typeof skills.list === "function") {
      let cwd;
      try {
        if (sessionId) cwd = this.workspace(sessionId).path;
      } catch {
        cwd = void 0;
      }
      try {
        const list = await this.listHostSkills(sessionId, cwd);
        skillList = (list || []).map((s) => ({
          name: s.name,
          description: s.description || "",
          source: s.source || "",
          whenToUse: s.whenToUse || ""
        }));
      } catch {
        skillList = [];
      }
    }
    let ownedSkills = [];
    try {
      const workspacePath = this.workspace(sessionId)?.path || this.workspaceObj?.path || "";
      if (workspacePath) ownedSkills = discoverWorkspaceSkills(findProjectRoot(workspacePath).root);
    } catch {
      ownedSkills = [];
    }
    return { providers, skills: skillList, ownedSkills };
  }
  /* ===== 归属技能（v17）=====
     同步写路径（Agent/工作流保存、发布）用目录扫描兜底：~/.agents/skills、
     ~/.dsh/skills（跳过 .system）、$DSH_BUNDLED_SKILL_DIR，外加四个协议技能名。
     能异步拿到 ctx.skills.list 的路径（复制到工作区、任务启动前校验）额外用宿主
     清单比对：同名的 user-agents / user-dsh / bundled / runtime 一律拒绝。 */
  reservedSkillNames() {
    return fallbackReservedSkillNames();
  }
  async hostReservedSkillNames(cwd) {
    const fallback = fallbackReservedSkillNames();
    let skills = null;
    try {
      skills = this.ctx.get?.("skills") || this.ctx.skills;
    } catch {
      skills = null;
    }
    if (!skills || typeof skills.list !== "function") return fallback;
    try {
      const list = await this.listHostSkills(void 0, cwd);
      const names = new Set(fallback);
      for (const entry of Array.isArray(list) ? list : []) {
        const source = String(entry?.source || "");
        if (!RESERVED_SKILL_SOURCES.includes(source)) continue;
        const name = String(entry?.name || "").trim();
        if (name) names.add(name);
      }
      return [...names].sort();
    } catch {
      return fallback;
    }
  }
  validateOwnedSkillList(input, label) {
    const result = validateOwnedSkills(input, { reservedNames: this.reservedSkillNames(), label });
    if (!result.ok) throw new PilineError("skills/invalid", result.errors.join("\uFF1B"), 400);
    return result.skills;
  }
  async validateOwnedSkillListAsync(input, label, cwd) {
    const result = validateOwnedSkills(input, { reservedNames: await this.hostReservedSkillNames(cwd), label });
    if (!result.ok) throw new PilineError("skills/invalid", result.errors.join("\uFF1B"), 400);
    return result.skills;
  }
  safeWorkspacePath(sessionId) {
    try {
      return this.workspace(sessionId)?.path || "";
    } catch {
      return "";
    }
  }
  /* 工具层写路径：能拿宿主清单时用它校验，并把技能名归一到文件头 name 再落库。 */
  async normalizeOwnedSkillsForPayload(payload, label, sessionId, scope = "workspace") {
    if (!payload || payload.ownedSkills === void 0) return payload;
    const cwd = this.safeWorkspacePath(sessionId);
    const skills = scope === "global" ? await this.validateOwnedSkillListAsync(payload.ownedSkills, label, cwd) : await this.validateOwnedSkillRefsAsync(payload.ownedSkills, label, cwd);
    return { ...payload, ownedSkills: skills };
  }
  async normalizeNodeOwnedSkills(nodes, sessionId, scope = "workspace") {
    if (!Array.isArray(nodes)) return nodes;
    if (!nodes.some((node) => node && node.ownedSkills !== void 0)) return nodes;
    return Promise.all(nodes.map(async (node) => {
      if (!node || node.ownedSkills === void 0) return node;
      const cwd = this.safeWorkspacePath(sessionId);
      const skills = scope === "global" ? await this.validateOwnedSkillListAsync(node.ownedSkills, `\u8282\u70B9 ${node.key}`, cwd) : await this.validateOwnedSkillRefsAsync(node.ownedSkills, `\u8282\u70B9 ${node.key}`, cwd);
      return { ...node, ownedSkills: skills };
    }));
  }
  globalAgentsRaw() {
    this.ensureGlobal();
    return this.global.prepare(`SELECT id,name,display_name,role,kind,avatar_color,avatar_seed,base_prompt,model,models_json modelsJson,owned_skills_json ownedSkillsJson,created_at createdAt
      FROM global_agents WHERE deleted_at IS NULL ORDER BY created_at DESC, name`).all().map((a) => {
      const models = agentModels(a);
      return {
        id: a.id,
        name: a.name,
        displayName: a.display_name,
        role: a.role,
        kind: a.kind,
        avatarColor: a.avatar_color,
        avatarSeed: a.avatar_seed,
        basePrompt: a.base_prompt,
        model: models[0] || a.model,
        models,
        createdAt: iso(a.createdAt),
        ownedSkills: parseOwnedSkills(a.ownedSkillsJson),
        skills: this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id).map((x) => x.skill_key),
        scope: "global",
        shared: true
      };
    });
  }
  globalGraphsRaw(publishedOnly = false) {
    this.ensureGlobal();
    const rows = this.global.prepare(`SELECT g.id,g.key,g.name,g.description,g.updated_at updatedAt,
        gv.id versionId,gv.version,gv.status versionStatus,gv.default_l1_agent_id defaultL1AgentId,
        ag.display_name defaultL1Name
      FROM global_graphs g LEFT JOIN global_graph_versions gv ON gv.id=(
        SELECT id FROM global_graph_versions WHERE graph_id=g.id ${publishedOnly ? "AND status='published'" : ""} ORDER BY version DESC LIMIT 1)
      LEFT JOIN global_agents ag ON ag.id=gv.default_l1_agent_id
      WHERE g.archived_at IS NULL ORDER BY g.created_at, g.key`).all();
    for (const g of rows) {
      g.scope = "global";
      g.shared = true;
      g.updatedAt = iso(g.updatedAt);
      g.taskCount = null;
      g.nodes = g.versionId ? this.global.prepare(`SELECT n.id,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,n.models_json modelsJson,n.owned_skills_json ownedSkillsJson,
          a.assignee_kind assigneeKind,a.agent_id agentId, ag.display_name agentName
        FROM global_graph_nodes n LEFT JOIN global_node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
        LEFT JOIN global_agents ag ON ag.id=a.agent_id
        WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(g.versionId).map(nodeView) : [];
      g.edges = g.versionId ? this.global.prepare("SELECT id,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations FROM global_graph_edges WHERE graph_version_id=? ORDER BY created_at").all(g.versionId) : [];
    }
    return rows.filter((g) => !publishedOnly || g.versionId);
  }
  globalDesignState() {
    this.ensureGlobal();
    return {
      scope: "global",
      workspace: { id: "global", name: "\u5168\u5C40\u5171\u4EAB", path: "" },
      agents: this.globalAgentsRaw(),
      graphs: this.globalGraphsRaw(false),
      tasks: [],
      instances: [],
      serverTime: iso(Date.now())
    };
  }
  sharedAgents() {
    return this.globalAgentsRaw().map((a) => ({ ...a, id: `shared:agent:${a.id}`, sourceId: a.id }));
  }
  sharedGraphs() {
    return this.globalGraphsRaw(true).map((g) => ({
      ...g,
      id: `shared:graph:${g.id}`,
      sourceId: g.id,
      versionId: `shared:version:${g.versionId}`,
      sourceVersionId: g.versionId,
      defaultL1AgentId: `shared:agent:${g.defaultL1AgentId}`,
      nodes: (g.nodes || []).map((n) => ({
        ...n,
        id: `shared:node:${n.id}`,
        agentId: n.agentId ? `shared:agent:${n.agentId}` : null
      }))
    }));
  }
  /* ===== 模板复制（v17）=====
     全局 Agent / 工作流只是模板：复制到工作区时，Agent 字段照搬（名字、显示名、角色、
     头像、提示词、技能），归属技能写到 <项目根>/.agents/skills/<name>/；工作区副本里
     ownedSkills 只记名字，内容以磁盘目录为准，同时把名字并进原有的 skills 字段。 */
  /* 把全局 Agent 复制成工作区 Agent；同名同 kind 已存在时复用（不覆盖），只把本次
     模板的技能名并进去。返回 { agent, reused }。 */
  instantiateGlobalAgent(tx, globalAgentId) {
    const a = this.global.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(globalAgentId);
    if (!a) throw new PilineError("agent/not-found", `\u5171\u4EAB Agent \u4E0D\u5B58\u5728\uFF1A${globalAgentId}`, 404);
    if (a.kind === "human") throw new PilineError("agent/human-template", `\u771F\u4EBA\u300C${a.display_name || a.name}\u300D\u4E0D\u662F\u6A21\u677F\uFF0C\u5DE5\u4F5C\u533A\u91CC\u76F4\u63A5\u6307\u6D3E\u5373\u53EF\uFF0C\u4E0D\u9700\u8981\u590D\u5236\u3002`, 400);
    const ownedNames = ownedSkillNames(a.owned_skills_json);
    const existing = tx.prepare("SELECT * FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL").get(this.workspaceId, a.name);
    if (existing && existing.kind === a.kind) {
      const merged = [.../* @__PURE__ */ new Set([...ownedSkillNames(existing.owned_skills_json), ...ownedNames])];
      tx.prepare("UPDATE agents SET owned_skills_json=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(JSON.stringify(merged.map((name2) => ({ name: name2 }))), existing.id);
      for (const name2 of ownedNames) {
        tx.prepare("INSERT OR IGNORE INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), existing.id, name2);
      }
      for (const skill of this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(a.id)) {
        tx.prepare("INSERT OR IGNORE INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), existing.id, skill.skill_key);
      }
      return { agent: tx.prepare("SELECT * FROM agents WHERE id=?").get(existing.id), reused: true };
    }
    let name = a.name;
    let n = 2;
    while (tx.prepare("SELECT 1 FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL").get(this.workspaceId, name)) name = `${a.name}-copy${n++}`;
    const id = randomUUID();
    const models = agentModels(a);
    tx.prepare(`INSERT INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model,models_json,owned_skills_json)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      id,
      this.workspaceId,
      a.kind,
      name,
      a.display_name || name,
      a.role || "",
      a.avatar_color || "#64748b",
      a.avatar_seed || name,
      a.base_prompt || "",
      models[0] || a.model || "",
      JSON.stringify(models),
      JSON.stringify(ownedNames.map((ownedName) => ({ name: ownedName })))
    );
    const skillKeys = new Set(this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(a.id).map((sk) => sk.skill_key));
    for (const ownedName of ownedNames) skillKeys.add(ownedName);
    for (const skillKey of skillKeys) {
      tx.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), id, skillKey);
    }
    return { agent: tx.prepare("SELECT * FROM agents WHERE id=?").get(id), reused: false };
  }
  /* 模板里所有归属技能：逐主人校验（名字以 SKILL.md 文件头为准 + 宿主清单撞名检查），
     再查同一次复制里的同名内容冲突。返回去重后的技能与校验过的主人列表。 */
  async templateOwnedSkills(versionId, agentIds, cwd) {
    const nodes = this.global.prepare("SELECT key,owned_skills_json FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(versionId);
    const owners = [];
    for (const node of nodes) owners.push({ label: `\u8282\u70B9 ${node.key}`, raw: node.owned_skills_json });
    for (const agentId of agentIds) {
      const agent = this.global.prepare("SELECT id,name,owned_skills_json FROM global_agents WHERE id=? AND deleted_at IS NULL").get(agentId);
      if (agent) owners.push({ label: `Agent ${agent.name}`, raw: agent.owned_skills_json });
    }
    const validated = [];
    for (const owner of owners) {
      const skills = await this.validateOwnedSkillListAsync(owner.raw, owner.label, cwd);
      if (skills.length) validated.push({ label: owner.label, skills, raw: owner.raw });
    }
    const conflicts = ownedSkillsConflictErrors(validated);
    if (conflicts.length) throw new PilineError("skills/conflict", conflicts.join("\uFF1B"), 400);
    const merged = /* @__PURE__ */ new Map();
    for (const owner of validated) for (const skill of owner.skills) if (!merged.has(skill.name)) merged.set(skill.name, skill);
    return { skills: [...merged.values()], owners: validated };
  }
  /* 复制工作流模板到当前工作区：最新已发布版本 → 可编辑草稿；被指派的全局 Agent
     （含默认 L1）→ 工作区 Agent；归属技能写到项目根的 .agents/skills/。 */
  async instantiateWorkflow(rawGraphId, sessionId) {
    this.ensure(sessionId);
    this.ensureGlobal();
    const globalId = this.globalBareId(rawGraphId, "shared:graph:");
    const graph = this.global.prepare("SELECT * FROM global_graphs WHERE id=? AND archived_at IS NULL").get(globalId);
    if (!graph) throw new PilineError("graph/not-found", "\u5171\u4EAB\u5DE5\u4F5C\u6D41\u4E0D\u5B58\u5728\u3002", 404);
    const version = this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(globalId);
    if (!version) throw new PilineError("graph/unpublished", "\u5171\u4EAB\u5DE5\u4F5C\u6D41\u8FD8\u6CA1\u6709\u5DF2\u53D1\u5E03\u7248\u672C\uFF0C\u4E0D\u80FD\u590D\u5236\u3002", 409);
    const agentIds = [version.default_l1_agent_id];
    for (const assignment of this.global.prepare("SELECT assignee_kind,agent_id FROM global_node_assignments WHERE graph_version_id=?").all(version.id)) {
      if (assignment.assignee_kind !== "l1_owner" && assignment.agent_id) agentIds.push(assignment.agent_id);
    }
    const uniqueAgents = [...new Set(agentIds.filter(Boolean))];
    const { skills } = await this.templateOwnedSkills(version.id, uniqueAgents, this.workspaceObj.path);
    const copied = /* @__PURE__ */ new Map();
    const clone = this.cloneGlobalGraph(globalId, true, {
      agentFor: (tx, gid) => {
        const result = this.instantiateGlobalAgent(tx, gid);
        if (!copied.has(gid)) copied.set(gid, result);
        return result.agent;
      }
    });
    const target = findProjectRoot(this.workspaceObj.path);
    const warnings = [];
    if (!target.found) warnings.push(`\u672A\u627E\u5230\u542B .git \u7684\u9879\u76EE\u6839\uFF0C\u5F52\u5C5E Skill \u6539\u7528\u5DE5\u4F5C\u533A\u8DEF\u5F84\u843D\u76D8\uFF1A${target.root}`);
    const written = writeOwnedSkills(target.root, skills);
    this.syncConfig("workflow.instantiate", () => this.syncGraphFile(clone.graphId));
    return {
      graphId: clone.graphId,
      versionId: clone.versionId,
      graphName: (this.db.prepare("SELECT name FROM graphs WHERE id=?").get(clone.graphId) || {}).name || "",
      agents: [...copied.entries()].map(([templateId, result]) => ({ templateId, agentId: result.agent.id, reused: result.reused, name: result.agent.display_name || result.agent.name })),
      humans: clone.humans || [],
      skills: written.written,
      skipped: written.skipped,
      warnings
    };
  }
  /* 只复制单个全局 Agent 模板（Agent 页的「复制到工作区」）。 */
  async instantiateAgent(rawAgentId, sessionId) {
    this.ensure(sessionId);
    this.ensureGlobal();
    const globalId = this.globalBareId(rawAgentId, "shared:agent:");
    const agent = this.global.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(globalId);
    if (!agent) throw new PilineError("agent/not-found", "\u5171\u4EAB Agent \u4E0D\u5B58\u5728\u3002", 404);
    const validated = await this.validateOwnedSkillListAsync(agent.owned_skills_json, `Agent ${agent.name}`, this.workspaceObj.path);
    let result;
    withImmediateTx(this.db, (tx) => {
      result = this.instantiateGlobalAgent(tx, globalId);
    });
    const target = findProjectRoot(this.workspaceObj.path);
    const warnings = [];
    if (!target.found) warnings.push(`\u672A\u627E\u5230\u542B .git \u7684\u9879\u76EE\u6839\uFF0C\u5F52\u5C5E Skill \u6539\u7528\u5DE5\u4F5C\u533A\u8DEF\u5F84\u843D\u76D8\uFF1A${target.root}`);
    const written = writeOwnedSkills(target.root, validated);
    this.syncConfig("agent.instantiate", () => this.syncAgentFile(result.agent.id));
    return {
      agentId: result.agent.id,
      agentName: result.agent.display_name || result.agent.name,
      agents: [{ templateId: globalId, agentId: result.agent.id, reused: result.reused, name: result.agent.display_name || result.agent.name }],
      skills: written.written,
      skipped: written.skipped,
      warnings
    };
  }
  /* ===== 工作区归属技能目录（v17 阶段 2）=====
     工作区的归属技能是磁盘上的目录 `<项目根>/.agents/skills/<name>/`：主人身上只记
     名字，内容以目录为准。保存/编辑一律原子写（临时目录 + 整体改名），同名覆盖；
     删除前检查是否仍被本工作区的 Agent 或节点引用。 */
  workspaceSkillRoot() {
    const target = findProjectRoot(this.workspaceObj?.path || ".");
    return target;
  }
  workspaceSkillList() {
    return discoverWorkspaceSkills(this.workspaceSkillRoot().root);
  }
  /* 工作区归属技能被谁引用：Agent 的 ownedSkills / skills 字段 + 所有未归档工作流
     各版本节点的 ownedSkills / skills。结构化条目供删除时的「仅当前主人」判定，
     label 供错误信息点名。 */
  workspaceSkillReferenceEntries(name) {
    const needle = String(name || "").trim();
    if (!needle) return [];
    const entries = [];
    const agents = this.db.prepare("SELECT id,name,display_name,owned_skills_json FROM agents WHERE workspace_id=? AND deleted_at IS NULL ORDER BY name").all(this.workspaceId);
    for (const agent of agents) {
      const skills = new Set(ownedSkillNames(agent.owned_skills_json));
      for (const row of this.db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=?").all(agent.id)) skills.add(String(row.skill_key));
      if (skills.has(needle)) entries.push({ kind: "agent", agentId: agent.id, agentName: agent.name, label: `Agent ${agent.display_name || agent.name}` });
    }
    const nodes = this.db.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json
      FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id
      WHERE g.workspace_id=? AND g.archived_at IS NULL ORDER BY g.name, n.sort_order, n.id`).all(this.workspaceId);
    for (const node of nodes) {
      const skills = /* @__PURE__ */ new Set([...sanitizeNodeList(node.skills_json), ...ownedSkillNames(node.owned_skills_json)]);
      if (skills.has(needle)) entries.push({ kind: "node", graphName: node.graphName, nodeKey: node.nodeKey, label: `\u5DE5\u4F5C\u6D41 ${node.graphName} / \u8282\u70B9 ${node.nodeName || node.nodeKey}` });
    }
    return entries;
  }
  workspaceSkillReferences(name) {
    return this.workspaceSkillReferenceEntries(name).map((entry) => entry.label);
  }
  /* ===== 技能统计（四来源模型，只读）=====
     A 系统全局：系统技能目录（~/.agents/skills、~/.dsh/skills、随包）；
     B 工作区：<项目根>/.agents/skills、.dsh/skills 的磁盘目录；
     C 节点技能 / D Agent 技能：工作流节点与 Agent 的 ownedSkills。
     一个技能可带多个来源标签：归属落到已有目录条目上时 B 与 C/D 叠加；
     同名同时存在于 A 与 B 时两条都列，各带「同名覆盖」提示；
     认领了但磁盘上没有目录的仍是 C/D 条目并标 missing（带应有路径）。
     四个协议技能照旧不列。withWorkspace=false（SS 页全局路由）回 A ＋ 全局模板的 C/D；
     withWorkspace=true（WS 页工作区路由）回 A ＋ B ＋ 本工作区的 C/D ＋ 全局模板的 C/D（SS 页共用）。 */
  skillsStats(withWorkspace, systemDirs) {
    this.ensureGlobal();
    const protocol = new Set(protocolSkillNames());
    const refs = /* @__PURE__ */ new Map();
    const addRef = (name, ref) => {
      if (!name) return;
      const key = `${ref.scope}:${ref.kind}:${ref.kind === "agent" ? ref.name : `${ref.graphName}/${ref.nodeKey}`}`;
      const list = refs.get(name) || [];
      if (!list.some((x) => x.key === key)) list.push({ ...ref, key });
      refs.set(name, list);
    };
    const addOwner = (map, name, owner) => {
      if (!name) return;
      const key = `${owner.scope}:${owner.kind}:${owner.kind === "agent" ? owner.name : `${owner.graphName}/${owner.nodeKey}`}`;
      const list = map.get(name) || [];
      if (!list.some((x) => x.key === key)) list.push({ ...owner, key });
      map.set(name, list);
    };
    const stripKeys = (list) => (list || []).map(({ key, ...rest }) => rest);
    const sourcesOfOwners = (owners) => {
      const set = /* @__PURE__ */ new Set();
      for (const o of owners || []) set.add(o.kind === "node" ? "C" : "D");
      return ["A", "B", "C", "D"].filter((s) => s === "C" || s === "D" ? set.has(s) : false);
    };
    const gOwners = /* @__PURE__ */ new Map();
    for (const a of this.global.prepare("SELECT id,name,display_name,owned_skills_json FROM global_agents WHERE deleted_at IS NULL ORDER BY name").all()) {
      for (const name of ownedSkillNames(a.owned_skills_json)) {
        addOwner(gOwners, name, { scope: "global", kind: "agent", name: a.name, displayName: a.display_name || "" });
      }
      const names = new Set(ownedSkillNames(a.owned_skills_json));
      for (const row of this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(a.id)) names.add(String(row.skill_key));
      for (const name of names) {
        addRef(name, { scope: "global", kind: "agent", name: a.name, displayName: a.display_name || "" });
      }
    }
    const gNodes = this.global.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json
      FROM global_graph_nodes n JOIN global_graph_versions v ON v.id=n.graph_version_id JOIN global_graphs g ON g.id=v.graph_id
      WHERE g.archived_at IS NULL`).all();
    for (const node of gNodes) {
      const names = /* @__PURE__ */ new Set([...sanitizeNodeList(node.skills_json), ...ownedSkillNames(node.owned_skills_json)]);
      for (const name of names) addRef(name, { scope: "global", kind: "node", graphName: node.graphName, nodeName: node.nodeName || "", nodeKey: node.nodeKey });
      for (const name of ownedSkillNames(node.owned_skills_json)) {
        addOwner(gOwners, name, { scope: "global", kind: "node", graphName: node.graphName, nodeName: node.nodeName || "", nodeKey: node.nodeKey });
      }
    }
    const refsOf = (name) => (refs.get(name) || []).map(({ key, ...ref }) => ref);
    const gDescription = /* @__PURE__ */ new Map();
    const scanOwnedDescription = (targetMap, json) => {
      for (const skill of parseOwnedSkills(json)) {
        if (!targetMap.has(skill.name)) targetMap.set(skill.name, skillDescriptionOf(skill.files));
      }
    };
    for (const node of gNodes) scanOwnedDescription(gDescription, node.owned_skills_json);
    for (const a of this.global.prepare("SELECT owned_skills_json FROM global_agents WHERE deleted_at IS NULL").all()) scanOwnedDescription(gDescription, a.owned_skills_json);
    const globalOwned = [...gOwners.keys()].sort((a, b) => a.localeCompare(b)).filter((name) => !protocol.has(name)).map((name) => {
      const owners = stripKeys(gOwners.get(name));
      return {
        name,
        description: gDescription.get(name) || "",
        sources: sourcesOfOwners(owners),
        owners,
        refs: refsOf(name).filter((r) => r.scope === "global")
      };
    });
    const systemList = discoverSystemSkills(systemDirs).filter((s) => !protocol.has(s.name));
    if (!withWorkspace) {
      return {
        system: systemList.map((s) => ({ ...s, sources: ["A"], refs: refsOf(s.name) })),
        globalOwned,
        workspace: null
      };
    }
    const target = this.workspaceSkillRoot();
    const dir = workspaceSkillDir(target.root);
    const onDisk = discoverWorkspaceSkills(target.root);
    const diskByPath = new Map(onDisk.map((s) => [s.name, s]));
    const wOwners = /* @__PURE__ */ new Map();
    const addWsOwner = (name, owner) => addOwner(wOwners, name, owner);
    const wAgents = this.db.prepare("SELECT id,name,display_name,owned_skills_json FROM agents WHERE workspace_id=? AND deleted_at IS NULL ORDER BY name").all(this.workspaceId);
    for (const agent of wAgents) {
      for (const name of ownedSkillNames(agent.owned_skills_json)) {
        addWsOwner(name, { scope: "workspace", kind: "agent", name: agent.name, displayName: agent.display_name || "" });
        addRef(name, { scope: "workspace", kind: "agent", name: agent.name, displayName: agent.display_name || "" });
      }
      for (const row of this.db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=?").all(agent.id)) {
        addRef(String(row.skill_key), { scope: "workspace", kind: "agent", name: agent.name, displayName: agent.display_name || "" });
      }
    }
    const wNodes = this.db.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json
      FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id
      WHERE g.workspace_id=? AND g.archived_at IS NULL`).all(this.workspaceId);
    const wsDescription = /* @__PURE__ */ new Map();
    for (const node of wNodes) scanOwnedDescription(wsDescription, node.owned_skills_json);
    for (const agent of wAgents) scanOwnedDescription(wsDescription, agent.owned_skills_json);
    for (const node of wNodes) {
      const nodeRef = { scope: "workspace", kind: "node", graphName: node.graphName, nodeName: node.nodeName || "", nodeKey: node.nodeKey };
      for (const name of ownedSkillNames(node.owned_skills_json)) {
        addWsOwner(name, { scope: "workspace", kind: "node", graphName: node.graphName, nodeName: node.nodeName || "", nodeKey: node.nodeKey });
        addRef(name, nodeRef);
      }
      for (const name of sanitizeNodeList(node.skills_json)) addRef(name, nodeRef);
    }
    const systemNames = new Set(systemList.map((s) => s.name));
    const wsNames = [.../* @__PURE__ */ new Set([...diskByPath.keys(), ...wOwners.keys()])].sort((a, b) => a.localeCompare(b));
    const skills = wsNames.map((name) => {
      const disk = diskByPath.get(name);
      const owners = stripKeys(wOwners.get(name));
      const sources = [...disk ? ["B"] : [], ...sourcesOfOwners(owners)];
      return {
        name,
        description: disk ? disk.description : wsDescription.get(name) || "",
        sources,
        path: disk ? disk.path : join(dir, name),
        owners,
        refs: refsOf(name),
        ...disk && systemNames.has(name) ? { shadowed: "by-system" } : {},
        ...disk ? {} : owners.length ? { missing: true } : {}
      };
    });
    const system = systemList.map((s) => ({
      ...s,
      sources: ["A"],
      refs: refsOf(s.name),
      ...diskByPath.has(s.name) ? { shadowed: "by-workspace" } : {}
    }));
    return {
      system,
      globalOwned,
      workspace: {
        projectRoot: target.root,
        projectRootFound: target.found,
        dir,
        skills
      }
    };
  }
  /* 技能页预览读取（只读 action skill.read）：按来源 A/B/C/D 取内容。
     A：只在系统技能目录（~/.agents/skills、~/.dsh/skills、随包）之下读；
     B：只在 <项目根>/.agents/skills、.dsh/skills 之下读；
     C/D：工作区的磁盘有目录就从磁盘读，没有则 missing:true；
     全局模板（SS 页）走 globalSkillRead，从库里的 owned_skills_json 取。
     二进制文件不进内容只记名字；路径穿越一律拒绝。 */
  skillRead(p = {}, systemDirs) {
    this.ensure(this.currentSessionId);
    const name = String(p?.name || "").trim();
    const source = String(p?.source || "").trim().toUpperCase();
    if (!SKILL_NAME_RE.test(name)) throw new PilineError("skills/not-found", `Skill \u540D\u300C${name}\u300D\u4E0D\u5408\u6CD5\u6216\u4E0D\u5B58\u5728\u3002`, 404);
    const target = this.workspaceSkillRoot();
    const dirs = (systemDirs || defaultSystemSkillDirs()).map((d) => typeof d === "string" ? d : d.path);
    if (source === "A") {
      const dir = findSystemSkillDir(dirs, name);
      if (!dir) throw new PilineError("skills/not-found", `\u7CFB\u7EDF Skill \u76EE\u5F55\u91CC\u6CA1\u6709\u300C${name}\u300D\u3002`, 404);
      const content = readSkillDirContents(dirname(dir), basename(dir));
      return content ? { ...content, path: dir } : (() => {
        throw new PilineError("skills/not-found", `Skill\u300C${name}\u300D\u4E0D\u53EF\u8BFB\u3002`, 404);
      })();
    }
    if (source === "B") {
      for (const base of workspaceSkillDirs(target.root)) {
        const content = readSkillDirContents(base, name);
        if (content) return { ...content, path: join(base, name) };
      }
      throw new PilineError("skills/not-found", `\u5DE5\u4F5C\u533A\u91CC\u6CA1\u6709\u300C${name}\u300D\u7684 Skill \u76EE\u5F55\u3002`, 404);
    }
    if (source === "C" || source === "D") {
      const owners = this.workspaceSkillOwnerEntries(name);
      const dir = findWorkspaceSkillDir(target.root, name);
      if (dir) {
        const content = readSkillDirContents(dirname(dir), basename(dir));
        if (content) return { ...content, path: dir, owners };
      }
      if (!owners.length) throw new PilineError("skills/not-found", `\u5DE5\u4F5C\u533A\u91CC\u6CA1\u6709\u300C${name}\u300D\u7684 Skill \u76EE\u5F55\uFF0C\u4E5F\u6CA1\u6709\u4E3B\u4EBA\u8BA4\u9886\u5B83\u3002`, 404);
      return { name, description: "", files: {}, binaries: [], owners, missing: true, path: join(workspaceSkillDir(target.root), name) };
    }
    throw new PilineError("skills/source", `skill.read \u7684 source \u5FC5\u987B\u662F A/B/C/D\u3002`, 400);
  }
  /* 本工作区里归属某个技能的主人（C/D 条目预览用）。 */
  workspaceSkillOwnerEntries(name) {
    const needle = String(name || "").trim();
    const owners = [];
    const agents = this.db.prepare("SELECT name,display_name,owned_skills_json FROM agents WHERE workspace_id=? AND deleted_at IS NULL ORDER BY name").all(this.workspaceId);
    for (const agent of agents) {
      if (ownedSkillNames(agent.owned_skills_json).includes(needle)) {
        owners.push({ scope: "workspace", kind: "agent", name: agent.name, displayName: agent.display_name || "" });
      }
    }
    const nodes = this.db.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.owned_skills_json
      FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id
      WHERE g.workspace_id=? AND g.archived_at IS NULL ORDER BY g.name, n.sort_order, n.id`).all(this.workspaceId);
    for (const node of nodes) {
      if (ownedSkillNames(node.owned_skills_json).includes(needle)) {
        owners.push({ scope: "workspace", kind: "node", graphName: node.graphName, nodeName: node.nodeName || "", nodeKey: node.nodeKey });
      }
    }
    return owners;
  }
  /* SS 页的 skill.read：A 走系统技能目录；C/D 从全局模板的 owned_skills_json 取内容。
     owner 参数用于同一技能有多个主人时定位内容；不给就取第一个主人。 */
  globalSkillRead(p = {}, systemDirs) {
    this.ensureGlobal();
    const name = String(p?.name || "").trim();
    const source = String(p?.source || "").trim().toUpperCase();
    if (!SKILL_NAME_RE.test(name)) throw new PilineError("skills/not-found", `Skill \u540D\u300C${name}\u300D\u4E0D\u5408\u6CD5\u6216\u4E0D\u5B58\u5728\u3002`, 404);
    if (source === "A") {
      const dir = findSystemSkillDir((systemDirs || defaultSystemSkillDirs()).map((d) => typeof d === "string" ? d : d.path), name);
      if (!dir) throw new PilineError("skills/not-found", `\u7CFB\u7EDF Skill \u76EE\u5F55\u91CC\u6CA1\u6709\u300C${name}\u300D\u3002`, 404);
      const content = readSkillDirContents(dirname(dir), basename(dir));
      if (!content) throw new PilineError("skills/not-found", `Skill\u300C${name}\u300D\u4E0D\u53EF\u8BFB\u3002`, 404);
      return { ...content, path: dir };
    }
    if (source === "C" || source === "D") {
      const owners = [];
      const buckets = [
        { kind: "agent", rows: this.global.prepare("SELECT name,display_name,owned_skills_json FROM global_agents WHERE deleted_at IS NULL ORDER BY name").all() },
        { kind: "node", rows: this.global.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.owned_skills_json
          FROM global_graph_nodes n JOIN global_graph_versions v ON v.id=n.graph_version_id JOIN global_graphs g ON g.id=v.graph_id
          WHERE g.archived_at IS NULL ORDER BY g.name`).all() }
      ];
      const declared = [];
      for (const bucket of buckets) {
        for (const row of bucket.rows) {
          const skill = parseOwnedSkills(row.owned_skills_json).find((s) => s.name === name);
          if (!skill) continue;
          const owner = bucket.kind === "agent" ? { scope: "global", kind: "agent", name: row.name, displayName: row.display_name || "" } : { scope: "global", kind: "node", graphName: row.graphName, nodeName: row.nodeName || "", nodeKey: row.nodeKey };
          owners.push(owner);
          declared.push({ owner, skill });
        }
      }
      const wanted = p?.owner && typeof p.owner === "object" ? p.owner : null;
      const match = wanted && declared.find((d) => d.owner.kind === wanted.kind && (wanted.kind === "agent" ? d.owner.name === wanted.name : d.owner.graphName === wanted.graphName && d.owner.nodeKey === wanted.nodeKey)) || declared[0];
      if (!match) throw new PilineError("skills/not-found", `\u5168\u5C40\u6A21\u677F\u91CC\u6CA1\u6709 Skill\u300C${name}\u300D\u3002`, 404);
      const files = {};
      const binaries = [];
      for (const [relative, content] of Object.entries(match.skill.files)) {
        if (looksBinary(relative, String(content))) binaries.push(relative);
        else files[relative] = String(content);
      }
      return { name, description: skillDescriptionOf(match.skill.files), owners, files, binaries };
    }
    throw new PilineError("skills/source", `skill.read \u7684 source \u5FC5\u987B\u662F A/C/D\u3002`, 400);
  }
  /* 面板与工具共用：校验文件名以 SKILL.md 文件头为准 + 与宿主系统技能/协议技能撞名。 */
  async saveWorkspaceSkill(p = {}, sessionId = void 0) {
    this.ensure(sessionId ?? this.currentSessionId);
    const files = p?.files;
    const reserved = await this.hostReservedSkillNames(this.workspaceObj.path);
    const candidate = { name: String(p?.name || "").trim() || "__pending-name__", files };
    const checked = validateOwnedSkills([candidate], { reservedNames: reserved, label: "Skill" });
    if (!checked.ok) throw new PilineError("skills/invalid", checked.errors.join("\uFF1B"), 400);
    const skill = checked.skills[0];
    const target = this.workspaceSkillRoot();
    const dir = writeWorkspaceSkill(target.root, skill);
    const warnings = target.found ? [] : [`\u672A\u627E\u5230\u542B .git \u7684\u9879\u76EE\u6839\uFF0CSkill \u5199\u5230\u5DE5\u4F5C\u533A\u8DEF\u5F84\uFF1A${target.root}`];
    this.noteChange();
    return {
      skill: { name: skill.name, description: skillDescriptionOf(skill.files) },
      dir,
      skills: discoverWorkspaceSkills(target.root),
      warnings
    };
  }
  readWorkspaceSkill(p = {}) {
    this.ensure(this.currentSessionId);
    const name = String(p?.name || "").trim();
    const target = this.workspaceSkillRoot();
    try {
      return { skill: readWorkspaceSkill(target.root, name) };
    } catch (error) {
      if (String(error?.message || "").includes("binary file not editable")) {
        throw new PilineError("skills/binary", `Skill\u300C${name}\u300D\u91CC\u6709\u4E8C\u8FDB\u5236\u6587\u4EF6\uFF0C\u754C\u9762\u6682\u4E0D\u652F\u6301\u7F16\u8F91\uFF1B\u8BF7\u76F4\u63A5\u4FEE\u6539\u78C1\u76D8\u4E0A\u7684\u76EE\u5F55\u3002`, 409);
      }
      throw new PilineError("skills/not-found", `Skill\u300C${name}\u300D\u5728\u5DE5\u4F5C\u533A\u91CC\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u8BFB\u3002`, 404);
    }
  }
  /* 从一个 Agent 身上摘掉一个归属技能：归属字段（owned_skills_json）与技能字段
     （agent_skills）同步清掉，并同步配置文件。取消归属与「仅主人引用时删除」共用。 */
  detachAgentOwnedSkill(agentId, name) {
    const a = this.db.prepare("SELECT id,owned_skills_json FROM agents WHERE id=? AND deleted_at IS NULL").get(agentId);
    if (!a) return;
    let parsed = [];
    try {
      parsed = JSON.parse(a.owned_skills_json || "[]");
    } catch {
      parsed = [];
    }
    this.db.prepare("UPDATE agents SET owned_skills_json=? WHERE id=?").run(JSON.stringify(Array.isArray(parsed) ? parsed.filter((item) => String(item?.name || "") !== name) : []), agentId);
    this.db.prepare("DELETE FROM agent_skills WHERE agent_id=? AND skill_key=?").run(agentId, name);
    this.syncConfig("agent.skillDetach", () => this.syncAgentFile(agentId));
  }
  /* 从一个工作流节点（按图名 + 节点 key 匹配所有未归档版本）身上摘掉一个技能：
     归属字段与 skills_json 同步清掉，并同步各图的配置文件。 */
  detachNodeOwnedSkill(graphName, nodeKey, name) {
    const rows = this.db.prepare(`SELECT n.id,n.graph_version_id,n.skills_json,n.owned_skills_json,v.graph_id
      FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id
      WHERE g.workspace_id=? AND g.archived_at IS NULL AND g.name=? AND n.key=?`).all(this.workspaceId, graphName, nodeKey);
    const graphIds = /* @__PURE__ */ new Set();
    const dropName = (json) => {
      try {
        const parsed = JSON.parse(json || "[]");
        return JSON.stringify(Array.isArray(parsed) ? parsed.filter((item) => String(typeof item === "string" ? item : item?.name || "") !== name) : []);
      } catch {
        return json;
      }
    };
    for (const row of rows) {
      this.db.prepare("UPDATE graph_nodes SET skills_json=?, owned_skills_json=? WHERE id=?").run(dropName(row.skills_json), dropName(row.owned_skills_json), row.id);
      graphIds.add(row.graph_id);
    }
    for (const gid of graphIds) this.syncConfig("graph.skillDetach", () => this.syncGraphFile(gid));
  }
  /* 面板弹框传来的「当前主人」标识：Agent 按库内 name 匹配；节点按图名 + 节点 key。 */
  ownerRefMatches(entry, owner) {
    if (!owner || typeof owner !== "object") return false;
    if (entry.kind === "agent") return owner.kind === "agent" && String(owner.name || "") === String(entry.agentName || "");
    return owner.kind === "node" && String(owner.graphName || "") === String(entry.graphName || "") && String(owner.nodeKey || "") === String(entry.nodeKey || "");
  }
  deleteWorkspaceSkill(p = {}, sessionId = void 0) {
    this.ensure(sessionId ?? this.currentSessionId);
    const name = String(p?.name || "").trim();
    if (!SKILL_NAME_RE.test(name)) throw new PilineError("skills/invalid", `Skill \u540D\u4E0D\u5408\u6CD5\uFF1A${name || "(\u7A7A)"}\u3002`, 400);
    const entries = this.workspaceSkillReferenceEntries(name);
    if (entries.length) {
      const ownerEntry = p?.owner ? entries.find((entry) => this.ownerRefMatches(entry, p.owner)) : null;
      const others = ownerEntry ? entries.filter((entry) => entry !== ownerEntry) : entries;
      if (others.length || !ownerEntry) {
        const labels = [...new Set(entries.map((entry) => entry.label))];
        throw new PilineError("skills/in-use", `Skill\u300C${name}\u300D\u4ECD\u88AB\u5F15\u7528\uFF0C\u4E0D\u80FD\u5220\u9664\uFF1A${labels.join("\uFF1B")}\u3002`, 409);
      }
      if (ownerEntry.kind === "agent") this.detachAgentOwnedSkill(ownerEntry.agentId, name);
      else this.detachNodeOwnedSkill(ownerEntry.graphName, ownerEntry.nodeKey, name);
    }
    const target = this.workspaceSkillRoot();
    const removed = removeWorkspaceSkill(target.root, name);
    if (!removed) throw new PilineError("skills/not-found", `Skill\u300C${name}\u300D\u5728\u5DE5\u4F5C\u533A\u91CC\u4E0D\u5B58\u5728\u3002`, 404);
    this.noteChange();
    return { deleted: name, skills: discoverWorkspaceSkills(target.root) };
  }
  /* ===== 配置文件（阶段 6「进 Git」）=====
     工作区的 Agent 与工作流定义随项目进 Git：<数据目录>/config/ 下
     agents/<name>.json、workflows/<key>.json，一物一文件。写入时机：新增/保存/
     删除 Agent、保存草稿、发布、归档、导入、复制模板之后自动同步；导出失败只记
     警告，绝不拖垮保存本身。读取时机：库空且 config/ 有文件时打开引导导入一次；
     手动导入走 config.import（默认只新增不覆盖）。 */
  configStore() {
    return this.workspaceObj ? this.stores.get(this.workspaceObj.path) : null;
  }
  recordConfigError(store, kind, error) {
    if (!store?.configDiag) return;
    const message = String(`[${kind}] ${error?.message || error}`).slice(0, 400);
    store.configDiag.errors = [...(store.configDiag.errors || []).slice(-9), { at: (/* @__PURE__ */ new Date()).toISOString(), message }];
    console.warn("[piline] config file sync failed:", message);
  }
  /* 自动同步的统一入口：任何失败只记警告，不影响主操作的成功返回。 */
  syncConfig(kind, fn) {
    const store = this.configStore();
    try {
      fn();
      if (store?.configDiag) store.configDiag.errors = [];
    } catch (error) {
      this.recordConfigError(store, kind, error);
    }
  }
  agentFileData(a) {
    return {
      format: AGENT_FILE_FORMAT,
      formatVersion: 1,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      agent: {
        name: a.name,
        displayName: a.display_name,
        role: a.role || "",
        kind: a.kind,
        avatarColor: a.avatar_color,
        avatarSeed: a.avatar_seed,
        basePrompt: a.base_prompt || "",
        models: agentModels(a),
        skills: this.db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id).map((x) => x.skill_key),
        ownedSkills: ownedSkillNames(a.owned_skills_json)
      }
    };
  }
  /* 同步一个 Agent 的配置文件；previousName 用于改名后清掉旧文件名。 */
  syncAgentFile(agentId, previousName = null) {
    const db = this.db;
    const a = db.prepare("SELECT * FROM agents WHERE id=?").get(agentId);
    if (!a || a.deleted_at) return;
    const dirs = ensureConfigDirs(this.workspaceObj.path);
    let stem = safeFileStem(a.name);
    let file = join(dirs.agents, `${stem}.json`);
    try {
      const existing = readConfigFile(dirs.agents, `${stem}.json`);
      if (existing?.agent?.name && existing.agent.name !== a.name) {
        stem = `${safeFileStem(a.name)}-${shortHash(a.name)}`;
        file = join(dirs.agents, `${stem}.json`);
      }
    } catch {
    }
    writeJsonAtomic(file, this.agentFileData(a));
    if (previousName && safeFileStem(previousName) !== safeFileStem(a.name)) {
      removeJsonFile(join(dirs.agents, `${safeFileStem(previousName)}.json`));
    }
  }
  removeAgentFileByName(name) {
    const dirs = resolveConfigDirs(this.workspaceObj.path);
    removeJsonFile(join(dirs.agents, `${safeFileStem(name)}.json`));
  }
  /* 一个版本的自包含快照，字段与 exportWorkflow 完全同构（self-contained 那套）。 */
  workflowVersionSnapshot(g, v) {
    const db = this.db;
    const nodes = db.prepare("SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson,skills_json skillsJson,models_json modelsJson,owned_skills_json ownedSkillsJson FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(v.id).map(nodeExportView);
    const edges = db.prepare("SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM graph_edges WHERE graph_version_id=? ORDER BY created_at").all(v.id);
    const assignments = db.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,ag.name agentName
      FROM node_assignments a LEFT JOIN agents ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(v.id);
    const defaultL1Name = (db.prepare("SELECT name FROM agents WHERE id=?").get(v.default_l1_agent_id) || {}).name || "";
    const names = new Set(assignments.map((a) => a.agentName).filter(Boolean));
    if (defaultL1Name) names.add(defaultL1Name);
    const agents = [...names].map((name) => db.prepare("SELECT * FROM agents WHERE name=? AND deleted_at IS NULL").get(name)).filter(Boolean).map((a) => ({
      name: a.name,
      displayName: a.display_name,
      role: a.role,
      kind: a.kind,
      model: a.model,
      avatarColor: a.avatar_color,
      avatarSeed: a.avatar_seed,
      basePrompt: a.base_prompt,
      skills: db.prepare("SELECT skill_key skillKey, required FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id),
      ownedSkills: parseOwnedSkills(a.owned_skills_json)
    }));
    return { number: v.version, status: v.status, defaultL1Agent: defaultL1Name, nodes, edges, assignments, agents };
  }
  /* 同步一条工作流的配置文件：正本＝最新已发布版本（没有已发布则最新草稿），
     未发布草稿若存在则挂在 draft 字段一并带上。 */
  syncGraphFile(graphId) {
    const db = this.db;
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(graphId);
    if (!g) return;
    const versions = db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version").all(g.id);
    if (!versions.length) return;
    const published = [...versions].reverse().find((v) => v.status === "published");
    const base = published || versions.at(-1);
    const draftRow = versions.at(-1).status === "draft" ? versions.at(-1) : null;
    const baseSnap = this.workflowVersionSnapshot(g, base);
    const draftSnap = draftRow && draftRow.id !== base.id ? this.workflowVersionSnapshot(g, draftRow) : null;
    const data = {
      format: WORKFLOW_FILE_FORMAT,
      formatVersion: 1,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      graph: { key: g.key, name: g.name, description: g.description || "" },
      status: baseSnap.status,
      version: { number: baseSnap.number, defaultL1Agent: baseSnap.defaultL1Agent },
      defaultL1Agent: baseSnap.defaultL1Agent,
      nodes: baseSnap.nodes,
      edges: baseSnap.edges,
      assignments: baseSnap.assignments,
      agents: baseSnap.agents,
      draft: draftSnap ? {
        number: draftSnap.number,
        defaultL1Agent: draftSnap.defaultL1Agent,
        nodes: draftSnap.nodes,
        edges: draftSnap.edges,
        assignments: draftSnap.assignments,
        agents: draftSnap.agents
      } : null
    };
    const dirs = ensureConfigDirs(this.workspaceObj.path);
    writeJsonAtomic(join(dirs.workflows, `${safeFileStem(g.key)}.json`), data);
  }
  removeGraphFileByKey(key) {
    const dirs = resolveConfigDirs(this.workspaceObj.path);
    removeJsonFile(join(dirs.workflows, `${safeFileStem(key)}.json`));
  }
  /* 导入一个 Agent 文件：默认只新增不覆盖；overwrite 时按名字覆盖既有 Agent。 */
  importConfigAgent(data, overwrite = false) {
    if (!data || data.format !== AGENT_FILE_FORMAT || data.formatVersion !== 1) {
      throw new PilineError("config/format", "Unsupported agent config file.");
    }
    const a = data.agent || {};
    const name = String(a.name || "").trim();
    if (!name) throw new PilineError("config/agent-name", "Agent config file has no name.");
    const fields = {
      name,
      displayName: a.displayName || name,
      role: a.role || "",
      kind: a.kind === "human" ? "human" : "agent",
      avatarColor: a.avatarColor || void 0,
      avatarSeed: a.avatarSeed || void 0,
      basePrompt: a.basePrompt || "",
      models: Array.isArray(a.models) ? a.models : a.model ? [a.model] : [],
      skills: (Array.isArray(a.skills) ? a.skills : []).map((s) => typeof s === "string" ? s : s?.skillKey).filter(Boolean),
      ownedSkills: Array.isArray(a.ownedSkills) ? a.ownedSkills : []
    };
    const existing = this.db.prepare("SELECT * FROM agents WHERE name=? AND deleted_at IS NULL").get(name);
    if (existing && !overwrite) return { name, skipped: true };
    if (existing) {
      this.setAgent({ agentId: existing.id, ...fields });
      return { name, updated: true };
    }
    this.createAgent(fields);
    return { name, created: true };
  }
  /* 把一个版本快照的内容写进指定草稿版本（指派按 agentName 对回本库 Agent）。 */
  applyConfigVersion(versionId, snap, extra = {}) {
    const db = this.db;
    const byName = new Map(db.prepare("SELECT id,name FROM agents WHERE deleted_at IS NULL").all().map((a) => [a.name, a.id]));
    const assignmentByNode = new Map((snap.assignments || []).map((a) => [a.nodeKey, a]));
    const nodes = (snap.nodes || []).map((n) => {
      const a = assignmentByNode.get(n.key);
      const assigneeKind = a?.assigneeKind || (n.kind === "human" ? "human" : "agent");
      const agentId = a && assigneeKind !== "l1_owner" && a.agentName ? byName.get(a.agentName) : void 0;
      return { ...n, assigneeKind, agentId };
    });
    this.saveGraph({ versionId, nodes, edges: snap.edges || [], defaultL1AgentId: snap.defaultL1Agent ? byName.get(snap.defaultL1Agent) : void 0, ...extra });
  }
  /* 导入一个工作流文件。文件里 base 即正本（已发布则发布，草稿则保持草稿），
     draft 字段存在时另起一个草稿版本恢复草稿内容。 */
  importConfigWorkflowFile(data, overwrite = false) {
    if (!data || data.format !== WORKFLOW_FILE_FORMAT || data.formatVersion !== 1) {
      throw new PilineError("config/format", "Unsupported workflow config file.");
    }
    const key = String(data.graph?.key || "").trim();
    if (!key) throw new PilineError("config/graph-key", "Workflow config file has no key.");
    const db = this.db;
    const existing = db.prepare("SELECT * FROM graphs WHERE workspace_id=? AND key=?").get(this.workspaceId, key);
    if (existing && !overwrite) return { key, skipped: true };
    for (const snap of [...data.agents || [], ...data.draft?.agents || []]) {
      this.importConfigAgent({ format: AGENT_FILE_FORMAT, formatVersion: 1, agent: snap }, overwrite);
    }
    let graphId;
    if (!existing) {
      this.importWorkflow({ workflow: data });
      graphId = db.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key=?").get(this.workspaceId, key)?.id;
      if (!graphId) throw new PilineError("config/import", `Workflow ${key} did not import.`);
    } else {
      graphId = existing.id;
    }
    const latest = () => db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(graphId);
    if (existing) {
      let v = latest();
      if (v.status !== "draft") {
        this.newDraft({ graphId });
        v = latest();
      }
      this.applyConfigVersion(v.id, data, { name: data.graph.name, description: data.graph.description });
    }
    if (data.status === "published") this.publishGraph({ versionId: latest().id });
    if (data.draft) {
      if (latest().status !== "draft") this.newDraft({ graphId });
      this.applyConfigVersion(latest().id, data.draft);
    }
    return { key, imported: true };
  }
  /* 打开工作区时的引导导入：库空（无工作区 Agent 且无工作流）且 config/ 有文件才做。 */
  bootstrapConfigImport(store) {
    const db = store.db;
    const agentCount = db.prepare("SELECT count(*) n FROM agents WHERE kind='agent' AND deleted_at IS NULL AND id NOT LIKE 'clone:%'").get().n;
    const graphCount = db.prepare("SELECT count(*) n FROM graphs WHERE archived_at IS NULL AND id NOT LIKE 'clone:%'").get().n;
    if (agentCount > 0 || graphCount > 0) return { bootstrapped: false, reason: "library-not-empty" };
    const dirs = resolveConfigDirs(store.workspace.path);
    const agentFiles = listConfigFiles(dirs.agents);
    const workflowFiles = listConfigFiles(dirs.workflows);
    if (!agentFiles.length && !workflowFiles.length) return { bootstrapped: false, reason: "no-config-files" };
    const prevDb = this.db, prevObj = this.workspaceObj, prevId = this.workspaceId;
    this.db = db;
    this.workspaceObj = store.workspace;
    this.workspaceId = store.workspaceId;
    try {
      const summary = { agents: [], workflows: [] };
      for (const file of agentFiles) {
        try {
          summary.agents.push(this.importConfigAgent(readConfigFile(dirs.agents, file), false));
        } catch (error) {
          this.recordConfigError(store, "bootstrap.agent", error);
        }
      }
      for (const file of workflowFiles) {
        try {
          summary.workflows.push(this.importConfigWorkflowFile(readConfigFile(dirs.workflows, file), false));
        } catch (error) {
          this.recordConfigError(store, "bootstrap.workflow", error);
        }
      }
      if (store.configDiag) store.configDiag.bootstrappedAt = (/* @__PURE__ */ new Date()).toISOString();
      return { bootstrapped: true, ...summary };
    } finally {
      this.db = prevDb;
      this.workspaceObj = prevObj;
      this.workspaceId = prevId;
    }
  }
  /* 全量导出：把当前库的 Agent 与未归档工作流全部写一遍，并清掉已不在库里的孤儿
     文件（按文件内容核对，认不出的文件不动）。 */
  configExportAll() {
    const dirs = ensureConfigDirs(this.workspaceObj.path);
    const db = this.db;
    const agents = db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY name").all();
    const agentNames = new Set(agents.map((a) => a.name));
    for (const a of agents) writeJsonAtomic(join(dirs.agents, `${safeFileStem(a.name)}.json`), this.agentFileData(a));
    const graphs = db.prepare("SELECT * FROM graphs WHERE workspace_id=? AND archived_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY key").all(this.workspaceId);
    const graphKeys = new Set(graphs.map((g) => g.key));
    for (const g of graphs) this.syncGraphFile(g.id);
    const prune = (dir, allowedStems, ownerName, owners) => {
      for (const file of listConfigFiles(dir)) {
        if (allowedStems.has(file.replace(/\.json$/, ""))) continue;
        try {
          const data = readConfigFile(dir, file);
          if (ownerName(data) && !owners.has(ownerName(data))) removeJsonFile(join(dir, file));
        } catch {
        }
      }
    };
    prune(dirs.agents, new Set(agents.map((a) => safeFileStem(a.name))), (d) => d?.agent?.name, agentNames);
    prune(dirs.workflows, new Set(graphs.map((g) => safeFileStem(g.key))), (d) => d?.graph?.key, graphKeys);
    const store = this.configStore();
    if (store?.configDiag) {
      store.configDiag.lastExportAt = (/* @__PURE__ */ new Date()).toISOString();
      store.configDiag.errors = [];
    }
    return { agents: agents.length, workflows: graphs.length };
  }
  /* 显式导入：默认只新增不覆盖；overwrite:true 时按名字/键覆盖。 */
  configImportAll(p = {}) {
    const overwrite = p?.overwrite === true;
    const dirs = resolveConfigDirs(this.workspaceObj.path);
    const store = this.configStore();
    const summary = { overwrite, agents: [], workflows: [], errors: [] };
    for (const file of listConfigFiles(dirs.agents)) {
      try {
        summary.agents.push(this.importConfigAgent(readConfigFile(dirs.agents, file), overwrite));
      } catch (error) {
        summary.errors.push({ file: `agents/${file}`, message: String(error?.message || error).slice(0, 300) });
      }
    }
    for (const file of listConfigFiles(dirs.workflows)) {
      try {
        summary.workflows.push(this.importConfigWorkflowFile(readConfigFile(dirs.workflows, file), overwrite));
      } catch (error) {
        summary.errors.push({ file: `workflows/${file}`, message: String(error?.message || error).slice(0, 300) });
      }
    }
    if (store?.configDiag) store.configDiag.lastImportAt = (/* @__PURE__ */ new Date()).toISOString();
    return summary;
  }
  configStatus() {
    const dirs = resolveConfigDirs(this.workspaceObj.path);
    const agentFiles = listConfigFiles(dirs.agents);
    const workflowFiles = listConfigFiles(dirs.workflows);
    const diag = this.configStore()?.configDiag || {};
    return {
      dir: dirs.dir,
      agents: { count: agentFiles.length, files: agentFiles },
      workflows: { count: workflowFiles.length, files: workflowFiles },
      lastExportAt: diag.lastExportAt || null,
      lastImportAt: diag.lastImportAt || null,
      bootstrappedAt: diag.bootstrappedAt || null,
      lastError: (diag.errors || []).at(-1) || null,
      errorCount: (diag.errors || []).length
    };
  }
  /* 随 state 下发的轻量视图（目录与文件数每次实扫，诊断取缓存）。 */
  configFilesView() {
    try {
      const dirs = resolveConfigDirs(this.workspaceObj.path);
      const diag = this.configStore()?.configDiag || {};
      return {
        dir: dirs.dir,
        agentCount: listConfigFiles(dirs.agents).length,
        workflowCount: listConfigFiles(dirs.workflows).length,
        lastExportAt: diag.lastExportAt || null,
        lastImportAt: diag.lastImportAt || null,
        lastError: (diag.errors || []).at(-1) || null
      };
    } catch {
      return null;
    }
  }
  /* 工作区 Agent / 节点的 ownedSkills 落库形态：只记名字时按名字校验；带全文的
     （第 1 阶段旧形态）仍走完整校验。 */
  validateWorkspaceOwnedSkills(input, label, reservedNames = void 0) {
    const result = validateOwnedSkillRefs(input, { label, reservedNames: reservedNames ?? this.reservedSkillNames() });
    if (!result.ok) throw new PilineError("skills/invalid", result.errors.join("\uFF1B"), 400);
    return result.skills;
  }
  /* 工具层的异步归一：工作区只记名字也算合法；带全文的条目仍按完整规则 + 宿主清单
     撞名校验。全局（模板）保持第 1 阶段的全文校验。 */
  async validateOwnedSkillRefsAsync(input, label, cwd) {
    const result = validateOwnedSkillRefs(input, { label, reservedNames: await this.hostReservedSkillNames(cwd) });
    if (!result.ok) throw new PilineError("skills/invalid", result.errors.join("\uFF1B"), 400);
    return result.skills;
  }
  /* 复制模板时的节点指派解析（两条克隆分支共用）：真人指派（全局 Agent 是真人，
     或指派本身是 human）不复制——按顺序解析成工作区已有的真人：
     ① id = clone:agent:<全局真人 id>（旧克隆形态）；② display_name 相同；③ name 相同。
     三步都不命中 → 整单复制失败（事务回滚），不静默降级。
     其余指派仍经 opts.agentFor 复制成工作区 Agent。 */
  cloneResolveAssignment(tx, a, agentFor, humans) {
    if (a.assignee_kind === "l1_owner") return { assigneeKind: "l1_owner", agentId: null, snapshotJson: "{}" };
    const ga = a.agent_id ? this.global.prepare("SELECT id,name,kind,display_name FROM global_agents WHERE id=? AND deleted_at IS NULL").get(a.agent_id) : null;
    if (ga?.kind === "human" || a.assignee_kind === "human") {
      let gname = ga?.name || "";
      if (!gname) {
        try {
          gname = JSON.parse(a.agent_snapshot_json || "{}").name || "";
        } catch {
          gname = "";
        }
      }
      const displayName = ga?.display_name || gname;
      const findHuman = (cond, ...args) => tx.prepare(`SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL AND ${cond}`).get(this.workspaceId, ...args);
      const local = ga && findHuman("id=?", `clone:agent:${ga.id}`) || (displayName ? findHuman("display_name=?", displayName) : null) || (gname ? findHuman("name=?", gname) : null);
      if (!local) {
        throw new PilineError("agent/human-missing", `\u5DE5\u4F5C\u533A\u91CC\u6CA1\u6709\u771F\u4EBA\u300C${displayName || gname}\u300D\uFF0C\u8BF7\u5148\u5728 Agent \u9875\u65B0\u5EFA\u8BE5\u771F\u4EBA\uFF0C\u518D\u590D\u5236\u5DE5\u4F5C\u6D41\u3002`, 400);
      }
      humans.push({ name: local.name, agentId: local.id });
      return { assigneeKind: "human", agentId: local.id, snapshotJson: JSON.stringify({ name: local.name }) };
    }
    const localAgent = agentFor(tx, a.agent_id);
    const assigneeKind = localAgent?.kind === "human" ? "human" : "agent";
    return {
      assigneeKind,
      agentId: localAgent?.id || null,
      snapshotJson: JSON.stringify(localAgent ? { name: localAgent.name } : {})
    };
  }
  /* 全局工作流模板整套克隆进工作区（阶段 4：唯一调用方是 instantiateWorkflow；
     指派 Agent 一律经 opts.agentFor 解析成工作区 Agent，不再有自动克隆兜底）。 */
  cloneGlobalGraph(globalGraphId, visible = false, opts = {}) {
    this.ensureGlobal();
    const agentFor = opts?.agentFor;
    if (typeof agentFor !== "function") throw new PilineError("graph/clone", "cloneGlobalGraph \u9700\u8981 agentFor\uFF08\u5168\u5C40 Agent \u662F\u6A21\u677F\uFF0C\u5FC5\u987B\u590D\u5236\u6210\u672C\u5DE5\u4F5C\u533A Agent\uFF09\u3002", 500);
    const g = this.global.prepare("SELECT * FROM global_graphs WHERE id=? AND archived_at IS NULL").get(globalGraphId);
    if (!g) throw new PilineError("graph/not-found", "Shared workflow not found.", 404);
    const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id);
    if (!v) throw new PilineError("graph/unpublished", "Shared workflow has no published version.");
    const localGraphId = visible ? randomUUID() : `clone:graph:${g.id}`;
    const localVersionId = visible ? randomUUID() : `clone:version:${v.id}`;
    const exists = !visible && this.db.prepare("SELECT * FROM graphs WHERE id=?").get(localGraphId);
    if (exists) {
      const same = this.db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND version=?").get(localGraphId, v.version);
      if (same) return { graphId: localGraphId, versionId: same.id, humans: [] };
      const humans2 = [];
      return withImmediateTx(this.db, (tx) => {
        const defaultAgent = agentFor(tx, v.default_l1_agent_id);
        if (!defaultAgent) throw new PilineError("agent/not-found", "Shared default L1 agent is missing.");
        tx.prepare("UPDATE graphs SET name=?,description=?,updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(g.name, g.description || "", localGraphId);
        tx.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)").run(localVersionId, localGraphId, v.version, "draft", defaultAgent.id);
        const nodes = this.global.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(v.id);
        const assigns = new Map(this.global.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(v.id).map((a) => [a.node_key, a]));
        for (const node of nodes) {
          const a = assigns.get(node.key);
          tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
            randomUUID(),
            localVersionId,
            node.key,
            node.name,
            node.kind,
            node.node_role,
            node.layout_x || 0,
            node.layout_y || 0,
            node.prompt || "",
            node.outcome || null,
            node.config_json || "{}",
            nodeListJson(mergeSkills(nodeSkills(node), ownedSkillNames(node.owned_skills_json))),
            nodeListJson(node.models_json),
            JSON.stringify(ownedSkillNames(node.owned_skills_json).map((name) => ({ name }))),
            node.sort_order || 0
          );
          if (node.node_role === "normal" && a) {
            const r = this.cloneResolveAssignment(tx, a, agentFor, humans2);
            tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
              VALUES (?,?,?,?,?,?,?)`).run(
              randomUUID(),
              localVersionId,
              node.key,
              node.kind,
              r.assigneeKind,
              r.agentId,
              r.snapshotJson
            );
          }
        }
        for (const e of this.global.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(v.id)) {
          tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
            VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), localVersionId, e.from_key, e.to_key, e.kind, e.guard_json || null, e.max_iterations || null, e.label || "");
        }
        tx.prepare("UPDATE graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='shared' WHERE id=?").run(localVersionId);
        return { graphId: localGraphId, versionId: localVersionId, humans: humans2 };
      });
    }
    const humans = [];
    return withImmediateTx(this.db, (tx) => {
      const defaultAgent = agentFor(tx, v.default_l1_agent_id);
      if (!defaultAgent) throw new PilineError("agent/not-found", "Shared default L1 agent is missing.");
      let key = visible ? `shared-${g.key}-copy` : `shared-${g.key}`;
      let n = 2;
      while (tx.prepare("SELECT 1 FROM graphs WHERE workspace_id=? AND key=?").get(this.workspaceId, key)) key = `shared-${g.key}${visible ? "-copy" : ""}-${n++}`;
      tx.prepare("INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)").run(localGraphId, this.workspaceId, key, visible ? `${g.name}\uFF08\u5DE5\u4F5C\u533A\u526F\u672C\uFF09` : g.name, g.description || "");
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id)
        VALUES (?,?,?,?,?)`).run(localVersionId, localGraphId, v.version, "draft", defaultAgent.id);
      const nodes = this.global.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(v.id);
      const assigns = new Map(this.global.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(v.id).map((a) => [a.node_key, a]));
      const ids = /* @__PURE__ */ new Map();
      for (const node of nodes) {
        const id = randomUUID();
        ids.set(node.key, id);
        const a = assigns.get(node.key);
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          id,
          localVersionId,
          node.key,
          node.name,
          node.kind,
          node.node_role,
          node.layout_x || 0,
          node.layout_y || 0,
          node.prompt || "",
          node.outcome || null,
          node.config_json || "{}",
          nodeListJson(mergeSkills(nodeSkills(node), ownedSkillNames(node.owned_skills_json))),
          nodeListJson(node.models_json),
          JSON.stringify(ownedSkillNames(node.owned_skills_json).map((name) => ({ name }))),
          node.sort_order || 0
        );
        if (node.node_role === "normal" && a) {
          const r = this.cloneResolveAssignment(tx, a, agentFor, humans);
          tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
            VALUES (?,?,?,?,?,?,?)`).run(
            randomUUID(),
            localVersionId,
            node.key,
            node.kind,
            r.assigneeKind,
            r.agentId,
            r.snapshotJson
          );
        }
      }
      for (const e of this.global.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(v.id)) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), localVersionId, e.from_key, e.to_key, e.kind, e.guard_json || null, e.max_iterations || null, e.label || "");
      }
      if (!visible) tx.prepare("UPDATE graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='shared' WHERE id=?").run(localVersionId);
      return { graphId: localGraphId, versionId: localVersionId, humans };
    });
  }
  newGlobalDraft(p) {
    this.ensureGlobal();
    const gid = p.graphId;
    const g = this.global.prepare("SELECT * FROM global_graphs WHERE id=?").get(gid);
    if (!g) throw new PilineError("graph/not-found", "Shared workflow not found.", 404);
    const current = this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(gid);
    if (!current) throw new PilineError("version/not-found", "No shared version.");
    if (current.status === "draft") return this.globalDesignState();
    return withImmediateTx(this.global, (tx) => {
      const id = randomUUID();
      const version = current.version + 1;
      tx.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,based_on_version_id,default_l1_agent_id)
        VALUES (?,?,?, 'draft', ?, ?)`).run(id, gid, version, current.id, current.default_l1_agent_id);
      for (const n of tx.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(current.id)) {
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          randomUUID(),
          id,
          n.key,
          n.name,
          n.kind,
          n.node_role,
          n.layout_x,
          n.layout_y,
          n.prompt,
          n.outcome,
          n.config_json,
          nodeListJson(n.skills_json),
          nodeListJson(n.models_json),
          n.owned_skills_json || "[]",
          n.sort_order || 0
        );
      }
      for (const a of tx.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), id, a.node_key, a.node_kind, a.assignee_kind, a.agent_id, a.agent_snapshot_json);
      }
      for (const e of tx.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), id, e.from_key, e.to_key, e.kind, e.guard_json, e.max_iterations, e.label);
      }
      return this.globalDesignState();
    });
  }
  exportGlobalWorkflow(p) {
    this.ensureGlobal();
    const g = this.global.prepare("SELECT * FROM global_graphs WHERE id=?").get(p.graphId);
    if (!g) throw new PilineError("graph/not-found", "Shared workflow not found.", 404);
    const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id) || this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(g.id);
    if (!v) throw new PilineError("version/not-found", "No shared workflow version.");
    const nodes = this.global.prepare("SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson,skills_json skillsJson,models_json modelsJson,owned_skills_json ownedSkillsJson FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(v.id).map(nodeExportView);
    const edges = this.global.prepare("SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM global_graph_edges WHERE graph_version_id=? ORDER BY created_at").all(v.id);
    const assignments = this.global.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,ag.name agentName
      FROM global_node_assignments a LEFT JOIN global_agents ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(v.id);
    const defaultL1Name = (this.global.prepare("SELECT name FROM global_agents WHERE id=?").get(v.default_l1_agent_id) || {}).name || "";
    const names = new Set(assignments.map((a) => a.agentName).filter(Boolean));
    if (defaultL1Name) names.add(defaultL1Name);
    const agents = [...names].map((name) => this.global.prepare("SELECT * FROM global_agents WHERE name=? AND deleted_at IS NULL").get(name)).filter(Boolean).map((a) => ({
      name: a.name,
      displayName: a.display_name,
      role: a.role,
      kind: a.kind,
      model: agentModels(a)[0] || a.model,
      models: agentModels(a),
      avatarColor: a.avatar_color,
      avatarSeed: a.avatar_seed,
      basePrompt: a.base_prompt,
      skills: this.global.prepare("SELECT skill_key skillKey, required FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id),
      ownedSkills: parseOwnedSkills(a.owned_skills_json)
    }));
    const defaultL1 = defaultL1Name;
    return {
      format: "piline.workflow",
      formatVersion: 1,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      graph: { key: g.key, name: g.name, description: g.description },
      version: { number: v.version, defaultL1Agent: defaultL1 },
      defaultL1Agent: defaultL1,
      nodes,
      edges,
      assignments,
      agents,
      sourceScope: "global"
    };
  }
  importGlobalWorkflow(p) {
    this.ensureGlobal();
    const data = p?.workflow || p;
    if (!data || data.format !== "piline.workflow" || data.formatVersion !== 1) throw new PilineError("import/format", "Unsupported workflow file.");
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw new PilineError("import/nodes", "Workflow has no nodes/edges.");
    if (!data.nodes.some((n) => n.nodeRole === "start") || !data.nodes.some((n) => n.nodeRole === "end")) throw new PilineError("import/endpoints", "Workflow needs exactly one Start and one End.");
    const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
    const importedKeys = /* @__PURE__ */ new Set();
    for (const n of data.nodes) {
      if (!n.key || !keyRe.test(String(n.key)) || importedKeys.has(n.key)) throw new PilineError("import/key", "Imported node keys must be unique safe 1-64 characters.");
      importedKeys.add(n.key);
    }
    for (const e of data.edges) if (!importedKeys.has(e.fromKey) || !importedKeys.has(e.toKey)) throw new PilineError("import/edge", "Imported edge endpoints are missing.");
    const existing = new Set(this.global.prepare("SELECT key FROM global_graphs").all().map((x) => x.key));
    let key = String(data.graph?.key || "imported").replace(/[^A-Za-z0-9_-]/g, "-") || "imported";
    if (existing.has(key)) {
      let i = 2;
      while (existing.has(`${key}-${i}`)) i++;
      key = `${key}-${i}`;
    }
    const byName = new Map(this.global.prepare("SELECT * FROM global_agents WHERE deleted_at IS NULL").all().map((a) => [a.name, a]));
    const ensureAgent = (snap) => {
      if (!snap) return null;
      if (snap.name && byName.has(snap.name)) return byName.get(snap.name);
      const id = randomUUID();
      const kind = snap.kind === "human" ? "human" : "agent";
      const name = snap.name || `shared-agent-${id.slice(-6)}`;
      const models = kind === "human" ? [] : sanitizeModels(snap.models ?? (snap.model ? [snap.model] : []));
      this.global.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model,models_json,owned_skills_json)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
        id,
        kind,
        name,
        snap.displayName || name,
        snap.role || "",
        snap.avatarColor || "#64748b",
        snap.avatarSeed || name,
        snap.basePrompt || "",
        models[0] || "",
        JSON.stringify(models),
        JSON.stringify(parseOwnedSkills(snap.ownedSkills))
      );
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=?").get(id);
      byName.set(name, a);
      return a;
    };
    const defaultAgent = ensureAgent(data.agents?.find((a) => a.name === data.defaultL1Agent)) || [...byName.values()].find((a) => a.kind === "agent");
    if (!defaultAgent) throw new PilineError("import/l1", "\u5BFC\u5165\u5931\u8D25\uFF1A\u6587\u4EF6\u91CC\u6CA1\u6709\u53EF\u7528\u7684\u8D1F\u8D23\u4EBA Agent\u3002\u8BF7\u5148\u65B0\u5EFA\u4E00\u4E2A\u5171\u4EAB Agent\uFF0C\u518D\u91CD\u65B0\u5BFC\u5165\u3002");
    const graphId = randomUUID();
    const versionId = randomUUID();
    return withImmediateTx(this.global, (tx) => {
      tx.prepare("INSERT INTO global_graphs (id,key,name,description) VALUES (?,?,?,?)").run(graphId, key, data.graph?.name || "\u5BFC\u5165\u7684\u5171\u4EAB\u5DE5\u4F5C\u6D41", data.graph?.description || "");
      tx.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)").run(versionId, graphId, 1, "draft", defaultAgent.id);
      for (const [i, n] of data.nodes.entries()) {
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          randomUUID(),
          versionId,
          n.key,
          n.name || n.key,
          n.kind || (n.nodeRole === "normal" ? "agent" : "marker"),
          n.nodeRole || "normal",
          n.x || 0,
          n.y || 0,
          n.prompt || "",
          n.outcome || null,
          n.configJson || "{}",
          nodeListJson(n.skills),
          nodeListJson(n.models),
          JSON.stringify(parseOwnedSkills(n.ownedSkills)),
          i
        );
      }
      for (const a of data.assignments || []) {
        const snap = data.agents?.find((x) => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null);
        const agent = a.assigneeKind === "l1_owner" ? null : ensureAgent(snap);
        tx.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), versionId, a.nodeKey, a.nodeKind, a.assigneeKind, agent?.id || null, "{}");
      }
      for (const e of data.edges) {
        tx.prepare(`INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), versionId, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
      }
      return this.globalDesignState();
    });
  }
  globalAction(body) {
    this.ensureGlobal();
    const type = body?.type;
    const p = body?.payload || {};
    if (!type) throw new PilineError("action/missing", "Missing action type.");
    if (type === "skills.stats") return this.skillsStats(false);
    if (type === "skill.read") return this.globalSkillRead(p);
    if (type === "agent.avatar") {
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=?").get(p.agentId);
      if (!a) throw new PilineError("agent/not-found", "Shared agent not found.", 404);
      const seed = String(p.seed || "").trim();
      if (!seed) throw new PilineError("agent/seed", "Seed is required.");
      this.global.prepare("UPDATE global_agents SET avatar_seed=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(seed, a.id);
      return this.globalDesignState();
    }
    if (type === "agent.save") {
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=?").get(p.agentId);
      if (!a) throw new PilineError("agent/not-found", "Shared agent not found.", 404);
      const name = String(p.name || a.name).trim();
      if (!name) throw new PilineError("agent/name", "Agent name is required.");
      const models = a.kind === "human" ? [] : Array.isArray(p.models) ? sanitizeModels(p.models) : p.model !== void 0 ? sanitizeModels([p.model]) : agentModels(a);
      const ownedJson = p.ownedSkills !== void 0 ? JSON.stringify(this.validateOwnedSkillList(p.ownedSkills, `Agent ${name}`)) : null;
      this.global.prepare(`UPDATE global_agents SET name=?,display_name=?,role=?,model=?,models_json=?,avatar_color=?,avatar_seed=?,base_prompt=?,owned_skills_json=COALESCE(?,owned_skills_json),updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(
        name,
        p.displayName || name,
        p.role ?? a.role,
        models[0] || "",
        JSON.stringify(models),
        p.avatarColor || a.avatar_color,
        p.avatarSeed || a.avatar_seed,
        p.basePrompt ?? a.base_prompt,
        ownedJson,
        a.id
      );
      if (Array.isArray(p.skills)) {
        this.global.prepare("DELETE FROM global_agent_skills WHERE agent_id=?").run(a.id);
        for (const key of p.skills) if (String(key || "").trim()) this.global.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), a.id, String(key).trim());
      }
      return this.globalDesignState();
    }
    if (type === "agent.create") {
      const name = String(p.name || "").trim();
      if (!name) throw new PilineError("agent/name", "Agent name is required.");
      const kind = p.kind === "human" ? "human" : "agent";
      const models = kind === "human" ? [] : sanitizeModels(p.models ?? (p.model ? [p.model] : []));
      const owned = this.validateOwnedSkillList(p.ownedSkills, `Agent ${name}`);
      const id = randomUUID();
      withImmediateTx(this.global, (tx) => {
        tx.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model,models_json,owned_skills_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(id, kind, name, p.displayName || name, p.role || "", p.avatarColor || "#64748b", p.avatarSeed || name, p.basePrompt || "", models[0] || "", JSON.stringify(models), JSON.stringify(owned));
        if (Array.isArray(p.skills)) {
          const seen = /* @__PURE__ */ new Set();
          for (const rawKey of p.skills) {
            const key = String(rawKey || "").trim();
            if (!key || seen.has(key)) continue;
            seen.add(key);
            tx.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), id, key);
          }
        }
      });
      return this.globalDesignState();
    }
    if (type === "graph.create") {
      const name = String(p.name || "").trim();
      if (!name) throw new PilineError("graph/name", "Workflow name is required.");
      const agent = this.global.prepare("SELECT id FROM global_agents WHERE deleted_at IS NULL AND kind='agent' ORDER BY created_at, rowid").get();
      if (!agent) throw new PilineError("agent/none-available", "\u6CA1\u6709\u53EF\u7528\u7684\u5171\u4EAB Agent\uFF1A\u8BF7\u5148\u65B0\u5EFA\u4E00\u4E2A\u5171\u4EAB Agent\uFF0C\u518D\u65B0\u5EFA\u5DE5\u4F5C\u6D41\u3002", 400);
      return withImmediateTx(this.global, (tx) => {
        const id = randomUUID();
        const key = p.key || `global-${Date.now().toString(36)}`;
        tx.prepare("INSERT INTO global_graphs (id,key,name,description) VALUES (?,?,?,?)").run(id, key, name, p.description || "");
        const v = randomUUID();
        tx.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`).run(v, id, 1, "draft", agent.id);
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,sort_order) VALUES (?,?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "start", "\u5F00\u59CB", "marker", "start", 180, 0, 0);
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,sort_order) VALUES (?,?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "end", "\u5B8C\u6210", "marker", "end", 180, 272, 1);
        return this.globalDesignState();
      });
    }
    if (type === "graph.newDraft") return this.newGlobalDraft(p);
    if (type === "graph.save") {
      const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE id=?").get(p.versionId);
      if (!v) throw new PilineError("version/not-found", "Shared version not found.", 404);
      if (v.status !== "draft") throw new PilineError("version/published", "Published shared versions are immutable; create a new draft.");
      const storedNodes = () => this.global.prepare(`SELECT n.key,n.name,n.kind,n.node_role,n.layout_x,n.layout_y,n.prompt,n.outcome,n.config_json,n.skills_json,n.models_json,n.owned_skills_json,
          a.assignee_kind,a.agent_id FROM global_graph_nodes n
          LEFT JOIN global_node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
          WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(v.id).map((n) => ({
        key: n.key,
        name: n.name,
        kind: n.kind,
        nodeRole: n.node_role,
        x: n.layout_x,
        y: n.layout_y,
        prompt: n.prompt || "",
        outcome: n.outcome ?? void 0,
        configJson: n.config_json || "{}",
        skills: sanitizeNodeList(n.skills_json),
        models: sanitizeNodeList(n.models_json),
        ownedSkills: parseOwnedSkills(n.owned_skills_json),
        assigneeKind: n.assignee_kind ?? void 0,
        agentId: n.agent_id ?? void 0
      }));
      const storedEdges = () => this.global.prepare("SELECT from_key,to_key,kind,guard_json,max_iterations,label FROM global_graph_edges WHERE graph_version_id=?").all(v.id).map((e) => ({ fromKey: e.from_key, toKey: e.to_key, kind: e.kind, guardJson: e.guard_json ?? void 0, maxIterations: e.max_iterations ?? void 0, label: e.label || "" }));
      const nodes = (Array.isArray(p.nodes) ? p.nodes : storedNodes()).map((n) => ({ ...n, agentId: n.agentId ?? n.assigneeAgentId }));
      const edges = Array.isArray(p.edges) ? p.edges : storedEdges();
      if (nodes.filter((n) => n.nodeRole === "start").length !== 1 || nodes.filter((n) => n.nodeRole === "end").length !== 1) throw new PilineError("graph/endpoints", "Exactly one Start and one End are required.");
      const keys = /* @__PURE__ */ new Set();
      const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
      const ownedByKey = /* @__PURE__ */ new Map();
      for (const n of nodes) {
        if (!n.key || !keyRe.test(String(n.key)) || keys.has(n.key)) throw new PilineError("graph/key", "Node keys must be unique 1-64 safe characters.");
        keys.add(n.key);
        if (n.ownedSkills !== void 0) ownedByKey.set(n.key, this.validateOwnedSkillList(n.ownedSkills, `\u8282\u70B9 ${n.key}`));
      }
      for (const e of edges) {
        if (!keyRe.test(String(e.fromKey)) || !keyRe.test(String(e.toKey)) || !keys.has(e.fromKey) || !keys.has(e.toKey) || e.fromKey === e.toKey) throw new PilineError("graph/edge", "Edge endpoints must be distinct safe existing nodes.");
        if (e.kind === "rework" && (!e.guardJson || !String(e.guardJson).trim() || !e.maxIterations || Number(e.maxIterations) < 1)) throw new PilineError("graph/rework", "Rework edges need a guard and max iterations.");
      }
      const nodeByKey = new Map(nodes.map((n) => [n.key, n]));
      for (const e of edges) if (nodeByKey.get(e.fromKey)?.nodeRole === "end" || nodeByKey.get(e.toKey)?.nodeRole === "start") throw new PilineError("graph/edge", "Edges cannot leave End or enter Start.");
      const edgeSigs = /* @__PURE__ */ new Set();
      for (const e of edges) {
        if ((e.kind || "flow") === "rework" && nodeByKey.get(e.toKey)?.nodeRole !== "normal") throw new PilineError("graph/edge", "Rework edges must target a normal node.");
        const sig = `${e.fromKey}>${e.toKey}>${e.kind || "flow"}`;
        if (edgeSigs.has(sig)) throw new PilineError("graph/edge", "Duplicate edges are not allowed.");
        edgeSigs.add(sig);
      }
      for (const n of nodes) {
        if (n.nodeRole !== "normal") continue;
        const kind = n.kind || "agent";
        const assigneeKind = n.assigneeKind || (kind === "human" ? "human" : "agent");
        if (assigneeKind === "l1_owner") continue;
        if (!n.agentId) throw new PilineError("graph/assignment", `Node ${n.key} needs an agent.`);
        const agent = this.global.prepare("SELECT kind FROM global_agents WHERE id=?").get(n.agentId);
        const wantAgentKind = kind === "human" ? "human" : "agent";
        if (!agent || agent.kind !== wantAgentKind) throw new PilineError("graph/assignment", `Node ${n.key} needs a matching ${wantAgentKind} assignee.`);
      }
      return withImmediateTx(this.global, (tx) => {
        tx.prepare("DELETE FROM global_graph_edges WHERE graph_version_id=?").run(v.id);
        tx.prepare("DELETE FROM global_node_assignments WHERE graph_version_id=?").run(v.id);
        tx.prepare("DELETE FROM global_graph_nodes WHERE graph_version_id=?").run(v.id);
        for (const [i, n] of nodes.entries()) {
          const role = n.nodeRole || "normal";
          const kind = role === "normal" ? n.kind : "marker";
          tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
            randomUUID(),
            v.id,
            n.key,
            n.name || n.key,
            kind,
            role,
            Number(n.x) || 0,
            Number(n.y) || 0,
            n.prompt || "",
            n.outcome || null,
            n.configJson || "{}",
            nodeListJson(n.skills),
            nodeListJson(n.models),
            JSON.stringify(ownedByKey.get(n.key) || []),
            i
          );
          if (role === "normal") {
            const assigneeKind = n.assigneeKind || (kind === "human" ? "human" : "agent");
            const agentId = assigneeKind === "l1_owner" ? null : n.agentId || null;
            tx.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
              VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, kind, assigneeKind, agentId, "{}");
          }
        }
        for (const e of edges) {
          tx.prepare(`INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
            VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
        }
        if (p.name || p.description !== void 0) tx.prepare("UPDATE global_graphs SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(p.name || null, p.description ?? null, v.graph_id);
        if (p.defaultL1AgentId) {
          const defAgent = tx.prepare("SELECT kind FROM global_agents WHERE id=?").get(p.defaultL1AgentId);
          if (!defAgent || defAgent.kind !== "agent") throw new PilineError("graph/l1", "Default L1 must be a shared Agent.");
          tx.prepare("UPDATE global_graph_versions SET default_l1_agent_id=? WHERE id=?").run(p.defaultL1AgentId, v.id);
        }
        return this.globalDesignState();
      });
    }
    if (type === "graph.publish") {
      const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE id=?").get(p.versionId);
      if (!v) throw new PilineError("version/not-found", "Shared version not found.", 404);
      if (v.status !== "published") {
        const reserved = Array.isArray(p.reservedSkillNames) ? p.reservedSkillNames : this.reservedSkillNames();
        assertGraphPublishable(globalGraphDefinition(this.global, v, reserved));
        const check = this.publishSkillsCheck(v.id, "global");
        if (check) return check.then(() => {
          this.global.prepare("UPDATE global_graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='global' WHERE id=?").run(v.id);
          return this.globalDesignState();
        });
        this.global.prepare("UPDATE global_graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='global' WHERE id=?").run(v.id);
      }
      return this.globalDesignState();
    }
    if (type === "agent.delete") {
      const id = String(p.agentId || "").replace(/^shared:agent:/, "");
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(id);
      if (!a) throw new PilineError("agent/not-found", "Shared agent not found.", 404);
      if (!p.confirm) return { confirmationNeeded: true, message: `\u5C06\u8F6F\u5220\u5171\u4EAB Agent ${a.name}\uFF1B\u8BF7\u5411\u7528\u6237\u786E\u8BA4\u540E\u5E26 confirm:true \u91CD\u8BD5\u3002` };
      const refs = this.global.prepare("SELECT (SELECT count(*) FROM global_graph_versions WHERE default_l1_agent_id=?)+(SELECT count(*) FROM global_node_assignments WHERE agent_id=?) n").get(a.id, a.id).n;
      if (refs) throw new PilineError("agent/in-use", `\u88AB ${refs} \u5904\u5F15\u7528\uFF08\u5171\u4EAB\u56FE\u7248\u672C\u9ED8\u8BA4 L1/\u8282\u70B9\u6307\u6D3E\uFF09\uFF0C\u7981\u6B62\u5220\u9664\u3002`, 409);
      this.global.prepare("UPDATE global_agents SET deleted_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(a.id);
      return { ...this.globalDesignState(), deleted: a.id };
    }
    if (type === "graph.archive") {
      const id = String(p.graphId || "").replace(/^shared:graph:/, "");
      const g = this.global.prepare("SELECT * FROM global_graphs WHERE id=?").get(id);
      if (!g) throw new PilineError("graph/not-found", "Shared workflow not found.", 404);
      if (!p.confirm) return { confirmationNeeded: true, message: `\u5C06\u5F52\u6863\u5171\u4EAB\u5DE5\u4F5C\u6D41 ${g.name}\uFF1B\u8BF7\u5411\u7528\u6237\u786E\u8BA4\u540E\u5E26 confirm:true \u91CD\u8BD5\u3002` };
      this.global.prepare("UPDATE global_graphs SET archived_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(g.id);
      return { archived: g.id, referencedTasks: 0, onlyArchive: false };
    }
    throw new PilineError("action/unknown", `Unknown shared action: ${type}`);
  }
  /* ===== 双作用域分派（scope: 'workspace' | 'global'） =====
     上层只保留一套 Agent / Workflow 工具，每个工具带可选 scope（默认 workspace）。
     本层只做入参归一与路由，**不复制任何业务分支**：
       workspace → 既有 action() / state() / archiveGraph() / validateGraph() / exportWorkflow() / importWorkflow()
       global    → 既有 globalAction() / globalAgentsRaw() / globalGraphsRaw() / exportGlobalWorkflow() / importGlobalWorkflow()
     全局写操作在本层显式 noteChange()：全局定义跨工作区共享，写完必须唤醒 SSE，
     否则面板不刷新（历史上有人绕过插件进程直写 SQLite 造成过线上投诉）。工具层
     仍按既有约定各自 noteChange()（与 archiveGraph/setDefaultL1Agent 同款双保险），
     revision 单调递增、只多一帧 SSE 通知，无状态语义。 */
  /* 省略/空串 → workspace；非法值一律 400，不静默回落到某个作用域。 */
  normalizeScope(raw) {
    const s = String(raw ?? "").trim().toLowerCase();
    if (!s) return "workspace";
    if (s !== "workspace" && s !== "global") {
      throw new PilineError("scope/invalid", `scope \u53EA\u80FD\u662F workspace \u6216 global\uFF08\u7701\u7565\uFF1Dworkspace\uFF09\uFF0C\u6536\u5230\u300C${raw}\u300D`, 400);
    }
    return s;
  }
  /* ===== 全局即模板（v17 阶段 4）=====
     全局工作流与全局 Agent 只是模板：建任务与指派一律拒绝，提示先复制到工作区。
     真人不是模板（工作区真人直接可用；全局真人不存在复制一说）。 */
  templateGuardError(kind, raw) {
    const label = kind === "graph" ? "\u5168\u5C40\u5DE5\u4F5C\u6D41" : "\u5168\u5C40 Agent";
    throw new PilineError("template/global", `${label} \u662F\u6A21\u677F\uFF0C\u4E0D\u80FD\u76F4\u63A5\u4F7F\u7528\uFF1A\u8BF7\u5148\u5728\u5168\u5C40\u9762\u677F\u70B9\u300C\u590D\u5236\u5230\u5DE5\u4F5C\u533A\u300D\u3002\uFF08\u6536\u5230\uFF1A${raw}\uFF09`, 400);
  }
  /* 建任务等工作区写路径的工作流 id 守卫：shared:graph: 前缀直接拒绝；
     裸全局 id（工作区查不到、全局库里有）同样拒绝并提示先复制。 */
  assertWorkspaceGraphId(raw) {
    const id = String(raw ?? "").trim();
    if (id.startsWith("shared:graph:")) this.templateGuardError("graph", id);
    return id;
  }
  /* 指派类入参的 Agent id 守卫：shared:agent:（全局投影）与 clone:agent:（旧自动克隆
     的遗留形态）都不是工作区自有 Agent，一律拒绝并提示先复制。 */
  assertWorkspaceAgentId(raw) {
    const id = String(raw ?? "").trim();
    if (id.startsWith("shared:agent:") || id.startsWith("clone:agent:")) this.templateGuardError("agent", id);
    return id;
  }
  /* 全局 id 兼容：接受 `shared:agent:<id>` / `shared:graph:<id>` / `shared:version:<id>`
     与裸 id，统一收敛成裸 id。workspace 作用域不剥离前缀——前缀 id 在工作区库里
     查不到即 404，全局对象在工作区语义下天然只读。 */
  globalBareId(raw, ...prefixes) {
    const s = String(raw ?? "").trim();
    for (const prefix of prefixes) if (s.startsWith(prefix)) return s.slice(prefix.length);
    return s;
  }
  /* Agent 双作用域：list/get/create/update/delete/validate 六个动作 × 两套实现。
     返回字段沿用既有：list/create/update 给 agents，get 给 agent，delete 给 deleted，
     validate 给 {agentId,ok,issues}；全局对象自带 scope:'global' + shared:true。 */
  agentStore(rawScope = "workspace", sessionId = void 0) {
    const scope = this.normalizeScope(rawScope);
    const global = scope === "global";
    const sid = sessionId ?? this.currentSessionId;
    const all = () => global ? this.globalAgentsRaw() : this.state(sid).agents;
    const bare = (raw) => global ? this.globalBareId(raw, "shared:agent:") : String(raw ?? "");
    const summary = (a) => ({ id: a.id, name: a.name, displayName: a.displayName, role: a.role, kind: a.kind, model: a.model, models: a.models, skills: a.skills });
    return {
      scope,
      list: () => ({ agents: global ? all().map((a) => ({ ...summary(a), scope: "global", shared: true })) : all().map(summary) }),
      get: (p) => {
        const id = bare(p?.agentId);
        return { agent: all().find((a) => a.id === id || a.name === id || !global && a.sourceId === id) || null };
      },
      create: async (p) => {
        const payload = await this.normalizeOwnedSkillsForPayload(p || {}, `Agent ${p?.name || ""}`, sid, scope);
        if (global) {
          this.globalAction({ type: "agent.create", payload });
          this.noteChange();
          return { agents: all() };
        }
        return { agents: this.action({ sessionId: sid, type: "agent.create", payload }).agents };
      },
      update: async (p) => {
        const label = `Agent ${p?.name || p?.agentId || ""}`;
        const payload = await this.normalizeOwnedSkillsForPayload(p || {}, label, sid, scope);
        if (global) {
          this.globalAction({ type: "agent.save", payload: { ...payload, agentId: bare(p?.agentId) } });
          this.noteChange();
          return { agents: all() };
        }
        return { agents: this.action({ sessionId: sid, type: "agent.save", payload }).agents };
      },
      remove: (p) => {
        if (global) {
          const id = bare(p?.agentId);
          const r2 = this.globalAction({ type: "agent.delete", payload: { ...p || {}, agentId: id } });
          if (r2?.confirmationNeeded) return r2;
          this.noteChange();
          return { deleted: id };
        }
        const r = this.action({ sessionId: sid, type: "agent.delete", payload: p || {} });
        if (r?.confirmationNeeded) return r;
        return { deleted: String(p?.agentId ?? "") };
      },
      validate: (p) => {
        const id = bare(p?.agentId);
        const a = all().find((x) => x.id === id || x.name === id) || null;
        if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
        const issues = [];
        if (!a.name) issues.push("name missing");
        if (!["agent", "human"].includes(a.kind)) issues.push(`invalid kind ${a.kind}`);
        return { agentId: a.id, ok: issues.length === 0, issues };
      }
    };
  }
  /* Workflow 双作用域：list/get/create/update/publish/delete(archive)/clone/
     import/export/validate 十个动作 × 两套实现。全局读兼容 `shared:graph:` 与
     `shared:version:` 前缀，写前统一剥成裸 id。 */
  graphStore(rawScope = "workspace", sessionId = void 0) {
    const scope = this.normalizeScope(rawScope);
    const global = scope === "global";
    const sid = sessionId ?? this.currentSessionId;
    const all = () => global ? this.globalGraphsRaw(false) : this.state(sid).graphs;
    const graphId = (raw) => global ? this.globalBareId(raw, "shared:graph:") : String(raw ?? "");
    const versionId = (raw) => global ? this.globalBareId(raw, "shared:version:") : String(raw ?? "");
    const summary = (g) => ({ id: g.id, key: g.key, name: g.name, versionId: g.versionId, version: g.version, status: g.versionStatus, nodes: g.nodes?.length || 0 });
    const list = () => ({ graphs: global ? all().map((g) => ({ ...summary(g), scope: "global", shared: true })) : all().map(summary) });
    const designGraphs = () => list();
    const archiveNote = (r) => r.referencedTasks ? `\u8BE5\u5DE5\u4F5C\u6D41\u88AB ${r.referencedTasks} \u4E2A Task \u5F15\u7528\uFF0C\u53EA\u80FD\u5F52\u6863\uFF08\u8F6F\u5220\u9664\uFF09\uFF0C\u4E0D\u80FD\u5F7B\u5E95\u5220\u9664\u3002` : "\u5DF2\u5F52\u6863\uFF08\u8F6F\u5220\u9664\uFF09\u3002";
    return {
      scope,
      list,
      get: (p) => {
        const id = graphId(p?.graphId);
        return { graph: all().find((g) => g.id === id || g.key === id) || null };
      },
      create: (p) => {
        if (global) {
          this.globalAction({ type: "graph.create", payload: p || {} });
          this.noteChange();
          return designGraphs();
        }
        return { graphs: this.action({ sessionId: sid, type: "graph.create", payload: p || {} }).graphs };
      },
      update: async (p) => {
        const nodes = await this.normalizeNodeOwnedSkills(p?.nodes, sid, scope);
        const payload = nodes === p?.nodes ? p || {} : { ...p || {}, nodes };
        if (global) {
          this.globalAction({ type: "graph.save", payload: { ...payload, versionId: versionId(p?.versionId) } });
          this.noteChange();
          return designGraphs();
        }
        return { graphs: this.action({ sessionId: sid, type: "graph.save", payload }).graphs };
      },
      /* 已发布版本不可变：改图前先开草稿（基于最新版本的副本，含节点/边/指派）。 */
      draft: (p) => {
        if (global) {
          this.globalAction({ type: "graph.newDraft", payload: { ...p || {}, graphId: graphId(p?.graphId) } });
          this.noteChange();
          return designGraphs();
        }
        return { graphs: this.action({ sessionId: sid, type: "graph.newDraft", payload: { ...p || {}, graphId: graphId(p?.graphId) } }).graphs };
      },
      publish: async (p) => {
        const reserved = await this.hostReservedSkillNames(this.safeWorkspacePath(sid));
        if (global) {
          await this.globalAction({ type: "graph.publish", payload: { ...p || {}, versionId: versionId(p?.versionId), reservedSkillNames: reserved } });
          this.noteChange();
          return designGraphs();
        }
        this.ensure(sid);
        const check = this.publishSkillsCheck(p?.versionId, "workspace");
        if (check) await check;
        const result = this.publishGraph(p || {}, reserved);
        if (result && typeof result.then === "function") return { graphs: (await result).graphs };
        return { graphs: result.graphs };
      },
      archive: (p) => {
        if (!global) this.ensure(sid);
        const r = global ? this.globalAction({ type: "graph.archive", payload: { ...p || {}, graphId: graphId(p?.graphId) } }) : this.archiveGraph({ ...p || {}, graphId: graphId(p?.graphId) });
        if (r?.confirmationNeeded) return r;
        if (global) this.noteChange();
        return { archived: r.archived, referencedTasks: r.referencedTasks, note: archiveNote(r) };
      },
      clone: (p) => {
        if (global) {
          const exported2 = this.exportGlobalWorkflow({ graphId: graphId(p?.graphId) });
          this.importGlobalWorkflow({ workflow: exported2 });
          this.noteChange();
          return designGraphs();
        }
        const exported = this.exportWorkflow({ graphId: p?.graphId, sessionId: sid });
        return { graphs: this.importWorkflow({ workflow: exported, sessionId: sid }).graphs };
      },
      import: (p) => {
        if (global) {
          this.importGlobalWorkflow({ workflow: p?.workflow });
          this.noteChange();
          return designGraphs();
        }
        return { graphs: this.importWorkflow({ workflow: p?.workflow, sessionId: sid }).graphs };
      },
      export: (p) => global ? this.exportGlobalWorkflow({ graphId: graphId(p?.graphId) }) : this.exportWorkflow({ graphId: p?.graphId, sessionId: sid }),
      validate: async (p) => {
        if (!global) this.ensure(sid);
        const reserved = await this.hostReservedSkillNames(this.safeWorkspacePath(sid));
        return this.validateGraph(versionId(p?.versionId), scope, reserved);
      }
    };
  }
  /* ===== Automation control plane (protocol v0.1) =====
     Deterministic advancement: after every node completion the engine computes
     the ready set, writes dispatch rows for L1 and the next node's agent inside
     the SAME transaction, and bumps tasks.revision. The dispatcher (dispatch.mjs)
     delivers pending rows after commit. */
  /* The Agent that runs a node, with the Skills and models the panel edits.
     Workspace agents read `agent_skills`; a shared agent copied into the
     workspace (`clone:agent:*`) reads its copy and falls back to the global
     source; a raw `shared:agent:*` id reads the global tables directly. */
  agentRuntimeRow(tx, agentId) {
    const id = agentId ? String(agentId) : "";
    if (!id) return { id: null, name: null, models: [], skills: [] };
    const globalSkills = (globalId) => this.global ? this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key").all(globalId).map((x) => x.skill_key) : [];
    const row = tx.prepare("SELECT * FROM agents WHERE id=?").get(id);
    if (row) {
      let skills = tx.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(id).map((x) => x.skill_key);
      if (!skills.length && id.startsWith("clone:agent:")) skills = globalSkills(id.slice("clone:agent:".length));
      return { id, name: row.display_name || row.name || null, models: agentModels(row), skills };
    }
    if (id.startsWith("shared:agent:")) {
      const source = id.slice("shared:agent:".length);
      const shared = this.global ? this.global.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(source) : null;
      if (shared) return { id, name: shared.display_name || shared.name || null, models: agentModels(shared), skills: globalSkills(source) };
    }
    return { id, name: null, models: [], skills: [] };
  }
  /* Effective runtime of one task node (workflow spec v1 §8.1.1): the node
     assignment picks the Agent, `skills` is Agent ∪ node (agent first), and the
     model is node models[0], else the Agent's first model. Read-only, so it can
     run inside the dispatch transaction. */
  effectiveNodeRuntime(tx, taskId, nodeRow) {
    const task = tx.prepare("SELECT * FROM tasks WHERE id=?").get(String(taskId)) || null;
    const nodeKey = nodeRow?.template_node_key ?? nodeRow?.templateNodeKey ?? nodeRow?.key ?? null;
    const versionId = task?.graph_version_id || null;
    const assignment = versionId && nodeKey ? tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(versionId, nodeKey) || null : null;
    const graphNode = versionId && nodeKey ? tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? AND key=?").get(versionId, nodeKey) || null : null;
    const agentId = assignment?.assignee_kind === "l1_owner" ? task?.l1_agent_id || null : assignment?.agent_id || nodeRow?.assignee_agent_id || nodeRow?.assigneeAgentId || null;
    const agent = this.agentRuntimeRow(tx, agentId);
    const nodeSkillList = nodeSkills(graphNode || {});
    const nodeModelList = nodeModels(graphNode || {});
    return {
      agentId: agent.id,
      agentName: agent.name,
      skills: mergeSkills(agent.skills, nodeSkillList),
      model: nodeModelList[0] || agent.models[0] || null,
      nodeSkills: nodeSkillList,
      nodeModels: nodeModelList
    };
  }
  dispatchForTargets(tx, task, targets, { completedNode, evidence } = {}) {
    const sessionIdOfInstance = (instId) => instId ? tx.prepare("SELECT session_id FROM agent_instances WHERE id=?").get(instId)?.session_id : null;
    const l1Session = sessionIdOfInstance(task.l1_agent_instance_id) || tx.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(task.id)?.session_id || null;
    for (const passed of targets) {
      const target = tx.prepare("SELECT * FROM nodes WHERE id=?").get(passed.id) || passed;
      const isMarker = target.node_role === "start" || target.node_role === "end";
      const isOpen = target.kind !== "human" && (target.is_ready === 1 || target.status === "running");
      const isHuman = target.kind === "human" && target.status === "blocked";
      if (!isOpen && !isHuman) continue;
      const runtime = this.effectiveNodeRuntime(tx, task.id, target);
      const runtimePayload = {
        skills: runtime.skills,
        model: runtime.model,
        nodeSkills: runtime.nodeSkills,
        nodeModels: runtime.nodeModels
      };
      const payload = {
        nodeName: target.name,
        nodeRole: target.node_role,
        prompt: target.prompt || "",
        requires: isHuman ? "human" : isMarker ? "L1" : "L2",
        ...runtimePayload
      };
      if (isHuman || isMarker || !target.assignee_agent_instance_id) {
        const type = target.node_role === "end" ? "task.nearing-end" : "node.ready";
        if (l1Session) enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: "L1", type, payload });
        continue;
      }
      const assigneeSession = sessionIdOfInstance(target.assignee_agent_instance_id);
      const role = target.assignee_agent_instance_id === task.l1_agent_instance_id ? "L1" : "L2";
      if (assigneeSession) {
        enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: assigneeSession, targetRole: role, type: "node.ready", payload: { ...payload, requires: "self" } });
        if (l1Session && assigneeSession !== l1Session) {
          enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: "L1", type: "node.progress", payload: { nodeName: target.name, note: "\u4E0B\u4E00\u8282\u70B9\u5DF2\u5C31\u7EEA\u5E76\u5DF2\u6307\u6D3E" } });
        }
      } else if (l1Session) {
        const l2Inst = tx.prepare("SELECT runtime_name, display_name FROM agent_instances WHERE id=?").get(target.assignee_agent_instance_id);
        enqueueDispatch(tx, {
          taskId: task.id,
          nodeId: target.id,
          targetSessionId: l1Session,
          targetRole: "L1",
          type: "node.ready",
          payload: { ...payload, requires: "L2", ...l2Inst?.runtime_name ? { spawnName: dshSpawnNameOf(l2Inst.runtime_name), spawnLabel: l2Inst.display_name || void 0 } : {} }
        });
      }
    }
    if (completedNode) {
      recordRevision(tx, {
        taskId: task.id,
        eventType: `node.completed:${completedNode.display_id || ""}`,
        payload: { nodeId: completedNode.id, name: completedNode.name, evidence: String(evidence || "").slice(0, 500) }
      });
    } else {
      recordRevision(tx, { taskId: task.id, eventType: "task.start", payload: {} });
    }
  }
  roleOf(sessionId) {
    this.ensure(sessionId);
    const row = this.db.prepare("SELECT role,status,task_id,node_id,agent_id,agent_instance_id FROM agent_sessions WHERE session_id=?").get(String(sessionId));
    if (!row) return { role: "L0", sessionId: String(sessionId), taskId: null };
    return { role: row.role, sessionId: String(sessionId), taskId: row.task_id, nodeId: row.node_id, agentId: row.agent_id, agentInstanceId: row.agent_instance_id, status: row.status };
  }
  /* Publish dry-run for piline_workflow_validate: same graph checks as
     publishGraph without mutating anything. */
  validateGraph(versionId, rawScope = "workspace", reservedSkillNames = null) {
    const scope = this.normalizeScope(rawScope);
    const global = scope === "global";
    if (global) this.ensureGlobal();
    const db = global ? this.global : this.db;
    const id = global ? this.globalBareId(versionId, "shared:version:") : String(versionId);
    const v = db.prepare(`SELECT * FROM ${global ? "global_graph_versions" : "graph_versions"} WHERE id=?`).get(id);
    if (!v) throw new PilineError("version/not-found", global ? "Shared version not found." : "Version not found.", 404);
    const reserved = Array.isArray(reservedSkillNames) ? reservedSkillNames : this.reservedSkillNames();
    const definition = global ? globalGraphDefinition(db, v, reserved) : workspaceGraphDefinition(db, v, reserved);
    const errors = validateGraphDefinition(definition);
    const warnings = graphConfigWarnings(definition);
    return { versionId: v.id, status: v.status, ok: errors.length === 0, errors, warnings };
  }
  /* Tool callers are identified by exec.agent.id; argument taskIds are only
     accepted when they match the caller's own binding (never trusted). */
  requireTaskActor(sessionId, roles, taskId = null) {
    const actor = this.roleOf(sessionId);
    if (actor.taskId) {
      try {
        this.resumeIfL1Exited(actor.taskId);
      } catch {
      }
    }
    if (actor.status === "closed" || actor.status === "failed") {
      throw new PilineError("actor/inactive", "This session binding is closed or failed.", 403);
    }
    if (!roles.includes(actor.role)) throw new PilineError("actor/role", `This tool requires role ${roles.join(" or ")}.`, 403);
    if (actor.role !== "L0") {
      if (!actor.taskId) throw new PilineError("actor/unbound", "This session is not bound to a task.", 403);
      if (taskId && taskId !== actor.taskId) throw new PilineError("actor/task", "Cross-task access is forbidden.", 403);
    }
    return actor;
  }
  taskById(taskId) {
    const t = this.db.prepare("SELECT * FROM tasks WHERE id=?").get(String(taskId));
    if (!t) throw new PilineError("task/not-found", "Task not found.", 404);
    return t;
  }
  l1SessionOf(taskId, db = this.db) {
    return db.prepare(`SELECT ai.session_id FROM agent_instances ai JOIN tasks t ON t.l1_agent_instance_id=ai.id
      WHERE t.id=? AND ai.session_id IS NOT NULL`).get(taskId)?.session_id || db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(taskId)?.session_id || null;
  }
  skillCatalogService() {
    try {
      const service = this.ctx.get?.("skills") || this.ctx.skills;
      return service && typeof service.list === "function" ? service : null;
    } catch {
      return null;
    }
  }
  /* 拿宿主技能清单（fail-closed，阶段 4 Lead 复核修正）：技能服务缺失或 list()
     抛错都不放行，原始原因写进错误消息；绝不吞掉。 */
  async requireSkillCatalog(purpose, args) {
    let list = [];
    try {
      list = await this.listHostSkills(args?.sessionId, args?.cwd);
    } catch (error) {
      if (error instanceof PilineError) throw error;
      throw new PilineError("skills/catalog-unavailable", `${purpose}\uFF1A\u65E0\u6CD5\u53D6\u5F97\u5BBF\u4E3B Skill \u6E05\u5355\uFF08${error?.message || error}\uFF09\uFF0C\u4E0D\u80FD\u7EE7\u7EED\u3002`, 503);
    }
    return new Set((Array.isArray(list) ? list : []).map((entry) => String(entry?.name || "")).filter(Boolean));
  }
  /* 解析技能作用域（参照官方 @deepseek-ai/dsh-api-session-controller
     types/skill-catalog.js，只读参考）：有活跃会话时用该会话的 Agent 对象当
     scope（与 dsh-tool-skill 的 scope: exec.agent 一致）；否则向预设注册表借
     作用域 acquireScope()，scope 用 lease.key，归还由调用方在 finally 里经
     lease[Symbol.asyncDispose]() 完成。预设服务缺失或 acquireScope 抛错按官方
     scopeFor 口径回落 scope=undefined（只合并全局层），不放宽上层校验。 */
  async resolveSkillScope(sessionId) {
    const agents = this.ctx.get?.("agents") || this.ctx.agents;
    if (sessionId && agents && typeof agents.get === "function") {
      try {
        const live = agents.get(sessionId);
        if (live !== void 0) return { scope: live, lease: null };
      } catch {
      }
    }
    const presets = this.ctx.get?.("agentPresets") || this.ctx.agentPresets;
    if (!presets || typeof presets.acquireScope !== "function") return { scope: void 0, lease: null };
    let lease = null;
    try {
      lease = await presets.acquireScope();
    } catch {
      return { scope: void 0, lease: null };
    }
    return { scope: lease?.key, lease };
  }
  /* 取宿主技能清单（带作用域）：DSH Web 模式禁用全局 skill-filesystem，技能挂在
     各 Agent Preset 的作用域里；不带 scope 的 skills.list 只看全局层
     （bundled/runtime），系统与项目目录技能全缺。取法：先 resolveSkillScope，
     再 skills.list({ cwd, scope })；借来的 lease 在 finally 归还防泄漏。 */
  async listHostSkills(sessionId, cwd) {
    const skillsService = this.skillCatalogService();
    if (!skillsService) {
      throw new PilineError("skills/catalog-unavailable", "\u65E0\u6CD5\u53D6\u5F97\u5BBF\u4E3B Skill \u6E05\u5355\uFF08\u5BBF\u4E3B Skill \u670D\u52A1\u7F3A\u5931\uFF09\uFF0C\u4E0D\u80FD\u7EE7\u7EED\u3002\u8BF7\u91CD\u542F\u5BBF\u4E3B\u6216\u68C0\u67E5\u63D2\u4EF6\u72B6\u6001\u540E\u91CD\u8BD5\u3002", 503);
    }
    const { scope, lease } = await this.resolveSkillScope(sessionId);
    try {
      return await skillsService.list({ cwd, scope });
    } finally {
      const disposeKey = Symbol.asyncDispose;
      try {
        if (lease && disposeKey && typeof lease[disposeKey] === "function") await lease[disposeKey]();
      } catch {
      }
    }
  }
  /* 同步汇总一次启动要核对的技能名（空＝无需核对宿主清单，保持同步路径）。
     与 assertTaskSkillsAvailable 共用口径：节点引用的 + 所指派 Agent 引用的 +
     任务负责人自己的，减去保留技能（插件协议技能 + 系统技能目录）。 */
  taskPendingSkills(taskId) {
    const task = this.db.prepare("SELECT * FROM tasks WHERE id=?").get(String(taskId));
    if (!task) return [];
    const wanted = /* @__PURE__ */ new Set();
    for (const node of this.db.prepare("SELECT * FROM nodes WHERE task_id=?").all(task.id)) {
      if (node.kind === "human") continue;
      const runtime = this.effectiveNodeRuntime(this.db, task.id, node);
      for (const name of runtime.skills) wanted.add(name);
    }
    for (const name of this.agentRuntimeRow(this.db, task.l1_agent_id).skills) wanted.add(name);
    const reserved = new Set(this.reservedSkillNames());
    return [...wanted].filter((name) => !reserved.has(name));
  }
  /* 派生会话之前的存在性校验（v17）：本次任务要用的技能（节点引用的 + 所指派
     Agent 引用的 + 任务负责人自己的）必须都能在宿主技能清单里找到；缺失则任务
     不启动，并点名缺哪几个。fail-closed：清单拿不到就不许启动（要用的技能为空、
     或全是插件自带/系统目录里的保留技能时除外——这些不依赖宿主清单也查得到）。 */
  async assertTaskSkillsAvailable(taskId) {
    const pending = this.taskPendingSkills(taskId);
    if (!pending.length) return;
    const available = await this.requireSkillCatalog("\u4EFB\u52A1\u4E0D\u80FD\u542F\u52A8", { cwd: this.workspaceObj.path });
    const missing = pending.filter((name) => !available.has(name));
    if (missing.length) {
      throw new PilineError("skills/missing", `\u4EFB\u52A1\u4E0D\u80FD\u542F\u52A8\uFF1A\u5BBF\u4E3B Skill \u6E05\u5355\u91CC\u627E\u4E0D\u5230\u4EE5\u4E0B Skill\uFF1A${missing.join("\u3001")}\u3002\u8BF7\u5148\u8865\u9F50 Skill\uFF0C\u6216\u4FEE\u6B63\u8282\u70B9/Agent \u7684 Skill \u914D\u7F6E\u3002`, 400);
    }
  }
  /* ===== 发布前技能存在性校验（阶段 4 补，Geeson：Skill 在配置和 Graph 发布时校验）=====
     汇总一个工作流版本要用的技能名：节点 skills、节点归属技能、节点指派 Agent 与
     默认 L1 的 Agent skills（含归属技能名），对照宿主清单；缺了拒绝发布并点名。
     同一平台运行两条入口（工作区 graph.publish 与全局模板发布）。 */
  /* 同步汇总版本要用的技能名（脏 JSON 交给结构校验管，这里不抛）。
     主人自带且内容已嵌入（ownedSkills 带 files）的技能视为天然存在：本版本任一
     节点或参与 Agent（默认负责人、节点指派）嵌入的技能名整体豁免清单核验——
     无论该名字同时出现在 skills 引用列表还是负责人技能字段里；只记名字、内容
     在磁盘上的（工作区副本形态）照旧核验。 */
  publishWantedSkills(versionId, rawScope = "workspace") {
    const global = this.normalizeScope(rawScope) === "global";
    const db = global ? this.global : this.db;
    if (!db) return /* @__PURE__ */ new Set();
    const v = db.prepare(`SELECT * FROM ${global ? "global_graph_versions" : "graph_versions"} WHERE id=?`).get(String(versionId));
    if (!v) return /* @__PURE__ */ new Set();
    const wanted = /* @__PURE__ */ new Set();
    const embedded = /* @__PURE__ */ new Set();
    const addJson = (json) => {
      try {
        for (const n of JSON.parse(json || "[]")) if (n) wanted.add(String(n));
      } catch {
      }
    };
    for (const n of db.prepare(`SELECT skills_json, owned_skills_json FROM ${global ? "global_graph_nodes" : "graph_nodes"} WHERE graph_version_id=?`).all(v.id)) {
      addJson(n.skills_json);
      for (const s of ownedSkillNamesNeedingCatalog(n.owned_skills_json)) wanted.add(s);
      for (const s of embeddedOwnedSkillNames(n.owned_skills_json)) embedded.add(s);
    }
    const agentTable = global ? "global_agents" : "agents";
    const skillTable = global ? "global_agent_skills" : "agent_skills";
    const assignTable = global ? "global_node_assignments" : "node_assignments";
    const agentIds = new Set(v.default_l1_agent_id ? [v.default_l1_agent_id] : []);
    for (const a of db.prepare(`SELECT agent_id FROM ${assignTable} WHERE graph_version_id=? AND agent_id IS NOT NULL`).all(v.id)) agentIds.add(a.agent_id);
    for (const id of agentIds) {
      const row = db.prepare(`SELECT owned_skills_json FROM ${agentTable} WHERE id=? AND deleted_at IS NULL`).get(id);
      if (!row) continue;
      for (const s of ownedSkillNamesNeedingCatalog(row.owned_skills_json)) wanted.add(s);
      for (const s of embeddedOwnedSkillNames(row.owned_skills_json)) embedded.add(s);
      for (const r of db.prepare(`SELECT skill_key FROM ${skillTable} WHERE agent_id=?`).all(id)) if (r.skill_key) wanted.add(String(r.skill_key));
    }
    for (const s of embedded) wanted.delete(s);
    return wanted;
  }
  /* 发布技能校验的异步部分：需要核对宿主清单时返回 Promise（缺技能拒绝、清单
     拿不到也拒绝）；要用的技能为空、或全部是保留技能（插件协议技能 + 系统技能
     目录 + 工作区项目磁盘目录，不依赖宿主清单也查得到）时返回 null，发布保持同步。 */
  publishSkillsCheck(versionId, rawScope = "workspace") {
    const wanted = this.publishWantedSkills(versionId, rawScope);
    if (!wanted.size) return null;
    const reserved = new Set(this.reservedSkillNames());
    const global = this.normalizeScope(rawScope) === "global";
    if (!global && this.workspaceObj?.path) {
      for (const s of discoverWorkspaceSkills(this.workspaceSkillRoot().root)) reserved.add(s.name);
    }
    const pending = [...wanted].filter((name) => !reserved.has(name));
    if (!pending.length) return null;
    const purpose = global ? "\u5171\u4EAB\u5DE5\u4F5C\u6D41\u4E0D\u80FD\u53D1\u5E03" : "\u5DE5\u4F5C\u6D41\u4E0D\u80FD\u53D1\u5E03";
    return (async () => {
      const available = await this.requireSkillCatalog(purpose, global ? {} : { cwd: this.workspaceObj.path });
      const missing = pending.filter((name) => !available.has(name));
      if (missing.length) {
        throw new PilineError("skills/missing", `${purpose}\uFF1A\u5BBF\u4E3B Skill \u6E05\u5355\u91CC\u627E\u4E0D\u5230\u4EE5\u4E0B Skill\uFF1A${missing.join("\u3001")}\u3002\u8BF7\u5148\u8865\u9F50 Skill\uFF0C\u6216\u4FEE\u6B63\u8282\u70B9/Agent \u7684 Skill \u914D\u7F6E\u3002`, 400);
      }
    })();
  }
  /* One-click run: create (or reuse) a task, start it, bind the calling L0
     session, then spawn a continuable L1 subagent under the caller and bind
     childId + role=L1. Honest degradation: when no continuable subagent
     provider exists the task is still created and the result carries
     l1Pending with the reason (never a fabricated session id). */
  async runTask(p = {}, callerAgent = null, signal = null) {
    this.ensure(callerAgent?.id ?? this.currentSessionId);
    if (callerAgent?.id) {
      const actor = this.roleOf(callerAgent.id);
      if (actor.role !== "L0") {
        throw new PilineError("actor/role", "piline_run requires the L0/main session; L1/L2 cannot start tasks.", 403);
      }
    }
    const t = p.taskId ? this.taskById(p.taskId) : this.createTaskRow(p);
    await this.assertTaskSkillsAvailable(t.id);
    this.bindTaskSession({ taskId: t.id, role: "L0", sessionId: callerAgent?.id || this.currentSessionId || null, agentId: null });
    this.startTask({ taskId: t.id });
    const task = this.taskById(t.id);
    const l1Instance = task.l1_agent_instance_id ? this.db.prepare("SELECT * FROM agent_instances WHERE id=?").get(task.l1_agent_instance_id) : null;
    const result = { taskId: task.id, displayId: padDisplayId(task.display_id), tempDir: task.temp_dir, l1SessionId: null, provider: null, l1Pending: false };
    const subagents = this.runtime?.subagents;
    if (!callerAgent || !subagents?.startActivation) {
      result.l1Pending = true;
      result.reason = "\u6CA1\u6709\u53EF\u7528\u7684 live \u8C03\u7528\u8005\u6216 subagent \u670D\u52A1\uFF0CTask \u5DF2\u521B\u5EFA\u5E76\u542F\u52A8\uFF0CL1 \u5F85\u7ED1\u5B9A";
      return result;
    }
    const provider = this.resolveContinuableProvider();
    if (!provider) {
      result.l1Pending = true;
      result.reason = "\u672A\u53D1\u73B0\u652F\u6301 continuable child \u7684 subagent provider\uFF0CL1 \u672A\u542F\u52A8\uFF08\u5F85\u8BC1\u9879\uFF09";
      return result;
    }
    const l1AgentRow = this.db.prepare("SELECT * FROM agents WHERE id=?").get(task.l1_agent_id);
    const l1ModelCandidate = agentModels(l1AgentRow)[0] || null;
    const l1Model = l1ModelCandidate && isProviderModel(l1ModelCandidate) ? l1ModelCandidate : null;
    const providerSupportsModel = subagents.getProvider?.(provider)?.capabilities?.agentOptions === true;
    const promptText = layeredPrompt({
      projectPrompt: this.projectPrompt(),
      agentPrompt: agentBasePrompt(l1AgentRow),
      task,
      dir: task.temp_dir,
      role: "L1",
      agentName: l1AgentRow?.display_name || l1AgentRow?.name || "L1",
      extraLines: l1ProtocolLines()
    });
    withImmediateTx(this.db, (tx) => {
      recordRevision(tx, { taskId: task.id, eventType: "task.l1-start-prompt", payload: { prompt: promptText } });
    });
    let activation;
    try {
      activation = await subagents.startActivation({
        provider,
        label: `piline ${task.display_id}`,
        name: dshSpawnNameOf(l1Instance?.runtime_name || instanceHandleOf(task.display_id, "aud")),
        /* 2026-12-10：宿主里显示「任务号-标题」。 */
        ...l1Instance?.display_name ? { label: l1Instance.display_name } : {},
        prompt: [{ type: "text", text: promptText }],
        parent: callerAgent,
        signal: signal || this.runtime?.signal || AbortSignal.timeout(3e4),
        delivery: "parent",
        cwd: this.workspaceObj.path,
        ...l1Model && providerSupportsModel ? { agentOptions: { model: l1Model } } : {}
      });
    } catch (error) {
      result.l1Pending = true;
      result.reason = `L1 subagent \u542F\u52A8\u5931\u8D25\uFF1A${String(error?.message || error).slice(0, 300)}`;
      return result;
    }
    result.l1SessionId = String(activation.childId);
    result.provider = provider;
    this.bindTaskSession({
      taskId: task.id,
      role: "L1",
      sessionId: result.l1SessionId,
      parentSessionId: callerAgent.id,
      agentId: task.l1_agent_id,
      agentInstanceId: task.l1_agent_instance_id
    });
    this.db.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=? AND session_id IS NULL").run(result.l1SessionId, task.l1_agent_instance_id);
    withImmediateTx(this.db, (tx) => {
      const ready = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND is_ready=1 AND status='not_started'").all(task.id);
      this.dispatchForTargets(tx, task, ready, { completedNode: null });
    });
    this.noteChange();
    return result;
  }
  resolveContinuableProvider() {
    const subagents = this.runtime?.subagents;
    if (!subagents) return null;
    if (this.runtime.continuableProvider && subagents.getProvider?.(this.runtime.continuableProvider)?.prepareContinuable) {
      return this.runtime.continuableProvider;
    }
    for (const name of ["spawn", "local", "default", "anthropic"]) {
      try {
        const provider = subagents.getProvider?.(name);
        if (provider?.prepareContinuable) {
          this.runtime.continuableProvider = name;
          return name;
        }
      } catch {
      }
    }
    return null;
  }
  bindTaskSession({ taskId, role, sessionId, parentSessionId = null, agentId = null, agentInstanceId = null, nodeId = null }) {
    if (!sessionId) return null;
    const existing = this.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(String(sessionId));
    return withImmediateTx(this.db, (tx) => {
      if (existing) {
        tx.prepare(`UPDATE agent_sessions SET role=?, task_id=COALESCE(?, task_id), node_id=COALESCE(?, node_id),
            parent_session_id=COALESCE(?, parent_session_id), agent_id=COALESCE(?, agent_id),
            agent_instance_id=COALESCE(?, agent_instance_id), status='active',
            updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(role, taskId ?? null, nodeId, parentSessionId, agentId, agentInstanceId, existing.id);
        return existing.id;
      }
      const id = randomUUID();
      tx.prepare(`INSERT INTO agent_sessions (id,workspace_id,task_id,node_id,role,session_id,parent_session_id,agent_id,agent_instance_id,status)
        VALUES (?,?,?,?,?,?,?,?,?, 'active')`).run(id, this.workspaceId, taskId ?? null, nodeId, role, String(sessionId), parentSessionId, agentId, agentInstanceId);
      return id;
    });
  }
  /* UI path for the task form; the Agent tool path adds an optimistic lock. */
  updateTaskUI(p) {
    const t = this.taskById(p.taskId);
    const { taskId, sessionId, type, ...rest } = p;
    return this.applyTaskPatch(t, pickTaskPatch(rest), "ui");
  }
  updateTaskFields(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    if (p.baseRevision !== void 0 && Number(p.baseRevision) !== t.revision) {
      throw new PilineError("task/conflict", `Revision conflict: task is at ${t.revision}, baseRevision was ${p.baseRevision}.`, 409);
    }
    return this.applyTaskPatch(t, pickTaskPatch(p), actor.role);
  }
  applyTaskPatch(task, patch, by) {
    const keys = Object.keys(patch);
    if (!keys.length) throw new PilineError("task/noop", "No editable fields supplied.");
    withImmediateTx(this.db, (tx) => {
      const sets = keys.map((k) => `${k}=?`).join(", ");
      tx.prepare(`UPDATE tasks SET ${sets}, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(...keys.map((k) => patch[k]), task.id);
      recordRevision(tx, { taskId: task.id, eventType: "task.update", payload: { by, fields: keys } });
      this.event(tx, { taskId: task.id, type: "task.update", note: `${by} \u4FEE\u6539\uFF1A${keys.join(", ")}` });
    });
    return this.state(this.currentSessionId);
  }
  archiveTaskUI(p) {
    const t = this.taskById(p.taskId);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET archived_at=CAST(strftime('%s','now') AS INTEGER)*1000, status='terminated', outcome=COALESCE(outcome,'cancel'), closed_at=COALESCE(closed_at,CAST(strftime('%s','now') AS INTEGER)*1000), updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      tx.prepare("UPDATE dispatches SET state='dead', last_error='task archived', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE task_id=? AND state='pending'").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.archive", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.archive", note: "\u5F52\u6863\uFF08\u8F6F\u5220\uFF0C\u4E0D\u7269\u7406\u5220\u9664\uFF09" });
    });
    return this.state(this.currentSessionId);
  }
  pauseTask(p) {
    const t = this.taskById(p.taskId);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET status='blocked', status_reason='paused', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status IN ('not_started','running')").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.pause", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.pause", note: "\u6682\u505C" });
    });
    return this.state(this.currentSessionId);
  }
  resumeTask(p) {
    const t = this.taskById(p.taskId);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='blocked' AND status_reason='paused'").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.resume", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.resume", note: "\u6062\u590D" });
    });
    return this.state(this.currentSessionId);
  }
  sessionIdOfInstance(tx, instId) {
    return instId ? tx.prepare("SELECT session_id FROM agent_instances WHERE id=?").get(instId)?.session_id || null : null;
  }
  /* Human gate: verdict enters ONLY from the UI or an L1-initiated gate card
     that asks the real user; agents can never complete a human node directly.
     Every gate verdict is attributed: actor_session = the session that carried
     the user's decision, actor_kind='human' (RP R1). */
  applyHumanGate(p) {
    const verdict = String(p.verdict || "").trim();
    if (!["approve", "rework", "abort"].includes(verdict)) {
      throw new PilineError("gate/verdict", "verdict must be approve | rework | abort.");
    }
    this.taskById(p.taskId);
    const actorSession = p.sessionId || p.actorSession || this.currentSessionId || null;
    if (verdict === "approve") return this.completeTask({ taskId: p.taskId, nodeId: p.nodeId, evidence: p.note || "human gate approved", actorSession, actorKind: "human" });
    if (verdict === "abort") return this.terminateTask({ taskId: p.taskId, actorSession, actorKind: "human" });
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, p.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    const outgoing = this.db.prepare("SELECT to_node_id FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='rework' ORDER BY id").all(p.taskId, n.id);
    if (outgoing.length) {
      const wanted = p.targetNodeId ? String(p.targetNodeId) : null;
      const chosen = wanted ? outgoing.find((r) => r.to_node_id === wanted) : null;
      if (wanted && !chosen) throw new PilineError("gate/rework-target", "\u6307\u5B9A\u7684\u6253\u56DE\u76EE\u6807\u4E0D\u662F\u672C\u8282\u70B9\u7684\u8FD4\u5DE5\u8FB9\u7EC8\u70B9\u3002", 400);
      const target = chosen ? chosen.to_node_id : outgoing[0].to_node_id;
      return this.applyRework({
        taskId: p.taskId,
        targetNodeId: target,
        fromNodeId: n.id,
        reason: String(p.note || p.reason || "\u4EBA\u5DE5\u6253\u56DE").slice(0, 500),
        by: actorSession || "human",
        actorSession,
        actorKind: "human"
      });
    }
    const upstream = this.db.prepare("SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'").all(p.taskId, n.id);
    for (const row of upstream) {
      const edge = this.db.prepare("SELECT 1 FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(p.taskId, row.from_node_id);
      if (edge) return this.applyRework({
        taskId: p.taskId,
        targetNodeId: row.from_node_id,
        fromNodeId: n.id,
        reason: String(p.note || p.reason || "\u4EBA\u5DE5\u6253\u56DE").slice(0, 500),
        by: actorSession || "human",
        actorSession,
        actorKind: "human"
      });
    }
    throw new PilineError("gate/rework", "\u5DE5\u4F5C\u6D41\u6CA1\u6709\u6307\u5411\u4E0A\u6E38\u8282\u70B9\u7684 rework \u8FB9\uFF0C\u65E0\u6CD5\u6253\u56DE\uFF1B\u8BF7\u6539\u7528\u901A\u8FC7\u6216\u7EC8\u6B62\u3002", 409);
  }
  /* Shared rework engine (RP §4.2): ONE implementation behind piline_node_complete
     verdict=reject, the human gate rework path and the explicit task.rework
     action. Marks nothing on the rejecting side except the given run status;
     the caller owns that part. */
  applyRework({ taskId, targetNodeId, fromNodeId = null, reason = "", by = "", actorSession = null, actorKind = null, failedRunId = null }) {
    const db = this.db;
    const n = db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(targetNodeId, taskId);
    if (!n) throw new PilineError("node/not-found", "Target node not found.", 404);
    const edge = fromNodeId ? db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId, n.id) : db.prepare("SELECT * FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, n.id);
    if (!edge) throw new PilineError("rework/edge", "Node has no incoming rework edge.", 409);
    if (edge.current_iterations >= edge.max_iterations) throw new PilineError("rework/limit", "Rework iteration limit reached.", 409);
    withImmediateTx(db, (tx) => {
      if (failedRunId) {
        tx.prepare("UPDATE node_runs SET status='failed', ended_at=CAST(strftime('%s','now') AS INTEGER)*1000, result_json=? WHERE id=?").run(JSON.stringify({ verdict: "reject", reason: String(reason).slice(0, 2e3), by: String(by || "") }), failedRunId);
        if (fromNodeId) {
          tx.prepare("UPDATE nodes SET status='not_started', is_ready=0, blocked_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(fromNodeId);
          tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(fromNodeId);
        }
      }
      tx.prepare("UPDATE nodes SET status='not_started', is_ready=1, blocked_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
      tx.prepare("UPDATE tasks SET status='running', outcome=NULL, closed_at=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='completed'").run(taskId);
      tx.prepare("UPDATE agent_instances SET status='active', closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
      tx.prepare("UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?").run(edge.id);
      recordRevision(tx, { taskId, eventType: "task.rework", payload: { nodeId: n.id, name: n.name, reason: String(reason).slice(0, 300) } });
      this.event(tx, {
        taskId,
        nodeId: n.id,
        type: "task.rework",
        from: "completed",
        to: "ready",
        note: `\u8FD4\u5DE5\u5230 ${n.name}${reason ? `\uFF1A${String(reason).slice(0, 200)}` : ""}`,
        actorSession,
        actorKind
      });
      const l1 = this.l1SessionOf(taskId);
      if (l1) enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: l1, targetRole: "L1", type: "node.rework", payload: { reason: String(reason).slice(0, 500), targetNodeName: n.name, by: String(by || "") }, actorSession });
      const assigneeSession = this.sessionIdOfInstance(tx, n.assignee_agent_instance_id);
      if (assigneeSession) {
        enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: assigneeSession, targetRole: n.assignee_agent_instance_id === db.prepare("SELECT l1_agent_instance_id FROM tasks WHERE id=?").get(taskId)?.l1_agent_instance_id ? "L1" : "L2", type: "node.ready", payload: { nodeName: n.name, requires: "self", rework: true } });
      }
    });
    reconcileTasks(db);
    return this.state(this.currentSessionId);
  }
  claimNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    if (!actor.agentId) {
      throw new PilineError("actor/no-agent", "\u672C\u4F1A\u8BDD\u7ED1\u5B9A\u6CA1\u6709 Agent \u8EAB\u4EFD\uFF0C\u4E0D\u80FD\u9886\u53D6\u8282\u70B9\uFF1B\u8BF7\u7531 L1 \u901A\u8FC7 piline_agent_bind \u7ED1\u5B9A Agent\uFF08\u4F20 agentId \u6216 nodeId \u81EA\u52A8\u63A8\u5BFC\uFF09\u540E\u518D\u9886\u53D6\u3002", 403);
    }
    const t = this.taskById(actor.taskId);
    if (["completed", "terminated"].includes(t.status)) throw new PilineError("task/closed", "Task is already closed.", 409);
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, actor.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    if (n.node_role !== "normal" && actor.role !== "L1") {
      throw new PilineError("node/not-claimable", "\u5F00\u59CB/\u7ED3\u675F\u8282\u70B9\u53EA\u80FD\u7531\u4EFB\u52A1\u8D1F\u8D23\u4EBA\uFF08L1\uFF09\u9886\u53D6\u3002", 409);
    }
    if (actor.role === "L1" && n.assignee_agent_id && n.template_node_key) {
      const assignment = this.db.prepare("SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(t.graph_version_id, n.template_node_key);
      if (assignment?.assignee_kind === "agent" && n.assignee_agent_id !== t.l1_agent_id) {
        throw new PilineError("node/for-l2", "[node/for-l2] \u8BE5 Node \u6307\u6D3E\u7ED9\u4E86\u5177\u4F53 Agent\uFF08L2\uFF09\uFF1B\u8BF7\u6D3E\u751F L2 \u5E76\u7531\u5176\u9886\u53D6\uFF08piline_agent_bind \u540E\u7531 L2 \u8C03\u7528 piline_node_claim\uFF09\u3002", 409);
      }
    }
    if (n.kind === "human") throw new PilineError("node/human-gate", "Human nodes are confirmed by the user, not claimed by agents.", 403);
    if (n.status === "completed") throw new PilineError("node/done", "Node is already completed.", 409);
    if (!n.is_ready && n.status !== "running") throw new PilineError("node/not-ready", "Node is not ready (dependencies pending).", 409);
    if (actor.role === "L2" && actor.nodeId && actor.nodeId !== n.id) {
      throw new PilineError("actor/node", "L2 can only claim its bound node.", 403);
    }
    const now = Date.now();
    const leaseMs = Number(p.leaseMs) > 0 ? Number(p.leaseMs) : 30 * 60 * 1e3;
    withImmediateTx(this.db, (tx) => {
      const lease = tx.prepare("SELECT * FROM node_leases WHERE node_id=?").get(n.id);
      if (lease && lease.session_id !== actor.sessionId && lease.expires_at > now) {
        throw new PilineError("node/lease-held", `Node is leased by another session until ${new Date(lease.expires_at).toISOString()}.`, 409);
      }
      if (lease) tx.prepare("DELETE FROM node_leases WHERE id=?").run(lease.id);
      tx.prepare("INSERT INTO node_leases (id,task_id,node_id,session_id,acquired_at,expires_at) VALUES (?,?,?,?,?,?)").run(randomUUID(), t.id, n.id, actor.sessionId, now, now + leaseMs);
      tx.prepare("UPDATE nodes SET status='running', is_ready=0, updated_at=? WHERE id=?").run(now, n.id);
      tx.prepare("UPDATE agent_sessions SET node_id=?, status='active', updated_at=? WHERE session_id=?").run(n.id, now, actor.sessionId);
      const lastRun = tx.prepare("SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1").get(n.id);
      const iteration = (lastRun?.iteration || 0) + 1;
      if (lastRun && lastRun.status === "running") {
        tx.prepare("UPDATE node_runs SET status='aborted', ended_at=? WHERE id=?").run(now, lastRun.id);
      }
      const runtime = this.effectiveNodeRuntime(tx, t.id, n);
      const dir = t.temp_dir || ensureTaskDir(this.workspaceObj.path, t);
      const claimAgentRow = actor.agentId ? tx.prepare("SELECT * FROM agents WHERE id=?").get(actor.agentId) : null;
      const promptSnapshot = layeredPrompt({
        projectPrompt: this.projectPrompt(),
        agentPrompt: agentBasePrompt(claimAgentRow),
        task: t,
        dir,
        role: actor.role,
        agentName: runtime.agentName || "Agent",
        extraLines: l2HandoffLines(n)
      });
      tx.prepare(`INSERT INTO node_runs (id,node_id,agent_instance_id,iteration,status,started_at,prompt_snapshot,skills_snapshot)
        VALUES (?,?,?,?, 'running', ?,?,?)`).run(randomUUID(), n.id, actor.agentInstanceId || null, iteration, now, promptSnapshot, JSON.stringify(runtime.skills));
      recordRevision(tx, { taskId: t.id, eventType: `node.claimed:${n.display_id}`, payload: { nodeId: n.id, by: actor.role, iteration } });
      this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.claim", to: "running", note: `${actor.role} \u9886\u53D6\u79DF\u7EA6\uFF08\u7B2C ${iteration} \u6B21\u5C1D\u8BD5\uFF09`, actorSession: actor.sessionId, actorKind: "agent" });
    });
    this.noteChange();
    const node = this.db.prepare("SELECT * FROM nodes WHERE id=?").get(n.id);
    return { node: { ...node, statusLabel: statusOf(node.status) }, lease: { expiresAt: now + leaseMs }, by: actor.role };
  }
  completeNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    if (["completed", "terminated"].includes(t.status)) throw new PilineError("task/closed", "Task is already closed.", 409);
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, actor.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    if (n.status === "completed") throw new PilineError("node/done", "Node is already completed.", 409);
    if (n.kind === "human") throw new PilineError("node/human-gate", "\u4EBA\u5DE5 Node \u53EA\u80FD\u7531\u7528\u6237\u901A\u8FC7 UI \u786E\u8BA4\uFF1BAgent \u8C03\u7528\u4E00\u5F8B\u62D2\u7EDD\u3002", 403);
    const evidence = String(p.evidence || "").trim();
    if (!evidence) throw new PilineError("node/evidence", "evidence is required to complete a node.");
    const lease = this.db.prepare("SELECT * FROM node_leases WHERE node_id=?").get(n.id);
    if (!lease || lease.session_id !== actor.sessionId || lease.expires_at <= Date.now()) {
      throw new PilineError("node/lease", "Claim the node first (piline_node_claim); the lease must be held by the caller.", 409);
    }
    const verdict = String(p.verdict || "pass").trim() || "pass";
    if (!["pass", "reject"].includes(verdict)) {
      throw new PilineError("node/verdict", "verdict must be pass | reject.", 400);
    }
    const run = this.db.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id);
    if (verdict === "reject") {
      const reason = String(p.reason || "").trim();
      if (!reason) throw new PilineError("node/reject-reason", "reject requires a reason.", 400);
      const targetKey = String(p.targetNodeKey || "").trim();
      if (!targetKey) throw new PilineError("node/reject-target", "reject requires targetNodeKey.", 400);
      const target = this.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key=?").get(actor.taskId, targetKey);
      if (!target) throw new PilineError("node/not-found", `Target node ${targetKey} not found in this task.`, 404);
      const edge = this.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(actor.taskId, n.id, target.id);
      if (edge && edge.current_iterations + 1 > edge.max_iterations) {
        withImmediateTx(this.db, (tx) => {
          if (run) tx.prepare("UPDATE node_runs SET status='failed', ended_at=CAST(strftime('%s','now') AS INTEGER)*1000, result_json=? WHERE id=?").run(JSON.stringify({ verdict: "reject", reason: reason.slice(0, 2e3), by: String(actor.agentInstanceId || actor.sessionId || "") }), run.id);
          tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='failed', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
          tx.prepare("UPDATE tasks SET status='blocked', status_reason='rework-limit', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
          recordRevision(tx, { taskId: t.id, eventType: `node.rejected:${n.display_id}`, payload: { reason: reason.slice(0, 300), limit: edge.max_iterations } });
          this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.reject", from: n.status, to: "blocked", note: `\u6253\u56DE\u8D85\u9650\uFF08${edge.max_iterations} \u6B21\uFF09\uFF1ATask blocked`, actorSession: actor.sessionId, actorKind: "agent" });
          this.notifyUI(tx, { taskId: t.id, nodeId: n.id, summary: `\u6253\u56DE\u8D85\u9650\uFF08${edge.max_iterations} \u6B21\uFF09\uFF1A${n.name} \u5DF2\u963B\u585E\uFF0C\u62D2\u7EDD\u539F\u56E0\uFF1A${reason.slice(0, 200)}` });
        });
        return { rejected: true, blocked: true, reason, state: this.scopedState(t.id) };
      }
      this.applyRework({
        taskId: actor.taskId,
        targetNodeId: target.id,
        fromNodeId: n.id,
        reason,
        by: String(actor.agentInstanceId || actor.sessionId || ""),
        actorSession: actor.sessionId,
        actorKind: "agent",
        failedRunId: run?.id || null
      });
      return { rejected: true, targetNodeId: target.id, reason, state: this.scopedState(t.id) };
    }
    if (n.kind === "collab") {
      if (run) {
        this.db.prepare("UPDATE node_runs SET status='completed', ended_at=CAST(strftime('%s','now') AS INTEGER)*1000, result_json=? WHERE id=?").run(JSON.stringify({ verdict: "pass", evidence: evidence.slice(0, 2e3), pendingHuman: true, by: String(actor.agentInstanceId || actor.sessionId || "") }), run.id);
      }
      withImmediateTx(this.db, (tx) => {
        tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
        tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(n.id);
        recordRevision(tx, { taskId: t.id, eventType: `node.collab-wait:${n.display_id}`, payload: { nodeId: n.id, evidence: evidence.slice(0, 300) } });
        this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.collab-wait", from: n.status, to: "blocked", note: "\u4EBA\u673A\u8282\u70B9\u4EA4\u4ED8\uFF0C\u7B49\u4EBA\u5DE5\u786E\u8BA4", actorSession: actor.sessionId, actorKind: "agent" });
        this.notifyUI(tx, { taskId: t.id, nodeId: n.id, summary: `\u4EBA\u673A\u8282\u70B9\u300C${n.name}\u300D\u5DF2\u4EA4\u4ED8\uFF0C\u7B49\u4F60\u786E\u8BA4\uFF1A\u754C\u9762\u70B9\u9009\uFF0C\u6216\u5728\u5BF9\u8BDD\u91CC\u8BF4\u4E00\u58F0` });
      });
      const gateSession = this.l1SessionOf(t.id);
      if (gateSession) {
        const reworkTargets = this.db.prepare(`SELECT no.id AS nodeId, no.name AS name FROM node_edges ne JOIN nodes no ON no.id=ne.to_node_id AND no.task_id=? WHERE ne.task_id=? AND ne.from_node_id=? AND ne.kind='rework' ORDER BY ne.id LIMIT 5`).all(t.id, t.id, n.id);
        enqueueDispatch(this.db, { taskId: t.id, nodeId: n.id, targetSessionId: gateSession, targetRole: "L1", type: "node.human-gate", payload: { nodeName: n.name, nodeKind: "collab", reworkTargets } });
      }
      this.noteChange();
      return { pendingHuman: true, nodeId: n.id, evidenceBytes: evidence.length, state: this.scopedState(t.id) };
    }
    if (run) {
      this.db.prepare("UPDATE node_runs SET status='completed', ended_at=CAST(strftime('%s','now') AS INTEGER)*1000, result_json=? WHERE id=?").run(JSON.stringify({ verdict: "pass", evidence: evidence.slice(0, 2e3), by: String(actor.agentInstanceId || actor.sessionId || "") }), run.id);
    }
    this.completeTask({ taskId: actor.taskId, nodeId: n.id, evidence, actorSession: actor.sessionId, actorKind: "agent" });
    return { done: true, nodeId: n.id, evidenceBytes: evidence.length, state: this.scopedState(t.id) };
  }
  blockNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    if (["completed", "terminated"].includes(t.status)) throw new PilineError("task/closed", "Task is already closed.", 409);
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, actor.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    const reason = String(p.reason || "").trim();
    if (!["external", "failed"].includes(reason)) {
      throw new PilineError("node/block-reason", "reason must be external | failed; human gates belong to the user.", 400);
    }
    if (n.kind === "human") throw new PilineError("node/human-gate", "Human gates cannot be blocked by agents.", 403);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(reason, n.id);
      tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(n.id);
      recordRevision(tx, { taskId: t.id, eventType: `node.blocked:${n.display_id}`, payload: { nodeId: n.id, reason, note: String(p.note || "").slice(0, 300) } });
      this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.block", from: n.status, to: "blocked", note: reason });
      const l1 = this.l1SessionOf(t.id, tx);
      if (l1) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: l1, targetRole: "L1", type: "node.blocked", payload: { nodeName: n.name, reason } });
    });
    this.noteChange();
    return this.scopedState(t.id);
  }
  reworkNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1"], p.taskId || null);
    this.reworkTask({ taskId: actor.taskId, nodeId: p.nodeId });
    return this.scopedState(actor.taskId);
  }
  putArtifact(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    const kind = String(p.kind || "evidence").trim() || "evidence";
    const value = String(p.value ?? "");
    if (!value) throw new PilineError("artifact/value", "value is required.");
    const id = randomUUID();
    this.db.prepare(`INSERT INTO task_artifacts (id,task_id,node_id,kind,title,value,created_by_agent_instance_id)
      VALUES (?,?,?,?,?,?,?)`).run(id, t.id, p.nodeId || null, kind.slice(0, 64), String(p.title || "").slice(0, 200), value.slice(0, 2e5), actor.agentInstanceId || null);
    this.noteChange();
    return { id, taskId: t.id };
  }
  listArtifacts(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    return this.db.prepare(`SELECT id,node_id nodeId,kind,title,value,created_at createdAt FROM task_artifacts
      WHERE task_id=? ORDER BY created_at DESC LIMIT ?`).all(actor.taskId, Math.min(Number(p.limit) > 0 ? Number(p.limit) : 50, 200));
  }
  taskDirFor(sessionId) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"]);
    const t = this.taskById(actor.taskId);
    let dir = t.temp_dir;
    if (!dir) {
      dir = ensureTaskDir(this.workspaceObj.path, t);
      this.db.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(dir, t.id);
      this.noteChange();
    }
    return { taskId: t.id, dir, prompt: taskTempPrompt(t, dir, actor.role, "") };
  }
  /* L1 binds a derived L2 child session to its task (+ optionally node/agent). */
  async bindL2(sessionId, p, callerAgent = null) {
    const actor = this.requireTaskActor(sessionId, ["L1"]);
    const t = this.taskById(actor.taskId);
    let childId = String(p.childSessionId || "").trim();
    if (!childId) throw new PilineError("bind/child", "childSessionId is required.");
    const SESSION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const childUuidLike = SESSION_UUID_RE.test(childId);
    const runtimeKids = this.dshChildren.get(actor.sessionId) || [];
    const known = runtimeKids.some((c) => c.id === childId) || childUuidLike && !!this.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?").get(childId, actor.sessionId);
    let runtimeResolved = false;
    if (!known) {
      const sub = this.runtime?.subagents;
      let resolved = null;
      if (sub?.resolveName && callerAgent) {
        try {
          resolved = await sub.resolveName(callerAgent, childId);
        } catch {
          resolved = null;
        }
      }
      if (!resolved && sub?.listDescendants) {
        try {
          const descendants = await sub.listDescendants(this.workspaceObj.sessionIds?.[0] || actor.sessionId);
          const hit = descendants.find((d) => String(d.id) === childId || String(d.name || "") === childId);
          if (hit) resolved = hit.id;
        } catch {
        }
      }
      if (!resolved) {
        let names = "";
        try {
          const nm = sub?.namesOf?.(callerAgent);
          if (nm) names = JSON.stringify(nm);
        } catch {
        }
        throw new PilineError("bind/unknown-child", "childSessionId \u4E0D\u662F\u672C L1 \u7684\u5DF2\u77E5\u5B50\u4F1A\u8BDD\uFF1B\u53EF\u7528\u5B50 Agent\uFF1A" + (names || "(\u8FD0\u884C\u65F6\u672A\u63D0\u4F9B\u540D\u5355)") + "\u3002\u5982\u679C\u4F20\u7684\u662F\u540D\u5B57\uFF08\u5982 luna-t002\uFF09\uFF0C\u8BF7\u6539\u4F20\u6D3E\u751F\u5B50\u4F1A\u8BDD\u7684 id\uFF0C\u4E0D\u662F\u540D\u5B57\u3002", 403);
      }
      if (!this.dshChildren.has(actor.sessionId)) this.dshChildren.set(actor.sessionId, []);
      const kids = this.dshChildren.get(actor.sessionId);
      if (!kids.some((c) => c.id === resolved)) kids.push({ id: String(resolved), name: childId, at: Date.now() });
      childId = String(resolved);
      runtimeResolved = true;
    }
    let agentRow = null;
    if (p.agentId) {
      const want = String(p.agentId);
      agentRow = this.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND (id=? OR name=? OR display_name=?)").get(want, want, want);
      if (!agentRow) {
        throw new PilineError("bind/agent", "agentId must be a workspace agent (id, name or display name).", 400);
      }
    }
    let nodeId = p.nodeId ? String(p.nodeId) : null;
    if (nodeId) {
      const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, t.id);
      if (!n || n.kind !== "agent" && n.kind !== "collab") throw new PilineError("bind/node", "nodeId must be an agent node of this task.", 400);
    }
    if (!agentRow && nodeId) {
      const nodeRow2 = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, t.id);
      if (nodeRow2?.assignee_agent_id) {
        agentRow = this.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(nodeRow2.assignee_agent_id) || null;
      } else {
        const assignment = nodeRow2?.template_node_key ? this.db.prepare("SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(t.graph_version_id, nodeRow2.template_node_key) : null;
        if (assignment?.assignee_kind === "l1_owner" && t.l1_agent_id) {
          agentRow = this.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id=?").get(t.l1_agent_id) || null;
        }
      }
    }
    if (!agentRow) {
      throw new PilineError("agent/unresolved", "\u65E0\u6CD5\u786E\u5B9A\u8BE5 L2 \u7684 Agent \u8EAB\u4EFD\uFF1A\u8BF7\u8865\u4F20 agentId\uFF0C\u6216\u4F20 nodeId\uFF08\u6309\u8282\u70B9\u6307\u6D3E\u81EA\u52A8\u63A8\u5BFC\u6307\u6D3E Agent / \u4EFB\u52A1\u8D1F\u8D23\u4EBA Agent\uFF09\u3002", 400);
    }
    const instance = agentRow ? this.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND agent_id=?").get(t.id, agentRow.id) : null;
    let reusedSessionId = null;
    if (instance?.session_id) {
      const live = this.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND status NOT IN ('closed','failed')").get(instance.session_id);
      if (live) reusedSessionId = String(instance.session_id);
    }
    if (!reusedSessionId) {
      this.bindTaskSession({
        taskId: t.id,
        role: "L2",
        sessionId: childId,
        parentSessionId: actor.sessionId,
        agentId: agentRow?.id || null,
        agentInstanceId: instance?.id || null,
        nodeId
      });
    } else {
      const childRow = this.db.prepare("SELECT id FROM agent_sessions WHERE session_id=?").get(childId);
      if (childRow) {
        this.db.prepare(`UPDATE agent_sessions SET agent_id=COALESCE(?, agent_id), agent_instance_id=COALESCE(?, agent_instance_id),
            updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(agentRow?.id || null, instance?.id || null, childRow.id);
      }
    }
    if (instance && !reusedSessionId) {
      this.db.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=?").run(childId, instance.id);
    }
    if (reusedSessionId && nodeId) {
      this.db.prepare("UPDATE agent_sessions SET node_id=?, status='active', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE session_id=?").run(nodeId, reusedSessionId);
    }
    let refilled = [];
    if (instance) {
      const targetSessionId = reusedSessionId || childId;
      const candidates = nodeId ? this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").all(nodeId, t.id) : this.db.prepare(`SELECT * FROM nodes WHERE task_id=? AND assignee_agent_instance_id=? AND kind IN ('agent','collab') AND node_role='normal'`).all(t.id, instance.id);
      refilled = candidates.filter((n) => n && n.kind !== "human" && n.node_role !== "end" && n.status !== "completed" && (n.is_ready === 1 || n.status === "running"));
      if (refilled.length) {
        withImmediateTx(this.db, (tx) => {
          for (const n of refilled) {
            enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId, targetRole: "L2", type: "node.ready", payload: { nodeName: n.name, requires: "self" } });
          }
        });
      }
    }
    this.noteChange();
    const dir = t.temp_dir || ensureTaskDir(this.workspaceObj.path, t);
    const nodeRow = nodeId ? this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, t.id) : null;
    const l2Prompt = layeredPrompt({
      projectPrompt: this.projectPrompt(),
      agentPrompt: agentBasePrompt(agentRow),
      task: t,
      dir,
      role: "L2",
      agentName: agentRow?.display_name || agentRow?.name || "L2",
      extraLines: l2HandoffLines(nodeRow)
    });
    const result = {
      taskId: t.id,
      childSessionId: childId,
      nodeId,
      agentId: agentRow?.id || null,
      readyNodeIds: refilled.map((n) => n.id),
      l2Prompt
    };
    if (reusedSessionId) {
      result.reused = true;
      result.reusedSessionId = reusedSessionId;
    }
    return result;
  }
  auditWrite(sessionId, tool, args, ok, error = "", callId = null) {
    if (callId) this.auditSeen.set(callId, true);
    try {
      this.ensure(sessionId || void 0);
      this.db.prepare("INSERT INTO agent_tool_audit (id,session_id,role,tool,args_json,ok,error) VALUES (?,?,?,?,?,?,?)").run(
        randomUUID(),
        String(sessionId || ""),
        this.roleOf(sessionId || this.currentSessionId)?.role || "",
        String(tool),
        JSON.stringify(args ?? {}).slice(0, 2e3),
        ok ? 1 : 0,
        String(error).slice(0, 400)
      );
    } catch {
    }
  }
  /* E2E-1: subagent/end fires for EVERY settled RUN - including a normal
     'completed' turn after which the instance stays continuable (DSH
     SubagentStopReason = completed|aborted|error|max-tokens|refusal, see
     api-catalog; docs: "a published child settled"). Only genuinely terminal
     outcomes may block the task; turn ends just mark the session idle. */
  classifyRunEnd(stopReason) {
    return ["completed", "max-tokens"].includes(String(stopReason || "")) ? "turn-end" : "exit";
  }
  /* Any later activity of a bound session auto-resumes a task that was only
     blocked because the L1's previous turn ended (status_reason=l1-exited). */
  resumeIfL1Exited(taskId) {
    if (!taskId) return false;
    const t = this.db.prepare("SELECT status,status_reason FROM tasks WHERE id=?").get(String(taskId));
    if (!t || t.status !== "blocked" || t.status_reason !== "l1-exited") return false;
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(taskId);
      recordRevision(tx, { taskId, eventType: "task.resumed", payload: { reason: "l1-active-again" } });
      this.event(tx, { taskId, type: "task.resumed", to: "running", note: "L1 \u6062\u590D\u6D3B\u52A8\uFF0CTask \u81EA\u52A8\u6062\u590D\u63A8\u8FDB" });
    });
    this.noteChange();
    return true;
  }
  onSubagentStart(info) {
    if (!info?.id) return;
    const childId = String(info.id);
    const parentCandidate = [
      info.parentSessionId,
      info.parentId,
      typeof info.parent === "string" ? info.parent : info.parent?.sessionId ?? info.parent?.id,
      info.agent?.parentSessionId,
      info.session?.parentSessionId
    ].find((v) => typeof v === "string" && v);
    const parent = parentCandidate ? String(parentCandidate) : null;
    if (parent) {
      if (!this.dshChildren.has(parent)) this.dshChildren.set(parent, []);
      const kids = this.dshChildren.get(parent);
      if (!kids.some((c) => c.id === childId)) kids.push({ id: childId, name: "", at: Date.now() });
    }
    this.dshActivity.set(childId, { running: true, at: Date.now() });
    if (!parent) return;
    for (const store of this.stores.values()) {
      const row = store.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(parent);
      if (!row) continue;
      const childRole = row.role === "L1" ? "L2" : row.role === "L0" ? "L1" : "L2";
      store.db.prepare(`INSERT OR IGNORE INTO agent_sessions (id,workspace_id,task_id,role,session_id,parent_session_id,status)
        VALUES (?,?,?,?,?,?, 'active')`).run(randomUUID(), store.workspaceId, row.task_id ?? null, childRole, childId, parent);
      if (row.task_id) {
        try {
          this.resumeIfL1Exited(row.task_id);
        } catch {
        }
      }
      this.noteChange();
      return;
    }
  }
  onSubagentEnd(info) {
    if (!info?.id) return;
    const childId = String(info.id);
    this.dshActivity.set(childId, { running: false, at: Date.now() });
    const kind = this.classifyRunEnd(info.stopReason);
    const status = kind === "turn-end" ? "idle" : ["error", "refusal"].includes(info.stopReason) ? "failed" : "closed";
    for (const store of this.stores.values()) {
      const db = store.db;
      const row = db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(childId);
      if (!row) continue;
      withImmediateTx(db, (tx) => {
        tx.prepare("UPDATE agent_sessions SET status=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(status, row.id);
        if (row.role === "L1" && row.task_id && kind === "exit") {
          const t = tx.prepare("SELECT * FROM tasks WHERE id=?").get(row.task_id);
          if (t && !["completed", "terminated"].includes(t.status)) {
            tx.prepare("UPDATE tasks SET status='blocked', status_reason='l1-exited', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
            recordRevision(tx, { taskId: t.id, eventType: "agent.exited", payload: { role: "L1", stopReason: info.stopReason || "" } });
            this.event(tx, { taskId: t.id, type: "agent.exited", note: `L1 \u9000\u51FA\uFF08${info.stopReason || "unknown"}\uFF09\uFF0CTask blocked` });
            this.notifyUI(tx, { taskId: t.id, summary: `L1 \u5DF2\u9000\u51FA\uFF08${info.stopReason || "unknown"}\uFF09\uFF0CTask \u5DF2\u963B\u585E\uFF0C\u9700\u8981\u4EBA\u5DE5\u4ECB\u5165` });
          }
        }
        if (row.role === "L2" && row.task_id) {
          const l1 = tx.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(row.task_id)?.session_id;
          if (l1) enqueueDispatch(tx, { taskId: row.task_id, targetSessionId: l1, targetRole: "L1", type: "agent.exited", payload: { role: "L2", stopReason: info.stopReason || "" } });
        }
      });
      this.noteChange();
      return;
    }
  }
  onAgentStatus(payload) {
    const id = payload?.agent?.id;
    if (!id) return;
    const key = String(id);
    const running = payload.status === "running";
    const prev = this.dshActivity.get(key);
    this.dshActivity.set(key, { running, at: Date.now() });
    if (prev && prev.running === running) return;
    this.scheduleStatusChange();
  }
  /* Trailing 1s window: the first flip arms one timer, every flip inside the
     window rides on it, so a burst costs a single revision bump. */
  scheduleStatusChange() {
    if (this.statusPushTimer || this.closed) return;
    this.statusPushTimer = setTimeout(() => {
      this.statusPushTimer = null;
      if (this.closed) return;
      try {
        this.noteChange();
      } catch {
      }
    }, STATUS_PUSH_WINDOW_MS);
    if (typeof this.statusPushTimer?.unref === "function") this.statusPushTimer.unref();
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.statusPushTimer) {
      clearTimeout(this.statusPushTimer);
      this.statusPushTimer = null;
    }
    try {
      this.dispatcher?.stop();
    } catch {
    }
    for (const onClose of [...this.closeListeners]) {
      try {
        onClose();
      } catch {
      }
    }
    this.closeListeners.clear();
    for (const fn of [...this.changeListeners]) {
      try {
        fn(this.revision);
      } catch {
      }
    }
    this.changeListeners.clear();
    for (const store of this.stores.values()) {
      try {
        store.db.close();
      } catch {
      }
    }
    this.stores.clear();
    for (const lock of this.locks.reverse()) {
      try {
        lock.release();
      } catch {
      }
    }
    this.locks = [];
    try {
      this.global?.close();
    } catch {
    }
    this.global = null;
    this.db = null;
  }
  /* Change feed for the SSE route: a monotone revision bumped after every
     committed write, so any writer (UI, Agent tool, external HTTP) can wake
     every connected client. Pure in-memory notification; no state semantics. */
  currentRevision() {
    return this.revision;
  }
  noteChange() {
    this.revision += 1;
    for (const fn of [...this.changeListeners]) {
      try {
        fn(this.revision);
      } catch {
      }
    }
    return this.revision;
  }
  subscribeChanges(fn, onClose) {
    this.changeListeners.add(fn);
    if (typeof onClose === "function") this.closeListeners.add(onClose);
    return () => {
      this.changeListeners.delete(fn);
      if (typeof onClose === "function") this.closeListeners.delete(onClose);
    };
  }
  /* RP R4 §10 / D10=B: flattened top-level slash commands. Each action is
     its own command (no /piline subcommand grammar) so input-box suggestions
     surface every action. Handlers return direct UI outcomes, never model
     messages; the triggering agent acts as L0. */
  stopConfirmAt = /* @__PURE__ */ new Map();
  // taskId -> first-confirm timestamp (60s window)
  resolveTaskRef(ref) {
    const want = String(ref || "").trim();
    if (!want) return null;
    const byId = this.db.prepare("SELECT * FROM tasks WHERE id=?").get(want);
    if (byId) return byId;
    const m = /^T(\d+)$/i.exec(want);
    const aliases = m ? [.../* @__PURE__ */ new Set([
      want,
      `T${m[1].padStart(3, "0")}`,
      `T${m[1].slice(-2).padStart(2, "0")}`,
      `T${String(Number(m[1]))}`
    ])] : [want];
    for (const ref2 of aliases) {
      const hit = this.db.prepare("SELECT * FROM tasks WHERE UPPER(display_id)=UPPER(?) ORDER BY created_at DESC LIMIT 1").get(ref2);
      if (hit) return hit;
    }
    return null;
  }
  runningTaskChoices(excludeId = null) {
    return this.db.prepare(`SELECT display_id displayId,title FROM tasks
      WHERE status IN ('running','blocked') AND id<>? ORDER BY created_at DESC LIMIT 10`).all(excludeId || "").map((t) => `${padDisplayId(t.displayId)} ${t.title}`).join("\uFF1B");
  }
  async pilineCommand(name, agent, rawInput, signal = null) {
    this.ensure(agent?.id ?? this.currentSessionId);
    if (name === "piline-run") {
      const errors = [];
      const m = String(rawInput || "").trim().match(/^(\S+)\s+([\s\S]+)$/);
      let graphName = null, need = "";
      if (!m) {
        errors.push("\u7528\u6CD5\uFF1A/piline-run <\u5DE5\u4F5C\u6D41\u540D> <\u9700\u6C42\u4E00\u53E5\u8BDD>");
      } else {
        graphName = m[1];
        need = m[2].trim();
        if (!need) errors.push("\u9700\u6C42\u4E3A\u7A7A\uFF1A\u8BF7\u9644\u4E00\u53E5\u8BDD\u9700\u6C42\u3002");
      }
      let graphId = null, l1AgentId = null;
      if (graphName) {
        const local = this.db.prepare(`SELECT g.id graphId, gv.id versionId, gv.default_l1_agent_id l1
          FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published'
          WHERE g.archived_at IS NULL AND (g.name=? OR g.key=?) ORDER BY gv.version DESC LIMIT 1`).get(graphName, graphName);
        if (local) {
          graphId = local.graphId;
          l1AgentId = local.l1;
        } else if (this.global?.prepare(`SELECT gg.id gid FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published'
            WHERE gg.archived_at IS NULL AND gg.name=? ORDER BY gv.version DESC LIMIT 1`).get(graphName)) {
          errors.push(`\u5DE5\u4F5C\u6D41\u300C${graphName}\u300D\u662F\u5168\u5C40\u6A21\u677F\uFF1A\u8BF7\u5148\u5728\u5168\u5C40\u9762\u677F\u70B9\u300C\u590D\u5236\u5230\u5DE5\u4F5C\u533A\u300D\uFF0C\u518D\u7528\u672C\u5DE5\u4F5C\u533A\u7684\u5DE5\u4F5C\u6D41\u53D1\u8D77\u4EFB\u52A1\u3002`);
        }
        if (!graphId && !errors.length) errors.push(`\u5DE5\u4F5C\u6D41\u300C${graphName}\u300D\u4E0D\u5B58\u5728\u6216\u6CA1\u6709\u5DF2\u53D1\u5E03\u7248\u672C\u3002`);
      }
      if (l1AgentId) {
        const l1a = this.db.prepare("SELECT id,kind,deleted_at FROM agents WHERE id=?").get(l1AgentId);
        if (!l1a || l1a.kind !== "agent" || l1a.deleted_at) errors.push(`\u9ED8\u8BA4 L1 Agent \u7F3A\u5931\u6216\u4E0D\u53EF\u7528\uFF1A${l1AgentId}`);
      }
      const sub = this.runtime?.subagents;
      if (sub?.capacityOf && agent?.id) {
        try {
          const cap = sub.capacityOf(agent);
          if (cap && typeof cap.running === "number" && typeof cap.limit === "number" && cap.running >= cap.limit) {
            errors.push(`\u5E76\u53D1\u5E2D\u4F4D\u5DF2\u6EE1\uFF08${cap.running}/${cap.limit}\uFF09\uFF1A\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002`);
          }
        } catch {
        }
      }
      if (errors.length) return { kind: "error", text: "\u65E0\u6CD5\u542F\u52A8\uFF1A\n- " + errors.join("\n- ") };
      const run = await this.runTask({ graphId, title: need.slice(0, 80), description: need }, agent, signal);
      return { kind: "success", text: `\u5DF2\u542F\u52A8 ${run.displayId}\u300C${need.slice(0, 40)}\u300D\uFF08L1 ${run.l1Pending ? "\u5F85\u6D3E\u751F\uFF1A" + (run.reason || "") : "\u5DF2\u6D3E\u751F"}\uFF09\u3002taskId=${run.taskId}` };
    }
    if (name === "piline-tasks") {
      const st = this.state(agent?.id ?? this.currentSessionId);
      const lines = [];
      for (const t of st.tasks) {
        const human = (t.nodes || []).filter((n) => n.status === "blocked" && n.blockedReason === "human");
        if (t.status === "running") lines.push(`${t.displayId} \u8FD0\u884C\u4E2D ${t.title}\uFF08${(t.nodes || []).filter((n) => n.status === "running").length} \u4E2A\u73AF\u8282\u8FDB\u884C\u4E2D${human.length ? `\uFF0C${human.length} \u4E2A\u5F85\u4EBA\u5DE5\u786E\u8BA4` : ""}\uFF09`);
        else if (t.status === "blocked") lines.push(`${t.displayId} \u963B\u585E ${t.title}${human.length ? `\uFF08\u5F85\u4EBA\u5DE5\u786E\u8BA4\uFF1A${human.map((n) => n.name).join("\u3001")}\uFF09` : `\uFF08\u539F\u56E0\uFF1A${t.statusReason || "unknown"}\uFF09`}`);
      }
      return { kind: "success", text: lines.length ? lines.join("\n") : "\u5F53\u524D\u6CA1\u6709\u8FD0\u884C\u4E2D\u6216\u5F85\u4EBA\u5DE5\u51B3\u7B56\u7684\u4EFB\u52A1\u3002" };
    }
    if (name === "piline-workflows") {
      const local = this.db.prepare(`SELECT g.name,g.key,gv.version FROM graphs g
        JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published'
        WHERE g.archived_at IS NULL ORDER BY g.name`).all();
      const shared = this.global?.prepare(`SELECT gg.name,gv.version FROM global_graphs gg
        JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published'
        WHERE gg.archived_at IS NULL ORDER BY gg.name`).all() || [];
      const lines = [
        ...local.map((r) => `${r.name}\uFF08v${r.version}\uFF09`),
        ...shared.map((r) => `${r.name}\uFF08v${r.version}\uFF0C\u5168\u5C40\u5171\u4EAB\uFF09`)
      ];
      return { kind: "success", text: lines.length ? "\u53EF\u7528\u5DE5\u4F5C\u6D41\uFF1A\n" + lines.join("\n") : "\u6CA1\u6709\u53EF\u7528\u5DE5\u4F5C\u6D41\u3002" };
    }
    if (name === "piline-pause" || name === "piline-resume" || name === "piline-stop") {
      const verb = { "piline-pause": "\u6682\u505C", "piline-resume": "\u6062\u590D", "piline-stop": "\u7EC8\u6B62" }[name];
      const ref = String(rawInput || "").trim();
      const t = this.resolveTaskRef(ref);
      if (!t) {
        const choices = this.runningTaskChoices();
        return { kind: "error", text: `\u672A\u627E\u5230\u4EFB\u52A1\uFF1A${ref || "(empty)"}\u3002${choices ? "\u8FD0\u884C\u4E2D\u7684\u4EFB\u52A1\uFF1A" + choices : "\u5F53\u524D\u6CA1\u6709\u8FD0\u884C\u4E2D\u4EFB\u52A1\u3002"}` };
      }
      if (name === "piline-pause") {
        this.pauseTask({ taskId: t.id });
        return { kind: "success", text: `${t.display_id} \u5DF2\u6682\u505C\u3002` };
      }
      if (name === "piline-resume") {
        this.resumeTask({ taskId: t.id });
        return { kind: "success", text: `${t.display_id} \u5DF2\u6062\u590D\u63A8\u8FDB\u3002` };
      }
      const n = this.runningAgentCount(t.id);
      const confirmedAt = this.stopConfirmAt.get(t.id);
      const now = Date.now();
      if (confirmedAt && now - confirmedAt <= 6e4) {
        this.stopConfirmAt.delete(t.id);
        this.terminateTask({ taskId: t.id, actorSession: agent?.id ?? this.currentSessionId, actorKind: "human" });
        return { kind: "success", text: `${t.display_id} \u300C${t.title}\u300D\u5DF2\u7EC8\u6B62\uFF08\u542B\u901A\u77E5\u6536\u5C3E\u4E0E\u5B9E\u4F8B\u6536\u53E3\uFF09\u3002` };
      }
      this.stopConfirmAt.set(t.id, now);
      return { kind: "success", text: `\u518D\u6B21\u6267\u884C /piline-stop ${t.display_id} \u4EE5\u786E\u8BA4\u7EC8\u6B62\uFF08\u8BE5\u4EFB\u52A1\u6709 ${n} \u4E2A\u8FD0\u884C\u4E2D\u7684 Agent\uFF09\uFF1B60 \u79D2\u540E\u9700\u91CD\u65B0\u786E\u8BA4\u3002` };
    }
    return { kind: "error", text: "\u672A\u77E5 PiLine \u547D\u4EE4\uFF1A" + name };
  }
  /* RP R4: task-scoped projection for Agent-facing tool returns - only this
     task's nodes/edges/events/notices/consults/instances and the agents it
     involves. No graphs, no other tasks, no full agent tree. */
  scopedState(taskId) {
    const db = this.db;
    const id = String(taskId);
    const t = this.taskById(id);
    const nodes = db.prepare(`SELECT n.id,n.display_id displayId,n.template_node_key templateKey,n.name,n.kind,n.node_role nodeRole,
        n.status,n.is_ready isReady,n.assignee_agent_id assigneeAgentId,n.assignee_agent_instance_id assigneeAgentInstanceId,
        n.blocked_reason blockedReason,n.updated_at updatedAt,ag.display_name assigneeName,ag.kind assigneeKind,
        ag.avatar_seed assigneeAvatarSeed,ag.avatar_color assigneeAvatarColor
      FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id
      WHERE n.task_id=? ORDER BY CASE n.node_role WHEN 'start' THEN 0 WHEN 'end' THEN 3 ELSE 1 END, n.display_id`).all(id).map((n) => this.attachNodeSession({ ...n, status: statusOf(n.status), statusLabel: statusOf(n.status) }));
    const edges = db.prepare("SELECT id,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges WHERE task_id=? ORDER BY created_at").all(id);
    const events = db.prepare("SELECT id,type,note,actor_kind actorKind,actor_session actorSession,created_at createdAt FROM events WHERE task_id=? ORDER BY created_at DESC, rowid DESC LIMIT 10").all(id).reverse();
    const notices = db.prepare("SELECT id,summary,options_json optionsJson,created_at createdAt FROM agent_messages WHERE task_id=? AND kind IN ('notify','escalate') ORDER BY created_at DESC LIMIT 8").all(id).map((m) => {
      let body = "", level = "info";
      try {
        const v = JSON.parse(m.optionsJson || "{}");
        body = v.body || "";
        level = v.level || "info";
      } catch {
      }
      return { id: m.id, summary: m.summary, body, level, createdAt: m.createdAt };
    });
    const consults = db.prepare(`SELECT m.id,m.summary question,m.status,m.created_at createdAt,
        m.reply_text replyText,m.replied_at repliedAt,
        COALESCE(NULLIF(fa.display_name,''),fa.name,'Agent') fromName,
        fn.name fromNodeName,tn.name targetNodeName,
        r.summary reply
      FROM agent_messages m
      LEFT JOIN nodes fn ON fn.id=m.node_id
      LEFT JOIN nodes tn ON tn.id=m.target_node_id
      LEFT JOIN agent_instances fi ON fi.id=m.from_agent_instance_id
      LEFT JOIN agents fa ON fa.id=fi.agent_id
      LEFT JOIN agent_messages r ON r.reply_to_message_id=m.id AND r.kind='consult_reply'
      WHERE m.task_id=? AND m.kind='consult'
      ORDER BY m.created_at DESC LIMIT 10`).all(id);
    const instances = db.prepare(`SELECT ai.id,ai.kind,ai.runtime_name runtimeName,ai.display_name displayName,ai.status,
        ai.session_id sessionId,ai.agent_id agentId,
        COALESCE(NULLIF(a.display_name,''),a.name) agentName
      FROM agent_instances ai JOIN agents a ON a.id=ai.agent_id WHERE ai.task_id=? ORDER BY ai.spawned_at DESC`).all(id);
    const agentIds = new Set([t.l1_agent_id, ...nodes.map((n) => n.assigneeAgentId), ...instances.map((i) => i.agentId)].filter(Boolean));
    const list = [...agentIds];
    const agents = list.length ? db.prepare(`SELECT a.id,a.name,a.display_name displayName,a.kind,a.role,a.model FROM agents a WHERE a.id IN (${list.map(() => "?").join(",")})`).all(...list) : [];
    return {
      scope: "task",
      taskId: id,
      tasks: [{
        id: t.id,
        displayId: padDisplayId(t.display_id),
        title: t.title,
        description: t.description,
        status: statusOf(t.status),
        statusReason: t.status_reason,
        priority: t.priority,
        cycle: t.cycle,
        module: t.module,
        revision: t.revision,
        note: parseTaskNote(t.note),
        tempDir: t.temp_dir,
        nodes,
        edges,
        events,
        notices,
        consults,
        runningAgents: this.runningAgentCount(id)
      }],
      instances,
      agents,
      serverTime: iso(Date.now())
    };
  }
  /* Which conversation a task node's owner cell opens. The instance stored on a
   * node is assigned when the task is created — the task owner's instance for
   * its own nodes, for planned L2s, and for human nodes alike — so it does not
   * show that the instance is working on this node. A node exposes a session
   * only when one was bound to it, or while it is running; a human node never
   * has an agent conversation to open. */
  attachNodeSession(n) {
    if (n.assigneeKind === "human") return { ...n, assigneeSessionId: null };
    const bound = this.db.prepare("SELECT session_id sid FROM agent_sessions WHERE node_id=? AND session_id IS NOT NULL ORDER BY bound_at DESC LIMIT 1").get(n.id);
    let session = bound?.sid || null;
    if (!session && n.status === "running" && n.assigneeAgentInstanceId) {
      session = this.db.prepare("SELECT session_id sid FROM agent_instances WHERE id=?").get(n.assigneeAgentInstanceId)?.sid || null;
    }
    return { ...n, assigneeSessionId: session };
  }
  state(sessionId) {
    this.ensure(sessionId);
    const db = this.db;
    const localAgents = db.prepare(`SELECT id,name,display_name,role,kind,avatar_color,avatar_seed,base_prompt,model,models_json modelsJson,owned_skills_json ownedSkillsJson,created_at createdAt
      FROM agents WHERE deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY created_at DESC, name`).all().map((a) => {
      const models = agentModels(a);
      return {
        id: a.id,
        name: a.name,
        displayName: a.display_name,
        role: a.role,
        kind: a.kind,
        avatarColor: a.avatar_color,
        avatarSeed: a.avatar_seed,
        basePrompt: a.base_prompt,
        model: models[0] || a.model,
        models,
        createdAt: iso(a.createdAt),
        ownedSkills: parseOwnedSkills(a.ownedSkillsJson),
        skills: db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id).map((x) => x.skill_key)
      };
    });
    const agents = [...localAgents, ...this.sharedAgents()];
    const localGraphs = db.prepare(`SELECT g.id,g.key,g.name,g.description,g.updated_at updatedAt,
        gv.id versionId,gv.version,gv.status versionStatus,gv.default_l1_agent_id defaultL1AgentId,
        ag.display_name defaultL1Name
      FROM graphs g LEFT JOIN graph_versions gv ON gv.id=(
        SELECT id FROM graph_versions WHERE graph_id=g.id ORDER BY version DESC LIMIT 1)
      LEFT JOIN agents ag ON ag.id=gv.default_l1_agent_id
      WHERE g.archived_at IS NULL AND g.id NOT LIKE 'clone:%' ORDER BY g.created_at, g.key`).all();
    for (const g of localGraphs) {
      g.updatedAt = iso(g.updatedAt);
      g.nodes = db.prepare(`SELECT n.id,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,n.models_json modelsJson,n.owned_skills_json ownedSkillsJson,
          a.assignee_kind assigneeKind,a.agent_id agentId, ag.display_name agentName
        FROM graph_nodes n LEFT JOIN node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
        LEFT JOIN agents ag ON ag.id=a.agent_id
        WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(g.versionId).map(nodeView);
      g.edges = db.prepare("SELECT id,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations FROM graph_edges WHERE graph_version_id=? ORDER BY created_at").all(g.versionId);
    }
    const graphs = [...localGraphs, ...this.sharedGraphs()];
    const tasks = db.prepare(`SELECT t.id,t.display_id displayId,t.title,t.description,t.graph_id graphId,t.graph_version_id graphVersionId,t.l1_agent_id l1AgentId,
        t.status,t.status_reason statusReason,t.outcome,t.priority,t.cycle,t.module,t.temp_dir tempDir,t.revision,t.archived_at archivedAt,t.note,
        t.created_at createdAt,t.updated_at updatedAt,
        g.name graphName, gv.version graphVersion, ag.display_name ownerName
      FROM tasks t JOIN graphs g ON g.id=t.graph_id JOIN graph_versions gv ON gv.id=t.graph_version_id
      LEFT JOIN agents ag ON ag.id=t.l1_agent_id
      ORDER BY t.created_at DESC, t.display_id DESC`).all();
    for (const t of tasks) {
      t.note = parseTaskNote(t.note);
      t.status = statusOf(t.status);
      t.statusLabel = t.status;
      t.displayId = padDisplayId(t.displayId);
      t.nodes = db.prepare(`SELECT n.id,n.display_id displayId,n.template_node_key templateKey,n.name,n.kind,n.node_role nodeRole,
          n.status,n.is_ready isReady,n.assignee_agent_id assigneeAgentId,n.assignee_agent_instance_id assigneeAgentInstanceId,
          n.blocked_reason blockedReason,n.layout_x x,n.layout_y y,n.updated_at updatedAt,
          ag.display_name assigneeName,ag.kind assigneeKind,
          ag.avatar_seed assigneeAvatarSeed,ag.avatar_color assigneeAvatarColor
        FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id
        WHERE n.task_id=? ORDER BY CASE n.node_role WHEN 'start' THEN 0 WHEN 'end' THEN 3 ELSE 1 END, n.display_id`).all(t.id).map((n) => this.attachNodeSession({ ...n, status: statusOf(n.status), statusLabel: statusOf(n.status) }));
      t.edges = db.prepare("SELECT id,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges WHERE task_id=? ORDER BY created_at").all(t.id);
      t.runningAgents = db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND status='active' AND session_id IS NOT NULL").get(t.id)?.n || 0;
      t.consults = db.prepare(`SELECT m.id,m.summary question,m.status,m.created_at createdAt,
          m.reply_text replyText,m.replied_at repliedAt,
          COALESCE(NULLIF(fa.display_name,''),fa.name,'Agent') fromName,
          fn.name fromNodeName,tn.name targetNodeName,
          r.summary reply
        FROM agent_messages m
        LEFT JOIN nodes fn ON fn.id=m.node_id
        LEFT JOIN nodes tn ON tn.id=m.target_node_id
        LEFT JOIN agent_instances fi ON fi.id=m.from_agent_instance_id
        LEFT JOIN agents fa ON fa.id=fi.agent_id
        LEFT JOIN agent_messages r ON r.reply_to_message_id=m.id AND r.kind='consult_reply'
        WHERE m.task_id=? AND m.kind='consult'
        ORDER BY m.created_at DESC LIMIT 5`).all(t.id);
      t.notices = db.prepare("SELECT id,summary,options_json optionsJson,created_at createdAt FROM agent_messages WHERE task_id=? AND kind IN ('notify','escalate') ORDER BY created_at DESC LIMIT 8").all(t.id).map((m) => {
        let body = "", level = "info";
        try {
          const v = JSON.parse(m.optionsJson || "{}");
          body = v.body || "";
          level = v.level || "info";
        } catch {
        }
        return { id: m.id, summary: m.summary, body, level, createdAt: m.createdAt };
      });
      t.events = db.prepare(`SELECT id,type,note,actor_kind actorKind,actor_session actorSession,created_at createdAt
        FROM events WHERE task_id=? ORDER BY created_at DESC, rowid DESC LIMIT 5`).all(t.id).reverse();
      t.decisions = db.prepare(`SELECT type,note,created_at createdAt FROM events
        WHERE task_id=? AND actor_kind='human' AND type IN ('node.complete','task.rework','task.terminate') ORDER BY created_at DESC, rowid DESC LIMIT 8`).all(t.id).reverse();
      if (String(t.graphId).startsWith("clone:graph:")) t.graphId = `shared:graph:${String(t.graphId).slice("clone:graph:".length)}`;
    }
    const graphTaskCounts = /* @__PURE__ */ new Map();
    for (const t of tasks) graphTaskCounts.set(t.graphId, (graphTaskCounts.get(t.graphId) || 0) + 1);
    for (const g of graphs) g.taskCount = graphTaskCounts.get(g.id) || 0;
    const instances = db.prepare(`SELECT ai.id,ai.kind,ai.runtime_name runtimeName,ai.display_name displayName,ai.status,
        ai.session_id sessionId,ai.task_id taskId,ai.agent_id agentId, ai.is_task_owner isTaskOwner,
        COALESCE(NULLIF(a.display_name,''),a.name) agentName, t.display_id taskDisplay
      FROM agent_instances ai JOIN agents a ON a.id=ai.agent_id LEFT JOIN tasks t ON t.id=ai.task_id
      ORDER BY ai.spawned_at DESC`).all();
    const asks = db.prepare(`SELECT m.id,m.task_id taskId,m.node_id nodeId,m.summary question,m.options_json optionsJson,m.multi,
        m.status,m.created_at createdAt,m.timeout_at timeoutAt,
        COALESCE(NULLIF(ag.display_name,''),ag.name,NULLIF(ai.display_name,''),ai.runtime_name,'Agent') fromName,
        t.title taskTitle, n.name nodeName
      FROM agent_messages m
      LEFT JOIN tasks t ON t.id=m.task_id
      LEFT JOIN nodes n ON n.id=m.node_id
      LEFT JOIN agent_instances ai ON ai.id=m.from_agent_instance_id
      LEFT JOIN agents ag ON ag.id=ai.agent_id
      WHERE m.kind='ask' AND m.status IN ('pending','expired')
      ORDER BY m.created_at DESC LIMIT 50`).all().map((m) => {
      let options = [];
      if (m.optionsJson) {
        try {
          const parsed = JSON.parse(m.optionsJson);
          if (Array.isArray(parsed)) options = parsed;
        } catch {
          options = [];
        }
      }
      return { ...m, options, multi: !!m.multi };
    });
    return {
      asks,
      instances,
      agentTree: (this.refreshAgentTree(), buildAgentTree(this)),
      workspace: { id: this.workspaceId, name: basename(this.workspaceObj.path), path: this.workspaceObj.path },
      agents,
      graphs,
      tasks,
      /* WT 任务表列配置（第 15 轮）：按工作区持久化，不改库结构，见 taskColumns()。 */
      taskColumns: this.taskColumns(),
      taskColumnCatalog: TASK_COLUMN_IDS.map((id) => ({ id, required: TASK_REQUIRED_COLUMNS.includes(id) })),
      /* 项目提示词（阶段 1）：随 state 下发，供客户端与阶段 3 的设置页读取。 */
      workspaceSettings: this.workspaceSettingsView(),
      /* WS 设置页（阶段 3a）：只读工作区信息。 */
      workspaceInfo: this.workspaceInfoView(),
      /* 配置文件（阶段 6「进 Git」）：目录与文件数 + 上次导出诊断。 */
      configFiles: this.configFilesView(),
      serverTime: iso(Date.now())
    };
  }
  action(body) {
    this.ensure(body?.sessionId);
    const type = body?.type;
    const p = body?.payload || {};
    if (!type) throw new PilineError("action/missing", "Missing action type.");
    if (type === "piline.diagnostics") return this.diagnostics(p?.sessionId || null);
    if (type === "task.create") return this.createTask(p);
    if (type === "task.run") {
      const live = this.runtime?.agents?.get?.(body?.sessionId) || null;
      return (async () => {
        const run = await this.runTask(p, live);
        const state = this.state(this.currentSessionId);
        return { ...state, run };
      })();
    }
    if (type === "task.start") {
      if (!this.taskPendingSkills(p.taskId).length) return this.startTask(p);
      return (async () => {
        await this.assertTaskSkillsAvailable(p.taskId);
        return this.startTask(p);
      })();
    }
    if (type === "task.update") return this.updateTaskUI(p);
    if (type === "task.dir") return this.taskDirListing(p);
    if (type === "task.note.get") return this.taskNoteGet(p);
    if (type === "task.note.set") return this.taskNoteSet(p);
    if (type === "file.open") return this.fileOpen(p);
    if (type === "task.columns.get") return this.state(this.currentSessionId);
    if (type === "task.columns.set") return this.setTaskColumns(p);
    if (type === "workspace.prompt.save") return this.setProjectPrompt(p);
    if (type === "workspace.prompt.preview") return this.previewProjectPrompt(p);
    if (type === "skill.save") return this.saveWorkspaceSkill(p, body?.sessionId);
    if (type === "skill.delete") return this.deleteWorkspaceSkill(p, body?.sessionId);
    if (type === "skill.list") return { skills: this.workspaceSkillList() };
    if (type === "config.status") return this.configStatus();
    if (type === "config.export") return this.configExportAll();
    if (type === "config.import") return this.configImportAll(p);
    if (type === "skills.stats") return this.skillsStats(true);
    if (type === "skill.get") return this.readWorkspaceSkill(p);
    if (type === "skill.read") return this.skillRead(p);
    if (type === "workspace.defaultL1Agent.set") return this.setDefaultL1Agent(p);
    if (type === "workspace.taskDirs.get") return this.taskDirsView();
    if (type === "task.archive") return this.archiveTaskUI(p);
    if (type === "task.pause") return this.pauseTask(p);
    if (type === "task.resume") return this.resumeTask(p);
    if (type === "task.gate") return this.applyHumanGate({ ...p, sessionId: body?.sessionId || null });
    if (type === "ask.answer") {
      const result = this.answerAsk(p.messageId, p.answer, body?.sessionId || null);
      const state = this.state(this.currentSessionId);
      return { ...state, result };
    }
    if (type === "task.complete") return this.completeTask(p);
    if (type === "task.terminate") return this.terminateTask({ ...p, actorSession: body?.sessionId || this.currentSessionId || null, actorKind: "ui" });
    if (type === "task.rework") return this.reworkTask(p);
    if (type === "agent.avatar") return this.setAvatar(p);
    if (type === "graph.create") return this.createGraph(p);
    if (type === "graph.publish") {
      const check = this.publishSkillsCheck(p.versionId, "workspace");
      if (!check) return this.publishGraph(p);
      return check.then(() => this.publishGraph(p));
    }
    if (type === "graph.save") return this.saveGraph(p);
    if (type === "graph.newDraft") return this.newDraft(p);
    if (type === "graph.archive") return this.archiveGraph(p);
    if (type === "workflow.instantiate") {
      return (async () => {
        const result = await this.instantiateWorkflow(p.graphId ?? p.globalId, this.currentSessionId);
        this.noteChange();
        return { ...this.state(this.currentSessionId), result };
      })();
    }
    if (type === "agent.instantiate") {
      return (async () => {
        const result = await this.instantiateAgent(p.agentId ?? p.globalId, this.currentSessionId);
        this.noteChange();
        return { ...this.state(this.currentSessionId), result };
      })();
    }
    if (type === "agent.save") return this.setAgent(p);
    if (type === "agent.create") return this.createAgent(p);
    if (type === "agent.delete") return this.deleteAgent(p);
    throw new PilineError("action/unknown", `Unknown action: ${type}`);
  }
  /* ===== task.dir: 只读列出任务工作空间目录树（任务详情抽屉用） =====
     约定：不创建目录、不写文件（不调 ensureTaskDir）；任务不存在或 temp_dir
     为空/目录缺失时返回 entries:[] + reason，不抛 500；任何 path 先经
     assertInsideTaskDir，再经 realpath 校验，符号链接逃逸一律拒绝（4xx）。 */
  taskDirListing(p = {}) {
    const SKIP = /* @__PURE__ */ new Set([".git", "node_modules", ".DS_Store"]);
    const MAX = 500;
    const taskId = String(p.taskId || "").trim();
    const rel = String(p.path ?? "").trim();
    const depthRaw = Number(p.depth);
    const depth = Math.max(1, Math.min(5, Number.isFinite(depthRaw) ? Math.floor(depthRaw) : 3));
    const empty = (reason) => ({ taskId, root: "", rel, entries: [], truncated: false, total: 0, reason });
    const row = taskId ? this.db.prepare("SELECT id,temp_dir FROM tasks WHERE id=?").get(taskId) : null;
    if (!row) return empty("\u4EFB\u52A1\u4E0D\u5B58\u5728\u3002");
    const dir = String(row.temp_dir || "").trim();
    if (!dir || !existsSync(dir)) return empty("\u4EFB\u52A1\u5C1A\u672A\u5206\u914D\u5DE5\u4F5C\u7A7A\u95F4\u76EE\u5F55\uFF0C\u6216\u76EE\u5F55\u4E0D\u5B58\u5728\u3002");
    if (isAbsolute(rel)) throw new PilineError("task.dir/path", "path \u5FC5\u987B\u662F\u4EFB\u52A1\u76EE\u5F55\u5185\u7684\u76F8\u5BF9\u8DEF\u5F84\u3002", 400);
    let target, realBase;
    try {
      target = assertInsideTaskDir(dir, rel);
    } catch {
      throw new PilineError("task.dir/path", "path \u8D8A\u51FA\u4EFB\u52A1\u76EE\u5F55\uFF0C\u5DF2\u62D2\u7EDD\u3002", 400);
    }
    try {
      realBase = realpathSync(dir);
    } catch {
      return empty("\u4EFB\u52A1\u76EE\u5F55\u4E0D\u53EF\u8BBF\u95EE\u3002");
    }
    let realTarget;
    try {
      realTarget = realpathSync(target);
    } catch {
      if (!existsSync(target)) return empty("\u5B50\u8DEF\u5F84\u4E0D\u5B58\u5728\u3002");
      return empty("\u5B50\u8DEF\u5F84\u4E0D\u53EF\u8BBF\u95EE\u3002");
    }
    if (realTarget !== realBase && !realTarget.startsWith(realBase + "/")) {
      throw new PilineError("task.dir/path", "path \u7ECF\u7B26\u53F7\u94FE\u63A5\u8D8A\u51FA\u4EFB\u52A1\u76EE\u5F55\uFF0C\u5DF2\u62D2\u7EDD\u3002", 400);
    }
    if (!statSync(realTarget).isDirectory()) return empty("\u5B50\u8DEF\u5F84\u4E0D\u662F\u76EE\u5F55\u3002");
    let total = 0, truncated = false;
    const walk = (abs, d) => {
      if (truncated) return [];
      let items;
      try {
        items = readdirSync(abs, { withFileTypes: true });
      } catch {
        return [];
      }
      const list = [];
      for (const it of items) {
        if (SKIP.has(it.name)) continue;
        const absPath = join(abs, it.name);
        let st, real;
        try {
          st = statSync(absPath);
          real = realpathSync(absPath);
        } catch {
          continue;
        }
        if (real !== realBase && !real.startsWith(realBase + "/")) continue;
        list.push({
          name: it.name,
          kind: st.isDirectory() ? "dir" : "file",
          size: st.size,
          mtime: new Date(st.mtimeMs).toISOString(),
          absPath
        });
      }
      list.sort((a, b) => a.kind !== b.kind ? a.kind === "dir" ? -1 : 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      const out = [];
      for (const item of list) {
        if (total >= MAX) {
          truncated = true;
          break;
        }
        total++;
        const entry = { name: item.name, kind: item.kind, size: item.size, mtime: item.mtime };
        if (item.kind === "dir" && d < depth) entry.children = walk(item.absPath, d + 1);
        out.push(entry);
      }
      return out;
    };
    const entries = walk(realTarget, 1);
    return { taskId, root: dir, rel, entries, truncated, total };
  }
  /* ===== task.note.get / task.note.set（U2 任务笔记）=====
     合并写入：patch 里值为 null 表示删键，其余覆盖写入；返回写后的完整 note。
     不写 revision、不广播 SSE（本批不做审计事件），仅刷新 updated_at。 */
  taskNoteGet(p = {}) {
    const row = this.db.prepare("SELECT id,note FROM tasks WHERE id=?").get(String(p.taskId || "").trim());
    if (!row) throw new PilineError("task.note/not-found", "\u4EFB\u52A1\u4E0D\u5B58\u5728\u3002", 404);
    return { taskId: row.id, note: parseTaskNote(row.note) };
  }
  taskNoteSet(p = {}) {
    const taskId = String(p.taskId || "").trim();
    validateNotePatch(p.patch);
    const row = this.db.prepare("SELECT id,note FROM tasks WHERE id=?").get(taskId);
    if (!row) throw new PilineError("task.note/not-found", "\u4EFB\u52A1\u4E0D\u5B58\u5728\u3002", 404);
    const current = parseTaskNote(row.note);
    const next = { ...current };
    for (const [k, v] of Object.entries(p.patch)) {
      if (v === null) delete next[k];
      else next[k] = v;
    }
    const total = Buffer.byteLength(JSON.stringify(next), "utf8");
    if (total > 32 * 1024) throw new PilineError("task.note/too-large", `\u4EFB\u52A1\u7B14\u8BB0\u603B\u91CF\u8D85\u8FC7 32KB \u4E0A\u9650\uFF08${total} \u5B57\u8282\uFF09\uFF0C\u8BF7\u7CBE\u7B80\u6216\u6539\u7528\u6587\u4EF6\u3002`, 400);
    if (Object.keys(next).length > 200) throw new PilineError("task.note/too-many", "\u4EFB\u52A1\u7B14\u8BB0\u6700\u591A 200 \u4E2A\u952E\u3002", 400);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET note=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(JSON.stringify(next), taskId);
    });
    return { taskId, note: next };
  }
  /* ===== agentNote：给 Agent 用的任务笔记入口（Tool piline_note 的底座）=====
     action=get 读全部；set 合并写入（值为 null 删键）；delete 按 keys 删。
     Task Note 是同一 Task 内各环节 Agent 共享的单层字符串字典，不带作者/时间元数据
     （D1=A，2026-12-08 Geeson）。校验与落库复用 taskNoteGet/taskNoteSet。 */
  agentNote(sessionId, args = {}) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], args.taskId || null);
    const action = String(args.action || "get");
    if (action === "get") return this.taskNoteGet({ taskId: actor.taskId });
    if (action === "set") {
      const patch = args.patch && typeof args.patch === "object" && !Array.isArray(args.patch) ? args.patch : {};
      if (!Object.keys(patch).length) throw new PilineError("note/patch", "patch \u4E0D\u80FD\u4E3A\u7A7A\uFF1A\u8BF7\u7ED9\u51FA {key: value} \u6216 {key: null}\uFF08\u5220\u952E\uFF09\u3002", 400);
      return this.taskNoteSet({ taskId: actor.taskId, patch });
    }
    if (action === "delete") {
      const keys = Array.isArray(args.keys) ? args.keys.map(String) : [];
      if (!keys.length) throw new PilineError("note/keys", "delete \u9700\u8981 keys \u6570\u7EC4\u3002", 400);
      const patch = {};
      for (const k of keys) patch[k] = null;
      return this.taskNoteSet({ taskId: actor.taskId, patch });
    }
    throw new PilineError("note/action", `action \u53EA\u652F\u6301 get / set / delete\uFF08\u6536\u5230 ${action}\uFF09\u3002`, 400);
  }
  /* ===== file.open（U9 工作空间文件打开）=====
     mode='probe' 只探测通道可用性（dsh 恒可用、system 恒可用；不再探测 VS Code，2026-12-08 Geeson 简化）；
     mode='system' 直接 spawn 系统默认程序。路径必须 realpath 在任务工作区内，
     越权拒绝（沿用 task.dir 的校验思路）。 */
  fileOpen(p = {}) {
    const taskId = String(p.taskId || "").trim();
    const raw = String(p.path ?? "").trim();
    const mode = String(p.mode || "probe");
    const row = taskId ? this.db.prepare("SELECT id,temp_dir FROM tasks WHERE id=?").get(taskId) : null;
    if (!row) throw new PilineError("file.open/not-found", "\u4EFB\u52A1\u4E0D\u5B58\u5728\u3002", 404);
    const dir = String(row.temp_dir || "").trim();
    if (!dir || !existsSync(dir)) throw new PilineError("file.open/dir", "\u4EFB\u52A1\u5C1A\u672A\u5206\u914D\u5DE5\u4F5C\u7A7A\u95F4\u76EE\u5F55\uFF0C\u6216\u76EE\u5F55\u4E0D\u5B58\u5728\u3002", 400);
    if (!raw) throw new PilineError("file.open/path", "\u7F3A\u5C11\u8981\u6253\u5F00\u7684\u8DEF\u5F84\u3002", 400);
    let target, realBase, realTarget;
    if (isAbsolute(raw)) {
      let real;
      try {
        real = realpathSync(raw);
      } catch {
        throw new PilineError("file.open/path", "\u8DEF\u5F84\u4E0D\u5B58\u5728\u3002", 404);
      }
      const realBase0 = (() => {
        try {
          return realpathSync(dir);
        } catch {
          throw new PilineError("file.open/dir", "\u4EFB\u52A1\u76EE\u5F55\u4E0D\u53EF\u8BBF\u95EE\u3002", 400);
        }
      })();
      if (real !== realBase0 && !real.startsWith(realBase0 + "/")) {
        throw new PilineError("file.open/path", "path \u8D8A\u51FA\u4EFB\u52A1\u76EE\u5F55\uFF0C\u5DF2\u62D2\u7EDD\u3002", 400);
      }
      target = real;
      realBase = realBase0;
      realTarget = real;
    } else {
      try {
        target = assertInsideTaskDir(dir, raw);
      } catch {
        throw new PilineError("file.open/path", "path \u8D8A\u51FA\u4EFB\u52A1\u76EE\u5F55\uFF0C\u5DF2\u62D2\u7EDD\u3002", 400);
      }
      try {
        realBase = realpathSync(dir);
      } catch {
        throw new PilineError("file.open/dir", "\u4EFB\u52A1\u76EE\u5F55\u4E0D\u53EF\u8BBF\u95EE\u3002", 400);
      }
      try {
        realTarget = realpathSync(target);
      } catch {
        throw new PilineError("file.open/path", "\u8DEF\u5F84\u4E0D\u5B58\u5728\u3002", 404);
      }
      if (realTarget !== realBase && !realTarget.startsWith(realBase + "/")) {
        throw new PilineError("file.open/path", "path \u7ECF\u7B26\u53F7\u94FE\u63A5\u8D8A\u51FA\u4EFB\u52A1\u76EE\u5F55\uFF0C\u5DF2\u62D2\u7EDD\u3002", 400);
      }
    }
    if (mode === "probe") {
      return { taskId, path: raw, channels: { dsh: true, system: true } };
    }
    if (mode === "system") {
      if (process.platform !== "darwin") throw new PilineError("file.open/unsupported", `\u5F53\u524D\u5E73\u53F0\uFF08${process.platform}\uFF09\u6682\u4E0D\u652F\u6301\u7CFB\u7EDF\u6253\u5F00\u3002`, 400);
      const child = spawn("open", [realTarget], { detached: true, stdio: "ignore" });
      child.unref();
      return { taskId, path: raw, opened: true };
    }
    throw new PilineError("file.open/mode", `mode \u53EA\u652F\u6301 probe / system\uFF08\u6536\u5230 ${mode}\uFF09\u3002`, 400);
  }
  /* Actor attribution (RP R1): human gate operations carry the operator's
     session and actor_kind='human'; agent paths pass actor_kind='agent'.
     Engine writes leave both NULL. */
  /* ===== RP R2: questions and notices to the human =====
     agent_messages is the carrier (kind ask/notify, from agent_instance,
     to human). One write surface (this service), one answer entry point
     (answerAsk) shared by the Tool, the inbox and chat cards. */
  insertAgentMessage(tx, { taskId, nodeId, fromInstanceId, fromSessionId, kind, summary, optionsJson = null, multi = 0, timeoutAt = null, status = null }) {
    const humanAgent = tx.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1").get();
    const toKind = humanAgent ? "human" : "l0";
    const toSession = humanAgent ? null : tx.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L0' ORDER BY bound_at LIMIT 1").get(taskId)?.session_id || "piline";
    const fromKind = fromInstanceId ? "agent_instance" : "l0";
    const id = randomUUID();
    tx.prepare(`INSERT INTO agent_messages
        (id,root_session_id,task_id,node_id,from_kind,from_agent_instance_id,from_session_id,from_agent_id,to_kind,to_agent_instance_id,to_session_id,to_agent_id,kind,summary,options_json,multi,timeout_at,status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      id,
      taskId ? tx.prepare("SELECT root_session_id FROM tasks WHERE id=?").get(taskId)?.root_session_id || "piline" : "piline",
      taskId ?? null,
      nodeId ?? null,
      fromKind,
      fromInstanceId || null,
      fromInstanceId ? null : fromSessionId || "piline",
      null,
      toKind,
      null,
      toKind === "human" ? null : toSession,
      humanAgent?.id || null,
      kind,
      String(summary || "").slice(0, 2e3),
      optionsJson ? JSON.stringify(optionsJson).slice(0, 8e3) : null,
      multi ? 1 : 0,
      timeoutAt,
      status
    );
    return id;
  }
  /* Tool entry (piline_ask_user): persist the pending ask first, then race
     the interactive question against the 24h deadline (PI line env override
     keeps tests fast). */
  async askUser(sessionId, p, exec = null) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    this.requireActorInstance(actor, "ask_user");
    if (Array.isArray(p.questions) && p.questions.length > 1) {
      return this.askMany(actor, p, exec);
    }
    const question = String(p.question || "").trim();
    if (!question) throw new PilineError("ask/question", "question is required.");
    const options = (Array.isArray(p.options) ? p.options : []).map((o) => String(o ?? "").trim().slice(0, 200)).filter(Boolean).slice(0, 8);
    const multi = p.multi === true || p.multi === 1;
    const note = String(p.note || "").trim().slice(0, 1e3);
    const timeoutMs = Number(process.env.PILINE_ASK_TIMEOUT_MS) > 0 ? Number(process.env.PILINE_ASK_TIMEOUT_MS) : 24 * 60 * 60 * 1e3;
    const now = Date.now();
    const messageId = withImmediateTx(this.db, (tx) => this.insertAgentMessage(tx, {
      taskId: actor.taskId,
      nodeId: actor.nodeId,
      fromInstanceId: actor.agentInstanceId || null,
      fromSessionId: actor.sessionId,
      kind: "ask",
      summary: note ? `${question}\uFF08${note}\uFF09` : question,
      optionsJson: options.length ? options : null,
      multi: multi ? 1 : 0,
      timeoutAt: now + timeoutMs,
      status: "pending"
    }));
    this.noteChange();
    const finish = (answer2) => this.answerAsk(messageId, answer2, actor.sessionId);
    const waitInbox = new Promise((resolve) => {
      this.askWaiters.set(messageId, resolve);
    });
    const cleanup = () => {
      this.askWaiters.delete(messageId);
    };
    const answerInDb = () => this.db.prepare("SELECT status,answer FROM agent_messages WHERE id=?").get(messageId) || {};
    const uq = this.runtime?.userQuestions;
    if (!uq?.ask) {
      cleanup();
      return { pending: true, messageId, reason: "\u95EE\u9898\u5DF2\u8FDB\u5165\u5F85\u51B3\u7B56\u6536\u4EF6\u7BB1\uFF0C\u7B54\u6848\u5230\u8FBE\u540E\u4F1A\u4EE5\u6D88\u606F\u63A8\u9001\u7ED9\u4F60\uFF1B\u671F\u95F4\u53EF\u7EE7\u7EED\u505A\u4E0D\u4F9D\u8D56\u7B54\u6848\u7684\u5DE5\u4F5C\u3002" };
    }
    let uqAnswer = null, timedOut = false;
    try {
      const askInput = {
        id: "ask",
        question,
        header: "PiLine \u63D0\u95EE",
        multiSelect: multi
      };
      if (note) askInput.detail = note;
      if (options.length) askInput.options = options.map((o) => ({ label: o }));
      const answerPromise = uq.ask({
        questions: [askInput],
        agent: exec?.agent || null,
        signal: exec?.signal
      });
      const timer = new Promise((resolve) => {
        const t = setTimeout(() => resolve("timeout"), timeoutMs);
        if (typeof t?.unref === "function") t.unref();
      });
      const raced = await Promise.race([answerPromise, timer, waitInbox.then(() => ASK_WAKE)]);
      if (raced === ASK_WAKE) {
        const dbRow = answerInDb();
        cleanup();
        return { ok: true, messageId, answer: dbRow.answer || "", via: "inbox" };
      }
      if (raced === "timeout") {
        const dbRow = answerInDb();
        if (dbRow.status === "answered") {
          cleanup();
          return { ok: true, messageId, answer: dbRow.answer || "" };
        }
        this.expireAsk(messageId);
        return { timeout: true, messageId };
      }
      uqAnswer = raced;
    } catch (error) {
      cleanup();
      return { pending: true, messageId, reason: `\u95EE\u9898\u5DF2\u8FDB\u5165\u5F85\u51B3\u7B56\u6536\u4EF6\u7BB1\uFF0C\u7B54\u6848\u5230\u8FBE\u540E\u4F1A\u4EE5\u6D88\u606F\u63A8\u9001\u7ED9\u4F60\uFF1B\u671F\u95F4\u53EF\u7EE7\u7EED\u505A\u4E0D\u4F9D\u8D56\u7B54\u6848\u7684\u5DE5\u4F5C\u3002\uFF08\u4EA4\u4E92\u63D0\u95EE\u672A\u9001\u8FBE\uFF1A${String(error?.message || error).slice(0, 150)}\uFF09` };
    }
    const picked = uqAnswer?.answers?.[0];
    const selected = Array.isArray(picked?.selected) ? picked.selected : picked?.selected ? [picked.selected] : [];
    const answer = selected.length ? multi ? JSON.stringify(selected) : selected.join("\uFF1B") : String(picked?.text ?? picked?.value ?? "").trim();
    if (answerInDb().status === "answered") {
      const dbRow = answerInDb();
      cleanup();
      return { ok: true, messageId, answer: dbRow.answer || "", via: "inbox" };
    }
    return finish(answer);
  }
  /* 多题追问（A1）：每题在待决策收件箱各占一行（kind=ask），弹窗一次问完；
     弹窗被关掉时各行仍是 pending，可在收件箱逐题补答。答案统一经 answerAsk 落库。 */
  async askMany(actor, p, exec = null) {
    const header = String(p.header || "PiLine \u63D0\u95EE").trim().slice(0, 40) || "PiLine \u63D0\u95EE";
    const qs = p.questions.slice(0, 5).map((q) => ({
      question: String(q?.question || "").trim(),
      options: (Array.isArray(q?.options) ? q.options : []).map((o) => typeof o === "string" ? { label: o, description: "" } : { label: String(o?.label ?? "").trim(), description: String(o?.description || "").trim().slice(0, 200) }).filter((o) => o.label).slice(0, 8),
      multi: q?.multi === true || q?.multi === 1,
      note: String(q?.note || "").trim().slice(0, 1e3)
    }));
    if (qs.some((q) => !q.question)) throw new PilineError("ask/question", "every question needs its question text.");
    const timeoutMs = Number(process.env.PILINE_ASK_TIMEOUT_MS) > 0 ? Number(process.env.PILINE_ASK_TIMEOUT_MS) : 24 * 60 * 60 * 1e3;
    const now = Date.now();
    const ids = withImmediateTx(this.db, (tx) => qs.map((q) => this.insertAgentMessage(tx, {
      taskId: actor.taskId,
      nodeId: actor.nodeId,
      fromInstanceId: actor.agentInstanceId || null,
      fromSessionId: actor.sessionId,
      kind: "ask",
      summary: q.note ? `${q.question}\uFF08${q.note}\uFF09` : q.question,
      optionsJson: q.options.length ? q.options.map((o) => o.label) : null,
      multi: q.multi ? 1 : 0,
      timeoutAt: now + timeoutMs,
      status: "pending"
    })));
    this.noteChange();
    const rowOf = (id) => this.db.prepare("SELECT status,answer FROM agent_messages WHERE id=?").get(id) || {};
    const uq = this.runtime?.userQuestions;
    if (!uq?.ask) {
      return { pending: true, messageIds: ids, reason: "\u95EE\u9898\u5DF2\u8FDB\u5165\u5F85\u51B3\u7B56\u6536\u4EF6\u7BB1\uFF0C\u7B54\u6848\u5230\u8FBE\u540E\u4F1A\u4EE5\u6D88\u606F\u63A8\u9001\u7ED9\u4F60\uFF1B\u671F\u95F4\u53EF\u7EE7\u7EED\u505A\u4E0D\u4F9D\u8D56\u7B54\u6848\u7684\u5DE5\u4F5C\u3002" };
    }
    let raced = null;
    try {
      raced = await Promise.race([
        uq.ask({
          questions: qs.map((q, i) => ({
            id: "q" + i,
            question: q.question,
            header,
            multiSelect: q.multi,
            ...q.note ? { detail: q.note } : {},
            ...q.options.length ? { options: q.options.map((o) => ({ label: o.label, description: o.description || void 0 })) } : {}
          })),
          agent: exec?.agent || null,
          signal: exec?.signal
        }),
        new Promise((resolve) => {
          const t = setTimeout(() => resolve("timeout"), timeoutMs);
          if (typeof t?.unref === "function") t.unref();
        })
      ]);
    } catch (error) {
      return { pending: true, messageIds: ids, reason: `\u95EE\u9898\u5DF2\u8FDB\u5165\u5F85\u51B3\u7B56\u6536\u4EF6\u7BB1\uFF0C\u7B54\u6848\u5230\u8FBE\u540E\u4F1A\u4EE5\u6D88\u606F\u63A8\u9001\u7ED9\u4F60\u3002\uFF08\u4EA4\u4E92\u63D0\u95EE\u672A\u9001\u8FBE\uFF1A${String(error?.message || error).slice(0, 150)}\uFF09` };
    }
    if (raced === "timeout") {
      ids.forEach((id) => {
        if (rowOf(id).status !== "answered") this.expireAsk(id);
      });
      return { timeout: true, messageIds: ids };
    }
    const answers = qs.map((q, i) => {
      const picked = raced?.answers?.find((a) => a && a.id === "q" + i) || raced?.answers?.[i];
      const selected = Array.isArray(picked?.selected) ? picked.selected : picked?.selected ? [picked.selected] : [];
      return selected.length ? q.multi ? JSON.stringify(selected) : selected.join("\uFF1B") : String(picked?.text ?? picked?.value ?? "").trim();
    });
    for (let i = 0; i < ids.length; i++) {
      if (rowOf(ids[i]).status === "answered") continue;
      if (!answers[i]) continue;
      await this.answerAsk(ids[i], answers[i], actor.sessionId);
    }
    return { ok: true, messageIds: ids, answers: ids.map((id) => rowOf(id).answer || "") };
  }
  /* The single answer entry point (Tool / inbox / chat card). Idempotent:
     answering twice is a conflict, never an overwrite. */
  answerAsk(messageId, answer, session = null) {
    const row = this.db.prepare("SELECT * FROM agent_messages WHERE id=?").get(String(messageId));
    if (!row || row.kind !== "ask") throw new PilineError("ask/not-found", "Ask message not found.", 404);
    if (row.status === "answered") throw new PilineError("ask/answered", "This question has already been answered.", 409);
    const text = String(answer ?? "").trim();
    if (!text) throw new PilineError("ask/answer", "answer is required.");
    const wasExpired = row.status === "expired";
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE agent_messages SET status='answered', answer=?, answered_at=CAST(strftime('%s','now') AS INTEGER)*1000, answered_by_session=? WHERE id=?").run(text.slice(0, 2e3), session ? String(session) : null, row.id);
      const shouldPush = row.from_agent_instance_id && (wasExpired || row.status === "pending" && !this.askWaiters.has(row.id));
      if (shouldPush) {
        const fromSession = tx.prepare("SELECT session_id,kind FROM agent_instances WHERE id=?").get(row.from_agent_instance_id);
        if (fromSession?.session_id) {
          enqueueDispatch(tx, {
            taskId: row.task_id,
            nodeId: row.node_id,
            targetSessionId: fromSession.session_id,
            targetRole: fromSession.kind === "L1" ? "L1" : "L2",
            type: "ask.answered",
            payload: { messageId: row.id, question: String(row.summary || "").slice(0, 300), answer: text.slice(0, 500) },
            actorSession: session || null
          });
        }
      }
    });
    const finalAnswer = this.db.prepare("SELECT answer FROM agent_messages WHERE id=?").get(row.id)?.answer || text.slice(0, 2e3);
    const waiter = this.askWaiters.get(row.id);
    if (waiter) {
      this.askWaiters.delete(row.id);
      try {
        waiter({ fromWaiter: true, answer: finalAnswer });
      } catch {
      }
    }
    this.noteChange();
    return { ok: true, messageId: row.id, answer: finalAnswer, late: wasExpired };
  }
  expireAsk(messageId) {
    const row = this.db.prepare("SELECT * FROM agent_messages WHERE id=? AND kind='ask'").get(String(messageId));
    if (!row) throw new PilineError("ask/not-found", "Ask message not found.", 404);
    if (row.status !== "pending") return { expired: row.status === "expired" };
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE agent_messages SET status='expired' WHERE id=?").run(row.id);
      this.notifyUI(tx, { taskId: row.task_id, nodeId: row.node_id, summary: `\u63D0\u95EE\u5DF2\u8D85\u65F6\u672A\u7B54\uFF1A${String(row.summary || "").slice(0, 150)}\uFF08\u6536\u4EF6\u7BB1\u4ECD\u53EF\u8865\u7B54\uFF09` });
    });
    this.noteChange();
    return { expired: true };
  }
  notifyUser(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    this.requireActorInstance(actor, "notify_user");
    const title = String(p.title || "").trim();
    if (!title) throw new PilineError("notify/title", "title is required.");
    const level = String(p.level || "info").trim() || "info";
    if (!["info", "warn"].includes(level)) throw new PilineError("notify/level", "level must be info | warn.");
    const body = String(p.body || "").trim().slice(0, 4e3);
    const id = withImmediateTx(this.db, (tx) => this.insertAgentMessage(tx, {
      taskId: actor.taskId,
      nodeId: actor.nodeId,
      fromInstanceId: actor.agentInstanceId || null,
      fromSessionId: actor.sessionId,
      kind: "notify",
      summary: `[${level}] ${title}`,
      optionsJson: { body, level },
      status: null
    }));
    this.noteChange();
    return { ok: true, messageId: id };
  }
  /* ===== RP R3: consult between node agents (D5: fire-and-return, answer
     pushed later). Consults never touch node/task state. ===== */
  /* The routed agent for a target node = the runner of its latest completed
     attempt (node_runs), resolved to instance + session. */
  consultRoute(tx, targetNodeId) {
    const run = tx.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(targetNodeId);
    if (!run || !run.agent_instance_id) return null;
    const inst = tx.prepare("SELECT * FROM agent_instances WHERE id=?").get(run.agent_instance_id);
    if (!inst) return null;
    return { instance: inst, sessionId: inst.session_id || null, active: inst.status === "active" };
  }
  consult(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    this.requireActorInstance(actor, "consult");
    const targetKey = String(p.targetNodeKey || "").trim();
    if (!targetKey) throw new PilineError("consult/target", "targetNodeKey is required.");
    const question = String(p.question || "").trim();
    if (!question) throw new PilineError("consult/question", "question is required.");
    const note = String(p.note || "").trim().slice(0, 1e3);
    const t = this.taskById(actor.taskId);
    const target = this.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key=?").get(t.id, targetKey);
    if (!target) throw new PilineError("consult/target", `Target node ${targetKey} not found in this task.`, 404);
    const open = this.db.prepare("SELECT id FROM agent_messages WHERE kind='consult' AND from_agent_instance_id=? AND target_node_id=? AND status='pending'").get(actor.agentInstanceId || "", target.id);
    if (open) throw new PilineError("consult/open", "You already have an unanswered consult to this node.", 409);
    const hasOutput = this.db.prepare("SELECT 1 FROM node_runs WHERE node_id=? AND status='completed' LIMIT 1").get(target.id);
    if (!hasOutput) throw new PilineError("consult/no-output", `Target node ${targetKey} has no completed attempt to consult.`, 409);
    const messageId = withImmediateTx(this.db, (tx) => {
      const route = this.consultRoute(tx, target.id);
      if (!route || !route.sessionId || !route.active) {
        const humanAgent = tx.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1").get();
        const id2 = randomUUID();
        tx.prepare(`INSERT INTO agent_messages
            (id,root_session_id,task_id,node_id,from_kind,from_agent_instance_id,from_session_id,from_agent_id,to_kind,to_agent_instance_id,to_agent_id,kind,summary,target_node_id,status)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          id2,
          t.root_session_id || "piline",
          t.id,
          actor.nodeId || null,
          "agent_instance",
          actor.agentInstanceId || null,
          null,
          null,
          humanAgent ? "human" : "l0",
          null,
          humanAgent?.id || null,
          "consult",
          (note ? `${question}\uFF08${note}\uFF09` : question).slice(0, 2e3),
          target.id,
          "unroutable"
        );
        return id2;
      }
      const id = randomUUID();
      tx.prepare(`INSERT INTO agent_messages
          (id,root_session_id,task_id,node_id,from_kind,from_agent_instance_id,from_session_id,from_agent_id,to_kind,to_agent_instance_id,to_agent_id,kind,summary,target_node_id,target_session_id,status)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        id,
        t.root_session_id || "piline",
        t.id,
        actor.nodeId || null,
        "agent_instance",
        actor.agentInstanceId || null,
        null,
        null,
        "agent_instance",
        route.instance.id,
        null,
        "consult",
        (note ? `${question}\uFF08${note}\uFF09` : question).slice(0, 2e3),
        target.id,
        route.sessionId,
        "pending"
      );
      enqueueDispatch(tx, {
        taskId: t.id,
        nodeId: target.id,
        targetSessionId: route.sessionId,
        targetRole: route.instance.id === t.l1_agent_instance_id ? "L1" : "L2",
        type: "consult.incoming",
        payload: { messageId: id, question: question.slice(0, 500), fromNodeName: this.db.prepare("SELECT name FROM nodes WHERE id=?").get(actor.nodeId || "")?.name || "", targetNodeName: target.name }
      });
      return id;
    });
    const row = this.db.prepare("SELECT status FROM agent_messages WHERE id=?").get(messageId);
    if (row?.status === "unroutable") {
      withImmediateTx(this.db, (tx) => {
        const l1 = this.l1SessionOf(t.id);
        if (l1) enqueueDispatch(tx, {
          taskId: t.id,
          nodeId: target.id,
          targetSessionId: l1,
          targetRole: "L1",
          type: "node.needsInstance",
          payload: { messageId, targetNodeName: target.name, reason: "consult-unroutable" },
          actorSession: actor.sessionId
        });
      });
    }
    this.noteChange();
    return { messageId, status: row?.status || "pending" };
  }
  consultReply(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const row = this.db.prepare("SELECT * FROM agent_messages WHERE id=? AND kind='consult'").get(String(p.messageId || ""));
    if (!row) throw new PilineError("consult/not-found", "Consult message not found.", 404);
    if (row.status === "replied") throw new PilineError("consult/replied", "This consult has already been replied to.", 409);
    const routed = actor.sessionId === row.target_session_id || actor.nodeId && actor.nodeId === row.target_node_id;
    if (!routed) throw new PilineError("consult/not-routed", "Only the routed session may reply to this consult.", 403);
    const reply = String(p.reply || "").trim();
    if (!reply) throw new PilineError("consult/reply", "reply is required.");
    const asker = row.from_agent_instance_id ? this.db.prepare("SELECT * FROM agent_instances WHERE id=?").get(row.from_agent_instance_id) : null;
    const askerSession = asker;
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE agent_messages SET status='replied', reply_text=?, replied_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(reply.slice(0, 4e3), row.id);
      const replier = actor.agentInstanceId || null;
      const target = row.target_node_id ? tx.prepare("SELECT name FROM nodes WHERE id=?").get(row.target_node_id) : null;
      tx.prepare(`INSERT INTO agent_messages
          (id,root_session_id,task_id,node_id,from_kind,from_agent_instance_id,from_session_id,from_agent_id,to_kind,to_agent_instance_id,to_agent_id,kind,summary,reply_to_message_id,target_node_id,target_session_id,status)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        randomUUID(),
        row.root_session_id,
        row.task_id,
        row.node_id,
        replier ? "agent_instance" : "l0",
        replier,
        replier ? null : actor.sessionId,
        null,
        asker ? "agent_instance" : "l0",
        asker?.id || null,
        null,
        "consult_reply",
        reply.slice(0, 2e3),
        row.id,
        row.target_node_id,
        row.target_session_id,
        "replied"
      );
      if (askerSession?.session_id) {
        enqueueDispatch(tx, {
          taskId: row.task_id,
          nodeId: row.target_node_id,
          targetSessionId: askerSession.session_id,
          targetRole: asker?.id === tx.prepare("SELECT l1_agent_instance_id FROM tasks WHERE id=?").get(row.task_id)?.l1_agent_instance_id ? "L1" : "L2",
          type: "consult.answered",
          payload: { messageId: row.id, question: String(row.summary || "").slice(0, 300), reply: reply.slice(0, 500), targetNodeName: target?.name || "" },
          actorSession: actor.sessionId
        });
      }
    });
    this.noteChange();
    return { ok: true, messageId: row.id, status: "replied" };
  }
  /* Read-only: consults this caller asked or received, with reply state. */
  consultGet(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const me = actor.agentInstanceId || "";
    const rows = this.db.prepare(`SELECT m.id,m.task_id taskId,m.summary question,m.status,m.created_at createdAt,
        m.reply_text replyText,m.replied_at repliedAt,m.target_session_id targetSessionId,
        fn.name fromNodeName,tn.name targetNodeName,
        r.id replyId,r.summary reply,r.replied_at replyAt
      FROM agent_messages m
      LEFT JOIN nodes fn ON fn.id=m.node_id
      LEFT JOIN nodes tn ON tn.id=m.target_node_id
      LEFT JOIN agent_messages r ON r.reply_to_message_id=m.id AND r.kind='consult_reply'
      WHERE m.kind='consult' AND (m.from_agent_instance_id=? OR m.target_session_id=?)
        ${p.messageId ? "AND m.id=?" : ""}
      ORDER BY m.created_at DESC LIMIT 50`).all(...p.messageId ? [me, actor.sessionId, String(p.messageId)] : [me, actor.sessionId]);
    return { consults: rows };
  }
  /* N1: agent_messages rows written as from_kind='agent_instance' need the
     caller's instance id; without it the DB CHECK would blow up raw. Bind the
     L2 (piline_agent_bind) before asking/notifying. */
  requireActorInstance(actor, tool) {
    if (!actor.agentInstanceId) {
      throw new PilineError("actor/no-instance", `${tool}: \u672C\u4F1A\u8BDD\u672A\u7ED1\u5B9A Agent \u5B9E\u4F8B\uFF1B\u8BF7\u5148\u7531 L1 \u8C03\u7528 piline_agent_bind \u7ED1\u5B9A\u540E\u518D\u4F7F\u7528\u3002`, 409);
    }
  }
  /* E2E-2: messages aimed at the human/L0 never go through sendMessage (a
     root session cannot message itself - those dispatches would die as dead
     noise). Write an escalate notice the UI can render instead. */
  notifyUI(tx, { taskId, nodeId = null, summary }) {
    this.insertAgentMessage(tx, {
      taskId,
      nodeId,
      fromInstanceId: null,
      fromSessionId: "engine",
      kind: "escalate",
      summary: String(summary || "").slice(0, 2e3),
      status: null
    });
  }
  /* RP R2 / §9.3: how many live agents a termination would have to notify. */
  runningAgentCount(taskId) {
    return this.db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND status='active' AND session_id IS NOT NULL").get(String(taskId))?.n || 0;
  }
  /* 2026-12-09 返修：node:sqlite 拒绝把 undefined 绑定为参数——taskId 缺省时
     原实现直接把 undefined 传进 run()，导致 workspace.prompt.save 这类
     无任务事件整笔失败。所有可空列一律 `?? null` 兜底，杜绝 undefined 进绑定。
     subject：显式传 'workspace' 表示工作区级事件（v15 CHECK 支持）；
     缺省按 nodeId 推导（node→'node'，否则 'task'）。 */
  event(tx, { taskId, nodeId, type, note = "", from = null, to = null, actorSession = null, actorKind = null, subject = null } = {}) {
    tx.prepare("INSERT INTO events (id,task_id,node_id,subject_kind,type,from_status,to_status,note,actor_session,actor_kind) VALUES (?,?,?,?,?,?,?,?,?,?)").run(
      randomUUID(),
      taskId ?? null,
      nodeId ?? null,
      String(subject || (nodeId ? "node" : "task")),
      String(type),
      from ?? null,
      to ?? null,
      String(note ?? ""),
      actorSession ? String(actorSession) : null,
      actorKind ? String(actorKind) : null
    );
  }
  createTask(p) {
    this.createTaskRow(p);
    return this.state(this.currentSessionId);
  }
  /* Shared insert used by the panel action and by piline_run; returns the row. */
  createTaskRow(p) {
    const db = this.db;
    let graphId = p.graphId;
    const title = String(p.title || "").trim();
    if (!graphId || !title) throw new PilineError("task/invalid", "Graph and title are required.");
    this.assertWorkspaceGraphId(graphId);
    if (!db.prepare("SELECT 1 FROM graphs WHERE id=?").get(graphId)) {
      try {
        this.ensureGlobal();
      } catch {
      }
      if (this.global?.prepare("SELECT 1 FROM global_graphs WHERE id=? AND archived_at IS NULL").get(graphId)) {
        this.templateGuardError("graph", graphId);
      }
    }
    const version = db.prepare(`SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1`).get(graphId);
    if (!version) throw new PilineError("graph/unpublished", "Publish a workflow version before creating a task.");
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(graphId);
    const priority = normalizePriority(p.priority);
    const cycle = normalizeCycle(p.cycle);
    const module = normalizeModule(p.module);
    const description = normalizeDescription(p.description);
    if (!description.trim()) {
      throw new PilineError("task/invalid", "description is required: \u5B83\u4F1A\u4F5C\u4E3A\u4EFB\u52A1\u6B63\u6587\u5199\u8FDB L1/L2 \u6D3E\u5DE5 prompt\u3002");
    }
    const taskId = randomUUID();
    return withImmediateTx(db, (tx) => {
      const l1AgentId = tx.prepare("SELECT id FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(version.default_l1_agent_id) ? version.default_l1_agent_id : this.firstAvailableAgent(tx);
      const meta = tx.prepare("SELECT next_task_seq FROM workspace_meta WHERE id=1").get();
      const seq = meta.next_task_seq;
      tx.prepare("UPDATE workspace_meta SET next_task_seq=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1").run(seq + 1);
      const displayId = `T${String(seq).padStart(3, "0")}`;
      tx.prepare(`INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,description,l1_agent_id,priority,cycle,module)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(taskId, this.workspaceId, displayId, "piline", g.id, version.id, title, description, l1AgentId, priority, cycle, module);
      const dir = ensureTaskDir(this.workspaceObj.path, { id: taskId, display_id: displayId, title, graph_version_id: version.id, temp_dir: null });
      tx.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(dir, taskId);
      const rootSession = `piline:${taskId}`;
      const l1Agent = tx.prepare("SELECT * FROM agents WHERE id=?").get(l1AgentId);
      const l1InstanceId = randomUUID();
      tx.prepare(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status)
        VALUES (?,?,?,?,?, 'L1', 1, 1, 0, ?, ?, 'root', 'active')`).run(
        l1InstanceId,
        this.workspaceId,
        rootSession,
        taskId,
        l1AgentId,
        instanceHandleOf(displayId, instanceRoleToken(l1Agent)),
        l1DisplayName(displayId, title)
      );
      tx.prepare("UPDATE tasks SET l1_agent_instance_id=? WHERE id=?").run(l1InstanceId, taskId);
      const l2ByAgent = /* @__PURE__ */ new Map();
      const l2Instance = (agentId) => {
        if (!agentId || agentId === l1AgentId) return l1InstanceId;
        if (l2ByAgent.has(agentId)) return l2ByAgent.get(agentId);
        const a = tx.prepare("SELECT * FROM agents WHERE id=?").get(agentId);
        if (!a || a.kind !== "agent") return l1InstanceId;
        const id = randomUUID();
        const a0 = a;
        const handle = instanceHandleOf(displayId, instanceRoleToken(a0));
        tx.prepare(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,parent_agent_instance_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status)
          VALUES (?,?,?,?,?,?, 'L2', 0, 2, 1, ?, ?, ?, 'active')`).run(
          id,
          this.workspaceId,
          rootSession,
          taskId,
          agentId,
          l1InstanceId,
          handle,
          a0.display_name || a0.name,
          `root/${handle}`
        );
        l2ByAgent.set(agentId, id);
        return id;
      };
      const nodes = tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(version.id);
      const assign = new Map(tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(version.id).map((a) => [a.node_key, a]));
      const ids = /* @__PURE__ */ new Map();
      let normal = 0;
      for (const n of nodes) {
        const id = randomUUID();
        ids.set(n.key, id);
        const display = n.node_role === "start" ? "S" : n.node_role === "end" ? "E" : String(++normal);
        const a = assign.get(n.key);
        let agentId = null;
        if (n.node_role === "normal") {
          if (!a) throw new PilineError("graph/assignment", `Node ${n.key} has no assignment.`);
          agentId = a.assignee_kind === "l1_owner" ? l1AgentId : a.agent_id;
        }
        const instanceId = agentId ? l2Instance(agentId) : null;
        tx.prepare(`INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,assignee_agent_instance_id,prompt,skills_json,layout_x,layout_y)
          VALUES (?,?,?,?,?,?,?, 'not_started', 0, ?,?,?,?,?,?)`).run(id, taskId, display, n.key, n.name, n.kind, n.node_role, agentId, instanceId, n.prompt, n.skills_json || "[]", n.layout_x, n.layout_y);
      }
      for (const e of tx.prepare("SELECT * FROM graph_edges WHERE graph_version_id=?").all(version.id)) {
        tx.prepare(`INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), taskId, ids.get(e.from_key), ids.get(e.to_key), e.kind, e.guard_json, e.max_iterations, e.label);
      }
      this.event(tx, { taskId, type: "task.create", note: `\u4ECE ${g.name} \u521B\u5EFA` });
      return tx.prepare("SELECT * FROM tasks WHERE id=?").get(taskId);
    });
  }
  startTask(p) {
    const db = this.db;
    const t = db.prepare("SELECT * FROM tasks WHERE id=?").get(p.taskId);
    if (!t) throw new PilineError("task/not-found", "Task not found.", 404);
    return withImmediateTx(db, (tx) => {
      if (t.status === "not_started") tx.prepare("UPDATE tasks SET status='running', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      const start = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(t.id);
      if (start && start.status !== "completed") {
        tx.prepare("UPDATE nodes SET is_ready=1, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='not_started'").run(start.id);
      }
      const ready = start ? [tx.prepare("SELECT * FROM nodes WHERE id=?").get(start.id)] : [];
      this.dispatchForTargets(tx, { ...t, status: "running" }, ready, { completedNode: null });
      this.event(tx, { taskId: t.id, nodeId: start?.id, type: "task.start", note: "\u5F00\u59CB\u63A8\u8FDB" });
      return this.state(this.currentSessionId);
    });
  }
  completeTask(p) {
    const db = this.db;
    const t = db.prepare("SELECT * FROM tasks WHERE id=?").get(p.taskId);
    const n = db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, p.taskId);
    if (!t || !n) throw new PilineError("node/not-found", "Task or node not found.", 404);
    return withImmediateTx(db, (tx) => {
      const finishingEnd = n.node_role === "end";
      tx.prepare("UPDATE nodes SET status='completed', is_ready=0, blocked_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
      tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(n.id);
      this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.complete", from: n.status, to: "completed", actorSession: p.actorSession ?? null, actorKind: p.actorKind ?? null });
      const outs = tx.prepare("SELECT e.to_node_id toId, n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(t.id, n.id);
      const advanced = [];
      for (const target of outs) {
        const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(t.id, target.id);
        if (incoming.every((x) => x.status === "completed")) {
          advanced.push(target);
          if (target.node_role === "end") {
            tx.prepare("UPDATE nodes SET is_ready=1, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='not_started'").run(target.id);
          } else if (target.kind === "human") {
            tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='not_started'").run(target.id);
          } else {
            tx.prepare("UPDATE nodes SET is_ready=1 WHERE id=? AND status='not_started'").run(target.id);
          }
        }
      }
      const fresh = tx.prepare("SELECT * FROM tasks WHERE id=?").get(t.id);
      if (finishingEnd) {
        tx.prepare("UPDATE tasks SET status='completed', outcome=?, completed_end_node_id=?, closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.outcome || "success", n.id, t.id);
        tx.prepare("UPDATE agent_instances SET status='closed', closed_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE task_id=? AND status='active'").run(t.id);
        this.event(tx, { taskId: t.id, nodeId: n.id, type: "task.complete", note: "\u6536\u5C3E\u8282\u70B9\u7531\u4EFB\u52A1\u8D1F\u8D23\u4EBA\u5B8C\u6210" });
        this.dispatchForTargets(tx, fresh, [], { completedNode: n, evidence: p.evidence || "" });
        return this.state(this.currentSessionId);
      }
      this.dispatchForTargets(tx, fresh, advanced, { completedNode: n, evidence: p.evidence || "" });
      tx.prepare("UPDATE tasks SET updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      return this.state(this.currentSessionId);
    });
  }
  terminateTask(p) {
    const db = this.db;
    const t = db.prepare("SELECT * FROM tasks WHERE id=?").get(p.taskId);
    if (!t) throw new PilineError("task/not-found", "Task not found.", 404);
    const actorSession = p.actorSession || this.currentSessionId || null;
    const actorKind = p.actorKind || null;
    const wasOpen = !["completed", "terminated"].includes(t.status);
    let sessionsToStop = [];
    const nextState = withImmediateTx(db, (tx) => {
      tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', status_reason=NULL, closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      tx.prepare("UPDATE nodes SET is_ready=0 WHERE task_id=? AND status NOT IN ('completed')").run(t.id);
      tx.prepare("UPDATE nodes SET status='not_started', blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(t.id);
      tx.prepare("DELETE FROM node_leases WHERE node_id IN (SELECT id FROM nodes WHERE task_id=?)").run(t.id);
      const liveInstances = tx.prepare("SELECT id,kind,session_id FROM agent_instances WHERE task_id=? AND status='active' AND session_id IS NOT NULL").all(t.id);
      sessionsToStop = liveInstances.map((inst) => String(inst.session_id)).filter(Boolean);
      tx.prepare("UPDATE agent_instances SET status='closed' WHERE task_id=? AND status='active'").run(t.id);
      tx.prepare("UPDATE dispatches SET state='dead', last_error='task terminated', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE task_id=? AND state='pending'").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.terminate", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.terminate", note: "\u624B\u52A8\u7EC8\u6B62", actorSession, actorKind });
      if (wasOpen) {
        for (const inst of liveInstances) {
          enqueueDispatch(tx, {
            taskId: t.id,
            targetSessionId: inst.session_id,
            targetRole: inst.kind === "L1" ? "L1" : "L2",
            type: "task.terminated",
            payload: { taskTitle: t.title, terminatedBy: actorKind === "human" ? "user" : actorKind || "engine" },
            actorSession
          });
        }
      }
      return this.state(this.currentSessionId);
    });
    const interrupt = this.runtime?.subagents?.interrupt;
    if (interrupt && sessionsToStop.length) {
      for (const sid of sessionsToStop) {
        try {
          interrupt(sid, { kind: "user" });
        } catch {
        }
      }
    }
    return nextState;
  }
  reworkTask(p) {
    return this.applyRework({ taskId: p.taskId, targetNodeId: p.nodeId, reason: String(p.reason || p.note || "\u663E\u5F0F\u8FD4\u5DE5").slice(0, 500), by: "engine", actorSession: this.currentSessionId || null, actorKind: "ui" });
  }
  setAvatar(p) {
    const db = this.db;
    const a = db.prepare("SELECT * FROM agents WHERE id=?").get(p.agentId);
    if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
    const seed = String(p.seed || "").trim();
    if (!seed) throw new PilineError("agent/seed", "Seed is required.");
    db.prepare("UPDATE agents SET avatar_seed=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(seed, a.id);
    this.syncConfig("agent.avatar", () => this.syncAgentFile(a.id));
    return this.state(this.currentSessionId);
  }
  /* Workflow archive (soft delete, spec §8.3.1): archived_at is set, rows are
     never removed. Referenced-task count is informational — archiving stays
     legal because tasks pin their own local version snapshot. Hidden global
     clones (clone:graph:*) are engine-internal and refused. */
  archiveGraph(p) {
    const db = this.db;
    if (String(p.graphId || "").startsWith("clone:")) throw new PilineError("graph/shared", "Shared workflow snapshots are read-only; copy the global workflow into the workspace first.", 409);
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(String(p.graphId || ""));
    if (!g) throw new PilineError("graph/not-found", "Workflow not found.", 404);
    if (!p.confirm) return { confirmationNeeded: true, message: `\u5C06\u5F52\u6863\u5DE5\u4F5C\u6D41 ${g.name}\uFF1B\u8BF7\u786E\u8BA4\u540E\u5E26 confirm:true \u91CD\u8BD5\u3002` };
    const referencedTasks = db.prepare("SELECT count(*) n FROM tasks WHERE graph_id=?").get(g.id).n;
    db.prepare("UPDATE graphs SET archived_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(g.id);
    this.syncConfig("graph.archive", () => this.removeGraphFileByKey(g.key));
    this.noteChange();
    return { archived: g.id, referencedTasks, onlyArchive: referencedTasks > 0, state: this.state(this.currentSessionId) };
  }
  deleteAgent(p) {
    const db = this.db;
    const a = db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL").get(String(p.agentId || ""));
    if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
    if (String(a.id).startsWith("clone:") || String(a.id).startsWith("shared:")) throw new PilineError("agent/shared", "Shared agents are read-only; copy them into the workspace first.", 409);
    if (!p.confirm) return { confirmationNeeded: true, message: `\u5C06\u8F6F\u5220 Agent ${a.name}\uFF1B\u8BF7\u786E\u8BA4\u540E\u5E26 confirm:true \u91CD\u8BD5\u3002` };
    const refs = db.prepare("SELECT (SELECT count(*) FROM graph_versions WHERE default_l1_agent_id=?)+(SELECT count(*) FROM tasks WHERE l1_agent_id=?)+(SELECT count(*) FROM node_assignments WHERE agent_id=?) n").get(a.id, a.id, a.id).n;
    if (refs) throw new PilineError("agent/in-use", `\u88AB ${refs} \u5904\u5F15\u7528\uFF08\u7248\u672C\u9ED8\u8BA4 L1/Task/\u8282\u70B9\u6307\u6D3E\uFF09\uFF0C\u7981\u6B62\u5220\u9664\u3002`, 409);
    db.prepare("UPDATE agents SET deleted_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(a.id);
    this.syncConfig("agent.delete", () => this.removeAgentFileByName(a.name));
    return this.state(this.currentSessionId);
  }
  setAgent(p) {
    const db = this.db;
    const a = db.prepare("SELECT * FROM agents WHERE id=?").get(p.agentId);
    if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
    if (String(a.id).startsWith("clone:")) throw new PilineError("agent/shared", "Shared agents are read-only; copy them into the workspace first.", 409);
    const name = String(p.name || a.name).trim();
    if (!name) throw new PilineError("agent/name", "Agent name is required.");
    const owned = p.ownedSkills !== void 0 ? this.validateWorkspaceOwnedSkills(p.ownedSkills, `Agent ${name}`) : null;
    const ownedJson = owned ? JSON.stringify(compactOwnedSkills(owned)) : null;
    const models = a.kind === "human" ? [] : Array.isArray(p.models) ? sanitizeModels(p.models) : p.model !== void 0 ? sanitizeModels([p.model]) : agentModels(a);
    db.prepare(`UPDATE agents SET name=?,display_name=?,role=?,model=?,models_json=?,avatar_color=?,avatar_seed=?,base_prompt=?,owned_skills_json=COALESCE(?,owned_skills_json),updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(name, p.displayName || name, p.role ?? a.role, models[0] || "", JSON.stringify(models), p.avatarColor || a.avatar_color, p.avatarSeed || a.avatar_seed, p.basePrompt ?? a.base_prompt, ownedJson, a.id);
    if (Array.isArray(p.skills) || owned) {
      const keys = new Set((Array.isArray(p.skills) ? p.skills : db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=?").all(a.id).map((row) => row.skill_key)).map((key) => String(key || "").trim()).filter(Boolean));
      for (const ownedName of ownedSkillNames(ownedJson ?? a.owned_skills_json)) keys.add(ownedName);
      db.prepare("DELETE FROM agent_skills WHERE agent_id=?").run(a.id);
      for (const key of keys) db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), a.id, key);
    }
    this.syncConfig("agent.save", () => this.syncAgentFile(a.id, a.name));
    return this.state(this.currentSessionId);
  }
  newDraft(p) {
    const db = this.db;
    const gid = p.graphId;
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(gid);
    if (!g) throw new PilineError("graph/not-found", "Workflow not found.", 404);
    const current = db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(gid);
    if (!current) throw new PilineError("version/not-found", "No workflow version.");
    if (current.status === "draft") return this.state(this.currentSessionId);
    const state = withImmediateTx(db, (tx) => {
      const id = randomUUID();
      const version = current.version + 1;
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,based_on_version_id,default_l1_agent_id)
        VALUES (?,?,?, 'draft', ?, ?)`).run(id, gid, version, current.id, current.default_l1_agent_id);
      for (const n of tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(current.id)) {
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          randomUUID(),
          id,
          n.key,
          n.name,
          n.kind,
          n.node_role,
          n.layout_x,
          n.layout_y,
          n.prompt,
          n.outcome,
          n.config_json,
          nodeListJson(n.skills_json),
          nodeListJson(n.models_json),
          n.owned_skills_json || "[]",
          n.sort_order || 0
        );
      }
      for (const a of tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), id, a.node_key, a.node_kind, a.assignee_kind, a.agent_id, a.agent_snapshot_json);
      }
      for (const e of tx.prepare("SELECT * FROM graph_edges WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), id, e.from_key, e.to_key, e.kind, e.guard_json, e.max_iterations, e.label);
      }
      return this.state(this.currentSessionId);
    });
    this.syncConfig("graph.newDraft", () => this.syncGraphFile(gid));
    return state;
  }
  createAgent(p) {
    const name = String(p.name || "").trim();
    if (!name) throw new PilineError("agent/name", "Agent name is required.");
    const kind = p.kind === "human" ? "human" : "agent";
    const models = kind === "human" ? [] : sanitizeModels(p.models ?? (p.model ? [p.model] : []));
    const owned = this.validateWorkspaceOwnedSkills(p.ownedSkills, `Agent ${name}`);
    const agentId = randomUUID();
    this.db.prepare(`INSERT INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model,models_json,owned_skills_json)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(agentId, this.workspaceId, kind, name, p.displayName || name, p.role || "", p.avatarColor || "#64748b", p.avatarSeed || name, p.basePrompt || "", models[0] || "", JSON.stringify(models), JSON.stringify(compactOwnedSkills(owned)));
    const keys = /* @__PURE__ */ new Set([...(Array.isArray(p.skills) ? p.skills : []).map((key) => String(key || "").trim()).filter(Boolean), ...owned.map((skill) => skill.name)]);
    for (const key of keys) this.db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), agentId, key);
    this.syncConfig("agent.create", () => this.syncAgentFile(agentId));
    return this.state(this.currentSessionId);
  }
  createGraph(p) {
    const name = String(p.name || "").trim();
    if (!name) throw new PilineError("graph/name", "Workflow name is required.");
    const db = this.db;
    const key = `graph-${Date.now().toString(36)}`;
    let graphId = null;
    const state = withImmediateTx(db, (tx) => {
      tx.prepare("INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)").run(randomUUID(), this.workspaceId, key, name, p.description || "");
      const g = tx.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key=?").get(this.workspaceId, key);
      graphId = g.id;
      const v = randomUUID();
      const defaultL1 = this.resolveCreateGraphDefaultL1(tx, p);
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`).run(v, g.id, 1, "draft", defaultL1);
      tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,sort_order) VALUES (?,?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "start", "\u5F00\u59CB", "marker", "start", 180, 0, 0);
      tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,sort_order) VALUES (?,?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "end", "\u5B8C\u6210", "marker", "end", 180, 272, 1);
      return this.state(this.currentSessionId);
    });
    this.syncConfig("graph.create", () => this.syncGraphFile(graphId));
    return state;
  }
  saveGraph(p) {
    const db = this.db;
    const v = db.prepare("SELECT * FROM graph_versions WHERE id=?").get(p.versionId);
    if (!v) throw new PilineError("version/not-found", "Version not found.", 404);
    if (v.status !== "draft") throw new PilineError("version/published", "Published versions are immutable; create a new draft.");
    let state;
    const storedNodes = () => db.prepare(`SELECT n.key,n.name,n.kind,n.node_role,n.layout_x,n.layout_y,n.prompt,n.outcome,n.config_json,n.skills_json,n.models_json,n.owned_skills_json,
        a.assignee_kind,a.agent_id FROM graph_nodes n
        LEFT JOIN node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
        WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(v.id).map((n) => ({
      key: n.key,
      name: n.name,
      kind: n.kind,
      nodeRole: n.node_role,
      x: n.layout_x,
      y: n.layout_y,
      prompt: n.prompt || "",
      outcome: n.outcome ?? void 0,
      configJson: n.config_json || "{}",
      skills: sanitizeNodeList(n.skills_json),
      models: sanitizeNodeList(n.models_json),
      ownedSkills: parseOwnedSkills(n.owned_skills_json),
      assigneeKind: n.assignee_kind ?? void 0,
      agentId: n.agent_id ?? void 0
    }));
    const storedEdges = () => db.prepare("SELECT from_key,to_key,kind,guard_json,max_iterations,label FROM graph_edges WHERE graph_version_id=?").all(v.id).map((e) => ({ fromKey: e.from_key, toKey: e.to_key, kind: e.kind, guardJson: e.guard_json ?? void 0, maxIterations: e.max_iterations ?? void 0, label: e.label || "" }));
    const nodes = Array.isArray(p.nodes) ? p.nodes : storedNodes();
    const edges = Array.isArray(p.edges) ? p.edges : storedEdges();
    if (nodes.filter((n) => n.nodeRole === "start").length !== 1 || nodes.filter((n) => n.nodeRole === "end").length !== 1) throw new PilineError("graph/endpoints", "Exactly one Start and one End are required.");
    const keys = /* @__PURE__ */ new Set();
    const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
    const ownedByKey = /* @__PURE__ */ new Map();
    for (const n of nodes) {
      if (!n.key || !keyRe.test(String(n.key)) || keys.has(n.key)) throw new PilineError("graph/key", "Node keys must be unique 1-64 safe characters.");
      keys.add(n.key);
      if (n.nodeRole === "normal" && !["agent", "human", "collab"].includes(n.kind)) throw new PilineError("graph/kind", "Normal nodes must be agent, human or collab.");
      if (n.ownedSkills !== void 0) ownedByKey.set(n.key, this.validateWorkspaceOwnedSkills(n.ownedSkills, `\u8282\u70B9 ${n.key}`));
    }
    for (const e of edges) {
      if (!keyRe.test(String(e.fromKey)) || !keyRe.test(String(e.toKey)) || !keys.has(e.fromKey) || !keys.has(e.toKey) || e.fromKey === e.toKey) throw new PilineError("graph/edge", "Edge endpoints must be distinct safe existing nodes.");
    }
    const edgeSigs = /* @__PURE__ */ new Set();
    for (const e of edges) {
      const sig = `${e.fromKey}>${e.toKey}>${e.kind || "flow"}`;
      if (edgeSigs.has(sig)) throw new PilineError("graph/edge", "Duplicate edges are not allowed.");
      edgeSigs.add(sig);
    }
    state = withImmediateTx(db, (tx) => {
      tx.prepare("DELETE FROM graph_edges WHERE graph_version_id=?").run(v.id);
      tx.prepare("DELETE FROM node_assignments WHERE graph_version_id=?").run(v.id);
      tx.prepare("DELETE FROM graph_nodes WHERE graph_version_id=?").run(v.id);
      for (const [i, n] of nodes.entries()) {
        const role = n.nodeRole || "normal";
        const kind = role === "normal" ? n.kind : "marker";
        const ownedSkills = ownedByKey.get(n.key) || [];
        const nodeSkills2 = [.../* @__PURE__ */ new Set([...Array.isArray(n.skills) ? n.skills : [], ...ownedSkills.map((skill) => skill.name)])];
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          randomUUID(),
          v.id,
          n.key,
          n.name || n.key,
          kind,
          role,
          Number(n.x) || 0,
          Number(n.y) || 0,
          n.prompt || "",
          n.outcome || null,
          n.configJson || "{}",
          nodeListJson(nodeSkills2),
          nodeListJson(n.models),
          JSON.stringify(compactOwnedSkills(ownedSkills)),
          i
        );
        if (role === "normal") {
          const assigneeKind = n.assigneeKind || (kind === "human" ? "human" : "agent");
          let agentId = assigneeKind === "l1_owner" ? null : n.agentId || null;
          if (assigneeKind !== "l1_owner" && agentId) agentId = this.assertWorkspaceAgentId(agentId);
          if (assigneeKind !== "l1_owner" && !agentId) throw new PilineError("graph/assignment", `Node ${n.key} needs an agent.`);
          let agent = null;
          if (agentId) {
            agent = tx.prepare("SELECT kind,name FROM agents WHERE id=?").get(agentId);
            const wantAgentKind = kind === "human" ? "human" : "agent";
            if (!agent || agent.kind !== wantAgentKind) throw new PilineError("graph/assignment", `Node ${n.key} needs a matching ${wantAgentKind} assignee.`);
          }
          tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
            VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, kind, assigneeKind, agentId, agent ? JSON.stringify({ name: agent.name }) : "{}");
        }
      }
      for (const e of edges) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
      }
      if (p.name || p.description !== void 0) {
        tx.prepare("UPDATE graphs SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(p.name || null, p.description ?? null, v.graph_id);
      }
      if (p.defaultL1AgentId) {
        const defaultId = this.assertWorkspaceAgentId(p.defaultL1AgentId);
        const defAgent = defaultId ? tx.prepare("SELECT kind FROM agents WHERE id=?").get(defaultId) : null;
        if (!defAgent || defAgent.kind !== "agent") throw new PilineError("graph/l1", "Default L1 must be an Agent.");
        tx.prepare("UPDATE graph_versions SET default_l1_agent_id=? WHERE id=?").run(defaultId, v.id);
      }
      return this.state(this.currentSessionId);
    });
    this.syncConfig("graph.save", () => this.syncGraphFile(v.graph_id));
    return state;
  }
  publishGraph(p, reservedSkillNames = null) {
    const db = this.db;
    const v = db.prepare("SELECT * FROM graph_versions WHERE id=?").get(p.versionId);
    if (!v) throw new PilineError("version/not-found", "Version not found.", 404);
    if (v.status === "published") return this.state(this.currentSessionId);
    const reserved = Array.isArray(reservedSkillNames) ? reservedSkillNames : this.reservedSkillNames();
    assertGraphPublishable(workspaceGraphDefinition(db, v, reserved));
    const state = withImmediateTx(db, (tx) => {
      tx.prepare("UPDATE graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='panel' WHERE id=?").run(v.id);
      return this.state(this.currentSessionId);
    });
    this.syncConfig("graph.publish", () => this.syncGraphFile(v.graph_id));
    return state;
  }
  exportWorkflow(p) {
    this.ensure(p.sessionId);
    if (String(p.graphId || "").startsWith("shared:graph:")) return this.exportGlobalWorkflow({ graphId: String(p.graphId).slice("shared:graph:".length) });
    const db = this.db;
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(p.graphId);
    if (!g) throw new PilineError("graph/not-found", "Workflow not found.", 404);
    const v = db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id) || db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(g.id);
    if (!v) throw new PilineError("version/not-found", "No workflow version.");
    const nodes = db.prepare("SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson,skills_json skillsJson,models_json modelsJson,owned_skills_json ownedSkillsJson FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(v.id).map(nodeExportView);
    const edges = db.prepare("SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM graph_edges WHERE graph_version_id=? ORDER BY created_at").all(v.id);
    const assignments = db.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,ag.name agentName
      FROM node_assignments a LEFT JOIN agents ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(v.id);
    const defaultL1Name = (db.prepare("SELECT name FROM agents WHERE id=?").get(v.default_l1_agent_id) || {}).name || "";
    const names = new Set(assignments.map((a) => a.agentName).filter(Boolean));
    if (defaultL1Name) names.add(defaultL1Name);
    const agents = [...names].map((name) => db.prepare("SELECT * FROM agents WHERE name=? AND deleted_at IS NULL").get(name)).filter(Boolean).map((a) => ({
      name: a.name,
      displayName: a.display_name,
      role: a.role,
      kind: a.kind,
      model: a.model,
      avatarColor: a.avatar_color,
      avatarSeed: a.avatar_seed,
      basePrompt: a.base_prompt,
      skills: db.prepare("SELECT skill_key skillKey, required FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id),
      ownedSkills: parseOwnedSkills(a.owned_skills_json)
    }));
    const defaultL1 = defaultL1Name;
    return {
      format: "piline.workflow",
      formatVersion: 1,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      graph: { key: g.key, name: g.name, description: g.description },
      version: { number: v.version, defaultL1Agent: defaultL1 },
      defaultL1Agent: defaultL1,
      nodes,
      edges,
      assignments,
      agents
    };
  }
  importWorkflow(p) {
    this.ensure(p.sessionId);
    const db = this.db;
    const data = p?.workflow || p;
    if (!data || data.format !== "piline.workflow" || data.formatVersion !== 1) throw new PilineError("import/format", "Unsupported workflow file.");
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw new PilineError("import/nodes", "Workflow has no nodes/edges.");
    if (!data.nodes.some((n) => n.nodeRole === "start") || !data.nodes.some((n) => n.nodeRole === "end")) throw new PilineError("import/endpoints", "Workflow needs exactly one Start and one End.");
    const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
    const importedKeys = /* @__PURE__ */ new Set();
    for (const n of data.nodes) {
      if (!n.key || !keyRe.test(String(n.key)) || importedKeys.has(n.key)) throw new PilineError("import/key", "Imported node keys must be unique safe 1-64 characters.");
      importedKeys.add(n.key);
    }
    for (const e of data.edges) if (!importedKeys.has(e.fromKey) || !importedKeys.has(e.toKey)) throw new PilineError("import/edge", "Imported edge endpoints are missing.");
    const existing = new Set(db.prepare("SELECT key FROM graphs WHERE workspace_id=?").all(this.workspaceId).map((x) => x.key));
    let key = String(data.graph?.key || "imported").replace(/[^A-Za-z0-9_-]/g, "-") || "imported";
    if (existing.has(key)) {
      let i = 2;
      while (existing.has(`${key}-${i}`)) i++;
      key = `${key}-${i}`;
    }
    const agentByName = new Map(db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL").all().map((a) => [a.name, a]));
    const human = [...agentByName.values()].find((a) => a.kind === "human");
    const ensureAgent = (snap, fallbackKind) => {
      if (!snap) return null;
      if (snap.name && agentByName.has(snap.name)) return agentByName.get(snap.name);
      if (fallbackKind === "human" && human) return human;
      const id = `import-${randomUUID()}`;
      const kind = snap.kind === "human" ? "human" : fallbackKind === "human" ? "human" : "agent";
      const name = snap.name || `agent-${id.slice(-6)}`;
      db.prepare(`INSERT INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model,owned_skills_json)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
        id,
        this.workspaceId,
        kind,
        name,
        snap.displayName || name,
        snap.role || "",
        snap.avatarColor || "#64748b",
        snap.avatarSeed || name,
        snap.basePrompt || "",
        snap.model || "",
        JSON.stringify(parseOwnedSkills(snap.ownedSkills))
      );
      const a = db.prepare("SELECT * FROM agents WHERE id=?").get(id);
      agentByName.set(name, a);
      return a;
    };
    const defaultAgent = ensureAgent(data.agents?.find((a) => a.name === data.defaultL1Agent), "agent") || [...agentByName.values()].find((a) => a.kind === "agent");
    if (!defaultAgent) throw new PilineError("import/l1", "\u5BFC\u5165\u5931\u8D25\uFF1A\u6587\u4EF6\u91CC\u6CA1\u6709\u53EF\u7528\u7684\u8D1F\u8D23\u4EBA Agent\uFF0C\u672C\u5DE5\u4F5C\u533A\u4E5F\u6CA1\u6709\u673A\u5668 Agent\u3002\u8BF7\u5148\u65B0\u5EFA\u4E00\u4E2A Agent\uFF0C\u518D\u91CD\u65B0\u5BFC\u5165\u3002");
    const graphId = randomUUID();
    const versionId = randomUUID();
    const importedState = withImmediateTx(db, (tx) => {
      tx.prepare("INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)").run(graphId, this.workspaceId, key, data.graph?.name || "\u5BFC\u5165\u7684\u5DE5\u4F5C\u6D41", data.graph?.description || "");
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`).run(versionId, graphId, 1, "draft", defaultAgent.id);
      for (const [i, n] of data.nodes.entries()) {
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json,skills_json,models_json,owned_skills_json,sort_order)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          randomUUID(),
          versionId,
          n.key,
          n.name || n.key,
          n.kind || (n.nodeRole === "normal" ? "agent" : "marker"),
          n.nodeRole || "normal",
          n.x || 0,
          n.y || 0,
          n.prompt || "",
          n.outcome || null,
          n.configJson || "{}",
          nodeListJson(n.skills),
          nodeListJson(n.models),
          JSON.stringify(parseOwnedSkills(n.ownedSkills)),
          i
        );
      }
      for (const a of data.assignments || []) {
        const snap = data.agents?.find((x) => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null);
        const agent = a.assigneeKind === "l1_owner" ? null : ensureAgent(snap, a.nodeKind);
        tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(
          randomUUID(),
          versionId,
          a.nodeKey,
          a.nodeKind,
          a.assigneeKind,
          agent?.id || null,
          JSON.stringify(agent ? { name: agent.name, avatarSeed: agent.avatar_seed } : {})
        );
      }
      for (const e of data.edges) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), versionId, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
      }
      return this.state(this.currentSessionId);
    });
    this.syncConfig("workflow.import", () => this.syncGraphFileByKey(key));
    return importedState;
  }
  syncGraphFileByKey(key) {
    const g = this.db.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key=?").get(this.workspaceId, key);
    if (g) this.syncGraphFile(g.id);
  }
}
export {
  DEFAULT_L1_AGENT_KEY,
  PROJECT_PROMPT_KEY,
  PROJECT_PROMPT_MAX_CHARS,
  PilineError,
  PilineService,
  agentBasePrompt,
  dshSpawnNameOf,
  graphConfigWarnings,
  instanceHandleOf,
  instanceRoleToken,
  isProviderModel,
  mergeSkills,
  nodeExportView,
  nodeListJson,
  nodeModels,
  nodeSkills,
  nodeView,
  normalizeProjectPrompt,
  projectPromptOfDb,
  reconcileTasks,
  sanitizeNodeList,
  taskNumOf
};
