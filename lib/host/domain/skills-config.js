import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";
import { PilineError } from "../core/errors.js";
import { readSchemaVersion, withImmediateTx } from "../core/db.js";
import { resolveWorkspaceDataDir, resolveWorkspaceDbPath } from "../core/paths.js";
import { PILINE_SKILLS } from "../skills.js";
import {
  BINARY_EXTENSIONS,
  RESERVED_SKILL_SOURCES,
  SKILL_NAME_RE,
  looksBinary,
  ownedSkillNames,
  parseOwnedSkills,
  parseSkillFrontmatter,
  skillDescriptionOf,
  skillFilePathError,
  validateOwnedSkillRefs,
  validateOwnedSkills
} from "../../shared/owned-skills.js";
import { sanitizeNodeList } from "../../shared/wf-validate.js";
import { SCOPE_TABLES, agentModels, readVersionExportData } from "../repo/design-repo.js";
import { deleteSetting, getSetting, insertTaskEvent, setSetting } from "../repo/collab-repo.js";
import {
  DEFAULT_TASK_COLUMNS,
  PROMPT_LAYER_NODE_TITLE,
  assertInsideTaskDir,
  normalizeTaskColumns,
  padDisplayId,
  promptLayers,
  taskDirRoot
} from "./task-engine.js";
export * from "../../shared/owned-skills.js";
const PROJECT_PROMPT_KEY = "project_prompt";
const PROJECT_PROMPT_MAX_CHARS = 131072;
const DEFAULT_L1_AGENT_KEY = "default_l1_agent";
const AGENT_FILE_FORMAT = "piline.agent";
const WORKFLOW_FILE_FORMAT = "piline.workflow";
const GARBAGE_FILES = /* @__PURE__ */ new Set([".DS_Store", "Thumbs.db"]);
function normalizeProjectPrompt(input) {
  if (typeof input !== "string") throw new PilineError("workspace.prompt/invalid", `项目提示词必须是字符串，收到 ${input === null ? "null" : typeof input}。`, 400);
  if (input.length > PROJECT_PROMPT_MAX_CHARS) throw new PilineError("workspace.prompt/invalid", `项目提示词超过上限：${input.length}/${PROJECT_PROMPT_MAX_CHARS} 字符（UTF-16 计长）。`, 400);
  return input.trim() === "" ? "" : input;
}
const projectPromptOfDb = (db) => getSetting(db, "workspace_settings", PROJECT_PROMPT_KEY);
const agentBasePrompt = (a) => typeof (a?.base_prompt ?? a?.basePrompt) === "string" ? String(a.base_prompt ?? a.basePrompt).trim() : "";
const resolveConfigDir = (wsRoot) => join(resolveWorkspaceDataDir(wsRoot), "config");
const resolveConfigDirs = (wsRoot) => {
  const dir = resolveConfigDir(wsRoot);
  return { dir, agents: join(dir, "agents"), workflows: join(dir, "workflows") };
};
function ensureConfigDirs(wsRoot) {
  const dirs = resolveConfigDirs(wsRoot);
  for (const p of [dirs.dir, dirs.agents, dirs.workflows]) mkdirSync(p, { recursive: true });
  return dirs;
}
const shortHash = (v) => createHash("sha1").update(String(v ?? ""), "utf8").digest("hex").slice(0, 8);
function safeFileStem(raw) {
  const stem = String(raw ?? "").trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/\.{2,}/g, ".").replace(/^[.-]+/, "").replace(/[.-]+$/, "");
  return stem && stem !== "." && !stem.includes("..") ? stem : `item-${shortHash(raw)}`;
}
function writeJsonAtomic(file, data, hooks = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.tmp-${randomUUID()}`;
  (hooks.writeFileSync || writeFileSync)(temp, JSON.stringify(data, null, 2) + "\n", "utf8");
  try {
    (hooks.renameSync || renameSync)(temp, file);
  } catch (err) {
    try {
      unlinkSync(temp);
    } catch {
    }
    throw err;
  }
}
const removeJsonFile = (file) => {
  try {
    unlinkSync(file);
    return true;
  } catch {
    return false;
  }
};
const listConfigFiles = (dir) => {
  try {
    return readdirSync(dir).filter((f) => f.endsWith(".json") && !f.includes(".tmp-")).sort();
  } catch {
    return [];
  }
};
const readConfigFile = (dir, file) => JSON.parse(readFileSync(join(dir, file), "utf8"));
const fileExists = (p) => existsSync(p);
const protocolSkillNames = () => PILINE_SKILLS.map((s) => s.name);
function defaultSystemSkillDirs(env = process.env, home = homedir()) {
  const dirs = [join(home, ".agents", "skills"), join(home, ".dsh", "skills")];
  if (typeof env?.DSH_BUNDLED_SKILL_DIR === "string" && env.DSH_BUNDLED_SKILL_DIR.trim()) dirs.push(resolve(env.DSH_BUNDLED_SKILL_DIR));
  return dirs;
}
function readSkillHeader(dir, fallback) {
  const file = join(dir, "SKILL.md");
  if (!existsSync(file)) return null;
  try {
    const h = parseSkillFrontmatter(readFileSync(file, "utf8"));
    return { name: String(h?.name || "").trim() || fallback, description: String(h?.description || "").trim() };
  } catch {
    return { name: fallback, description: "" };
  }
}
function scanSkillDirs(dirs, includeSelf) {
  const byName = /* @__PURE__ */ new Map();
  const add = (dir, source, fallback) => {
    const info = readSkillHeader(dir, fallback);
    if (info && info.name && !byName.has(info.name)) byName.set(info.name, { ...info, source, path: dir });
  };
  for (const { path: base, source } of dirs) {
    if (!base) continue;
    try {
      if (!statSync(base).isDirectory()) continue;
    } catch {
      continue;
    }
    if (includeSelf) add(base, source, basename(base));
    let entries = [];
    try {
      entries = readdirSync(base, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (!e.isDirectory() || e.name === ".system" || !includeSelf && e.name.startsWith(".")) continue;
      add(join(base, e.name), source, e.name);
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
const discoverSystemSkills = (dirs = defaultSystemSkillDirs().map((path) => ({
  path,
  source: path === join(homedir(), ".agents", "skills") ? "agents" : path === join(homedir(), ".dsh", "skills") ? "dsh" : "bundled"
}))) => scanSkillDirs(dirs, true);
const discoverSystemSkillNames = (dirs = defaultSystemSkillDirs()) => scanSkillDirs([...dirs].map((path) => ({ path, source: "sys" })), true).map((s) => s.name);
const fallbackReservedSkillNames = (env = process.env, home = homedir()) => [.../* @__PURE__ */ new Set([...discoverSystemSkillNames(defaultSystemSkillDirs(env, home)), ...protocolSkillNames()])].sort();
function findProjectRoot(start) {
  const fallback = resolve(String(start || "."));
  let dir = fallback;
  for (; ; ) {
    if (existsSync(join(dir, ".git"))) return { root: dir, found: true };
    const parent = dirname(dir);
    if (parent === dir) return { root: fallback, found: false };
    dir = parent;
  }
}
const workspaceSkillDir = (root) => join(root, ".agents", "skills");
const workspaceSkillDirs = (root) => [workspaceSkillDir(root), join(root, ".dsh", "skills")];
const discoverWorkspaceSkills = (root) => scanSkillDirs(workspaceSkillDirs(root).map((path) => ({ path, source: "ws" })), false).map(({ name, description, path }) => ({ name, description, path }));
function findSkillDirIn(dirs, name, includeSelf) {
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  for (const base of dirs) {
    if (!base) continue;
    try {
      if (!statSync(base).isDirectory()) continue;
    } catch {
      continue;
    }
    const direct = join(base, clean);
    if (readSkillHeader(direct, clean)?.name === clean) return direct;
    if (includeSelf && readSkillHeader(base, basename(base))?.name === clean) return base;
    let entries = [];
    try {
      entries = readdirSync(base, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (!e.isDirectory() || e.name === ".system" || !includeSelf && e.name.startsWith(".")) continue;
      const cand = join(base, e.name);
      if (readSkillHeader(cand, e.name)?.name === clean) return cand;
    }
  }
  return null;
}
const findSystemSkillDir = (dirs, name) => findSkillDirIn(dirs, name, true);
const findWorkspaceSkillDir = (root, name) => findSkillDirIn(workspaceSkillDirs(root), name, false);
function readDirFiles(dir, rejectBinary) {
  const files = {}, binaries = [];
  const walk = (abs, prefix) => {
    let entries = [];
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (GARBAGE_FILES.has(e.name)) continue;
      const childAbs = join(abs, e.name), rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory()) {
        walk(childAbs, rel);
        continue;
      }
      if (!e.isFile()) continue;
      let raw;
      try {
        raw = readFileSync(childAbs);
      } catch {
        continue;
      }
      const ext = String(e.name.split(".").pop() || "").toLowerCase();
      if (raw.includes(0) || !rejectBinary && BINARY_EXTENSIONS.has(ext)) {
        if (rejectBinary) throw new Error(`owned skill: binary file not editable: ${rel}`);
        binaries.push(rel);
        continue;
      }
      files[rel] = raw.toString("utf8");
    }
  };
  walk(dir, "");
  return { files, binaries };
}
function readSkillDirContents(baseDir, name) {
  const resolvedBase = resolve(baseDir), clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  let dir = join(resolvedBase, clean);
  if (!existsSync(join(dir, "SKILL.md"))) dir = findSkillDirIn([resolvedBase], clean, false) || "";
  if (!dir || dir === resolvedBase || !dir.startsWith(resolvedBase + sep) || !existsSync(dir) || !statSync(dir).isDirectory()) return null;
  const { files, binaries } = readDirFiles(dir, false);
  const header = parseSkillFrontmatter(files["SKILL.md"] || "");
  return { name: String(header?.name || clean).trim() || clean, description: String(header?.description || "").trim(), files, binaries };
}
function writeSkillDirAtomic(base, skill, hooks = {}) {
  const name = String(skill?.name || "");
  if (!SKILL_NAME_RE.test(name)) throw new Error(`owned skill: invalid skill name: ${name}`);
  const writeFile = hooks.writeFile || ((p, c) => writeFileSync(p, c, "utf8"));
  const rename = hooks.renameSync || ((a, b) => renameSync(a, b));
  const target = join(base, name), stamp = `${process.pid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const temp = join(base, `.${name}.tmp-${stamp}`), backup = join(base, `.${name}.old-${stamp}`);
  mkdirSync(base, { recursive: true });
  try {
    mkdirSync(temp, { recursive: true });
    for (const [relative, content] of Object.entries(skill.files || {})) {
      const err = skillFilePathError(relative);
      if (err) throw new Error(`owned skill: ${err}`);
      const abs = join(temp, ...relative.split("/"));
      if (abs !== temp && !abs.startsWith(temp + sep)) throw new Error(`owned skill: file path escapes its directory: ${relative}`);
      mkdirSync(dirname(abs), { recursive: true });
      writeFile(abs, content);
    }
    const moved = existsSync(target);
    if (moved) rename(target, backup);
    try {
      rename(temp, target);
    } catch (e) {
      if (moved) {
        try {
          rename(backup, target);
        } catch {
        }
      }
      throw e;
    }
    if (moved) rmSync(backup, { recursive: true, force: true });
    return target;
  } catch (e) {
    rmSync(temp, { recursive: true, force: true });
    throw e;
  }
}
function writeOwnedSkills(root, skills, hooks = {}) {
  const base = workspaceSkillDir(root), written = [], skipped = [], seen = /* @__PURE__ */ new Set();
  for (const s of skills) {
    if (!SKILL_NAME_RE.test(s.name) || seen.has(s.name)) continue;
    seen.add(s.name);
    if (findSkillDirIn([base], s.name, false)) {
      skipped.push(s.name);
      continue;
    }
    written.push(writeSkillDirAtomic(base, s, hooks));
  }
  return { written, skipped };
}
const writeWorkspaceSkill = (root, skill, hooks = {}) => writeSkillDirAtomic(workspaceSkillDir(root), skill, hooks);
function removeWorkspaceSkill(root, name) {
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const target = findSkillDirIn([workspaceSkillDir(root)], clean, false);
  if (!target || !existsSync(target)) return false;
  if (!statSync(target).isDirectory()) throw new Error(`owned skill: not a directory: ${target}`);
  rmSync(target, { recursive: true, force: true });
  return true;
}
function readWorkspaceSkill(root, name) {
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const dir = findSkillDirIn([workspaceSkillDir(root)], clean, false);
  if (!dir || !statSync(dir).isDirectory()) throw new Error(`owned skill: not found: ${clean}`);
  const { files } = readDirFiles(dir, true);
  return { name: String(parseSkillFrontmatter(files["SKILL.md"] || "")?.name || clean).trim() || clean, files };
}
async function listHostSkills(ctx, sessionId, cwd) {
  let svc = null;
  try {
    const s = ctx?.get?.("skills") || ctx?.skills;
    if (s?.list) svc = s;
  } catch {
  }
  if (!svc) throw new PilineError("skills/catalog-unavailable", "无法取得宿主 Skill 清单（宿主 Skill 服务缺失），不能继续。请重启宿主或检查插件状态后重试。", 503);
  let scope, lease = null;
  const agents = ctx?.get?.("agents") || ctx?.agents;
  if (sessionId && agents?.get) try {
    const live = agents.get(sessionId);
    if (live !== void 0) scope = live;
  } catch {
  }
  if (scope === void 0) {
    const presets = ctx?.get?.("agentPresets") || ctx?.agentPresets;
    if (presets?.acquireScope) try {
      lease = await presets.acquireScope();
      scope = lease?.key;
    } catch {
    }
  }
  try {
    return await svc.list({ cwd, scope });
  } finally {
    const sym = Symbol.asyncDispose;
    if (lease && sym && typeof lease[sym] === "function") try {
      await lease[sym]();
    } catch {
    }
  }
}
async function requireSkillCatalog(ctx, purpose, args = {}) {
  try {
    const list = await listHostSkills(ctx, args?.sessionId, args?.cwd);
    return new Set((Array.isArray(list) ? list : []).map((e) => String(e?.name || "")).filter(Boolean));
  } catch (e) {
    if (e instanceof PilineError) throw e;
    throw new PilineError("skills/catalog-unavailable", `${purpose}：无法取得宿主 Skill 清单（${e?.message || e}），不能继续。`, 503);
  }
}
async function hostReservedSkillNames(ctx, cwd) {
  const fallback = fallbackReservedSkillNames();
  try {
    const names = new Set(fallback);
    for (const e of await listHostSkills(ctx, void 0, cwd) || []) {
      if (RESERVED_SKILL_SOURCES.includes(String(e?.source || "")) && String(e?.name || "").trim()) names.add(String(e.name).trim());
    }
    return [...names].sort();
  } catch {
    return fallback;
  }
}
function validateOwnedSkillListSync(input, label, refsOnly, reservedNames = fallbackReservedSkillNames()) {
  const res = refsOnly ? validateOwnedSkillRefs(input, { reservedNames, label }) : validateOwnedSkills(input, { reservedNames, label });
  if (!res.ok) throw new PilineError("skills/invalid", res.errors.join("；"), 400);
  return res.skills;
}
const validateOwnedSkillListAsync = async (ctx, input, label, refsOnly, cwd) => validateOwnedSkillListSync(input, label, refsOnly, await hostReservedSkillNames(ctx, cwd));
function addUniqueEntry(map, name, item) {
  if (!name) return;
  const key = `${item.scope}:${item.kind}:${item.kind === "agent" ? item.name : `${item.graphName}/${item.nodeKey}`}`;
  const list = map.get(name) || [];
  if (!list.some((x) => x.key === key)) list.push({ ...item, key });
  map.set(name, list);
}
function collectScopeSkills(db, scope, workspaceId, refs) {
  const t = SCOPE_TABLES[scope];
  const owners = /* @__PURE__ */ new Map(), desc = /* @__PURE__ */ new Map();
  const scanDesc = (json) => {
    for (const s of parseOwnedSkills(json)) if (!desc.has(s.name)) desc.set(s.name, skillDescriptionOf(s.files));
  };
  const aWhere = t.hasWorkspaceId ? "workspace_id=? AND deleted_at IS NULL" : "deleted_at IS NULL";
  const agents = db.prepare(`SELECT id,name,display_name,owned_skills_json FROM ${t.agents} WHERE ${aWhere} ORDER BY name`).all(...t.hasWorkspaceId ? [workspaceId] : []);
  const skillsByAgent = /* @__PURE__ */ new Map();
  for (const r of db.prepare(`SELECT agent_id,skill_key FROM ${t.agentSkills}`).all()) {
    const arr = skillsByAgent.get(r.agent_id) || [];
    arr.push(String(r.skill_key));
    skillsByAgent.set(r.agent_id, arr);
  }
  const gWhere = t.hasWorkspaceId ? "g.workspace_id=? AND g.archived_at IS NULL" : "g.archived_at IS NULL";
  const nodes = db.prepare(
    `SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json
     FROM ${t.nodes} n JOIN ${t.versions} v ON v.id=n.graph_version_id JOIN ${t.graphs} g ON g.id=v.graph_id WHERE ${gWhere}`
  ).all(...t.hasWorkspaceId ? [workspaceId] : []);
  for (const n of nodes) {
    const ref = { scope, kind: "node", graphName: n.graphName, nodeName: n.nodeName || "", nodeKey: n.nodeKey };
    for (const name of ownedSkillNames(n.owned_skills_json)) {
      addUniqueEntry(owners, name, ref);
      addUniqueEntry(refs, name, ref);
    }
    for (const name of sanitizeNodeList(n.skills_json)) addUniqueEntry(refs, name, ref);
    scanDesc(n.owned_skills_json);
  }
  for (const a of agents) {
    const ref = { scope, kind: "agent", name: a.name, displayName: a.display_name || "" };
    for (const name of ownedSkillNames(a.owned_skills_json)) {
      addUniqueEntry(owners, name, ref);
      addUniqueEntry(refs, name, ref);
    }
    for (const name of skillsByAgent.get(a.id) || []) addUniqueEntry(refs, name, ref);
    scanDesc(a.owned_skills_json);
  }
  return { owners, desc };
}
function skillsStats(globalDb, wctx, systemDirs) {
  const protocol = new Set(protocolSkillNames());
  const refs = /* @__PURE__ */ new Map();
  const strip = (list) => (list || []).map(({ key: _k, ...rest }) => rest);
  const srcOf = (owners) => ["C", "D"].filter((s) => owners.some((o) => (o.kind === "node" ? "C" : "D") === s));
  const gData = collectScopeSkills(globalDb, "global", null, refs);
  const systemList = discoverSystemSkills(systemDirs).filter((s) => !protocol.has(s.name));
  const globalOwned = [...gData.owners.keys()].sort((a, b) => a.localeCompare(b)).filter((n) => !protocol.has(n)).map((name) => {
    const owners = strip(gData.owners.get(name));
    return { name, description: gData.desc.get(name) || "", sources: srcOf(owners), owners, refs: strip(refs.get(name)).filter((r) => r.scope === "global") };
  });
  if (!wctx) return { system: systemList.map((s) => ({ ...s, sources: ["A"], refs: strip(refs.get(s.name)) })), globalOwned, workspace: null };
  const target = findProjectRoot(wctx.workspace?.path || ".");
  const dir = workspaceSkillDir(target.root);
  const diskByName = new Map(discoverWorkspaceSkills(target.root).map((s) => [s.name, s]));
  const wData = collectScopeSkills(wctx.db, "workspace", wctx.workspaceId, refs);
  const sysNames = new Set(systemList.map((s) => s.name));
  const skills = [.../* @__PURE__ */ new Set([...diskByName.keys(), ...wData.owners.keys()])].sort((a, b) => a.localeCompare(b)).map((name) => {
    const disk = diskByName.get(name), owners = strip(wData.owners.get(name));
    return {
      name,
      description: disk ? disk.description : wData.desc.get(name) || "",
      sources: [...disk ? ["B"] : [], ...srcOf(owners)],
      path: disk ? disk.path : join(dir, name),
      owners,
      refs: strip(refs.get(name)),
      ...disk && sysNames.has(name) ? { shadowed: "by-system" } : {},
      ...disk ? {} : owners.length ? { missing: true } : {}
    };
  });
  return {
    system: systemList.map((s) => ({ ...s, sources: ["A"], refs: strip(refs.get(s.name)), ...diskByName.has(s.name) ? { shadowed: "by-workspace" } : {} })),
    globalOwned,
    workspace: { projectRoot: target.root, projectRootFound: target.found, dir, skills }
  };
}
function workspaceSkillEntries(db, workspaceId, name, includeRefs) {
  const needle = String(name || "").trim();
  if (!needle) return [];
  const entries = [];
  for (const a of db.prepare("SELECT id,name,display_name,owned_skills_json FROM agents WHERE workspace_id=? AND deleted_at IS NULL ORDER BY name").all(workspaceId)) {
    const set = new Set(ownedSkillNames(a.owned_skills_json));
    if (includeRefs) for (const r of db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=?").all(a.id)) set.add(String(r.skill_key));
    if (set.has(needle)) entries.push({ scope: "workspace", kind: "agent", agentId: a.id, agentName: a.name, name: a.name, displayName: a.display_name || "", label: `Agent ${a.display_name || a.name}` });
  }
  for (const n of db.prepare(
    `SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json
     FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id
     WHERE g.workspace_id=? AND g.archived_at IS NULL ORDER BY g.name, n.sort_order, n.id`
  ).all(workspaceId)) {
    const set = /* @__PURE__ */ new Set([...ownedSkillNames(n.owned_skills_json), ...includeRefs ? sanitizeNodeList(n.skills_json) : []]);
    if (set.has(needle)) entries.push({ scope: "workspace", kind: "node", graphName: n.graphName, nodeName: n.nodeName || "", nodeKey: n.nodeKey, label: `工作流 ${n.graphName} / 节点 ${n.nodeName || n.nodeKey}` });
  }
  return entries;
}
function readSkillBySource(globalDb, wctx, p = {}, systemDirs) {
  const name = String(p?.name || "").trim(), source = String(p?.source || "").trim().toUpperCase();
  if (!SKILL_NAME_RE.test(name)) throw new PilineError("skills/not-found", `Skill 名「${name}」不合法或不存在。`, 404);
  if (source === "A") {
    const dir = findSystemSkillDir((systemDirs || defaultSystemSkillDirs()).map((d) => typeof d === "string" ? d : d.path), name);
    if (!dir) throw new PilineError("skills/not-found", `系统 Skill 目录里没有「${name}」。`, 404);
    const content = readSkillDirContents(dirname(dir), basename(dir));
    if (!content) throw new PilineError("skills/not-found", `Skill「${name}」不可读。`, 404);
    return { ...content, path: dir };
  }
  if (wctx) {
    const target = findProjectRoot(wctx.workspace?.path || ".");
    if (source === "B") {
      const dir = findWorkspaceSkillDir(target.root, name);
      if (!dir) throw new PilineError("skills/not-found", `工作区里没有「${name}」的 Skill 目录。`, 404);
      const content = readSkillDirContents(dirname(dir), basename(dir));
      if (!content) throw new PilineError("skills/not-found", `Skill「${name}」不可读。`, 404);
      return { ...content, path: dir };
    }
    if (source === "C" || source === "D") {
      const owners = workspaceSkillEntries(wctx.db, wctx.workspaceId, name, false).map(({ agentId: _a, agentName: _n, label: _l, ...o }) => o);
      const dir = findWorkspaceSkillDir(target.root, name);
      if (dir) {
        const content = readSkillDirContents(dirname(dir), basename(dir));
        if (content) return { ...content, path: dir, owners };
      }
      if (!owners.length) throw new PilineError("skills/not-found", `工作区里没有「${name}」的 Skill 目录，也没有主人认领它。`, 404);
      return { name, description: "", files: {}, binaries: [], owners, missing: true, path: join(workspaceSkillDir(target.root), name) };
    }
    throw new PilineError("skills/source", "skill.read 的 source 必须是 A/B/C/D。", 400);
  }
  if (source === "C" || source === "D") {
    const owners = [], declared = [];
    for (const row of globalDb.prepare("SELECT name,display_name,owned_skills_json FROM global_agents WHERE deleted_at IS NULL ORDER BY name").all()) {
      const skill = parseOwnedSkills(row.owned_skills_json).find((s) => s.name === name);
      if (skill) {
        const o = { scope: "global", kind: "agent", name: row.name, displayName: row.display_name || "" };
        owners.push(o);
        declared.push({ owner: o, skill });
      }
    }
    for (const row of globalDb.prepare("SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.owned_skills_json FROM global_graph_nodes n JOIN global_graph_versions v ON v.id=n.graph_version_id JOIN global_graphs g ON g.id=v.graph_id WHERE g.archived_at IS NULL ORDER BY g.name").all()) {
      const skill = parseOwnedSkills(row.owned_skills_json).find((s) => s.name === name);
      if (skill) {
        const o = { scope: "global", kind: "node", graphName: row.graphName, nodeName: row.nodeName || "", nodeKey: row.nodeKey };
        owners.push(o);
        declared.push({ owner: o, skill });
      }
    }
    const wanted = p?.owner && typeof p.owner === "object" ? p.owner : null;
    const match = wanted && declared.find((d) => d.owner.kind === wanted.kind && (wanted.kind === "agent" ? d.owner.name === wanted.name : d.owner.graphName === wanted.graphName && d.owner.nodeKey === wanted.nodeKey)) || declared[0];
    if (!match) throw new PilineError("skills/not-found", `全局模板里没有 Skill「${name}」。`, 404);
    const files = {}, binaries = [];
    for (const [rel, c] of Object.entries(match.skill.files)) {
      if (looksBinary(rel, String(c))) binaries.push(rel);
      else files[rel] = String(c);
    }
    return { name, description: skillDescriptionOf(match.skill.files), owners, files, binaries };
  }
  throw new PilineError("skills/source", "skill.read 的 source 必须是 A/C/D。", 400);
}
const skillReadWorkspace = (wctx, p = {}, systemDirs) => readSkillBySource(wctx.globalDb, wctx, p, systemDirs);
const skillReadGlobal = (globalDb, p = {}, systemDirs) => readSkillBySource(globalDb, null, p, systemDirs);
async function saveWorkspaceSkillDomain(hostCtx, wctx, p = {}) {
  const checked = validateOwnedSkills([{ name: String(p?.name || "").trim() || "__pending-name__", files: p?.files }], { reservedNames: await hostReservedSkillNames(hostCtx, wctx.workspace.path), label: "Skill" });
  if (!checked.ok) throw new PilineError("skills/invalid", checked.errors.join("；"), 400);
  const skill = checked.skills[0], target = findProjectRoot(wctx.workspace.path);
  return {
    skill: { name: skill.name, description: skillDescriptionOf(skill.files) },
    dir: writeWorkspaceSkill(target.root, skill),
    skills: discoverWorkspaceSkills(target.root),
    warnings: target.found ? [] : [`未找到含 .git 的项目根，Skill 写到工作区路径：${target.root}`]
  };
}
function readWorkspaceSkillForUi(wctx, p = {}) {
  try {
    return { skill: readWorkspaceSkill(findProjectRoot(wctx.workspace.path).root, String(p?.name || "").trim()) };
  } catch (e) {
    if (String(e?.message || "").includes("binary file not editable")) {
      throw new PilineError("skills/binary", `Skill「${p?.name}」里有二进制文件，界面暂不支持编辑；请直接修改磁盘上的目录。`, 409);
    }
    throw new PilineError("skills/not-found", `Skill「${p?.name}」在工作区里不存在或不可读。`, 404);
  }
}
function deleteWorkspaceSkillDomain(wctx, p = {}, syncCb) {
  const name = String(p?.name || "").trim();
  if (!SKILL_NAME_RE.test(name)) throw new PilineError("skills/invalid", `Skill 名不合法：${name || "(空)"}。`, 400);
  const entries = workspaceSkillEntries(wctx.db, wctx.workspaceId, name, true);
  if (entries.length) {
    const match = (e, o) => o && typeof o === "object" && (e.kind === "agent" ? o.kind === "agent" && String(o.name || "") === String(e.agentName || "") : o.kind === "node" && String(o.graphName || "") === String(e.graphName || "") && String(o.nodeKey || "") === String(e.nodeKey || ""));
    const ownerEntry = p?.owner ? entries.find((e) => match(e, p.owner)) : null;
    if (!ownerEntry || entries.some((e) => e !== ownerEntry)) {
      throw new PilineError("skills/in-use", `Skill「${name}」仍被引用，不能删除：${[...new Set(entries.map((e) => e.label))].join("；")}。`, 409);
    }
    const drop = (json) => {
      try {
        const arr = JSON.parse(json || "[]");
        return JSON.stringify(Array.isArray(arr) ? arr.filter((i) => String(typeof i === "string" ? i : i?.name || "") !== name) : []);
      } catch {
        return json;
      }
    };
    if (ownerEntry.kind === "agent") {
      const a = wctx.db.prepare("SELECT id,owned_skills_json FROM agents WHERE id=? AND deleted_at IS NULL").get(ownerEntry.agentId);
      if (a) {
        wctx.db.prepare("UPDATE agents SET owned_skills_json=? WHERE id=?").run(drop(a.owned_skills_json), a.id);
        wctx.db.prepare("DELETE FROM agent_skills WHERE agent_id=? AND skill_key=?").run(a.id, name);
        syncCb.syncAgent(a.id);
      }
    } else {
      const gids = /* @__PURE__ */ new Set();
      for (const r of wctx.db.prepare("SELECT n.id,n.skills_json,n.owned_skills_json,v.graph_id FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id WHERE g.workspace_id=? AND g.archived_at IS NULL AND g.name=? AND n.key=?").all(wctx.workspaceId, ownerEntry.graphName, ownerEntry.nodeKey)) {
        wctx.db.prepare("UPDATE graph_nodes SET skills_json=?, owned_skills_json=? WHERE id=?").run(drop(r.skills_json), drop(r.owned_skills_json), r.id);
        gids.add(r.graph_id);
      }
      for (const gid of gids) syncCb.syncGraph(gid);
    }
  }
  const target = findProjectRoot(wctx.workspace.path);
  if (!removeWorkspaceSkill(target.root, name)) throw new PilineError("skills/not-found", `Skill「${name}」在工作区里不存在。`, 404);
  return { deleted: name, skills: discoverWorkspaceSkills(target.root) };
}
function readTaskColumns(wctx, settingsMap) {
  let raw = settingsMap ? settingsMap.get("task_columns") || "" : getSetting(wctx.db, "workspace_settings", "task_columns");
  if (!raw && wctx.globalDb) {
    const legacyKey = `task.columns.${wctx.workspaceId}`;
    const legacy = getSetting(wctx.globalDb, "global_settings", legacyKey);
    if (legacy) {
      raw = legacy;
      try {
        setSetting(wctx.db, "workspace_settings", "task_columns", legacy);
        deleteSetting(wctx.globalDb, "global_settings", legacyKey);
      } catch {
      }
    }
  }
  if (!raw) return DEFAULT_TASK_COLUMNS.slice();
  try {
    return normalizeTaskColumns(JSON.parse(raw));
  } catch {
    return DEFAULT_TASK_COLUMNS.slice();
  }
}
function writeTaskColumns(wctx, p = {}) {
  let columns;
  try {
    columns = normalizeTaskColumns(p && p.columns !== void 0 ? p.columns : p);
  } catch (e) {
    throw new PilineError("task.columns/invalid", e?.message || "invalid task columns", 400);
  }
  setSetting(wctx.db, "workspace_settings", "task_columns", JSON.stringify(columns));
  if (wctx.globalDb) try {
    deleteSetting(wctx.globalDb, "global_settings", `task.columns.${wctx.workspaceId}`);
  } catch {
  }
  return columns;
}
function setProjectPromptDomain(wctx, p = {}) {
  const prompt = normalizeProjectPrompt(p.prompt ?? p);
  withImmediateTx(wctx.db, (tx) => {
    if (prompt === "") deleteSetting(tx, "workspace_settings", PROJECT_PROMPT_KEY);
    else setSetting(tx, "workspace_settings", PROJECT_PROMPT_KEY, prompt);
    insertTaskEvent(tx, { subject: "workspace", type: "workspace.prompt.save", note: `项目提示词已保存（${[...prompt].length} 字符${prompt === "" ? "，已清除" : ""}）` });
  });
  return prompt;
}
function previewProjectPromptDomain(wctx, p = {}) {
  const agentId = String(p.agentId ?? "").trim();
  if (!agentId) throw new PilineError("workspace.prompt/invalid", "缺少 agentId。", 400);
  const agentRow = wctx.db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(agentId);
  if (!agentRow) throw new PilineError("workspace.prompt/invalid", `Agent 不存在或不可选：${agentId}`, 400);
  let nodePrompt = "";
  const nodeId = String(p.nodeId ?? "").trim();
  if (nodeId) {
    const row = wctx.db.prepare("SELECT n.prompt FROM graph_nodes n JOIN graph_versions gv ON gv.id=n.graph_version_id JOIN graphs g ON g.id=gv.graph_id WHERE n.id=? AND gv.status='published' AND g.workspace_id=? AND g.archived_at IS NULL").get(nodeId, wctx.workspaceId);
    if (!row) throw new PilineError("workspace.prompt/invalid", `节点不存在或不属于本工作区已发布工作流：${nodeId}`, 400);
    nodePrompt = typeof row.prompt === "string" ? row.prompt : "";
  }
  return { text: promptLayers({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(agentRow), mission: nodePrompt, missionTitle: PROMPT_LAYER_NODE_TITLE }) };
}
function buildWorkspaceInfoView(wctx, preloaded) {
  let schemaVersion = null;
  try {
    schemaVersion = readSchemaVersion(wctx.db);
  } catch {
  }
  return {
    workspacePath: wctx.workspace?.path || "",
    dbPath: wctx.workspace?.path ? resolveWorkspaceDbPath(wctx.workspace.path) : "",
    schemaVersion,
    taskCount: preloaded.tasks.filter((t) => !t.archivedAt).length,
    graphCount: preloaded.graphs.length,
    agentCount: preloaded.agents.filter((a) => a.kind === "agent").length,
    humanCount: preloaded.agents.filter((a) => a.kind === "human").length
  };
}
function buildTaskDirsView(wctx) {
  let root = "", tasks = [];
  try {
    root = wctx.workspace?.path ? taskDirRoot(wctx.workspace.path) : "";
  } catch {
  }
  try {
    tasks = wctx.db.prepare("SELECT id,display_id,title,status,temp_dir FROM tasks WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 10").all().map((r) => {
      const dir = String(r.temp_dir || "");
      let exists = false;
      try {
        exists = dir !== "" && existsSync(dir);
      } catch {
      }
      return { taskId: r.id, displayId: padDisplayId(r.display_id), title: r.title, status: r.status, dir, exists };
    });
  } catch {
  }
  return { root, tasks };
}
function resolveSafeTaskPath(dir, raw, allowAbsolute, errCode) {
  if (!allowAbsolute && isAbsolute(raw)) throw new PilineError(errCode, "path 必须是任务目录内的相对路径。", 400);
  let realBase, target, realTarget;
  try {
    realBase = realpathSync(dir);
  } catch {
    throw new PilineError(errCode.replace("/path", "/dir"), "任务目录不可访问。", 400);
  }
  if (isAbsolute(raw)) target = raw;
  else {
    try {
      target = assertInsideTaskDir(dir, raw);
    } catch {
      throw new PilineError(errCode, "path 越出任务目录，已拒绝。", 400);
    }
  }
  try {
    realTarget = realpathSync(target);
  } catch {
    throw new PilineError(errCode, existsSync(target) ? "子路径不可访问。" : "路径不存在。", 404);
  }
  if (realTarget !== realBase && !realTarget.startsWith(realBase + "/")) throw new PilineError(errCode, "path 经符号链接越出任务目录，已拒绝。", 400);
  return { realBase, realTarget };
}
function taskDirListingDomain(wctx, p = {}) {
  const SKIP = /* @__PURE__ */ new Set([".git", "node_modules", ".DS_Store"]);
  const taskId = String(p.taskId || "").trim(), rel = String(p.path ?? "").trim();
  const depth = Math.max(1, Math.min(5, Number.isFinite(Number(p.depth)) ? Math.floor(Number(p.depth)) : 3));
  const empty = (reason) => ({ taskId, root: "", rel, entries: [], truncated: false, total: 0, reason });
  const row = taskId ? wctx.db.prepare("SELECT id,temp_dir FROM tasks WHERE id=?").get(taskId) : null;
  const dir = String(row?.temp_dir || "").trim();
  if (!row) return empty("任务不存在。");
  if (!dir || !existsSync(dir)) return empty("任务尚未分配工作空间目录，或目录不存在。");
  let realBase, realTarget;
  try {
    ({ realBase, realTarget } = resolveSafeTaskPath(dir, rel, false, "task.dir/path"));
  } catch (e) {
    if (e instanceof PilineError && e.status === 404) return empty("子路径不存在。");
    throw e;
  }
  if (!statSync(realTarget).isDirectory()) return empty("子路径不是目录。");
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
      try {
        const absPath = join(abs, it.name), st = statSync(absPath), real = realpathSync(absPath);
        if (real !== realBase && !real.startsWith(realBase + "/")) continue;
        list.push({ name: it.name, kind: st.isDirectory() ? "dir" : "file", size: st.size, mtime: new Date(st.mtimeMs).toISOString(), absPath });
      } catch {
      }
    }
    list.sort((a, b) => a.kind !== b.kind ? a.kind === "dir" ? -1 : 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    const out = [];
    for (const item of list) {
      if (total >= 500) {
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
  return { taskId, root: dir, rel, entries: walk(realTarget, 1), truncated, total };
}
function fileOpenDomain(wctx, p = {}) {
  const taskId = String(p.taskId || "").trim(), raw = String(p.path ?? "").trim(), mode = String(p.mode || "probe");
  const row = taskId ? wctx.db.prepare("SELECT id,temp_dir FROM tasks WHERE id=?").get(taskId) : null;
  if (!row) throw new PilineError("file.open/not-found", "任务不存在。", 404);
  const dir = String(row.temp_dir || "").trim();
  if (!dir || !existsSync(dir)) throw new PilineError("file.open/dir", "任务尚未分配工作空间目录，或目录不存在。", 400);
  if (!raw) throw new PilineError("file.open/path", "缺少要打开的路径。", 400);
  const { realTarget } = resolveSafeTaskPath(dir, raw, true, "file.open/path");
  if (mode === "probe") return { taskId, path: raw, channels: { dsh: true, system: true } };
  if (mode === "system") {
    if (process.platform !== "darwin") throw new PilineError("file.open/unsupported", `当前平台（${process.platform}）暂不支持系统打开。`, 400);
    spawn("open", [realTarget], { detached: true, stdio: "ignore" }).unref();
    return { taskId, path: raw, opened: true };
  }
  throw new PilineError("file.open/mode", `mode 只支持 probe / system（收到 ${mode}）。`, 400);
}
async function loadCatalog(hostCtx, sessionId, workspacePath) {
  const llm = hostCtx.get?.("llm") || hostCtx.llm, providers = [];
  if (llm?.listProviders) {
    let list = [];
    try {
      list = llm.listProviders() || [];
    } catch {
    }
    for (const p of list) {
      let models = [];
      try {
        models = await llm.listModels(p.id);
      } catch {
      }
      providers.push({ id: p.id, name: p.name || p.id, models: (models || []).map((m) => ({ id: m.id, name: m.name || m.id, description: m.description || "" })) });
    }
  }
  let skillList = [], ownedSkills = [];
  try {
    skillList = (await listHostSkills(hostCtx, sessionId, workspacePath || void 0) || []).map((s) => ({ name: s.name, description: s.description || "", source: s.source || "", whenToUse: s.whenToUse || "" }));
  } catch {
  }
  if (workspacePath) try {
    ownedSkills = discoverWorkspaceSkills(findProjectRoot(workspacePath).root);
  } catch {
  }
  return { providers, skills: skillList, ownedSkills };
}
function recordConfigError(store, kind, error) {
  if (!store?.configDiag) return;
  const message = String(`[${kind}] ${error?.message || error}`).slice(0, 400);
  store.configDiag.errors = [...(store.configDiag.errors || []).slice(-9), { at: (/* @__PURE__ */ new Date()).toISOString(), message }];
  console.warn("[piline] config file sync failed:", message);
}
function syncConfigSafe(store, kind, fn) {
  try {
    fn();
    if (store?.configDiag) store.configDiag.errors = [];
  } catch (err) {
    recordConfigError(store, kind, err);
  }
}
const agentFileData = (db, a) => ({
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
    skills: db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id).map((x) => x.skill_key),
    ownedSkills: ownedSkillNames(a.owned_skills_json)
  }
});
function syncAgentFile(wctx, agentId, prevName = null) {
  const a = wctx.db.prepare("SELECT * FROM agents WHERE id=?").get(agentId);
  if (!a || a.deleted_at) return;
  const dirs = ensureConfigDirs(wctx.workspace.path);
  let stem = safeFileStem(a.name), file = join(dirs.agents, `${stem}.json`);
  try {
    if (readConfigFile(dirs.agents, `${stem}.json`)?.agent?.name !== a.name) file = join(dirs.agents, `${stem}-${shortHash(a.name)}.json`);
  } catch {
  }
  writeJsonAtomic(file, agentFileData(wctx.db, a));
  if (prevName && safeFileStem(prevName) !== safeFileStem(a.name)) removeJsonFile(join(dirs.agents, `${safeFileStem(prevName)}.json`));
}
function syncGraphFile(wctx, graphId) {
  const g = wctx.db.prepare("SELECT * FROM graphs WHERE id=?").get(graphId);
  if (!g) return;
  const versions = wctx.db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version").all(g.id);
  if (!versions.length) return;
  const base = [...versions].reverse().find((v) => v.status === "published") || versions.at(-1);
  const draftRow = versions.at(-1).status === "draft" && versions.at(-1).id !== base.id ? versions.at(-1) : null;
  const baseSnap = readVersionExportData(wctx.db, "workspace", base);
  const draftSnap = draftRow ? readVersionExportData(wctx.db, "workspace", draftRow) : null;
  writeJsonAtomic(join(ensureConfigDirs(wctx.workspace.path).workflows, `${safeFileStem(g.key)}.json`), {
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
    draft: draftSnap ? { number: draftSnap.number, defaultL1Agent: draftSnap.defaultL1Agent, nodes: draftSnap.nodes, edges: draftSnap.edges, assignments: draftSnap.assignments, agents: draftSnap.agents } : null
  });
}
function configExportAllDomain(wctx) {
  const dirs = ensureConfigDirs(wctx.workspace.path);
  const agents = wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY name").all();
  for (const a of agents) writeJsonAtomic(join(dirs.agents, `${safeFileStem(a.name)}.json`), agentFileData(wctx.db, a));
  const graphs = wctx.db.prepare("SELECT * FROM graphs WHERE workspace_id=? AND archived_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY key").all(wctx.workspaceId);
  for (const g of graphs) syncGraphFile(wctx, g.id);
  const prune = (dir, stems, ownerOf, owners) => {
    for (const f of listConfigFiles(dir)) {
      if (stems.has(f.replace(/\.json$/, ""))) continue;
      try {
        const d = readConfigFile(dir, f);
        if (ownerOf(d) && !owners.has(ownerOf(d))) removeJsonFile(join(dir, f));
      } catch {
      }
    }
  };
  prune(dirs.agents, new Set(agents.map((a) => safeFileStem(a.name))), (d) => d?.agent?.name, new Set(agents.map((a) => a.name)));
  prune(dirs.workflows, new Set(graphs.map((g) => safeFileStem(g.key))), (d) => d?.graph?.key, new Set(graphs.map((g) => g.key)));
  if (wctx.store?.configDiag) {
    wctx.store.configDiag.lastExportAt = (/* @__PURE__ */ new Date()).toISOString();
    wctx.store.configDiag.errors = [];
  }
  return { agents: agents.length, workflows: graphs.length };
}
function configStatusView(wctx, full) {
  try {
    const dirs = resolveConfigDirs(wctx.workspace.path);
    const aFiles = listConfigFiles(dirs.agents), wFiles = listConfigFiles(dirs.workflows), diag = wctx.store?.configDiag || {};
    return full ? { dir: dirs.dir, agents: { count: aFiles.length, files: aFiles }, workflows: { count: wFiles.length, files: wFiles }, lastExportAt: diag.lastExportAt || null, lastImportAt: diag.lastImportAt || null, bootstrappedAt: diag.bootstrappedAt || null, lastError: (diag.errors || []).at(-1) || null, errorCount: (diag.errors || []).length } : { dir: dirs.dir, agentCount: aFiles.length, workflowCount: wFiles.length, lastExportAt: diag.lastExportAt || null, lastImportAt: diag.lastImportAt || null, lastError: (diag.errors || []).at(-1) || null };
  } catch {
    return null;
  }
}
export {
  AGENT_FILE_FORMAT,
  DEFAULT_L1_AGENT_KEY,
  PROJECT_PROMPT_KEY,
  PROJECT_PROMPT_MAX_CHARS,
  WORKFLOW_FILE_FORMAT,
  agentBasePrompt,
  buildTaskDirsView,
  buildWorkspaceInfoView,
  configExportAllDomain,
  configStatusView,
  defaultSystemSkillDirs,
  deleteWorkspaceSkillDomain,
  discoverSystemSkillNames,
  discoverSystemSkills,
  discoverWorkspaceSkills,
  ensureConfigDirs,
  fallbackReservedSkillNames,
  fileExists,
  fileOpenDomain,
  findProjectRoot,
  findSystemSkillDir,
  findWorkspaceSkillDir,
  hostReservedSkillNames,
  listConfigFiles,
  listHostSkills,
  loadCatalog,
  normalizeProjectPrompt,
  previewProjectPromptDomain,
  projectPromptOfDb,
  protocolSkillNames,
  readConfigFile,
  readSkillDirContents,
  readTaskColumns,
  readWorkspaceSkill,
  readWorkspaceSkillForUi,
  recordConfigError,
  removeJsonFile,
  removeWorkspaceSkill,
  requireSkillCatalog,
  resolveConfigDir,
  resolveConfigDirs,
  safeFileStem,
  saveWorkspaceSkillDomain,
  setProjectPromptDomain,
  shortHash,
  skillReadGlobal,
  skillReadWorkspace,
  skillsStats,
  syncAgentFile,
  syncConfigSafe,
  syncGraphFile,
  taskDirListingDomain,
  validateOwnedSkillListAsync,
  validateOwnedSkillListSync,
  workspaceSkillDir,
  workspaceSkillDirs,
  workspaceSkillEntries,
  writeJsonAtomic,
  writeOwnedSkills,
  writeSkillDirAtomic,
  writeTaskColumns,
  writeWorkspaceSkill
};
