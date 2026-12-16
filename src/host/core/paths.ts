// PiLine path resolution and WAL-safe legacy database adoption. Zero business deps.
import { existsSync, mkdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { openDatabase, safeVacuumAdopt } from './db.js';

export const WORKSPACE_GITIGNORE_CONTENT = '*\n!.gitignore\n!binding.json\n!config/\n!config/**\n';
const LEGACY_GITIGNORES = new Set(['*', '*\n!.gitignore\n!binding.json']);
type Row = Record<string, any>;
type Ctx = Row | null | undefined;
type Env = Record<string, string | undefined>;

export function canonicalPath(p: string): string {
  if (typeof p !== 'string' || !p.trim()) throw new Error('path is required');
  const resolved = resolve(p);
  try { return realpathSync(resolved); } catch { return resolved; }
}
export function resolveProfileDir(ctx: Ctx, env: Env = process.env, home = homedir()): string {
  const pick = [ctx?.profileContext?.dir, env?.DSH_PROFILE_DIR, env?.DSH_HOME].find(v => typeof v === 'string' && v.trim() !== '');
  return resolve(pick || join(home, '.dsh'));
}
export const resolveGlobalDataDir = (ctx: Ctx, env: Env = process.env, home = homedir()) => join(resolveProfileDir(ctx, env, home), '.piline');
export const resolveGlobalDbPath = (ctx: Ctx, env: Env = process.env, home = homedir()) => join(resolveGlobalDataDir(ctx, env, home), 'db', 'global.db');
export function resolveWorkspaceDataDir(ws: string): string { if (typeof ws !== 'string' || !ws.trim()) throw new Error('workspaceRoot is required'); return join(resolve(ws), '.piline'); }
export const resolveWorkspaceDbPath = (ws: string) => join(resolveWorkspaceDataDir(ws), 'db', 'piline.db');
export const legacyWorkspaceDbPaths = (ws: string) => { const r = resolve(ws); return [join(r, '.piline', 'piline.db'), join(r, '.dsh', 'dsh-piline', 'piline.db')]; };
export const legacyGlobalDbPaths = (ctx: Ctx, env: Env = process.env, home = homedir()) => { const d = resolveProfileDir(ctx, env, home); return [join(d, '.piline', 'global.db'), join(d, 'dsh-piline', 'global.db')]; };
export const legacyWorkspaceDbPath = (ws: string) => legacyWorkspaceDbPaths(ws).at(-1)!;
export const legacyGlobalDbPath = (ctx: Ctx, env: Env = process.env, home = homedir()) => legacyGlobalDbPaths(ctx, env, home).at(-1)!;

export function adoptLegacyDatabase(legacyPath: string, targetPath: string): { adopted: boolean; from?: string; to?: string } {
  try {
    if (!legacyPath?.trim() || !targetPath?.trim() || existsSync(targetPath) || !existsSync(legacyPath)) return { adopted: false };
    const res = safeVacuumAdopt(legacyPath, targetPath);
    if (!res.ok) return { adopted: false };
    if (res.verified) {
      for (const f of [legacyPath, `${legacyPath}-wal`, `${legacyPath}-shm`]) if (existsSync(f)) try { unlinkSync(f); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
      try { rmdirSync(dirname(legacyPath)); try { rmdirSync(dirname(dirname(legacyPath))); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    }
    return { adopted: true, from: legacyPath, to: targetPath };
  } catch { return { adopted: false }; }
}
const adoptAndReturn = (target: string, legacies: string[]) => { for (const l of legacies) adoptLegacyDatabase(l, target); return target; };
export const prepareGlobalDbPath = (ctx: Ctx, env: Env = process.env, home = homedir()) => adoptAndReturn(resolveGlobalDbPath(ctx, env, home), legacyGlobalDbPaths(ctx, env, home));
export const prepareWorkspaceDbPath = (ws: string) => adoptAndReturn(resolveWorkspaceDbPath(ws), legacyWorkspaceDbPaths(ws));
export const ensureGlobalDataDir = (ctx: Ctx, env: Env = process.env, home = homedir()) => { const dir = resolveGlobalDataDir(ctx, env, home); mkdirSync(dir, { recursive: true }); return dir; };
export function ensureWorkspaceDataDir(workspaceRoot: string): string {
  const dir = resolveWorkspaceDataDir(workspaceRoot), ignore = join(dir, '.gitignore');
  mkdirSync(dir, { recursive: true });
  if (!existsSync(ignore) || LEGACY_GITIGNORES.has(readFileSync(ignore, 'utf8').replace(/\r\n/g, '\n').trim())) writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  return dir;
}
export const resolvePaths = (ctx: Ctx, workspaceRoot: string, env: Env = process.env, home = homedir()) => ({
  profileDir: resolveProfileDir(ctx, env, home), globalDataDir: resolveGlobalDataDir(ctx, env, home),
  globalDb: resolveGlobalDbPath(ctx, env, home), workspaceDataDir: resolveWorkspaceDataDir(workspaceRoot), workspaceDb: resolveWorkspaceDbPath(workspaceRoot),
});

/* v0.4.0 S5（T014）：从 host/db.ts 兼容垫片并入（openGlobalDatabase/openWorkspaceDatabase）。 */
export const openGlobalDatabase = (ctx: Ctx, env: Env = process.env, home?: string) => openDatabase(prepareGlobalDbPath(ctx, env, home));
export const openWorkspaceDatabase = (ws: string) => { ensureWorkspaceDataDir(ws); return openDatabase(prepareWorkspaceDbPath(ws)); };
