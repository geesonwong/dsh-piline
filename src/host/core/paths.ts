// PiLine path resolution and WAL-safe legacy database adoption. Zero business deps.

import { existsSync, mkdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { safeVacuumAdopt } from './db.js';

export const WORKSPACE_GITIGNORE_CONTENT = '*\n!.gitignore\n!binding.json\n!config/\n!config/**\n';
const LEGACY_GITIGNORES = new Set(['*', '*\n!.gitignore\n!binding.json']);

export function canonicalPath(p: string): string {
  if (typeof p !== 'string' || p.trim() === '') throw new Error('path is required');
  const resolved = resolve(p);
  try { return realpathSync(resolved); } catch { return resolved; }
}

export function resolveProfileDir(ctx: any, env: any = process.env, home = homedir()): string {
  const pick = [ctx?.profileContext?.dir, env?.DSH_PROFILE_DIR, env?.DSH_HOME]
    .find(v => typeof v === 'string' && v.trim() !== '');
  return resolve(pick || join(home, '.dsh'));
}

export const resolveGlobalDataDir = (ctx: any, env: any = process.env, home = homedir()) =>
  join(resolveProfileDir(ctx, env, home), '.piline');
export const resolveGlobalDbPath = (ctx: any, env: any = process.env, home = homedir()) =>
  join(resolveGlobalDataDir(ctx, env, home), 'db', 'global.db');

export function resolveWorkspaceDataDir(workspaceRoot: string): string {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim() === '') throw new Error('workspaceRoot is required');
  return join(resolve(workspaceRoot), '.piline');
}

export const resolveWorkspaceDbPath = (ws: string) => join(resolveWorkspaceDataDir(ws), 'db', 'piline.db');
export const resolveWorkspaceTasksDir = (ws: string) => join(resolveWorkspaceDataDir(ws), 'tasks');

export const legacyWorkspaceDbPaths = (ws: string) => {
  const root = resolve(ws);
  return [join(root, '.piline', 'piline.db'), join(root, '.dsh', 'dsh-piline', 'piline.db')];
};
export const legacyGlobalDbPaths = (ctx: any, env: any = process.env, home = homedir()) => {
  const dir = resolveProfileDir(ctx, env, home);
  return [join(dir, '.piline', 'global.db'), join(dir, 'dsh-piline', 'global.db')];
};
export const legacyWorkspaceDbPath = (ws: string) => legacyWorkspaceDbPaths(ws).at(-1)!;
export const legacyGlobalDbPath = (ctx: any, env: any = process.env, home = homedir()) => legacyGlobalDbPaths(ctx, env, home).at(-1)!;

function pruneEmptyDir(dir: string) {
  try { rmdirSync(dir); } catch { return; }
  try { rmdirSync(dirname(dir)); } catch {}
}

export function adoptLegacyDatabase(legacyPath: string, targetPath: string): { adopted: boolean; from?: string; to?: string } {
  try {
    if (!legacyPath?.trim() || !targetPath?.trim() || existsSync(targetPath) || !existsSync(legacyPath)) {
      return { adopted: false };
    }
    const res = safeVacuumAdopt(legacyPath, targetPath);
    if (!res.ok) return { adopted: false };
    if (res.verified) {
      for (const file of [legacyPath, `${legacyPath}-wal`, `${legacyPath}-shm`]) {
        if (existsSync(file)) try { unlinkSync(file); } catch {}
      }
      pruneEmptyDir(dirname(legacyPath));
    }
    return { adopted: true, from: legacyPath, to: targetPath };
  } catch { return { adopted: false }; }
}

export function prepareGlobalDbPath(ctx: any, env: any = process.env, home = homedir()): string {
  const target = resolveGlobalDbPath(ctx, env, home);
  for (const legacy of legacyGlobalDbPaths(ctx, env, home)) adoptLegacyDatabase(legacy, target);
  return target;
}

export function prepareWorkspaceDbPath(workspaceRoot: string): string {
  const target = resolveWorkspaceDbPath(workspaceRoot);
  for (const legacy of legacyWorkspaceDbPaths(workspaceRoot)) adoptLegacyDatabase(legacy, target);
  return target;
}

export function ensureGlobalDataDir(ctx: any, env: any = process.env, home = homedir()): string {
  const dir = resolveGlobalDataDir(ctx, env, home);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function ensureWorkspaceDataDir(workspaceRoot: string): string {
  const dir = resolveWorkspaceDataDir(workspaceRoot);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, '.gitignore');
  if (!existsSync(ignore)) {
    writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  } else {
    const existing = readFileSync(ignore, 'utf8').replace(/\r\n/g, '\n').trim();
    if (LEGACY_GITIGNORES.has(existing)) writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  }
  return dir;
}

export function resolvePaths(ctx: any, workspaceRoot: string, env: any = process.env, home = homedir()) {
  return {
    profileDir: resolveProfileDir(ctx, env, home),
    globalDataDir: resolveGlobalDataDir(ctx, env, home),
    globalDb: resolveGlobalDbPath(ctx, env, home),
    workspaceDataDir: resolveWorkspaceDataDir(workspaceRoot),
    workspaceDb: resolveWorkspaceDbPath(workspaceRoot),
  };
}
