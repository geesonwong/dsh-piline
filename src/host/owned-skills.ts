// 归属技能（ownedSkills）的数据形状、校验与落盘。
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
// 本模块保持无 DSH 依赖，便于单测；调用方负责把 ctx.skills.list 的结果转成名字集合。

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, normalize, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { PILINE_SKILLS } from './skills.js';

export interface OwnedSkill {
  name: string;
  files: Record<string, string>;
}

/** 技能名的唯一合法形态：小写字母/数字，单个连字符连接。 */
export const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** 宿主技能清单里会与项目归属技能争抢名字的来源。 */
export const RESERVED_SKILL_SOURCES = ['user-agents', 'user-dsh', 'bundled', 'runtime'];

/** 插件运行时注册的协议技能名：即使拿不到宿主清单也必须视为占用。 */
export function protocolSkillNames(): string[] {
  return PILINE_SKILLS.map(skill => skill.name);
}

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
      if (path === '') {
        errors.push(`${where}（${item.name}）的文件键不能为空。`);
        filesOk = false;
      } else if (path.includes('..')) {
        errors.push(`${where}（${item.name}）的文件键「${path}」含 “..”，禁止路径穿越。`);
        filesOk = false;
      } else if (path.startsWith('/')) {
        errors.push(`${where}（${item.name}）的文件键「${path}」不能以 / 开头，必须是相对路径。`);
        filesOk = false;
      } else if (path.includes('\\')) {
        errors.push(`${where}（${item.name}）的文件键「${path}」不能含反斜杠，路径分隔符统一用 /。`);
        filesOk = false;
      } else if (path.includes('\0')) {
        errors.push(`${where}（${item.name}）的文件键「${path}」不能含空字节。`);
        filesOk = false;
      } else if (path.endsWith('/')) {
        errors.push(`${where}（${item.name}）的文件键「${path}」是目录，不是文件。`);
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
      errors.push(`${where} 技能名「${effectiveName}」在同一主人内重复。`);
      return;
    }
    seenNames.add(effectiveName);
    if (reserved.has(effectiveName)) {
      errors.push(`${where} 技能名「${effectiveName}」与宿主已有技能同名（系统目录 / 运行时注册），会静默覆盖或失效。`);
    }
    if (!filesOk) return;
    skills.push({ name: effectiveName, files: { ...(files as Record<string, string>) } });
  });
  return { ok: errors.length === 0, errors, skills };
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
        errors.push(`技能「${skill.name}」在本次复制中由 ${hit.label} 与 ${owner.label} 同时声明，且内容不同；写盘会撞目录，请改成不同名字或统一内容。`);
      }
    }
  }
  return errors;
}

/* 系统技能目录：名字 = 含 SKILL.md 的目录名；`~/.dsh/skills` 下的 `.system` 跳过。
   目录本身带 SKILL.md 时也按一个技能计。 */
export function defaultSystemSkillDirs(env: any = process.env, home: string = homedir()): string[] {
  const dirs = [join(home, '.agents', 'skills'), join(home, '.dsh', 'skills')];
  const bundled = env?.DSH_BUNDLED_SKILL_DIR;
  if (typeof bundled === 'string' && bundled.trim()) dirs.push(resolve(bundled));
  return dirs;
}

export function discoverSystemSkillNames(dirs: Iterable<string> = defaultSystemSkillDirs()): string[] {
  const names = new Set<string>();
  /* 清单里的名字是 SKILL.md 文件头的 name，不是目录名（目录名不参与）。 */
  const addFrom = (skillDir: string, fallback: string) => {
    const skillFile = join(skillDir, 'SKILL.md');
    if (!existsSync(skillFile)) return;
    let headerName = '';
    try { headerName = String(parseSkillFrontmatter(readFileSync(skillFile, 'utf8'))?.name || '').trim(); } catch { headerName = ''; }
    names.add(headerName || fallback);
  };
  for (const dir of dirs) {
    if (!dir) continue;
    try { if (!statSync(dir).isDirectory()) continue; } catch { continue; }
    addFrom(dir, basename(dir));
    let entries: any[] = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === '.system') continue;
      addFrom(join(dir, entry.name), entry.name);
    }
  }
  return [...names].sort();
}

/* 拿不到宿主清单时的兜底：系统目录扫描 + 四个协议技能名。 */
export function fallbackReservedSkillNames(env: any = process.env, home: string = homedir()): string[] {
  const names = new Set([...discoverSystemSkillNames(defaultSystemSkillDirs(env, home)), ...protocolSkillNames()]);
  return [...names].sort();
}

/* 项目根：从工作区路径逐级向上，第一个含 .git 的目录（.git 可以是目录，也可以是
   worktree 的文件）。找不到时退回工作区路径本身，由调用方给警告。 */
export function findProjectRoot(start: string): { root: string; found: boolean } {
  const fallback = resolve(String(start || '.'));
  let dir = fallback;
  while (true) {
    if (existsSync(join(dir, '.git'))) return { root: dir, found: true };
    const parent = dirname(dir);
    if (parent === dir) return { root: fallback, found: false };
    dir = parent;
  }
}

/* 落盘：<项目根>/.agents/skills/<文件头 name>/<相对路径>。
   目标目录已存在 → 跳过、不覆盖（已定规则）；返回写入的目录与跳过的技能名。 */
export function writeOwnedSkills(projectRoot: string, skills: OwnedSkill[]): { written: string[]; skipped: string[] } {
  const base = join(projectRoot, '.agents', 'skills');
  const written: string[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  for (const skill of skills) {
    if (!SKILL_NAME_RE.test(skill.name) || seen.has(skill.name)) continue;
    seen.add(skill.name);
    const target = join(base, skill.name);
    if (existsSync(target)) { skipped.push(skill.name); continue; }
    for (const [relative, content] of Object.entries(skill.files)) {
      const parts = relative.split('/');
      const abs = join(target, ...parts);
      const normalized = normalize(abs);
      if (normalized !== target && !normalized.startsWith(target + sep)) {
        throw new Error(`owned skill ${skill.name}: file path escapes its directory: ${relative}`);
      }
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, content, 'utf8');
    }
    written.push(target);
  }
  return { written, skipped };
}
