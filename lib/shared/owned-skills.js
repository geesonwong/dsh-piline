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
function skillFilePathError(path) {
  const value = String(path ?? "");
  if (value === "") return "\u6587\u4EF6\u8DEF\u5F84\u4E0D\u80FD\u4E3A\u7A7A\u3002";
  if (value.includes("..")) return `\u6587\u4EF6\u8DEF\u5F84\u300C${value}\u300D\u542B \u201C..\u201D\uFF0C\u7981\u6B62\u8DEF\u5F84\u7A7F\u8D8A\u3002`;
  if (value.startsWith("/")) return `\u6587\u4EF6\u8DEF\u5F84\u300C${value}\u300D\u4E0D\u80FD\u4EE5 / \u5F00\u5934\uFF0C\u5FC5\u987B\u662F\u76F8\u5BF9\u8DEF\u5F84\u3002`;
  if (value.includes("\\")) return `\u6587\u4EF6\u8DEF\u5F84\u300C${value}\u300D\u4E0D\u80FD\u542B\u53CD\u659C\u6760\uFF0C\u8DEF\u5F84\u5206\u9694\u7B26\u7EDF\u4E00\u7528 /\u3002`;
  if (value.includes("\0")) return `\u6587\u4EF6\u8DEF\u5F84\u300C${value}\u300D\u4E0D\u80FD\u542B\u7A7A\u5B57\u8282\u3002`;
  if (value.endsWith("/")) return `\u6587\u4EF6\u8DEF\u5F84\u300C${value}\u300D\u662F\u76EE\u5F55\uFF0C\u4E0D\u662F\u6587\u4EF6\u3002`;
  if (value.split("/").some((segment) => segment === "" || segment === ".")) {
    return `\u6587\u4EF6\u8DEF\u5F84\u300C${value}\u300D\u4E0D\u5408\u6CD5\uFF1A\u4E0D\u80FD\u6709\u7A7A\u6BB5\u6216 \u201C.\u201D\u3002`;
  }
  return null;
}
function validateOwnedSkills(input, options = {}) {
  const label = options.label ? `${options.label}\uFF1A` : "";
  const reserved = new Set(options.reservedNames || []);
  const errors = [];
  const skills = [];
  if (input === void 0 || input === null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return { ok: false, errors: [`${label}ownedSkills \u4E0D\u662F\u5408\u6CD5 JSON\u3002`], skills };
    }
  }
  if (!Array.isArray(value)) {
    return { ok: false, errors: [`${label}ownedSkills \u5FC5\u987B\u662F\u6570\u7EC4\u3002`], skills };
  }
  const seenNames = /* @__PURE__ */ new Set();
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${where} \u5FC5\u987B\u662F { name, files } \u5BF9\u8C61\u3002`);
      return;
    }
    if (typeof item.name !== "string" || !item.name.trim()) {
      errors.push(`${where} \u7F3A\u5C11 name\u3002`);
      return;
    }
    const files = item.files;
    if (!files || typeof files !== "object" || Array.isArray(files)) {
      errors.push(`${where}\uFF08${item.name}\uFF09\u7F3A\u5C11 files \u5BF9\u8C61\u3002`);
      return;
    }
    const paths = Object.keys(files);
    let filesOk = true;
    for (const path of paths) {
      const pathError = skillFilePathError(path);
      if (pathError) {
        errors.push(`${where}\uFF08${item.name}\uFF09${pathError}`);
        filesOk = false;
      } else if (typeof files[path] !== "string") {
        errors.push(`${where}\uFF08${item.name}\uFF09\u7684\u6587\u4EF6\u300C${path}\u300D\u5185\u5BB9\u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u3002`);
        filesOk = false;
      }
    }
    if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) {
      errors.push(`${where}\uFF08${item.name}\uFF09files \u91CC\u5FC5\u987B\u6709 SKILL.md\u3002`);
      return;
    }
    if (typeof files["SKILL.md"] !== "string") return;
    const header = parseSkillFrontmatter(files["SKILL.md"]);
    if (!header) {
      errors.push(`${where}\uFF08${item.name}\uFF09SKILL.md \u5F00\u5934\u5FC5\u987B\u6709 --- \u5305\u8D77\u6765\u7684 YAML \u6587\u4EF6\u5934\u3002`);
      return;
    }
    const effectiveName = String(header.name || "").trim();
    if (!effectiveName) {
      errors.push(`${where}\uFF08${item.name}\uFF09SKILL.md \u6587\u4EF6\u5934\u7F3A\u5C11 name\u3002`);
      return;
    }
    if (!SKILL_NAME_RE.test(effectiveName)) {
      errors.push(`${where} SKILL.md \u6587\u4EF6\u5934 name\u300C${effectiveName}\u300D\u4E0D\u5408\u6CD5\uFF1A\u53EA\u5141\u8BB8\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u4E0E\u5355\u4E2A\u8FDE\u5B57\u7B26\uFF08${SKILL_NAME_RE}\uFF09\u3002`);
      return;
    }
    if (!String(header.description || "").trim()) {
      errors.push(`${where}\uFF08${effectiveName}\uFF09SKILL.md \u6587\u4EF6\u5934\u7F3A\u5C11 description\u3002`);
      return;
    }
    if (seenNames.has(effectiveName)) {
      errors.push(`${where} \u6280\u80FD\u540D\u300C${effectiveName}\u300D\u5728\u540C\u4E00\u4E3B\u4EBA\u5185\u91CD\u590D\u3002`);
      return;
    }
    seenNames.add(effectiveName);
    if (reserved.has(effectiveName)) {
      errors.push(`${where} \u6280\u80FD\u540D\u300C${effectiveName}\u300D\u4E0E\u5BBF\u4E3B\u5DF2\u6709\u6280\u80FD\u540C\u540D\uFF08\u7CFB\u7EDF\u76EE\u5F55 / \u8FD0\u884C\u65F6\u6CE8\u518C\uFF09\uFF0C\u4F1A\u9759\u9ED8\u8986\u76D6\u6216\u5931\u6548\u3002`);
    }
    if (!filesOk) return;
    skills.push({ name: effectiveName, files: { ...files } });
  });
  return { ok: errors.length === 0, errors, skills };
}
function validateOwnedSkillRefs(input, options = {}) {
  const label = options.label ? `${options.label}\uFF1A` : "";
  const errors = [];
  const skills = [];
  if (input === void 0 || input === null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return { ok: false, errors: [`${label}ownedSkills \u4E0D\u662F\u5408\u6CD5 JSON\u3002`], skills };
    }
  }
  if (!Array.isArray(value)) return { ok: false, errors: [`${label}ownedSkills \u5FC5\u987B\u662F\u6570\u7EC4\u3002`], skills };
  const seen = /* @__PURE__ */ new Set();
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${where} \u5FC5\u987B\u662F { name } \u6216 { name, files } \u5BF9\u8C61\u3002`);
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
        errors.push(`${where} \u6280\u80FD\u540D\u300C${skill.name}\u300D\u5728\u540C\u4E00\u4E3B\u4EBA\u5185\u91CD\u590D\u3002`);
        return;
      }
      seen.add(skill.name);
      skills.push(skill);
      return;
    }
    const name = String(item.name || "").trim();
    if (!name) {
      errors.push(`${where} \u7F3A\u5C11 name\u3002`);
      return;
    }
    if (!SKILL_NAME_RE.test(name)) {
      errors.push(`${where} \u6280\u80FD\u540D\u300C${name}\u300D\u4E0D\u5408\u6CD5\uFF1A\u53EA\u5141\u8BB8\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u4E0E\u5355\u4E2A\u8FDE\u5B57\u7B26\uFF08${SKILL_NAME_RE}\uFF09\u3002`);
      return;
    }
    if (seen.has(name)) {
      errors.push(`${where} \u6280\u80FD\u540D\u300C${name}\u300D\u5728\u540C\u4E00\u4E3B\u4EBA\u5185\u91CD\u590D\u3002`);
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
        errors.push(`\u6280\u80FD\u300C${skill.name}\u300D\u5728\u672C\u6B21\u590D\u5236\u4E2D\u7531 ${hit.label} \u4E0E ${owner.label} \u540C\u65F6\u58F0\u660E\uFF0C\u4E14\u5185\u5BB9\u4E0D\u540C\uFF1B\u5199\u76D8\u4F1A\u649E\u76EE\u5F55\uFF0C\u8BF7\u6539\u6210\u4E0D\u540C\u540D\u5B57\u6216\u7EDF\u4E00\u5185\u5BB9\u3002`);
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
  if (!list.length) return { ok: false, errors: ["\u6CA1\u6709\u8BFB\u5230\u4EFB\u4F55\u6587\u4EF6\u3002"], name: "", files };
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
      errors.push(`\u6587\u4EF6\u300C${relative}\u300D\u4E0D\u662F\u6587\u672C\u6587\u4EF6\uFF0C\u6682\u4E0D\u652F\u6301\u5E26\u4E8C\u8FDB\u5236\u5185\u5BB9\u7684\u6280\u80FD\u3002`);
      continue;
    }
    files[relative] = entry.content;
  }
  if (errors.length) return { ok: false, errors, name: "", files };
  if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) {
    errors.push("\u9009\u4E2D\u7684\u76EE\u5F55\u91CC\u6CA1\u6709\u9876\u5C42\u7684 SKILL.md\u3002");
    return { ok: false, errors, name: "", files };
  }
  const header = parseSkillFrontmatter(files["SKILL.md"]);
  if (!header) return { ok: false, errors: [...errors, "SKILL.md \u5F00\u5934\u5FC5\u987B\u6709 --- \u5305\u8D77\u6765\u7684 YAML \u6587\u4EF6\u5934\u3002"], name: "", files };
  const name = String(header.name || "").trim();
  if (!name) return { ok: false, errors: [...errors, "SKILL.md \u6587\u4EF6\u5934\u7F3A\u5C11 name\u3002"], name: "", files };
  if (!SKILL_NAME_RE.test(name)) {
    return { ok: false, errors: [...errors, `SKILL.md \u6587\u4EF6\u5934 name\u300C${name}\u300D\u4E0D\u5408\u6CD5\uFF1A\u53EA\u5141\u8BB8\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u4E0E\u5355\u4E2A\u8FDE\u5B57\u7B26\uFF08${SKILL_NAME_RE}\uFF09\u3002`], name: "", files };
  }
  if (!String(header.description || "").trim()) return { ok: false, errors: [...errors, "SKILL.md \u6587\u4EF6\u5934\u7F3A\u5C11 description\u3002"], name: "", files };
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
function skillKindOf(entry, scope) {
  if (scope !== "workspace") return ["base"];
  if (typeof entry?.source === "string") return ["base"];
  const kinds = [];
  const owners = Array.isArray(entry?.owners) ? entry.owners : [];
  if (owners.some((o) => o && o.kind === "agent")) kinds.push("agent");
  if (owners.some((o) => o && o.kind === "node")) kinds.push("node");
  if (entry?.onDisk === false) kinds.push("missing");
  else if (!owners.length) kinds.push("unowned");
  return kinds;
}
function skillMatchesType(entry, type, scope) {
  if (type === "all") return true;
  const refs = Array.isArray(entry?.refs) ? entry.refs : [];
  if (scope !== "workspace") {
    if (type === "base") return true;
    if (type === "ref-global") return refs.some((r) => r && r.scope === "global");
    if (type === "ref-workspace") return refs.some((r) => r && r.scope === "workspace");
    if (type === "unreferenced") return refs.length === 0;
    return false;
  }
  if (type === "ref-global") return refs.some((r) => r && r.scope === "global");
  if (type === "ref-workspace") return refs.some((r) => r && r.scope === "workspace");
  if (type === "unreferenced") return refs.length === 0;
  if (type === "base") return typeof entry?.source === "string" && refs.some((r) => r && r.scope === "workspace");
  return skillKindOf(entry, scope).includes(type);
}
function searchSkillEntries(entries, query) {
  const needle = String(query || "").trim().toLowerCase();
  if (!needle) return [...Array.isArray(entries) ? entries : []];
  return (Array.isArray(entries) ? entries : []).filter((entry) => `${String(entry?.name || "")} ${String(entry?.description || "")}`.toLowerCase().includes(needle));
}
function filterSkillSources(entries, sources) {
  const wanted = (Array.isArray(sources) ? sources : []).filter(Boolean);
  if (!wanted.length) return [...Array.isArray(entries) ? entries : []];
  const set = new Set(wanted);
  return (Array.isArray(entries) ? entries : []).filter((entry) => set.has(String(entry?.source || "")));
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
function groupSkillRefs(refs) {
  const out = { global: [], workspace: [] };
  for (const ref of Array.isArray(refs) ? refs : []) {
    if (!ref || typeof ref !== "object") continue;
    if (ref.scope === "global") out.global.push(ref);
    else if (ref.scope === "workspace") out.workspace.push(ref);
  }
  return out;
}
function countSkillTypes(entries, scope) {
  const list = Array.isArray(entries) ? entries : [];
  const types = scope === "workspace" ? ["all", "agent", "node", "unowned", "base"] : ["all", "base", "ref-global", "ref-workspace", "unreferenced"];
  const out = {};
  for (const type of types) out[type] = type === "all" ? list.length : list.filter((e) => skillMatchesType(e, type, scope)).length;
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
  RESERVED_SKILL_SOURCES,
  SKILL_NAME_RE,
  compactOwnedSkills,
  countSkillTypes,
  filterSkillSources,
  groupSkillRefs,
  looksBinary,
  mergeSkillSelection,
  ownedSkillNames,
  ownedSkillsConflictErrors,
  ownedSkillsNameJson,
  parseOwnedSkills,
  parseSkillFrontmatter,
  resolveSkillsStats,
  searchSkillEntries,
  skillDescriptionOf,
  skillFilePathError,
  skillFromUpload,
  skillKindOf,
  skillMatchesType,
  sortSkillEntries,
  validateOwnedSkillRefs,
  validateOwnedSkills
};
