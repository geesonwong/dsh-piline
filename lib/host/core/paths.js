import { existsSync, mkdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { openDatabase, safeVacuumAdopt } from "./db.js";
const WORKSPACE_GITIGNORE_CONTENT = "*\n!.gitignore\n!binding.json\n!config/\n!config/**\n";
const LEGACY_GITIGNORES = /* @__PURE__ */ new Set(["*", "*\n!.gitignore\n!binding.json"]);
function canonicalPath(p) {
  if (typeof p !== "string" || !p.trim()) throw new Error("path is required");
  const resolved = resolve(p);
  try {
    return realpathSync(resolved);
  } catch {
    return resolved;
  }
}
function resolveProfileDir(ctx, env = process.env, home = homedir()) {
  const pick = [ctx?.profileContext?.dir, env?.DSH_PROFILE_DIR, env?.DSH_HOME].find((v) => typeof v === "string" && v.trim() !== "");
  return resolve(pick || join(home, ".dsh"));
}
const resolveGlobalDataDir = (ctx, env = process.env, home = homedir()) => join(resolveProfileDir(ctx, env, home), ".piline");
const resolveGlobalDbPath = (ctx, env = process.env, home = homedir()) => join(resolveGlobalDataDir(ctx, env, home), "db", "global.db");
function resolveWorkspaceDataDir(ws) {
  if (typeof ws !== "string" || !ws.trim()) throw new Error("workspaceRoot is required");
  return join(resolve(ws), ".piline");
}
const resolveWorkspaceDbPath = (ws) => join(resolveWorkspaceDataDir(ws), "db", "piline.db");
const resolveWorkspaceTasksDir = (ws) => join(resolveWorkspaceDataDir(ws), "tasks");
const legacyWorkspaceDbPaths = (ws) => {
  const r = resolve(ws);
  return [join(r, ".piline", "piline.db"), join(r, ".dsh", "dsh-piline", "piline.db")];
};
const legacyGlobalDbPaths = (ctx, env = process.env, home = homedir()) => {
  const d = resolveProfileDir(ctx, env, home);
  return [join(d, ".piline", "global.db"), join(d, "dsh-piline", "global.db")];
};
const legacyWorkspaceDbPath = (ws) => legacyWorkspaceDbPaths(ws).at(-1);
const legacyGlobalDbPath = (ctx, env = process.env, home = homedir()) => legacyGlobalDbPaths(ctx, env, home).at(-1);
function adoptLegacyDatabase(legacyPath, targetPath) {
  try {
    if (!legacyPath?.trim() || !targetPath?.trim() || existsSync(targetPath) || !existsSync(legacyPath)) return { adopted: false };
    const res = safeVacuumAdopt(legacyPath, targetPath);
    if (!res.ok) return { adopted: false };
    if (res.verified) {
      for (const f of [legacyPath, `${legacyPath}-wal`, `${legacyPath}-shm`]) if (existsSync(f)) try {
        unlinkSync(f);
      } catch {
      }
      try {
        rmdirSync(dirname(legacyPath));
        try {
          rmdirSync(dirname(dirname(legacyPath)));
        } catch {
        }
      } catch {
      }
    }
    return { adopted: true, from: legacyPath, to: targetPath };
  } catch {
    return { adopted: false };
  }
}
const adoptAndReturn = (target, legacies) => {
  for (const l of legacies) adoptLegacyDatabase(l, target);
  return target;
};
const prepareGlobalDbPath = (ctx, env = process.env, home = homedir()) => adoptAndReturn(resolveGlobalDbPath(ctx, env, home), legacyGlobalDbPaths(ctx, env, home));
const prepareWorkspaceDbPath = (ws) => adoptAndReturn(resolveWorkspaceDbPath(ws), legacyWorkspaceDbPaths(ws));
const ensureGlobalDataDir = (ctx, env = process.env, home = homedir()) => {
  const dir = resolveGlobalDataDir(ctx, env, home);
  mkdirSync(dir, { recursive: true });
  return dir;
};
function ensureWorkspaceDataDir(workspaceRoot) {
  const dir = resolveWorkspaceDataDir(workspaceRoot), ignore = join(dir, ".gitignore");
  mkdirSync(dir, { recursive: true });
  if (!existsSync(ignore) || LEGACY_GITIGNORES.has(readFileSync(ignore, "utf8").replace(/\r\n/g, "\n").trim())) writeFileSync(ignore, WORKSPACE_GITIGNORE_CONTENT);
  return dir;
}
const resolvePaths = (ctx, workspaceRoot, env = process.env, home = homedir()) => ({
  profileDir: resolveProfileDir(ctx, env, home),
  globalDataDir: resolveGlobalDataDir(ctx, env, home),
  globalDb: resolveGlobalDbPath(ctx, env, home),
  workspaceDataDir: resolveWorkspaceDataDir(workspaceRoot),
  workspaceDb: resolveWorkspaceDbPath(workspaceRoot)
});
const openGlobalDatabase = (ctx, env = process.env, home) => openDatabase(prepareGlobalDbPath(ctx, env, home));
const openWorkspaceDatabase = (ws) => {
  ensureWorkspaceDataDir(ws);
  return openDatabase(prepareWorkspaceDbPath(ws));
};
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
  openGlobalDatabase,
  openWorkspaceDatabase,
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
