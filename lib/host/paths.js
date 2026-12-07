import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
function resolveProfileDir(ctx, env = process.env, home = homedir()) {
  const fromCtx = ctx?.profileContext?.dir;
  if (typeof fromCtx === "string" && fromCtx.trim() !== "") return resolve(fromCtx);
  const fromProfileEnv = env?.DSH_PROFILE_DIR;
  if (typeof fromProfileEnv === "string" && fromProfileEnv.trim() !== "") return resolve(fromProfileEnv);
  const fromHome = env?.DSH_HOME;
  if (typeof fromHome === "string" && fromHome.trim() !== "") return resolve(fromHome);
  return resolve(join(home, ".dsh"));
}
function resolveGlobalDataDir(ctx, env = process.env, home = homedir()) {
  return join(resolveProfileDir(ctx, env, home), "dsh-piline");
}
function resolveGlobalDbPath(ctx, env = process.env, home = homedir()) {
  return join(resolveGlobalDataDir(ctx, env, home), "global.db");
}
function resolveWorkspaceDataDir(workspaceRoot) {
  if (typeof workspaceRoot !== "string" || workspaceRoot.trim() === "") {
    throw new Error("workspaceRoot is required");
  }
  return join(resolve(workspaceRoot), ".dsh", "dsh-piline");
}
function resolveWorkspaceDbPath(workspaceRoot) {
  return join(resolveWorkspaceDataDir(workspaceRoot), "piline.db");
}
function ensureGlobalDataDir(ctx, env = process.env, home = homedir()) {
  const dir = resolveGlobalDataDir(ctx, env, home);
  mkdirSync(dir, { recursive: true });
  return dir;
}
function ensureWorkspaceDataDir(workspaceRoot) {
  const dir = resolveWorkspaceDataDir(workspaceRoot);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, ".gitignore");
  if (!existsSync(ignore)) writeFileSync(ignore, "*\n");
  return dir;
}
function resolvePaths(ctx, workspaceRoot, env = process.env, home = homedir()) {
  return {
    profileDir: resolveProfileDir(ctx, env, home),
    globalDataDir: resolveGlobalDataDir(ctx, env, home),
    globalDb: resolveGlobalDbPath(ctx, env, home),
    workspaceDataDir: resolveWorkspaceDataDir(workspaceRoot),
    workspaceDb: resolveWorkspaceDbPath(workspaceRoot)
  };
}
export {
  ensureGlobalDataDir,
  ensureWorkspaceDataDir,
  resolveGlobalDataDir,
  resolveGlobalDbPath,
  resolvePaths,
  resolveProfileDir,
  resolveWorkspaceDataDir,
  resolveWorkspaceDbPath
};
