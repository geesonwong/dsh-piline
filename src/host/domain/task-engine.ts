// Task & Node execution engine + task-dir/validation/prompt helpers.
import { randomBytes, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { PilineError, assertCond, mustGet } from '../core/errors.js';
import { insertRow, withImmediateTx } from '../core/db.js';
import { sessionKeyOf } from '../repo/design-repo.js';
import { ensureWorkspaceDataDir } from '../core/paths.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch, recordRevision } from '../repo/dispatch-repo.js';
import { DEFAULT_TASK_COLUMNS as SHARED_DEF_COLS, TASK_COLUMN_IDS as SHARED_COL_IDS, TASK_REQUIRED_COLUMNS as SHARED_REQ_COLS } from '../../shared/contracts.js';
import { isProviderModel, mergeSkills, nodeSkills, splitProviderModel } from '../../shared/wf-validate.js';
import { deriveNodeDisplayStatus, isTaskPaused } from '../../shared/status.js';
import { getTaskById, insertArtifact, listReworkTargets, loadScopedTaskState, padDisplayId, parseTaskNote, statusOf } from '../repo/task-repo.js';
import { insertTaskEvent, insertTaskNotice, l1SessionOf, sessionIdOfInstance, upsertSessionBinding } from '../repo/collab-repo.js';
import { archiveTopLevelSession, canOpenTopLevelL1, cancelTopLevelSession, isTopLevelL1, openL1TopLevelSession } from './l1-session.js';
import { assertWorkspaceGraphId, dshSpawnNameOf, firstAvailableAgent, instanceHandleOf, instanceRoleToken, l1DisplayName, templateGuardError } from './agent.js';
import { agentBasePrompt, fallbackReservedSkillNames, projectPromptOfDb, requireSkillCatalog } from './skills-config.js';

export { padDisplayId };
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const PRIORITIES: Record<number, string> = { 0: 'P0', 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4' };
export const TASK_COLUMN_IDS: string[] = [...SHARED_COL_IDS], TASK_REQUIRED_COLUMNS: string[] = [...SHARED_REQ_COLS], DEFAULT_TASK_COLUMNS: string[] = [...SHARED_DEF_COLS];
export const TASK_EDITABLE_FIELDS = new Set(['title', 'description', 'priority', 'cycle', 'module']);
export const PROMPT_LAYER_PROJECT_TITLE = '## 项目提示词', PROMPT_LAYER_AGENT_TITLE = '## Agent 提示词';
export const PROMPT_LAYER_MISSION_TITLE = '## 任务说明与环节协议', PROMPT_LAYER_NODE_TITLE = '## 环节提示词';

const withSep = (p: string) => (p.endsWith(sep) ? p : p + sep);
export const randomTaskToken = (len = 8) => Array.from(randomBytes(len) as Uint8Array, (b: number) => ALPHABET[b % ALPHABET.length]).join('');
export function taskDirRoot(ws: string): string { if (typeof ws !== 'string' || !ws.trim()) throw new Error('workspaceRoot is required'); return join(resolve(ws), '.piline', 'tasks'); }
export function ensureTaskDirIgnored(ws: string): string {
  ensureWorkspaceDataDir(ws);
  const root = taskDirRoot(ws), gi = join(resolve(ws), '.gitignore');
  mkdirSync(root, { recursive: true });
  if (!existsSync(join(root, '.gitignore'))) writeFileSync(join(root, '.gitignore'), '*\n!.gitignore\n');
  try {
    const raw = existsSync(gi) ? readFileSync(gi, 'utf8') : '', lines = new Set((raw ? raw.split(/\r?\n/) : []).map((l: string) => l.trim()));
    const missing = ['.piline/db/', '.piline/tasks/'].filter(e => !lines.has(e) && !lines.has('/' + e));
    if (missing.length) appendFileSync(gi, `${raw && !raw.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`);
  } catch {}
  return root;
}
export function ensureTaskDir(ws: string, task: any): string {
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
export function assertInsideTaskDir(taskDir: string, candidate: any): string {
  const base = resolve(String(taskDir)), target = resolve(base, String(candidate || ''));
  if (target !== base && !target.startsWith(withSep(base))) throw new Error('path escapes the task temp dir');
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
    seen.add(id); out.push(id);
  }
  const missing = TASK_REQUIRED_COLUMNS.filter(id => !seen.has(id));
  if (missing.length) throw new Error(`required task columns cannot be removed: ${missing.join(', ')}`);
  return out;
}
const PATCH_NORM: Record<string, (v: any) => any> = {
  title: v => { const t = String(v || '').trim(); if (!t) throw new Error('title cannot be empty'); return t; },
  description: v => normalizeDescription(v), priority: v => normalizePriority(v), cycle: normalizeCycle, module: normalizeModule,
};
export function pickTaskPatch(patch: any = {}) {
  const unknown = Object.keys(patch).filter(k => !TASK_EDITABLE_FIELDS.has(k));
  if (unknown.length) throw new Error(`fields not editable via task update: ${unknown.join(', ')}`);
  const out: any = {};
  for (const k of Object.keys(PATCH_NORM)) if (k in patch) out[k] = PATCH_NORM[k](patch[k]);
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
export const promptLayers = ({ projectPrompt = '', agentPrompt = '', mission = '', missionTitle = PROMPT_LAYER_MISSION_TITLE }: any): string =>
  [String(projectPrompt ?? '').trim() && `${PROMPT_LAYER_PROJECT_TITLE}\n${projectPrompt}`, String(agentPrompt ?? '').trim() && `${PROMPT_LAYER_AGENT_TITLE}\n${agentPrompt}`, String(mission ?? '').trim() && `${missionTitle}\n${mission}`].filter(Boolean).join('\n\n');
export const layeredPrompt = ({ projectPrompt = '', agentPrompt = '', task, dir, role, agentName, extraLines = [] }: any) =>
  promptLayers({ projectPrompt, agentPrompt, mission: taskMissionPrompt(task, dir, role, agentName, extraLines) });
export const l1ProtocolLines = (): string[] => [
  '', '工作协议：',
  '1. 先调用 piline_task_get 读取当前 Node；只对指派给你本人（l1_owner）的 Node 调用 piline_node_claim，指派给 L2 的由 L2 领取。',
  '1b. 开始节点（S）与结束节点（E）也归你：就绪后由你 claim → 按节点提示词与 Skills 完成 → piline_node_complete 附证据。S 未完成前业务节点不会就绪；E 未完成前任务不算完成。',
  '2. 你只做指派给 L1 自身 Agent 的节点（l1_owner）。指派给其他 Agent 的环节由引擎直接派生 L2 并派活，不经过你；不要自己派生 L2，也不要转交。',
  '3. human Node 不能代做：验收结论写进 note，裁决卡由 PiLine 自动给出；完成节点必调 piline_node_complete 并附 evidence；下一 Node 由引擎自动 dispatch，不要自己猜推进顺序。',
  '3b. 你是与用户主对话平级的独立会话：做完就停，不向主会话或任何上级转述、汇报。需要人介入的事项由 PiLine 待决策卡片展示给人；需要别的 Agent 知道的事用 piline_consult 直接发给对方。',
  '4. 节点运行可用 Skills ＝ Agent Skills ∪ 节点 Skills；派发 payload 的 `skills` 已经是并集。模型取自本任务会话实例化的模型（可从派工单 `payload.model`/`payload.modelProvider`/`payload.modelId` 或 `piline_task_get` 的 `sessions` 读取），为空表示沿用 DSH 默认。',
  '5. 可正常结束回合等引擎唤醒；可用 skill 工具加载 piline-l1 查看完整规程。',
];
export const l2HandoffLines = (node: any): string[] => [
  '', '工作协议：',
  node ? `你的 Node：${node.name}（${node.display_id || ''}）` : '你的 Node 由 piline_task_get 中标记 ready 的节点确定。',
  node?.prompt ? `Node 指令：${node.prompt}` : null,
  '先 piline_task_get 确认节点，piline_node_claim 后开工，完成后调 piline_node_complete（附 evidence）；阻塞用 piline_node_block。',
  '所有协作只在 Task 临时目录进行，产出用 piline_artifact_put 登记；可用 skill 工具加载 piline-node 查看完整规程。',
].filter(Boolean) as string[];

// ===== Shared SQL & dispatch helpers =====
const getTaskNode = (db: any, taskId: any, nodeId: any, msg = 'Node not found.') => mustGet(db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(nodeId, taskId), 'node/not-found', msg);
const closeRun = (tx: any, runId: string | undefined, status: string, result: any, now = Date.now()) => { if (runId) tx.prepare('UPDATE node_runs SET status=?, ended_at=?, result_json=? WHERE id=?').run(status, now, JSON.stringify(result), runId); };
const setNodeState = (tx: any, nodeId: string, status: string, isReady: number, blockedReason: string | null, now: number, dropLease = false) => {
  tx.prepare('UPDATE nodes SET status=?, is_ready=?, blocked_reason=?, updated_at=? WHERE id=?').run(status, isReady, blockedReason, now, nodeId);
  if (dropLease) tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(nodeId);
};
/** v0.4.0 消息机制：环节做不下去时标为受阻并交给人——不叫醒 L1，由插件页的「任务受阻」卡片承接。
    *  只对仍在运行的环节生效（幂等：已交付或已受阻的不动）。返回是否真的改了状态。 */
export function blockNodeForHuman(tx: any, taskId: string, node: any, why: string): boolean {
  const now = Date.now();
  const run = tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(node.id);
  if (!run && node.status !== 'running') return false;
  if (run) closeRun(tx, run.id, 'failed', { verdict: 'blocked', reason: String(why).slice(0, 1000), by: 'engine' }, now);
  setNodeState(tx, node.id, 'blocked', 0, 'external', now, true);
  recordRevision(tx, { taskId, nodeId: node.id, eventType: 'node.block', from: 'running', to: 'blocked', note: String(why).slice(0, 300), actorKind: 'engine' });
  escalateNotice(tx, taskId, node.id, `环节「${node.name}」受阻：${String(why).slice(0, 200)}`);
  return true;
}
const edgeIterations = (tx: any, taskId: string, nodeId: string) => tx.prepare("SELECT max(current_iterations) m FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.m ?? 0;
/** 一个环节派工单的完整内容：环节身份 + 提示词 + 该环节生效的 Skills 与模型（+ 若因被打回而重跑，附原因）。
 *  引擎代为派生 L2 时与 dispatchForTargets 共用这一份，保证两条路派出的活完全同构。 */
export function nodeReadyPayload(tx: any, globalDb: any, task: any, target: any, rt: any, requires: string) {
  const rework = reworkInfoOf(tx, task.id, target);
  return { nodeName: target.name, nodeRole: target.node_role, prompt: target.prompt || '', requires, sessionKey: rt.sessionKey, skills: rt.skills, model: rt.model, modelProvider: rt.modelProvider, modelId: rt.modelId, nodeSkills: rt.nodeSkills, ...(rework ? { rework } : {}) };
}
/** v0.4.0 消息机制：不再另发 node.rework 给 L1 转述——被打回的原因直接跟着该环节自己的 node.ready 走，
 *  重新执行的人一眼看到「为什么被打回、打回了几次」。取该节点最近一次被打回的记录（task.rework 记在被返工的节点上）。
 *  必须在该事件落库之后调用。 */
const reworkInfoOf = (tx: any, taskId: string, node: any) => {
  const last = tx.prepare("SELECT payload_json, created_at FROM task_events WHERE task_id=? AND node_id=? AND type='task.rework' ORDER BY created_at DESC LIMIT 1").get(taskId, node.id);
  if (!last) return null;
  try { const p = JSON.parse(last.payload_json); return { reworkReason: String(p.reason || '').slice(0, 500), reworkIteration: Number(edgeIterations(tx, taskId, node.id)), reworkedAt: last.created_at }; } catch { return null; }
};
const flowDepsAllDone = (tx: any, taskId: string, nodeId: string) => {
  const inc = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(taskId, nodeId);
  return inc.length > 0 && inc.every((x: any) => x.status === 'completed');
};
const dispatchToL1 = (tx: any, taskId: string, nodeId: string | null, type: string, payload: any, causeId: string, actorSession: any = null) => {
  const l1 = l1SessionOf(tx, taskId);
  if (l1) enqueueDispatch(tx, { taskId, nodeId, targetSessionId: l1, targetRole: 'L1', type, causeId, payload, ...(actorSession ? { actorSession } : {}) });
};
const escalateNotice = (tx: any, taskId: string, nodeId: string | null, title: string) => insertTaskNotice(tx, { taskId, nodeId, actorSessionId: 'engine', kind: 'escalate', level: 'warn', title });
const skillKeysOf = (db: any, table: string, id: string) => db.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=? ORDER BY skill_key`).all(id).map((r: any) => r.skill_key);
const dropReserved = (wanted: Set<string>) => { const r = new Set(fallbackReservedSkillNames()); return [...wanted].filter(n => !r.has(n)); };
const liveAgentId = (db: any, candidate: any) => db.prepare("SELECT id FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(candidate)?.id || null;
const requireOpenTaskNode = (db: any, actor: any, nodeId: string) => {
  const t = getTaskById(db, actor.taskId);
  assertCond(!['completed', 'terminated'].includes(t.status), 'task/closed', 'Task is already closed.', 409);
  return { t, n: getTaskNode(db, actor.taskId, nodeId) };
};

export function nodeDispatchCause(tx: any, taskId: string, nodeId: string): string {
  const maxIter = Number(tx.prepare('SELECT COALESCE(MAX(iteration), 0) n FROM node_runs WHERE node_id=?').get(nodeId)?.n || 0);
  const reworks = Number(tx.prepare("SELECT COALESCE(SUM(current_iterations), 0) n FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.n || 0);
  return `iter:${maxIter + 1}.rw:${reworks}`;
}
export function reconcileTasks(db: any): number {
  let changed = 0;
  const now = Date.now();
  withImmediateTx(db, tx => {
    for (const task of tx.prepare("SELECT id,status FROM tasks WHERE status IN ('running','not_started','paused')").all()) {
      /* v0.4.0 M1：暂停中的任务不推进下游（开新活冻结；恢复时由 resume catch-up 统一补派）。 */
      if (isTaskPaused(task)) continue;
      if (!['running', 'not_started'].includes(task.status)) continue;
      for (const n of tx.prepare('SELECT * FROM nodes WHERE task_id=?').all(task.id)) {
        const checkNormal = n.node_role === 'normal' && n.status === 'not_started' && !n.is_ready, checkEnd = n.node_role === 'end' && n.status !== 'completed' && !n.is_ready;
        if ((!checkNormal && !checkEnd) || !flowDepsAllDone(tx, task.id, n.id)) continue;
        if (checkNormal && n.kind === 'human') setNodeState(tx, n.id, 'blocked', 0, 'human', now);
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
  if (!id) return { id: null, name: null, skills: [] as string[] };
  if (id.startsWith('shared:agent:') && globalDb) {
    const gid = id.slice(13), row = globalDb.prepare('SELECT id,name FROM global_agents WHERE id=?').get(gid);
    return { id, name: row?.name || null, skills: row ? skillKeysOf(globalDb, 'global_agent_skills', gid) : [] };
  }
  const row = tx.prepare('SELECT id,name FROM agents WHERE id=?').get(id);
  let skills = row ? skillKeysOf(tx, 'agent_skills', id) : [];
  if (id.startsWith('clone:agent:') && globalDb) {
    const gid = id.slice(12);
    if (!skills.length) skills = skillKeysOf(globalDb, 'global_agent_skills', gid);
  }
  return { id: row?.id || id, name: row?.name || null, skills };
}
/** 读取工作流版本内指定会话的默认模型（空串表示沿用默认 → 返回 null）。 */
export function sessionModelOf(tx: any, versionId: any, sessionKey: any): string | null {
  if (!versionId || !sessionKey) return null;
  const row = tx.prepare('SELECT model FROM graph_sessions WHERE graph_version_id=? AND key=?').get(String(versionId), String(sessionKey));
  const m = String(row?.model || '').trim();
  return m || null;
}
/** 读取任务实例的模型（行存在时直接以 row.model 为准，空串返回 null 不回退工作流默认；行不存在时回退 sessionModelOf）。 */
export function instanceModelOf(tx: any, instanceId: any, versionId: any, sessionKey: any): string | null {
  if (instanceId) {
    const row = tx.prepare('SELECT model FROM agent_sessions WHERE id=?').get(String(instanceId));
    if (row) {
      const m = String(row.model || '').trim();
      return m || null;
    }
  }
  return sessionModelOf(tx, versionId, sessionKey);
}
export function effectiveNodeRuntime(tx: any, globalDb: any, taskId: string, nodeRow: any) {
  const task = tx.prepare('SELECT * FROM tasks WHERE id=?').get(String(taskId)) || null, vid = task?.graph_version_id || null;
  const nodeKey = nodeRow?.template_node_key ?? nodeRow?.templateNodeKey ?? nodeRow?.key ?? null;
  const isMarker = nodeRow?.node_role === 'start' || nodeRow?.node_role === 'end' || nodeRow?.nodeRole === 'start' || nodeRow?.nodeRole === 'end';
  const assignment = vid && nodeKey ? tx.prepare('SELECT * FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(vid, nodeKey) : null;
  const graphNode = vid && nodeKey ? tx.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=? AND key=?').get(vid, nodeKey) : null;
  const agentId = isMarker || assignment?.assignee_kind === 'l1_owner'
    ? (task?.l1_agent_id || null)
    : (assignment?.agent_id || nodeRow?.assignee_agent_id || nodeRow?.assigneeAgentId || null);
  const instIdRaw = nodeRow?.assignee_session_id ?? nodeRow?.assigneeSessionId ?? null;
  const instSessKey = instIdRaw
    ? (tx.prepare('SELECT session_key FROM agent_sessions WHERE id=?').get(instIdRaw)?.session_key || null)
    : null;
  const sessionKey = isMarker || assignment?.assignee_kind === 'l1_owner'
    ? 'l1'
    : (assignment?.session_key || instSessKey || (assignment?.assignee_kind === 'agent' && assignment?.agent_id === task?.l1_agent_id ? 'l1' : null));
  const agent = agentRuntimeRow(tx, globalDb, agentId), nSkills = nodeSkills(graphNode || {});
  /* v0.4.3 v25：模型取自本任务会话实例 agent_sessions.model（允许按任务覆盖或显式清空）；仅查不到实例行时回退 graph_sessions.model。 */
  const isL1Node = isMarker || assignment?.assignee_kind === 'l1_owner' || sessionKey === 'l1';
  const instanceId = isL1Node
    ? (task?.l1_session_id || null)
    : (instIdRaw || (task && sessionKey ? (tx.prepare('SELECT id FROM agent_sessions WHERE task_id=? AND session_key=?').get(task.id, sessionKey)?.id || null) : null));
  const rawModel = instanceModelOf(tx, instanceId, vid, sessionKey);
  const spec = splitProviderModel(rawModel);
  const model = spec ? `${spec.provider}/${spec.model}` : null;
  return {
    agentId: agent.id,
    agentName: agent.name,
    sessionKey,
    skills: mergeSkills(agent.skills, nSkills),
    model,
    modelProvider: spec?.provider ?? null,
    modelId: spec?.model ?? null,
    nodeSkills: nSkills,
  };
}
export function dispatchForTargets(tx: any, globalDb: any, task: any, targets: any[], { completedNode = null, evidence = '', startNodeId = null, skipRevision = false }: any = {}) {
  /* v0.4.0 M1：暂停冻结：暂停中的任务不派新活（收尾照常由各自路径先落库）。 */
  if (isTaskPaused(task)) return;
  const l1Session = l1SessionOf(tx, task.id);
  for (const passed of targets) {
    const target = tx.prepare('SELECT * FROM nodes WHERE id=?').get(passed.id) || passed;
    const isMarker = target.node_role === 'start' || target.node_role === 'end', isHuman = target.kind === 'human' && target.status === 'blocked';
    if (!(target.kind !== 'human' && (target.is_ready === 1 || target.status === 'running')) && !isHuman) continue;
    const causeId = nodeDispatchCause(tx, task.id, target.id), rt = effectiveNodeRuntime(tx, globalDb, task.id, target);
    /* v0.4.0 消息机制：不再另发 node.rework 给 L1 转述——被打回的原因直接跟着该环节自己的 node.ready 走，
       重新执行的人一眼看到「为什么被打回、打回了几次」。取该节点最近一次被打回的记录。 */
    const payload = nodeReadyPayload(tx, globalDb, task, target, rt, isHuman ? 'human' : (isMarker ? 'L1' : 'L2'));
    /* v0.4 M2：无实例的非人机器节点＝指派 Agent 已删除（session_key NULL 或会话无实例）——
       不可启动：标 blocked 并给 L1 明确通知，而不是兜底让 L1 代跑。 */
    if (!isHuman && !isMarker && target.kind !== 'human' && !target.assignee_session_id) {
      /* blocked_reason 枚举受 nodes CHECK 约束（human/external/failed），复用 external；
         具体文案进 L1 通知。 */
      setNodeState(tx, target.id, 'blocked', 0, 'external', Date.now());
      /* v0.4.0 消息机制：不再叫醒 L1 去处理——受阻是「需要人介入」，写通知并出卡片。 */
      escalateNotice(tx, task.id, target.id, `环节「${target.name}」受阻：指派的 Agent 已被删除，请在工作流里重新指派后再推进。`);
      continue;
    }
    if (isHuman || isMarker || !target.assignee_session_id) { dispatchToL1(tx, task.id, target.id, target.node_role === 'end' ? 'task.nearing-end' : 'node.ready', payload, causeId); continue; }
    const assigneeSess = sessionIdOfInstance(tx, target.assignee_session_id);
    if (assigneeSess) {
      enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: assigneeSess, targetRole: target.assignee_session_id === task.l1_session_id ? 'L1' : 'L2', type: 'node.ready', payload: { ...payload, requires: 'self' }, causeId });
      /* v0.4.0 消息机制：不再给 L1 发「下一节点已就绪」的进度通知。 */
    } else {
      /* v0.4.0 消息机制：执行者没有在线会话时不再叫醒 L1 去派生；由引擎代为派生（见 l2-spawn.ts 的巡检）。
         节点保持 is_ready=1，巡检会发现它并直接派活给新派生的 L2。 */
    }
  }
  if (!skipRevision) recordRevision(tx, completedNode
    ? { taskId: task.id, nodeId: completedNode.id, eventType: 'node.complete', payload: { nodeId: completedNode.id, displayId: completedNode.display_id || '', name: completedNode.name, evidence: String(evidence || '').slice(0, 500) } }
    : { taskId: task.id, nodeId: startNodeId ?? null, eventType: 'task.start', note: '开始推进', payload: {} });
}

function validateCreateTaskInput(wctx: WorkspaceContext, p: any) {
  const graphId = p.graphId, title = String(p.title || '').trim();
  assertCond(graphId && title, 'task/invalid', 'Graph and title are required.');
  assertWorkspaceGraphId(graphId);
  if (!wctx.db.prepare('SELECT 1 FROM graphs WHERE id=?').get(graphId) && wctx.globalDb?.prepare('SELECT 1 FROM global_graphs WHERE id=? AND archived_at IS NULL').get(graphId)) templateGuardError('graph', graphId);
  const version = mustGet(wctx.db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(graphId), 'graph/unpublished', 'Publish a workflow version before creating a task.', 400);
  const description = normalizeDescription(p.description);
  assertCond(description.trim(), 'task/invalid', 'description is required: 它会作为任务正文写进 L1/L2 派工 prompt。');
  let sessionModels: Record<string, string> | null = null;
  if (p.sessionModels !== undefined) {
    assertCond(p.sessionModels !== null && typeof p.sessionModels === 'object' && !Array.isArray(p.sessionModels), 'task/invalid-model', 'sessionModels must be a plain object mapping sessionKey to provider/model.', 400);
    sessionModels = {};
    for (const [rawKey, rawVal] of Object.entries(p.sessionModels)) {
      const key = String(rawKey).trim();
      if (!key) continue;
      if (rawVal == null || String(rawVal).trim() === '') {
        sessionModels[key] = '';
      } else {
        const val = String(rawVal).trim();
        assertCond(isProviderModel(val), 'task/invalid-model', `Session ${key} model "${val}" must be in provider/model format.`, 400);
        sessionModels[key] = val;
      }
    }
  }
  return { graph: wctx.db.prepare('SELECT * FROM graphs WHERE id=?').get(graphId), version, title, description, priority: normalizePriority(p.priority), cycle: normalizeCycle(p.cycle), module: normalizeModule(p.module), sessionModels };
}
export function pendingSkillsForVersion(db: any, globalDb: any, version: any): string[] {
  const l1Id = liveAgentId(db, version.default_l1_agent_id) || db.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid").get()?.id || null;
  const wanted = new Set<string>(l1Id ? agentRuntimeRow(db, globalDb, l1Id).skills : []);
  const assigns = new Map<string, any>(db.prepare('SELECT * FROM node_assignments WHERE graph_version_id=?').all(version.id).map((a: any) => [a.node_key, a]));
  for (const n of db.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=?').all(version.id)) {
    if (n.kind === 'human') continue;
    const a = assigns.get(n.key);
    for (const s of mergeSkills(agentRuntimeRow(db, globalDb, a?.assignee_kind === 'l1_owner' ? l1Id : (a?.agent_id || null)).skills, nodeSkills(n))) wanted.add(s);
  }
  return dropReserved(wanted);
}
export function pendingSkillsForTask(db: any, globalDb: any, taskId: string): string[] {
  const task = db.prepare('SELECT * FROM tasks WHERE id=?').get(String(taskId));
  if (!task) return [];
  const wanted = new Set<string>(agentRuntimeRow(db, globalDb, task.l1_agent_id).skills);
  for (const n of db.prepare('SELECT * FROM nodes WHERE task_id=?').all(task.id)) if (n.kind !== 'human') for (const s of effectiveNodeRuntime(db, globalDb, task.id, n).skills) wanted.add(s);
  return dropReserved(wanted);
}
async function assertSkillsAvailable(hostCtx: any, cwd: string, pending: string[]) {
  if (!pending.length) return;
  const avail = await requireSkillCatalog(hostCtx, '任务不能启动', { cwd }), missing = pending.filter(n => !avail.has(n));
  assertCond(!missing.length, 'skills/missing', `任务不能启动：宿主 Skill 清单里找不到以下 Skill：${missing.join('、')}。请先补齐 Skill，或修正节点/Agent 的 Skill 配置。`);
}
export const assertTaskSkillsAvailableDomain = (hostCtx: any, wctx: WorkspaceContext, taskId: string) => assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForTask(wctx.db, wctx.globalDb, taskId));
export function updateTaskFieldsDomain(wctx: WorkspaceContext, actor: any, p: any) {
  const t = getTaskById(wctx.db, actor.taskId);
  if (p.baseRevision !== undefined && Number(p.baseRevision) !== t.revision) throw new PilineError('task/conflict', `Revision conflict: task is at ${t.revision}, baseRevision was ${p.baseRevision}.`, 409);
  const { taskId: _tid, baseRevision: _br, ...rest } = p;
  applyTaskPatchDomain(wctx, t, pickTaskPatch(rest), actor.role);
}

/* v0.4 M2：任务的会话清单。M1 起每个版本都应有 graph_sessions（迁移回填 + 写路径生成）；
   缺失时（防御）按指派在内存里推导，不回写（已发布版本不可变）。 */
function effectiveSessionsFor(tx: any, versionId: string): Array<{ key: string; kind: string; agent_id: string | null; model: string }> {
  const l1AgentId = tx.prepare('SELECT default_l1_agent_id l FROM graph_versions WHERE id=?').get(versionId)?.l || null;
  const rows = tx.prepare('SELECT * FROM graph_sessions WHERE graph_version_id=? ORDER BY created_at, key').all(versionId);
  if (rows.length) return rows.map((r: any) => ({ ...r, model: String(r.model || '').trim() }));
  /* v0.4 M5：默认名 = 层级 + Agent slug（与 autoGraphSessions / 022 迁移同规则）。 */
  const l1Slug = tx.prepare(`SELECT CASE WHEN a.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = a.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), a.name)
      ELSE a.name END n FROM agents a WHERE a.id=?`).get(l1AgentId)?.n || null;
  const out: Array<{ key: string; kind: string; agent_id: string | null; name: string; model: string }> = [{ key: 'l1', kind: 'l1_owner', agent_id: null, name: l1Slug ? `L1 ${l1Slug}` : 'L1', model: '' }];
  const seen = new Set<string>(), nameCount = new Map<string, number>();
  for (const a of tx.prepare(`SELECT na.*, CASE WHEN ag.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = ag.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), ag.name)
      ELSE ag.name END slug
    FROM node_assignments na LEFT JOIN agents ag ON ag.id=na.agent_id WHERE na.graph_version_id=? ORDER BY na.created_at, na.node_key`).all(versionId)) {
    if (a.assignee_kind === 'agent' && a.agent_id && a.agent_id !== l1AgentId) { const k = sessionKeyOf(a.agent_id); if (!seen.has(k)) { seen.add(k); const n = (nameCount.get(a.slug) || 0) + 1; nameCount.set(a.slug, n); out.push({ key: k, kind: 'agent', agent_id: a.agent_id, name: `L2 ${a.slug}` + (n > 1 ? ` ${n}` : ''), model: '' }); } }
    else if (a.assignee_kind === 'human' && !out.some(x => x.kind === 'human')) out.push({ key: 'human', kind: 'human', agent_id: a.agent_id || null, name: 'human', model: '' });
  }
  return out;
}

export function createTaskRowDomain(wctx: WorkspaceContext, p: any) {
  const { graph, version, title, description, priority, cycle, module, sessionModels } = validateCreateTaskInput(wctx, p), taskId = randomUUID();
  const created = withImmediateTx(wctx.db, tx => {
    const l1AgentId = liveAgentId(tx, version.default_l1_agent_id) || firstAvailableAgent(tx, 'workspace');
    const seq = tx.prepare('SELECT next_task_seq FROM workspace_meta WHERE id=1').get().next_task_seq;
    tx.prepare('UPDATE workspace_meta SET next_task_seq=?, updated_at=? WHERE id=1').run(seq + 1, Date.now());
    const displayId = `T${String(seq).padStart(3, '0')}`, rootSession = `piline:${taskId}`, l1Agent = tx.prepare('SELECT * FROM agents WHERE id=?').get(l1AgentId);
    /* v0.4.0 M4：会话表合并后，任务创建直接落 agent_sessions 行（planned）；L1 会话打开时再回填 session_id 与 parent_session_id。 */
    const addInst = (extra: Record<string, any>) => { const id = randomUUID(); insertRow(tx, 'agent_sessions', { id, workspace_id: wctx.workspaceId, task_id: taskId, session_key: null, role: 'L2', parent_session_id: null, agent_id: null, session_id: null, status: 'planned', last_active_at: null, model: '', display_name: '', runtime_name: '', seq: 0, is_task_owner: 0, spawned_at: Date.now(), closed_at: null, ...extra }); return id; };
    insertRow(tx, 'tasks', { id: taskId, workspace_id: wctx.workspaceId, display_id: displayId, root_session_id: 'piline', graph_id: graph.id, graph_version_id: version.id, title, description, l1_agent_id: l1AgentId, priority, cycle, module });
    /* v0.4 M2 / v25：按会话实例化——每个会话实例固化本次任务的模型（优先 sessionModels 覆盖，含显式 '' 清空；否则继承工作流会话默认）。 */
    const sessRows = effectiveSessionsFor(tx, version.id);
    const l1Sess = sessRows.find(s => s.kind === 'l1_owner' || s.key === 'l1') || null;
    const pickModel = (sessionKey: string, defaultModel: string) =>
      sessionModels && Object.prototype.hasOwnProperty.call(sessionModels, sessionKey)
        ? sessionModels[sessionKey]
        : String(defaultModel || '').trim();
    const l1Handle = instanceHandleOf(displayId, instanceRoleToken(l1Agent));
    const l1InstId = addInst({ agent_id: l1AgentId, role: 'L1', is_task_owner: 1, seq: 0, runtime_name: l1Handle, display_name: l1DisplayName(displayId, title), session_key: 'l1', model: pickModel('l1', l1Sess?.model || '') });
    tx.prepare('UPDATE tasks SET l1_session_id=? WHERE id=?').run(l1InstId, taskId);
    /* v0.4 M2：按会话实例化——会话是实体，Agent 是会话的属性。
       每个会话定义一个实例：l1_owner 复用 L1；human 不建实例（真人无 instance）；
       agent 会话各建一个 L2。session_key 为 NULL 的指派（指向已软删 Agent 的老数据）
       不建实例、节点按「指派缺失」blocked，任务照常创建。 */
    const instBySession = new Map<string, string | null>(), usedHandles = new Set<string>([l1Handle]);
    let l2Seq = 1;
    for (const s of sessRows) {
      if (s.kind === 'l1_owner') { instBySession.set(s.key, l1InstId); continue; }
      const aid = s.agent_id;
      /* v0.4 M2 返工：agent 会话一律建 L2，即使 agent_id === l1AgentId——「一个 Agent 可以对应多个会话」
         不给 L1 Agent 开例外；老工作流里显式指派 L1 Agent 的节点在会话生成时已归 l1 会话。 */
      if (s.kind === 'human' || !aid) { instBySession.set(s.key, null); continue; }
      const a = tx.prepare('SELECT * FROM agents WHERE id=?').get(aid);
      if (a?.kind !== 'agent' || a.deleted_at) { instBySession.set(s.key, null); continue; }
      const base = instanceHandleOf(displayId, instanceRoleToken(a));
      let handle = base;
      for (let i = 2; usedHandles.has(handle); i++) handle = `${base}_${i}`;
      usedHandles.add(handle);
      const id = addInst({ agent_id: aid, role: 'L2', is_task_owner: 0, seq: l2Seq++, runtime_name: handle, display_name: a.display_name || a.name, session_key: s.key, model: pickModel(s.key, s.model || '') });
      instBySession.set(s.key, id);
    }
    const assign = new Map<string, any>(tx.prepare('SELECT * FROM node_assignments WHERE graph_version_id=?').all(version.id).map((a: any) => [a.node_key, a])), ids = new Map<string, string>();
    let normal = 0;
    for (const n of tx.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(version.id)) {
      const id = randomUUID(), a = assign.get(n.key); ids.set(n.key, id);
      assertCond(n.node_role !== 'normal' || a, 'graph/assignment', `Node ${n.key} has no assignment.`);
      const aid = n.node_role === 'normal' ? (a.assignee_kind === 'l1_owner' ? l1AgentId : a.agent_id) : null;
      /* 节点按自己的 session_key 拿实例；human 节点恒无实例；l1_owner 指派兜底 L1。 */
      /* 指派没带 session_key（防御）时按 agent_id 推导，与会话生成同规则。 */
      const sk = n.node_role === 'normal' ? (a.session_key || null) : null;
      /* 显式指派 L1 Agent 的 agent 指派（老数据/防御）也归 l1 会话 → L1 实例，与迁移/保存路径同规则。 */
      const isL1AgentAssign = n.node_role === 'normal' && a.assignee_kind === 'agent' && a.agent_id === l1AgentId;
      const skEff = sk || (isL1AgentAssign ? 'l1' : (n.node_role === 'normal' && a.assignee_kind === 'agent' && a.agent_id ? sessionKeyOf(a.agent_id) : null));
      const inst = skEff ? (instBySession.get(skEff) ?? null) : (n.node_role === 'normal' && a.assignee_kind === 'l1_owner' ? l1InstId : null);
      insertRow(tx, 'nodes', {
        id, task_id: taskId, display_id: n.node_role === 'start' ? 'S' : n.node_role === 'end' ? 'E' : String(++normal), template_node_key: n.key, name: n.name, kind: n.kind,
        node_role: n.node_role, status: 'not_started', is_ready: 0, assignee_agent_id: aid, assignee_session_id: inst,
        prompt: n.prompt, skills_json: n.skills_json || '[]', layout_x: n.layout_x, layout_y: n.layout_y,
      });
    }
    for (const e of tx.prepare('SELECT * FROM graph_edges WHERE graph_version_id=?').all(version.id)) insertRow(tx, 'node_edges', { id: randomUUID(), task_id: taskId, from_node_id: ids.get(e.from_key), to_node_id: ids.get(e.to_key), kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label });
    insertTaskEvent(tx, { taskId, type: 'task.create', note: `从 ${graph.name} 创建` });
    return tx.prepare('SELECT * FROM tasks WHERE id=?').get(taskId);
  });
  const dir = ensureTaskDir(wctx.workspace.path, created);
  wctx.db.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(dir, taskId);
  return { ...created, temp_dir: dir };
}

export const isContinuableProvider = (p: any): boolean => !!(p && (p.continuable === true || p.prepareContinuable));
export const isContinuableSpawnProvider = (p: any): boolean => isContinuableProvider(p) && p.inheritsParentContext !== true;

export function resolveContinuableProvider(runtime: any): string | null {
  const sub = runtime?.subagents;
  if (!sub) return null;
  const candidates = [...new Set([runtime.continuableProvider, 'spawn', 'local', 'default', 'anthropic'].filter(Boolean))] as string[];
  for (const name of candidates) {
    try { if (isContinuableSpawnProvider(sub.getProvider?.(name))) { runtime.continuableProvider = name; return name; } } catch {}
  }
  for (const name of candidates) {
    try { if (isContinuableProvider(sub.getProvider?.(name))) { runtime.continuableProvider = name; return name; } } catch {}
  }
  return null;
}

export async function runTaskDomain(hostCtx: any, wctx: WorkspaceContext, runtime: any, p: any = {}, callerAgent: any = null, signal: any = null) {
  let task: any;
  if (p.taskId) { task = getTaskById(wctx.db, p.taskId); await assertTaskSkillsAvailableDomain(hostCtx, wctx, task.id); }
  else { const v = validateCreateTaskInput(wctx, p); await assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForVersion(wctx.db, wctx.globalDb, v.version)); task = createTaskRowDomain(wctx, p); }
  const l0Sid = callerAgent?.id || wctx.sessionId || null;
  void l0Sid; /* v0.4.0 M4（Q1）：主对话 L0 不进 agent_sessions 表、不进树；未命中会话行默认按 L0 处理。 */
  startTaskDomain(wctx, task.id);
  task = getTaskById(wctx.db, task.id);
  const result: any = { taskId: task.id, displayId: padDisplayId(task.display_id), tempDir: task.temp_dir, l1SessionId: null, provider: null, l1Pending: false };
  const pending = (reason: string) => ({ ...result, l1Pending: true, reason });
  if (!callerAgent) return pending('没有可用的 live 调用者，Task 已创建并启动，L1 待绑定');
  if (!canOpenTopLevelL1(runtime)) return pending('宿主未提供顶层会话接口（sessionController），L1 未启动');
  const l1Inst = task.l1_session_id ? wctx.db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(task.l1_session_id) : null;
  const l1Agent = wctx.db.prepare('SELECT * FROM agents WHERE id=?').get(task.l1_agent_id);
  const l1SessKey = l1Inst?.session_key || 'l1';
  const rawL1 = l1Inst ? String(l1Inst.model || '').trim() : (sessionModelOf(wctx.db, task.graph_version_id, l1SessKey) || '');
  const l1Spec = splitProviderModel(rawL1);
  const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(l1Agent), task, dir: task.temp_dir, role: 'L1', agentName: l1Agent?.display_name || l1Agent?.name || 'L1', extraLines: l1ProtocolLines() });
  withImmediateTx(wctx.db, tx => recordRevision(tx, { taskId: task.id, eventType: 'task.l1-start-prompt', payload: { prompt: promptText } }));
  /* v0.4.0：L1 是同一工作区里与主对话平级的顶层会话（不再是主会话的子代理）。
     在工作区新建会话 → 命名为「任务号 标题」→ 设模型 → 派工单作为第一条消息。 */
  let opened: { sessionId: string; modelApplied: boolean };
  try {
    opened = await openL1TopLevelSession(wctx, runtime, { title: `${padDisplayId(task.display_id)} ${task.title}`.trim(), prompt: promptText, model: l1Spec || null, signal: signal || runtime?.signal || AbortSignal.timeout(30000) });
  } catch (e: any) { return pending(`L1 顶层会话启动失败：${String(e?.message || e).slice(0, 300)}`); }
  result.l1SessionId = opened.sessionId; result.provider = 'session'; result.l1Form = 'session'; result.modelApplied = opened.modelApplied;
  withImmediateTx(wctx.db, tx => {
    const now = Date.now();
    tx.prepare("UPDATE agent_sessions SET session_id=?, status='idle', last_active_at=?, closed_at=NULL WHERE id=? AND session_id IS NULL").run(result.l1SessionId, now, task.l1_session_id);
    /* L1 顶层会话有了 DSH session id 之后，把本任务 L2 行的 parent_session_id 指过去（树靠它分层）。 */
    tx.prepare("UPDATE agent_sessions SET parent_session_id=? WHERE task_id=? AND role='L2' AND parent_session_id IS NULL").run(result.l1SessionId, task.id);
    dispatchForTargets(tx, wctx.globalDb, task, tx.prepare("SELECT * FROM nodes WHERE task_id=? AND is_ready=1 AND status='not_started'").all(task.id), { completedNode: null });
  });
  return result;
}

export function startTaskDomain(wctx: WorkspaceContext, taskId: string) {
  const t = getTaskById(wctx.db, taskId), now = Date.now();
  withImmediateTx(wctx.db, tx => {
    if (t.status === 'not_started') tx.prepare("UPDATE tasks SET status='running', updated_at=? WHERE id=?").run(now, t.id);
    const start = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(t.id);
    if (start && start.status !== 'completed') tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, start.id);
    dispatchForTargets(tx, wctx.globalDb, { ...t, status: 'running' }, start ? [tx.prepare('SELECT * FROM nodes WHERE id=?').get(start.id)] : [], { completedNode: null, startNodeId: start?.id });
  });
}
export function completeTaskDomain(wctx: WorkspaceContext, p: any, runtime: any = null) {
  const t = getTaskById(wctx.db, p.taskId), n = getTaskNode(wctx.db, p.taskId, p.nodeId, 'Task or node not found.'), now = Date.now();
  withImmediateTx(wctx.db, tx => {
    const paused = isTaskPaused(tx.prepare('SELECT status,status_reason FROM tasks WHERE id=?').get(t.id));
    setNodeState(tx, n.id, 'completed', 0, null, now, true);
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.complete', from: n.status, to: 'completed', payload: { nodeId: n.id, displayId: n.display_id || '', name: n.name, evidence: String(p.evidence || '').slice(0, 500) }, actorSession: p.actorSession ?? null, actorKind: p.actorKind ?? null });
    const advanced: any[] = [];
    /* v0.4.0 M1 暂停冻结：收尾动作照常（环节完成、事件、结束节点可收口任务），但不置下游 is_ready、不派活。 */
    if (!paused) for (const target of tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(t.id, n.id)) {
      if (!flowDepsAllDone(tx, t.id, target.id)) continue;
      advanced.push(target);
      tx.prepare(target.kind === 'human' ? "UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'" : "UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, target.id);
    }
    const fresh = tx.prepare('SELECT * FROM tasks WHERE id=?').get(t.id);
    if (n.node_role === 'end') {
      /* D9：暂停中正好是结束环节跑完 → 任务直接 completed（终态，不再有下游可推进）。 */
      tx.prepare("UPDATE tasks SET status='completed', outcome=?, completed_end_node_id=?, closed_at=?, updated_at=? WHERE id=?").run(n.outcome || 'success', n.id, now, now, t.id);
      tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=? WHERE task_id=? AND status IN ('planned','running','idle')").run(now, t.id);
      insertTaskEvent(tx, { taskId: t.id, nodeId: n.id, type: 'task.complete', note: '收尾节点由任务负责人完成' });
    } else tx.prepare('UPDATE tasks SET updated_at=? WHERE id=?').run(now, t.id);
    if (!paused) dispatchForTargets(tx, wctx.globalDb, fresh, n.node_role === 'end' ? [] : advanced, { completedNode: n, evidence: p.evidence || '', skipRevision: true });
  });
  /* v0.4.0 D3-A：任务完成后自动归档顶层 L1 会话，保持侧边栏干净；会话本身保留可找回。 */
  if (n.node_role === 'end' && runtime) {
    const l1 = wctx.db.prepare('SELECT ai.session_id FROM agent_sessions ai JOIN tasks t ON t.l1_session_id=ai.id WHERE t.id=?').get(t.id)?.session_id;
    if (l1 && isTopLevelL1(wctx.db, l1)) void archiveTopLevelSession(runtime, String(l1)).catch(() => {});
  }
}
/** 受阻卡的「解除」（Geeson D1-A，2026-12-13）：按受阻原因分四类动作。只对**受阻且不是在等人裁决**的环节生效；
 *  每个动作都记事件 + 通知，让「谁在什么时候把卡解掉了」在任务轨迹里可查。返回 scopedState 供面板刷新。 */
export function resolveBlockedDomain(wctx: WorkspaceContext, runtime: any, p: any) {
  const action = String(p?.action || '').trim();
  assertCond(['resume', 'reassign', 'skip', 'terminate'].includes(action), 'resolve/action', '未知的解除动作。', 400);
  const t = getTaskById(wctx.db, String(p.taskId)), now = Date.now();
  assertCond(t && !['completed', 'terminated'].includes(t.status), 'task/closed', 'Task is already closed.', 409);
  /* v0.4.0 M1 暂停冻结（D8）：暂停期间裁决照常记录（事件 + 改派），但不派活；恢复时追赶补派。 */
  const paused = isTaskPaused(t);
  if (action === 'terminate') return terminateTaskDomain(wctx, runtime, { taskId: t.id, actorSession: p.actorSession || null, actorKind: 'human', note: String(p.note || '从受阻卡终止') });
  const n = getTaskNode(wctx.db, t.id, String(p.nodeId), 'Node not found.');
  assertCond(n.status === 'blocked' && n.blocked_reason !== 'human', 'resolve/not-blocked', '这个环节不在受阻状态，无需解除。', 409);
  const note = String(p.note || '').trim().slice(0, 500);
  if (action === 'skip') {
    /* 跳过 = 人判定这个环节可以不做，按「人代为完成」记：留 run、留证据、标明是人跳的，不是 Agent 做的。 */
    withImmediateTx(wctx.db, tx => {
      closeRun(tx, tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id)?.id, 'completed', { verdict: 'skipped', by: 'human', reason: note || '人工跳过' }, now);
      tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(n.id);
      setNodeState(tx, n.id, 'completed', 0, null, now);
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.skip', from: 'blocked', to: 'completed', note: `人工跳过受阻环节「${n.name}」${note ? `：${note}` : ''}`, actorKind: 'human' });
      insertArtifact(tx, { taskId: t.id, nodeId: n.id, kind: 'decision', title: `跳过「${n.name}」`, body: `人工判定该环节可不做，流程继续。${note ? `说明：${note}` : ''}` });
    });
  } else if (action === 'reassign') {
    /* 重新指派 = 换人重做。实例是按**工作流会话**建的（不是按 Agent），所以只能改派给本任务里已有会话的 Agent：
     *  把环节指向那个现成实例（会话还在就直接派活，否则由巡检派生），引擎随后用新执行者重做。
     *  指派给没有会话的 Agent 需要凭空建实例，这里明确拒绝而不是留下一个谁也不会接的环节。 */
    const agentId = String(p.agentId || '').trim();
    const agent = agentId ? wctx.db.prepare('SELECT * FROM agents WHERE id=? AND deleted_at IS NULL').get(agentId) : null;
    assertCond(agent, 'resolve/agent', '要指派的 Agent 不存在或已被删除。', 404);
    /* 「改派给当前责任人」先判，且按 Agent 比：环节可能由 L1 自己负责（它没有 L2 实例），
       放到后面才判会变成误导性的「没有会话」。 */
    const ownerAgentId = n.assignee_session_id ? wctx.db.prepare('SELECT agent_id FROM agent_sessions WHERE id=?').get(n.assignee_session_id)?.agent_id : n.assignee_agent_id;
    assertCond(ownerAgentId !== agent.id, 'resolve/same', '这个环节已经由该 Agent 负责，换一个，或选「已就绪继续」。', 409);
    const inst = wctx.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' ORDER BY spawned_at, seq LIMIT 1").get(t.id, agent.id)
      || wctx.db.prepare("SELECT * FROM agent_sessions WHERE task_id=? AND agent_id=? AND role='L2' LIMIT 1").get(t.id, agent.id);
    assertCond(inst, 'resolve/no-session', `「${agent.display_name || agent.name}」在这个任务里没有会话，无法直接改派。请改派给工作流里已有的 Agent，或在工作流里给它加一个会话。`, 409);
    withImmediateTx(wctx.db, tx => {
      closeRun(tx, tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id)?.id, 'failed', { verdict: 'reassigned', by: 'human' }, now);
      tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(n.id);
      tx.prepare('UPDATE nodes SET assignee_agent_id=?, assignee_session_id=?, updated_at=? WHERE id=?').run(agent.id, inst.id, now, n.id);
      setNodeState(tx, n.id, 'not_started', paused ? 0 : 1, null, now);
      const sess = inst.session_id && !['closed', 'failed', 'planned'].includes(String(inst.status)) ? inst.session_id : null;
      if (sess) { tx.prepare("UPDATE agent_sessions SET status='idle', closed_at=NULL WHERE id=?").run(inst.id); if (!paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), 'self'), reassigned: true } }); }
      else tx.prepare("UPDATE agent_sessions SET session_id=NULL, status='planned', closed_at=NULL WHERE id=?").run(inst.id);
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.reassign', from: 'blocked', to: 'ready', note: `人工把「${n.name}」改派给 ${agent.display_name || agent.name}${note ? `：${note}` : ''}`, payload: { agentId: agent.id, instanceId: inst.id, deferred: paused }, actorKind: 'human' });
    });
  } else {
    /* 已就绪继续 = 外部条件已满足，原执行者接着做。环节退回就绪；会话还在就直接派回给它，否则由巡检重新派生。 */
    withImmediateTx(wctx.db, tx => {
      tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(n.id);
      setNodeState(tx, n.id, 'not_started', paused ? 0 : 1, null, now);
      tx.prepare("UPDATE agent_sessions SET status='idle', closed_at=NULL WHERE id=? AND session_id IS NOT NULL").run(n.assignee_session_id);
      const sess = sessionIdOfInstance(tx, n.assignee_session_id);
      if (sess && !paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_session_id === t.l1_session_id ? 'L1' : 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), 'self'), resumed: true } });
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.resolve', from: 'blocked', to: 'ready', note: `人工解除「${n.name}」的受阻，继续执行${note ? `：${note}` : ''}`, payload: { deferred: paused }, actorKind: 'human' });
    });
  }
  reconcileTasks(wctx.db);
  return loadScopedTaskState(wctx.db, t.id, new Date().toISOString());
}

export function terminateTaskDomain(wctx: WorkspaceContext, runtime: any, p: any) {
  const t = getTaskById(wctx.db, p.taskId), actorSession = p.actorSession || wctx.sessionId || null, actorKind = p.actorKind || null, now = Date.now();
  let sessionsToStop: string[] = [];
  withImmediateTx(wctx.db, tx => {
    tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', status_reason=NULL, closed_at=?, updated_at=? WHERE id=?").run(now, now, t.id);
    tx.prepare("UPDATE nodes SET is_ready=0 WHERE task_id=? AND status NOT IN ('completed')").run(t.id);
    tx.prepare("UPDATE nodes SET status='not_started', blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(t.id);
    tx.prepare('DELETE FROM node_leases WHERE node_id IN (SELECT id FROM nodes WHERE task_id=?)').run(t.id);
    const live = tx.prepare("SELECT id,role,session_id FROM agent_sessions WHERE task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL").all(t.id);
    sessionsToStop = live.map((i: any) => String(i.session_id)).filter(Boolean);
    tx.prepare("UPDATE agent_sessions SET status='closed', closed_at=COALESCE(closed_at, ?) WHERE task_id=? AND status IN ('planned','running','idle')").run(Date.now(), t.id);
    tx.prepare("UPDATE dispatches SET state='dead', last_error='task terminated', updated_at=? WHERE task_id=? AND state='pending'").run(now, t.id);
    recordRevision(tx, { taskId: t.id, eventType: 'task.terminate', note: '手动终止', payload: {}, actorSession, actorKind });
    if (!['completed', 'terminated'].includes(t.status)) for (const inst of live) enqueueDispatch(tx, { taskId: t.id, targetSessionId: inst.session_id, targetRole: inst.role === 'L1' ? 'L1' : 'L2', type: 'task.terminated', payload: { taskTitle: t.title, terminatedBy: actorKind === 'human' ? 'user' : (actorKind || 'engine') }, actorSession });
  });
  const interrupt = runtime?.subagents?.interrupt;
  /* v0.4.0：顶层 L1 是普通会话，取消它的当前一轮用宿主会话取消；L2 仍是子代理，沿用 interrupt。
     终止不归档 L1 会话：人需要回看它的最终状态，归档只在任务完成时做（见 completeTaskDomain）。 */
  for (const sid of sessionsToStop) {
    if (isTopLevelL1(wctx.db, sid)) void cancelTopLevelSession(runtime, sid).catch(() => {});
    else try { interrupt?.(sid, { kind: 'user' }); } catch {}
  }
}
export function applyTaskPatchDomain(wctx: WorkspaceContext, task: any, patch: any, by: string) {
  const keys = Object.keys(patch);
  assertCond(keys.length, 'task/noop', 'No editable fields supplied.');
  withImmediateTx(wctx.db, tx => {
    tx.prepare(`UPDATE tasks SET ${keys.map(k => `${k}=?`).join(', ')}, updated_at=? WHERE id=?`).run(...keys.map(k => patch[k]), Date.now(), task.id);
    recordRevision(tx, { taskId: task.id, eventType: 'task.update', note: `${by} 修改：${keys.join(', ')}`, payload: { by, fields: keys } });
  });
}
export function archiveTaskDomain(wctx: WorkspaceContext, taskId: string) {
  const t = getTaskById(wctx.db, taskId);
  /* v0.4.0 M2（D2 / D15）：归档只是打 archived_at 标记，不改状态 / outcome / closed_at；只允许归档终态任务。 */
  assertCond(['completed', 'terminated'].includes(t.status), 'task/not-archivable', '只有已完成或已终止的任务可以归档。', 409);
  withImmediateTx(wctx.db, tx => {
    const now = Date.now();
    tx.prepare('UPDATE tasks SET archived_at=?, updated_at=? WHERE id=?').run(now, now, t.id);
    tx.prepare("UPDATE dispatches SET state='dead', last_error='task archived', updated_at=? WHERE task_id=? AND state='pending'").run(now, t.id);
    recordRevision(tx, { taskId: t.id, eventType: 'task.archive', note: '归档（软删，不物理删除）', payload: {} });
  });
}
export function pauseTaskDomain(wctx: WorkspaceContext, taskId: string) {
  const t = getTaskById(wctx.db, taskId);
  /* v0.4.0 M2：只有进行中的任务可以暂停；暂停 = status='paused'，不再写 status_reason。 */
  assertCond(t.status === 'running', 'task/not-running', '只有进行中的任务可以暂停。', 409);
  withImmediateTx(wctx.db, tx => {
    const done = tx.prepare("UPDATE tasks SET status='paused', status_reason=NULL, updated_at=? WHERE id=? AND status='running'").run(Date.now(), t.id);
    assertCond(done.changes === 1, 'task/not-running', '只有进行中的任务可以暂停。', 409);
    recordRevision(tx, { taskId: t.id, eventType: 'task.pause', note: '暂停', payload: {} });
  });
}
/** v0.4.0 M1 恢复追赶：暂停期间只记录下来的裁决（resolve / reassign / 打回）没有派活；恢复后把
 *  前置已齐的未开始环节置就绪（人工环节进待确认），并对就绪 / 已就绪的未开始环节补派。Dedupe 幂等。 */
function catchUpAfterResume(tx: any, globalDb: any, task: any, now: number): number {
  let changed = 0; const targets: any[] = [];
  for (const row of tx.prepare('SELECT * FROM nodes WHERE task_id=?').all(task.id)) {
    if (row.status !== 'not_started') continue;
    if (!row.is_ready) {
      if (!flowDepsAllDone(tx, task.id, row.id)) continue;
      if (row.kind === 'human') {
        const done = tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'").run(now, row.id);
        if (done.changes) { changed++; targets.push(tx.prepare('SELECT * FROM nodes WHERE id=?').get(row.id)); }
        continue;
      }
      const done = tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, row.id);
      if (done.changes) changed++;
    }
    const fresh = tx.prepare('SELECT * FROM nodes WHERE id=?').get(row.id);
    if (fresh?.status === 'not_started' && fresh.is_ready) targets.push(fresh);
  }
  if (targets.length) dispatchForTargets(tx, globalDb, task, targets, { skipRevision: true });
  return changed;
}
export function resumeTaskDomain(wctx: WorkspaceContext, taskId: string) {
  const t = getTaskById(wctx.db, taskId);
  /* v0.4.0 M2：只有 status='paused' 可以恢复（其他状态 409）。 */
  assertCond(t.status === 'paused', 'task/not-paused', '只有已暂停的任务可以恢复。', 409);
  withImmediateTx(wctx.db, tx => {
    const now = Date.now();
    const done = tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=? WHERE id=? AND status='paused'").run(now, t.id);
    assertCond(done.changes === 1, 'task/not-paused', '只有已暂停的任务可以恢复。', 409);
    recordRevision(tx, { taskId: t.id, eventType: 'task.resume', note: '恢复', payload: {} });
    catchUpAfterResume(tx, wctx.globalDb, tx.prepare('SELECT * FROM tasks WHERE id=?').get(t.id), now);
  });
}

export function applyReworkDomain(wctx: WorkspaceContext, { taskId, targetNodeId, fromNodeId = null, reason = '', by = '', actorSession = null, actorKind = null, failedRunId = null }: any) {
  const n = getTaskNode(wctx.db, taskId, targetNodeId, 'Target node not found.');
  const edge = mustGet(fromNodeId ? wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId, n.id) : wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, n.id), 'rework/edge', 'Node has no incoming rework edge.', 409);
  assertCond(edge.current_iterations < edge.max_iterations, 'rework/limit', 'Rework iteration limit reached.', 409);
  const now = Date.now();
  withImmediateTx(wctx.db, tx => {
    /* v0.4.0 M1 暂停冻结：打回裁决照常记事件/迭代，但不置就绪、不派活；恢复时由追赶补派。 */
    const paused = isTaskPaused(tx.prepare('SELECT status,status_reason FROM tasks WHERE id=?').get(taskId));
    if (failedRunId) { closeRun(tx, failedRunId, 'failed', { verdict: 'reject', reason: String(reason).slice(0, 2000), by: String(by || '') }, now); if (fromNodeId) setNodeState(tx, fromNodeId, 'not_started', 0, null, now, true); }
    setNodeState(tx, n.id, 'not_started', paused ? 0 : 1, null, now);
    tx.prepare("UPDATE tasks SET status='running', outcome=NULL, closed_at=NULL, updated_at=? WHERE id=? AND status='completed'").run(now, taskId);
    tx.prepare("UPDATE agent_sessions SET status=CASE WHEN session_id IS NULL THEN 'planned' ELSE 'idle' END, closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
    tx.prepare('UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?').run(edge.id);
    recordRevision(tx, { taskId, nodeId: n.id, eventType: 'task.rework', from: 'completed', to: 'ready', note: `返工到 ${n.name}${reason ? `：${String(reason).slice(0, 200)}` : ''}`, payload: { nodeId: n.id, name: n.name, reason: String(reason).slice(0, 300) }, actorSession, actorKind });
    const causeId = nodeDispatchCause(tx, taskId, n.id), sess = sessionIdOfInstance(tx, n.assignee_session_id);
    /* v0.4.0 消息机制：返工不再通知 L1；被打回环节的执行者会从工人路径收到自己的 node.ready。 */
    if (sess && !paused) enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_session_id === tx.prepare('SELECT l1_session_id FROM tasks WHERE id=?').get(taskId)?.l1_session_id ? 'L1' : 'L2', type: 'node.ready', causeId, payload: { nodeName: n.name, requires: 'self', rework: reworkInfoOf(tx, taskId, n) || true } });
  });
  reconcileTasks(wctx.db);
}
export function applyHumanGateDomain(wctx: WorkspaceContext, runtime: any, p: any) {
  const verdict = String(p.verdict || '').trim(), actorSession = p.sessionId || p.actorSession || wctx.sessionId || null;
  assertCond(['approve', 'rework', 'abort'].includes(verdict), 'gate/verdict', 'verdict must be approve | rework | abort.');
  getTaskById(wctx.db, p.taskId);
  if (verdict === 'approve') return completeTaskDomain(wctx, { taskId: p.taskId, nodeId: p.nodeId, evidence: p.note || 'human gate approved', actorSession, actorKind: 'human' });
  if (verdict === 'abort') return terminateTaskDomain(wctx, runtime, { taskId: p.taskId, actorSession, actorKind: 'human' });
  const n = getTaskNode(wctx.db, p.taskId, p.nodeId), outgoing = wctx.db.prepare("SELECT to_node_id FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='rework' ORDER BY id").all(p.taskId, n.id);
  let targetNodeId: string | null = null;
  if (outgoing.length) {
    const wanted = p.targetNodeId ? String(p.targetNodeId) : null;
    assertCond(!wanted || outgoing.some((r: any) => r.to_node_id === wanted), 'gate/rework-target', '指定的打回目标不是本节点的返工边终点。');
    targetNodeId = wanted || outgoing[0].to_node_id;
  } else targetNodeId = wctx.db.prepare("SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'").all(p.taskId, n.id).find((r: any) => wctx.db.prepare("SELECT 1 FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(p.taskId, r.from_node_id))?.from_node_id || null;
  assertCond(targetNodeId, 'gate/rework', '工作流没有指向上游节点的 rework 边，无法打回；请改用通过或终止。', 409);
  applyReworkDomain(wctx, { taskId: p.taskId, targetNodeId, fromNodeId: n.id, reason: String(p.note || p.reason || '人工打回').slice(0, 500), by: actorSession || 'human', actorSession, actorKind: 'human' });
}

export function claimNodeDomain(wctx: WorkspaceContext, actor: any, p: any) {
  assertCond(actor.agentId, 'actor/no-agent', '本会话绑定没有 Agent 身份，不能领取节点；请由 L1 通过 piline_agent_bind 绑定 Agent（传 agentId 或 nodeId 自动推导）后再领取。', 403);
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId);
  /* v0.4.0 M1（D7）：暂停期间已就绪未领取的环节挡住——开新活的转移冻结。 */
  assertCond(!isTaskPaused(t), 'task/paused', '任务已暂停，恢复后再领取。', 409);
  assertCond(n.node_role === 'normal' || actor.role === 'L1', 'node/not-claimable', '开始/结束节点只能由任务负责人（L1）领取。', 409);
  if (actor.role === 'L1' && n.assignee_agent_id && n.template_node_key) assertCond(!(wctx.db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(t.graph_version_id, n.template_node_key)?.assignee_kind === 'agent' && n.assignee_agent_id !== t.l1_agent_id), 'node/for-l2', '[node/for-l2] 该 Node 指派给了具体 Agent（L2）；请派生 L2 并由其领取（piline_agent_bind 后由 L2 调用 piline_node_claim）。', 409);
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
    if (actor.agentInstanceId) tx.prepare("UPDATE agent_sessions SET status='running', last_active_at=? WHERE id=?").run(now, actor.agentInstanceId);
    const lastRun = tx.prepare('SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1').get(n.id), iteration = (lastRun?.iteration || 0) + 1;
    if (lastRun?.status === 'running') tx.prepare("UPDATE node_runs SET status='aborted', ended_at=? WHERE id=?").run(now, lastRun.id);
    const rt = effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), claimAgent = actor.agentId ? tx.prepare('SELECT * FROM agents WHERE id=?').get(actor.agentId) : null;
    insertRow(tx, 'node_runs', {
      id: randomUUID(), node_id: n.id, session_id: actor.agentInstanceId || null, iteration, status: 'running', started_at: now, skills_snapshot: JSON.stringify(rt.skills),
      prompt_snapshot: layeredPrompt({ projectPrompt: projectPromptOfDb(tx), agentPrompt: agentBasePrompt(claimAgent), task: t, dir, role: actor.role, agentName: rt.agentName || 'Agent', extraLines: l2HandoffLines(n) }),
    });
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.claim', to: 'running', note: `${actor.role} 领取租约（第 ${iteration} 次尝试）`, payload: { nodeId: n.id, displayId: n.display_id, by: actor.role, iteration }, actorSession: actor.sessionId, actorKind: 'agent' });
  });
  const node = wctx.db.prepare('SELECT * FROM nodes WHERE id=?').get(n.id);
  return { node: { ...node, statusLabel: statusOf(node.status), displayStatus: deriveNodeDisplayStatus(node, t) }, lease: { expiresAt: now + leaseMs }, by: actor.role };
}

export function completeNodeDomain(wctx: WorkspaceContext, actor: any, p: any, runtime: any = null) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId), evidence = String(p.evidence || '').trim(), verdict = String(p.verdict || 'pass').trim() || 'pass';
  assertCond(n.status !== 'completed', 'node/done', 'Node is already completed.', 409);
  assertCond(n.kind !== 'human', 'node/human-gate', '人工 Node 只能由用户通过 UI 确认；Agent 调用一律拒绝。', 403);
  assertCond(evidence, 'node/evidence', 'evidence is required to complete a node.');
  const lease = wctx.db.prepare('SELECT * FROM node_leases WHERE node_id=?').get(n.id);
  assertCond(lease && lease.session_id === actor.sessionId && lease.expires_at > Date.now(), 'node/lease', 'Claim the node first (piline_node_claim); the lease must be held by the caller.', 409);
  assertCond(['pass', 'reject'].includes(verdict), 'node/verdict', 'verdict must be pass | reject.');
  const run = wctx.db.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id);
  const by = String(actor.agentInstanceId || actor.sessionId || ''), now = Date.now(), withState = (extra: any) => ({ ...extra, state: loadScopedTaskState(wctx.db, t.id, new Date().toISOString()) });
  if (verdict === 'reject') {
    const reason = String(p.reason || '').trim(), targetKey = String(p.targetNodeKey || '').trim();
    assertCond(reason, 'node/reject-reason', 'reject requires a reason.');
    assertCond(targetKey, 'node/reject-target', 'reject requires targetNodeKey.');
    const target = mustGet(wctx.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(actor.taskId, targetKey), 'node/not-found', `Target node ${targetKey} not found in this task.`);
    const edge = wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(actor.taskId, n.id, target.id);
    if (edge && edge.current_iterations + 1 > edge.max_iterations) {
      withImmediateTx(wctx.db, tx => {
        closeRun(tx, run?.id, 'failed', { verdict: 'reject', reason: reason.slice(0, 2000), by }, now);
        setNodeState(tx, n.id, 'blocked', 0, 'failed', now);
        /* v0.4.0 M1（D14）：打回超限只让环节受阻，不再改任务状态；payload.limitExceeded 供 M3 派生「打回超限」关注标记。 */
        recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.reject', from: n.status, to: 'blocked', note: `打回超限（${edge.max_iterations} 次）：环节受阻`, payload: { displayId: n.display_id, reason: reason.slice(0, 300), limit: edge.max_iterations, limitExceeded: true }, actorSession: actor.sessionId, actorKind: 'agent' });
        escalateNotice(tx, t.id, n.id, `打回超限（${edge.max_iterations} 次）：${n.name} 已阻塞，拒绝原因：${reason.slice(0, 200)}`);
      });
      return withState({ rejected: true, blocked: true, reason });
    }
    applyReworkDomain(wctx, { taskId: actor.taskId, targetNodeId: target.id, fromNodeId: n.id, reason, by, actorSession: actor.sessionId, actorKind: 'agent', failedRunId: run?.id || null });
    return withState({ rejected: true, targetNodeId: target.id, reason });
  }
  if (n.kind === 'collab') {
    withImmediateTx(wctx.db, tx => {
      closeRun(tx, run?.id, 'completed', { verdict: 'pass', evidence: evidence.slice(0, 2000), pendingHuman: true, by }, now);
      setNodeState(tx, n.id, 'blocked', 0, 'human', now, true);
      const rev = recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.collab-wait', from: n.status, to: 'blocked', note: '人机节点交付，等人工确认', payload: { nodeId: n.id, displayId: n.display_id, evidence: evidence.slice(0, 300) }, actorSession: actor.sessionId, actorKind: 'agent' });
      escalateNotice(tx, t.id, n.id, `人机节点「${n.name}」已交付，等你确认：请在 PiLine 插件页的「待决策」卡片里裁决`);
      /* v0.4.0 消息机制：人机环节交付后不再叫醒 L1 去跑闸门；节点停在人工确认，由插件页的重决策卡片交给人。 */
    });
    return withState({ pendingHuman: true, nodeId: n.id, evidenceBytes: evidence.length });
  }
  closeRun(wctx.db, run?.id, 'completed', { verdict: 'pass', evidence: evidence.slice(0, 2000), by }, now);
  completeTaskDomain(wctx, { taskId: actor.taskId, nodeId: n.id, evidence, actorSession: actor.sessionId, actorKind: 'agent' }, runtime);
  return withState({ done: true, nodeId: n.id, evidenceBytes: evidence.length });
}
export function blockNodeDomain(wctx: WorkspaceContext, actor: any, p: any) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId), reason = String(p.reason || '').trim();
  assertCond(['external', 'failed'].includes(reason), 'node/block-reason', 'reason must be external | failed; human gates belong to the user.');
  assertCond(n.kind !== 'human', 'node/human-gate', 'Human gates cannot be blocked by agents.', 403);
  withImmediateTx(wctx.db, tx => {
    setNodeState(tx, n.id, 'blocked', 0, reason, Date.now(), true);
    const rev = recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.block', from: n.status, to: 'blocked', note: reason, payload: { nodeId: n.id, displayId: n.display_id, reason, note: String(p.note || '').slice(0, 300) }, actorSession: actor.sessionId, actorKind: 'agent' });
    /* v0.4.0 消息机制：执行者受阻不再通知 L1；写通知并出「任务受阻」卡片交给人。 */
    escalateNotice(tx, t.id, n.id, `环节「${n.name}」受阻（${reason}）：${String(p.note || '').slice(0, 160) || '执行者报告无法继续'}`);
  });
  return loadScopedTaskState(wctx.db, t.id, new Date().toISOString());
}

export function getTaskForAgentDomain(wctx: WorkspaceContext, actor: any, p: any = {}) {
  const t = getTaskById(wctx.db, actor.taskId), nodeId = p?.nodeId ? String(p.nodeId).trim() : '';
  const nodes = wctx.db.prepare(`SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ${nodeId ? 'AND n.id=?' : ''} ORDER BY n.display_id`).all(...(nodeId ? [t.id, nodeId] : [t.id]));
  const sessRows = wctx.db.prepare(
    `SELECT ai.session_key sessionKey, gs.name sessionName, ai.role kind, ai.agent_id agentId, COALESCE(NULLIF(a.display_name,''), a.name) agentName, ai.runtime_name runtimeName, ai.model
     FROM agent_sessions ai
     LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=? AND gs.key=ai.session_key
     LEFT JOIN agents a ON a.id=ai.agent_id
     WHERE ai.task_id=?
     ORDER BY (ai.role='L1') DESC, ai.seq, ai.spawned_at`,
  ).all(t.graph_version_id, t.id);
  const sessions = sessRows.map((r: any) => {
    const spec = splitProviderModel(r.model);
    return {
      sessionKey: r.sessionKey ?? null,
      sessionName: r.sessionName ?? null,
      kind: r.kind,
      agentId: r.agentId,
      agentName: r.agentName ?? null,
      runtimeName: r.runtimeName,
      model: spec ? `${spec.provider}/${spec.model}` : null,
      modelProvider: spec?.provider ?? null,
      modelId: spec?.model ?? null,
    };
  });
  return {
    task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, module: t.module, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
    sessions,
    nodes: nodes.map((n: any) => {
      const rt = effectiveNodeRuntime(wctx.db, wctx.globalDb, t.id, n);
      return {
        id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, displayStatus: deriveNodeDisplayStatus(n, t), isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName,
        sessionKey: rt.sessionKey ?? null, model: rt.model ?? null, modelProvider: rt.modelProvider ?? null, modelId: rt.modelId ?? null,
      };
    }),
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
  const next: any = { ...parseTaskNote(mustGet(wctx.db.prepare('SELECT id,note FROM tasks WHERE id=?').get(taskId), 'task.note/not-found', '任务不存在。').note) };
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
