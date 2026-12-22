// 节点推进与派发（拆分自 task-engine.ts，函数体逐字未变）。
import { assertCond, mustGet } from '../core/errors.js';
import { table, withImmediateTx, type Row } from '../core/db.js';
import { type SqlDb } from '../repo/sql-types.js';
import { enqueueDispatch, recordRevision } from '../repo/session-repo.js';
import { getTaskById, flowSourceStatuses, maxRunIterationOf, reworkSumOf, edgeIterationsOf } from '../repo/execution-repo.js';
import { insertTaskEvent, insertTaskNotice, l1SessionOf, sessionIdOfInstance } from '../repo/collab-repo.js';
import { isTaskPaused } from '../../shared/status.js';
import { effectiveNodeRuntime } from './task-skills.js';

// ===== Shared SQL & dispatch helpers =====

export const getTaskNode = (db: SqlDb, taskId: unknown, nodeId: unknown, msg = 'Node not found.') => mustGet(table(db, 'nodes').findOne('id=? AND task_id=?', nodeId, taskId), 'node/not-found', msg);

export const closeRun = (tx: SqlDb, runId: string | undefined, status: string, result: Row, now = Date.now()) => { if (runId) table(tx, 'node_runs').patch(runId, { status, ended_at: now, result_json: JSON.stringify(result) }); };

export const setNodeState = (tx: SqlDb, nodeId: string, status: string, isReady: number, blockedReason: string | null, now: number, dropLease = false) => { table(tx, 'nodes').patch(nodeId, { status, is_ready: isReady, blocked_reason: blockedReason, updated_at: now }); if (dropLease) table(tx, 'node_leases').delWhere('node_id=?', nodeId); };
/** v0.4.0 消息机制：环节做不下去时标为受阻并交给人——不叫醒 L1，由插件页的「任务受阻」卡片承接。
    *  只对仍在运行的环节生效（幂等：已交付或已受阻的不动）。返回是否真的改了状态。 */

export function blockNodeForHuman(tx: SqlDb, taskId: string, node: Row, why: string): boolean {
  const now = Date.now(), run = table(tx, 'node_runs').findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", node.id);
  if (!run && node.status !== 'running') return false;
  if (run) closeRun(tx, run.id, 'failed', { verdict: 'blocked', reason: String(why).slice(0, 1000), by: 'engine' }, now);
  setNodeState(tx, node.id, 'blocked', 0, 'external', now, true);
  recordRevision(tx, { taskId, nodeId: node.id, eventType: 'node.block', from: 'running', to: 'blocked', note: String(why).slice(0, 300), actorKind: 'engine' });
  escalateNotice(tx, taskId, node.id, `环节「${node.name}」受阻：${String(why).slice(0, 200)}`, String(why).trim().slice(0, 400));
  return true;
}

const edgeIterations = (tx: SqlDb, taskId: string, nodeId: string) => edgeIterationsOf(tx, taskId, nodeId);
/** 一个环节派工单的完整内容：环节身份 + 提示词 + 该环节生效的 Skills 与模型（+ 若因被打回而重跑，附原因）。
 *  引擎代为派生 L2 时与 dispatchForTargets 共用这一份，保证两条路派出的活完全同构。 */

export function nodeReadyPayload(tx: SqlDb, _globalDb: SqlDb, task: Row, target: Row, rt: Row, requires: string) {
  const rework = reworkInfoOf(tx, task.id, target), feedback = collabFeedbackInfoOf(tx, task.id, target);
  return { nodeName: target.name, nodeRole: target.node_role, prompt: target.prompt || '', requires, sessionKey: rt.sessionKey, skills: rt.skills, model: rt.model, modelProvider: rt.modelProvider, modelId: rt.modelId, nodeSkills: rt.nodeSkills, ...(rework ? { rework } : {}), ...(feedback ? { feedback } : {}) };
}
/** 人机节点（collab）最近一次收到的补充意见：跟着该环节自己的 node.ready 走（含暂停后恢复的补派），
 *  让继续修改的人一眼看到「人补充了什么」。与 rework 无关：不占返工边、不计返工次数。 */
const collabFeedbackInfoOf = (tx: SqlDb, taskId: string, node: Row) => {
  const last = table(tx, 'task_events').findOne("task_id=? AND node_id=? AND type='node.collab-feedback' ORDER BY created_at DESC LIMIT 1", taskId, node.id);
  if (!last) return null;
  try { const p = JSON.parse(last.payload_json || '{}'); const text = String(p.feedback || '').trim(); return text ? { feedback: text.slice(0, 1000), feedbackAt: last.created_at } : null; } catch { return null; }
};
/** v0.4.0 消息机制：不再另发 node.rework 给 L1 转述——被打回的原因直接跟着该环节自己的 node.ready 走，
 *  重新执行的人一眼看到「为什么被打回、打回了几次」。取该节点最近一次被打回的记录（task.rework 记在被返工的节点上）。
 *  必须在该事件落库之后调用。 */

export const reworkInfoOf = (tx: SqlDb, taskId: string, node: Row) => {
  const last = table(tx, 'task_events').findOne("task_id=? AND node_id=? AND type='task.rework' ORDER BY created_at DESC LIMIT 1", taskId, node.id);
  if (!last) return null;
  try { const p = JSON.parse(last.payload_json); return { reworkReason: String(p.reason || '').slice(0, 500), reworkIteration: Number(edgeIterations(tx, taskId, node.id)), reworkedAt: last.created_at }; } catch { return null; }
};

export const flowDepsAllDone = (tx: SqlDb, taskId: string, nodeId: string) => { const inc = flowSourceStatuses(tx, taskId, nodeId); return inc.length > 0 && inc.every((x: Row) => x.status === 'completed'); };

const dispatchToL1 = (tx: SqlDb, taskId: string, nodeId: string | null, type: string, payload: Row, causeId: string, actorSession: unknown = null) => { const l1 = l1SessionOf(tx, taskId); if (l1) enqueueDispatch(tx, { taskId, nodeId, targetSessionId: l1, targetRole: 'L1', type, causeId, payload, ...(actorSession ? { actorSession } : {}) }); };

/* 受阻通知：title 是给人看的整句，body 是不带环节名前缀的原因原文（界面按结构化字段取用，不再解析文案）。 */
export const escalateNotice = (tx: SqlDb, taskId: string, nodeId: string | null, title: string, body = '') => insertTaskNotice(tx, { taskId, nodeId, actorSessionId: 'engine', kind: 'escalate', level: 'warn', title, body });

export const requireOpenTaskNode = (db: SqlDb, actor: Row, nodeId: string) => { const t = getTaskById(db, actor.taskId); assertCond(!['completed', 'terminated'].includes(t.status), 'task/closed', 'Task is already closed.', 409); return { t, n: getTaskNode(db, actor.taskId, nodeId) }; };

export function nodeDispatchCause(tx: SqlDb, taskId: string, nodeId: string): string {
  return `iter:${maxRunIterationOf(tx, nodeId) + 1}.rw:${reworkSumOf(tx, taskId, nodeId)}`;
}

/** 环节是否处于「打回了下游、在等显式重新就绪」：它最近一次相关记录是 node.reject（执行者打回）
 *  而不是 task.rework（下游裁决让它再试），且它的已用 rework 分支里还有未完成的节点。
 *  分支要沿已用过的 rework 边继续向下看：失败裁决人工节点选完分支后会 completed，
 *  但被它放行的快速修复节点还没完成（例如 H→r2b→r3 尚未走完），原节点仍必须等上游重新完成后
 *  由 completeTaskDomain 显式 flow 激活，不能沿旧 flow 前驱自动就绪。
 *  显式动作（applyReworkDomain 的「再试一次」、completeTaskDomain 的 flow 激活）不经 advanceReadyNodes。 */
function awaitingExplicitReady(tx: SqlDb, taskId: string, n: Row): boolean {
  const last = table(tx, 'task_events').findOne("task_id=? AND node_id=? AND type IN ('node.reject','task.rework') ORDER BY seq DESC LIMIT 1", taskId, n.id);
  if (last?.type !== 'node.reject') return false;
  const usedOut = (nodeId: string) => table(tx, 'node_edges').findAll("task_id=? AND from_node_id=? AND kind='rework' AND current_iterations>0", taskId, nodeId);
  const queue = usedOut(n.id).map((e: Row) => String(e.to_node_id)), seen = new Set<string>();
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const t = table(tx, 'nodes').byId(id);
    if (!t || t.status !== 'completed') return true;
    for (const e of usedOut(id)) queue.push(String(e.to_node_id));
  }
  return false;
}

function advanceReadyNodes(tx: SqlDb, task: Row, now: number, opts: { collect?: boolean } = {}) {
  let changed = 0;
  const targets: Row[] = [];
  for (const n of table(tx, 'nodes').findAll('task_id=?', task.id)) {
    const normal = n.node_role === 'normal' && n.status === 'not_started' && !n.is_ready;
    const end = n.node_role === 'end' && n.status !== 'completed' && !n.is_ready;
    if (!normal && !end) { if (opts.collect && n.status === 'not_started' && n.is_ready) targets.push(n); continue; }
    /* 执行者把自己打回到下游（如人工失败裁决）后，该环节只凭 flow 前驱完成不得自动重新就绪——
       要等下游的显式动作（再试一次的 rework，或上游重新完成后的 flow 激活）。见 awaitingExplicitReady。 */
    if (normal && awaitingExplicitReady(tx, task.id, n)) continue;
    if (!flowDepsAllDone(tx, task.id, n.id)) continue;
    if (n.kind === 'human') table(tx, 'nodes').patchWhere("id=? AND status='not_started'", { status: 'blocked', is_ready: 0, blocked_reason: 'human', updated_at: now }, n.id);
    else table(tx, 'nodes').patch(n.id, { is_ready: 1, updated_at: now });
    if (end) insertTaskEvent(tx, { taskId: task.id, nodeId: n.id, subject: 'task', type: 'task.reconciled', actorKind: 'engine', note: '重启恢复：End 置为就绪，等 L1 收口' });
    changed++;
    if (opts.collect) { const fresh = table(tx, 'nodes').byId(n.id); if (fresh && ((fresh.status === 'not_started' && fresh.is_ready) || (fresh.kind === 'human' && fresh.status === 'blocked'))) targets.push(fresh); }
  }
  return { changed, targets };
}

export function reconcileTasks(db: SqlDb): number {
  let changed = 0;
  const now = Date.now();
  withImmediateTx(db, tx => {
    for (const task of table(tx, 'tasks').findAll("status IN ('running','not_started','paused')")) {
      if (isTaskPaused(task) || !['running', 'not_started'].includes(task.status)) continue;
      changed += advanceReadyNodes(tx, task, now).changed;
    }
  });
  return changed;
}

export function dispatchForTargets(tx: SqlDb, globalDb: SqlDb, task: Row, targets: Row[], { completedNode = null, evidence = '', startNodeId = null, skipRevision = false }: Row = {}) {
  /* v0.4.0 M1：暂停冻结：暂停中的任务不派新活（收尾照常由各自路径先落库）。 */
  if (isTaskPaused(task)) return;
  for (const passed of targets) {
    const target = table(tx, 'nodes').byId(passed.id) || passed;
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
      escalateNotice(tx, task.id, target.id, `环节「${target.name}」受阻：指派的 Agent 已被删除，请在工作流里重新指派后再推进。`, '指派的 Agent 已被删除，请在工作流里重新指派后再推进。');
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

export const isContinuableProvider = (p: Row): boolean => !!(p && (p.continuable === true || p.prepareContinuable));

export const isContinuableSpawnProvider = (p: Row): boolean => isContinuableProvider(p) && p.inheritsParentContext !== true;

export function resolveContinuableProvider(runtime: Row): string | null {
  const sub = runtime?.subagents;
  if (!sub) return null;
  const candidates = [...new Set([runtime.continuableProvider, 'spawn', 'local', 'default', 'anthropic'].filter(Boolean))] as string[];
  for (const pred of [isContinuableSpawnProvider, isContinuableProvider]) for (const name of candidates) {
    try { if (pred(sub.getProvider?.(name))) { runtime.continuableProvider = name; return name; } } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  }
  return null;
}

export function catchUpAfterResume(tx: SqlDb, globalDb: SqlDb, task: Row, now: number): number {
  const { changed, targets } = advanceReadyNodes(tx, task, now, { collect: true });
  if (targets.length) dispatchForTargets(tx, globalDb, task, targets, { skipRevision: true });
  return changed;
}
