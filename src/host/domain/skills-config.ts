import { createHash, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, networkInterfaces } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, resolve, sep } from 'node:path';
import { PilineError, assertCond, mustGet } from '../core/errors.js';
import { readSchemaVersion, table, withImmediateTx, type Row } from '../core/db.js';
import { resolveWorkspaceDataDir, resolveWorkspaceDbPath } from '../core/paths.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { PILINE_SKILLS } from '../skills.js';
import { BINARY_EXTENSIONS, OwnedSkill, RESERVED_SKILL_SOURCES, SKILL_NAME_RE, looksBinary, ownedSkillNames, parseOwnedSkills, parseSkillFrontmatter, skillDescriptionOf, skillFilePathError, validateOwnedSkillRefs, validateOwnedSkills } from '../../shared/owned-skills.js';
import { sanitizeNodeList } from '../../shared/wf-validate.js';
import { Scope, readVersionExportData } from '../repo/design-repo.js';
import { nodeSkillRowsOf, publishedNodePromptOf, scopeOwnerRows } from '../repo/design-repo.js';
import { deleteSetting, getSetting, insertTaskEvent, setSetting } from '../repo/collab-repo.js';
import { DEFAULT_TASK_COLUMNS, PROMPT_LAYER_NODE_TITLE, assertInsideTaskDir, normalizeTaskColumns, promptLayers, taskDirRoot } from './task-layout.js';
import { padDisplayId } from '../repo/execution-repo.js';
import { type SqlDb } from '../repo/sql-types.js';
export * from '../../shared/owned-skills.js';

export const PROJECT_PROMPT_KEY = 'project_prompt', PROJECT_PROMPT_MAX_CHARS = 131072, DEFAULT_L1_AGENT_KEY = 'default_l1_agent';

export const AGENT_FILE_FORMAT = 'piline.agent', WORKFLOW_FILE_FORMAT = 'piline.workflow';

const GARBAGE_FILES = new Set(['.DS_Store', 'Thumbs.db']);

const isDir = (p: string) => { try { return statSync(p).isDirectory(); } catch { return false; } };

const readEntries = (p: string) => { try { return readdirSync(p, { withFileTypes: true }); } catch { return []; } };

const sameOwner = (a: Row, b: Row) => !!(a && b && a.kind === b.kind && (a.kind === 'agent' ? String(a.agentName ?? a.name ?? '') === String(b.name || '') : String(a.graphName || '') === String(b.graphName || '') && String(a.nodeKey || '') === String(b.nodeKey || '')));

export function normalizeProjectPrompt(input: unknown): string {
  assertCond(typeof input === 'string', 'workspace.prompt/invalid', `项目提示词必须是字符串，收到 ${input === null ? 'null' : typeof input}。`);
  const value = input as string;
  assertCond(value.length <= PROJECT_PROMPT_MAX_CHARS, 'workspace.prompt/invalid', `项目提示词超过上限：${value.length}/${PROJECT_PROMPT_MAX_CHARS} 字符（UTF-16 计长）。`);
  return value.trim() === '' ? '' : value;
}

export const projectPromptOfDb = (db: SqlDb) => getSetting(db, 'workspace_settings', PROJECT_PROMPT_KEY);

export const agentBasePrompt = (a: Row) => (typeof (a?.base_prompt ?? a?.basePrompt) === 'string' ? String(a.base_prompt ?? a.basePrompt).trim() : '');


export const resolveConfigDirs = (wsRoot: string) => { const dir = join(resolveWorkspaceDataDir(wsRoot), 'config'); return { dir, agents: join(dir, 'agents'), workflows: join(dir, 'workflows') }; };

export const ensureConfigDirs = (wsRoot: string) => { const d = resolveConfigDirs(wsRoot); for (const p of [d.dir, d.agents, d.workflows]) mkdirSync(p, { recursive: true }); return d; };

export const shortHash = (v: unknown) => createHash('sha1').update(String(v ?? ''), 'utf8').digest('hex').slice(0, 8);

export function safeFileStem(raw: unknown): string {
  const s = String(raw ?? '').trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/\.{2,}/g, '.').replace(/^[.-]+|[.-]+$/g, '');
  return (s && s !== '.' && !s.includes('..')) ? s : `item-${shortHash(raw)}`;
}

export function writeJsonAtomic(file: string, data: unknown, hooks: Row = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.tmp-${randomUUID()}`;
  (hooks.writeFileSync || writeFileSync)(temp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  try { (hooks.renameSync || renameSync)(temp, file); } catch (e) { try { unlinkSync(temp); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } throw e; }
}

export const removeJsonFile = (file: string) => { try { unlinkSync(file); return true; } catch { return false; } };

export const listConfigFiles = (dir: string) => { try { return readdirSync(dir).filter((f: string) => f.endsWith('.json') && !f.includes('.tmp-')).sort(); } catch { return []; } };

export const readConfigFile = (dir: string, file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8'));

export const fileExists = (p: string) => existsSync(p);
// ===== Unified skill directory walker (frontmatter-name aware) =====

export const protocolSkillNames = (): string[] => PILINE_SKILLS.map(s => s.name);

export const defaultSystemSkillDirs = (env: Row = process.env, home = homedir()): string[] => [
  join(home, '.agents', 'skills'), join(home, '.dsh', 'skills'),
  ...(typeof env?.DSH_BUNDLED_SKILL_DIR === 'string' && env.DSH_BUNDLED_SKILL_DIR.trim() ? [resolve(env.DSH_BUNDLED_SKILL_DIR)] : []),
];

function readSkillHeader(dir: string, fallback: string) {
  const file = join(dir, 'SKILL.md');
  if (!existsSync(file)) return null;
  try { const h = parseSkillFrontmatter(readFileSync(file, 'utf8')); return { name: String(h?.name || '').trim() || fallback, description: String(h?.description || '').trim() }; }
  catch { return { name: fallback, description: '' }; }
}

function walkSkillBases(dirs: Array<{ path: string; source: string }>, includeSelf: boolean, onHit: (info: { name: string; description: string; source: string; path: string }) => boolean | void) {
  for (const { path: base, source } of dirs) {
    if (!base || !isDir(base)) continue;
    if (includeSelf) { const h = readSkillHeader(base, basename(base)); if (h && onHit({ ...h, source, path: base }) === true) return; }
    for (const e of readEntries(base)) {
      if (!e.isDirectory() || e.name === '.system' || (!includeSelf && e.name.startsWith('.'))) continue;
      const cand = join(base, e.name), h = readSkillHeader(cand, e.name);
      if (h && onHit({ ...h, source, path: cand }) === true) return;
    }
  }
}

function scanSkillDirs(dirs: Array<{ path: string; source: string }>, includeSelf: boolean) {
  const byName = new Map<string, { name: string; description: string; source: string; path: string }>();
  walkSkillBases(dirs, includeSelf, info => { if (info.name && !byName.has(info.name)) byName.set(info.name, info); });
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function findSkillDirIn(dirs: Iterable<string>, name: string, includeSelf: boolean): string | null {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  const list = [...dirs].filter(Boolean);
  for (const base of list) { const direct = join(base, clean); if (readSkillHeader(direct, clean)?.name === clean) return direct; }
  let found: string | null = null;
  walkSkillBases(list.map(path => ({ path, source: '' })), includeSelf, info => { if (info.name === clean) { found = info.path; return true; } });
  return found;
}

export const discoverSystemSkills = (dirs = defaultSystemSkillDirs().map(path => ({ path, source: path === join(homedir(), '.agents', 'skills') ? 'agents' : path === join(homedir(), '.dsh', 'skills') ? 'dsh' : 'bundled' }))) => scanSkillDirs(dirs, true);

export const discoverSystemSkillNames = (dirs: Iterable<string> = defaultSystemSkillDirs()) => scanSkillDirs([...dirs].map(path => ({ path, source: 'sys' })), true).map(s => s.name);

export const fallbackReservedSkillNames = (env: Row = process.env, home = homedir()) => [...new Set([...discoverSystemSkillNames(defaultSystemSkillDirs(env, home)), ...protocolSkillNames()])].sort();

export function findProjectRoot(start: string): { root: string; found: boolean } {
  /* 项目根显式绑定为当前工作区路径；不再向上探测 .git，避免把 Git 当成所有项目的根判据。 */
  return { root: resolve(String(start || '.')), found: true };
}

export const workspaceSkillDir = (root: string) => join(root, '.agents', 'skills');

export const workspaceSkillDirs = (root: string) => [workspaceSkillDir(root), join(root, '.dsh', 'skills')];

export const discoverWorkspaceSkills = (root: string) => scanSkillDirs(workspaceSkillDirs(root).map(path => ({ path, source: 'ws' })), false).map(({ name, description, path }) => ({ name, description, path }));


export const findWorkspaceSkillDir = (root: string, name: string) => findSkillDirIn(workspaceSkillDirs(root), name, false);

function readDirFiles(dir: string, rejectBinary: boolean) {
  const files: Record<string, string> = {}, binaries: string[] = [];
  const walk = (abs: string, prefix: string) => {
    for (const e of readEntries(abs)) {
      if (GARBAGE_FILES.has(e.name)) continue;
      const childAbs = join(abs, e.name), rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory()) { walk(childAbs, rel); continue; }
      if (!e.isFile()) continue;
      let raw: string; try { raw = readFileSync(childAbs, 'utf8'); } catch { continue; }
      if (raw.includes('\0') || (!rejectBinary && BINARY_EXTENSIONS.has(String(e.name.split('.').pop() || '').toLowerCase()))) { if (rejectBinary) throw new Error(`owned skill: binary file not editable: ${rel}`); binaries.push(rel); }
      else files[rel] = raw;
    }
  };
  walk(dir, '');
  return { files, binaries };
}

export function readSkillDirContents(baseDir: string, name: string) {
  const base = resolve(baseDir), clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) return null;
  let dir = join(base, clean);
  if (!existsSync(join(dir, 'SKILL.md'))) dir = findSkillDirIn([base], clean, false) || '';
  if (!dir || dir === base || !dir.startsWith(base + sep) || !isDir(dir)) return null;
  const { files, binaries } = readDirFiles(dir, false), h = parseSkillFrontmatter(files['SKILL.md'] || '');
  return { name: String(h?.name || clean).trim() || clean, description: String(h?.description || '').trim(), files, binaries };
}

export function writeSkillDirAtomic(base: string, skill: OwnedSkill, hooks: Row = {}): string {
  const name = String(skill?.name || '');
  if (!SKILL_NAME_RE.test(name)) throw new Error(`owned skill: invalid skill name: ${name}`);
  const writeFile = hooks.writeFile || ((p: string, c: string) => writeFileSync(p, c, 'utf8')), rename = hooks.renameSync || ((a: string, b: string) => renameSync(a, b));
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
      mkdirSync(dirname(abs), { recursive: true }); writeFile(abs, content);
    }
    const moved = existsSync(target);
    if (moved) rename(target, backup);
    try { rename(temp, target); } catch (e) { if (moved) try { rename(backup, target); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } throw e; }
    if (moved) rmSync(backup, { recursive: true, force: true });
    return target;
  } catch (e) { rmSync(temp, { recursive: true, force: true }); throw e; }
}

export function writeOwnedSkills(root: string, skills: OwnedSkill[], hooks: Row = {}) {
  const base = workspaceSkillDir(root), written: string[] = [], skipped: string[] = [], seen = new Set<string>();
  for (const s of skills) {
    if (!SKILL_NAME_RE.test(s.name) || seen.has(s.name)) continue;
    seen.add(s.name);
    if (findSkillDirIn([base], s.name, false)) skipped.push(s.name); else written.push(writeSkillDirAtomic(base, s, hooks));
  }
  return { written, skipped };
}

export const writeWorkspaceSkill = (root: string, skill: OwnedSkill, hooks: Row = {}) => writeSkillDirAtomic(workspaceSkillDir(root), skill, hooks);

function resolveWsSkillTarget(root: string, name: string) {
  const clean = String(name || '').trim();
  if (!SKILL_NAME_RE.test(clean)) throw new Error(`owned skill: invalid skill name: ${clean}`);
  return { clean, dir: findSkillDirIn([workspaceSkillDir(root)], clean, false) };
}

export function removeWorkspaceSkill(root: string, name: string): boolean {
  const { dir } = resolveWsSkillTarget(root, name);
  if (!dir || !existsSync(dir)) return false;
  if (!statSync(dir).isDirectory()) throw new Error(`owned skill: not a directory: ${dir}`);
  rmSync(dir, { recursive: true, force: true });
  return true;
}

export function readWorkspaceSkill(root: string, name: string): OwnedSkill {
  const { clean, dir } = resolveWsSkillTarget(root, name);
  if (!dir || !isDir(dir)) throw new Error(`owned skill: not found: ${clean}`);
  const { files } = readDirFiles(dir, true);
  return { name: String(parseSkillFrontmatter(files['SKILL.md'] || '')?.name || clean).trim() || clean, files };
}

export function readWorkspaceSkillForUi(wctx: WorkspaceContext, p: Row = {}) {
  try { return { skill: readWorkspaceSkill(findProjectRoot(wctx.workspace.path).root, String(p?.name || '').trim()) }; }
  catch (e) {
    if (String((e as { message?: string })?.message || '').includes('binary file not editable')) throw new PilineError('skills/binary', `Skill「${p?.name}」里有二进制文件，界面暂不支持编辑；请直接修改磁盘上的目录。`, 409);
    throw new PilineError('skills/not-found', `Skill「${p?.name}」在工作区里不存在或不可读。`, 404);
  }
}
// ===== Host catalog & 4-source skill stats / read / CRUD =====

export async function listHostSkills(ctx: Row, sessionId?: string, cwd?: string): Promise<Row[]> {
  let svc: Row | null = null, scope: unknown, lease: Row | null = null;
  try { const s = ctx?.get?.('skills') || ctx?.skills; if (s?.list) svc = s; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  assertCond(svc, 'skills/catalog-unavailable', '无法取得宿主 Skill 清单（宿主 Skill 服务缺失），不能继续。请重启宿主或检查插件状态后重试。', 503);
  const agents = ctx?.get?.('agents') || ctx?.agents;
  if (sessionId && agents?.get) try { const live = agents.get(sessionId); if (live !== undefined) scope = live; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  if (scope === undefined) { const presets = ctx?.get?.('agentPresets') || ctx?.agentPresets; if (presets?.acquireScope) try { lease = await presets.acquireScope(); scope = lease?.key; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
  try { return await svc!.list({ cwd, scope }); }
  finally { const sym = (Symbol as any).asyncDispose; if (lease && sym && typeof lease[sym] === 'function') try { await lease[sym](); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
}

export async function requireSkillCatalog(ctx: Row, purpose: string, args: Row = {}): Promise<Set<string>> {
  try { return new Set(((await listHostSkills(ctx, args?.sessionId, args?.cwd)) || []).map(e => String(e?.name || '')).filter(Boolean)); }
  catch (e) { if (e instanceof PilineError) throw e; throw new PilineError('skills/catalog-unavailable', `${purpose}：无法取得宿主 Skill 清单（${(e as Row)?.message || e}），不能继续。`, 503); }
}

export async function hostReservedSkillNames(ctx: Row, cwd?: string): Promise<string[]> {
  const fallback = fallbackReservedSkillNames();
  try {
    const names = new Set(fallback);
    for (const e of (await listHostSkills(ctx, undefined, cwd)) || []) if (RESERVED_SKILL_SOURCES.includes(String(e?.source || '')) && String(e?.name || '').trim()) names.add(String(e.name).trim());
    return [...names].sort();
  } catch { return fallback; }
}

export function validateOwnedSkillListSync(input: unknown, label: string, refsOnly: boolean, reservedNames = fallbackReservedSkillNames()) {
  const res = refsOnly ? validateOwnedSkillRefs(input, { reservedNames, label }) : validateOwnedSkills(input, { reservedNames, label });
  assertCond(res.ok, 'skills/invalid', res.errors.join('；'));
  return res.skills;
}

export const validateOwnedSkillListAsync = async (ctx: Row, input: Row, label: string, refsOnly: boolean, cwd?: string) => validateOwnedSkillListSync(input, label, refsOnly, await hostReservedSkillNames(ctx, cwd));

const queryScopeOwners = (db: SqlDb, scope: Scope, wsId: string | null) => scopeOwnerRows(db, scope, wsId);

const agentOwner = (scope: Scope, a: Row) => ({ scope, kind: 'agent', name: a.name, displayName: a.display_name || '' });

const nodeOwner = (scope: Scope, n: Row) => ({ scope, kind: 'node', graphName: n.graphName, nodeName: n.nodeName || '', nodeKey: n.nodeKey });

function collectScopeSkills(db: SqlDb, scope: Scope, wsId: string | null, refs: Map<string, any[]>) {
  const { agents, nodes, skillsByAgent } = queryScopeOwners(db, scope, wsId), owners = new Map<string, any[]>(), desc = new Map<string, string>();
  const add = (map: Map<string, any[]>, name: string, item: Row) => {
    if (!name) return;
    const key = `${item.scope}:${item.kind}:${item.kind === 'agent' ? item.name : `${item.graphName}/${item.nodeKey}`}`, list = map.get(name) || [];
    if (!list.some(x => x.key === key)) list.push({ ...item, key });
    map.set(name, list);
  };
  const scan = (ref: Row, ownedJson: Row, extraRefs: string[]) => {
    for (const nm of ownedSkillNames(ownedJson)) { add(owners, nm, ref); add(refs, nm, ref); }
    for (const nm of extraRefs) add(refs, nm, ref);
    for (const s of parseOwnedSkills(ownedJson)) if (!desc.has(s.name)) desc.set(s.name, skillDescriptionOf(s.files));
  };
  for (const n of nodes) scan(nodeOwner(scope, n), n.owned_skills_json, sanitizeNodeList(n.skills_json));
  for (const a of agents) scan(agentOwner(scope, a), a.owned_skills_json, skillsByAgent.get(a.id) || []);
  return { owners, desc };
}

export function skillsStats(globalDb: unknown, wctx: WorkspaceContext | null, systemDirs?: Array<{ path: string; source: string }>) {
  const protocol = new Set(protocolSkillNames()), refs = new Map<string, any[]>();
  const strip = (list?: Row[]) => (list || []).map(({ key: _k, ...rest }) => rest), srcOf = (owners: Row[]) => ['C', 'D'].filter(s => owners.some(o => (o.kind === 'node' ? 'C' : 'D') === s));
  const gData = collectScopeSkills(globalDb as SqlDb, 'global', null, refs), systemList = discoverSystemSkills(systemDirs).filter(s => !protocol.has(s.name));
  const globalOwned = [...gData.owners.keys()].sort((a, b) => a.localeCompare(b)).filter(n => !protocol.has(n)).map(name => {
    const owners = strip(gData.owners.get(name));
    return { name, description: gData.desc.get(name) || '', sources: srcOf(owners), owners, refs: strip(refs.get(name)).filter(r => r.scope === 'global') };
  });
  if (!wctx) return { system: systemList.map(s => ({ ...s, sources: ['A'], refs: strip(refs.get(s.name)) })), globalOwned, workspace: null };
  const target = findProjectRoot(wctx.workspace?.path || '.'), dir = workspaceSkillDir(target.root);
  const diskByName = new Map(discoverWorkspaceSkills(target.root).map(s => [s.name, s])), wData = collectScopeSkills(wctx.db, 'workspace', wctx.workspaceId, refs), sysNames = new Set(systemList.map(s => s.name));
  const skills = [...new Set([...diskByName.keys(), ...wData.owners.keys()])].sort((a, b) => a.localeCompare(b)).map(name => {
    const disk = diskByName.get(name), owners = strip(wData.owners.get(name));
    return { name, description: disk ? disk.description : (wData.desc.get(name) || ''), sources: [...(disk ? ['B'] : []), ...srcOf(owners)], path: disk ? disk.path : join(dir, name), owners, refs: strip(refs.get(name)), ...(disk && sysNames.has(name) ? { shadowed: 'by-system' } : {}), ...(disk ? {} : owners.length ? { missing: true } : {}) };
  });
  return { system: systemList.map(s => ({ ...s, sources: ['A'], refs: strip(refs.get(s.name)), ...(diskByName.has(s.name) ? { shadowed: 'by-workspace' } : {}) })), globalOwned, workspace: { projectRoot: target.root, projectRootFound: target.found, dir, skills } };
}

function workspaceSkillEntries(db: SqlDb, wsId: string, name: string, includeRefs: boolean) {
  const needle = String(name || '').trim();
  if (!needle) return [];
  const { agents, nodes, skillsByAgent } = queryScopeOwners(db, 'workspace', wsId), entries: Row[] = [];
  for (const a of agents) if (new Set([...ownedSkillNames(a.owned_skills_json), ...(includeRefs ? (skillsByAgent.get(a.id) || []) : [])]).has(needle)) entries.push({ ...agentOwner('workspace', a), agentId: a.id, agentName: a.name, label: `Agent ${a.display_name || a.name}` });
  for (const n of nodes) if (new Set([...ownedSkillNames(n.owned_skills_json), ...(includeRefs ? sanitizeNodeList(n.skills_json) : [])]).has(needle)) entries.push({ ...nodeOwner('workspace', n), label: `工作流 ${n.graphName} / 节点 ${n.nodeName || n.nodeKey}` });
  return entries;
}

function readSkillBySource(globalDb: SqlDb, wctx: WorkspaceContext | null, p: Row = {}, systemDirs?: unknown) {
  const name = String(p?.name || '').trim(), source = String(p?.source || '').trim().toUpperCase();
  assertCond(SKILL_NAME_RE.test(name), 'skills/not-found', `Skill 名「${name}」不合法或不存在。`, 404);
  if (source === 'A' || (wctx && source === 'B')) {
    const dir = source === 'A' ? findSkillDirIn(((systemDirs || defaultSystemSkillDirs()) as Array<string | Row>).map(d => (typeof d === 'string' ? d : d.path)), name, true) : findWorkspaceSkillDir(findProjectRoot(wctx!.workspace?.path || '.').root, name);
    const hit = mustGet(dir, 'skills/not-found', source === 'A' ? `系统 Skill 目录里没有「${name}」。` : `工作区里没有「${name}」的 Skill 目录。`);
    return { ...mustGet(readSkillDirContents(dirname(hit), basename(hit)), 'skills/not-found', `Skill「${name}」不可读。`), path: hit };
  }
  assertCond(source === 'C' || source === 'D', 'skills/source', `skill.read 的 source 必须是 ${wctx ? 'A/B/C/D' : 'A/C/D'}。`);
  if (wctx) {
    const target = findProjectRoot(wctx.workspace?.path || '.'), owners = workspaceSkillEntries(wctx.db, wctx.workspaceId, name, false).map(({ agentId: _a, agentName: _n, label: _l, ...o }) => o);
    const dir = findWorkspaceSkillDir(target.root, name), content = dir && readSkillDirContents(dirname(dir), basename(dir));
    if (content) return { ...content, path: dir, owners };
    assertCond(owners.length > 0, 'skills/not-found', `工作区里没有「${name}」的 Skill 目录，也没有主人认领它。`, 404);
    return { name, description: '', files: {}, binaries: [], owners, missing: true, path: join(workspaceSkillDir(target.root), name) };
  }
  const { agents, nodes } = queryScopeOwners(globalDb, 'global', null), owners: Row[] = [], declared: Array<{ owner: Row; skill: Row }> = [];
  for (const [list, mk] of [[agents, agentOwner], [nodes, nodeOwner]] as Array<[any[], (s: Scope, r: Row) => any]>) {
    for (const r of list) { const skill = parseOwnedSkills(r.owned_skills_json).find(s => s.name === name); if (skill) { const o = mk('global', r); owners.push(o); declared.push({ owner: o, skill }); } }
  }
  const match = mustGet((p?.owner && typeof p.owner === 'object' && declared.find(d => sameOwner(d.owner, p.owner))) || declared[0], 'skills/not-found', `全局模板里没有 Skill「${name}」。`);
  const files: Record<string, string> = {}, binaries: string[] = [];
  for (const [rel, c] of Object.entries(match.skill.files)) { if (looksBinary(rel, String(c))) binaries.push(rel); else files[rel] = String(c); }
  return { name, description: skillDescriptionOf(match.skill.files), owners, files, binaries };
}

export const skillReadWorkspace = (wctx: WorkspaceContext, p: Row = {}, systemDirs?: unknown) => readSkillBySource(wctx.globalDb, wctx, p, systemDirs);

export const skillReadGlobal = (globalDb: unknown, p: Row = {}, systemDirs?: unknown) => readSkillBySource(globalDb as SqlDb, null, p, systemDirs);

export async function saveWorkspaceSkillDomain(hostCtx: Row, wctx: WorkspaceContext, p: Row = {}) {
  const checked = validateOwnedSkills([{ name: String(p?.name || '').trim() || '__pending-name__', files: p?.files }], { reservedNames: await hostReservedSkillNames(hostCtx, wctx.workspace.path), label: 'Skill' });
  assertCond(checked.ok, 'skills/invalid', checked.errors.join('；'));
  const skill = checked.skills[0], target = findProjectRoot(wctx.workspace.path);
  return { skill: { name: skill.name, description: skillDescriptionOf(skill.files) }, dir: writeWorkspaceSkill(target.root, skill), skills: discoverWorkspaceSkills(target.root), warnings: [] };
}

export function deleteWorkspaceSkillDomain(wctx: WorkspaceContext, p: Row = {}, syncCb: { syncAgent: (id: string) => void; syncGraph: (id: string) => void }) {
  const name = String(p?.name || '').trim();
  assertCond(SKILL_NAME_RE.test(name), 'skills/invalid', `Skill 名不合法：${name || '(空)'}。`);
  const entries = workspaceSkillEntries(wctx.db, wctx.workspaceId, name, true);
  if (entries.length) {
    const ownerEntry = p?.owner ? entries.find(e => sameOwner(e, p.owner)) : null;
    assertCond(ownerEntry && !entries.some(e => e !== ownerEntry), 'skills/in-use', `Skill「${name}」仍被引用，不能删除：${[...new Set(entries.map(e => e.label))].join('；')}。`, 409);
    const owner = ownerEntry as Row;
    const drop = (json: unknown) => { try { const arr = JSON.parse(String(json || '[]')); return JSON.stringify(Array.isArray(arr) ? arr.filter((i: Row) => String(typeof i === 'string' ? i : i?.name || '') !== name) : []); } catch { return json; } };
    if (owner.kind === 'agent') {
      const a = table(wctx.db, 'agents').findOne('id=? AND deleted_at IS NULL', owner.agentId);
      if (a) { table(wctx.db, 'agents').patch(a.id, { owned_skills_json: drop(a.owned_skills_json) }); table(wctx.db, 'agent_skills').delWhere('agent_id=? AND skill_key=?', a.id, name); syncCb.syncAgent(a.id); }
    } else {
      const gids = new Set<string>();
      for (const r of nodeSkillRowsOf(wctx.db, wctx.workspaceId, owner.graphName, owner.nodeKey)) {
        table(wctx.db, 'graph_nodes').patch(r.id, { skills_json: drop(r.skills_json), owned_skills_json: drop(r.owned_skills_json) });
        gids.add(r.graph_id);
      }
      for (const gid of gids) syncCb.syncGraph(gid);
    }
  }
  const target = findProjectRoot(wctx.workspace.path);
  assertCond(removeWorkspaceSkill(target.root, name), 'skills/not-found', `Skill「${name}」在工作区里不存在。`, 404);
  return { deleted: name, skills: discoverWorkspaceSkills(target.root) };
}
// ===== Settings, safe task-dir, catalog & config sync =====

export function readTaskColumns(wctx: WorkspaceContext, settingsMap?: Map<string, string>): string[] {
  let raw = settingsMap ? (settingsMap.get('task_columns') || '') : getSetting(wctx.db, 'workspace_settings', 'task_columns');
  if (!raw && wctx.globalDb) {
    const legacyKey = `task.columns.${wctx.workspaceId}`, legacy = getSetting(wctx.globalDb, 'global_settings', legacyKey);
    if (legacy) { raw = legacy; try { setSetting(wctx.db, 'workspace_settings', 'task_columns', legacy); deleteSetting(wctx.globalDb, 'global_settings', legacyKey); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
  }
  try { return raw ? normalizeTaskColumns(JSON.parse(raw)) : DEFAULT_TASK_COLUMNS.slice(); } catch { return DEFAULT_TASK_COLUMNS.slice(); }
}

export function writeTaskColumns(wctx: WorkspaceContext, p: Row = {}): string[] {
  let columns: string[];
  try { columns = normalizeTaskColumns(p && p.columns !== undefined ? p.columns : p); } catch (e) { throw new PilineError('task.columns/invalid', (e as Row)?.message || 'invalid task columns', 400); }
  setSetting(wctx.db, 'workspace_settings', 'task_columns', JSON.stringify(columns));
  if (wctx.globalDb) try { deleteSetting(wctx.globalDb, 'global_settings', `task.columns.${wctx.workspaceId}`); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return columns;
}

export function setProjectPromptDomain(wctx: WorkspaceContext, p: Row = {}): string {
  const prompt = normalizeProjectPrompt(p.prompt ?? p);
  withImmediateTx(wctx.db, tx => {
    if (prompt === '') deleteSetting(tx, 'workspace_settings', PROJECT_PROMPT_KEY); else setSetting(tx, 'workspace_settings', PROJECT_PROMPT_KEY, prompt);
    insertTaskEvent(tx, { subject: 'workspace', type: 'workspace.prompt.save', note: `项目提示词已保存（${[...prompt].length} 字符${prompt === '' ? '，已清除' : ''}）` });
  });
  return prompt;
}

export function previewProjectPromptDomain(wctx: WorkspaceContext, p: Row = {}) {
  const agentId = String(p.agentId ?? '').trim(), nodeId = String(p.nodeId ?? '').trim();
  assertCond(agentId, 'workspace.prompt/invalid', '缺少 agentId。');
  const agentRow = mustGet(table(wctx.db, 'agents').findOne("id=? AND deleted_at IS NULL AND kind='agent'", agentId), 'workspace.prompt/invalid', `Agent 不存在或不可选：${agentId}`, 400);
  const nodePrompt = nodeId ? String(mustGet(publishedNodePromptOf(wctx.db, nodeId, wctx.workspaceId), 'workspace.prompt/invalid', `节点不存在或不属于本工作区已发布工作流：${nodeId}`, 400).prompt || '') : '';
  return { text: promptLayers({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(agentRow), mission: nodePrompt, missionTitle: PROMPT_LAYER_NODE_TITLE }) };
}

export function buildWorkspaceInfoView(wctx: WorkspaceContext, preloaded: { tasks: Row[]; graphs: Row[]; agents: Row[] }) {
  let schemaVersion: unknown = null; try { schemaVersion = readSchemaVersion(wctx.db); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return { workspacePath: wctx.workspace?.path || '', dbPath: wctx.workspace?.path ? resolveWorkspaceDbPath(wctx.workspace.path) : '', schemaVersion,
    taskCount: preloaded.tasks.filter(t => !t.archivedAt).length, graphCount: preloaded.graphs.length, agentCount: preloaded.agents.filter(a => a.kind === 'agent').length, humanCount: preloaded.agents.filter(a => a.kind === 'human').length };
}

export function buildTaskDirsView(wctx: WorkspaceContext) {
  let root = '', tasks: Row[] = [];
  try { root = wctx.workspace?.path ? taskDirRoot(wctx.workspace.path) : ''; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  try { tasks = table(wctx.db, 'tasks').findAll('archived_at IS NULL ORDER BY created_at DESC LIMIT 10').map((r: Row) => { const dir = String(r.temp_dir || ''); let exists = false; try { exists = dir !== '' && existsSync(dir); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } return { taskId: r.id, displayId: padDisplayId(r.display_id), title: r.title, status: r.status, dir, exists }; }); }
  catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return { root, tasks };
}

function resolveSafeTaskPath(dir: string, raw: string, allowAbs: boolean, errCode: string) {
  assertCond(allowAbs || !isAbsolute(raw), errCode, 'path 必须是任务目录内的相对路径。');
  let realBase: string, target: string, realTarget: string;
  try { realBase = realpathSync(dir); } catch { throw new PilineError(errCode.replace('/path', '/dir'), '任务目录不可访问。', 400); }
  if (isAbsolute(raw)) target = raw;
  else { try { target = assertInsideTaskDir(dir, raw); } catch { throw new PilineError(errCode, 'path 越出任务目录，已拒绝。', 400); } }
  try { realTarget = realpathSync(target); } catch { throw new PilineError(errCode, existsSync(target) ? '子路径不可访问。' : '路径不存在。', 404); }
  assertCond(realTarget === realBase || realTarget.startsWith(realBase + '/'), errCode, 'path 经符号链接越出任务目录，已拒绝。');
  return { realBase, realTarget };
}

export function taskDirListingDomain(wctx: WorkspaceContext, p: Row = {}) {
  const SKIP = new Set(['.git', 'node_modules', '.DS_Store']), taskId = String(p.taskId || '').trim(), rel = String(p.path ?? '').trim();
  const depth = Math.max(1, Math.min(5, Number.isFinite(Number(p.depth)) ? Math.floor(Number(p.depth)) : 3));
  const empty = (reason: string) => ({ taskId, root: '', rel, entries: [], truncated: false, total: 0, reason });
  const row = taskId ? table(wctx.db, 'tasks').byId(taskId) : null, dir = String(row?.temp_dir || '').trim();
  if (!row) return empty('任务不存在。');
  if (!dir || !existsSync(dir)) return empty('任务尚未分配工作空间目录，或目录不存在。');
  let realBase: string, realTarget: string;
  try { ({ realBase, realTarget } = resolveSafeTaskPath(dir, rel, false, 'task.dir/path')); }
  catch (e) { if (e instanceof PilineError && e.status === 404) return empty('子路径不存在。'); throw e; }
  if (!statSync(realTarget).isDirectory()) return empty('子路径不是目录。');
  let total = 0, truncated = false;
  const walk = (abs: string, d: number): Row[] => {
    if (truncated) return [];
    const list: Row[] = [];
    for (const it of readEntries(abs)) {
      if (SKIP.has(it.name)) continue;
      try {
        const absPath = join(abs, it.name), st = statSync(absPath), real = realpathSync(absPath);
        if (real === realBase || real.startsWith(realBase + '/')) list.push({ name: it.name, kind: st.isDirectory() ? 'dir' : 'file', size: st.size, mtime: new Date(st.mtimeMs).toISOString(), absPath });
      } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    }
    list.sort((a, b) => (a.kind !== b.kind ? (a.kind === 'dir' ? -1 : 1) : (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)));
    const out: Row[] = [];
    for (const item of list) { if (total >= 500) { truncated = true; break; } total++; out.push({ name: item.name, kind: item.kind, size: item.size, mtime: item.mtime, ...(item.kind === 'dir' && d < depth ? { children: walk(item.absPath, d + 1) } : {}) }); }
    return out;
  };
  return { taskId, root: dir, rel, entries: walk(realTarget, 1), truncated, total };
}

export function fileOpenDomain(wctx: WorkspaceContext, p: Row = {}) {
  const taskId = String(p.taskId || '').trim(), raw = String(p.path ?? '').trim(), mode = String(p.mode || 'probe');
  const row = mustGet(taskId ? table(wctx.db, 'tasks').byId(taskId) : null, 'file.open/not-found', '任务不存在。');
  const dir = String(row.temp_dir || '').trim();
  assertCond(dir && existsSync(dir), 'file.open/dir', '任务尚未分配工作空间目录，或目录不存在。');
  assertCond(raw, 'file.open/path', '缺少要打开的路径。');
  const { realTarget } = resolveSafeTaskPath(dir, raw, true, 'file.open/path');
  if (mode === 'probe') return { taskId, path: raw, channels: { dsh: true, system: true } };
  if (mode === 'system') {
    assertCond(process.platform === 'darwin', 'file.open/unsupported', `当前平台（${process.platform}）暂不支持系统打开。`);
    spawn('open', [realTarget], { detached: true, stdio: 'ignore' }).unref();
    return { taskId, path: raw, opened: true };
  }
  throw new PilineError('file.open/mode', `mode 只支持 probe / system（收到 ${mode}）。`, 400);
}

/** 用系统默认程序打开一个网址或文件（T020 Markdown 链接）：macOS 走 open，Linux 走 xdg-open；同步等待结果，失败即抛错给页面提示。 */
/** 不允许用系统默认程序打开的可执行类扩展名（小写）：一点击就会被系统执行或再打开任意地址（T020 C-30，Geeson 2026-12-22 拍板）。 */
export const LINK_BLOCKED_EXTENSIONS: ReadonlySet<string> = new Set(['command', 'tool', 'inetloc', 'url', 'webloc', 'fileloc', 'terminal', 'workflow', 'action', 'jar', 'pkg', 'mpkg', 'scpt']);
export const isLinkBlockedFile = (abs: string): boolean => LINK_BLOCKED_EXTENSIONS.has(extname(abs).slice(1).toLowerCase());

function openWithSystemDefault(target: string): void {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [target]] : process.platform === 'linux' ? ['xdg-open', [target]] : [null, []];
  assertCond(cmd, 'link.open/unsupported', `当前平台（${process.platform}）不支持系统打开。`);
  const r = spawnSync(cmd!, args, { stdio: 'ignore', timeout: 8000 });
  assertCond(!r.error && r.status === 0, 'link.open/failed', `系统打开失败（${cmd} ${r.error ? r.error.message : 'exit ' + r.status}）：${target}`);
}

/** Markdown 链接打开（global action link.open）：kind=url 用系统浏览器打开 http(s) 网址；kind=file 先确认文件存在，
 *  在传入的 workspacePath 内 → 返回 channel:'dsh'（由页面经宿主桥在编辑器里打开；forceSystem 时仍用系统程序），否则直接用系统默认程序打开。 */
export function openLinkDomain(p: Row = {}) {
  const kind = String(p.kind || '').trim();
  if (kind === 'url') {
    const url = String(p.url ?? '').trim();
    assertCond(/^https?:\/\/\S+$/i.test(url), 'link.open/url', '只支持 http / https 网址。');
    openWithSystemDefault(url);
    return { kind, channel: 'system', opened: true };
  }
  assertCond(kind === 'file', 'link.open/kind', `kind 只支持 url / file（收到 ${kind || '空'}）。`, 400);
  const raw = String(p.path ?? '').trim();
  const ws = String(p.workspacePath || '').replace(/\/+$/, ''), forceSystem = p.forceSystem === true;
  /* 相对路径（T024 M4 / RQ-T024-1）：按当前工作区根解析；解析后落在工作区外 → 系统默认程序；不给工作区根 → 明确拒绝（不猜基准目录）。 */
  let abs: string;
  if (raw.startsWith('/') || raw.startsWith('~/')) abs = raw.startsWith('~/') ? join(homedir(), raw.slice(2)) : raw;
  else {
    assertCond(ws.length > 0, 'link.open/relative', '相对路径需要工作区根才能解析（未提供 workspacePath）。', 400);
    abs = resolve(ws, raw);
  }
  let isFile = false;
  try { isFile = statSync(abs).isFile(); } catch { isFile = false; }
  assertCond(isFile, 'link.open/not-found', `文件不存在：${abs}`);
  if (!forceSystem && ws && (abs === ws || abs.startsWith(ws + sep))) return { kind, channel: 'dsh', path: abs, opened: true };
  assertCond(!isLinkBlockedFile(abs), 'link.open/blocked-type', `不支持打开此类文件（可执行或会再打开任意地址的类型）：${abs}`);
  openWithSystemDefault(abs);
  return { kind, channel: 'system', path: abs, opened: true };
}

/* 本机地址候选（T024 M5 / RQ-T024-2）：局域网取非回环私网 IPv4（网卡优先）；
   Tailscale 先按网卡特征（接口名 tailscale* 或 100.64/10 段地址）识别，识别不到再调 `tailscale ip -4` 兜底。
   只读、不读写库、不推 revision。 */
export function localAddressCandidates(): Array<{ type: 'lan' | 'tailscale'; address: string }> {
  const out: Array<{ type: 'lan' | 'tailscale'; address: string }> = [];
  const seen = new Set<string>();
  const push = (type: 'lan' | 'tailscale', address: string) => { if (address && !seen.has(address)) { seen.add(address); out.push({ type, address }); } };
  const isPrivateV4 = (a: string) => /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(a);
  const isCgnatV4 = (a: string) => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(a);
  const nets = networkInterfaces();
  for (const list of Object.values(nets) as ReturnType<typeof networkInterfaces>[string][]) for (const n of list || []) {
    if (!n || n.family !== 'IPv4' || n.internal) continue;
    if (isCgnatV4(n.address) || /tailscale/i.test(n.name ?? '')) push('tailscale', n.address);
    else if (isPrivateV4(n.address)) push('lan', n.address);
  }
  if (!out.some((x) => x.type === 'tailscale')) {
    try {
      const r = spawnSync('tailscale', ['ip', '-4'], { encoding: 'utf8', timeout: 2000 });
      for (const line of String(r.stdout || '').split('\n')) { const a = line.trim(); if (isCgnatV4(a)) push('tailscale', a); }
    } catch { /* ignore: 无 tailscale 命令属正常环境 */ }
  }
  return out;
}

export async function loadCatalog(hostCtx: Row, sessionId: string | undefined, workspacePath: string) {
  const llm = hostCtx.get?.('llm') || hostCtx.llm, providers: Row[] = [];
  if (llm?.listProviders) {
    let list: Row[] = []; try { list = llm.listProviders() || []; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    for (const p of list) {
      let models: Row[] = []; try { models = await llm.listModels(p.id); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
      /* v29 直接对话的思考强度下拉：efforts 只在适配器声明时才有（宿主 LlmModelInfo 不带，须逐模型 resolveModelInfo）。
         取不到 / 没声明 → 不下这个字段，前端据此隐藏强度下拉；绝不自己编「低/中/高」。 */
      const entries = await Promise.all((models || []).map(async (m: Row) => {
        const row: Row = { id: m.id, name: m.name || m.id, description: m.description || '' };
        try {
          const reasoning = (await llm.resolveModelInfo?.(p.id, m.id))?.reasoning;
          if (Array.isArray(reasoning?.efforts) && reasoning.efforts.length) row.reasoning = { efforts: reasoning.efforts.map((e: Row) => ({ id: e.id, name: e.name || e.id })), ...(reasoning.defaultEffort ? { defaultEffort: reasoning.defaultEffort } : {}) };
        } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
        return row;
      }));
      providers.push({ id: p.id, name: p.name || p.id, models: entries });
    }
  }
  let skills: Row[] = [], ownedSkills: Row[] = [];
  try { skills = ((await listHostSkills(hostCtx, sessionId, workspacePath || undefined)) || []).map((s: Row) => ({ name: s.name, description: s.description || '', source: s.source || '', whenToUse: s.whenToUse || '' })); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  if (workspacePath) try { ownedSkills = discoverWorkspaceSkills(findProjectRoot(workspacePath).root); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return { providers, skills, ownedSkills };
}

export function recordConfigError(store: Row, kind: string, error: unknown) {
  if (!store?.configDiag) return;
  const message = String(`[${kind}] ${(error as Row)?.message || error}`).slice(0, 400);
  store.configDiag.errors = [...(store.configDiag.errors || []).slice(-9), { at: new Date().toISOString(), message }];
  console.warn('[piline] config file sync failed:', message);
}

export function syncConfigSafe(store: Row, kind: string, fn: () => void) { try { fn(); if (store?.configDiag) store.configDiag.errors = []; } catch (e) { recordConfigError(store, kind, e); } }

const agentFileData = (db: SqlDb, a: Row) => ({
  format: AGENT_FILE_FORMAT, formatVersion: 1, exportedAt: new Date().toISOString(),
  agent: {
    name: a.name, displayName: a.display_name, kind: a.kind, avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt || '',
    skills: table(db, 'agent_skills').findAll('agent_id=? ORDER BY skill_key', a.id).map((x: { skill_key: string }) => x.skill_key), ownedSkills: ownedSkillNames(a.owned_skills_json),
  },
});
/* v0.4 M4：镜像带会话（key/name/kind/agentName），供人工查看、排障与往返导入。 */

const snapBody = (s: Row) => ({ defaultL1Agent: s.defaultL1Agent, nodes: s.nodes, edges: s.edges, assignments: s.assignments, agents: s.agents, sessions: s.sessions || [] });

export function syncAgentFile(wctx: WorkspaceContext, agentId: string, prevName: string | null = null) {
  const a = table(wctx.db, 'agents').byId(agentId);
  if (!a || a.deleted_at) return;
  const dirs = ensureConfigDirs(wctx.workspace.path), stem = safeFileStem(a.name);
  let file = join(dirs.agents, `${stem}.json`);
  try { if (readConfigFile(dirs.agents, `${stem}.json`)?.agent?.name !== a.name) file = join(dirs.agents, `${stem}-${shortHash(a.name)}.json`); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  writeJsonAtomic(file, agentFileData(wctx.db, a));
  if (prevName && safeFileStem(prevName) !== stem) removeJsonFile(join(dirs.agents, `${safeFileStem(prevName)}.json`));
}

export function syncGraphFile(wctx: WorkspaceContext, graphId: string) {
  const g = table(wctx.db, 'graphs').byId(graphId);
  if (!g) return;
  const versions = table(wctx.db, 'graph_versions').findAll('graph_id=? ORDER BY version', g.id);
  if (!versions.length) return;
  const base = [...versions].reverse().find((v: Row) => v.status === 'published') || versions.at(-1), last = versions.at(-1);
  const baseSnap = readVersionExportData(wctx.db, 'workspace', base), draftSnap = last.status === 'draft' && last.id !== base.id ? readVersionExportData(wctx.db, 'workspace', last) : null;
  writeJsonAtomic(join(ensureConfigDirs(wctx.workspace.path).workflows, `${safeFileStem(g.key)}.json`), {
    format: WORKFLOW_FILE_FORMAT, formatVersion: 1, exportedAt: new Date().toISOString(), graph: { key: g.key, name: g.name, description: g.description || '' },
    status: baseSnap.status, version: { number: baseSnap.number, defaultL1Agent: baseSnap.defaultL1Agent }, ...snapBody(baseSnap),
    draft: draftSnap ? { number: draftSnap.number, ...snapBody(draftSnap) } : null,
  });
}

export function configExportAllDomain(wctx: WorkspaceContext) {
  const dirs = ensureConfigDirs(wctx.workspace.path), agents = table(wctx.db, 'agents').findAll("deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY name");
  const graphs = table(wctx.db, 'graphs').findAll("workspace_id=? AND archived_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY key", wctx.workspaceId);
  for (const a of agents) writeJsonAtomic(join(dirs.agents, `${safeFileStem(a.name)}.json`), agentFileData(wctx.db, a));
  for (const g of graphs) syncGraphFile(wctx, g.id);
  const prune = (dir: string, stems: Set<string>, ownerOf: (d: Row) => any, owners: Set<any>) => {
    for (const f of listConfigFiles(dir)) if (!stems.has(f.replace(/\.json$/, ''))) try { const d = readConfigFile(dir, f); if (ownerOf(d) && !owners.has(ownerOf(d))) removeJsonFile(join(dir, f)); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  };
  prune(dirs.agents, new Set(agents.map((a: Row) => safeFileStem(a.name))), d => d?.agent?.name, new Set(agents.map((a: Row) => a.name)));
  prune(dirs.workflows, new Set(graphs.map((g: Row) => safeFileStem(g.key))), d => d?.graph?.key, new Set(graphs.map((g: Row) => g.key)));
  if (wctx.store?.configDiag) { wctx.store.configDiag.lastExportAt = new Date().toISOString(); wctx.store.configDiag.errors = []; }
  return { agents: agents.length, workflows: graphs.length };
}

export function configStatusView(wctx: WorkspaceContext, full: boolean) {
  try {
    const dirs = resolveConfigDirs(wctx.workspace.path), aFiles = listConfigFiles(dirs.agents), wFiles = listConfigFiles(dirs.workflows), diag = wctx.store?.configDiag || {};
    const common = { dir: dirs.dir, lastExportAt: diag.lastExportAt || null, lastImportAt: diag.lastImportAt || null, lastError: (diag.errors || []).at(-1) || null };
    return full ? { ...common, agents: { count: aFiles.length, files: aFiles }, workflows: { count: wFiles.length, files: wFiles }, bootstrappedAt: diag.bootstrappedAt || null, errorCount: (diag.errors || []).length } : { ...common, agentCount: aFiles.length, workflowCount: wFiles.length };
  } catch { return null; }
}
