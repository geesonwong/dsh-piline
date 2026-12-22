// 执行者侧节点操作（领取 / 完成 / 受阻）与任务笔记、工件、任务目录（拆分自 task-engine.ts，函数体逐字未变）。
import { randomUUID } from 'node:crypto';
import { PilineError, assertCond, mustGet } from '../core/errors.js';
import { insertRow, table, withImmediateTx, type Row } from '../core/db.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { recordRevision } from '../repo/session-repo.js';
import { getTaskById, insertArtifact, artifactListRows, loadScopedTaskState, nodesWithAssigneeName, parseTaskNote, sessionRowsOfTask, statusOf, taskArtifactRows } from '../repo/execution-repo.js';
import { requestsOf } from '../repo/collab-repo.js';
import { deriveNodeDisplayStatus, isTaskPaused } from '../../shared/status.js';
import { splitProviderModel } from '../../shared/wf-validate.js';
import { NOTE_KEY_MAX, noteKeyError } from '../../shared/note-key.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { ensureTaskDir, layeredPrompt, l2HandoffLines, taskTempPrompt } from './task-prompts.js';
import { effectiveNodeRuntime } from './task-skills.js';
import { closeRun, escalateNotice, requireOpenTaskNode, setNodeState } from './node-advance.js';
import { applyReworkDomain, completeTaskDomain } from './task-lifecycle.js';

export function claimNodeDomain(wctx: WorkspaceContext, actor: Row, p: Row) {
  assertCond(actor.agentId, 'actor/no-agent', '本会话绑定没有 Agent 身份，不能领取节点；请由 L1 通过 piline_agent_bind 绑定 Agent（传 agentId 或 nodeId 自动推导）后再领取。', 403);
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId);
  /* v0.4.0 M1（D7）：暂停期间已就绪未领取的环节挡住——开新活的转移冻结。 */
  assertCond(!isTaskPaused(t), 'task/paused', '任务已暂停，恢复后再领取。', 409);
  assertCond(n.node_role === 'normal' || actor.role === 'L1', 'node/not-claimable', '开始/结束节点只能由任务负责人（L1）领取。', 409);
  if (actor.role === 'L1' && n.assignee_agent_id && n.template_node_key) assertCond(!((table(wctx.db, 'node_assignments').findOne('graph_version_id=? AND node_key=?', t.graph_version_id, n.template_node_key)?.assignee_kind ?? null) === 'agent' && n.assignee_agent_id !== t.l1_agent_id), 'node/for-l2', '[node/for-l2] 该 Node 指派给了具体 Agent（L2）；请派生 L2 并由其领取（piline_agent_bind 后由 L2 调用 piline_node_claim）。', 409);
  assertCond(n.kind !== 'human', 'node/human-gate', 'Human nodes are confirmed by the user, not claimed by agents.', 403);
  assertCond(n.status !== 'completed', 'node/done', 'Node is already completed.', 409);
  assertCond(n.is_ready || n.status === 'running', 'node/not-ready', 'Node is not ready (dependencies pending).', 409);
  assertCond(!(actor.role === 'L2' && actor.nodeId && actor.nodeId !== n.id), 'actor/node', 'L2 can only claim its bound node.', 403);
  const dir = t.temp_dir || ensureTaskDir(wctx.workspace.path, t), now = Date.now(), leaseMs = Number(p.leaseMs) > 0 ? Number(p.leaseMs) : 1_800_000;
  withImmediateTx(wctx.db, tx => {
    const lease = table(tx, 'node_leases').findOne('node_id=?', n.id) || null;
    assertCond(!(lease && lease.session_id !== actor.sessionId && lease.expires_at > now), 'node/lease-held', `Node is leased by another session until ${lease ? new Date(lease.expires_at).toISOString() : ''}.`, 409);
    if (lease) table(tx, 'node_leases').delById(lease.id);
    insertRow(tx, 'node_leases', { id: randomUUID(), task_id: t.id, node_id: n.id, session_id: actor.sessionId, acquired_at: now, expires_at: now + leaseMs });
    table(tx, 'nodes').patch(n.id, { status: 'running', is_ready: 0, updated_at: now });
    if (actor.agentInstanceId) table(tx, 'agent_sessions').patch(actor.agentInstanceId, { status: 'running', last_active_at: now });
    const lastRun = table(tx, 'node_runs').findOne('node_id=? ORDER BY iteration DESC LIMIT 1', n.id) || null, iteration = (lastRun?.iteration || 0) + 1;
    if (lastRun?.status === 'running') table(tx, 'node_runs').patch(lastRun.id, { status: 'aborted', ended_at: now });
    const rt = effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), claimAgent = actor.agentId ? table(tx, 'agents').byId(actor.agentId) : null;
    insertRow(tx, 'node_runs', { id: randomUUID(), node_id: n.id, session_id: actor.agentInstanceId || null, iteration, status: 'running', started_at: now, skills_snapshot: JSON.stringify(rt.skills),
      prompt_snapshot: layeredPrompt({ projectPrompt: projectPromptOfDb(tx), agentPrompt: agentBasePrompt(claimAgent), task: t, dir, role: actor.role, agentName: rt.agentName || 'Agent', extraLines: l2HandoffLines(n) }) });
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.claim', to: 'running', note: `${actor.role} 领取租约（第 ${iteration} 次尝试）`, payload: { nodeId: n.id, displayId: n.display_id, by: actor.role, iteration }, actorSession: actor.sessionId, actorKind: 'agent' });
  });
  const node = table(wctx.db, 'nodes').byId(n.id);
  return { node: { ...node, statusLabel: statusOf(node.status), displayStatus: deriveNodeDisplayStatus(node, t) }, lease: { expiresAt: now + leaseMs }, by: actor.role };
}

export function completeNodeDomain(wctx: WorkspaceContext, actor: Row, p: Row, runtime: Row | null = null) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId), evidence = String(p.evidence || '').trim(), verdict = String(p.verdict || 'pass').trim() || 'pass';
  assertCond(n.status !== 'completed', 'node/done', 'Node is already completed.', 409);
  assertCond(n.kind !== 'human', 'node/human-gate', '人工 Node 只能由用户通过 UI 确认；Agent 调用一律拒绝。', 403);
  assertCond(evidence, 'node/evidence', 'evidence is required to complete a node.');
  const lease = table(wctx.db, 'node_leases').findOne('node_id=?', n.id) || null;
  assertCond(lease && lease.session_id === actor.sessionId && lease.expires_at > Date.now(), 'node/lease', 'Claim the node first (piline_node_claim); the lease must be held by the caller.', 409);
  assertCond(['pass', 'reject'].includes(verdict), 'node/verdict', 'verdict must be pass | reject.');
  const run = table(wctx.db, 'node_runs').findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", n.id) || null;
  const by = String(actor.agentInstanceId || actor.sessionId || ''), now = Date.now(), withState = (extra: Row) => ({ ...extra, state: loadScopedTaskState(wctx.db, t.id, new Date().toISOString()) });
  if (verdict === 'reject') {
    const reason = String(p.reason || '').trim(), targetKey = String(p.targetNodeKey || '').trim();
    assertCond(reason, 'node/reject-reason', 'reject requires a reason.');
    assertCond(targetKey, 'node/reject-target', 'reject requires targetNodeKey.');
    const target = mustGet(table(wctx.db, 'nodes').findOne('task_id=? AND template_node_key=?', actor.taskId, targetKey), 'node/not-found', `Target node ${targetKey} not found in this task.`);
    const edge = table(wctx.db, 'node_edges').findOne("task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'", actor.taskId, n.id, target.id);
    if (edge && edge.current_iterations + 1 > edge.max_iterations) {
      withImmediateTx(wctx.db, tx => {
        closeRun(tx, run?.id, 'failed', { verdict: 'reject', reason: reason.slice(0, 2000), by }, now);
        setNodeState(tx, n.id, 'blocked', 0, 'failed', now);
        recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.reject', from: n.status, to: 'blocked', note: `打回超限（${edge.max_iterations} 次）：环节受阻`, payload: { displayId: n.display_id, reason: reason.slice(0, 300), limit: edge.max_iterations, limitExceeded: true }, actorSession: actor.sessionId, actorKind: 'agent' });
        escalateNotice(tx, t.id, n.id, `打回超限（${edge.max_iterations} 次）：${n.name} 已阻塞，拒绝原因：${reason.slice(0, 200)}`, `打回超限（${edge.max_iterations} 次），拒绝原因：${reason.slice(0, 400)}`);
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
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.collab-wait', from: n.status, to: 'blocked', note: '人机节点交付，等人工确认', payload: { nodeId: n.id, displayId: n.display_id, evidence: evidence.slice(0, 300) }, actorSession: actor.sessionId, actorKind: 'agent' });
      escalateNotice(tx, t.id, n.id, `人机节点「${n.name}」已交付，等你确认：请在 PiLine 插件页的「待决策」卡片里裁决`);
      /* v0.4.0 消息机制：人机环节交付后不再叫醒 L1 去跑闸门；节点停在人工确认，由插件页的重决策卡片交给人。 */
    });
    return withState({ pendingHuman: true, nodeId: n.id, evidenceBytes: evidence.length });
  }
  closeRun(wctx.db, run?.id, 'completed', { verdict: 'pass', evidence: evidence.slice(0, 2000), by }, now);
  completeTaskDomain(wctx, { taskId: actor.taskId, nodeId: n.id, evidence, actorSession: actor.sessionId, actorKind: 'agent' }, runtime);
  return withState({ done: true, nodeId: n.id, evidenceBytes: evidence.length });
}

export function blockNodeDomain(wctx: WorkspaceContext, actor: Row, p: Row) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId), reason = String(p.reason || '').trim();
  assertCond(['external', 'failed'].includes(reason), 'node/block-reason', 'reason must be external | failed; human gates belong to the user.');
  assertCond(n.kind !== 'human', 'node/human-gate', 'Human gates cannot be blocked by agents.', 403);
  const waiting = requestsOf(wctx.db, 'ask').count("task_id=? AND node_id=? AND status IN ('pending','expired')", t.id, n.id);
  assertCond(!waiting, 'node/block-while-asking', '该环节有未回答的提问，请等待回答；提问不是受阻，不要调用 piline_node_block 把等待回答标成受阻。', 409);
  /* v0.6：受阻卡是给人的待办，必须写清「缺什么、需要人做什么」，且等待人回答/裁决不是受阻（那是 piline_ask_user 的事）。 */
  const note = String(p.note || '').trim();
  assertCond(note, 'node/block-note', '受阻必须用 note 写清楚：缺什么、卡在哪、需要人做什么，否则人无法处理这张卡。');
  const onlyWaiting = /(等|等待|盼|待).{0,12}(回答|答复|回复|裁决|拍板|决策|回话)|(等|等待).{0,6}(Geeson|用户|人类|人来|老板).{0,8}(决定|选择|确认|答复)|提问.{0,6}(未答|还没|没有回)/.test(note);
  assertCond(!onlyWaiting, 'node/block-is-waiting', '这是在等人回答或裁决，不是受阻：请改用 piline_ask_user 发起提问并结束回合等待回答，不要调用 piline_node_block。');
  withImmediateTx(wctx.db, tx => {
    setNodeState(tx, n.id, 'blocked', 0, reason, Date.now(), true);
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.block', from: n.status, to: 'blocked', note: reason, payload: { nodeId: n.id, displayId: n.display_id, reason, note: note.slice(0, 300) }, actorSession: actor.sessionId, actorKind: 'agent' });
    escalateNotice(tx, t.id, n.id, `环节「${n.name}」受阻（${reason}）：${note.slice(0, 160)}`, note.slice(0, 400));
  });
  return loadScopedTaskState(wctx.db, t.id, new Date().toISOString());
}

export function getTaskForAgentDomain(wctx: WorkspaceContext, actor: Row, p: Row = {}) {
  const t = getTaskById(wctx.db, actor.taskId), nodeId = p?.nodeId ? String(p.nodeId).trim() : '';
  const nodes = nodesWithAssigneeName(wctx.db, t.id, nodeId);
  const sessRows = sessionRowsOfTask(wctx.db, t.graph_version_id, t.id);
  const sessions = sessRows.map((r: Row) => { const spec = splitProviderModel(r.model); return { sessionKey: r.sessionKey ?? null, sessionName: r.sessionName ?? null, kind: r.kind, agentId: r.agentId, agentName: r.agentName ?? null, runtimeName: r.runtimeName, model: spec ? `${spec.provider}/${spec.model}` : null, modelProvider: spec?.provider ?? null, modelId: spec?.model ?? null }; });
  return {
    task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, module: t.module, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
    sessions,
    nodes: nodes.map((n: Row) => { const rt = effectiveNodeRuntime(wctx.db, wctx.globalDb, t.id, n); return { id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, displayStatus: deriveNodeDisplayStatus(n, t), isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName, sessionKey: rt.sessionKey ?? null, model: rt.model ?? null, modelProvider: rt.modelProvider ?? null, modelId: rt.modelId ?? null }; }),
    artifacts: taskArtifactRows(wctx.db, t.id),
    boundRole: actor.role, sessionId: actor.sessionId,
  };
}

export const taskNoteGetDomain = (wctx: WorkspaceContext, p: Row = {}) => { const row = mustGet(table(wctx.db, 'tasks').byId(String(p.taskId || '').trim()) || null, 'task.note/not-found', '任务不存在。'); return { taskId: row.id, note: parseTaskNote(row.note) }; };

export function taskNoteSetDomain(wctx: WorkspaceContext, p: Row = {}) {
  const taskId = String(p.taskId || '').trim(), patch = p.patch;
  assertCond(patch && typeof patch === 'object' && !Array.isArray(patch), 'task.note/invalid', 'patch 必须是单层对象（key → 字符串或 null）。');
  const entries = Object.entries(patch);
  assertCond(entries.length <= 200, 'task.note/invalid', `一次最多写入 200 个键（收到 ${entries.length}）。`);
  for (const [k, v] of entries) {
    /* 键名由各工作流自己的提示词约定，插件不规定命名：任意 Unicode 文字皆可（中英文都行），只限长度 1–64 个字符、不含控制字符。 */
  const keyError = noteKeyError(k);
  assertCond(!keyError, 'task.note/invalid', `笔记键「${k}」不合法：长度须为 1–${NOTE_KEY_MAX} 个字符，且不含控制字符或空白（${keyError}）。`);
    assertCond(v === null || typeof v === 'string', 'task.note/invalid', `笔记键「${k}」的值必须是字符串或 null（删除）。`);
    assertCond(typeof v !== 'string' || Buffer.byteLength(v, 'utf8') <= 4096, 'task.note/invalid', `笔记键「${k}」的值超过 4KB 上限（${typeof v === 'string' ? Buffer.byteLength(v, 'utf8') : 0} 字节）。`);
  }
  const next: Row = { ...parseTaskNote(mustGet(table(wctx.db, 'tasks').byId(String(taskId).trim()) || null, 'task.note/not-found', '任务不存在。').note) };
  for (const [k, v] of entries) { if (v === null) delete next[k]; else next[k] = v; }
  const total = Buffer.byteLength(JSON.stringify(next), 'utf8');
  assertCond(total <= 32768, 'task.note/too-large', `任务笔记总量超过 32KB 上限（${total} 字节），请精简或改用文件。`);
  assertCond(Object.keys(next).length <= 200, 'task.note/too-many', '任务笔记最多 200 个键。');
  withImmediateTx(wctx.db, tx => table(tx, 'tasks').patch(taskId, { note: JSON.stringify(next), updated_at: Date.now() }));
  return { taskId, note: next };
}

export function agentNoteDomain(wctx: WorkspaceContext, actor: Row, args: Row = {}) {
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

export function putArtifactDomain(wctx: WorkspaceContext, actor: Row, p: Row) {
  const t = getTaskById(wctx.db, actor.taskId), value = String(p.value ?? '');
  assertCond(value, 'artifact/value', 'value is required.');
  return { id: insertArtifact(wctx.db, { taskId: t.id, nodeId: p.nodeId || null, kind: p.kind || 'evidence', title: p.title || '', value, agentInstanceId: actor.agentInstanceId || null }), taskId: t.id };
}

export const listArtifactsDomain = (wctx: WorkspaceContext, actor: Row, p: Row = {}) =>
  artifactListRows(wctx.db, actor.taskId, Math.min(Number(p.limit) > 0 ? Number(p.limit) : 50, 200));

export function taskDirForDomain(wctx: WorkspaceContext, actor: Row) {
  const t = getTaskById(wctx.db, actor.taskId);
  let dir = t.temp_dir, created = false;
  if (!dir) { dir = ensureTaskDir(wctx.workspace.path, t); table(wctx.db, 'tasks').patch(t.id, { temp_dir: dir }); created = true; }
  return { taskId: t.id, dir, prompt: taskTempPrompt(t, dir, actor.role, ''), created };
}
