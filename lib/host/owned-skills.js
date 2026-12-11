import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { homedir } from "node:os";
import { PILINE_SKILLS } from "./skills.js";
import {
  SKILL_NAME_RE,
  BINARY_EXTENSIONS,
  parseSkillFrontmatter,
  skillFilePathError
} from "../shared/owned-skills.js";
export * from "../shared/owned-skills.js";
function protocolSkillNames() {
  return PILINE_SKILLS.map((skill) => skill.name);
}
function defaultSystemSkillDirs(env = process.env, home = homedir()) {
  const dirs = [join(home, ".agents", "skills"), join(home, ".dsh", "skills")];
  const bundled = env?.DSH_BUNDLED_SKILL_DIR;
  if (typeof bundled === "string" && bundled.trim()) dirs.push(resolve(bundled));
  return dirs;
}
function discoverSystemSkillNames(dirs = defaultSystemSkillDirs()) {
  const names = /* @__PURE__ */ new Set();
  const addFrom = (skillDir, fallback) => {
    const skillFile = join(skillDir, "SKILL.md");
    if (!existsSync(skillFile)) return;
    let headerName = "";
    try {
      headerName = String(parseSkillFrontmatter(readFileSync(skillFile, "utf8"))?.name || "").trim();
    } catch {
      headerName = "";
    }
    names.add(headerName || fallback);
  };
  for (const dir of dirs) {
    if (!dir) continue;
    try {
      if (!statSync(dir).isDirectory()) continue;
    } catch {
      continue;
    }
    addFrom(dir, basename(dir));
    let entries = [];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === ".system") continue;
      addFrom(join(dir, entry.name), entry.name);
    }
  }
  return [...names].sort();
}
function discoverSystemSkills(dirs = defaultSystemSkillDirs().map((path) => ({
  path,
  source: path === join(homedir(), ".agents", "skills") ? "agents" : path === join(homedir(), ".dsh", "skills") ? "dsh" : "bundled"
}))) {
  const byName = /* @__PURE__ */ new Map();
  const addFrom = (skillDir, source, fallback) => {
    const skillFile = join(skillDir, "SKILL.md");
    if (!existsSync(skillFile)) return;
    let name = "";
    let description = "";
    try {
      const header = parseSkillFrontmatter(readFileSync(skillFile, "utf8"));
      name = String(header?.name || "").trim();
      description = String(header?.description || "").trim();
    } catch {
    }
    const key = name || fallback;
    if (!key || byName.has(key)) return;
    byName.set(key, { name: key, description, source, path: skillDir });
  };
  for (const { path, source } of dirs) {
    if (!path || !source) continue;
    try {
      if (!statSync(path).isDirectory()) continue;
    } catch {
      continue;
    }
    addFrom(path, source, basename(path));
    let entries = [];
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === ".system") continue;
      addFrom(join(path, entry.name), source, entry.name);
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
function fallbackReservedSkillNames(env = process.env, home = homedir()) {
  const names = /* @__PURE__ */ new Set([...discoverSystemSkillNames(defaultSystemSkillDirs(env, home)), ...protocolSkillNames()]);
  return [...names].sort();
}
function findProjectRoot(start) {
  const fallback = resolve(String(start || "."));
  let dir = fallback;
  while (true) {
    if (existsSync(join(dir, ".git"))) return { root: dir, found: true };
    const parent = dirname(dir);
    if (parent === dir) return { root: fallback, found: false };
    dir = parent;
  }
}
function workspaceSkillDir(projectRoot) {
  return join(projectRoot, ".agents", "skills");
}
function skillFileTarget(dir, relative) {
  const pathError = skillFilePathError(relative);
  if (pathError) throw new Error(`owned skill: ${pathError}`);
  const abs = join(dir, ...relative.split("/"));
  if (abs !== dir && !abs.startsWith(dir + sep)) {
    throw new Error(`owned skill: file path escapes its directory: ${relative}`);
  }
  return abs;
}
function writeSkillDirAtomic(base, skill, hooks = {}) {
  const name = String(skill?.name || "");
  if (!SKILL_NAME_RE.test(name)) throw new Error(`owned skill: invalid skill name: ${name}`);
  const writeFile = hooks.writeFile || ((path, content) => writeFileSync(path, content, "utf8"));
  const rename = hooks.renameSync || ((from, to) => renameSync(from, to));
  const target = join(base, name);
  const stamp = `${process.pid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const temp = join(base, `.${name}.tmp-${stamp}`);
  const backup = join(base, `.${name}.old-${stamp}`);
  mkdirSync(base, { recursive: true });
  try {
    mkdirSync(temp, { recursive: true });
    for (const [relative, content] of Object.entries(skill.files || {})) {
      const abs = skillFileTarget(temp, relative);
      mkdirSync(dirname(abs), { recursive: true });
      writeFile(abs, content);
    }
    let moved = false;
    if (existsSync(target)) {
      rename(target, backup);
      moved = true;
    }
    try {
      rename(temp, target);
    } catch (error) {
      if (moved) {
        try {
          rename(backup, target);
        } catch {
        }
      }
      throw error;
    }
    if (moved) rmSync(backup, { recursive: true, force: true });
    return target;
  } catch (error) {
    rmSync(temp, { recursive: true, force: true });
    throw error;
  }
}
function writeOwnedSkills(projectRoot, skills, hooks = {}) {
  const base = workspaceSkillDir(projectRoot);
  const written = [];
  const skipped = [];
  const seen = /* @__PURE__ */ new Set();
  for (const skill of skills) {
    if (!SKILL_NAME_RE.test(skill.name) || seen.has(skill.name)) continue;
    seen.add(skill.name);
    const target = join(base, skill.name);
    if (existsSync(target)) {
      skipped.push(skill.name);
      continue;
    }
    written.push(writeSkillDirAtomic(base, skill, hooks));
  }
  return { written, skipped };
}
function writeWorkspaceSkill(projectRoot, skill, hooks = {}) {
  return writeSkillDirAtomic(workspaceSkillDir(projectRoot), skill, hooks);
}
function removeWorkspaceSkill(projectRoot, name) {
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const target = join(workspaceSkillDir(projectRoot), clean);
  if (!existsSync(target)) return false;
  if (!statSync(target).isDirectory()) throw new Error(`owned skill: not a directory: ${target}`);
  rmSync(target, { recursive: true, force: true });
  return true;
}
function readWorkspaceSkill(projectRoot, name) {
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const dir = join(workspaceSkillDir(projectRoot), clean);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new Error(`owned skill: not found: ${clean}`);
  const files = {};
  const walk = (abs, prefix) => {
    let entries = [];
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name === ".DS_Store" || entry.name === "Thumbs.db") continue;
      const childAbs = join(abs, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(childAbs, relative);
        continue;
      }
      if (!entry.isFile()) continue;
      try {
        const raw = readFileSync(childAbs);
        if (raw.includes(0)) throw new Error(`owned skill: binary file not editable: ${relative}`);
        files[relative] = raw.toString("utf8");
      } catch (error) {
        if (String(error?.message || "").includes("binary file not editable")) throw error;
      }
    }
  };
  walk(dir, "");
  const headerName = String(parseSkillFrontmatter(files["SKILL.md"] || "")?.name || clean).trim();
  return { name: headerName || clean, files };
}
function workspaceSkillDirs(projectRoot) {
  return [workspaceSkillDir(projectRoot), join(projectRoot, ".dsh", "skills")];
}
function findSystemSkillDir(dirs, name) {
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  for (const base of dirs) {
    if (!base) continue;
    try {
      if (!statSync(base).isDirectory()) continue;
    } catch {
      continue;
    }
    const candidate = join(base, clean);
    if (existsSync(join(candidate, "SKILL.md"))) return candidate;
  }
  return null;
}
function findWorkspaceSkillDir(projectRoot, name) {
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  for (const base of workspaceSkillDirs(projectRoot)) {
    const candidate = join(base, clean);
    if (existsSync(join(candidate, "SKILL.md"))) return candidate;
  }
  return null;
}
function readSkillDirContents(baseDir, name) {
  const resolvedBase = resolve(baseDir);
  const clean = String(name || "").trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  const dir = join(resolvedBase, clean);
  if (dir === resolvedBase || !dir.startsWith(resolvedBase + sep)) return null;
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return null;
  const files = {};
  const binaries = [];
  const walk = (abs, prefix) => {
    let entries = [];
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name === ".DS_Store" || entry.name === "Thumbs.db") continue;
      const childAbs = join(abs, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(childAbs, relative);
        continue;
      }
      if (!entry.isFile()) continue;
      let raw;
      try {
        raw = readFileSync(childAbs);
      } catch {
        continue;
      }
      const ext = String(entry.name.split(".").pop() || "").toLowerCase();
      if (raw.includes(0) || BINARY_EXTENSIONS.has(ext)) {
        binaries.push(relative);
        continue;
      }
      files[relative] = raw.toString("utf8");
    }
  };
  walk(dir, "");
  const headerName = String(parseSkillFrontmatter(files["SKILL.md"] || "")?.name || clean).trim();
  return {
    name: headerName || clean,
    description: String(parseSkillFrontmatter(files["SKILL.md"] || "")?.description || "").trim(),
    files,
    binaries
  };
}
function discoverWorkspaceSkills(projectRoot) {
  const byName = /* @__PURE__ */ new Map();
  for (const base of workspaceSkillDirs(projectRoot)) {
    let entries = [];
    try {
      entries = readdirSync(base, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      const skillFile = join(base, entry.name, "SKILL.md");
      if (!existsSync(skillFile)) continue;
      let text = "";
      try {
        text = readFileSync(skillFile, "utf8");
      } catch {
        continue;
      }
      const header = parseSkillFrontmatter(text);
      const name = String(header?.name || entry.name).trim();
      if (!name || byName.has(name)) continue;
      byName.set(name, { name, description: String(header?.description || "").trim(), path: join(base, entry.name) });
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export {
  defaultSystemSkillDirs,
  discoverSystemSkillNames,
  discoverSystemSkills,
  discoverWorkspaceSkills,
  fallbackReservedSkillNames,
  findProjectRoot,
  findSystemSkillDir,
  findWorkspaceSkillDir,
  protocolSkillNames,
  readSkillDirContents,
  readWorkspaceSkill,
  removeWorkspaceSkill,
  workspaceSkillDir,
  workspaceSkillDirs,
  writeOwnedSkills,
  writeSkillDirAtomic,
  writeWorkspaceSkill
};
