import type { Row } from '../../shared/action-contracts.js';
// Task dir/columns/prompt low-level primitives (no upward imports; shared by task-engine & skills-config).
// 破环（T014 S1）：从 task-engine.ts 下沉，skills-config 改依此处，不再与 task-engine 互引。
import { join, resolve, sep } from 'node:path';
import { DEFAULT_TASK_COLUMNS as SHARED_DEF_COLS, TASK_COLUMN_IDS as SHARED_COL_IDS, TASK_REQUIRED_COLUMNS as SHARED_REQ_COLS } from '../../shared/contracts.js';

export const TASK_COLUMN_IDS: string[] = [...SHARED_COL_IDS], TASK_REQUIRED_COLUMNS: string[] = [...SHARED_REQ_COLS], DEFAULT_TASK_COLUMNS: string[] = [...SHARED_DEF_COLS];
export const PROMPT_LAYER_PROJECT_TITLE = '## 项目提示词', PROMPT_LAYER_AGENT_TITLE = '## Agent 提示词';
export const PROMPT_LAYER_MISSION_TITLE = '## 任务说明与环节协议', PROMPT_LAYER_NODE_TITLE = '## 环节提示词';

export const withSep = (p: string) => (p.endsWith(sep) ? p : p + sep);
export function taskDirRoot(ws: string): string { if (typeof ws !== 'string' || !ws.trim()) throw new Error('workspaceRoot is required'); return join(resolve(ws), '.piline', 'tasks'); }
export function assertInsideTaskDir(taskDir: string, candidate: unknown): string {
  const base = resolve(String(taskDir)), target = resolve(base, String(candidate || ''));
  if (target !== base && !target.startsWith(withSep(base))) throw new Error('path escapes the task temp dir');
  return target;
}
export function normalizeTaskColumns(value: unknown): string[] {
  if (!Array.isArray(value)) throw new Error('task columns must be an array of column ids');
  const out: string[] = [], seen = new Set<string>();
  for (const raw of value) {
    const id = String(raw ?? '').trim();
    if (!id) throw new Error('task columns contains an empty column id');
    if (!TASK_COLUMN_IDS.includes(id)) throw new Error(`unknown task column: ${id}`);
    if (seen.has(id)) throw new Error(`duplicate task column: ${id}`);
    seen.add(id); out.push(id);
  }
  const missing = TASK_REQUIRED_COLUMNS.filter(id => !seen.has(id));
  if (missing.length) throw new Error(`required task columns cannot be removed: ${missing.join(', ')}`);
  return out;
}
export const promptLayers = ({ projectPrompt = '', agentPrompt = '', mission = '', missionTitle = PROMPT_LAYER_MISSION_TITLE }: Row): string =>
  [String(projectPrompt ?? '').trim() && `${PROMPT_LAYER_PROJECT_TITLE}\n${projectPrompt}`, String(agentPrompt ?? '').trim() && `${PROMPT_LAYER_AGENT_TITLE}\n${agentPrompt}`, String(mission ?? '').trim() && `${missionTitle}\n${mission}`].filter(Boolean).join('\n\n');
