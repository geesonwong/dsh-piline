// PiLine path resolution. Keep this module free of DSH imports so it can be unit-tested alone.
// Host runtime must pass ctx so profileContext.dir wins; process.env is only a fallback
// because DSH does not expose DSH_PROFILE_DIR to the Host process env.

import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export function resolveProfileDir(ctx, env = process.env, home = homedir()) {
  const fromCtx = ctx?.profileContext?.dir;
  if (typeof fromCtx === 'string' && fromCtx.trim() !== '') return resolve(fromCtx);
  const fromProfileEnv = env?.DSH_PROFILE_DIR;
  if (typeof fromProfileEnv === 'string' && fromProfileEnv.trim() !== '') return resolve(fromProfileEnv);
  const fromHome = env?.DSH_HOME;
  if (typeof fromHome === 'string' && fromHome.trim() !== '') return resolve(fromHome);
  return resolve(join(home, '.dsh'));
}

export function resolveGlobalDataDir(ctx, env = process.env, home = homedir()) {
  return join(resolveProfileDir(ctx, env, home), 'dsh-piline');
}

export function resolveGlobalDbPath(ctx, env = process.env, home = homedir()) {
  return join(resolveGlobalDataDir(ctx, env, home), 'global.db');
}

export function resolveWorkspaceDataDir(workspaceRoot) {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim() === '') {
    throw new Error('workspaceRoot is required');
  }
  return join(resolve(workspaceRoot), '.dsh', 'dsh-piline');
}

export function resolveWorkspaceDbPath(workspaceRoot) {
  return join(resolveWorkspaceDataDir(workspaceRoot), 'piline.db');
}

export function ensureGlobalDataDir(ctx, env = process.env, home = homedir()) {
  const dir = resolveGlobalDataDir(ctx, env, home);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function ensureWorkspaceDataDir(workspaceRoot) {
  const dir = resolveWorkspaceDataDir(workspaceRoot);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, '.gitignore');
  if (!existsSync(ignore)) writeFileSync(ignore, '*\n');
  return dir;
}

export function resolvePaths(ctx, workspaceRoot, env = process.env, home = homedir()) {
  return {
    profileDir: resolveProfileDir(ctx, env, home),
    globalDataDir: resolveGlobalDataDir(ctx, env, home),
    globalDb: resolveGlobalDbPath(ctx, env, home),
    workspaceDataDir: resolveWorkspaceDataDir(workspaceRoot),
    workspaceDb: resolveWorkspaceDbPath(workspaceRoot),
  };
}
