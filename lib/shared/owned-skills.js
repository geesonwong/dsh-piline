const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED_SKILL_SOURCES = ["user-agents", "user-dsh", "bundled", "runtime"];
const SKILL_SOURCES = ["A", "B", "C", "D"];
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
const isObj = (v) => Boolean(v && typeof v === "object" && !Array.isArray(v));
const hasFiles = (s) => Boolean(s.files && Object.keys(s.files).length);
function parseSkillFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(String(text ?? ""));
  if (!match) return null;
  const header = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let val = kv[2].trim();
    if (val.length >= 2 && (val.startsWith('"') && val.endsWith('"') || val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    header[kv[1]] = val;
  }
  return header;
}
const skillDescriptionOf = (files) => isObj(files) ? String(parseSkillFrontmatter(files["SKILL.md"])?.description || "").trim() : "";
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
    if (!isObj(item)) continue;
    const files = {};
    if (isObj(item.files)) {
      for (const [k, v] of Object.entries(item.files)) if (typeof v === "string") files[k] = v;
    }
    const headerName = files["SKILL.md"] ? String(parseSkillFrontmatter(files["SKILL.md"])?.name || "").trim() : "";
    out.push({ name: headerName || (typeof item.name === "string" ? item.name : ""), files });
  }
  return out;
}
function collectNames(raw, pred) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const s of parseOwnedSkills(raw)) {
    const name = String(s.name || "").trim();
    if (!name || seen.has(name) || pred && !pred(s)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}
const ownedSkillNames = (raw) => collectNames(raw);
const ownedSkillsNameJson = (raw) => JSON.stringify(collectNames(raw).map((name) => ({ name })));
const ownedSkillNamesNeedingCatalog = (raw) => collectNames(raw, (s) => !hasFiles(s));
const embeddedOwnedSkillNames = (raw) => collectNames(raw, hasFiles);
function skillFilePathError(path) {
  const v = String(path ?? "");
  if (!v) return "文件路径不能为空。";
  if (v.includes("..")) return `文件路径「${v}」含 “..”，禁止路径穿越。`;
  if (v.startsWith("/")) return `文件路径「${v}」不能以 / 开头，必须是相对路径。`;
  if (v.includes("\\")) return `文件路径「${v}」不能含反斜杠，路径分隔符统一用 /。`;
  if (v.includes("\0")) return `文件路径「${v}」不能含空字节。`;
  if (v.endsWith("/")) return `文件路径「${v}」是目录，不是文件。`;
  if (v.split("/").some((seg) => seg === "" || seg === ".")) return `文件路径「${v}」不合法：不能有空段或 “.”。`;
  return null;
}
function validateSkillList(input, opts = {}) {
  const label = opts.label ? `${opts.label}：` : "";
  const reserved = new Set(opts.reservedNames || []);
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
  const checkName = (where, rawName, kind) => {
    if (!rawName) {
      errors.push(`${where} ${kind}缺少 name。`);
      return false;
    }
    if (!SKILL_NAME_RE.test(rawName)) {
      errors.push(`${where} ${kind}「${rawName}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`);
      return false;
    }
    if (seen.has(rawName)) {
      errors.push(`${where} Skill 名「${rawName}」在同一主人内重复。`);
      return false;
    }
    seen.add(rawName);
    return true;
  };
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!isObj(item)) {
      errors.push(`${where} 必须是 ${opts.allowRefs ? "{ name } 或 " : ""}{ name, files } 对象。`);
      return;
    }
    const files = isObj(item.files) ? item.files : null;
    const hasContent = Boolean(files && Object.keys(files).some((k) => typeof files[k] === "string" && files[k].length > 0));
    if (opts.allowRefs && !hasContent) {
      const name = String(item.name || "").trim();
      if (checkName(where, name, "Skill 名")) skills.push({ name, files: {} });
      return;
    }
    if (typeof item.name !== "string" || !item.name.trim()) {
      errors.push(`${where} 缺少 name。`);
      return;
    }
    if (!files) {
      errors.push(`${where}（${item.name}）缺少 files 对象。`);
      return;
    }
    let filesOk = true;
    for (const p of Object.keys(files)) {
      const err = skillFilePathError(p);
      if (err) {
        errors.push(`${where}（${item.name}）${err}`);
        filesOk = false;
      } else if (typeof files[p] !== "string") {
        errors.push(`${where}（${item.name}）的文件「${p}」内容必须是字符串。`);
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
    const eff = String(header.name || "").trim();
    if (!checkName(where, eff, "SKILL.md 文件头 name")) return;
    if (!String(header.description || "").trim()) {
      errors.push(`${where}（${eff}）SKILL.md 文件头缺少 description。`);
      return;
    }
    if (reserved.has(eff)) errors.push(`${where} Skill 名「${eff}」与宿主已有 Skill 同名（系统目录 / 运行时注册），会静默覆盖或失效。`);
    if (filesOk) skills.push({ name: eff, files: { ...files } });
  });
  return { ok: errors.length === 0, errors, skills };
}
const validateOwnedSkills = (input, options = {}) => validateSkillList(input, { ...options, allowRefs: false });
const validateOwnedSkillRefs = (input, options = {}) => validateSkillList(input, { ...options, allowRefs: true });
const compactOwnedSkills = (skills) => (Array.isArray(skills) ? skills : []).map((s) => hasFiles(s) ? { name: s.name, files: s.files } : { name: s.name });
function ownedSkillsConflictErrors(owners) {
  const errors = [];
  const first = /* @__PURE__ */ new Map();
  for (const owner of owners) {
    for (const skill of owner.skills) {
      const signature = JSON.stringify(Object.keys(skill.files).sort().map((k) => [k, skill.files[k]]));
      const hit = first.get(skill.name);
      if (!hit) first.set(skill.name, { label: owner.label, signature });
      else if (hit.signature !== signature) {
        errors.push(`Skill「${skill.name}」在本次复制中由 ${hit.label} 与 ${owner.label} 同时声明，且内容不同；写盘会撞目录，请改成不同名字或统一内容。`);
      }
    }
  }
  return errors;
}
function looksBinary(path, content) {
  if (content.includes("\0")) return true;
  if (BINARY_EXTENSIONS.has(String(path || "").split(".").pop()?.toLowerCase() || "")) return true;
  if (!content.length) return false;
  let ctrl = 0;
  for (let i = 0; i < content.length; i++) {
    const c = content.charCodeAt(i);
    if (c < 32 && c !== 9 && c !== 10 && c !== 13) ctrl++;
  }
  return ctrl / content.length > 0.1;
}
function skillFromUpload(entries) {
  const errors = [];
  const files = {};
  const list = (Array.isArray(entries) ? entries : []).map((e) => ({ path: String(e?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, ""), content: String(e?.content ?? "") })).filter((e) => e.path !== "" && ![".DS_Store", "Thumbs.db"].includes(e.path.split("/").pop() || ""));
  if (!list.length) return { ok: false, errors: ["没有读到任何文件。"], name: "", files };
  const segs = list.map((e) => e.path.split("/"));
  const stripRoot = segs[0].length > 1 && segs.every((p) => p.length > 1 && p[0] === segs[0][0]);
  for (const e of list) {
    const rel = stripRoot ? e.path.split("/").slice(1).join("/") : e.path;
    const err = skillFilePathError(rel);
    if (err) errors.push(err);
    else if (looksBinary(rel, e.content)) errors.push(`文件「${rel}」不是文本文件，暂不支持带二进制内容的 Skill。`);
    else files[rel] = e.content;
  }
  if (errors.length) return { ok: false, errors, name: "", files };
  if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) return { ok: false, errors: ["选中的目录里没有顶层的 SKILL.md。"], name: "", files };
  const checked = validateOwnedSkills([{ name: "__upload__", files }]);
  if (!checked.ok) return { ok: false, errors: checked.errors, name: "", files };
  return { ok: true, errors: [], name: checked.skills[0].name, files: checked.skills[0].files };
}
function mergeSkillSelection(input) {
  const drop = /* @__PURE__ */ new Set([...input.baseNames || [], ...input.previousOwnedNames || []]);
  const keep = (input.skills || []).map((n) => String(n || "").trim()).filter((n) => n && !drop.has(n));
  return [...new Set([...keep, ...input.selectedBase || [], ...input.ownedNames || []].map((n) => String(n || "").trim()).filter(Boolean))];
}
function normalizeSkillSources(raw) {
  const set = new Set((Array.isArray(raw) ? raw : [raw]).map((i) => String(i ?? "").trim().toUpperCase()));
  return SKILL_SOURCES.filter((s) => set.has(s));
}
const skillMatchesSource = (entry, source) => source === "all" || normalizeSkillSources(entry?.sources).includes(source);
const filterSkillEntriesBySource = (entries, source) => (Array.isArray(entries) ? entries : []).filter((e) => skillMatchesSource(e, source));
function searchSkillEntries(entries, query) {
  const list = Array.isArray(entries) ? entries : [];
  const needle = String(query || "").trim().toLowerCase();
  return needle ? list.filter((e) => `${String(e?.name || "")} ${String(e?.description || "")}`.toLowerCase().includes(needle)) : [...list];
}
function sortSkillEntries(entries, mode) {
  return [...Array.isArray(entries) ? entries : []].sort((a, b) => (mode === "refs" ? (Array.isArray(b?.refs) ? b.refs.length : 0) - (Array.isArray(a?.refs) ? a.refs.length : 0) : 0) || String(a?.name || "").localeCompare(String(b?.name || "")));
}
const skillRefIdentity = (ref) => `${String(ref?.scope || "")}:${String(ref?.kind || "")}:${ref?.kind === "agent" ? String(ref?.name || "") : `${String(ref?.graphName || "")}/${String(ref?.nodeKey || "")}`}`;
function skillRefsExceptOwners(refs, owners) {
  const ownerKeys = new Set((Array.isArray(owners) ? owners : []).map(skillRefIdentity));
  return (Array.isArray(refs) ? refs : []).filter((item) => isObj(item) && !ownerKeys.has(skillRefIdentity(item)));
}
function countSkillSources(entries, scope) {
  const list = Array.isArray(entries) ? entries : [];
  const keys = scope === "workspace" ? ["all", "A", "B", "C", "D"] : ["all", "A", "C", "D"];
  return Object.fromEntries(keys.map((k) => [k, k === "all" ? list.length : list.filter((e) => skillMatchesSource(e, k)).length]));
}
async function resolveSkillsStats(input) {
  const runGlobal = async (workspaceFallback) => {
    try {
      if (!input.globalStats) throw new Error("skills.stats failed");
      return { ok: true, data: await input.globalStats(), workspaceFallback };
    } catch (e) {
      return { ok: false, workspaceFallback, error: String(e?.message || e) };
    }
  };
  const runWs = async () => {
    if (!input.workspaceStats) throw new Error("skills.stats failed");
    const r = await input.workspaceStats(String(input.boundSessionId || ""));
    if (!r?.ok) throw new Error(r?.error || "skills.stats failed");
    return { ok: true, data: r.data, workspaceFallback: false };
  };
  if (input.scope === "workspace" && input.boundSessionId) {
    try {
      return await runWs();
    } catch (e) {
      return { ok: false, workspaceFallback: false, error: String(e?.message || e) };
    }
  }
  if (input.boundSessionId && input.workspaceStats) {
    try {
      return await runWs();
    } catch {
      return runGlobal(true);
    }
  }
  return runGlobal(false);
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
