// 任务临时目录与提示词拼装（拆分自 task-engine.ts，函数体逐字未变）。
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { type Row } from '../core/db.js';
import { ensureWorkspaceDataDir } from '../core/paths.js';
import { OUTPUT_LAYOUT_LINES, promptLayers, taskDirRoot, withSep } from './task-layout.js';

export function ensureTaskDirIgnored(ws: string): string {
  ensureWorkspaceDataDir(ws);
  const root = taskDirRoot(ws), gi = join(resolve(ws), '.gitignore');
  mkdirSync(root, { recursive: true });
  if (!existsSync(join(root, '.gitignore'))) writeFileSync(join(root, '.gitignore'), '*\n!.gitignore\n');
  try {
    const raw = existsSync(gi) ? readFileSync(gi, 'utf8') : '', lines = new Set((raw ? raw.split(/\r?\n/) : []).map((l: string) => l.trim()));
    const missing = ['.piline/db/', '.piline/tasks/'].filter(e => !lines.has(e) && !lines.has('/' + e));
    if (missing.length) appendFileSync(gi, `${raw && !raw.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`);
  } catch (e) { console.warn('[piline] task-engine best-effort step failed:', (e as { message?: string })?.message || e); }
  return root;
}

export function ensureTaskDir(ws: string, task: Row): string {
  if (!task?.id) throw new Error('task.id is required');
  const root = ensureTaskDirIgnored(ws);
  let dir = task.temp_dir && String(task.temp_dir).trim();
  if (dir && !resolve(String(dir)).startsWith(withSep(root))) dir = null;
  if (!dir) {
    const bj = new Date(Date.now() + 28_800_000), p2 = (n: number) => String(n).padStart(2, '0');
    const seq = String(String(task.display_id || '').replace(/^T/i, '').replace(/\D/g, '') || '0').padStart(3, '0');
    dir = join(root, `${String(bj.getUTCFullYear()).slice(2)}${p2(bj.getUTCMonth() + 1)}${p2(bj.getUTCDate())}-T${seq}`);
  }
  mkdirSync(dir, { recursive: true });
  const marker = join(dir, '.piline-task.json');
  if (!existsSync(marker)) writeFileSync(marker, `${JSON.stringify({ taskId: task.id, displayId: task.display_id || '', title: task.title || '', graphVersion: task.graph_version_id || '', createdAt: Date.now() }, null, 2)}\n`);
  return dir;
}

export const taskTempPrompt = (task: Row, dir: string, role: string, agentName: string) => [
  `你是 PiLine Task ${task.display_id || task.id} 的 ${role}${agentName ? `（${agentName}）` : ''}。`,
  `本 Task 的共享临时目录：${dir}。`,
  '默认在此目录内协作：任务文件读写以本目录为主；若节点提示词或项目绑定明确要求使用其他目录（如项目仓库、构建目录），以该要求为准。',
  'Task 内容、状态、证据必须通过 piline_* Tools 更新，不要直接改数据库。',
  '人工 Node 只能由用户确认，Agent 不得代替。',
  '完成后必须调用 piline_node_complete 提报；不要只在聊天里说"完成了"。',
  ...OUTPUT_LAYOUT_LINES,
].join('\n');

export const taskMissionPrompt = (task: Row, dir: string, role: string, agentName: string, extraLines: string[] = []) =>
  [taskTempPrompt(task, dir, role, agentName), '', `Task 标题：${task.title}`, `Task 描述：${task.description || '（空）'}`, `优先级：P${task.priority}${task.cycle ? ` · Cycle：${task.cycle}` : ''}`, ...extraLines].join('\n');

export const layeredPrompt = ({ projectPrompt = '', agentPrompt = '', task, dir, role, agentName, extraLines = [] }: Row) =>
  promptLayers({ projectPrompt, agentPrompt, mission: taskMissionPrompt(task, dir, role, agentName, extraLines) });

export const l1ProtocolLines = (): string[] => [
  '', '工作协议：',
  '1. 先调用 piline_task_get 读取当前 Node；只对指派给你本人（l1_owner）的 Node 调用 piline_node_claim，指派给 L2 的由 L2 领取。',
  '1b. 开始节点（S）与结束节点（E）也归你：就绪后由你 claim → 按节点提示词与 Skills 完成 → piline_node_complete 附证据。S 未完成前业务节点不会就绪；E 未完成前任务不算完成。',
  '2. 你只做指派给 L1 自身 Agent 的节点（l1_owner）。指派给其他 Agent 的环节由引擎直接派生 L2 并派活，不经过你；不要自己派生 L2，也不要转交。',
  '3. human Node 不能代做：裁决由人在 PiLine 插件页完成，裁决卡展示的就是你交付时附带的 evidence，所以完成节点必调 piline_node_complete 并附 evidence（不要只写进 Task Note）；下一 Node 由引擎自动 dispatch，不要自己猜推进顺序。',
  '3b. 你是与用户主对话平级的独立会话：做完就停，不向主会话或任何上级转述、汇报。需要人介入的事项由 PiLine 待决策卡片展示给人；需要别的 Agent 知道的事用 piline_consult 直接发给对方。',
  '4. 节点运行可用 Skills ＝ Agent Skills ∪ 节点 Skills；派发 payload 的 `skills` 已经是并集。模型取自本任务会话实例化的模型（可从派工单 `payload.model`/`payload.modelProvider`/`payload.modelId` 或 `piline_task_get` 的 `sessions` 读取），为空表示沿用 DSH 默认。',
  '5. 完成节点后立即结束回合：不要再用 piline_task_get 巡检任务状态；指派给你本人的环节就绪时引擎会唤醒你。',
  '6. 别的环节已向人发出的提问（待决策页里的待答卡）不要重复发、不要改写后代问、不要催答——那是发问者与人的事；你本人要问的，先确认没有同一问题的待答卡再发。',
  '7. 收到 L2 的里程碑复核（piline_consult）须当轮处理：按提交号、case 读数与证据明确回复「通过，进入下一个里程碑」或「打回，在本里程碑内改 <具体点>」；不得搁置或只回「收到」，未回复前 L2 不会开工下一个里程碑。',
  '8. 可正常结束回合等引擎唤醒；可用 skill 工具加载 piline-l1 查看完整规程。',
];

export const l2HandoffLines = (node: Row): string[] => [
  '', '工作协议：',
  node ? `你的 Node：${node.name}（${node.display_id || ''}）` : '你的 Node 由 piline_task_get 中标记 ready 的节点确定。',
  node?.prompt ? `Node 指令：${node.prompt}` : null,
  '先 piline_task_get 确认节点，piline_node_claim 后开工，完成后调 piline_node_complete（附 evidence）；阻塞用 piline_node_block。',
  '所有协作只在 Task 临时目录进行，产出用 piline_artifact_put 登记；可用 skill 工具加载 piline-node 查看完整规程。',
].filter(Boolean) as string[];
