// Unified skill discovery/read/write (frontmatter-name aware), project prompt
// helpers, safe task-dir browsing/opening, workspace settings, live catalog,
// and .piline/config/ Git-tracked sync.

import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import {
  existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { PilineError } from '../core/errors.js';
import { readSchemaVersion, withImmediateTx } from '../core/db.js';
import { resolveWorkspaceDataDir, resolveWorkspaceDbPath } from '../core/paths.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { PILINE_SKILLS } from '../skills.js';
import {
  BINARY_EXTENSIONS, OwnedSkill, RESERVED_SKILL_SOURCES, SKILL_NAME_RE,
  looksBinary, ownedSkillNames, parseOwnedSkills, parseSkillFrontmatter,
  skillDescriptionOf, skillFilePathError, validateOwnedSkillRefs, validateOwnedSkills,
} from '../../shared/owned-skills.js';
import { sanitizeNodeList } from '../../shared/wf-validate.js';
import { SCOPE_TABLES, Scope, agentModels, readVersionExportData } from '../repo/design-repo.js';
import { deleteSetting, getSetting, insertTaskEvent, setSetting } from '../repo/collab-repo.js';
import {
  DEFAULT_TASK_COLUMNS, PROMPT_LAYER_NODE_TITLE, assertInsideTaskDir,
  normalizeTaskColumns, padDisplayId, promptLayers, taskDirRoot,
} from './task-engine.js';

export * from '../../shared/owned-skills.js';

export const PROJECT_PROMPT_KEY = 'project_prompt';
export const PROJECT_PROMPT_MAX_CHARS = 131072;
export const DEFAULT_L1_AGENT_KEY = 'default_l1_agent';
export const AGENT_FILE_FORMAT = 'piline.agent';
export const WORKFLOW_FILE_FORMAT = 'piline.workflow';
const GARBAGE_FILES = new Set(['.DS_Store', 'Thumbs.db']);

export function normalizeProjectPrompt(input: any): string {
  if (typeof input !== 'string') throw new PilineError('workspace.prompt/invalid', `项目提示词必须是字符串，收到 ${input === null ? 'null' : typeof input}。`, 400);
  if (input.length > PROJECT_PROMPT_MAX_CHARS) throw new PilineError('workspace.prompt/invalid', `项目提示词超过上限：${input.length}/${PROJECT_PROMPT_MAX_CHARS} 字符（UTF-16 计长）。`, 400);
  return input.trim() === '' ? '' : input;
}

export const projectPromptOfDb = (db: any) => getSetting(db, 'workspace_settings', PROJECT_PROMPT_KEY);
export const agentBasePrompt = (a: any) => (typeof (a?.base_prompt ?? a?.basePrompt) === 'string' ? String(a.base_prompt ?? a.basePrompt).trim() : '');

// ===== Config file primitives (.piline/config/) =====

export const resolveConfigDir = (wsRoot: string) => join(resolveWorkspaceDataDir(wsRoot), 'config');
export const resolveConfigDirs = (wsRoot: string) => {
  const dir = resolveConfigDir(wsRoot);
  return { dir, agents: join(dir, 'agents'), workflows: join(dir, 'workflows') };
};
export function ensureConfigDirs(wsRoot: string) {
  const dirs = resolveConfigDirs(wsRoot);
  for (const p of [dirs.dir, dirs.agents, dirs.workflows]) mkdirSync(p, { recursive: true });
  return dirs;
}
export const shortHash = (v: any) => createHash('sha1').update(String(v ?? ''), 'utf8').digest('hex').slice(0, 8);
export function safeFileStem(raw: any): string {
  const stem = String(raw ?? '').trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/\.{2,}/g, '.').replace(/^[.-]+/, '').replace(/[.-]+$/, '');
  return (stem && stem !== '.' && !stem.includes('..')) ? stem : `item-${shortHash(raw)}`;
}
export function writeJsonAtomic(file: string, data: any, hooks: any = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.tmp-${randomUUID()}`;
  (hooks.writeFileSync || writeFileSync)(temp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  try { (hooks.renameSync || renameSync)(temp, file); } catch (err) { try { unlinkSync(temp); } catch {} throw err; }
}
export const removeJsonFile = (file: string) => { try { unlinkSync(file); return true; } catch { return false; } };
export const listConfigFiles = (dir: string) => { try { return readdirSync(dir).filter(f => f.endsWith('.json') && !f.includes('.tmp-')).sort(); } catch { return []; } };
export const readConfigFile = (dir: string, file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8'));
export const fileExists = (p: string) => existsSync(p);

// ===== Unified skill scanning & frontmatter-name lookup =====

export const protocolSkillNames = (): string[] => PILINE_SKILLS.map(s => s.name);

export function defaultSystemSkillDirs(env: any = process.env, home = homedir()): string[] {
  const dirs = [join(home, '.agents', 'skills'), join(home, '.dsh', 'skills')];
  if (typeof env?.DSH_BUNDLED_SKILL_DIR === 'string' && env.DSH_BUNDLED_SKILL_DIR.trim()) dirs.push(resolve(env.DSH_BUNDLED_SKILL_DIR));
  return dirs;
}

function readSkillHeader(dir: string, fallback: string) {
  const file = join(dir, 'SKILL.md');
  if (!existsSync(file)) return null;
  try {
    const h = parseSkillFrontmatter(readFileSync(file, 'utf8'));
    return { name: String(h?.name || '').trim() || fallback, description: String(h?.description || '').trim() };
  } catch { return { name: fallback, description: '' }; }
}

function scanSkillDirs(dirs: Array<{ path: string; source: string }>, includeSelf: boolean) {
  const byName = new Map<string, { name: string; description: string; source: string; path: string }>();
  const add = (dir: string, source: string, fallback: string) => {
    const info = readSkillHeader(dir, fallback);
    if (info && info.name && !byName.has(info.name)) byName.set(info.name, { ...info, source, path: dir });
  };
  for (const { path: base, source } of dirs) {
    if (!base) continue;
    try { if (!statSync(base).isDirectory()) continue; } catch { continue; }
    if (includeSelf) add(base, source, basename(base));
    let entries: any[] = [];
    try { entries = readdirSync(base, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (!e.isDirectory() || e.name === '.system' || (!includeSelf && e.name.startsWith('.'))) continue;
      add(join(base, e.name), source, e.name);
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export const discoverSystemSkills = (dirs = defaultSystemSkillDirs().map(path => ({
  path,
  source: path === join(homedir(), '.agents', 'skills') ? 'agents' : path === join(homedir(), '.dsh', 'skills') ? 'dsh' : 'bundled',
}))) => scanSkillDirs(dirs, true);

export const discoverSystemSkillNames = (dirs: Iterable<string> = defaultSystemSkillDirs()) =>
  scanSkillDirs([...dirs].map(path => ({ path, source: 'sys' })), true).map(s => s.name);

export const fallbackReservedSkillNames = (env: any = process.env, home = homedir()) =>
  [...new Set([...discoverSystemSkillNames(defaultSystemSkillDirs(env, home)), ...protocolSkillNames()])].sort();

export function findProjectRoot(start: string): { root: string; found: boolean } {
  const fallback = resolve(String(start || '.'));
  let dir = fallback;
  for (;;) {
    if (existsSync(join(dir, '.git'))) return { root: dir, found: true };
    const parent = dirname(dir);
    if (parent === dir) return { root: fallback, found: false };
    dir = parent;
  }
}

export const workspaceSkillDir = (root: string) => join(root, '.agents', 'skills');
export const workspaceSkillDirs = (root: string) => [workspaceSkillDir(root), join(root, '.dsh', 'skills')];
export const discoverWorkspaceSkills = (root: string) =>
  scanSkillDirs(workspaceSkillDirs(root).map(path => ({ path, source: 'ws' })), false).map(({ name, description, path }) => ({ name, description, path }));

function findSkillDirIn(dirs: Iterable<string>, name: string, includeSelf: boolean): string | null {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  for (const base of dirs) {
    if (!base) continue;
    try { if (!statSync(base).isDirectory()) continue; } catch { continue; }
    const direct = join(base, clean);
    if (readSkillHeader(direct, clean)?.name === clean) return direct;
    if (includeSelf && readSkillHeader(base, basename(base))?.name === clean) return base;
    let entries: any[] = [];
    try { entries = readdirSync(base, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (!e.isDirectory() || e.name === '.system' || (!includeSelf && e.name.startsWith('.'))) continue;
      const cand = join(base, e.name);
      if (readSkillHeader(cand, e.name)?.name === clean) return cand;
    }
  }
  return null;
}

export const findSystemSkillDir = (dirs: Iterable<string>, name: string) => findSkillDirIn(dirs, name, true);
export const findWorkspaceSkillDir = (root: string, name: string) => findSkillDirIn(workspaceSkillDirs(root), name, false);

function readDirFiles(dir: string, rejectBinary: boolean) {
  const files: Record<string, string> = {}, binaries: string[] = [];
  const walk = (abs: string, prefix: string) => {
    let entries: any[] = [];
    try { entries = readdirSync(abs, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (GARBAGE_FILES.has(e.name)) continue;
      const childAbs = join(abs, e.name), rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory()) { walk(childAbs, rel); continue; }
      if (!e.isFile()) continue;
      let raw: any;
      try { raw = readFileSync(childAbs); } catch { continue; }
      const ext = String(e.name.split('.').pop() || '').toLowerCase();
      if (raw.includes(0) || (!rejectBinary && BINARY_EXTENSIONS.has(ext))) {
        if (rejectBinary) throw new Error(`owned skill: binary file not editable: ${rel}`);
        binaries.push(rel);
        continue;
      }
      files[rel] = raw.toString('utf8');
    }
  };
  walk(dir, '');
  return { files, binaries };
}

export function readSkillDirContents(baseDir: string, name: string) {
  const resolvedBase = resolve(baseDir), clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  let dir = join(resolvedBase, clean);
  if (!existsSync(join(dir, 'SKILL.md'))) dir = findSkillDirIn([resolvedBase], clean, false) || '';
  if (!dir || dir === resolvedBase || !dir.startsWith(resolvedBase + sep) || !existsSync(dir) || !statSync(dir).isDirectory()) return null;
  const { files, binaries } = readDirFiles(dir, false);
  const header = parseSkillFrontmatter(files['SKILL.md'] || '');
  return { name: String(header?.name || clean).trim() || clean, description: String(header?.description || '').trim(), files, binaries };
}

export function writeSkillDirAtomic(base: string, skill: OwnedSkill, hooks: any = {}): string {
  const name = String(skill?.name || '');
  if (!SKILL_NAME_RE.test(name)) throw new Error(`owned skill: invalid skill name: ${name}`);
  const writeFile = hooks.writeFile || ((p: string, c: string) => writeFileSync(p, c, 'utf8'));
  const rename = hooks.renameSync || ((a: string, b: string) => renameSync(a, b));
  const target = join(base, name), stamp = `${process.pid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const temp = join(base, `.${name}.tmp-${stamp}`), backup = join(base, `.${name}.old-${stamp}`);
  mkdirSync(base, { recursive: true });
  try {
    mkdirSync(temp, { recursive: true });
    for (const [relative, content] of Object.entries(skill.files || {})) {
      const err = skillFilePathError(relative);
      if (err) throw new Error(`owned skill: ${err}`);
      const abs = join(temp, ...relative.split('/'));
      if (abs !== temp && !abs.startsWith(temp + sep)) throw new Error(`owned skill: file path escapes its directory: ${relative}`);
      mkdirSync(dirname(abs), { recursive: true });
      writeFile(abs, content);
    }
    const moved = existsSync(target);
    if (moved) rename(target, backup);
    try { rename(temp, target); } catch (e) { if (moved) { try { rename(backup, target); } catch {} } throw e; }
    if (moved) rmSync(backup, { recursive: true, force: true });
    return target;
  } catch (e) { rmSync(temp, { recursive: true, force: true }); throw e; }
}

export function writeOwnedSkills(root: string, skills: OwnedSkill[], hooks: any = {}) {
  const base = workspaceSkillDir(root), written: string[] = [], skipped: string[] = [], seen = new Set<string>();
  for (const s of skills) {
    if (!SKILL_NAME_RE.test(s.name) || seen.has(s.name)) continue;
    seen.add(s.name);
    if (findSkillDirIn([base], s.name, false)) { skipped.push(s.name); continue; }
    written.push(writeSkillDirAtomic(base, s, hooks));
  }
  return { written, skipped };
}

export const writeWorkspaceSkill = (root: string, skill: OwnedSkill, hooks: any = {}) =>
  writeSkillDirAtomic(workspaceSkillDir(root), skill, hooks);

export function removeWorkspaceSkill(root: string, name: string): boolean {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const target = findSkillDirIn([workspaceSkillDir(root)], clean, false);
  if (!target || !existsSync(target)) return false;
  if (!statSync(target).isDirectory()) throw new Error(`owned skill: not a directory: ${target}`);
  rmSync(target, { recursive: true, force: true });
  return true;
}

export function readWorkspaceSkill(root: string, name: string): OwnedSkill {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  const dir = findSkillDirIn([workspaceSkillDir(root)], clean, false);
  if (!dir || !statSync(dir).isDirectory()) throw new Error(`owned skill: not found: ${clean}`);
  const { files } = readDirFiles(dir, true);
  return { name: String(parseSkillFrontmatter(files['SKILL.md'] || '')?.name || clean).trim() || clean, files };
}

// ===== Host catalog & validation =====

export async function listHostSkills(ctx: any, sessionId?: string, cwd?: string): Promise<any[]> {
  let svc: any = null;
  try { const s = ctx?.get?.('skills') || ctx?.skills; if (s?.list) svc = s; } catch {}
  if (!svc) throw new PilineError('skills/catalog-unavailable', '无法取得宿主 Skill 清单（宿主 Skill 服务缺失），不能继续。请重启宿主或检查插件状态后重试。', 503);
  let scope: any, lease: any = null;
  const agents = ctx?.get?.('agents') || ctx?.agents;
  if (sessionId && agents?.get) try { const live = agents.get(sessionId); if (live !== undefined) scope = live; } catch {}
  if (scope === undefined) {
    const presets = ctx?.get?.('agentPresets') || ctx?.agentPresets;
    if (presets?.acquireScope) try { lease = await presets.acquireScope(); scope = lease?.key; } catch {}
  }
  try { return await svc.list({ cwd, scope }); }
  finally {
    const sym = (Symbol as any).asyncDispose;
    if (lease && sym && typeof lease[sym] === 'function') try { await lease[sym](); } catch {}
  }
}

export async function requireSkillCatalog(ctx: any, purpose: string, args: any = {}): Promise<Set<string>> {
  try {
    const list = await listHostSkills(ctx, args?.sessionId, args?.cwd);
    return new Set((Array.isArray(list) ? list : []).map(e => String(e?.name || '')).filter(Boolean));
  } catch (e: any) {
    if (e instanceof PilineError) throw e;
    throw new PilineError('skills/catalog-unavailable', `${purpose}：无法取得宿主 Skill 清单（${e?.message || e}），不能继续。`, 503);
  }
}

export async function hostReservedSkillNames(ctx: any, cwd?: string): Promise<string[]> {
  const fallback = fallbackReservedSkillNames();
  try {
    const names = new Set(fallback);
    for (const e of (await listHostSkills(ctx, undefined, cwd)) || []) {
      if (RESERVED_SKILL_SOURCES.includes(String(e?.source || '')) && String(e?.name || '').trim()) names.add(String(e.name).trim());
    }
    return [...names].sort();
  } catch { return fallback; }
}

export function validateOwnedSkillListSync(input: any, label: string, refsOnly: boolean, reservedNames = fallbackReservedSkillNames()) {
  const res = refsOnly ? validateOwnedSkillRefs(input, { reservedNames, label }) : validateOwnedSkills(input, { reservedNames, label });
  if (!res.ok) throw new PilineError('skills/invalid', res.errors.join('；'), 400);
  return res.skills;
}

export const validateOwnedSkillListAsync = async (ctx: any, input: any, label: string, refsOnly: boolean, cwd?: string) =>
  validateOwnedSkillListSync(input, label, refsOnly, await hostReservedSkillNames(ctx, cwd));

// ===== Unified 4-source skill stats & reader =====

function addUniqueEntry(map: Map<string, any[]>, name: string, item: any) {
  if (!name) return;
  const key = `${item.scope}:${item.kind}:${item.kind === 'agent' ? item.name : `${item.graphName}/${item.nodeKey}`}`;
  const list = map.get(name) || [];
  if (!list.some(x => x.key === key)) list.push({ ...item, key });
  map.set(name, list);
}

function collectScopeSkills(db: any, scope: Scope, workspaceId: string | null, refs: Map<string, any[]>) {
  const t = SCOPE_TABLES[scope];
  const owners = new Map<string, any[]>(), desc = new Map<string, string>();
  const scanDesc = (json: any) => { for (const s of parseOwnedSkills(json)) if (!desc.has(s.name)) desc.set(s.name, skillDescriptionOf(s.files)); };
  const aWhere = t.hasWorkspaceId ? 'workspace_id=? AND deleted_at IS NULL' : 'deleted_at IS NULL';
  const agents = db.prepare(`SELECT id,name,display_name,owned_skills_json FROM ${t.agents} WHERE ${aWhere} ORDER BY name`).all(...(t.hasWorkspaceId ? [workspaceId] : []));
  const skillsByAgent = new Map<string, string[]>();
  for (const r of db.prepare(`SELECT agent_id,skill_key FROM ${t.agentSkills}`).all()) {
    const arr = skillsByAgent.get(r.agent_id) || []; arr.push(String(r.skill_key)); skillsByAgent.set(r.agent_id, arr);
  }
  const gWhere = t.hasWorkspaceId ? 'g.workspace_id=? AND g.archived_at IS NULL' : 'g.archived_at IS NULL';
  const nodes = db.prepare(
    `SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json
     FROM ${t.nodes} n JOIN ${t.versions} v ON v.id=n.graph_version_id JOIN ${t.graphs} g ON g.id=v.graph_id WHERE ${gWhere}`,
  ).all(...(t.hasWorkspaceId ? [workspaceId] : []));
  for (const n of nodes) {
    const ref = { scope, kind: 'node', graphName: n.graphName, nodeName: n.nodeName || '', nodeKey: n.nodeKey };
    for (const name of ownedSkillNames(n.owned_skills_json)) { addUniqueEntry(owners, name, ref); addUniqueEntry(refs, name, ref); }
    for (const name of sanitizeNodeList(n.skills_json)) addUniqueEntry(refs, name, ref);
    scanDesc(n.owned_skills_json);
  }
  for (const a of agents) {
    const ref = { scope, kind: 'agent', name: a.name, displayName: a.display_name || '' };
    for (const name of ownedSkillNames(a.owned_skills_json)) { addUniqueEntry(owners, name, ref); addUniqueEntry(refs, name, ref); }
    for (const name of skillsByAgent.get(a.id) || []) addUniqueEntry(refs, name, ref);
    scanDesc(a.owned_skills_json);
  }
  return { owners, desc };
}

export function skillsStats(globalDb: any, wctx: WorkspaceContext | null, systemDirs?: Array<{ path: string; source: string }>) {
  const protocol = new Set(protocolSkillNames());
  const refs = new Map<string, any[]>();
  const strip = (list?: any[]) => (list || []).map(({ key: _k, ...rest }) => rest);
  const srcOf = (owners: any[]) => ['C', 'D'].filter(s => owners.some(o => (o.kind === 'node' ? 'C' : 'D') === s));
  const gData = collectScopeSkills(globalDb, 'global', null, refs);
  const systemList = discoverSystemSkills(systemDirs).filter(s => !protocol.has(s.name));
  const globalOwned = [...gData.owners.keys()].sort((a, b) => a.localeCompare(b)).filter(n => !protocol.has(n)).map(name => {
    const owners = strip(gData.owners.get(name));
    return { name, description: gData.desc.get(name) || '', sources: srcOf(owners), owners, refs: strip(refs.get(name)).filter(r => r.scope === 'global') };
  });
  if (!wctx) return { system: systemList.map(s => ({ ...s, sources: ['A'], refs: strip(refs.get(s.name)) })), globalOwned, workspace: null };

  const target = findProjectRoot(wctx.workspace?.path || '.');
  const dir = workspaceSkillDir(target.root);
  const diskByName = new Map(discoverWorkspaceSkills(target.root).map(s => [s.name, s]));
  const wData = collectScopeSkills(wctx.db, 'workspace', wctx.workspaceId, refs);
  const sysNames = new Set(systemList.map(s => s.name));
  const skills = [...new Set([...diskByName.keys(), ...wData.owners.keys()])].sort((a, b) => a.localeCompare(b)).map(name => {
    const disk = diskByName.get(name), owners = strip(wData.owners.get(name));
    return {
      name, description: disk ? disk.description : (wData.desc.get(name) || ''),
      sources: [...(disk ? ['B'] : []), ...srcOf(owners)], path: disk ? disk.path : join(dir, name),
      owners, refs: strip(refs.get(name)),
      ...(disk && sysNames.has(name) ? { shadowed: 'by-system' } : {}),
      ...(disk ? {} : owners.length ? { missing: true } : {}),
    };
  });
  return {
    system: systemList.map(s => ({ ...s, sources: ['A'], refs: strip(refs.get(s.name)), ...(diskByName.has(s.name) ? { shadowed: 'by-workspace' } : {}) })),
    globalOwned,
    workspace: { projectRoot: target.root, projectRootFound: target.found, dir, skills },
  };
}

export function workspaceSkillEntries(db: any, workspaceId: string, name: string, includeRefs: boolean) {
  const needle = String(name || '').trim();
  if (!needle) return [];
  const entries: any[] = [];
  for (const a of db.prepare('SELECT id,name,display_name,owned_skills_json FROM agents WHERE workspace_id=? AND deleted_at IS NULL ORDER BY name').all(workspaceId)) {
    const set = new Set(ownedSkillNames(a.owned_skills_json));
    if (includeRefs) for (const r of db.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=?').all(a.id)) set.add(String(r.skill_key));
    if (set.has(needle)) entries.push({ scope: 'workspace', kind: 'agent', agentId: a.id, agentName: a.name, name: a.name, displayName: a.display_name || '', label: `Agent ${a.display_name || a.name}` });
  }
  for (const n of db.prepare(
    `SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json
     FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id
     WHERE g.workspace_id=? AND g.archived_at IS NULL ORDER BY g.name, n.sort_order, n.id`,
  ).all(workspaceId)) {
    const set = new Set([...ownedSkillNames(n.owned_skills_json), ...(includeRefs ? sanitizeNodeList(n.skills_json) : [])]);
    if (set.has(needle)) entries.push({ scope: 'workspace', kind: 'node', graphName: n.graphName, nodeName: n.nodeName || '', nodeKey: n.nodeKey, label: `工作流 ${n.graphName} / 节点 ${n.nodeName || n.nodeKey}` });
  }
  return entries;
}

function readSkillBySource(globalDb: any, wctx: WorkspaceContext | null, p: any = {}, systemDirs?: Array<{ path: string; source: string }>) {
  const name = String(p?.name || '').trim(), source = String(p?.source || '').trim().toUpperCase();
  if (!SKILL_NAME_RE.test(name)) throw new PilineError('skills/not-found', `Skill 名「${name}」不合法或不存在。`, 404);
  if (source === 'A') {
    const dir = findSystemSkillDir((systemDirs || defaultSystemSkillDirs()).map((d: any) => (typeof d === 'string' ? d : d.path)), name);
    if (!dir) throw new PilineError('skills/not-found', `系统 Skill 目录里没有「${name}」。`, 404);
    const content = readSkillDirContents(dirname(dir), basename(dir));
    if (!content) throw new PilineError('skills/not-found', `Skill「${name}」不可读。`, 404);
    return { ...content, path: dir };
  }
  if (wctx) {
    const target = findProjectRoot(wctx.workspace?.path || '.');
    if (source === 'B') {
      const dir = findWorkspaceSkillDir(target.root, name);
      if (!dir) throw new PilineError('skills/not-found', `工作区里没有「${name}」的 Skill 目录。`, 404);
      const content = readSkillDirContents(dirname(dir), basename(dir));
      if (!content) throw new PilineError('skills/not-found', `Skill「${name}」不可读。`, 404);
      return { ...content, path: dir };
    }
    if (source === 'C' || source === 'D') {
      const owners = workspaceSkillEntries(wctx.db, wctx.workspaceId, name, false).map(({ agentId: _a, agentName: _n, label: _l, ...o }) => o);
      const dir = findWorkspaceSkillDir(target.root, name);
      if (dir) { const content = readSkillDirContents(dirname(dir), basename(dir)); if (content) return { ...content, path: dir, owners }; }
      if (!owners.length) throw new PilineError('skills/not-found', `工作区里没有「${name}」的 Skill 目录，也没有主人认领它。`, 404);
      return { name, description: '', files: {}, binaries: [], owners, missing: true, path: join(workspaceSkillDir(target.root), name) };
    }
    throw new PilineError('skills/source', 'skill.read 的 source 必须是 A/B/C/D。', 400);
  }
  if (source === 'C' || source === 'D') {
    const owners: any[] = [], declared: Array<{ owner: any; skill: any }> = [];
    for (const row of globalDb.prepare('SELECT name,display_name,owned_skills_json FROM global_agents WHERE deleted_at IS NULL ORDER BY name').all()) {
      const skill = parseOwnedSkills(row.owned_skills_json).find(s => s.name === name);
      if (skill) { const o = { scope: 'global', kind: 'agent', name: row.name, displayName: row.display_name || '' }; owners.push(o); declared.push({ owner: o, skill }); }
    }
    for (const row of globalDb.prepare('SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.owned_skills_json FROM global_graph_nodes n JOIN global_graph_versions v ON v.id=n.graph_version_id JOIN global_graphs g ON g.id=v.graph_id WHERE g.archived_at IS NULL ORDER BY g.name').all()) {
      const skill = parseOwnedSkills(row.owned_skills_json).find(s => s.name === name);
      if (skill) { const o = { scope: 'global', kind: 'node', graphName: row.graphName, nodeName: row.nodeName || '', nodeKey: row.nodeKey }; owners.push(o); declared.push({ owner: o, skill }); }
    }
    const wanted = p?.owner && typeof p.owner === 'object' ? p.owner : null;
    const match = (wanted && declared.find(d => d.owner.kind === wanted.kind && (wanted.kind === 'agent' ? d.owner.name === wanted.name : d.owner.graphName === wanted.graphName && d.owner.nodeKey === wanted.nodeKey))) || declared[0];
    if (!match) throw new PilineError('skills/not-found', `全局模板里没有 Skill「${name}」。`, 404);
    const files: Record<string, string> = {}, binaries: string[] = [];
    for (const [rel, c] of Object.entries(match.skill.files)) { if (looksBinary(rel, String(c))) binaries.push(rel); else files[rel] = String(c); }
    return { name, description: skillDescriptionOf(match.skill.files), owners, files, binaries };
  }
  throw new PilineError('skills/source', 'skill.read 的 source 必须是 A/C/D。', 400);
}

export const skillReadWorkspace = (wctx: WorkspaceContext, p: any = {}, systemDirs?: any) => readSkillBySource(wctx.globalDb, wctx, p, systemDirs);
export const skillReadGlobal = (globalDb: any, p: any = {}, systemDirs?: any) => readSkillBySource(globalDb, null, p, systemDirs);

export async function saveWorkspaceSkillDomain(hostCtx: any, wctx: WorkspaceContext, p: any = {}) {
  const checked = validateOwnedSkills([{ name: String(p?.name || '').trim() || '__pending-name__', files: p?.files }], { reservedNames: await hostReservedSkillNames(hostCtx, wctx.workspace.path), label: 'Skill' });
  if (!checked.ok) throw new PilineError('skills/invalid', checked.errors.join('；'), 400);
  const skill = checked.skills[0], target = findProjectRoot(wctx.workspace.path);
  return {
    skill: { name: skill.name, description: skillDescriptionOf(skill.files) },
    dir: writeWorkspaceSkill(target.root, skill),
    skills: discoverWorkspaceSkills(target.root),
    warnings: target.found ? [] : [`未找到含 .git 的项目根，Skill 写到工作区路径：${target.root}`],
  };
}

export function readWorkspaceSkillForUi(wctx: WorkspaceContext, p: any = {}) {
  try {
    return { skill: readWorkspaceSkill(findProjectRoot(wctx.workspace.path).root, String(p?.name || '').trim()) };
  } catch (e: any) {
    if (String(e?.message || '').includes('binary file not editable')) {
      throw new PilineError('skills/binary', `Skill「${p?.name}」里有二进制文件，界面暂不支持编辑；请直接修改磁盘上的目录。`, 409);
    }
    throw new PilineError('skills/not-found', `Skill「${p?.name}」在工作区里不存在或不可读。`, 404);
  }
}

export function deleteWorkspaceSkillDomain(wctx: WorkspaceContext, p: any = {}, syncCb: { syncAgent: (id: string) => void; syncGraph: (id: string) => void }) {
  const name = String(p?.name || '').trim();
  if (!SKILL_NAME_RE.test(name)) throw new PilineError('skills/invalid', `Skill 名不合法：${name || '(空)'}。`, 400);
  const entries = workspaceSkillEntries(wctx.db, wctx.workspaceId, name, true);
  if (entries.length) {
    const match = (e: any, o: any) => o && typeof o === 'object' && (e.kind === 'agent'
      ? (o.kind === 'agent' && String(o.name || '') === String(e.agentName || ''))
      : (o.kind === 'node' && String(o.graphName || '') === String(e.graphName || '') && String(o.nodeKey || '') === String(e.nodeKey || '')));
    const ownerEntry = p?.owner ? entries.find(e => match(e, p.owner)) : null;
    if (!ownerEntry || entries.some(e => e !== ownerEntry)) {
      throw new PilineError('skills/in-use', `Skill「${name}」仍被引用，不能删除：${[...new Set(entries.map(e => e.label))].join('；')}。`, 409);
    }
    const drop = (json: any) => { try { const arr = JSON.parse(json || '[]'); return JSON.stringify(Array.isArray(arr) ? arr.filter((i: any) => String(typeof i === 'string' ? i : i?.name || '') !== name) : []); } catch { return json; } };
    if (ownerEntry.kind === 'agent') {
      const a = wctx.db.prepare('SELECT id,owned_skills_json FROM agents WHERE id=? AND deleted_at IS NULL').get(ownerEntry.agentId);
      if (a) {
        wctx.db.prepare('UPDATE agents SET owned_skills_json=? WHERE id=?').run(drop(a.owned_skills_json), a.id);
        wctx.db.prepare('DELETE FROM agent_skills WHERE agent_id=? AND skill_key=?').run(a.id, name);
        syncCb.syncAgent(a.id);
      }
    } else {
      const gids = new Set<string>();
      for (const r of wctx.db.prepare('SELECT n.id,n.skills_json,n.owned_skills_json,v.graph_id FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id WHERE g.workspace_id=? AND g.archived_at IS NULL AND g.name=? AND n.key=?').all(wctx.workspaceId, ownerEntry.graphName, ownerEntry.nodeKey)) {
        wctx.db.prepare('UPDATE graph_nodes SET skills_json=?, owned_skills_json=? WHERE id=?').run(drop(r.skills_json), drop(r.owned_skills_json), r.id);
        gids.add(r.graph_id);
      }
      for (const gid of gids) syncCb.syncGraph(gid);
    }
  }
  const target = findProjectRoot(wctx.workspace.path);
  if (!removeWorkspaceSkill(target.root, name)) throw new PilineError('skills/not-found', `Skill「${name}」在工作区里不存在。`, 404);
  return { deleted: name, skills: discoverWorkspaceSkills(target.root) };
}

// ===== Settings, safe task-dir, catalog & config sync =====

export function readTaskColumns(wctx: WorkspaceContext, settingsMap?: Map<string, string>): string[] {
  let raw = settingsMap ? (settingsMap.get('task_columns') || '') : getSetting(wctx.db, 'workspace_settings', 'task_columns');
  if (!raw && wctx.globalDb) {
    const legacyKey = `task.columns.${wctx.workspaceId}`;
    const legacy = getSetting(wctx.globalDb, 'global_settings', legacyKey);
    if (legacy) { raw = legacy; try { setSetting(wctx.db, 'workspace_settings', 'task_columns', legacy); deleteSetting(wctx.globalDb, 'global_settings', legacyKey); } catch {} }
  }
  if (!raw) return DEFAULT_TASK_COLUMNS.slice();
  try { return normalizeTaskColumns(JSON.parse(raw)); } catch { return DEFAULT_TASK_COLUMNS.slice(); }
}

export function writeTaskColumns(wctx: WorkspaceContext, p: any = {}): string[] {
  let columns: string[];
  try { columns = normalizeTaskColumns(p && p.columns !== undefined ? p.columns : p); } catch (e: any) { throw new PilineError('task.columns/invalid', e?.message || 'invalid task columns', 400); }
  setSetting(wctx.db, 'workspace_settings', 'task_columns', JSON.stringify(columns));
  if (wctx.globalDb) try { deleteSetting(wctx.globalDb, 'global_settings', `task.columns.${wctx.workspaceId}`); } catch {}
  return columns;
}

export function setProjectPromptDomain(wctx: WorkspaceContext, p: any = {}): string {
  const prompt = normalizeProjectPrompt(p.prompt ?? p);
  withImmediateTx(wctx.db, tx => {
    if (prompt === '') deleteSetting(tx, 'workspace_settings', PROJECT_PROMPT_KEY);
    else setSetting(tx, 'workspace_settings', PROJECT_PROMPT_KEY, prompt);
    insertTaskEvent(tx, { subject: 'workspace', type: 'workspace.prompt.save', note: `项目提示词已保存（${[...prompt].length} 字符${prompt === '' ? '，已清除' : ''}）` });
  });
  return prompt;
}

export function previewProjectPromptDomain(wctx: WorkspaceContext, p: any = {}) {
  const agentId = String(p.agentId ?? '').trim();
  if (!agentId) throw new PilineError('workspace.prompt/invalid', '缺少 agentId。', 400);
  const agentRow = wctx.db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(agentId);
  if (!agentRow) throw new PilineError('workspace.prompt/invalid', `Agent 不存在或不可选：${agentId}`, 400);
  let nodePrompt = '';
  const nodeId = String(p.nodeId ?? '').trim();
  if (nodeId) {
    const row = wctx.db.prepare("SELECT n.prompt FROM graph_nodes n JOIN graph_versions gv ON gv.id=n.graph_version_id JOIN graphs g ON g.id=gv.graph_id WHERE n.id=? AND gv.status='published' AND g.workspace_id=? AND g.archived_at IS NULL").get(nodeId, wctx.workspaceId);
    if (!row) throw new PilineError('workspace.prompt/invalid', `节点不存在或不属于本工作区已发布工作流：${nodeId}`, 400);
    nodePrompt = typeof row.prompt === 'string' ? row.prompt : '';
  }
  return { text: promptLayers({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(agentRow), mission: nodePrompt, missionTitle: PROMPT_LAYER_NODE_TITLE }) };
}

export function buildWorkspaceInfoView(wctx: WorkspaceContext, preloaded: { tasks: any[]; graphs: any[]; agents: any[] }) {
  let schemaVersion: any = null;
  try { schemaVersion = readSchemaVersion(wctx.db); } catch {}
  return {
    workspacePath: wctx.workspace?.path || '', dbPath: wctx.workspace?.path ? resolveWorkspaceDbPath(wctx.workspace.path) : '',
    schemaVersion, taskCount: preloaded.tasks.filter(t => !t.archivedAt).length, graphCount: preloaded.graphs.length,
    agentCount: preloaded.agents.filter(a => a.kind === 'agent').length, humanCount: preloaded.agents.filter(a => a.kind === 'human').length,
  };
}

export function buildTaskDirsView(wctx: WorkspaceContext) {
  let root = '', tasks: any[] = [];
  try { root = wctx.workspace?.path ? taskDirRoot(wctx.workspace.path) : ''; } catch {}
  try {
    tasks = wctx.db.prepare('SELECT id,display_id,title,status,temp_dir FROM tasks WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 10').all().map((r: any) => {
      const dir = String(r.temp_dir || '');
      let exists = false;
      try { exists = dir !== '' && existsSync(dir); } catch {}
      return { taskId: r.id, displayId: padDisplayId(r.display_id), title: r.title, status: r.status, dir, exists };
    });
  } catch {}
  return { root, tasks };
}

function resolveSafeTaskPath(dir: string, raw: string, allowAbsolute: boolean, errCode: string) {
  if (!allowAbsolute && isAbsolute(raw)) throw new PilineError(errCode, 'path 必须是任务目录内的相对路径。', 400);
  let realBase: string, target: string, realTarget: string;
  try { realBase = realpathSync(dir); } catch { throw new PilineError(errCode.replace('/path', '/dir'), '任务目录不可访问。', 400); }
  if (isAbsolute(raw)) target = raw;
  else { try { target = assertInsideTaskDir(dir, raw); } catch { throw new PilineError(errCode, 'path 越出任务目录，已拒绝。', 400); } }
  try { realTarget = realpathSync(target); } catch { throw new PilineError(errCode, existsSync(target) ? '子路径不可访问。' : '路径不存在。', 404); }
  if (realTarget !== realBase && !realTarget.startsWith(realBase + '/')) throw new PilineError(errCode, 'path 经符号链接越出任务目录，已拒绝。', 400);
  return { realBase, realTarget };
}

export function taskDirListingDomain(wctx: WorkspaceContext, p: any = {}) {
  const SKIP = new Set(['.git', 'node_modules', '.DS_Store']);
  const taskId = String(p.taskId || '').trim(), rel = String(p.path ?? '').trim();
  const depth = Math.max(1, Math.min(5, Number.isFinite(Number(p.depth)) ? Math.floor(Number(p.depth)) : 3));
  const empty = (reason: string) => ({ taskId, root: '', rel, entries: [], truncated: false, total: 0, reason });
  const row = taskId ? wctx.db.prepare('SELECT id,temp_dir FROM tasks WHERE id=?').get(taskId) : null;
  const dir = String(row?.temp_dir || '').trim();
  if (!row) return empty('任务不存在。');
  if (!dir || !existsSync(dir)) return empty('任务尚未分配工作空间目录，或目录不存在。');
  let realBase: string, realTarget: string;
  try { ({ realBase, realTarget } = resolveSafeTaskPath(dir, rel, false, 'task.dir/path')); } catch (e: any) {
    if (e instanceof PilineError && e.status === 404) return empty('子路径不存在。');
    throw e;
  }
  if (!statSync(realTarget).isDirectory()) return empty('子路径不是目录。');
  let total = 0, truncated = false;
  const walk = (abs: string, d: number): any[] => {
    if (truncated) return [];
    let items: any[];
    try { items = readdirSync(abs, { withFileTypes: true }); } catch { return []; }
    const list: any[] = [];
    for (const it of items) {
      if (SKIP.has(it.name)) continue;
      try {
        const absPath = join(abs, it.name), st = statSync(absPath), real = realpathSync(absPath);
        if (real !== realBase && !real.startsWith(realBase + '/')) continue;
        list.push({ name: it.name, kind: st.isDirectory() ? 'dir' : 'file', size: st.size, mtime: new Date(st.mtimeMs).toISOString(), absPath });
      } catch {}
    }
    list.sort((a, b) => (a.kind !== b.kind ? (a.kind === 'dir' ? -1 : 1) : (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)));
    const out: any[] = [];
    for (const item of list) {
      if (total >= 500) { truncated = true; break; }
      total++;
      const entry: any = { name: item.name, kind: item.kind, size: item.size, mtime: item.mtime };
      if (item.kind === 'dir' && d < depth) entry.children = walk(item.absPath, d + 1);
      out.push(entry);
    }
    return out;
  };
  return { taskId, root: dir, rel, entries: walk(realTarget, 1), truncated, total };
}

export function fileOpenDomain(wctx: WorkspaceContext, p: any = {}) {
  const taskId = String(p.taskId || '').trim(), raw = String(p.path ?? '').trim(), mode = String(p.mode || 'probe');
  const row = taskId ? wctx.db.prepare('SELECT id,temp_dir FROM tasks WHERE id=?').get(taskId) : null;
  if (!row) throw new PilineError('file.open/not-found', '任务不存在。', 404);
  const dir = String(row.temp_dir || '').trim();
  if (!dir || !existsSync(dir)) throw new PilineError('file.open/dir', '任务尚未分配工作空间目录，或目录不存在。', 400);
  if (!raw) throw new PilineError('file.open/path', '缺少要打开的路径。', 400);
  const { realTarget } = resolveSafeTaskPath(dir, raw, true, 'file.open/path');
  if (mode === 'probe') return { taskId, path: raw, channels: { dsh: true, system: true } };
  if (mode === 'system') {
    if (process.platform !== 'darwin') throw new PilineError('file.open/unsupported', `当前平台（${process.platform}）暂不支持系统打开。`, 400);
    spawn('open', [realTarget], { detached: true, stdio: 'ignore' }).unref();
    return { taskId, path: raw, opened: true };
  }
  throw new PilineError('file.open/mode', `mode 只支持 probe / system（收到 ${mode}）。`, 400);
}

export async function loadCatalog(hostCtx: any, sessionId: string | undefined, workspacePath: string) {
  const llm = hostCtx.get?.('llm') || hostCtx.llm, providers: any[] = [];
  if (llm?.listProviders) {
    let list: any[] = [];
    try { list = llm.listProviders() || []; } catch {}
    for (const p of list) {
      let models: any[] = [];
      try { models = await llm.listModels(p.id); } catch {}
      providers.push({ id: p.id, name: p.name || p.id, models: (models || []).map((m: any) => ({ id: m.id, name: m.name || m.id, description: m.description || '' })) });
    }
  }
  let skillList: any[] = [], ownedSkills: any[] = [];
  try {
    skillList = ((await listHostSkills(hostCtx, sessionId, workspacePath || undefined)) || []).map((s: any) => ({ name: s.name, description: s.description || '', source: s.source || '', whenToUse: s.whenToUse || '' }));
  } catch {}
  if (workspacePath) try { ownedSkills = discoverWorkspaceSkills(findProjectRoot(workspacePath).root); } catch {}
  return { providers, skills: skillList, ownedSkills };
}

export function recordConfigError(store: any, kind: string, error: any) {
  if (!store?.configDiag) return;
  const message = String(`[${kind}] ${error?.message || error}`).slice(0, 400);
  store.configDiag.errors = [...(store.configDiag.errors || []).slice(-9), { at: new Date().toISOString(), message }];
  console.warn('[piline] config file sync failed:', message);
}

export function syncConfigSafe(store: any, kind: string, fn: () => void) {
  try { fn(); if (store?.configDiag) store.configDiag.errors = []; }
  catch (err) { recordConfigError(store, kind, err); }
}

const agentFileData = (db: any, a: any) => ({
  format: AGENT_FILE_FORMAT, formatVersion: 1, exportedAt: new Date().toISOString(),
  agent: {
    name: a.name, displayName: a.display_name, role: a.role || '', kind: a.kind,
    avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt || '',
    models: agentModels(a),
    skills: db.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key').all(a.id).map((x: any) => x.skill_key),
    ownedSkills: ownedSkillNames(a.owned_skills_json),
  },
});

export function syncAgentFile(wctx: WorkspaceContext, agentId: string, prevName: string | null = null) {
  const a = wctx.db.prepare('SELECT * FROM agents WHERE id=?').get(agentId);
  if (!a || a.deleted_at) return;
  const dirs = ensureConfigDirs(wctx.workspace.path);
  let stem = safeFileStem(a.name), file = join(dirs.agents, `${stem}.json`);
  try { if (readConfigFile(dirs.agents, `${stem}.json`)?.agent?.name !== a.name) file = join(dirs.agents, `${stem}-${shortHash(a.name)}.json`); } catch {}
  writeJsonAtomic(file, agentFileData(wctx.db, a));
  if (prevName && safeFileStem(prevName) !== safeFileStem(a.name)) removeJsonFile(join(dirs.agents, `${safeFileStem(prevName)}.json`));
}

export function syncGraphFile(wctx: WorkspaceContext, graphId: string) {
  const g = wctx.db.prepare('SELECT * FROM graphs WHERE id=?').get(graphId);
  if (!g) return;
  const versions = wctx.db.prepare('SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version').all(g.id);
  if (!versions.length) return;
  const base = [...versions].reverse().find((v: any) => v.status === 'published') || versions.at(-1);
  const draftRow = versions.at(-1).status === 'draft' && versions.at(-1).id !== base.id ? versions.at(-1) : null;
  const baseSnap = readVersionExportData(wctx.db, 'workspace', base);
  const draftSnap = draftRow ? readVersionExportData(wctx.db, 'workspace', draftRow) : null;
  writeJsonAtomic(join(ensureConfigDirs(wctx.workspace.path).workflows, `${safeFileStem(g.key)}.json`), {
    format: WORKFLOW_FILE_FORMAT, formatVersion: 1, exportedAt: new Date().toISOString(),
    graph: { key: g.key, name: g.name, description: g.description || '' }, status: baseSnap.status,
    version: { number: baseSnap.number, defaultL1Agent: baseSnap.defaultL1Agent },
    defaultL1Agent: baseSnap.defaultL1Agent, nodes: baseSnap.nodes, edges: baseSnap.edges,
    assignments: baseSnap.assignments, agents: baseSnap.agents,
    draft: draftSnap ? { number: draftSnap.number, defaultL1Agent: draftSnap.defaultL1Agent, nodes: draftSnap.nodes, edges: draftSnap.edges, assignments: draftSnap.assignments, agents: draftSnap.agents } : null,
  });
}

export function configExportAllDomain(wctx: WorkspaceContext) {
  const dirs = ensureConfigDirs(wctx.workspace.path);
  const agents = wctx.db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY name").all();
  for (const a of agents) writeJsonAtomic(join(dirs.agents, `${safeFileStem(a.name)}.json`), agentFileData(wctx.db, a));
  const graphs = wctx.db.prepare("SELECT * FROM graphs WHERE workspace_id=? AND archived_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY key").all(wctx.workspaceId);
  for (const g of graphs) syncGraphFile(wctx, g.id);
  const prune = (dir: string, stems: Set<string>, ownerOf: (d: any) => any, owners: Set<any>) => {
    for (const f of listConfigFiles(dir)) {
      if (stems.has(f.replace(/\.json$/, ''))) continue;
      try { const d = readConfigFile(dir, f); if (ownerOf(d) && !owners.has(ownerOf(d))) removeJsonFile(join(dir, f)); } catch {}
    }
  };
  prune(dirs.agents, new Set(agents.map((a: any) => safeFileStem(a.name))), d => d?.agent?.name, new Set(agents.map((a: any) => a.name)));
  prune(dirs.workflows, new Set(graphs.map((g: any) => safeFileStem(g.key))), d => d?.graph?.key, new Set(graphs.map((g: any) => g.key)));
  if (wctx.store?.configDiag) { wctx.store.configDiag.lastExportAt = new Date().toISOString(); wctx.store.configDiag.errors = []; }
  return { agents: agents.length, workflows: graphs.length };
}

export function configStatusView(wctx: WorkspaceContext, full: boolean) {
  try {
    const dirs = resolveConfigDirs(wctx.workspace.path);
    const aFiles = listConfigFiles(dirs.agents), wFiles = listConfigFiles(dirs.workflows), diag = wctx.store?.configDiag || {};
    return full
      ? { dir: dirs.dir, agents: { count: aFiles.length, files: aFiles }, workflows: { count: wFiles.length, files: wFiles }, lastExportAt: diag.lastExportAt || null, lastImportAt: diag.lastImportAt || null, bootstrappedAt: diag.bootstrappedAt || null, lastError: (diag.errors || []).at(-1) || null, errorCount: (diag.errors || []).length }
      : { dir: dirs.dir, agentCount: aFiles.length, workflowCount: wFiles.length, lastExportAt: diag.lastExportAt || null, lastImportAt: diag.lastImportAt || null, lastError: (diag.errors || []).at(-1) || null };
  } catch { return null; }
}
