// 归属技能（ownedSkills）的纯规则：宿主与浏览器客户端共用。
//
// 形状：[{ name, files: { 'SKILL.md': '<文本>', 'references/x.md': '<文本>' } }]
//
// 两处硬规矩来自第 0 阶段实测（2026-12-11）：
// 1. 技能名以 SKILL.md 文件头里的 name 为准，目录名不参与；写盘时目录名必须用文件头
//    声明的 name，调用方给的 name 只作形状检查，不当目录名。
// 2. 同名会按优先级静默覆盖：项目 `.agents/skills`(200) 盖系统(400/500/600)；插件运行时
//    注册的协议技能(250)反过来盖项目里的同名归属技能。因此写盘前必须比对宿主技能清单
//    （能拿到时）或退回扫系统目录 + 四个协议技能名。
//
// 本模块不依赖 node:* 与宿主模块，浏览器端直接 import 同一份规则，禁止另抄一套。

export interface OwnedSkill {
  name: string;
  files: Record<string, string>;
}

/** 技能名的唯一合法形态：小写字母/数字，单个连字符连接。 */
export const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** 宿主技能清单里会与项目归属技能争抢名字的来源。 */
export const RESERVED_SKILL_SOURCES = ['user-agents', 'user-dsh', 'bundled', 'runtime'];

/* SKILL.md 文件头：开头 --- 包起来的 YAML。只解析顶层 key: value，足以判定
   name/description 是否存在；引号去掉，块标量（`>` / `|`）保留标记即视为有值。 */
export function parseSkillFrontmatter(text: any): Record<string, string> | null {
  const raw = String(text ?? '');
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!match) return null;
  const header: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let value = kv[2].trim();
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1);
    }
    header[kv[1]] = value;
  }
  return header;
}

/** 技能简介：SKILL.md 文件头的 description（没有就空串）。 */
export function skillDescriptionOf(files: any): string {
  if (!files || typeof files !== 'object') return '';
  const header = parseSkillFrontmatter(files['SKILL.md']);
  return String(header?.description || '').trim();
}

/* 宽松读取：坏 JSON / 缺字段一律当作空列表，绝不因一行脏数据把面板打空。
   只保留字符串文件内容；名字留给校验决定（文件头优先）。 */
export function parseOwnedSkills(raw: any): OwnedSkill[] {
  let value = raw;
  if (typeof value === 'string') {
    try { value = value.trim() ? JSON.parse(value) : []; } catch { return []; }
  }
  if (!Array.isArray(value)) return [];
  const out: OwnedSkill[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const files: Record<string, string> = {};
    if (item.files && typeof item.files === 'object' && !Array.isArray(item.files)) {
      for (const [key, content] of Object.entries(item.files)) {
        if (typeof content === 'string') files[key] = content;
      }
    }
    /* 名字以 SKILL.md 文件头为准；工作区副本只有名字时退回字段值。 */
    const headerName = files['SKILL.md'] ? String(parseSkillFrontmatter(files['SKILL.md'])?.name || '').trim() : '';
    out.push({ name: headerName || (typeof item.name === 'string' ? item.name : ''), files });
  }
  return out;
}

/** 工作区副本只记名字：`[{ name }]`，不保存文件内容。 */
export function ownedSkillsNameJson(raw: any): string {
  const seen = new Set<string>();
  const names: Array<{ name: string }> = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push({ name });
  }
  return JSON.stringify(names);
}

/** 归属技能的名字列表（工作区副本的技能字段合并用）。 */
export function ownedSkillNames(raw: any): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

/** 发布清单核验用的名字：主人自带且内容已嵌入（files 非空）的技能天然存在，豁免；
    只记名字（工作区副本形态）的才需要对照宿主清单。 */
export function ownedSkillNamesNeedingCatalog(raw: any): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || '').trim();
    if (!name || seen.has(name)) continue;
    if (skill.files && Object.keys(skill.files).length) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

/** 内容已嵌入（files 非空）的归属技能名：发布校验把这一组整体视为已存在，
    即使同名也出现在 skills 引用列表或负责人技能字段里。 */
export function embeddedOwnedSkillNames(raw: any): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const skill of parseOwnedSkills(raw)) {
    const name = String(skill.name || '').trim();
    if (!name || seen.has(name)) continue;
    if (!skill.files || !Object.keys(skill.files).length) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

/** 单个文件键的拒绝规则；合法返回 null。宿主写盘与客户端上传共用同一份。 */
export function skillFilePathError(path: string): string | null {
  const value = String(path ?? '');
  if (value === '') return '文件路径不能为空。';
  if (value.includes('..')) return `文件路径「${value}」含 “..”，禁止路径穿越。`;
  if (value.startsWith('/')) return `文件路径「${value}」不能以 / 开头，必须是相对路径。`;
  if (value.includes('\\')) return `文件路径「${value}」不能含反斜杠，路径分隔符统一用 /。`;
  if (value.includes('\0')) return `文件路径「${value}」不能含空字节。`;
  if (value.endsWith('/')) return `文件路径「${value}」是目录，不是文件。`;
  if (value.split('/').some(segment => segment === '' || segment === '.')) {
    return `文件路径「${value}」不合法：不能有空段或 “.”。`;
  }
  return null;
}

/* 一条技能的全部拒绝规则。有效名字取 SKILL.md 文件头的 name（不是调用方字段）。
   返回的 skills 已按文件头 name 归一，可直接落盘或存库。 */
export function validateOwnedSkills(input: any, options: { reservedNames?: Iterable<string>; label?: string } = {}): {
  ok: boolean;
  errors: string[];
  skills: OwnedSkill[];
} {
  const label = options.label ? `${options.label}：` : '';
  const reserved = new Set(options.reservedNames || []);
  const errors: string[] = [];
  const skills: OwnedSkill[] = [];
  if (input === undefined || input === null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === 'string') {
    try { value = value.trim() ? JSON.parse(value) : []; } catch {
      return { ok: false, errors: [`${label}ownedSkills 不是合法 JSON。`], skills };
    }
  }
  if (!Array.isArray(value)) {
    return { ok: false, errors: [`${label}ownedSkills 必须是数组。`], skills };
  }
  const seenNames = new Set<string>();
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${where} 必须是 { name, files } 对象。`);
      return;
    }
    if (typeof item.name !== 'string' || !item.name.trim()) {
      errors.push(`${where} 缺少 name。`);
      return;
    }
    const files = item.files;
    if (!files || typeof files !== 'object' || Array.isArray(files)) {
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
      } else if (typeof files[path] !== 'string') {
        errors.push(`${where}（${item.name}）的文件「${path}」内容必须是字符串。`);
        filesOk = false;
      }
    }
    if (!Object.prototype.hasOwnProperty.call(files, 'SKILL.md')) {
      errors.push(`${where}（${item.name}）files 里必须有 SKILL.md。`);
      return;
    }
    if (typeof files['SKILL.md'] !== 'string') return; // 上面已点名
    const header = parseSkillFrontmatter(files['SKILL.md']);
    if (!header) {
      errors.push(`${where}（${item.name}）SKILL.md 开头必须有 --- 包起来的 YAML 文件头。`);
      return;
    }
    const effectiveName = String(header.name || '').trim();
    if (!effectiveName) {
      errors.push(`${where}（${item.name}）SKILL.md 文件头缺少 name。`);
      return;
    }
    if (!SKILL_NAME_RE.test(effectiveName)) {
      errors.push(`${where} SKILL.md 文件头 name「${effectiveName}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`);
      return;
    }
    if (!String(header.description || '').trim()) {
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
    skills.push({ name: effectiveName, files: { ...(files as Record<string, string>) } });
  });
  return { ok: errors.length === 0, errors, skills };
}

/* 工作区副本的归属技能字段：既接受第 1 阶段的工作区落库形态（含全文），也接受
   新形态（只记名字）。有摘要内容的条目按完整规则校验，只记名字的条目只校验名字。
   返回的 skills 里 name-only 条目的 files 为空对象，落库前用 compactOwnedSkills。 */
export function validateOwnedSkillRefs(input: any, options: { label?: string; reservedNames?: Iterable<string> } = {}): {
  ok: boolean;
  errors: string[];
  skills: OwnedSkill[];
} {
  const label = options.label ? `${options.label}：` : '';
  const errors: string[] = [];
  const skills: OwnedSkill[] = [];
  if (input === undefined || input === null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === 'string') {
    try { value = value.trim() ? JSON.parse(value) : []; } catch {
      return { ok: false, errors: [`${label}ownedSkills 不是合法 JSON。`], skills };
    }
  }
  if (!Array.isArray(value)) return { ok: false, errors: [`${label}ownedSkills 必须是数组。`], skills };
  const seen = new Set<string>();
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${where} 必须是 { name } 或 { name, files } 对象。`);
      return;
    }
    const files = (item.files && typeof item.files === 'object' && !Array.isArray(item.files)) ? item.files : null;
    const hasContent = !!files && Object.keys(files).some(key => typeof files[key] === 'string' && String(files[key]).length > 0);
    if (hasContent) {
      const checked = validateOwnedSkills([item], { reservedNames: options.reservedNames, label: label.replace(/：$/, '') });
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
    const name = String(item.name || '').trim();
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

/** 落库形态：有全文的保留 files，只有名字的压成 `{ name }`。 */
export function compactOwnedSkills(skills: OwnedSkill[]): Array<{ name: string; files?: Record<string, string> }> {
  return (Array.isArray(skills) ? skills : []).map(skill => (
    skill.files && Object.keys(skill.files).length ? { name: skill.name, files: skill.files } : { name: skill.name }
  ));
}

/* 同一次复制里不同主人声明了同名技能：同名同内容可以合并写一次；同名不同内容是真
   冲突，写盘会撞目录且内容二选一，必须停下点名。 */
export function ownedSkillsConflictErrors(owners: Array<{ label: string; skills: OwnedSkill[] }>): string[] {
  const errors: string[] = [];
  const first = new Map<string, { label: string; signature: string }>();
  for (const owner of owners) {
    for (const skill of owner.skills) {
      const signature = JSON.stringify(Object.keys(skill.files).sort().map(key => [key, skill.files[key]]));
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

/* 常见二进制扩展名（小写、不含点）：弹框只能编辑文本，命中即拒绝上传；
   预览读取按扩展名与空字节判定，二进制不进内容只记名字。 */
export const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'pdf', 'zip', 'gz', 'tgz', 'tar',
  '7z', 'rar', 'exe', 'dll', 'so', 'dylib', 'bin', 'woff', 'woff2', 'ttf', 'otf',
  'mp3', 'mp4', 'mov', 'sqlite', 'db',
]);

/* 上传内容的二进制判定：三者取或——① 含空字节；② 控制字符（除 \t \n \r）占比
   超过 10%；③ 扩展名在常见二进制清单里。空字节单独判断不够（utf8 读出的
   二进制可能没有 \0，比如纯高字节内容），占比兜底。 */
export function looksBinary(path: string, content: string): boolean {
  if (content.includes('\0')) return true;
  const ext = String(path || '').split('.').pop()?.toLowerCase() || '';
  if (BINARY_EXTENSIONS.has(ext)) return true;
  if (!content.length) return false;
  let control = 0;
  for (let i = 0; i < content.length; i++) {
    const code = content.charCodeAt(i);
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) control++;
  }
  return control / content.length > 0.1;
}

/* 弹框上传：浏览器把选中的目录读成 [{ path, content }]（path 是带根目录名的相对路径），
   这里拼成 { name, files }，name 取 SKILL.md 文件头的 name。根目录名不参与技能名；
   所有路径共享同一个根时把它剥掉。 */
export function skillFromUpload(entries: Array<{ path?: string; content?: string }>): {
  ok: boolean;
  errors: string[];
  name: string;
  files: Record<string, string>;
} {
  const errors: string[] = [];
  const files: Record<string, string> = {};
  const JUNK = ['.DS_Store', 'Thumbs.db'];
  const list = (Array.isArray(entries) ? entries : [])
    .map(entry => ({ path: String(entry?.path ?? '').replace(/\\/g, '/').replace(/^\/+/, ''), content: String(entry?.content ?? '') }))
    .filter(entry => entry.path !== '' && !JUNK.includes(entry.path.split('/').pop() || ''));
  if (!list.length) return { ok: false, errors: ['没有读到任何文件。'], name: '', files };
  const segments = list.map(entry => entry.path.split('/'));
  const stripRoot = segments[0].length > 1 && segments.every(parts => parts.length > 1 && parts[0] === segments[0][0]);
  for (const entry of list) {
    const relative = stripRoot ? entry.path.split('/').slice(1).join('/') : entry.path;
    const pathError = skillFilePathError(relative);
    if (pathError) { errors.push(pathError); continue; }
    /* 弹框只能编辑文本；二进制内容按 utf8 读再写回会损坏文件，直接拒绝上传。 */
    if (looksBinary(relative, entry.content)) { errors.push(`文件「${relative}」不是文本文件，暂不支持带二进制内容的 Skill。`); continue; }
    files[relative] = entry.content;
  }
  if (errors.length) return { ok: false, errors, name: '', files };
  if (!Object.prototype.hasOwnProperty.call(files, 'SKILL.md')) {
    errors.push('选中的目录里没有顶层的 SKILL.md。');
    return { ok: false, errors, name: '', files };
  }
  const header = parseSkillFrontmatter(files['SKILL.md']);
  if (!header) return { ok: false, errors: [...errors, 'SKILL.md 开头必须有 --- 包起来的 YAML 文件头。'], name: '', files };
  const name = String(header.name || '').trim();
  if (!name) return { ok: false, errors: [...errors, 'SKILL.md 文件头缺少 name。'], name: '', files };
  if (!SKILL_NAME_RE.test(name)) {
    return { ok: false, errors: [...errors, `SKILL.md 文件头 name「${name}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`], name: '', files };
  }
  if (!String(header.description || '').trim()) return { ok: false, errors: [...errors, 'SKILL.md 文件头缺少 description。'], name: '', files };
  const checked = validateOwnedSkills([{ name, files }]);
  if (!checked.ok) return { ok: false, errors: checked.errors, name: '', files };
  return { ok: true, errors: [], name: checked.skills[0].name, files: checked.skills[0].files };
}

/* 弹框确认时的技能字段合并：底座技能按勾选替换；不在底座清单里的旧名字（历史遗留 /
   工作区技能）保留；归属技能名并进 skills（工作区形态）。 */
export function mergeSkillSelection(input: {
  skills?: string[];
  selectedBase?: string[];
  ownedNames?: string[];
  baseNames?: string[];
  previousOwnedNames?: string[];
}): string[] {
  const base = new Set(input.baseNames || []);
  /* 上一次归属于主人、这次被删掉的名字要从 skills 里一并移除；否则技能目录删了，
     主人还挂着一个悬空引用。真正的历史遗留名字（从没归属过）继续保留。 */
  const previousOwned = new Set(input.previousOwnedNames || []);
  const keep = (input.skills || []).map(name => String(name || '').trim())
    .filter(name => name && !base.has(name) && !previousOwned.has(name));
  return [...new Set([...keep, ...(input.selectedBase || []), ...(input.ownedNames || [])].map(name => String(name || '').trim()).filter(Boolean))];
}

/* ===== 技能统计页（SS/WS）纯逻辑：四来源模型 =====
   A 系统全局（~/.agents/skills、~/.dsh/skills、宿主随包技能）；
   B 工作区（<项目根>/.agents/skills、<项目根>/.dsh/skills）；
   C 节点技能（归工作流节点所有的 ownedSkills）；D Agent 技能（归 Agent 所有的 ownedSkills）。
   一个条目可带多个来源标签：归属落到目录条目上时出现 B+C、B+D、B+C+D；
   同名 A 与 B 各成一条并带「同名覆盖」提示；认领了但目录不在的仍是 C/D 条目并带警示。
   引用者/归属者条目形如 { scope, kind, name, displayName, graphName, nodeName, nodeKey }。
   客户端只负责渲染；来源判定、筛选、搜索、排序、计数、引用剔除主人（skillRefsExceptOwners）都在这里，可直接用 node:test 测。 */

export interface SkillStatsRef {
  scope: string;
  kind: string;
  name?: string;
  displayName?: string;
  graphName?: string;
  nodeName?: string;
  nodeKey?: string;
}

/** 四种来源代号（Geeson 定稿口径）：A 系统全局 / B 工作区 / C 节点技能 / D Agent 技能。 */
export type SkillSource = 'A' | 'B' | 'C' | 'D';

/** 来源的规范顺序：条目上的 sources 数组一律按这个顺序去重排序。 */
export const SKILL_SOURCES: SkillSource[] = ['A', 'B', 'C', 'D'];

/** 把宿主给的来源数组归一：去重、只留合法代号、按 A/B/C/D 排序。 */
export function normalizeSkillSources(raw: any): SkillSource[] {
  const set = new Set<string>();
  for (const item of (Array.isArray(raw) ? raw : [raw])) set.add(String(item ?? '').trim().toUpperCase());
  return SKILL_SOURCES.filter(source => set.has(source));
}

/** 来源筛选判定：'all'＝全部；其余按条目 sources 精确匹配（多标签命中即列出）。 */
export function skillMatchesSource(entry: any, source: string): boolean {
  if (source === 'all') return true;
  return normalizeSkillSources(entry?.sources).includes(source as SkillSource);
}

/** 来源筛选（单选）：返回带该来源标签的全部条目。 */
export function filterSkillEntriesBySource(entries: any[], source: string): any[] {
  return (Array.isArray(entries) ? entries : []).filter(entry => skillMatchesSource(entry, source));
}

/** 搜索：按名字与简介，大小写不敏感；空串＝全部。 */
export function searchSkillEntries(entries: any[], query: string): any[] {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return [...(Array.isArray(entries) ? entries : [])];
  return (Array.isArray(entries) ? entries : []).filter(entry =>
    `${String(entry?.name || '')} ${String(entry?.description || '')}`.toLowerCase().includes(needle));
}

/** 排序：mode='refs' 按引用数多到少（同数按名字），否则按名字 localeCompare。 */
export function sortSkillEntries(entries: any[], mode: string): any[] {
  const list = [...(Array.isArray(entries) ? entries : [])];
  if (mode === 'refs') {
    list.sort((a, b) => ((Array.isArray(b?.refs) ? b.refs.length : 0) - (Array.isArray(a?.refs) ? a.refs.length : 0))
      || String(a?.name || '').localeCompare(String(b?.name || '')));
    return list;
  }
  list.sort((a, b) => String(a?.name || '').localeCompare(String(b?.name || '')));
  return list;
}

/** 主人身份键：scope + kind +（agent 用名字，节点用 graphName/nodeKey），与宿主统计去重口径一致。 */
export function skillRefIdentity(ref: any): string {
  const kind = String(ref?.kind || '');
  const who = kind === 'agent'
    ? String(ref?.name || '')
    : `${String(ref?.graphName || '')}/${String(ref?.nodeKey || '')}`;
  return `${String(ref?.scope || '')}:${kind}:${who}`;
}

/** 引用清单剔除主人（Geeson 拍板 D1 A）：owners 里的条目已在「来自」列出，
    refs 里 scope＋kind＋名字都相同的条目不再是引用，剔除后剩下的才进「引用」小节。 */
export function skillRefsExceptOwners(refs: any[], owners: any[]): SkillStatsRef[] {
  const ownerKeys = new Set((Array.isArray(owners) ? owners : []).map(item => skillRefIdentity(item)));
  return (Array.isArray(refs) ? refs : []).filter(item => item && typeof item === 'object' && !ownerKeys.has(skillRefIdentity(item)));
}

/** 各来源筛选项的计数（分段按钮上显示），'all'＝总数；B 只在 WS 页提供筛选项。 */
export function countSkillSources(entries: any[], scope: string): Record<string, number> {
  const list = Array.isArray(entries) ? entries : [];
  const keys: string[] = scope === 'workspace' ? ['all', 'A', 'B', 'C', 'D'] : ['all', 'A', 'C', 'D'];
  const out: Record<string, number> = {};
  for (const key of keys) out[key] = key === 'all' ? list.length : list.filter(e => skillMatchesSource(e, key)).length;
  return out;
}

/* 技能统计页的数据装载（缺陷一加固）：全局作用域下优先走绑定会话的工作区路由
   （含工作区引用与无主/缺失标记）；宿主拒绝（如会话尚未挂到工作区）时自动退回
   全局路由并给出 workspaceFallback 标记，前端据此显示「仅显示全局引用」的提示。
   工作区作用域失败不退回，照旧把错误抛给调用方显示。 */
export async function resolveSkillsStats(input: {
  scope: string;
  sessionId?: string;
  boundSessionId?: string | null;
  workspaceStats?: (sessionId: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>;
  globalStats?: () => Promise<unknown>;
}): Promise<{ ok: boolean; data?: unknown; workspaceFallback: boolean; error?: string }> {
  const { scope, sessionId, boundSessionId, workspaceStats, globalStats } = input;
  const loadGlobal = async () => {
    if (!globalStats) throw new Error('skills.stats failed');
    return { data: await globalStats() };
  };
  const loadWorkspace = async () => {
    if (!workspaceStats) throw new Error('skills.stats failed');
    const r = await workspaceStats(String(boundSessionId || ''));
    if (!r || !r.ok) throw new Error((r && r.error) || 'skills.stats failed');
    return { data: r.data };
  };
  if (scope === 'workspace' && boundSessionId) {
    try {
      const { data } = await loadWorkspace();
      return { ok: true, data, workspaceFallback: false };
    } catch (error) {
      return { ok: false, workspaceFallback: false, error: String((error && (error as Error).message) || error) };
    }
  }
  if (boundSessionId && workspaceStats) {
    try {
      const { data } = await loadWorkspace();
      return { ok: true, data, workspaceFallback: false };
    } catch {
      /* 全局作用域：工作区路由不可用，退回全局路由（只回系统技能与全局引用）。 */
      try {
        const { data } = await loadGlobal();
        return { ok: true, data, workspaceFallback: true };
      } catch (error) {
        return { ok: false, workspaceFallback: true, error: String((error && (error as Error).message) || error) };
      }
    }
  }
  try {
    const { data } = await loadGlobal();
    return { ok: true, data, workspaceFallback: false };
  } catch (error) {
    return { ok: false, workspaceFallback: false, error: String((error && (error as Error).message) || error) };
  }
}
