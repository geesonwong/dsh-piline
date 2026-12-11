// Task & Node execution engine + task-dir/validation/prompt helpers.

import { randomBytes, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { PilineError, assertCond, mustGet } from '../core/errors.js';
import { insertRow, withImmediateTx } from '../core/db.js';
import { ensureWorkspaceDataDir } from '../core/paths.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch, recordRevision } from '../dispatch.js';
import { DEFAULT_TASK_COLUMNS as SHARED_DEF_COLS, TASK_COLUMN_IDS as SHARED_COL_IDS, TASK_REQUIRED_COLUMNS as SHARED_REQ_COLS } from '../../shared/contracts.js';
import { isProviderModel, mergeSkills, nodeModels, nodeSkills } from '../../shared/wf-validate.js';
import { agentModels } from '../repo/design-repo.js';
import { getTaskById, insertArtifact, listReworkTargets, loadScopedTaskState, padDisplayId, parseTaskNote, statusOf } from '../repo/task-repo.js';
import { insertTaskEvent, insertTaskNotice, l1SessionOf, sessionIdOfInstance, upsertSessionBinding } from '../repo/collab-repo.js';
import { assertWorkspaceGraphId, dshSpawnNameOf, firstAvailableAgent, instanceHandleOf, instanceRoleToken, l1DisplayName, templateGuardError } from './agent.js';
import { agentBasePrompt, fallbackReservedSkillNames, projectPromptOfDb, requireSkillCatalog } from './skills-config.js';

export { padDisplayId };

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const PRIORITIES: Record<number, string> = { 0: 'P0', 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4' };
export const TASK_COLUMN_IDS: string[] = [...SHARED_COL_IDS];
export const TASK_REQUIRED_COLUMNS: string[] = [...SHARED_REQ_COLS];
export const DEFAULT_TASK_COLUMNS: string[] = [...SHARED_DEF_COLS];
export const TASK_EDITABLE_FIELDS = new Set(['title', 'description', 'priority', 'cycle', 'module']);
export const PROMPT_LAYER_PROJECT_TITLE = '## 项目提示词';
export const PROMPT_LAYER_AGENT_TITLE = '## Agent 提示词';
export const PROMPT_LAYER_MISSION_TITLE = '## 任务说明与环节协议';
export const PROMPT_LAYER_NODE_TITLE = '## 环节提示词';

export function randomTaskToken(len = 8): string {
  const bytes: Uint8Array = randomBytes(len);
  return Array.from(bytes, (b: number) => ALPHABET[b % ALPHABET.length]).join('');
}

export function taskDirRoot(ws: string): string {
  if (typeof ws !== 'string' || !ws.trim()) throw new Error('workspaceRoot is required');
  return join(resolve(ws), '.piline', 'tasks');
}

export function ensureTaskDirIgnored(ws: string): string {
  ensureWorkspaceDataDir(ws);
  const root = taskDirRoot(ws);
  mkdirSync(root, { recursive: true });
  if (!existsSync(join(root, '.gitignore'))) writeFileSync(join(root, '.gitignore'), '*\n!.gitignore\n');
  const gi = join(resolve(ws), '.gitignore');
  try {
    const raw = existsSync(gi) ? readFileSync(gi, 'utf8') : '';
    const existing = new Set((raw ? raw.split(/\r?\n/) : []).map(l => l.trim()));
    const missing = ['.piline/db/', '.piline/tasks/'].filter(e => !existing.has(e) && !existing.has('/' + e));
    if (missing.length) appendFileSync(gi, `${raw && !raw.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`);
  } catch {}
  return root;
}

export function ensureTaskDir(ws: string, task: any): string {
  if (!task?.id) throw new Error('task.id is required');
  const root = ensureTaskDirIgnored(ws), rootSep = root.endsWith(sep) ? root : root + sep;
  let dir = task.temp_dir && String(task.temp_dir).trim();
  if (dir && !resolve(String(dir)).startsWith(rootSep)) dir = null;
  if (!dir) {
    const bj = new Date(Date.now() + 28_800_000);
    const ymd = `${String(bj.getUTCFullYear()).slice(2)}${String(bj.getUTCMonth() + 1).padStart(2, '0')}${String(bj.getUTCDate()).padStart(2, '0')}`;
    const seq = String(String(task.display_id || '').replace(/^T/i, '').replace(/\D/g, '') || '0').padStart(3, '0');
    dir = join(root, `${ymd}-T${seq}`);
  }
  mkdirSync(dir, { recursive: true });
  const marker = join(dir, '.piline-task.json');
  if (!existsSync(marker)) {
    writeFileSync(marker, `${JSON.stringify({ taskId: task.id, displayId: task.display_id || '', title: task.title || '', graphVersion: task.graph_version_id || '', createdAt: Date.now() }, null, 2)}\n`);
  }
  return dir;
}

export function assertInsideTaskDir(taskDir: string, candidate: any): string {
  const base = resolve(String(taskDir)), baseSep = base.endsWith(sep) ? base : base + sep;
  const target = resolve(base, String(candidate || ''));
  if (target !== base && !target.startsWith(baseSep)) throw new Error('path escapes the task temp dir');
  return target;
}

function normStr(v: any, max: number, name: string, trim = true, req = false): string {
  const s = v == null ? '' : (trim ? String(v).trim() : String(v));
  if (req && !s.trim()) throw new Error(`${name} is required`);
  if (s.length > max) throw new Error(`${name} must be at most ${max} characters`);
  return s;
}
export function normalizePriority(v: any, { fallback = 2 } = {}): number {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 4) throw new Error('priority must be an integer 0..4 (P0..P4)');
  return n;
}
export const normalizeCycle = (v: any) => normStr(v, 200, 'cycle');
export const normalizeModule = (v: any) => normStr(v, 100, 'module');
export const normalizeDescription = (v: any, { required = false } = {}) => normStr(v, 8000, 'description', false, required);

export function normalizeTaskColumns(value: any): string[] {
  if (!Array.isArray(value)) throw new Error('task columns must be an array of column ids');
  const out: string[] = [], seen = new Set<string>();
  for (const raw of value) {
    const id = String(raw ?? '').trim();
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

export function pickTaskPatch(patch: any = {}) {
  const unknown = Object.keys(patch).filter(k => !TASK_EDITABLE_FIELDS.has(k));
  if (unknown.length) throw new Error(`fields not editable via task update: ${unknown.join(', ')}`);
  const out: any = {};
  if ('title' in patch) { const t = String(patch.title || '').trim(); if (!t) throw new Error('title cannot be empty'); out.title = t; }
  if ('description' in patch) out.description = normalizeDescription(patch.description);
  if ('priority' in patch) out.priority = normalizePriority(patch.priority);
  if ('cycle' in patch) out.cycle = normalizeCycle(patch.cycle);
  if ('module' in patch) out.module = normalizeModule(patch.module);
  return out;
}

export const taskTempPrompt = (task: any, dir: string, role: string, agentName: string) => [
  `你是 PiLine Task ${task.display_id || task.id} 的 ${role}${agentName ? `（${agentName}）` : ''}。`,
  `本 Task 的共享临时目录：${dir}。`,
  '只在此目录协作：所有文件读写都必须在该目录内完成，不要写 Task 目录之外的任何位置。',
  'Task 内容、状态、证据必须通过 piline_* Tools 更新，不要直接改数据库。',
  '人工 Node 只能由用户确认，Agent 不得代替。',
  '完成后必须调用 piline_node_complete 提报；不要只在聊天里说"完成了"。',
].join('\n');

export const taskMissionPrompt = (task: any, dir: string, role: string, agentName: string, extraLines: string[] = []) =>
  [taskTempPrompt(task, dir, role, agentName), '', `Task 标题：${task.title}`, `Task 描述：${task.description || '（空）'}`, `优先级：P${task.priority}${task.cycle ? ` · Cycle：${task.cycle}` : ''}`, ...extraLines].join('\n');

export function promptLayers({ projectPrompt = '', agentPrompt = '', mission = '', missionTitle = PROMPT_LAYER_MISSION_TITLE }: any): string {
  return [
    String(projectPrompt ?? '').trim() && `${PROMPT_LAYER_PROJECT_TITLE}\n${projectPrompt}`,
    String(agentPrompt ?? '').trim() && `${PROMPT_LAYER_AGENT_TITLE}\n${agentPrompt}`,
    String(mission ?? '').trim() && `${missionTitle}\n${mission}`,
  ].filter(Boolean).join('\n\n');
}

export const layeredPrompt = ({ projectPrompt = '', agentPrompt = '', task, dir, role, agentName, extraLines = [] }: any) =>
  promptLayers({ projectPrompt, agentPrompt, mission: taskMissionPrompt(task, dir, role, agentName, extraLines) });

export const l1ProtocolLines = (): string[] => [
  '', '工作协议：',
  '1. 先调用 piline_task_get 读取当前 Node；只对指派给你本人（l1_owner）的 Node 调用 piline_node_claim，指派给 L2 的由 L2 领取。',
  '1b. 开始节点（S）与结束节点（E）也归你：就绪后由你 claim → 按节点提示词与 Skills 完成 → piline_node_complete 附证据。S 未完成前业务节点不会就绪；E 未完成前任务不算完成。',
  '2. 指派给具名 Agent 的节点用 subagent 工具派生 L2 child 并调用 piline_agent_bind 转交 l2Prompt；同一 Agent 只派生一次（reused:true 时复用 reusedSessionId）。',
  '3. human Node 不能代做：验收结论写进 note，闸门卡由 PiLine 自动给出；完成节点必调 piline_node_complete 并附 evidence；下一 Node 由引擎自动 dispatch，不要自己猜推进顺序。',
  '4. 节点运行可用 Skills ＝ Agent Skills ∪ 节点 Skills；派发 payload 的 `skills` 已经是并集。模型优先用节点 `models[0]`，派生 L2 时把 `payload.model` 作为 `agentOptions.model` 传入。',
  '5. 可正常结束回合等引擎唤醒；可用 skill 工具加载 piline-l1 查看完整规程。',
];

export const l2HandoffLines = (node: any): string[] => [
  '', '工作协议：',
  node ? `你的 Node：${node.name}（${node.display_id || ''}）` : '你的 Node 由 piline_task_get 中标记 ready 的节点确定。',
  node?.prompt ? `Node 指令：${node.prompt}` : null,
  '先 piline_task_get 确认节点，piline_node_claim 后开工，完成后调 piline_node_complete（附 evidence）；阻塞用 piline_node_block。',
  '所有协作只在 Task 临时目录进行，产出用 piline_artifact_put 登记；可用 skill 工具加载 piline-node 查看完整规程。',
].filter(Boolean) as string[];

export function nodeDispatchCause(tx: any, taskId: string, nodeId: string): string {
  const maxIter = Number(tx.prepare('SELECT COALESCE(MAX(iteration), 0) n FROM node_runs WHERE node_id=?').get(nodeId)?.n || 0);
  const reworks = Number(tx.prepare("SELECT COALESCE(SUM(current_iterations), 0) n FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.n || 0);
  return `iter:${maxIter + 1}.rw:${reworks}`;
}

export function reconcileTasks(db: any): number {
  let changed = 0;
  const now = Date.now();
  withImmediateTx(db, tx => {
    for (const task of tx.prepare("SELECT id FROM tasks WHERE status IN ('running','not_started')").all()) {
      for (const n of tx.prepare('SELECT * FROM nodes WHERE task_id=?').all(task.id)) {
        const checkNormal = n.node_role === 'normal' && n.status === 'not_started' && !n.is_ready;
        const checkEnd = n.node_role === 'end' && n.status !== 'completed' && !n.is_ready;
        if (!checkNormal && !checkEnd) continue;
        const inc = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(task.id, n.id);
        if (!inc.length || !inc.every((x: any) => x.status === 'completed')) continue;
        if (checkNormal && n.kind === 'human') tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=?").run(now, n.id);
        else tx.prepare('UPDATE nodes SET is_ready=1, updated_at=? WHERE id=?').run(now, n.id);
        if (checkEnd) insertTaskEvent(tx, { taskId: task.id, nodeId: n.id, subject: 'task', type: 'task.reconciled', actorKind: 'engine', note: '重启恢复：End 置为就绪，等 L1 收口' });
        changed++;
      }
    }
  });
  return changed;
}

export function agentRuntimeRow(tx: any, globalDb: any, agentId: any) {
  const id = agentId ? String(agentId) : '';
  if (!id) return { id: null, name: null, models: [] as string[], skills: [] as string[] };
  if (id.startsWith('shared:agent:') && globalDb) {
    const gid = id.slice('shared:agent:'.length);
    const row = globalDb.prepare('SELECT id,name,model,models_json FROM global_agents WHERE id=?').get(gid);
    return { id, name: row?.name || null, models: agentModels(row), skills: row ? globalDb.prepare('SELECT skill_key FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key').all(gid).map((r: any) => r.skill_key) : [] };
  }
  const row = tx.prepare('SELECT id,name,model,models_json FROM agents WHERE id=?').get(id);
  let skills = row ? tx.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key').all(id).map((r: any) => r.skill_key) : [];
  let models = agentModels(row);
  if (id.startsWith('clone:agent:') && globalDb) {
    const gid = id.slice('clone:agent:'.length);
    if (!models.length) models = agentModels(globalDb.prepare('SELECT model,models_json FROM global_agents WHERE id=?').get(gid));
    if (!skills.length) skills = globalDb.prepare('SELECT skill_key FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key').all(gid).map((r: any) => r.skill_key);
  }
  return { id: row?.id || id, name: row?.name || null, models, skills };
}

export function effectiveNodeRuntime(tx: any, globalDb: any, taskId: string, nodeRow: any) {
  const task = tx.prepare('SELECT * FROM tasks WHERE id=?').get(String(taskId)) || null;
  const nodeKey = nodeRow?.template_node_key ?? nodeRow?.templateNodeKey ?? nodeRow?.key ?? null;
  const vid = task?.graph_version_id || null;
  const assignment = vid && nodeKey ? tx.prepare('SELECT * FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(vid, nodeKey) : null;
  const graphNode = vid && nodeKey ? tx.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=? AND key=?').get(vid, nodeKey) : null;
  const agentId = assignment?.assignee_kind === 'l1_owner' ? (task?.l1_agent_id || null) : (assignment?.agent_id || nodeRow?.assignee_agent_id || nodeRow?.assigneeAgentId || null);
  const agent = agentRuntimeRow(tx, globalDb, agentId);
  const nSkills = nodeSkills(graphNode || {}), nModels = nodeModels(graphNode || {});
  return { agentId: agent.id, agentName: agent.name, skills: mergeSkills(agent.skills, nSkills), model: nModels[0] || agent.models[0] || null, nodeSkills: nSkills, nodeModels: nModels };
}

export function dispatchForTargets(tx: any, globalDb: any, task: any, targets: any[], { completedNode = null, evidence = '', startNodeId = null, skipRevision = false }: any = {}) {
  const l1Session = l1SessionOf(tx, task.id);
  for (const passed of targets) {
    const target = tx.prepare('SELECT * FROM nodes WHERE id=?').get(passed.id) || passed;
    const isMarker = target.node_role === 'start' || target.node_role === 'end';
    const isHuman = target.kind === 'human' && target.status === 'blocked';
    if (!(target.kind !== 'human' && (target.is_ready === 1 || target.status === 'running')) && !isHuman) continue;
    const causeId = nodeDispatchCause(tx, task.id, target.id);
    const rt = effectiveNodeRuntime(tx, globalDb, task.id, target);
    const payload = { nodeName: target.name, nodeRole: target.node_role, prompt: target.prompt || '', requires: isHuman ? 'human' : (isMarker ? 'L1' : 'L2'), skills: rt.skills, model: rt.model, nodeSkills: rt.nodeSkills, nodeModels: rt.nodeModels };
    if (isHuman || isMarker || !target.assignee_agent_instance_id) {
      if (l1Session) enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: 'L1', type: target.node_role === 'end' ? 'task.nearing-end' : 'node.ready', payload, causeId });
      continue;
    }
    const assigneeSess = sessionIdOfInstance(tx, target.assignee_agent_instance_id);
    if (assigneeSess) {
      const role = target.assignee_agent_instance_id === task.l1_agent_instance_id ? 'L1' : 'L2';
      enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: assigneeSess, targetRole: role, type: 'node.ready', payload: { ...payload, requires: 'self' }, causeId });
      if (l1Session && assigneeSess !== l1Session) enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: 'L1', type: 'node.progress', payload: { nodeName: target.name, note: '下一节点已就绪并已指派' }, causeId });
    } else if (l1Session) {
      const l2Inst = tx.prepare('SELECT runtime_name, display_name FROM agent_instances WHERE id=?').get(target.assignee_agent_instance_id);
      enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: 'L1', type: 'node.ready', causeId, payload: { ...payload, requires: 'L2', ...(l2Inst?.runtime_name ? { spawnName: dshSpawnNameOf(l2Inst.runtime_name), spawnLabel: l2Inst.display_name || undefined } : {}) } });
    }
  }
  if (!skipRevision) {
    recordRevision(tx, completedNode
      ? { taskId: task.id, nodeId: completedNode.id, eventType: 'node.complete', payload: { nodeId: completedNode.id, displayId: completedNode.display_id || '', name: completedNode.name, evidence: String(evidence || '').slice(0, 500) } }
      : { taskId: task.id, nodeId: startNodeId ?? null, eventType: 'task.start', note: '开始推进', payload: {} });
  }
}

function validateCreateTaskInput(wctx: WorkspaceContext, p: any) {
  const graphId = p.graphId, title = String(p.title || '').trim();
  assertCond(graphId && title, 'task/invalid', 'Graph and title are required.');
  assertWorkspaceGraphId(graphId);
  if (!wctx.db.prepare('SELECT 1 FROM graphs WHERE id=?').get(graphId) && wctx.globalDb?.prepare('SELECT 1 FROM global_graphs WHERE id=? AND archived_at IS NULL').get(graphId)) {
    templateGuardError('graph', graphId);
  }
  const version = mustGet(wctx.db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(graphId), 'graph/unpublished', 'Publish a workflow version before creating a task.', 400);
  const description = normalizeDescription(p.description);
  assertCond(description.trim(), 'task/invalid', 'description is required: 它会作为任务正文写进 L1/L2 派工 prompt。');
  return { graph: wctx.db.prepare('SELECT * FROM graphs WHERE id=?').get(graphId), version, title, description, priority: normalizePriority(p.priority), cycle: normalizeCycle(p.cycle), module: normalizeModule(p.module) };
}

const dropReserved = (wanted: Set<string>) => { const r = new Set(fallbackReservedSkillNames()); return [...wanted].filter(n => !r.has(n)); };

export function pendingSkillsForVersion(db: any, globalDb: any, version: any): string[] {
  const l1Id = db.prepare("SELECT id FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(version.default_l1_agent_id)
    ? version.default_l1_agent_id
    : db.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid").get()?.id || null;
  const wanted = new Set<string>();
  const assigns = new Map<string, any>(db.prepare('SELECT * FROM node_assignments WHERE graph_version_id=?').all(version.id).map((a: any) => [a.node_key, a]));
  for (const n of db.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=?').all(version.id)) {
    if (n.kind === 'human') continue;
    const a = assigns.get(n.key);
    for (const s of mergeSkills(agentRuntimeRow(db, globalDb, a?.assignee_kind === 'l1_owner' ? l1Id : (a?.agent_id || null)).skills, nodeSkills(n))) wanted.add(s);
  }
  if (l1Id) for (const s of agentRuntimeRow(db, globalDb, l1Id).skills) wanted.add(s);
  return dropReserved(wanted);
}

export function pendingSkillsForTask(db: any, globalDb: any, taskId: string): string[] {
  const task = db.prepare('SELECT * FROM tasks WHERE id=?').get(String(taskId));
  if (!task) return [];
  const wanted = new Set<string>();
  for (const n of db.prepare('SELECT * FROM nodes WHERE task_id=?').all(task.id)) {
    if (n.kind !== 'human') for (const s of effectiveNodeRuntime(db, globalDb, task.id, n).skills) wanted.add(s);
  }
  for (const s of agentRuntimeRow(db, globalDb, task.l1_agent_id).skills) wanted.add(s);
  return dropReserved(wanted);
}

async function assertSkillsAvailable(hostCtx: any, cwd: string, pending: string[]) {
  if (!pending.length) return;
  const avail = await requireSkillCatalog(hostCtx, '任务不能启动', { cwd });
  const missing = pending.filter(n => !avail.has(n));
  assertCond(!missing.length, 'skills/missing', `任务不能启动：宿主 Skill 清单里找不到以下 Skill：${missing.join('、')}。请先补齐 Skill，或修正节点/Agent 的 Skill 配置。`);
}

export const assertTaskSkillsAvailableDomain = (hostCtx: any, wctx: WorkspaceContext, taskId: string) =>
  assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForTask(wctx.db, wctx.globalDb, taskId));

export function updateTaskFieldsDomain(wctx: WorkspaceContext, actor: any, p: any) {
  const t = getTaskById(wctx.db, actor.taskId);
  if (p.baseRevision !== undefined && Number(p.baseRevision) !== t.revision) {
    throw new PilineError('task/conflict', `Revision conflict: task is at ${t.revision}, baseRevision was ${p.baseRevision}.`, 409);
  }
  const { taskId: _tid, baseRevision: _br, ...rest } = p;
  applyTaskPatchDomain(wctx, t, pickTaskPatch(rest), actor.role);
}

export function createTaskRowDomain(wctx: WorkspaceContext, p: any) {
  const { graph, version, title, description, priority, cycle, module } = validateCreateTaskInput(wctx, p);
  const taskId = randomUUID();
  const created = withImmediateTx(wctx.db, tx => {
    const l1AgentId = tx.prepare("SELECT id FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(version.default_l1_agent_id) ? version.default_l1_agent_id : firstAvailableAgent(tx, 'workspace');
    const seq = tx.prepare('SELECT next_task_seq FROM workspace_meta WHERE id=1').get().next_task_seq;
    tx.prepare('UPDATE workspace_meta SET next_task_seq=?, updated_at=? WHERE id=1').run(seq + 1, Date.now());
    const displayId = `T${String(seq).padStart(3, '0')}`;
    insertRow(tx, 'tasks', { id: taskId, workspace_id: wctx.workspaceId, display_id: displayId, root_session_id: 'piline', graph_id: graph.id, graph_version_id: version.id, title, description, l1_agent_id: l1AgentId, priority, cycle, module });

    const rootSession = `piline:${taskId}`, l1Agent = tx.prepare('SELECT * FROM agents WHERE id=?').get(l1AgentId), l1InstId = randomUUID();
    insertRow(tx, 'agent_instances', { id: l1InstId, workspace_id: wctx.workspaceId, root_session_id: rootSession, task_id: taskId, agent_id: l1AgentId, kind: 'L1', is_task_owner: 1, depth: 1, seq: 0, runtime_name: instanceHandleOf(displayId, instanceRoleToken(l1Agent)), display_name: l1DisplayName(displayId, title), path: 'root', status: 'active' });
    tx.prepare('UPDATE tasks SET l1_agent_instance_id=? WHERE id=?').run(l1InstId, taskId);

    const l2ByAgent = new Map<string, string>();
    const l2Inst = (aid: string) => {
      if (!aid || aid === l1AgentId) return l1InstId;
      if (l2ByAgent.has(aid)) return l2ByAgent.get(aid)!;
      const a = tx.prepare('SELECT * FROM agents WHERE id=?').get(aid);
      if (a?.kind !== 'agent') return l1InstId;
      const id = randomUUID(), handle = instanceHandleOf(displayId, instanceRoleToken(a));
      insertRow(tx, 'agent_instances', { id, workspace_id: wctx.workspaceId, root_session_id: rootSession, task_id: taskId, agent_id: aid, parent_agent_instance_id: l1InstId, kind: 'L2', is_task_owner: 0, depth: 2, seq: 1, runtime_name: handle, display_name: a.display_name || a.name, path: `root/${handle}`, status: 'active' });
      l2ByAgent.set(aid, id);
      return id;
    };

    const assign = new Map<string, any>(tx.prepare('SELECT * FROM node_assignments WHERE graph_version_id=?').all(version.id).map((a: any) => [a.node_key, a]));
    const ids = new Map<string, string>();
    let normal = 0;
    for (const n of tx.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(version.id)) {
      const id = randomUUID();
      ids.set(n.key, id);
      const a = assign.get(n.key);
      assertCond(n.node_role !== 'normal' || a, 'graph/assignment', `Node ${n.key} has no assignment.`);
      const aid = n.node_role === 'normal' ? (a.assignee_kind === 'l1_owner' ? l1AgentId : a.agent_id) : null;
      insertRow(tx, 'nodes', { id, task_id: taskId, display_id: n.node_role === 'start' ? 'S' : n.node_role === 'end' ? 'E' : String(++normal), template_node_key: n.key, name: n.name, kind: n.kind, node_role: n.node_role, status: 'not_started', is_ready: 0, assignee_agent_id: aid, assignee_agent_instance_id: aid ? l2Inst(aid) : null, prompt: n.prompt, skills_json: n.skills_json || '[]', layout_x: n.layout_x, layout_y: n.layout_y });
    }
    for (const e of tx.prepare('SELECT * FROM graph_edges WHERE graph_version_id=?').all(version.id)) {
      insertRow(tx, 'node_edges', { id: randomUUID(), task_id: taskId, from_node_id: ids.get(e.from_key), to_node_id: ids.get(e.to_key), kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label });
    }
    insertTaskEvent(tx, { taskId, type: 'task.create', note: `从 ${graph.name} 创建` });
    return tx.prepare('SELECT * FROM tasks WHERE id=?').get(taskId);
  });
  const dir = ensureTaskDir(wctx.workspace.path, created);
  wctx.db.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(dir, taskId);
  return { ...created, temp_dir: dir };
}

export function resolveContinuableProvider(runtime: any): string | null {
  const sub = runtime?.subagents;
  if (!sub) return null;
  for (const name of [runtime.continuableProvider, 'spawn', 'local', 'default', 'anthropic'].filter(Boolean)) {
    try { if (sub.getProvider?.(name)?.prepareContinuable) { runtime.continuableProvider = name; return name; } } catch {}
  }
  return null;
}

export async function runTaskDomain(hostCtx: any, wctx: WorkspaceContext, runtime: any, p: any = {}, callerAgent: any = null, signal: any = null) {
  let task: any;
  if (p.taskId) {
    task = getTaskById(wctx.db, p.taskId);
    await assertTaskSkillsAvailableDomain(hostCtx, wctx, task.id);
  } else {
    const validated = validateCreateTaskInput(wctx, p);
    await assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForVersion(wctx.db, wctx.globalDb, validated.version));
    task = createTaskRowDomain(wctx, p);
  }
  const l0Sid = callerAgent?.id || wctx.sessionId || null;
  if (l0Sid) withImmediateTx(wctx.db, tx => upsertSessionBinding(tx, wctx.workspaceId, { taskId: task.id, role: 'L0', sessionId: l0Sid }));
  startTaskDomain(wctx, task.id);
  task = getTaskById(wctx.db, task.id);

  const l1Inst = task.l1_agent_instance_id ? wctx.db.prepare('SELECT * FROM agent_instances WHERE id=?').get(task.l1_agent_instance_id) : null;
  const result: any = { taskId: task.id, displayId: padDisplayId(task.display_id), tempDir: task.temp_dir, l1SessionId: null, provider: null, l1Pending: false };
  const sub = runtime?.subagents;
  if (!callerAgent || !sub?.startActivation) return { ...result, l1Pending: true, reason: '没有可用的 live 调用者或 subagent 服务，Task 已创建并启动，L1 待绑定' };
  const provider = resolveContinuableProvider(runtime);
  if (!provider) return { ...result, l1Pending: true, reason: '未发现支持 continuable child 的 subagent provider，L1 未启动（待证项）' };

  const l1Agent = wctx.db.prepare('SELECT * FROM agents WHERE id=?').get(task.l1_agent_id);
  const candModel = agentModels(l1Agent)[0] || null;
  const l1Model = candModel && isProviderModel(candModel) ? candModel : null;
  const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(l1Agent), task, dir: task.temp_dir, role: 'L1', agentName: l1Agent?.display_name || l1Agent?.name || 'L1', extraLines: l1ProtocolLines() });
  withImmediateTx(wctx.db, tx => recordRevision(tx, { taskId: task.id, eventType: 'task.l1-start-prompt', payload: { prompt: promptText } }));

  let activation: any;
  try {
    activation = await sub.startActivation({
      provider, label: l1Inst?.display_name || `piline ${task.display_id}`,
      name: dshSpawnNameOf(l1Inst?.runtime_name || instanceHandleOf(task.display_id, 'aud')),
      prompt: [{ type: 'text', text: promptText }], parent: callerAgent,
      signal: signal || runtime?.signal || AbortSignal.timeout(30000), delivery: 'parent', cwd: wctx.workspace.path,
      ...(l1Model && sub.getProvider?.(provider)?.capabilities?.agentOptions === true ? { agentOptions: { model: l1Model } } : {}),
    });
  } catch (e: any) { return { ...result, l1Pending: true, reason: `L1 subagent 启动失败：${String(e?.message || e).slice(0, 300)}` }; }

  result.l1SessionId = String(activation.childId);
  result.provider = provider;
  withImmediateTx(wctx.db, tx => {
    upsertSessionBinding(tx, wctx.workspaceId, { taskId: task.id, role: 'L1', sessionId: result.l1SessionId, parentSessionId: callerAgent.id, agentId: task.l1_agent_id, agentInstanceId: task.l1_agent_instance_id });
    tx.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=? AND session_id IS NULL").run(result.l1SessionId, task.l1_agent_instance_id);
    dispatchForTargets(tx, wctx.globalDb, task, tx.prepare("SELECT * FROM nodes WHERE task_id=? AND is_ready=1 AND status='not_started'").all(task.id), { completedNode: null });
  });
  return result;
}

const closeRun = (tx: any, runId: string | undefined, status: string, result: any, now = Date.now()) => {
  if (runId) tx.prepare('UPDATE node_runs SET status=?, ended_at=?, result_json=? WHERE id=?').run(status, now, JSON.stringify(result), runId);
};

export function startTaskDomain(wctx: WorkspaceContext, taskId: string) {
  const t = getTaskById(wctx.db, taskId), now = Date.now();
  withImmediateTx(wctx.db, tx => {
    if (t.status === 'not_started') tx.prepare("UPDATE tasks SET status='running', updated_at=? WHERE id=?").run(now, t.id);
    const start = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(t.id);
    if (start && start.status !== 'completed') tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, start.id);
    dispatchForTargets(tx, wctx.globalDb, { ...t, status: 'running' }, start ? [tx.prepare('SELECT * FROM nodes WHERE id=?').get(start.id)] : [], { completedNode: null, startNodeId: start?.id });
  });
}

export function completeTaskDomain(wctx: WorkspaceContext, p: any) {
  const t = getTaskById(wctx.db, p.taskId);
  const n = mustGet(wctx.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(p.nodeId, p.taskId), 'node/not-found', 'Task or node not found.');
  const now = Date.now();
  withImmediateTx(wctx.db, tx => {
    tx.prepare("UPDATE nodes SET status='completed', is_ready=0, blocked_reason=NULL, updated_at=? WHERE id=?").run(now, n.id);
    tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(n.id);
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.complete', from: n.status, to: 'completed', payload: { nodeId: n.id, displayId: n.display_id || '', name: n.name, evidence: String(p.evidence || '').slice(0, 500) }, actorSession: p.actorSession ?? null, actorKind: p.actorKind ?? null });
    const advanced: any[] = [];
    for (const target of tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(t.id, n.id)) {
      if (!tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(t.id, target.id).every((x: any) => x.status === 'completed')) continue;
      advanced.push(target);
      tx.prepare(target.kind === 'human' ? "UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'" : "UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, target.id);
    }
    const fresh = tx.prepare('SELECT * FROM tasks WHERE id=?').get(t.id);
    if (n.node_role === 'end') {
      tx.prepare("UPDATE tasks SET status='completed', outcome=?, completed_end_node_id=?, closed_at=?, updated_at=? WHERE id=?").run(n.outcome || 'success', n.id, now, now, t.id);
      tx.prepare("UPDATE agent_instances SET status='closed', closed_at=? WHERE task_id=? AND status='active'").run(now, t.id);
      insertTaskEvent(tx, { taskId: t.id, nodeId: n.id, type: 'task.complete', note: '收尾节点由任务负责人完成' });
      dispatchForTargets(tx, wctx.globalDb, fresh, [], { completedNode: n, evidence: p.evidence || '', skipRevision: true });
    } else {
      dispatchForTargets(tx, wctx.globalDb, fresh, advanced, { completedNode: n, evidence: p.evidence || '', skipRevision: true });
      tx.prepare('UPDATE tasks SET updated_at=? WHERE id=?').run(now, t.id);
    }
  });
}

export function terminateTaskDomain(wctx: WorkspaceContext, runtime: any, p: any) {
  const t = getTaskById(wctx.db, p.taskId), actorSession = p.actorSession || wctx.sessionId || null, actorKind = p.actorKind || null;
  const wasOpen = !['completed', 'terminated'].includes(t.status), now = Date.now();
  let sessionsToStop: string[] = [];
  withImmediateTx(wctx.db, tx => {
    tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', status_reason=NULL, closed_at=?, updated_at=? WHERE id=?").run(now, now, t.id);
    tx.prepare("UPDATE nodes SET is_ready=0 WHERE task_id=? AND status NOT IN ('completed')").run(t.id);
    tx.prepare("UPDATE nodes SET status='not_started', blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(t.id);
    tx.prepare('DELETE FROM node_leases WHERE node_id IN (SELECT id FROM nodes WHERE task_id=?)').run(t.id);
    const live = tx.prepare("SELECT id,kind,session_id FROM agent_instances WHERE task_id=? AND status='active' AND session_id IS NOT NULL").all(t.id);
    sessionsToStop = live.map((i: any) => String(i.session_id)).filter(Boolean);
    tx.prepare("UPDATE agent_instances SET status='closed' WHERE task_id=? AND status='active'").run(t.id);
    tx.prepare("UPDATE dispatches SET state='dead', last_error='task terminated', updated_at=? WHERE task_id=? AND state='pending'").run(now, t.id);
    recordRevision(tx, { taskId: t.id, eventType: 'task.terminate', note: '手动终止', payload: {}, actorSession, actorKind });
    if (wasOpen) for (const inst of live) enqueueDispatch(tx, { taskId: t.id, targetSessionId: inst.session_id, targetRole: inst.kind === 'L1' ? 'L1' : 'L2', type: 'task.terminated', payload: { taskTitle: t.title, terminatedBy: actorKind === 'human' ? 'user' : (actorKind || 'engine') }, actorSession });
  });
  const interrupt = runtime?.subagents?.interrupt;
  if (interrupt) for (const sid of sessionsToStop) try { interrupt(sid, { kind: 'user' }); } catch {}
}

export function applyTaskPatchDomain(wctx: WorkspaceContext, task: any, patch: any, by: string) {
  const keys = Object.keys(patch);
  assertCond(keys.length, 'task/noop', 'No editable fields supplied.');
  withImmediateTx(wctx.db, tx => {
    tx.prepare(`UPDATE tasks SET ${keys.map(k => `${k}=?`).join(', ')}, updated_at=? WHERE id=?`).run(...keys.map(k => patch[k]), Date.now(), task.id);
    recordRevision(tx, { taskId: task.id, eventType: 'task.update', note: `${by} 修改：${keys.join(', ')}`, payload: { by, fields: keys } });
  });
}

function mutateTaskState(wctx: WorkspaceContext, taskId: string, eventType: string, note: string, fn: (tx: any, t: any, now: number) => void) {
  const t = getTaskById(wctx.db, taskId);
  withImmediateTx(wctx.db, tx => {
    fn(tx, t, Date.now());
    recordRevision(tx, { taskId: t.id, eventType, note, payload: {} });
  });
}

export const archiveTaskDomain = (wctx: WorkspaceContext, taskId: string) =>
  mutateTaskState(wctx, taskId, 'task.archive', '归档（软删，不物理删除）', (tx, t, now) => {
    tx.prepare("UPDATE tasks SET archived_at=?, status='terminated', outcome=COALESCE(outcome,'cancel'), closed_at=COALESCE(closed_at,?), updated_at=? WHERE id=?").run(now, now, now, t.id);
    tx.prepare("UPDATE dispatches SET state='dead', last_error='task archived', updated_at=? WHERE task_id=? AND state='pending'").run(now, t.id);
  });
export const pauseTaskDomain = (wctx: WorkspaceContext, taskId: string) =>
  mutateTaskState(wctx, taskId, 'task.pause', '暂停', (tx, t, now) => tx.prepare("UPDATE tasks SET status='blocked', status_reason='paused', updated_at=? WHERE id=? AND status IN ('not_started','running')").run(now, t.id));
export const resumeTaskDomain = (wctx: WorkspaceContext, taskId: string) =>
  mutateTaskState(wctx, taskId, 'task.resume', '恢复', (tx, t, now) => tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=? WHERE id=? AND status='blocked' AND status_reason='paused'").run(now, t.id));

export function applyReworkDomain(wctx: WorkspaceContext, { taskId, targetNodeId, fromNodeId = null, reason = '', by = '', actorSession = null, actorKind = null, failedRunId = null }: any) {
  const n = mustGet(wctx.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(targetNodeId, taskId), 'node/not-found', 'Target node not found.');
  const edge = mustGet(
    fromNodeId
      ? wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId, n.id)
      : wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, n.id),
    'rework/edge', 'Node has no incoming rework edge.', 409,
  );
  assertCond(edge.current_iterations < edge.max_iterations, 'rework/limit', 'Rework iteration limit reached.', 409);
  const now = Date.now();
  withImmediateTx(wctx.db, tx => {
    if (failedRunId) {
      closeRun(tx, failedRunId, 'failed', { verdict: 'reject', reason: String(reason).slice(0, 2000), by: String(by || '') }, now);
      if (fromNodeId) { tx.prepare("UPDATE nodes SET status='not_started', is_ready=0, blocked_reason=NULL, updated_at=? WHERE id=?").run(now, fromNodeId); tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(fromNodeId); }
    }
    tx.prepare("UPDATE nodes SET status='not_started', is_ready=1, blocked_reason=NULL, updated_at=? WHERE id=?").run(now, n.id);
    tx.prepare("UPDATE tasks SET status='running', outcome=NULL, closed_at=NULL, updated_at=? WHERE id=? AND status='completed'").run(now, taskId);
    tx.prepare("UPDATE agent_instances SET status='active', closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
    tx.prepare('UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?').run(edge.id);
    recordRevision(tx, { taskId, nodeId: n.id, eventType: 'task.rework', from: 'completed', to: 'ready', note: `返工到 ${n.name}${reason ? `：${String(reason).slice(0, 200)}` : ''}`, payload: { nodeId: n.id, name: n.name, reason: String(reason).slice(0, 300) }, actorSession, actorKind });
    const causeId = nodeDispatchCause(tx, taskId, n.id), l1 = l1SessionOf(tx, taskId);
    if (l1) enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: l1, targetRole: 'L1', type: 'node.rework', causeId, payload: { reason: String(reason).slice(0, 500), targetNodeName: n.name, by: String(by || '') }, actorSession });
    const sess = sessionIdOfInstance(tx, n.assignee_agent_instance_id);
    if (sess) {
      const isL1 = n.assignee_agent_instance_id === tx.prepare('SELECT l1_agent_instance_id FROM tasks WHERE id=?').get(taskId)?.l1_agent_instance_id;
      enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: sess, targetRole: isL1 ? 'L1' : 'L2', type: 'node.ready', causeId, payload: { nodeName: n.name, requires: 'self', rework: true } });
    }
  });
  reconcileTasks(wctx.db);
}

export function applyHumanGateDomain(wctx: WorkspaceContext, runtime: any, p: any) {
  const verdict = String(p.verdict || '').trim();
  assertCond(['approve', 'rework', 'abort'].includes(verdict), 'gate/verdict', 'verdict must be approve | rework | abort.');
  getTaskById(wctx.db, p.taskId);
  const actorSession = p.sessionId || p.actorSession || wctx.sessionId || null;
  if (verdict === 'approve') return completeTaskDomain(wctx, { taskId: p.taskId, nodeId: p.nodeId, evidence: p.note || 'human gate approved', actorSession, actorKind: 'human' });
  if (verdict === 'abort') return terminateTaskDomain(wctx, runtime, { taskId: p.taskId, actorSession, actorKind: 'human' });
  const n = mustGet(wctx.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(p.nodeId, p.taskId), 'node/not-found', 'Node not found.');
  const outgoing = wctx.db.prepare("SELECT to_node_id FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='rework' ORDER BY id").all(p.taskId, n.id);
  let targetNodeId: string | null = null;
  if (outgoing.length) {
    const wanted = p.targetNodeId ? String(p.targetNodeId) : null;
    assertCond(!wanted || outgoing.some((r: any) => r.to_node_id === wanted), 'gate/rework-target', '指定的打回目标不是本节点的返工边终点。');
    targetNodeId = wanted || outgoing[0].to_node_id;
  } else {
    const hit = wctx.db.prepare("SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'").all(p.taskId, n.id)
      .find((r: any) => wctx.db.prepare("SELECT 1 FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(p.taskId, r.from_node_id));
    targetNodeId = hit?.from_node_id || null;
  }
  assertCond(targetNodeId, 'gate/rework', '工作流没有指向上游节点的 rework 边，无法打回；请改用通过或终止。', 409);
  applyReworkDomain(wctx, { taskId: p.taskId, targetNodeId, fromNodeId: n.id, reason: String(p.note || p.reason || '人工打回').slice(0, 500), by: actorSession || 'human', actorSession, actorKind: 'human' });
}

function requireOpenTaskNode(db: any, actor: any, nodeId: string) {
  const t = getTaskById(db, actor.taskId);
  assertCond(!['completed', 'terminated'].includes(t.status), 'task/closed', 'Task is already closed.', 409);
  return { t, n: mustGet(db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(nodeId, actor.taskId), 'node/not-found', 'Node not found.') };
}

export function claimNodeDomain(wctx: WorkspaceContext, actor: any, p: any) {
  assertCond(actor.agentId, 'actor/no-agent', '本会话绑定没有 Agent 身份，不能领取节点；请由 L1 通过 piline_agent_bind 绑定 Agent（传 agentId 或 nodeId 自动推导）后再领取。', 403);
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId);
  assertCond(n.node_role === 'normal' || actor.role === 'L1', 'node/not-claimable', '开始/结束节点只能由任务负责人（L1）领取。', 409);
  if (actor.role === 'L1' && n.assignee_agent_id && n.template_node_key) {
    const a = wctx.db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(t.graph_version_id, n.template_node_key);
    assertCond(!(a?.assignee_kind === 'agent' && n.assignee_agent_id !== t.l1_agent_id), 'node/for-l2', '[node/for-l2] 该 Node 指派给了具体 Agent（L2）；请派生 L2 并由其领取（piline_agent_bind 后由 L2 调用 piline_node_claim）。', 409);
  }
  assertCond(n.kind !== 'human', 'node/human-gate', 'Human nodes are confirmed by the user, not claimed by agents.', 403);
  assertCond(n.status !== 'completed', 'node/done', 'Node is already completed.', 409);
  assertCond(n.is_ready || n.status === 'running', 'node/not-ready', 'Node is not ready (dependencies pending).', 409);
  assertCond(!(actor.role === 'L2' && actor.nodeId && actor.nodeId !== n.id), 'actor/node', 'L2 can only claim its bound node.', 403);

  const dir = t.temp_dir || ensureTaskDir(wctx.workspace.path, t), now = Date.now(), leaseMs = Number(p.leaseMs) > 0 ? Number(p.leaseMs) : 1_800_000;
  withImmediateTx(wctx.db, tx => {
    const lease = tx.prepare('SELECT * FROM node_leases WHERE node_id=?').get(n.id);
    assertCond(!(lease && lease.session_id !== actor.sessionId && lease.expires_at > now), 'node/lease-held', `Node is leased by another session until ${lease ? new Date(lease.expires_at).toISOString() : ''}.`, 409);
    if (lease) tx.prepare('DELETE FROM node_leases WHERE id=?').run(lease.id);
    insertRow(tx, 'node_leases', { id: randomUUID(), task_id: t.id, node_id: n.id, session_id: actor.sessionId, acquired_at: now, expires_at: now + leaseMs });
    tx.prepare("UPDATE nodes SET status='running', is_ready=0, updated_at=? WHERE id=?").run(now, n.id);
    tx.prepare("UPDATE agent_sessions SET node_id=?, status='active', updated_at=? WHERE session_id=?").run(n.id, now, actor.sessionId);
    const lastRun = tx.prepare('SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1').get(n.id);
    const iteration = (lastRun?.iteration || 0) + 1;
    if (lastRun?.status === 'running') tx.prepare("UPDATE node_runs SET status='aborted', ended_at=? WHERE id=?").run(now, lastRun.id);
    const rt = effectiveNodeRuntime(tx, wctx.globalDb, t.id, n);
    const claimAgent = actor.agentId ? tx.prepare('SELECT * FROM agents WHERE id=?').get(actor.agentId) : null;
    insertRow(tx, 'node_runs', { id: randomUUID(), node_id: n.id, agent_instance_id: actor.agentInstanceId || null, iteration, status: 'running', started_at: now, prompt_snapshot: layeredPrompt({ projectPrompt: projectPromptOfDb(tx), agentPrompt: agentBasePrompt(claimAgent), task: t, dir, role: actor.role, agentName: rt.agentName || 'Agent', extraLines: l2HandoffLines(n) }), skills_snapshot: JSON.stringify(rt.skills) });
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.claim', to: 'running', note: `${actor.role} 领取租约（第 ${iteration} 次尝试）`, payload: { nodeId: n.id, displayId: n.display_id, by: actor.role, iteration }, actorSession: actor.sessionId, actorKind: 'agent' });
  });
  const node = wctx.db.prepare('SELECT * FROM nodes WHERE id=?').get(n.id);
  return { node: { ...node, statusLabel: statusOf(node.status) }, lease: { expiresAt: now + leaseMs }, by: actor.role };
}

export function completeNodeDomain(wctx: WorkspaceContext, actor: any, p: any) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId);
  assertCond(n.status !== 'completed', 'node/done', 'Node is already completed.', 409);
  assertCond(n.kind !== 'human', 'node/human-gate', '人工 Node 只能由用户通过 UI 确认；Agent 调用一律拒绝。', 403);
  const evidence = String(p.evidence || '').trim();
  assertCond(evidence, 'node/evidence', 'evidence is required to complete a node.');
  const lease = wctx.db.prepare('SELECT * FROM node_leases WHERE node_id=?').get(n.id);
  assertCond(lease && lease.session_id === actor.sessionId && lease.expires_at > Date.now(), 'node/lease', 'Claim the node first (piline_node_claim); the lease must be held by the caller.', 409);
  const verdict = String(p.verdict || 'pass').trim() || 'pass';
  assertCond(['pass', 'reject'].includes(verdict), 'node/verdict', 'verdict must be pass | reject.');
  const run = wctx.db.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id);
  const by = String(actor.agentInstanceId || actor.sessionId || ''), now = Date.now(), serverTime = new Date().toISOString();

  if (verdict === 'reject') {
    const reason = String(p.reason || '').trim(), targetKey = String(p.targetNodeKey || '').trim();
    assertCond(reason, 'node/reject-reason', 'reject requires a reason.');
    assertCond(targetKey, 'node/reject-target', 'reject requires targetNodeKey.');
    const target = mustGet(wctx.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(actor.taskId, targetKey), 'node/not-found', `Target node ${targetKey} not found in this task.`);
    const edge = wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(actor.taskId, n.id, target.id);
    if (edge && edge.current_iterations + 1 > edge.max_iterations) {
      withImmediateTx(wctx.db, tx => {
        closeRun(tx, run?.id, 'failed', { verdict: 'reject', reason: reason.slice(0, 2000), by }, now);
        tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='failed', updated_at=? WHERE id=?").run(now, n.id);
        tx.prepare("UPDATE tasks SET status='blocked', status_reason='rework-limit', updated_at=? WHERE id=?").run(now, t.id);
        recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.reject', from: n.status, to: 'blocked', note: `打回超限（${edge.max_iterations} 次）：Task blocked`, payload: { displayId: n.display_id, reason: reason.slice(0, 300), limit: edge.max_iterations }, actorSession: actor.sessionId, actorKind: 'agent' });
        insertTaskNotice(tx, { taskId: t.id, nodeId: n.id, actorSessionId: 'engine', kind: 'escalate', level: 'warn', title: `打回超限（${edge.max_iterations} 次）：${n.name} 已阻塞，拒绝原因：${reason.slice(0, 200)}` });
      });
      return { rejected: true, blocked: true, reason, state: loadScopedTaskState(wctx.db, t.id, serverTime) };
    }
    applyReworkDomain(wctx, { taskId: actor.taskId, targetNodeId: target.id, fromNodeId: n.id, reason, by, actorSession: actor.sessionId, actorKind: 'agent', failedRunId: run?.id || null });
    return { rejected: true, targetNodeId: target.id, reason, state: loadScopedTaskState(wctx.db, t.id, serverTime) };
  }

  if (n.kind === 'collab') {
    withImmediateTx(wctx.db, tx => {
      closeRun(tx, run?.id, 'completed', { verdict: 'pass', evidence: evidence.slice(0, 2000), pendingHuman: true, by }, now);
      tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=?").run(now, n.id);
      tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(n.id);
      const rev = recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.collab-wait', from: n.status, to: 'blocked', note: '人机节点交付，等人工确认', payload: { nodeId: n.id, displayId: n.display_id, evidence: evidence.slice(0, 300) }, actorSession: actor.sessionId, actorKind: 'agent' });
      insertTaskNotice(tx, { taskId: t.id, nodeId: n.id, actorSessionId: 'engine', kind: 'escalate', level: 'warn', title: `人机节点「${n.name}」已交付，等你确认：界面点选，或在对话里说一声` });
      const gate = l1SessionOf(tx, t.id);
      if (gate) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: gate, targetRole: 'L1', type: 'node.human-gate', causeId: `collab:${run?.id || rev}`, payload: { nodeName: n.name, nodeKind: 'collab', reworkTargets: listReworkTargets(tx, t.id, n.id) } });
    });
    return { pendingHuman: true, nodeId: n.id, evidenceBytes: evidence.length, state: loadScopedTaskState(wctx.db, t.id, serverTime) };
  }

  closeRun(wctx.db, run?.id, 'completed', { verdict: 'pass', evidence: evidence.slice(0, 2000), by }, now);
  completeTaskDomain(wctx, { taskId: actor.taskId, nodeId: n.id, evidence, actorSession: actor.sessionId, actorKind: 'agent' });
  return { done: true, nodeId: n.id, evidenceBytes: evidence.length, state: loadScopedTaskState(wctx.db, t.id, serverTime) };
}

export function blockNodeDomain(wctx: WorkspaceContext, actor: any, p: any) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId);
  const reason = String(p.reason || '').trim();
  assertCond(['external', 'failed'].includes(reason), 'node/block-reason', 'reason must be external | failed; human gates belong to the user.');
  assertCond(n.kind !== 'human', 'node/human-gate', 'Human gates cannot be blocked by agents.', 403);
  withImmediateTx(wctx.db, tx => {
    tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason=?, updated_at=? WHERE id=?").run(reason, Date.now(), n.id);
    tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(n.id);
    const rev = recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.block', from: n.status, to: 'blocked', note: reason, payload: { nodeId: n.id, displayId: n.display_id, reason, note: String(p.note || '').slice(0, 300) }, actorSession: actor.sessionId, actorKind: 'agent' });
    const l1 = l1SessionOf(tx, t.id);
    if (l1) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: l1, targetRole: 'L1', type: 'node.blocked', causeId: `rev:${rev}`, payload: { nodeName: n.name, reason } });
  });
  return loadScopedTaskState(wctx.db, t.id, new Date().toISOString());
}

export function getTaskForAgentDomain(wctx: WorkspaceContext, actor: any, p: any = {}) {
  const t = getTaskById(wctx.db, actor.taskId), nodeId = p?.nodeId ? String(p.nodeId).trim() : '';
  const nodes = wctx.db.prepare(`SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ${nodeId ? 'AND n.id=?' : ''} ORDER BY n.display_id`).all(...(nodeId ? [t.id, nodeId] : [t.id]));
  return {
    task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, module: t.module, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
    nodes: nodes.map((n: any) => ({ id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName })),
    artifacts: wctx.db.prepare('SELECT id,kind,title,created_at FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10').all(t.id),
    boundRole: actor.role, sessionId: actor.sessionId,
  };
}

export function taskNoteGetDomain(wctx: WorkspaceContext, p: any = {}) {
  const row = mustGet(wctx.db.prepare('SELECT id,note FROM tasks WHERE id=?').get(String(p.taskId || '').trim()), 'task.note/not-found', '任务不存在。');
  return { taskId: row.id, note: parseTaskNote(row.note) };
}

export function taskNoteSetDomain(wctx: WorkspaceContext, p: any = {}) {
  const taskId = String(p.taskId || '').trim(), patch = p.patch;
  assertCond(patch && typeof patch === 'object' && !Array.isArray(patch), 'task.note/invalid', 'patch 必须是单层对象（key → 字符串或 null）。');
  const entries = Object.entries(patch);
  assertCond(entries.length <= 200, 'task.note/invalid', `一次最多写入 200 个键（收到 ${entries.length}）。`);
  for (const [k, v] of entries) {
    assertCond(/^[A-Za-z0-9_.-]{1,64}$/.test(k), 'task.note/invalid', `笔记键「${k}」不合法：长度 1–64 且只允许字母、数字、点、下划线、连字符。`);
    assertCond(v === null || typeof v === 'string', 'task.note/invalid', `笔记键「${k}」的值必须是字符串或 null（删除）。`);
    assertCond(typeof v !== 'string' || Buffer.byteLength(v, 'utf8') <= 4096, 'task.note/invalid', `笔记键「${k}」的值超过 4KB 上限（${typeof v === 'string' ? Buffer.byteLength(v, 'utf8') : 0} 字节）。`);
  }
  const row = mustGet(wctx.db.prepare('SELECT id,note FROM tasks WHERE id=?').get(taskId), 'task.note/not-found', '任务不存在。');
  const next: any = { ...parseTaskNote(row.note) };
  for (const [k, v] of entries) { if (v === null) delete next[k]; else next[k] = v; }
  const total = Buffer.byteLength(JSON.stringify(next), 'utf8');
  assertCond(total <= 32768, 'task.note/too-large', `任务笔记总量超过 32KB 上限（${total} 字节），请精简或改用文件。`);
  assertCond(Object.keys(next).length <= 200, 'task.note/too-many', '任务笔记最多 200 个键。');
  withImmediateTx(wctx.db, tx => tx.prepare('UPDATE tasks SET note=?, updated_at=? WHERE id=?').run(JSON.stringify(next), Date.now(), taskId));
  return { taskId, note: next };
}

export function agentNoteDomain(wctx: WorkspaceContext, actor: any, args: any = {}) {
  const action = String(args.action || 'get');
  if (action === 'get') return taskNoteGetDomain(wctx, { taskId: actor.taskId });
  if (action === 'set') {
    const patch = args.patch && typeof args.patch === 'object' && !Array.isArray(args.patch) ? args.patch : {};
    assertCond(Object.keys(patch).length > 0, 'note/patch', 'patch 不能为空：请给出 {key: value} 或 {key: null}（删键）。');
    return taskNoteSetDomain(wctx, { taskId: actor.taskId, patch });
  }
  if (action === 'delete') {
    const keys = Array.isArray(args.keys) ? args.keys.map(String) : [];
    assertCond(keys.length > 0, 'note/keys', 'delete 需要 keys 数组。');
    const patch: Record<string, null> = {};
    for (const k of keys) patch[k] = null;
    return taskNoteSetDomain(wctx, { taskId: actor.taskId, patch });
  }
  throw new PilineError('note/action', `action 只支持 get / set / delete（收到 ${action}）。`, 400);
}

export function putArtifactDomain(wctx: WorkspaceContext, actor: any, p: any) {
  const t = getTaskById(wctx.db, actor.taskId), value = String(p.value ?? '');
  assertCond(value, 'artifact/value', 'value is required.');
  return { id: insertArtifact(wctx.db, { taskId: t.id, nodeId: p.nodeId || null, kind: p.kind || 'evidence', title: p.title || '', value, agentInstanceId: actor.agentInstanceId || null }), taskId: t.id };
}

export const listArtifactsDomain = (wctx: WorkspaceContext, actor: any, p: any = {}) =>
  wctx.db.prepare('SELECT id,node_id nodeId,kind,title,value,created_at createdAt FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT ?').all(actor.taskId, Math.min(Number(p.limit) > 0 ? Number(p.limit) : 50, 200));

export function taskDirForDomain(wctx: WorkspaceContext, actor: any) {
  const t = getTaskById(wctx.db, actor.taskId);
  let dir = t.temp_dir, created = false;
  if (!dir) { dir = ensureTaskDir(wctx.workspace.path, t); wctx.db.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(dir, t.id); created = true; }
  return { taskId: t.id, dir, prompt: taskTempPrompt(t, dir, actor.role, ''), created };
}
