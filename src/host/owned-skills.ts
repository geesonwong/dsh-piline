// 归属技能（ownedSkills）的宿主侧能力：系统技能目录扫描、项目根、落盘。
//
// 纯规则（形状、校验、文件头解析、上传拼装）在 src/shared/owned-skills.ts，与浏览器
// 客户端共用同一份；本文件只管文件系统，并把这些规则原样再导出，调用方不必改 import。
//
// 两处硬规矩来自第 0 阶段实测（2026-12-11）：
// 1. 技能名以 SKILL.md 文件头里的 name 为准，目录名不参与；写盘时目录名必须用文件头
//    声明的 name，调用方给的 name 只作形状检查，不当目录名。
// 2. 同名会按优先级静默覆盖：项目 `.agents/skills`(200) 盖系统(400/500/600)；插件运行时
//    注册的协议技能(250)反过来盖项目里的同名归属技能。因此写盘前必须比对宿主技能清单
//    （能拿到时）或退回扫系统目录 + 四个协议技能名。

import {
  existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { PILINE_SKILLS } from './skills.js';
import {
  OwnedSkill, SKILL_NAME_RE, BINARY_EXTENSIONS, parseSkillFrontmatter, skillFilePathError,
} from '../shared/owned-skills.js';

export * from '../shared/owned-skills.js';

/** 插件运行时注册的协议技能名：即使拿不到宿主清单也必须视为占用。 */
export function protocolSkillNames(): string[] {
  return PILINE_SKILLS.map(skill => skill.name);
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

/* 系统技能页（SS）用的清单：在 discoverSystemSkillNames 的扫描方式上把简介与来源
   目录一起带出来。同名时先扫到的目录优先（与宿主加载的优先级一致）。source 取值：
   agents（~/.agents/skills）、dsh（~/.dsh/skills）、bundled（$DSH_BUNDLED_SKILL_DIR）。 */
export function discoverSystemSkills(dirs: Array<{ path: string; source: string }> = defaultSystemSkillDirs().map(path => ({
  path,
  source: path === join(homedir(), '.agents', 'skills') ? 'agents' : path === join(homedir(), '.dsh', 'skills') ? 'dsh' : 'bundled',
}))): Array<{ name: string; description: string; source: string; path: string }> {
  const byName = new Map<string, { name: string; description: string; source: string; path: string }>();
  const addFrom = (skillDir: string, source: string, fallback: string) => {
    const skillFile = join(skillDir, 'SKILL.md');
    if (!existsSync(skillFile)) return;
    let name = '';
    let description = '';
    try {
      const header = parseSkillFrontmatter(readFileSync(skillFile, 'utf8'));
      name = String(header?.name || '').trim();
      description = String(header?.description || '').trim();
    } catch { /* 读不了就只记目录名 */ }
    const key = name || fallback;
    if (!key || byName.has(key)) return;
    byName.set(key, { name: key, description, source, path: skillDir });
  };
  for (const { path, source } of dirs) {
    if (!path || !source) continue;
    try { if (!statSync(path).isDirectory()) continue; } catch { continue; }
    addFrom(path, source, basename(path));
    let entries: any[] = [];
    try { entries = readdirSync(path, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === '.system') continue;
      addFrom(join(path, entry.name), source, entry.name);
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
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

/* 工作区项目里的归属技能目录名：与系统技能、协议技能同名一律拒绝（同名会让项目目录
   静默盖掉底座技能，或反过来被运行时协议技能盖掉）。 */
export function workspaceSkillDir(projectRoot: string): string {
  return join(projectRoot, '.agents', 'skills');
}

/* 技能目录里的相对路径 → 绝对路径；路径越界或规则不合法一律抛错。 */
function skillFileTarget(dir: string, relative: string): string {
  const pathError = skillFilePathError(relative);
  if (pathError) throw new Error(`owned skill: ${pathError}`);
  const abs = join(dir, ...relative.split('/'));
  if (abs !== dir && !abs.startsWith(dir + sep)) {
    throw new Error(`owned skill: file path escapes its directory: ${relative}`);
  }
  return abs;
}

/* 原子写一个技能目录：先写同级临时目录，写完整体改名。目标已存在时先挪走旧目录、
   再换上新的（失败则恢复旧目录），不会留下写一半的残缺目录。
   hooks 仅供单测注入失败（writeFile/renameSync），生产路径不传。 */
export function writeSkillDirAtomic(base: string, skill: OwnedSkill, hooks: {
  writeFile?: (path: string, content: string) => void;
  renameSync?: (from: string, to: string) => void;
} = {}): string {
  const name = String(skill?.name || '');
  if (!SKILL_NAME_RE.test(name)) throw new Error(`owned skill: invalid skill name: ${name}`);
  const writeFile = hooks.writeFile || ((path: string, content: string) => writeFileSync(path, content, 'utf8'));
  const rename = hooks.renameSync || ((from: string, to: string) => renameSync(from, to));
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
      if (moved) { try { rename(backup, target); } catch { /* 恢复失败也保留旧目录 */ } }
      throw error;
    }
    if (moved) rmSync(backup, { recursive: true, force: true });
    return target;
  } catch (error) {
    rmSync(temp, { recursive: true, force: true });
    throw error;
  }
}

/* 落盘（复制模板用）：<项目根>/.agents/skills/<文件头 name>/<相对路径>。
   目标目录已存在 → 跳过、不覆盖（已定规则）；返回写入的目录与跳过的技能名。 */
export function writeOwnedSkills(projectRoot: string, skills: OwnedSkill[], hooks: {
  writeFile?: (path: string, content: string) => void;
  renameSync?: (from: string, to: string) => void;
} = {}): { written: string[]; skipped: string[] } {
  const base = workspaceSkillDir(projectRoot);
  const written: string[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  for (const skill of skills) {
    if (!SKILL_NAME_RE.test(skill.name) || seen.has(skill.name)) continue;
    seen.add(skill.name);
    const target = join(base, skill.name);
    if (existsSync(target)) { skipped.push(skill.name); continue; }
    written.push(writeSkillDirAtomic(base, skill, hooks));
  }
  return { written, skipped };
}

/* 工作区里主动保存/覆盖一个归属技能（用户在本工作区编辑，与复制模板时跳过不同）。 */
export function writeWorkspaceSkill(projectRoot: string, skill: OwnedSkill, hooks: {
  writeFile?: (path: string, content: string) => void;
  renameSync?: (from: string, to: string) => void;
} = {}): string {
  return writeSkillDirAtomic(workspaceSkillDir(projectRoot), skill, hooks);
}

/* 删除工作区归属技能目录；不存在时返回 false。引用检查由调用方（服务层）先做。 */
export function removeWorkspaceSkill(projectRoot: string, name: string): boolean {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const target = join(workspaceSkillDir(projectRoot), clean);
  if (!existsSync(target)) return false;
  if (!statSync(target).isDirectory()) throw new Error(`owned skill: not a directory: ${target}`);
  rmSync(target, { recursive: true, force: true });
  return true;
}

/* 读取一个工作区归属技能的完整内容（弹框编辑用）：目录内的普通文件按相对路径收
   进 files；子目录递归；隐藏文件与符号链接跳过（不把工作区外的东西读进弹框）。 */
export function readWorkspaceSkill(projectRoot: string, name: string): OwnedSkill {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const dir = join(workspaceSkillDir(projectRoot), clean);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new Error(`owned skill: not found: ${clean}`);
  const files: Record<string, string> = {};
  const walk = (abs: string, prefix: string) => {
    let entries: any[] = [];
    try { entries = readdirSync(abs, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      /* 系统垃圾文件跳过；其余点文件保留，避免覆盖保存时把它们顺手删掉。 */
      if (entry.name === '.DS_Store' || entry.name === 'Thumbs.db') continue;
      const childAbs = join(abs, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) { walk(childAbs, relative); continue; }
      if (!entry.isFile()) continue;
      try {
        const raw = readFileSync(childAbs);
        /* 文本才能进弹框编辑：二进制按 utf8 读再写回会损坏原文件，宁可报错也不改坏。 */
        if (raw.includes(0)) throw new Error(`owned skill: binary file not editable: ${relative}`);
        files[relative] = raw.toString('utf8');
      } catch (error) {
        if (String(error?.message || '').includes('binary file not editable')) throw error;
        /* 读不到就跳过，不静默改成空文件。 */
      }
    }
  };
  walk(dir, '');
  const headerName = String(parseSkillFrontmatter(files['SKILL.md'] || '')?.name || clean).trim();
  return { name: headerName || clean, files };
}

/* 工作区归属技能的两个磁盘来源（四来源模型的 B）：.agents 优先（同名盖掉 .dsh）。 */
export function workspaceSkillDirs(projectRoot: string): string[] {
  return [workspaceSkillDir(projectRoot), join(projectRoot, '.dsh', 'skills')];
}

/* 在系统技能目录里找一个技能的磁盘目录；找不到返回 null。名字必须是合法技能名
   （含路径穿越段的名字在这里就被拒掉）。 */
export function findSystemSkillDir(dirs: Iterable<string>, name: string): string | null {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  for (const base of dirs) {
    if (!base) continue;
    try { if (!statSync(base).isDirectory()) continue; } catch { continue; }
    const candidate = join(base, clean);
    if (existsSync(join(candidate, 'SKILL.md'))) return candidate;
  }
  return null;
}

/* 在工作区的两个归属技能目录里找一个技能的磁盘目录；.agents 优先。 */
export function findWorkspaceSkillDir(projectRoot: string, name: string): string | null {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  for (const base of workspaceSkillDirs(projectRoot)) {
    const candidate = join(base, clean);
    if (existsSync(join(candidate, 'SKILL.md'))) return candidate;
  }
  return null;
}

/* 只读读取一个技能目录（技能页预览用）：文本文件按相对路径收进 files，
   二进制文件只记名字（binaries），不读内容。目录必须落在 baseDir 之内；
   找不到或不是目录返回 null。隐藏系统垃圾文件跳过；符号链接不跟进。 */
export function readSkillDirContents(baseDir: string, name: string): {
  name: string;
  description: string;
  files: Record<string, string>;
  binaries: string[];
} | null {
  const resolvedBase = resolve(baseDir);
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  const dir = join(resolvedBase, clean);
  if (dir === resolvedBase || !dir.startsWith(resolvedBase + sep)) return null;
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return null;
  const files: Record<string, string> = {};
  const binaries: string[] = [];
  const walk = (abs: string, prefix: string) => {
    let entries: any[] = [];
    try { entries = readdirSync(abs, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.name === '.DS_Store' || entry.name === 'Thumbs.db') continue;
      const childAbs = join(abs, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) { walk(childAbs, relative); continue; }
      if (!entry.isFile()) continue;
      let raw: any;
      try { raw = readFileSync(childAbs); } catch { continue; }
      const ext = String(entry.name.split('.').pop() || '').toLowerCase();
      if (raw.includes(0) || BINARY_EXTENSIONS.has(ext)) { binaries.push(relative); continue; }
      files[relative] = raw.toString('utf8');
    }
  };
  walk(dir, '');
  const headerName = String(parseSkillFrontmatter(files['SKILL.md'] || '')?.name || clean).trim();
  return {
    name: headerName || clean,
    description: String(parseSkillFrontmatter(files['SKILL.md'] || '')?.description || '').trim(),
    files,
    binaries,
  };
}

/* 工作区磁盘上的归属技能清单（名字取文件头，简介取 description，带磁盘路径），
   供弹框与技能页显示；.agents 与 .dsh 两个目录都扫，同名 .agents 优先。 */
export function discoverWorkspaceSkills(projectRoot: string): Array<{ name: string; description: string; path: string }> {
  const byName = new Map<string, { name: string; description: string; path: string }>();
  for (const base of workspaceSkillDirs(projectRoot)) {
    let entries: any[] = [];
    try { entries = readdirSync(base, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const skillFile = join(base, entry.name, 'SKILL.md');
      if (!existsSync(skillFile)) continue;
      let text = '';
      try { text = readFileSync(skillFile, 'utf8'); } catch { continue; }
      const header = parseSkillFrontmatter(text);
      const name = String(header?.name || entry.name).trim();
      if (!name || byName.has(name)) continue;
      byName.set(name, { name, description: String(header?.description || '').trim(), path: join(base, entry.name) });
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
