// PiLine path resolution. Keep this module free of DSH imports so it can be unit-tested alone.
// Host runtime must pass ctx so profileContext.dir wins; process.env is only a fallback
// because DSH does not expose DSH_PROFILE_DIR to the Host process env.

import { mkdirSync, writeFileSync, existsSync, copyFileSync, readFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';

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
  return join(resolveProfileDir(ctx, env, home), '.piline');
}

export function resolveGlobalDbPath(ctx, env = process.env, home = homedir()) {
  return join(resolveGlobalDataDir(ctx, env, home), 'db', 'global.db');
}

export function resolveWorkspaceDataDir(workspaceRoot) {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim() === '') {
    throw new Error('workspaceRoot is required');
  }
  return join(resolve(workspaceRoot), '.piline');
}

export function resolveWorkspaceDbPath(workspaceRoot) {
  /* 库文件单独收进 db/ 子目录：.piline 根下只剩 binding.json、tasks/、db/ 三项，
     不把 sqlite 的三个伴生文件（-wal/-shm）摊在根上。 */
  return join(resolveWorkspaceDataDir(workspaceRoot), 'db', 'piline.db');
}

// 任务协作根：<项目根>/.piline/tasks（原 <项目根>/dsh-piline/）。
export function resolveWorkspaceTasksDir(workspaceRoot) {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim() === '') {
    throw new Error('workspaceRoot is required');
  }
  return join(resolve(workspaceRoot), '.piline', 'tasks');
}

/* Legacy locations, used only by adoptLegacyDatabase as copy sources; the
   original files are never moved or deleted. 新→旧顺序：先是 .piline 根上的
   库（库文件收进 db/ 那一轮之前的位置），再是 .dsh 时代的库。 */
export function legacyWorkspaceDbPaths(workspaceRoot) {
  const root = resolve(workspaceRoot);
  return [join(root, '.piline', 'piline.db'), join(root, '.dsh', 'dsh-piline', 'piline.db')];
}

export function legacyGlobalDbPaths(ctx, env = process.env, home = homedir()) {
  const dir = resolveProfileDir(ctx, env, home);
  return [join(dir, '.piline', 'global.db'), join(dir, 'dsh-piline', 'global.db')];
}

export function legacyWorkspaceDbPath(workspaceRoot) {
  return legacyWorkspaceDbPaths(workspaceRoot).at(-1);
}

export function legacyGlobalDbPath(ctx, env = process.env, home = homedir()) {
  return legacyGlobalDbPaths(ctx, env, home).at(-1);
}

/* One-time adoption: when the target database does not exist and the legacy
   database does, copy it (plus sibling -wal/-shm) into the new location.
   2026-12-10 Geeson 拍板：复制并逐字节核对无误后，删掉旧位置的库文件，避免
   留下多份副本被误用；核对不上则保留旧文件不动。只删库文件，旧目录仅在
   清空后移除。任何失败都被吞掉，绝不阻塞启动。 */
export function adoptLegacyDatabase(legacyPath, targetPath) {
  try {
    if (typeof legacyPath !== 'string' || legacyPath.trim() === '') return { adopted: false };
    if (typeof targetPath !== 'string' || targetPath.trim() === '') return { adopted: false };
    if (existsSync(targetPath)) return { adopted: false };
    if (!existsSync(legacyPath)) return { adopted: false };
    mkdirSync(dirname(targetPath), { recursive: true });
    copyFileSync(legacyPath, targetPath);
    for (const suffix of ['-wal', '-shm']) {
      if (existsSync(legacyPath + suffix)) copyFileSync(legacyPath + suffix, targetPath + suffix);
    }
    const siblings = ['-wal', '-shm'].filter(suffix => existsSync(legacyPath + suffix));
    const verified = [legacyPath, ...siblings.map(s => legacyPath + s)]
      .every(src => existsSync(targetPath + src.slice(legacyPath.length))
        && readFileSync(src).equals(readFileSync(targetPath + src.slice(legacyPath.length))));
    if (verified) {
      for (const file of [legacyPath, ...siblings.map(s => legacyPath + s)]) {
        try { unlinkSync(file); } catch { /* 留着也无妨：新位置已是正本 */ }
      }
      pruneEmptyDir(dirname(legacyPath));
    }
    return { adopted: true, from: legacyPath, to: targetPath };
  } catch {
    return { adopted: false };
  }
}

/* 只移除已经清空的目录，且只在旧库所在的子目录与其直接父目录两級内尝试。 */
function pruneEmptyDir(dir) {
  try { rmdirSync(dir); } catch { return; }
  try { rmdirSync(dirname(dir)); } catch { /* 父目录里还有别的东西，保留 */ }
}

/* 开库前的统一入口：先尝试把老位置（.dsh 布局）的库收过来，再返回新路径。
   service 与 lifecycle 两处开库都走这里，避免再出现「只改一处、真进程走另一处」。 */
export function prepareGlobalDbPath(ctx, env = process.env, home = homedir()) {
  const target = resolveGlobalDbPath(ctx, env, home);
  for (const legacy of legacyGlobalDbPaths(ctx, env, home)) adoptLegacyDatabase(legacy, target);
  return target;
}

export function prepareWorkspaceDbPath(workspaceRoot) {
  const target = resolveWorkspaceDbPath(workspaceRoot);
  for (const legacy of legacyWorkspaceDbPaths(workspaceRoot)) adoptLegacyDatabase(legacy, target);
  return target;
}

export function ensureGlobalDataDir(ctx, env = process.env, home = homedir()) {
  const dir = resolveGlobalDataDir(ctx, env, home);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export const WORKSPACE_GITIGNORE_CONTENT = '*\n!.gitignore\n!binding.json\n!config/\n!config/**\n';
const LEGACY_WORKSPACE_GITIGNORES = new Set(['*', '*\n!.gitignore\n!binding.json']);

export function ensureWorkspaceDataDir(workspaceRoot) {
  const dir = resolveWorkspaceDataDir(workspaceRoot);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, '.gitignore');
  /* config/ 是工作区 Agent 与工作流定义的落盘正本（随项目进 Git），
     必须从整目录忽略里重新放行；db/、tasks/ 等其余运行数据维持忽略。
     若磁盘上是旧版自动生成的 .gitignore，则增量升级补齐 !config/ 放行；
     用户自定义内容原样保留。 */
  if (!existsSync(ignore)) {
    writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  } else {
    const existing = readFileSync(ignore, 'utf8').replace(/\r\n/g, '\n').trim();
    if (LEGACY_WORKSPACE_GITIGNORES.has(existing)) writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  }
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
