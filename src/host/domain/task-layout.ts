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

/* L1 与引擎代派 L2 统一使用的 DSH preset：显示名在宿主侧可改（如 GS Coding），id 保持不变。 */
export const PILINE_AGENT_PRESET = 'geeson-coding';

/* 输出排版契约：面向人的正文与卡片字段一律 Markdown；Host 提示词层与工具自述引用同一份，避免口径漂移。 */
const MD_OUTPUT_BASICS = '面向人的所有正文与卡片字段使用 Markdown；段落之间空行；并列要点用 - 或 1. 分点，一事一行；禁止把多个要点挤成一段；使用真实换行。';
export const OUTPUT_LAYOUT_LINES: string[] = [
  `输出排版（硬要求）：${MD_OUTPUT_BASICS}`,
  'piline_ask_user：title 一行说清问题；detail 用 Markdown 分段分点；选项 label 短句，description 可换行。',
  'piline_note：值必须是 Markdown（短状态一行，多项用列表/小标题并真实换行）。piline_notify_user：body 同样。',
  'Task Note 仅放短状态与路径，长正文进文档。',
];
export const OUTPUT_LAYOUT_SOLO = `输出排版（硬要求）：${MD_OUTPUT_BASICS}piline_ask_user 的 title 一行说清问题，detail 用 Markdown 分段分点；piline_note 的值与 piline_notify_user 的 body 同样用 Markdown；Task Note 仅放短状态与路径，长正文进文档。`;
export const ASK_USER_LAYOUT_HINT = '排版：title 一行说清问题；detail 用 Markdown 分段分点；选项 label 短句，description 可换行；全部使用真实换行。';
export const NOTE_LAYOUT_HINT = '值必须是 Markdown：短状态一行；多项用列表或小标题并真实换行。Task Note 仅放短状态与路径，长正文进文档。';
export const NOTIFY_LAYOUT_HINT = 'body 用 Markdown：段落之间空行；并列要点用 - 或 1. 分点，一事一行，使用真实换行。';
export const COMPLETE_LAYOUT_HINT = 'evidence / reason 用 Markdown：段落之间空行；并列要点用 - 或 1. 分点，一事一行，使用真实换行。';
