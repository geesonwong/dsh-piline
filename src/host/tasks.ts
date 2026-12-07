// Task temp-dir and field validation for the automation control plane.
// Directory contract (Geeson 拍板): <workspace>/dsh-piline/<8 random
// alphanumeric>/ created once at task creation, written to tasks.temp_dir,
// and injected into the L1/L2 system prompt as the only collaboration root.

import { existsSync, mkdirSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function randomTaskToken(len = 8) {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function taskDirRoot(workspaceRoot) {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim() === '') throw new Error('workspaceRoot is required');
  return join(resolve(workspaceRoot), 'dsh-piline');
}

/* Keeps the visible <workspace>/dsh-piline/ tree out of version control without
   touching tracked content: an in-directory ignore plus one root line. */
export function ensureTaskDirIgnored(workspaceRoot) {
  const root = taskDirRoot(workspaceRoot);
  mkdirSync(root, { recursive: true });
  const inner = join(root, '.gitignore');
  if (!existsSync(inner)) writeFileSync(inner, '*\n!.gitignore\n');
  const gitignore = join(resolve(workspaceRoot), '.gitignore');
  try {
    let lines = [];
    if (existsSync(gitignore)) lines = readFileSync(gitignore, 'utf8').split('\n');
    if (!lines.some(l => l.trim() === 'dsh-piline/' || l.trim() === '/dsh-piline/')) {
      appendFileSync(gitignore, lines.length && lines[lines.length - 1].trim() !== '' ? '\ndsh-piline/\n' : 'dsh-piline/\n');
    }
  } catch { /* read-only workspace: the inner ignore still applies */ }
  return root;
}

/* Creates (idempotently) one task temp dir and returns its absolute path.
   `.piline-task.json` identifies the dir; notes/artifacts/work are the
   documented collaboration subdirs. */
export function ensureTaskDir(workspaceRoot, task) {
  if (!task?.id) throw new Error('task.id is required');
  const root = ensureTaskDirIgnored(workspaceRoot);
  let dir = task.temp_dir && String(task.temp_dir).trim();
  if (dir) {
    const abs = resolve(String(dir));
    if (!abs.startsWith(root)) dir = null; // legacy or foreign value: regenerate inside the root
  }
  if (!dir) {
    dir = join(root, randomTaskToken(8));
    let guard = 0;
    while (existsSync(dir) && guard++ < 8) dir = join(root, randomTaskToken(8));
  }
  mkdirSync(dir, { recursive: true });
  for (const sub of ['notes', 'artifacts', 'work']) mkdirSync(join(dir, sub), { recursive: true });
  const marker = join(dir, '.piline-task.json');
  if (!existsSync(marker)) {
    writeFileSync(marker, `${JSON.stringify({
      taskId: task.id, displayId: task.display_id || '', title: task.title || '',
      graphVersion: task.graph_version_id || '', createdAt: Date.now(),
    }, null, 2)}\n`);
  }
  return dir;
}

/* Content safety: paths offered by callers must stay inside the task dir. */
export function assertInsideTaskDir(taskDir, candidate) {
  const base = resolve(String(taskDir));
  const target = resolve(base, String(candidate || ''));
  if (target !== base && !target.startsWith(base + '/')) {
    throw new Error('path escapes the task temp dir');
  }
  return target;
}

export const PRIORITIES = { 0: 'P0', 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4' };

export function normalizePriority(value, { fallback = 2 } = {}) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 4) throw new Error('priority must be an integer 0..4 (P0..P4)');
  return n;
}

export function normalizeCycle(value) {
  if (value === undefined || value === null) return '';
  const s = String(value).trim();
  if (s.length > 200) throw new Error('cycle must be at most 200 characters');
  return s;
}

export function normalizeDescription(value, { required = false } = {}) {
  const s = value === undefined || value === null ? '' : String(value);
  if (required && s.trim() === '') throw new Error('description is required');
  if (s.length > 8000) throw new Error('description must be at most 8000 characters');
  return s;
}

/* Fields the automation protocol allows L1/L2 to edit. Status/outcome and
   graph bindings are deliberately absent: only Node actions derive status. */
export const TASK_EDITABLE_FIELDS = new Set(['title', 'description', 'priority', 'cycle']);

export function pickTaskPatch(patch: any = {}) {
  const out: any = {};
  if ('title' in patch) {
    const t = String(patch.title || '').trim();
    if (!t) throw new Error('title cannot be empty');
    out.title = t;
  }
  if ('description' in patch) out.description = normalizeDescription(patch.description);
  if ('priority' in patch) out.priority = normalizePriority(patch.priority);
  if ('cycle' in patch) out.cycle = normalizeCycle(patch.cycle);
  const unknown = Object.keys(patch).filter(k => !TASK_EDITABLE_FIELDS.has(k));
  if (unknown.length) throw new Error(`fields not editable via task update: ${unknown.join(', ')}`);
  return out;
}

export function taskTempPrompt(task, dir, role, agentName) {
  return [
    `你是 PiLine Task ${task.display_id || task.id} 的 ${role}${agentName ? `（${agentName}）` : ''}。`,
    `本 Task 的共享临时目录：${dir}。`,
    '只在此目录协作：所有文件读写都必须在该目录内完成，不要写 Task 目录之外的任何位置。',
    'Task 内容、状态、证据必须通过 piline_* Tools 更新，不要直接改数据库。',
    '人工 Node 只能由用户确认，Agent 不得代替。',
    '完成后必须调用 piline_node_complete 提报；不要只在聊天里说"完成了"。',
  ].join('\n');
}

/* Task context block shared by the L1 startup prompt and the L2 handoff
   prompt, so both roles open with the same mission facts. */
export function taskMissionPrompt(task, dir, role, agentName, extraLines = []) {
  return [
    taskTempPrompt(task, dir, role, agentName),
    '',
    `Task 标题：${task.title}`,
    `Task 描述：${task.description || '（空）'}`,
    `优先级：P${task.priority}${task.cycle ? ` · Cycle：${task.cycle}` : ''}`,
    ...extraLines,
  ].join('\n');
}

/* L1 startup protocol: who does what, how L2 is derived and bound, human
   gates, mandatory completion, and "the engine dispatches the next node". */
export function l1ProtocolLines() {
  return [
    '',
    '工作协议：',
    '1. 先调用 piline_task_get 读取当前 Node；对你要做的 Node 先调用 piline_node_claim 领取租约，再开工。',
    '2. 分工判据：Node 指派给 L1 负责人（l1_owner）或没有具体 L2 负责人时由你亲自完成；Node 指派给具体 L2/Developer（如 developer/designer/researcher）时，不要自己做——用 subagent 工具派生 L2 child，随后立即调用 piline_agent_bind（传 childSessionId，可带 nodeId/agentId），并把返回的 l2Prompt 原文转交给 L2，让它在 Task 临时目录内施工。',
    '3. human Node 不能代做：不要 claim、不要 complete，Task 会停在该节点；用 piline_human_card 推送自定义人工闸门卡（首选）或 piline_human_gate；不要自己裁决。',
    '4. 每个完成的 Node 都必须调用 piline_node_complete 并附 evidence（结论+路径/读数）；只在聊天里说完成不算。',
    '5. 下一 Node 由引擎自动 dispatch：piline_* 工具结果与 [PiLine ...] 引擎消息会告诉你哪个 Node ready；不要自己猜推进顺序，也不要重复派发消息。',
  ];
}

/* L2 handoff protocol appended to the bind result so the L1 can paste it
   straight into the derived child. */
export function l2HandoffLines(node) {
  return [
    '',
    '工作协议：',
    node ? `你的 Node：${node.name}（${node.display_id || ''}）` : '你的 Node 由 piline_task_get 中标记 ready 的节点确定。',
    node?.prompt ? `Node 指令：${node.prompt}` : null,
    '先调用 piline_task_get 确认你的 Node，然后 piline_node_claim 领取租约后开工；完成后必须调用 piline_node_complete（附 evidence）。',
    '只处理分配给你的 Node；人工 Node 与其它 Node 不归你管。遇到阻塞用 piline_node_block（reason=external|failed）通知 L1。',
    '所有文件协作只在本 Task 临时目录内进行。',
  ].filter(Boolean);
}
