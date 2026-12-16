import type { Row } from './action-contracts.js';
// Shared ownedSkills rules (Host + Web Client, zero Node/DOM deps).

export interface OwnedSkill { name: string; files: Record<string, string>; }

export interface SkillStatsRef { scope: string; kind: string; name?: string; displayName?: string; graphName?: string; nodeName?: string; nodeKey?: string; }

export type SkillSource = 'A' | 'B' | 'C' | 'D';

export const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const RESERVED_SKILL_SOURCES = ['user-agents', 'user-dsh', 'bundled', 'runtime'];

export const SKILL_SOURCES: SkillSource[] = ['A', 'B', 'C', 'D'];

export const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'pdf', 'zip', 'gz', 'tgz', 'tar',
  '7z', 'rar', 'exe', 'dll', 'so', 'dylib', 'bin', 'woff', 'woff2', 'ttf', 'otf',
  'mp3', 'mp4', 'mov', 'sqlite', 'db',
]);

const isObj = (v: unknown): v is Row => Boolean(v && typeof v === 'object' && !Array.isArray(v));

const hasFiles = (s: OwnedSkill) => Boolean(s.files && Object.keys(s.files).length);

export function parseSkillFrontmatter(text: unknown): Record<string, string> | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(String(text ?? ''));
  if (!match) return null;
  const header: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const raw = kv[2].trim();
    const quoted = raw.length >= 2 && ((raw[0] === '"' && raw.at(-1) === '"') || (raw[0] === "'" && raw.at(-1) === "'"));
    header[kv[1]] = quoted ? raw.slice(1, -1) : raw;
  }
  return header;
}

export const skillDescriptionOf = (files: unknown): string =>
  (isObj(files) ? String(parseSkillFrontmatter(files['SKILL.md'])?.description || '').trim() : '');

export function parseOwnedSkills(raw: unknown): OwnedSkill[] {
  let value = raw;
  if (typeof value === 'string') {
    try { value = value.trim() ? JSON.parse(value) : []; } catch { return []; }
  }
  if (!Array.isArray(value)) return [];
  const out: OwnedSkill[] = [];
  for (const item of value) {
    if (!isObj(item)) continue;
    const files: Record<string, string> = {};
    if (isObj(item.files)) {
      for (const [k, v] of Object.entries(item.files)) if (typeof v === 'string') files[k] = v;
    }
    const headerName = files['SKILL.md'] ? String(parseSkillFrontmatter(files['SKILL.md'])?.name || '').trim() : '';
    out.push({ name: headerName || (typeof item.name === 'string' ? item.name : ''), files });
  }
  return out;
}

function collectNames(raw: unknown, pred?: (s: OwnedSkill) => boolean): string[] {
  const seen = new Set<string>();
  for (const s of parseOwnedSkills(raw)) {
    const name = String(s.name || '').trim();
    if (name && (!pred || pred(s))) seen.add(name);
  }
  return [...seen];
}

export const ownedSkillNames = (raw: unknown): string[] => collectNames(raw);

export const ownedSkillsNameJson = (raw: unknown): string => JSON.stringify(collectNames(raw).map(name => ({ name })));

export const ownedSkillNamesNeedingCatalog = (raw: unknown): string[] => collectNames(raw, s => !hasFiles(s));

export const embeddedOwnedSkillNames = (raw: unknown): string[] => collectNames(raw, hasFiles);

export function skillFilePathError(path: string): string | null {
  const v = String(path ?? '');
  if (!v) return '文件路径不能为空。';
  if (v.includes('..')) return `文件路径「${v}」含 “..”，禁止路径穿越。`;
  if (v.startsWith('/')) return `文件路径「${v}」不能以 / 开头，必须是相对路径。`;
  if (v.includes('\\')) return `文件路径「${v}」不能含反斜杠，路径分隔符统一用 /。`;
  if (v.includes('\0')) return `文件路径「${v}」不能含空字节。`;
  if (v.endsWith('/')) return `文件路径「${v}」是目录，不是文件。`;
  if (v.split('/').some(seg => seg === '' || seg === '.')) return `文件路径「${v}」不合法：不能有空段或 “.”。`;
  return null;
}

function validateSkillList(input: unknown, opts: { reservedNames?: Iterable<string>; label?: string; allowRefs?: boolean } = {}) {
  const label = opts.label ? `${opts.label}：` : '';
  const reserved = new Set(opts.reservedNames || []);
  const errors: string[] = [];
  const skills: OwnedSkill[] = [];
  if (input == null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === 'string') {
    try { value = value.trim() ? JSON.parse(value) : []; } catch { return { ok: false, errors: [`${label}ownedSkills 不是合法 JSON。`], skills }; }
  }
  if (!Array.isArray(value)) return { ok: false, errors: [`${label}ownedSkills 必须是数组。`], skills };
  const seen = new Set<string>();
  const fail = (msg: string) => { errors.push(msg); return false; };
  const checkName = (where: string, rawName: string, kind: string) => {
    if (!rawName) return fail(`${where} ${kind}缺少 name。`);
    if (!SKILL_NAME_RE.test(rawName)) return fail(`${where} ${kind}「${rawName}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`);
    if (seen.has(rawName)) return fail(`${where} Skill 名「${rawName}」在同一主人内重复。`);
    seen.add(rawName);
    return true;
  };
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!isObj(item)) return void fail(`${where} 必须是 ${opts.allowRefs ? '{ name } 或 ' : ''}{ name, files } 对象。`);
    const files = isObj(item.files) ? item.files : null;
    const hasContent = Boolean(files && Object.keys(files).some(k => typeof files[k] === 'string' && files[k].length > 0));
    if (opts.allowRefs && !hasContent) {
      const name = String(item.name || '').trim();
      if (checkName(where, name, 'Skill 名')) skills.push({ name, files: {} });
      return;
    }
    if (typeof item.name !== 'string' || !item.name.trim()) return void fail(`${where} 缺少 name。`);
    if (!files) return void fail(`${where}（${item.name}）缺少 files 对象。`);
    let filesOk = true;
    for (const p of Object.keys(files)) {
      const err = skillFilePathError(p);
      if (err) filesOk = fail(`${where}（${item.name}）${err}`);
      else if (typeof files[p] !== 'string') filesOk = fail(`${where}（${item.name}）的文件「${p}」内容必须是字符串。`);
    }
    if (!Object.prototype.hasOwnProperty.call(files, 'SKILL.md')) return void fail(`${where}（${item.name}）files 里必须有 SKILL.md。`);
    if (typeof files['SKILL.md'] !== 'string') return;
    const header = parseSkillFrontmatter(files['SKILL.md']);
    if (!header) return void fail(`${where}（${item.name}）SKILL.md 开头必须有 --- 包起来的 YAML 文件头。`);
    const eff = String(header.name || '').trim();
    if (!checkName(where, eff, 'SKILL.md 文件头 name')) return;
    if (!String(header.description || '').trim()) return void fail(`${where}（${eff}）SKILL.md 文件头缺少 description。`);
    if (reserved.has(eff)) fail(`${where} Skill 名「${eff}」与宿主已有 Skill 同名（系统目录 / 运行时注册），会静默覆盖或失效。`);
    if (filesOk) skills.push({ name: eff, files: { ...(files as Record<string, string>) } });
  });
  return { ok: errors.length === 0, errors, skills };
}

export const validateOwnedSkills = (input: unknown, options: { reservedNames?: Iterable<string>; label?: string } = {}) =>
  validateSkillList(input, { ...options, allowRefs: false });

export const validateOwnedSkillRefs = (input: unknown, options: { label?: string; reservedNames?: Iterable<string> } = {}) =>
  validateSkillList(input, { ...options, allowRefs: true });

export const compactOwnedSkills = (skills: OwnedSkill[]): Array<{ name: string; files?: Record<string, string> }> =>
  (Array.isArray(skills) ? skills : []).map(s => (hasFiles(s) ? { name: s.name, files: s.files } : { name: s.name }));

export function ownedSkillsConflictErrors(owners: Array<{ label: string; skills: OwnedSkill[] }>): string[] {
  const errors: string[] = [];
  const first = new Map<string, { label: string; sig: string }>();
  for (const owner of owners) {
    for (const skill of owner.skills) {
      const sig = JSON.stringify(Object.keys(skill.files).sort().map(k => [k, skill.files[k]]));
      const hit = first.get(skill.name);
      if (!hit) first.set(skill.name, { label: owner.label, sig });
      else if (hit.sig !== sig) errors.push(`Skill「${skill.name}」在本次复制中由 ${hit.label} 与 ${owner.label} 同时声明，且内容不同；写盘会撞目录，请改成不同名字或统一内容。`);
    }
  }
  return errors;
}

export function looksBinary(path: string, content: string): boolean {
  if (content.includes('\0') || BINARY_EXTENSIONS.has(String(path || '').split('.').pop()?.toLowerCase() || '')) return true;
  if (!content.length) return false;
  return ((content.match(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g) || []).length / content.length) > 0.1;
}

export function skillFromUpload(entries: Array<{ path?: string; content?: string }>) {
  const errors: string[] = [];
  const files: Record<string, string> = {};
  const list = (Array.isArray(entries) ? entries : [])
    .map(e => ({ path: String(e?.path ?? '').replace(/\\/g, '/').replace(/^\/+/, ''), content: String(e?.content ?? '') }))
    .filter(e => e.path !== '' && !['.DS_Store', 'Thumbs.db'].includes(e.path.split('/').pop() || ''));
  if (!list.length) return { ok: false, errors: ['没有读到任何文件。'], name: '', files };
  const segs = list.map(e => e.path.split('/'));
  const stripRoot = segs[0].length > 1 && segs.every(p => p.length > 1 && p[0] === segs[0][0]);
  for (const e of list) {
    const rel = stripRoot ? e.path.split('/').slice(1).join('/') : e.path;
    const err = skillFilePathError(rel);
    if (err) errors.push(err);
    else if (looksBinary(rel, e.content)) errors.push(`文件「${rel}」不是文本文件，暂不支持带二进制内容的 Skill。`);
    else files[rel] = e.content;
  }
  if (errors.length) return { ok: false, errors, name: '', files };
  if (!Object.prototype.hasOwnProperty.call(files, 'SKILL.md')) return { ok: false, errors: ['选中的目录里没有顶层的 SKILL.md。'], name: '', files };
  const checked = validateOwnedSkills([{ name: '__upload__', files }]);
  return checked.ok ? { ok: true, errors: [], name: checked.skills[0].name, files: checked.skills[0].files } : { ok: false, errors: checked.errors, name: '', files };
}

export function mergeSkillSelection(input: { skills?: string[]; selectedBase?: string[]; ownedNames?: string[]; baseNames?: string[]; previousOwnedNames?: string[]; }): string[] {
  const drop = new Set([...(input.baseNames || []), ...(input.previousOwnedNames || [])]);
  const keep = (input.skills || []).map(n => String(n || '').trim()).filter(n => n && !drop.has(n));
  return [...new Set([...keep, ...(input.selectedBase || []), ...(input.ownedNames || [])].map(n => String(n || '').trim()).filter(Boolean))];
}

export const normalizeSkillSources = (raw: unknown): SkillSource[] => {
  const set = new Set((Array.isArray(raw) ? raw : [raw]).map(i => String(i ?? '').trim().toUpperCase()));
  return SKILL_SOURCES.filter(s => set.has(s));
};

export const skillMatchesSource = (entry: Row, source: string): boolean => source === 'all' || normalizeSkillSources(entry?.sources).includes(source as SkillSource);

export const filterSkillEntriesBySource = (entries: Row[], source: string): Row[] => (Array.isArray(entries) ? entries : []).filter(e => skillMatchesSource(e, source));

export const searchSkillEntries = (entries: Row[], query: string): Row[] => {
  const list = Array.isArray(entries) ? entries : [];
  const needle = String(query || '').trim().toLowerCase();
  return needle ? list.filter(e => `${String(e?.name || '')} ${String(e?.description || '')}`.toLowerCase().includes(needle)) : [...list];
};

export const sortSkillEntries = (entries: Row[], mode: string): Row[] =>
  [...(Array.isArray(entries) ? entries : [])].sort((a, b) => (mode === 'refs' ? ((b?.refs?.length || 0) - (a?.refs?.length || 0)) : 0) || String(a?.name || '').localeCompare(String(b?.name || '')));

export const skillRefIdentity = (ref: Row): string =>
  `${String(ref?.scope || '')}:${String(ref?.kind || '')}:${ref?.kind === 'agent' ? String(ref?.name || '') : `${String(ref?.graphName || '')}/${String(ref?.nodeKey || '')}`}`;

export const skillRefsExceptOwners = (refs: Row[], owners: Row[]): SkillStatsRef[] => {
  const ownerKeys = new Set((Array.isArray(owners) ? owners : []).map(skillRefIdentity));
  return ((Array.isArray(refs) ? refs : []).filter(item => isObj(item) && !ownerKeys.has(skillRefIdentity(item))) as SkillStatsRef[]);
};

export const countSkillSources = (entries: Row[], scope: string): Record<string, number> => {
  const list = Array.isArray(entries) ? entries : [];
  const keys = scope === 'workspace' ? ['all', 'A', 'B', 'C', 'D'] : ['all', 'A', 'C', 'D'];
  return Object.fromEntries(keys.map(k => [k, k === 'all' ? list.length : list.filter(e => skillMatchesSource(e, k)).length]));
};

export async function resolveSkillsStats(input: {
  scope: string; sessionId?: string; boundSessionId?: string | null;
  workspaceStats?: (sessionId: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>;
  globalStats?: () => Promise<unknown>;
}): Promise<{ ok: boolean; data?: unknown; workspaceFallback: boolean; error?: string }> {
  const runGlobal = async (workspaceFallback: boolean) => {
    try {
      if (!input.globalStats) throw new Error('skills.stats failed');
      return { ok: true, data: await input.globalStats(), workspaceFallback };
    } catch (e: unknown) { return { ok: false, workspaceFallback, error: String((e as Row)?.message || e) }; }
  };
  const runWs = async () => {
    if (!input.workspaceStats) throw new Error('skills.stats failed');
    const r = await input.workspaceStats(String(input.boundSessionId || ''));
    if (!r?.ok) throw new Error(r?.error || 'skills.stats failed');
    return { ok: true, data: r.data, workspaceFallback: false };
  };
  if (input.scope === 'workspace' && input.boundSessionId) {
    try { return await runWs(); } catch (e: unknown) { return { ok: false, workspaceFallback: false, error: String((e as Row)?.message || e) }; }
  }
  if (input.boundSessionId && input.workspaceStats) {
    try { return await runWs(); } catch { return runGlobal(true); }
  }
  return runGlobal(false);
}