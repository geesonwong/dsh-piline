import { existsSync, mkdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { safeVacuumAdopt } from "./db.js";
function canonicalPath(p) {
  if (typeof p !== "string" || p.trim() === "") throw new Error("path is required");
  const resolved = resolve(p);
  try {
    return realpathSync(resolved);
  } catch {
    return resolved;
  }
}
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
  return join(resolveProfileDir(ctx, env, home), ".piline");
}
function resolveGlobalDbPath(ctx, env = process.env, home = homedir()) {
  return join(resolveGlobalDataDir(ctx, env, home), "db", "global.db");
}
function resolveWorkspaceDataDir(workspaceRoot) {
  if (typeof workspaceRoot !== "string" || workspaceRoot.trim() === "") {
    throw new Error("workspaceRoot is required");
  }
  return join(resolve(workspaceRoot), ".piline");
}
function resolveWorkspaceDbPath(workspaceRoot) {
  return join(resolveWorkspaceDataDir(workspaceRoot), "db", "piline.db");
}
function resolveWorkspaceTasksDir(workspaceRoot) {
  return join(resolveWorkspaceDataDir(workspaceRoot), "tasks");
}
function legacyWorkspaceDbPaths(workspaceRoot) {
  const root = resolve(workspaceRoot);
  return [join(root, ".piline", "piline.db"), join(root, ".dsh", "dsh-piline", "piline.db")];
}
function legacyGlobalDbPaths(ctx, env = process.env, home = homedir()) {
  const dir = resolveProfileDir(ctx, env, home);
  return [join(dir, ".piline", "global.db"), join(dir, "dsh-piline", "global.db")];
}
function legacyWorkspaceDbPath(workspaceRoot) {
  return legacyWorkspaceDbPaths(workspaceRoot).at(-1);
}
function legacyGlobalDbPath(ctx, env = process.env, home = homedir()) {
  return legacyGlobalDbPaths(ctx, env, home).at(-1);
}
function pruneEmptyDir(dir) {
  try {
    rmdirSync(dir);
  } catch {
    return;
  }
  try {
    rmdirSync(dirname(dir));
  } catch {
  }
}
function adoptLegacyDatabase(legacyPath, targetPath) {
  try {
    if (typeof legacyPath !== "string" || legacyPath.trim() === "") return { adopted: false };
    if (typeof targetPath !== "string" || targetPath.trim() === "") return { adopted: false };
    if (existsSync(targetPath) || !existsSync(legacyPath)) return { adopted: false };
    const result = safeVacuumAdopt(legacyPath, targetPath);
    if (!result.ok) return { adopted: false };
    if (result.verified) {
      for (const file of [legacyPath, `${legacyPath}-wal`, `${legacyPath}-shm`]) {
        if (existsSync(file)) {
          try {
            unlinkSync(file);
          } catch {
          }
        }
      }
      pruneEmptyDir(dirname(legacyPath));
    }
    return { adopted: true, from: legacyPath, to: targetPath };
  } catch {
    return { adopted: false };
  }
}
function prepareGlobalDbPath(ctx, env = process.env, home = homedir()) {
  const target = resolveGlobalDbPath(ctx, env, home);
  for (const legacy of legacyGlobalDbPaths(ctx, env, home)) adoptLegacyDatabase(legacy, target);
  return target;
}
function prepareWorkspaceDbPath(workspaceRoot) {
  const target = resolveWorkspaceDbPath(workspaceRoot);
  for (const legacy of legacyWorkspaceDbPaths(workspaceRoot)) adoptLegacyDatabase(legacy, target);
  return target;
}
function ensureGlobalDataDir(ctx, env = process.env, home = homedir()) {
  const dir = resolveGlobalDataDir(ctx, env, home);
  mkdirSync(dir, { recursive: true });
  return dir;
}
const WORKSPACE_GITIGNORE_CONTENT = "*\n!.gitignore\n!binding.json\n!config/\n!config/**\n";
const LEGACY_WORKSPACE_GITIGNORES = /* @__PURE__ */ new Set(["*", "*\n!.gitignore\n!binding.json"]);
function ensureWorkspaceDataDir(workspaceRoot) {
  const dir = resolveWorkspaceDataDir(workspaceRoot);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, ".gitignore");
  if (!existsSync(ignore)) {
    writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  } else {
    const existing = readFileSync(ignore, "utf8").replace(/\r\n/g, "\n").trim();
    if (LEGACY_WORKSPACE_GITIGNORES.has(existing)) writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  }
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
  WORKSPACE_GITIGNORE_CONTENT,
  adoptLegacyDatabase,
  canonicalPath,
  ensureGlobalDataDir,
  ensureWorkspaceDataDir,
  legacyGlobalDbPath,
  legacyGlobalDbPaths,
  legacyWorkspaceDbPath,
  legacyWorkspaceDbPaths,
  prepareGlobalDbPath,
  prepareWorkspaceDbPath,
  resolveGlobalDataDir,
  resolveGlobalDbPath,
  resolvePaths,
  resolveProfileDir,
  resolveWorkspaceDataDir,
  resolveWorkspaceDbPath,
  resolveWorkspaceTasksDir
};
