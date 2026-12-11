const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED_SKILL_SOURCES = ["user-agents", "user-dsh", "bundled", "runtime"];
function parseSkillFrontmatter(text) {
  const raw = String(text ?? "");
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!match) return null;
  const header = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let value = kv[2].trim();
    if (value.length >= 2 && (value.startsWith('"') && value.endsWith('"') || value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    header[kv[1]] = value;
  }
  return header;
}
function skillDescriptionOf(files) {
  if (!files || typeof files !== "object") return "";
  const header = parseSkillFrontmatter(files["SKILL.md"]);
  return String(header?.description || "").trim();
}
function parseOwnedSkills(raw) {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const files = {};
    if (item.files && typeof item.files === "object" && !Array.isArray(item.files)) {
      for (const [key, content] of Object.entries(item.files)) {
        if (typeof content === "string") files[key] = content;
      }
    }
    const headerName = files["SKILL.md"] ? String(parseSkillFrontmatter(files["SKILL.md"])?.name || "").trim() : "";
    out.push({ name: headerName || (typeof item.name === "string" ? item.name : ""), files });
  }
  return out;
}
function ownedSkillsNameJson(raw) {
  const seen = /* @__PURE__ */ new Set();
  const names = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || "").trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push({ name });
  }
  return JSON.stringify(names);
}
function ownedSkillNames(raw) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || "").trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}
function ownedSkillNamesNeedingCatalog(raw) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || "").trim();
    if (!name || seen.has(name)) continue;
    if (skill.files && Object.keys(skill.files).length) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}
function embeddedOwnedSkillNames(raw) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || "").trim();
    if (!name || seen.has(name)) continue;
    if (!skill.files || !Object.keys(skill.files).length) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}
function skillFilePathError(path) {
  const value = String(path ?? "");
  if (value === "") return "文件路径不能为空。";
  if (value.includes("..")) return `文件路径「${value}」含 “..”，禁止路径穿越。`;
  if (value.startsWith("/")) return `文件路径「${value}」不能以 / 开头，必须是相对路径。`;
  if (value.includes("\\")) return `文件路径「${value}」不能含反斜杠，路径分隔符统一用 /。`;
  if (value.includes("\0")) return `文件路径「${value}」不能含空字节。`;
  if (value.endsWith("/")) return `文件路径「${value}」是目录，不是文件。`;
  if (value.split("/").some((segment) => segment === "" || segment === ".")) {
    return `文件路径「${value}」不合法：不能有空段或 “.”。`;
  }
  return null;
}
function validateOwnedSkills(input, options = {}) {
  const label = options.label ? `${options.label}：` : "";
  const reserved = new Set(options.reservedNames || []);
  const errors = [];
  const skills = [];
  if (input === void 0 || input === null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return { ok: false, errors: [`${label}ownedSkills 不是合法 JSON。`], skills };
    }
  }
  if (!Array.isArray(value)) {
    return { ok: false, errors: [`${label}ownedSkills 必须是数组。`], skills };
  }
  const seenNames = /* @__PURE__ */ new Set();
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${where} 必须是 { name, files } 对象。`);
      return;
    }
    if (typeof item.name !== "string" || !item.name.trim()) {
      errors.push(`${where} 缺少 name。`);
      return;
    }
    const files = item.files;
    if (!files || typeof files !== "object" || Array.isArray(files)) {
      errors.push(`${where}（${item.name}）缺少 files 对象。`);
      return;
    }
    const paths = Object.keys(files);
    let filesOk = true;
    for (const path of paths) {
      const pathError = skillFilePathError(path);
      if (pathError) {
        errors.push(`${where}（${item.name}）${pathError}`);
        filesOk = false;
      } else if (typeof files[path] !== "string") {
        errors.push(`${where}（${item.name}）的文件「${path}」内容必须是字符串。`);
        filesOk = false;
      }
    }
    if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) {
      errors.push(`${where}（${item.name}）files 里必须有 SKILL.md。`);
      return;
    }
    if (typeof files["SKILL.md"] !== "string") return;
    const header = parseSkillFrontmatter(files["SKILL.md"]);
    if (!header) {
      errors.push(`${where}（${item.name}）SKILL.md 开头必须有 --- 包起来的 YAML 文件头。`);
      return;
    }
    const effectiveName = String(header.name || "").trim();
    if (!effectiveName) {
      errors.push(`${where}（${item.name}）SKILL.md 文件头缺少 name。`);
      return;
    }
    if (!SKILL_NAME_RE.test(effectiveName)) {
      errors.push(`${where} SKILL.md 文件头 name「${effectiveName}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`);
      return;
    }
    if (!String(header.description || "").trim()) {
      errors.push(`${where}（${effectiveName}）SKILL.md 文件头缺少 description。`);
      return;
    }
    if (seenNames.has(effectiveName)) {
      errors.push(`${where} Skill 名「${effectiveName}」在同一主人内重复。`);
      return;
    }
    seenNames.add(effectiveName);
    if (reserved.has(effectiveName)) {
      errors.push(`${where} Skill 名「${effectiveName}」与宿主已有 Skill 同名（系统目录 / 运行时注册），会静默覆盖或失效。`);
    }
    if (!filesOk) return;
    skills.push({ name: effectiveName, files: { ...files } });
  });
  return { ok: errors.length === 0, errors, skills };
}
function validateOwnedSkillRefs(input, options = {}) {
  const label = options.label ? `${options.label}：` : "";
  const errors = [];
  const skills = [];
  if (input === void 0 || input === null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return { ok: false, errors: [`${label}ownedSkills 不是合法 JSON。`], skills };
    }
  }
  if (!Array.isArray(value)) return { ok: false, errors: [`${label}ownedSkills 必须是数组。`], skills };
  const seen = /* @__PURE__ */ new Set();
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${where} 必须是 { name } 或 { name, files } 对象。`);
      return;
    }
    const files = item.files && typeof item.files === "object" && !Array.isArray(item.files) ? item.files : null;
    const hasContent = !!files && Object.keys(files).some((key) => typeof files[key] === "string" && String(files[key]).length > 0);
    if (hasContent) {
      const checked = validateOwnedSkills([item], { reservedNames: options.reservedNames, label: label.replace(/：$/, "") });
      for (const error of checked.errors) errors.push(error);
      const skill = checked.skills[0];
      if (!skill) return;
      if (seen.has(skill.name)) {
        errors.push(`${where} Skill 名「${skill.name}」在同一主人内重复。`);
        return;
      }
      seen.add(skill.name);
      skills.push(skill);
      return;
    }
    const name = String(item.name || "").trim();
    if (!name) {
      errors.push(`${where} 缺少 name。`);
      return;
    }
    if (!SKILL_NAME_RE.test(name)) {
      errors.push(`${where} Skill 名「${name}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`);
      return;
    }
    if (seen.has(name)) {
      errors.push(`${where} Skill 名「${name}」在同一主人内重复。`);
      return;
    }
    seen.add(name);
    skills.push({ name, files: {} });
  });
  return { ok: errors.length === 0, errors, skills };
}
function compactOwnedSkills(skills) {
  return (Array.isArray(skills) ? skills : []).map((skill) => skill.files && Object.keys(skill.files).length ? { name: skill.name, files: skill.files } : { name: skill.name });
}
function ownedSkillsConflictErrors(owners) {
  const errors = [];
  const first = /* @__PURE__ */ new Map();
  for (const owner of owners) {
    for (const skill of owner.skills) {
      const signature = JSON.stringify(Object.keys(skill.files).sort().map((key) => [key, skill.files[key]]));
      const hit = first.get(skill.name);
      if (!hit) {
        first.set(skill.name, { label: owner.label, signature });
        continue;
      }
      if (hit.signature !== signature) {
        errors.push(`Skill「${skill.name}」在本次复制中由 ${hit.label} 与 ${owner.label} 同时声明，且内容不同；写盘会撞目录，请改成不同名字或统一内容。`);
      }
    }
  }
  return errors;
}
const BINARY_EXTENSIONS = /* @__PURE__ */ new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "ico",
  "pdf",
  "zip",
  "gz",
  "tgz",
  "tar",
  "7z",
  "rar",
  "exe",
  "dll",
  "so",
  "dylib",
  "bin",
  "woff",
  "woff2",
  "ttf",
  "otf",
  "mp3",
  "mp4",
  "mov",
  "sqlite",
  "db"
]);
function looksBinary(path, content) {
  if (content.includes("\0")) return true;
  const ext = String(path || "").split(".").pop()?.toLowerCase() || "";
  if (BINARY_EXTENSIONS.has(ext)) return true;
  if (!content.length) return false;
  let control = 0;
  for (let i = 0; i < content.length; i++) {
    const code = content.charCodeAt(i);
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) control++;
  }
  return control / content.length > 0.1;
}
function skillFromUpload(entries) {
  const errors = [];
  const files = {};
  const JUNK = [".DS_Store", "Thumbs.db"];
  const list = (Array.isArray(entries) ? entries : []).map((entry) => ({ path: String(entry?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, ""), content: String(entry?.content ?? "") })).filter((entry) => entry.path !== "" && !JUNK.includes(entry.path.split("/").pop() || ""));
  if (!list.length) return { ok: false, errors: ["没有读到任何文件。"], name: "", files };
  const segments = list.map((entry) => entry.path.split("/"));
  const stripRoot = segments[0].length > 1 && segments.every((parts) => parts.length > 1 && parts[0] === segments[0][0]);
  for (const entry of list) {
    const relative = stripRoot ? entry.path.split("/").slice(1).join("/") : entry.path;
    const pathError = skillFilePathError(relative);
    if (pathError) {
      errors.push(pathError);
      continue;
    }
    if (looksBinary(relative, entry.content)) {
      errors.push(`文件「${relative}」不是文本文件，暂不支持带二进制内容的 Skill。`);
      continue;
    }
    files[relative] = entry.content;
  }
  if (errors.length) return { ok: false, errors, name: "", files };
  if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) {
    errors.push("选中的目录里没有顶层的 SKILL.md。");
    return { ok: false, errors, name: "", files };
  }
  const header = parseSkillFrontmatter(files["SKILL.md"]);
  if (!header) return { ok: false, errors: [...errors, "SKILL.md 开头必须有 --- 包起来的 YAML 文件头。"], name: "", files };
  const name = String(header.name || "").trim();
  if (!name) return { ok: false, errors: [...errors, "SKILL.md 文件头缺少 name。"], name: "", files };
  if (!SKILL_NAME_RE.test(name)) {
    return { ok: false, errors: [...errors, `SKILL.md 文件头 name「${name}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`], name: "", files };
  }
  if (!String(header.description || "").trim()) return { ok: false, errors: [...errors, "SKILL.md 文件头缺少 description。"], name: "", files };
  const checked = validateOwnedSkills([{ name, files }]);
  if (!checked.ok) return { ok: false, errors: checked.errors, name: "", files };
  return { ok: true, errors: [], name: checked.skills[0].name, files: checked.skills[0].files };
}
function mergeSkillSelection(input) {
  const base = new Set(input.baseNames || []);
  const previousOwned = new Set(input.previousOwnedNames || []);
  const keep = (input.skills || []).map((name) => String(name || "").trim()).filter((name) => name && !base.has(name) && !previousOwned.has(name));
  return [...new Set([...keep, ...input.selectedBase || [], ...input.ownedNames || []].map((name) => String(name || "").trim()).filter(Boolean))];
}
const SKILL_SOURCES = ["A", "B", "C", "D"];
function normalizeSkillSources(raw) {
  const set = /* @__PURE__ */ new Set();
  for (const item of Array.isArray(raw) ? raw : [raw]) set.add(String(item ?? "").trim().toUpperCase());
  return SKILL_SOURCES.filter((source) => set.has(source));
}
function skillMatchesSource(entry, source) {
  if (source === "all") return true;
  return normalizeSkillSources(entry?.sources).includes(source);
}
function filterSkillEntriesBySource(entries, source) {
  return (Array.isArray(entries) ? entries : []).filter((entry) => skillMatchesSource(entry, source));
}
function searchSkillEntries(entries, query) {
  const needle = String(query || "").trim().toLowerCase();
  if (!needle) return [...Array.isArray(entries) ? entries : []];
  return (Array.isArray(entries) ? entries : []).filter((entry) => `${String(entry?.name || "")} ${String(entry?.description || "")}`.toLowerCase().includes(needle));
}
function sortSkillEntries(entries, mode) {
  const list = [...Array.isArray(entries) ? entries : []];
  if (mode === "refs") {
    list.sort((a, b) => (Array.isArray(b?.refs) ? b.refs.length : 0) - (Array.isArray(a?.refs) ? a.refs.length : 0) || String(a?.name || "").localeCompare(String(b?.name || "")));
    return list;
  }
  list.sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || "")));
  return list;
}
function skillRefIdentity(ref) {
  const kind = String(ref?.kind || "");
  const who = kind === "agent" ? String(ref?.name || "") : `${String(ref?.graphName || "")}/${String(ref?.nodeKey || "")}`;
  return `${String(ref?.scope || "")}:${kind}:${who}`;
}
function skillRefsExceptOwners(refs, owners) {
  const ownerKeys = new Set((Array.isArray(owners) ? owners : []).map((item) => skillRefIdentity(item)));
  return (Array.isArray(refs) ? refs : []).filter((item) => item && typeof item === "object" && !ownerKeys.has(skillRefIdentity(item)));
}
function countSkillSources(entries, scope) {
  const list = Array.isArray(entries) ? entries : [];
  const keys = scope === "workspace" ? ["all", "A", "B", "C", "D"] : ["all", "A", "C", "D"];
  const out = {};
  for (const key of keys) out[key] = key === "all" ? list.length : list.filter((e) => skillMatchesSource(e, key)).length;
  return out;
}
async function resolveSkillsStats(input) {
  const { scope, sessionId, boundSessionId, workspaceStats, globalStats } = input;
  const loadGlobal = async () => {
    if (!globalStats) throw new Error("skills.stats failed");
    return { data: await globalStats() };
  };
  const loadWorkspace = async () => {
    if (!workspaceStats) throw new Error("skills.stats failed");
    const r = await workspaceStats(String(boundSessionId || ""));
    if (!r || !r.ok) throw new Error(r && r.error || "skills.stats failed");
    return { data: r.data };
  };
  if (scope === "workspace" && boundSessionId) {
    try {
      const { data } = await loadWorkspace();
      return { ok: true, data, workspaceFallback: false };
    } catch (error) {
      return { ok: false, workspaceFallback: false, error: String(error && error.message || error) };
    }
  }
  if (boundSessionId && workspaceStats) {
    try {
      const { data } = await loadWorkspace();
      return { ok: true, data, workspaceFallback: false };
    } catch {
      try {
        const { data } = await loadGlobal();
        return { ok: true, data, workspaceFallback: true };
      } catch (error) {
        return { ok: false, workspaceFallback: true, error: String(error && error.message || error) };
      }
    }
  }
  try {
    const { data } = await loadGlobal();
    return { ok: true, data, workspaceFallback: false };
  } catch (error) {
    return { ok: false, workspaceFallback: false, error: String(error && error.message || error) };
  }
}
export {
  BINARY_EXTENSIONS,
  RESERVED_SKILL_SOURCES,
  SKILL_NAME_RE,
  SKILL_SOURCES,
  compactOwnedSkills,
  countSkillSources,
  embeddedOwnedSkillNames,
  filterSkillEntriesBySource,
  looksBinary,
  mergeSkillSelection,
  normalizeSkillSources,
  ownedSkillNames,
  ownedSkillNamesNeedingCatalog,
  ownedSkillsConflictErrors,
  ownedSkillsNameJson,
  parseOwnedSkills,
  parseSkillFrontmatter,
  resolveSkillsStats,
  searchSkillEntries,
  skillDescriptionOf,
  skillFilePathError,
  skillFromUpload,
  skillMatchesSource,
  skillRefIdentity,
  skillRefsExceptOwners,
  sortSkillEntries,
  validateOwnedSkillRefs,
  validateOwnedSkills
};
