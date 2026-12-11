// Task temp-dir and field validation for the automation control plane.
// Directory contract (Geeson 拍板): <workspace>/.piline/tasks/<8 random
// alphanumeric>/ created once at task creation, written to tasks.temp_dir,
// and injected into the L1/L2 system prompt as the only collaboration root.

import { existsSync, mkdirSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { ensureWorkspaceDataDir } from './paths.js';
import {
  TASK_COLUMN_IDS as SHARED_TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS as SHARED_TASK_REQUIRED_COLUMNS,
  DEFAULT_TASK_COLUMNS as SHARED_DEFAULT_TASK_COLUMNS,
} from '../shared/contracts.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function randomTaskToken(len = 8) {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function taskDirRoot(workspaceRoot) {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim() === '') throw new Error('workspaceRoot is required');
  return join(resolve(workspaceRoot), '.piline', 'tasks');
}

/* Keeps runtime data (<workspace>/.piline/db/ and .piline/tasks/) out of Git
   without blocking .piline/config/ (which is tracked via .piline/.gitignore's
   `!config/` whitelist). Writing bare `.piline/` to the repo root .gitignore
   would stop Git from descending into .piline/ and nullify `!config/`. */
export function ensureTaskDirIgnored(workspaceRoot) {
  ensureWorkspaceDataDir(workspaceRoot);
  const root = taskDirRoot(workspaceRoot);
  mkdirSync(root, { recursive: true });
  const inner = join(root, '.gitignore');
  if (!existsSync(inner)) writeFileSync(inner, '*\n!.gitignore\n');
  const gitignore = join(resolve(workspaceRoot), '.gitignore');
  try {
    const raw = existsSync(gitignore) ? readFileSync(gitignore, 'utf8') : '';
    const lines = raw ? raw.split(/\r?\n/) : [];
    const existing = new Set(lines.map(l => l.trim()));
    const missing = ['.piline/db/', '.piline/tasks/'].filter(
      entry => !existing.has(entry) && !existing.has('/' + entry),
    );
    if (missing.length) {
      const prefix = raw.length > 0 && !raw.endsWith('\n') ? '\n' : '';
      appendFileSync(gitignore, `${prefix}${missing.join('\n')}\n`);
    }
  } catch { /* read-only workspace: the inner ignore still applies */ }
  return root;
}

/* Creates (idempotently) one task temp dir and returns its absolute path.
   RP §15.2（取代 12-06 的 8 位随机码）：目录名 `<YYMMDD>-T<三位编号>`，日期取任务
   创建日（北京时间）。插件只创建目录本身与标识文件 `.piline-task.json`，不再预建
   notes/ artifacts/ work/ —— 目录结构由工作流定义、任务自行填充。已存在即复用；
   旧任务沿用其 temp_dir，不回迁。 */
export function ensureTaskDir(workspaceRoot, task) {
  if (!task?.id) throw new Error('task.id is required');
  const root = ensureTaskDirIgnored(workspaceRoot);
  const rootWithSep = root.endsWith(sep) ? root : root + sep;
  let dir = task.temp_dir && String(task.temp_dir).trim();
  if (dir) {
    const abs = resolve(String(dir));
    if (!abs.startsWith(rootWithSep)) dir = null; // legacy or foreign value: regenerate inside the root
  }
  if (!dir) {
    /* 北京时间（UTC+8）取年月日：任务创建日。 */
    const bj = new Date(Date.now() + 8 * 3600 * 1000);
    const ymd = `${String(bj.getUTCFullYear()).slice(2)}${String(bj.getUTCMonth() + 1).padStart(2, '0')}${String(bj.getUTCDate()).padStart(2, '0')}`;
    const seq = String(String(task.display_id || '').replace(/^T/i, '').replace(/\D/g, '') || '0').padStart(3, '0');
    dir = join(root, `${ymd}-T${seq}`); // 同日同编号唯一（编号递增）；已存在直接复用
  }
  mkdirSync(dir, { recursive: true });
  const marker = join(dir, '.piline-task.json');
  if (!existsSync(marker)) {
    writeFileSync(marker, `${JSON.stringify({
      taskId: task.id, displayId: task.display_id || '', title: task.title || '',
      graphVersion: task.graph_version_id || '', createdAt: Date.now(),
    }, null, 2)}\n`);
  }
  return dir;
}

/* 任务编号显示统一三位（RP §15.2）：`T06` → `T006`；超过三位自然保留（进位）。 */
export function padDisplayId(d) {
  const s = String(d || '').trim();
  if (!s) return s;
  const m = /^T(\d+)$/i.exec(s);
  return m ? `T${m[1].padStart(3, '0')}` : s;
}

/* Content safety: paths offered by callers must stay inside the task dir. */
export function assertInsideTaskDir(taskDir, candidate) {
  const base = resolve(String(taskDir));
  const baseWithSep = base.endsWith(sep) ? base : base + sep;
  const target = resolve(base, String(candidate || ''));
  if (target !== base && !target.startsWith(baseWithSep)) {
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

/* 模块（第 15 轮）：任务表按模块展示/筛选的标签。空串＝未归属模块，
   不做外键与枚举收敛——模块名由工作流侧自由命名。 */
export function normalizeModule(value) {
  if (value === undefined || value === null) return '';
  const s = String(value).trim();
  if (s.length > 100) throw new Error('module must be at most 100 characters');
  return s;
}

/* WT 任务表列配置（第 15 轮）：唯一契约定义在 src/shared/contracts.ts，此处
   原样重导出供 Host 与测试使用。折叠图标是行首固定控件，不参与列配置。 */
export const TASK_COLUMN_IDS: string[] = [...SHARED_TASK_COLUMN_IDS];
/* 四个必显列：可以拖位置，但不可隐藏、不可重复。 */
export const TASK_REQUIRED_COLUMNS: string[] = [...SHARED_TASK_REQUIRED_COLUMNS];
export const DEFAULT_TASK_COLUMNS: string[] = [...SHARED_DEFAULT_TASK_COLUMNS];

/* 归一化并校验列配置。返回去掉首尾空格后的列 id 数组（保持传入顺序）；
   Host 与客户端展示都以此为准，非法输入一律抛错，不做静默修补。 */
export function normalizeTaskColumns(value) {
  if (!Array.isArray(value)) throw new Error('task columns must be an array of column ids');
  const out = [];
  const seen = new Set();
  for (const raw of value) {
    const id = String(raw === undefined || raw === null ? '' : raw).trim();
    if (!id) throw new Error('task columns contains an empty column id');
    if (!TASK_COLUMN_IDS.includes(id)) throw new Error(`unknown task column: ${id}`);
    if (seen.has(id)) throw new Error(`duplicate task column: ${id}`);
    seen.add(id);
    out.push(id);
  }
  const missing = TASK_REQUIRED_COLUMNS.filter(id => !seen.has(id));
  if (missing.length) throw new Error(`required task columns cannot be removed: ${missing.join(', ')}`);
  return out;
}

export function normalizeDescription(value, { required = false } = {}) {
  const s = value === undefined || value === null ? '' : String(value);
  if (required && s.trim() === '') throw new Error('description is required');
  if (s.length > 8000) throw new Error('description must be at most 8000 characters');
  return s;
}

/* Fields the automation protocol allows L1/L2 to edit. Status/outcome and
   graph bindings are deliberately absent: only Node actions derive status. */
export const TASK_EDITABLE_FIELDS = new Set(['title', 'description', 'priority', 'cycle', 'module']);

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
  if ('module' in patch) out.module = normalizeModule(patch.module);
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

/* ===== 三层提示词（阶段 2）=====
   层序固定：项目提示词 → Agent 提示词 → 任务说明与环节/协议。空层整层省略
   （不留空标题）；层内文不 trim，只用于判空。派工单通道（L1 启动 prompt /
   l2Prompt / prompt_snapshot）与系统提示词分区通道共用同一套标题常量，
   便于两边对照。 */
export const PROMPT_LAYER_PROJECT_TITLE = '## 项目提示词';
export const PROMPT_LAYER_AGENT_TITLE = '## Agent 提示词';
/* 派工单通道第 3 层：任务说明 + 环节/协议（节点 prompt 在 l2HandoffLines 内）。
   分区通道第 3 层只有绑定节点的 prompt，标题单独给出，但前两层标题两边一致。 */
export const PROMPT_LAYER_MISSION_TITLE = '## 任务说明与环节协议';
export const PROMPT_LAYER_NODE_TITLE = '## 环节提示词';

/* 共享底层拼装：按层序输出非空层，层间空行分隔。 */
export function promptLayers({ projectPrompt = '', agentPrompt = '', mission = '', missionTitle = PROMPT_LAYER_MISSION_TITLE }) {
  const blocks = [];
  const pp = String(projectPrompt ?? '');
  const ap = String(agentPrompt ?? '');
  const m = String(mission ?? '');
  if (pp.trim() !== '') blocks.push(`${PROMPT_LAYER_PROJECT_TITLE}\n${pp}`);
  if (ap.trim() !== '') blocks.push(`${PROMPT_LAYER_AGENT_TITLE}\n${ap}`);
  if (m.trim() !== '') blocks.push(`${missionTitle}\n${m}`);
  return blocks.join('\n\n');
}

/* 派工单通道（阶段 2）：L1 启动 prompt、l2Prompt、node_runs.prompt_snapshot
   三处统一走这里。第 3 层 = taskMissionPrompt（任务说明 + extraLines 里的
   环节/协议行）。 */
export function layeredPrompt({ projectPrompt = '', agentPrompt = '', task, dir, role, agentName, extraLines = [] }) {
  return promptLayers({
    projectPrompt,
    agentPrompt,
    mission: taskMissionPrompt(task, dir, role, agentName, extraLines),
  });
}

/* L1 startup protocol: who does what, how L2 is derived and bound, human
   gates, mandatory completion, and "the engine dispatches the next node". */
export function l1ProtocolLines() {
  return [
    '',
    '工作协议：',
    '1. 先调用 piline_task_get 读取当前 Node；只对指派给你本人（l1_owner）的 Node 调用 piline_node_claim 领取租约。指派给具体 L2 Agent 的节点由该 L2 领取——L1 调用 claim 会被拒绝（node/for-l2），不要代领。',
    '1b. 开始节点（S）与结束节点（E）也归你：它们各带「系统提示词 prompt + Skills」，就绪后由你 claim → 按提示词与 Skills 逐项做（建目录、写 Note、清理/归档等都在这里定义）→ piline_node_complete 附证据。S 未完成前业务节点不会就绪；E 未完成前任务不算完成。不要跳过它们，也不要把它们当装饰。',
    '2. 分工判据：Node 指派给 L1 负责人（l1_owner）或没有具体 L2 负责人时由你亲自完成；Node 指派给具体 L2/Developer（某个具名 Agent）时，不要自己做——用 subagent 工具派生 L2 child，随后立即调用 piline_agent_bind（传 childSessionId，可带 nodeId/agentId），并把返回的 l2Prompt 原文转交给 L2，让它在 Task 临时目录内施工。',
    '2b. 同一 Agent 在本任务只派生一次：该 Agent 已有存活 L2（bind 返回 reused:true 与 reusedSessionId）时，不要再派生，直接用 send_message 把新环节的 l2Prompt 交给 reusedSessionId 那个会话；只有它的会话已结束（closed/failed）才重新派生并重新 bind。',
    '3. human Node 不能代做：不要 claim、不要 complete，Task 会停在该节点；把验收结论写进 note 的 verdict 即可，闸门卡由 PiLine 自动给出；不要自己裁决。',
    '4. 每个完成的 Node 都必须调用 piline_node_complete 并附 evidence（结论+路径/读数）；只在聊天里说完成不算。',
    '5. 下一 Node 由引擎自动 dispatch：piline_* 工具结果与 [PiLine ...] 引擎消息会告诉你哪个 Node ready；不要自己猜推进顺序，也不要重复派发消息。',
    '6. 节点运行可用 Skills ＝ 该节点 Agent 的 Skills 与节点 Skills 的并集；派发 payload 的 `skills` 已经是并集，照此配置该节点执行者的可用 Skills。',
    '7. 节点模型优先用节点 `models[0]`；节点未配置时用 Agent `models[0]`。派生 L2 时把 `payload.model` 作为该子 agent 的模型参数（`agentOptions.model`）。',
    '8. 你可以正常结束回合：下一环节就绪、被询问或被回复时，引擎会派发消息唤醒你；禁无上界等待。',
    '9. 也可用 skill 工具加载 piline-l1 查看完整操作规程。',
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
    '同一 Agent 在本任务只有一个 L2 实例：若你已在本任务工作过，后续新环节仍由你承担（L1 会直接把派工单发给你），L1 不再重复派生。',
    '所有文件协作只在本 Task 临时目录内进行。',
    '写进 Task 目录的产出必须用 piline_artifact_put 登记（标题＋相对路径），否则后续环节看不到。',
    '也可用 skill 工具加载 piline-node 查看完整操作规程。',
  ].filter(Boolean);
}
