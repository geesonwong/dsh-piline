// PiLine path resolution and legacy database adoption.
// Zero DSH/business dependencies so it can be unit-tested in isolation.

import { existsSync, mkdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { safeVacuumAdopt } from './db.js';

/* Canonicalize a filesystem path (resolve symlinks like /var -> /private/var)
   for consistent workspace/lock identity. Falls back to path.resolve when the
   path does not exist on disk yet. */
export function canonicalPath(p: string): string {
  if (typeof p !== 'string' || p.trim() === '') throw new Error('path is required');
  const resolved = resolve(p);
  try { return realpathSync(resolved); } catch { return resolved; }
}

export function resolveProfileDir(ctx: any, env: any = process.env, home = homedir()): string {
  const fromCtx = ctx?.profileContext?.dir;
  if (typeof fromCtx === 'string' && fromCtx.trim() !== '') return resolve(fromCtx);
  const fromProfileEnv = env?.DSH_PROFILE_DIR;
  if (typeof fromProfileEnv === 'string' && fromProfileEnv.trim() !== '') return resolve(fromProfileEnv);
  const fromHome = env?.DSH_HOME;
  if (typeof fromHome === 'string' && fromHome.trim() !== '') return resolve(fromHome);
  return resolve(join(home, '.dsh'));
}

export function resolveGlobalDataDir(ctx: any, env: any = process.env, home = homedir()): string {
  return join(resolveProfileDir(ctx, env, home), '.piline');
}

export function resolveGlobalDbPath(ctx: any, env: any = process.env, home = homedir()): string {
  return join(resolveGlobalDataDir(ctx, env, home), 'db', 'global.db');
}

export function resolveWorkspaceDataDir(workspaceRoot: string): string {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim() === '') {
    throw new Error('workspaceRoot is required');
  }
  return join(resolve(workspaceRoot), '.piline');
}

export function resolveWorkspaceDbPath(workspaceRoot: string): string {
  return join(resolveWorkspaceDataDir(workspaceRoot), 'db', 'piline.db');
}

export function resolveWorkspaceTasksDir(workspaceRoot: string): string {
  return join(resolveWorkspaceDataDir(workspaceRoot), 'tasks');
}

export function legacyWorkspaceDbPaths(workspaceRoot: string): string[] {
  const root = resolve(workspaceRoot);
  return [join(root, '.piline', 'piline.db'), join(root, '.dsh', 'dsh-piline', 'piline.db')];
}

export function legacyGlobalDbPaths(ctx: any, env: any = process.env, home = homedir()): string[] {
  const dir = resolveProfileDir(ctx, env, home);
  return [join(dir, '.piline', 'global.db'), join(dir, 'dsh-piline', 'global.db')];
}

export function legacyWorkspaceDbPath(workspaceRoot: string): string {
  return legacyWorkspaceDbPaths(workspaceRoot).at(-1)!;
}

export function legacyGlobalDbPath(ctx: any, env: any = process.env, home = homedir()): string {
  return legacyGlobalDbPaths(ctx, env, home).at(-1)!;
}

function pruneEmptyDir(dir: string): void {
  try { rmdirSync(dir); } catch { return; }
  try { rmdirSync(dirname(dir)); } catch { /* keep non-empty parent */ }
}

/* One-time adoption from pre-.piline/db locations using SQLite VACUUM INTO
   (preventing partial -wal corruption), with byte-verified copy fallback.
   Removes legacy files only after verification succeeds; never blocks startup. */
export function adoptLegacyDatabase(legacyPath: string, targetPath: string): { adopted: boolean; from?: string; to?: string } {
  try {
    if (typeof legacyPath !== 'string' || legacyPath.trim() === '') return { adopted: false };
    if (typeof targetPath !== 'string' || targetPath.trim() === '') return { adopted: false };
    if (existsSync(targetPath) || !existsSync(legacyPath)) return { adopted: false };
    const result = safeVacuumAdopt(legacyPath, targetPath);
    if (!result.ok) return { adopted: false };
    if (result.verified) {
      for (const file of [legacyPath, `${legacyPath}-wal`, `${legacyPath}-shm`]) {
        if (existsSync(file)) { try { unlinkSync(file); } catch {} }
      }
      pruneEmptyDir(dirname(legacyPath));
    }
    return { adopted: true, from: legacyPath, to: targetPath };
  } catch {
    return { adopted: false };
  }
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

export const WORKSPACE_GITIGNORE_CONTENT = '*\n!.gitignore\n!binding.json\n!config/\n!config/**\n';
const LEGACY_WORKSPACE_GITIGNORES = new Set(['*', '*\n!.gitignore\n!binding.json']);

export function ensureWorkspaceDataDir(workspaceRoot: string): string {
  const dir = resolveWorkspaceDataDir(workspaceRoot);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, '.gitignore');
  if (!existsSync(ignore)) {
    writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  } else {
    const existing = readFileSync(ignore, 'utf8').replace(/\r\n/g, '\n').trim();
    if (LEGACY_WORKSPACE_GITIGNORES.has(existing)) writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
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
