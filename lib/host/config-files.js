import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { resolveWorkspaceDataDir } from "./paths.js";
const AGENT_FILE_FORMAT = "piline.agent";
const WORKFLOW_FILE_FORMAT = "piline.workflow";
function resolveConfigDir(workspaceRoot) {
  return join(resolveWorkspaceDataDir(workspaceRoot), "config");
}
function resolveConfigDirs(workspaceRoot) {
  const dir = resolveConfigDir(workspaceRoot);
  return { dir, agents: join(dir, "agents"), workflows: join(dir, "workflows") };
}
function ensureConfigDirs(workspaceRoot) {
  const dirs = resolveConfigDirs(workspaceRoot);
  for (const path of [dirs.dir, dirs.agents, dirs.workflows]) mkdirSync(path, { recursive: true });
  return dirs;
}
function safeFileStem(raw) {
  const stem = String(raw ?? "").trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/\.{2,}/g, ".").replace(/^[.-]+/, "").replace(/[.-]+$/, "");
  if (stem && stem !== "." && !stem.includes("..")) return stem;
  return `item-${shortHash(String(raw ?? ""))}`;
}
function shortHash(value) {
  return createHash("sha1").update(String(value ?? ""), "utf8").digest("hex").slice(0, 8);
}
function writeJsonAtomic(file, data, hooks = {}) {
  const write = hooks.writeFileSync || writeFileSync;
  const rename = hooks.renameSync || renameSync;
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.tmp-${randomUUID()}`;
  write(temp, JSON.stringify(data, null, 2) + "\n", "utf8");
  try {
    rename(temp, file);
  } catch (error) {
    try {
      unlinkSync(temp);
    } catch {
    }
    throw error;
  }
}
function removeJsonFile(file) {
  try {
    unlinkSync(file);
    return true;
  } catch {
    return false;
  }
}
function listConfigFiles(dir) {
  try {
    return readdirSync(dir).filter((f) => f.endsWith(".json") && !f.includes(".tmp-")).sort();
  } catch {
    return [];
  }
}
function readConfigFile(dir, file) {
  return JSON.parse(readFileSync(join(dir, file), "utf8"));
}
function fileExists(path) {
  return existsSync(path);
}
export {
  AGENT_FILE_FORMAT,
  WORKFLOW_FILE_FORMAT,
  ensureConfigDirs,
  fileExists,
  listConfigFiles,
  readConfigFile,
  removeJsonFile,
  resolveConfigDir,
  resolveConfigDirs,
  safeFileStem,
  shortHash,
  writeJsonAtomic
};
