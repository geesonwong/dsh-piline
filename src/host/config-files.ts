/* 工作区配置文件（阶段 6「进 Git」）：工作区的 Agent 与工作流定义各存为
   <数据目录>/config/ 下的一物一文件（config/agents/<name>.json、
   config/workflows/<key>.json），随项目进 Git；任务数据（db/、tasks/）维持
   不进 Git。本模块只管路径与文件的原子读写，业务快照与导入语义在 service.ts。 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { resolveWorkspaceDataDir } from './paths.js';

export const AGENT_FILE_FORMAT = 'piline.agent';
/* 工作流文件复用既有自包含导出格式（piline.workflow），草稿快照挂在 draft 字段。 */
export const WORKFLOW_FILE_FORMAT = 'piline.workflow';

export function resolveConfigDir(workspaceRoot) {
  return join(resolveWorkspaceDataDir(workspaceRoot), 'config');
}

export function resolveConfigDirs(workspaceRoot) {
  const dir = resolveConfigDir(workspaceRoot);
  return { dir, agents: join(dir, 'agents'), workflows: join(dir, 'workflows') };
}

export function ensureConfigDirs(workspaceRoot) {
  const dirs = resolveConfigDirs(workspaceRoot);
  for (const path of [dirs.dir, dirs.agents, dirs.workflows]) mkdirSync(path, { recursive: true });
  return dirs;
}

/* 文件名安全化：只保留字母数字点下划线连字符，禁止逃出目录（/ \ 与 .. 都不可能出现）。
   清洗后为空或只剩点时退回「item-<名字短散列>」，保证可写且稳定。 */
export function safeFileStem(raw) {
  const stem = String(raw ?? '').trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.-]+/, '')
    .replace(/[.-]+$/, '');
  if (stem && stem !== '.' && !stem.includes('..')) return stem;
  return `item-${shortHash(String(raw ?? ''))}`;
}

export function shortHash(value) {
  return createHash('sha1').update(String(value ?? ''), 'utf8').digest('hex').slice(0, 8);
}

/* 原子写一个 JSON 文件：先写同级临时文件，再整体改名。改名失败时清掉临时文件，
   目录里不会留下残缺正本。hooks 仅供单测注入失败（writeFileSync/renameSync）。 */
export function writeJsonAtomic(file, data, hooks: any = {}) {
  const write = hooks.writeFileSync || writeFileSync;
  const rename = hooks.renameSync || renameSync;
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.tmp-${randomUUID()}`;
  write(temp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  try {
    rename(temp, file);
  } catch (error) {
    try { unlinkSync(temp); } catch { /* 临时文件已在则随目录清理 */ }
    throw error;
  }
}

export function removeJsonFile(file) {
  try { unlinkSync(file); return true; } catch { return false; }
}

/* 列出一个配置子目录里的正本文件（.json，忽略写一半的 .tmp-*）。 */
export function listConfigFiles(dir) {
  try {
    return readdirSync(dir).filter(f => f.endsWith('.json') && !f.includes('.tmp-')).sort();
  } catch { return []; }
}

export function readConfigFile(dir, file) {
  return JSON.parse(readFileSync(join(dir, file), 'utf8'));
}

export function fileExists(path) {
  return existsSync(path);
}
