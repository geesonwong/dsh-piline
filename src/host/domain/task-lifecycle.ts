// 任务生命周期：创建 / 升级 / 启动 / 运行 / 完成 / 受阻解除 / 终止 / 暂停恢复 / 返工 / 人工闸门（拆分自 task-engine.ts，函数体逐字未变）。
import { randomUUID } from 'node:crypto';
import { assertCond, mustGet } from '../core/errors.js';
import { insertRow, table, withImmediateTx, type Row } from '../core/db.js';
import { type SqlDb } from '../repo/sql-types.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch, recordRevision } from '../repo/session-repo.js';
import { sessionKeyOf } from '../repo/design-repo.js';
import { getTaskById, loadScopedTaskState, padDisplayId, closeAllTaskSessionsKeep, flowTargetsOf, l1SessionIdJoined, reopenTaskSessions, incEdgeIteration, assignmentSlugRows, l1SlugRowOf, insertArtifact } from '../repo/execution-repo.js';
import { insertTaskEvent, sessionIdOfInstance } from '../repo/collab-repo.js';
import { isProviderModel, splitProviderModel } from '../../shared/wf-validate.js';
import { isTaskPaused } from '../../shared/status.js';
import { archiveTopLevelSession, canOpenTopLevelL1, cancelTopLevelSession, isTopLevelL1, openL1TopLevelSession } from './l1-session.js';
import { assertWorkspaceGraphId, firstAvailableAgent, instanceHandleOf, instanceRoleToken, l1DisplayName, templateGuardError } from './agent.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { normalizeCycle, normalizeDescription, normalizeModule, normalizePriority } from './task-fields.js';
import { ensureTaskDir, layeredPrompt, l1ProtocolLines } from './task-prompts.js';
import { assertSkillsAvailable, assertTaskSkillsAvailableDomain, effectiveNodeRuntime, liveAgentId, pendingSkillsForVersion, sessionModelOf } from './task-skills.js';
import { catchUpAfterResume, closeRun, dispatchForTargets, escalateNotice, flowDepsAllDone, getTaskNode, nodeDispatchCause, nodeReadyPayload, reconcileTasks, reworkInfoOf, setNodeState } from './node-advance.js';

function validateCreateTaskInput(wctx: WorkspaceContext, p: Row) {
  const graphId = p.graphId, title = String(p.title || '').trim();
  assertCond(graphId && title, 'task/invalid', 'Graph and title are required.');
  assertWorkspaceGraphId(graphId);
  if (!table(wctx.db, 'graphs').exists('id=?', graphId) && wctx.globalDb && table(wctx.globalDb, 'global_graphs').exists('id=? AND archived_at IS NULL', graphId)) templateGuardError('graph', graphId);
  const version = mustGet(table(wctx.db, 'graph_versions').findOne("graph_id=? AND status='published' ORDER BY version DESC LIMIT 1", graphId) || null, 'graph/unpublished', 'Publish a workflow version before creating a task.', 400);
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
  return { graph: table(wctx.db, 'graphs').byId(graphId) || null, version, title, description, priority: normalizePriority(p.priority), cycle: normalizeCycle(p.cycle), module: normalizeModule(p.module), sessionModels };
}

/* v0.4 M2：任务的会话清单。M1 起每个版本都应有 graph_sessions（迁移回填 + 写路径生成）；
   缺失时（防御）按指派在内存里推导，不回写（已发布版本不可变）。 */

function effectiveSessionsFor(tx: SqlDb, versionId: string): Array<{ key: string; kind: string; agent_id: string | null; model: string }> {
  const l1AgentId = table(tx, 'graph_versions').byId(versionId)?.default_l1_agent_id || null;
  const rows = table(tx, 'graph_sessions').findAll('graph_version_id=? ORDER BY created_at, key', versionId);
  if (rows.length) return rows.map((r: Row) => ({ ...r, model: String(r.model || '').trim() }));
  /* v0.4 M5：默认名 = 层级 + Agent slug（与 autoGraphSessions / 022 迁移同规则）。 */
  const l1Slug = l1SlugRowOf(tx, l1AgentId);
  const out: Array<{ key: string; kind: string; agent_id: string | null; name: string; model: string }> = [{ key: 'l1', kind: 'l1_owner', agent_id: null, name: l1Slug ? `L1 ${l1Slug}` : 'L1', model: '' }];
  const seen = new Set<string>(), nameCount = new Map<string, number>();
  for (const a of assignmentSlugRows(tx, versionId)) {
    if (a.assignee_kind === 'agent' && a.agent_id && a.agent_id !== l1AgentId) { const k = sessionKeyOf(a.agent_id); if (!seen.has(k)) { seen.add(k); const n = (nameCount.get(a.slug) || 0) + 1; nameCount.set(a.slug, n); out.push({ key: k, kind: 'agent', agent_id: a.agent_id, name: `L2 ${a.slug}` + (n > 1 ? ` ${n}` : ''), model: '' }); } }
    else if (a.assignee_kind === 'human' && !out.some(x => x.kind === 'human')) out.push({ key: 'human', kind: 'human', agent_id: a.agent_id || null, name: 'human', model: '' });
  }
  return out;
}

export function createTaskRowDomain(wctx: WorkspaceContext, p: Row) {
  const { graph, version, title, description, priority, cycle, module, sessionModels } = validateCreateTaskInput(wctx, p), taskId = randomUUID();
  const created = withImmediateTx(wctx.db, tx => {
    const l1AgentId = liveAgentId(tx, version.default_l1_agent_id) || firstAvailableAgent(tx, 'workspace');
    const seq = table(tx, 'workspace_meta').byId(1)?.next_task_seq;
    table(tx, 'workspace_meta').patch(1, { next_task_seq: Number(seq) + 1, updated_at: Date.now() });
    const displayId = `T${String(seq).padStart(3, '0')}`, l1Agent = table(tx, 'agents').byId(l1AgentId);
    const addInst = (extra: Record<string, any>) => { const id = randomUUID(); insertRow(tx, 'agent_sessions', { id, workspace_id: wctx.workspaceId, task_id: taskId, session_key: null, role: 'L2', parent_session_id: null, agent_id: null, session_id: null, status: 'planned', last_active_at: null, model: '', display_name: '', runtime_name: '', seq: 0, is_task_owner: 0, spawned_at: Date.now(), closed_at: null, ...extra }); return id; };
    insertRow(tx, 'tasks', { id: taskId, workspace_id: wctx.workspaceId, display_id: displayId, root_session_id: 'piline', graph_id: graph.id, graph_version_id: version.id, title, description, l1_agent_id: l1AgentId, priority, cycle, module });
    const sessRows = effectiveSessionsFor(tx, version.id), l1Sess = sessRows.find(s => s.kind === 'l1_owner' || s.key === 'l1') || null;
    const pickModel = (sessionKey: string, defaultModel: string) => (sessionModels && Object.prototype.hasOwnProperty.call(sessionModels, sessionKey) ? sessionModels[sessionKey] : String(defaultModel || '').trim());
    const l1Handle = instanceHandleOf(displayId, instanceRoleToken(l1Agent));
    const l1InstId = addInst({ agent_id: l1AgentId, role: 'L1', is_task_owner: 1, seq: 0, runtime_name: l1Handle, display_name: l1DisplayName(displayId, title), session_key: 'l1', model: pickModel('l1', l1Sess?.model || '') });
    table(tx, 'tasks').patch(taskId, { l1_session_id: l1InstId });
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
      const a = table(tx, 'agents').byId(aid);
      if (a?.kind !== 'agent' || a.deleted_at) { instBySession.set(s.key, null); continue; }
      const base = instanceHandleOf(displayId, instanceRoleToken(a));
      let handle = base;
      for (let i = 2; usedHandles.has(handle); i++) handle = `${base}_${i}`;
      usedHandles.add(handle);
      const id = addInst({ agent_id: aid, role: 'L2', is_task_owner: 0, seq: l2Seq++, runtime_name: handle, display_name: a.display_name || a.name, session_key: s.key, model: pickModel(s.key, s.model || '') });
      instBySession.set(s.key, id);
    }
    const assign = new Map<string, any>(table(tx, 'node_assignments').findAll('graph_version_id=?', version.id).map((a: Row) => [a.node_key, a])), ids = new Map<string, string>();
    let normal = 0;
    for (const n of table(tx, 'graph_nodes').findAll('graph_version_id=? ORDER BY sort_order, id', version.id)) {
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
    for (const e of table(tx, 'graph_edges').findAll('graph_version_id=?', version.id)) insertRow(tx, 'node_edges', { id: randomUUID(), task_id: taskId, from_node_id: ids.get(e.from_key), to_node_id: ids.get(e.to_key), kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label });
    insertTaskEvent(tx, { taskId, type: 'task.create', note: `从 ${graph.name} 创建` });
    return table(tx, 'tasks').byId(taskId);
  });
  const dir = ensureTaskDir(wctx.workspace.path, created);
  table(wctx.db, 'tasks').patch(taskId, { temp_dir: dir });
  return { ...created, temp_dir: dir };
}

/** v0.6（Geeson 2026-12-18 定 D1-A/D2-A/D3-A）：已有任务手动升级到工作流最新已发布版本。
 *  只替换**未开始**的环节；进行中 / 受阻 / 待确认 / 已完成的一律不动；旧版本有、新版本没有且未开始的环节删除；
 *  连线整体按新版本重建；任务记一条 task.upgrade 事件（含变更清单）。confirm=false 只返回差异预览。 */
const UPGRADE_FROZEN = new Set(['running', 'blocked', 'completed']);

export function upgradeTaskDomain(wctx: WorkspaceContext, p: Row) {
  const t = getTaskById(wctx.db, String(p.taskId || ''));
  assertCond(t, 'upgrade/task', 'Task not found.', 404);
  assertCond(!['completed', 'terminated'].includes(String(t.status)), 'upgrade/closed', '任务已结束，不能再升级工作流。', 409);
  const target = String(p.versionId || '').trim();
  const latest = target
    ? table(wctx.db, 'graph_versions').findOne('id=? AND graph_id=? AND status=?', target, t.graph_id, 'published')
    : table(wctx.db, 'graph_versions').findOne("graph_id=? AND status='published' ORDER BY version DESC LIMIT 1", t.graph_id);
  assertCond(latest, 'upgrade/version', '这个工作流没有可用的已发布版本。', 409);
  assertCond(latest.id !== t.graph_version_id, 'upgrade/uptodate', '任务已经在这个工作流版本上。', 409);
  const graph = table(wctx.db, 'graphs').byId(t.graph_id), now = Date.now();
  const taskNodes = table(wctx.db, 'nodes').findAll('task_id=?', t.id);
  const byKey = new Map<string, Row>(taskNodes.filter((n: Row) => n.template_node_key).map((n: Row) => [n.template_node_key, n]));
  const newNodes = table(wctx.db, 'graph_nodes').findAll('graph_version_id=? ORDER BY sort_order, id', latest.id);
  const added: string[] = [], replaced: string[] = [], deleted: string[] = [], kept: string[] = [];
  for (const n of newNodes) {
    const cur = byKey.get(n.key);
    if (!cur) added.push(`${n.name}（${n.key}）`);
    else if (UPGRADE_FROZEN.has(String(cur.status))) kept.push(cur.name);
    else replaced.push(cur.name);
  }
  for (const n of taskNodes) if (n.node_role === 'normal' && !newNodes.some((x: Row) => x.key === n.template_node_key)) {
    if (UPGRADE_FROZEN.has(String(n.status))) kept.push(n.name); else deleted.push(n.name);
  }
  const summary = { taskId: t.id, fromVersionId: t.graph_version_id, toVersionId: latest.id, toVersion: latest.version, graphName: graph?.name || '', added, replaced, deleted, kept };
  if (!p.confirm) return { confirmationNeeded: true, ...summary, message: `将把任务升级到 ${graph?.name || '工作流'} v${latest.version}；请确认后带 confirm:true 重试。` };
  withImmediateTx(wctx.db, tx => {
    const instBySession = new Map<string, string | null>();
    for (const r of table(tx, 'agent_sessions').findAll('task_id=? AND session_key IS NOT NULL', t.id)) if (!instBySession.has(r.session_key)) instBySession.set(r.session_key, r.id);
    const usedHandles = new Set(table(tx, 'agent_sessions').findAll('task_id=?', t.id).map((r: Row) => r.runtime_name).filter(Boolean));
    const l1InstId = t.l1_session_id || null;
    const instanceFor = (a: Row | null, kind: string): string | null => {
      if (kind === 'human' || !a) return null;
      if (a.assignee_kind === 'l1_owner') return l1InstId;
      const sk = a.session_key || (a.assignee_kind === 'agent' && a.agent_id ? sessionKeyOf(a.agent_id) : null);
      if (!sk) return null;
      if (instBySession.has(sk)) return instBySession.get(sk)!;
      const ag = a.agent_id ? table(tx, 'agents').byId(a.agent_id) : null;
      if (!ag || ag.kind !== 'agent' || ag.deleted_at) { instBySession.set(sk, null); return null; }
      const base = instanceHandleOf(t.display_id, instanceRoleToken(ag));
      let handle = base; for (let i = 2; usedHandles.has(handle); i++) handle = `${base}_${i}`;
      usedHandles.add(handle);
      const id = randomUUID(), l2Seq = table(tx, 'agent_sessions').count("task_id=? AND role='L2'", t.id) + 1;
      insertRow(tx, 'agent_sessions', { id, workspace_id: wctx.workspaceId, task_id: t.id, session_key: sk, role: 'L2', parent_session_id: l1InstId, agent_id: ag.id, session_id: null, status: 'planned', last_active_at: null, model: String(a.model_json ?? '').replace(/^"|"$/g, ''), display_name: ag.display_name || ag.name, runtime_name: handle, seq: l2Seq, is_task_owner: 0, spawned_at: now, closed_at: null });
      instBySession.set(sk, id);
      return id;
    };
    const assign = new Map<string, Row>(table(tx, 'node_assignments').findAll('graph_version_id=?', latest.id).map((a: Row) => [a.node_key, a]));
    const ids = new Map<string, string>();
    let maxSeq = Math.max(0, ...taskNodes.filter((n: Row) => n.node_role === 'normal').map((n: Row) => Number(n.display_id) || 0));
    for (const n of taskNodes) if (!UPGRADE_FROZEN.has(String(n.status)) && n.node_role === 'normal' && !newNodes.some((x: Row) => x.key === n.template_node_key)) table(tx, 'nodes').delById(n.id);
    for (const n of newNodes) {
      const cur = byKey.get(n.key), a = n.node_role === 'normal' ? assign.get(n.key) || null : null;
      if (!cur) {
        const id = randomUUID(); ids.set(n.key, id);
        const aid = n.node_role === 'normal' ? (a?.assignee_kind === 'l1_owner' ? t.l1_agent_id : a?.agent_id || null) : null;
        insertRow(tx, 'nodes', { id, task_id: t.id, display_id: n.node_role === 'start' ? 'S' : n.node_role === 'end' ? 'E' : String(++maxSeq), template_node_key: n.key, name: n.name, kind: n.kind, node_role: n.node_role, status: 'not_started', is_ready: 0, assignee_agent_id: aid, assignee_session_id: instanceFor(a, n.kind), prompt: n.prompt, skills_json: n.skills_json || '[]', layout_x: n.layout_x, layout_y: n.layout_y });
        continue;
      }
      ids.set(n.key, cur.id);
      if (UPGRADE_FROZEN.has(String(cur.status))) continue;
      const aid = n.node_role === 'normal' ? (a?.assignee_kind === 'l1_owner' ? t.l1_agent_id : a?.agent_id || null) : null;
      table(tx, 'nodes').patch(cur.id, { name: n.name, kind: n.kind, prompt: n.prompt, skills_json: n.skills_json || '[]', layout_x: n.layout_x, layout_y: n.layout_y, assignee_agent_id: aid, assignee_session_id: instanceFor(a, n.kind), updated_at: now });
    }
    /* 连线整体按新版本重建；任务未开始/暂停时不置就绪，保持原冻结语义。 */
    table(tx, 'node_edges').delWhere('task_id=?', t.id);
    for (const e of table(tx, 'graph_edges').findAll('graph_version_id=?', latest.id)) {
      const from = ids.get(e.from_key), to = ids.get(e.to_key);
      if (from && to) insertRow(tx, 'node_edges', { id: randomUUID(), task_id: t.id, from_node_id: from, to_node_id: to, kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label });
    }
    for (const n of table(tx, 'nodes').findAll("task_id=? AND status='not_started' AND is_ready=1", t.id)) if (!flowDepsAllDone(tx, t.id, n.id)) table(tx, 'nodes').patch(n.id, { is_ready: 0, updated_at: now });
    table(tx, 'tasks').patch(t.id, { graph_version_id: latest.id, updated_at: now });
    recordRevision(tx, { taskId: t.id, eventType: 'task.upgrade', note: `任务升级到 ${graph?.name || '工作流'} v${latest.version}：新增 ${added.length}、替换 ${replaced.length}、删除 ${deleted.length}、保留 ${kept.length}`, payload: { ...summary }, actorKind: 'human' });
  });
  reconcileTasks(wctx.db);
  return { ...summary, upgraded: true, state: loadScopedTaskState(wctx.db, t.id, new Date().toISOString()) };
}

export async function runTaskDomain(hostCtx: Row, wctx: WorkspaceContext, runtime: Row | null, p: Row = {}, callerAgent: Row | null = null, signal: unknown = null) {
  let task: Row;
  if (p.taskId) { task = getTaskById(wctx.db, p.taskId); await assertTaskSkillsAvailableDomain(hostCtx, wctx, task.id); }
  else { const v = validateCreateTaskInput(wctx, p); await assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForVersion(wctx.db, wctx.globalDb, v.version)); task = createTaskRowDomain(wctx, p); }
  startTaskDomain(wctx, task.id);
  task = getTaskById(wctx.db, task.id);
  const result: Row = { taskId: task.id, displayId: padDisplayId(task.display_id), tempDir: task.temp_dir, l1SessionId: null, provider: null, l1Pending: false };
  const pending = (reason: string) => ({ ...result, l1Pending: true, reason });
  if (!callerAgent) return pending('没有可用的 live 调用者，Task 已创建并启动，L1 待绑定');
  if (!canOpenTopLevelL1(runtime)) return pending('宿主未提供顶层会话接口（sessionController），L1 未启动');
  const l1Inst = task.l1_session_id ? table(wctx.db, 'agent_sessions').byId(task.l1_session_id) : null;
  const l1Agent = table(wctx.db, 'agents').byId(task.l1_agent_id), l1SessKey = l1Inst?.session_key || 'l1';
  const rawL1 = l1Inst ? String(l1Inst.model || '').trim() : (sessionModelOf(wctx.db, task.graph_version_id, l1SessKey) || ''), l1Spec = splitProviderModel(rawL1);
  const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(l1Agent), task, dir: task.temp_dir, role: 'L1', agentName: l1Agent?.display_name || l1Agent?.name || 'L1', extraLines: l1ProtocolLines() });
  withImmediateTx(wctx.db, tx => recordRevision(tx, { taskId: task.id, eventType: 'task.l1-start-prompt', payload: { prompt: promptText } }));
  /* v0.4.0：L1 是同一工作区里与主对话平级的顶层会话（不再是主会话的子代理）。
     在工作区新建会话 → 命名为「任务号 标题」→ 设模型 → 派工单作为第一条消息。 */
  let opened: { sessionId: string; modelApplied: boolean };
  try {
    opened = await openL1TopLevelSession(wctx, runtime, { title: `${padDisplayId(task.display_id)} ${task.title}`.trim(), prompt: promptText, model: l1Spec || null, signal: signal || runtime?.signal || AbortSignal.timeout(30000) });
  } catch (e) { return pending(`L1 顶层会话启动失败：${String((e as { message?: string })?.message || e).slice(0, 300)}`); }
  result.l1SessionId = opened.sessionId; result.provider = 'session'; result.l1Form = 'session'; result.modelApplied = opened.modelApplied;
  withImmediateTx(wctx.db, tx => {
    const now = Date.now();
    table(tx, 'agent_sessions').patchWhere('id=? AND session_id IS NULL', { session_id: result.l1SessionId, status: 'idle', last_active_at: now, closed_at: null }, task.l1_session_id);
    /* L1 顶层会话有了 DSH session id 之后，把本任务 L2 行的 parent_session_id 指过去（树靠它分层）。 */
    table(tx, 'agent_sessions').patchWhere("task_id=? AND role='L2' AND parent_session_id IS NULL", { parent_session_id: result.l1SessionId }, task.id);
    dispatchForTargets(tx, wctx.globalDb, task, table(tx, 'nodes').findAll("task_id=? AND is_ready=1 AND status='not_started'", task.id), { completedNode: null });
  });
  return result;
}

export function startTaskDomain(wctx: WorkspaceContext, taskId: string) {
  const t = getTaskById(wctx.db, taskId), now = Date.now();
  withImmediateTx(wctx.db, tx => {
    if (t.status === 'not_started') table(tx, 'tasks').patch(t.id, { status: 'running', updated_at: now });
    const start = table(tx, 'nodes').findOne("task_id=? AND node_role='start'", t.id) || null;
    if (start && start.status !== 'completed') table(tx, 'nodes').patchWhere("id=? AND status='not_started'", { is_ready: 1, updated_at: now }, start.id);
    dispatchForTargets(tx, wctx.globalDb, { ...t, status: 'running' }, start ? [table(tx, 'nodes').byId(start.id)] : [], { completedNode: null, startNodeId: start?.id });
  });
}

export function completeTaskDomain(wctx: WorkspaceContext, p: Row, runtime: Row | null = null) {
  const t = getTaskById(wctx.db, p.taskId), n = getTaskNode(wctx.db, p.taskId, p.nodeId, 'Task or node not found.'), now = Date.now();
  withImmediateTx(wctx.db, tx => {
    const paused = isTaskPaused(table(tx, 'tasks').byId(t.id));
    setNodeState(tx, n.id, 'completed', 0, null, now, true);
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.complete', from: n.status, to: 'completed', payload: { nodeId: n.id, displayId: n.display_id || '', name: n.name, evidence: String(p.evidence || '').slice(0, 500) }, actorSession: p.actorSession ?? null, actorKind: p.actorKind ?? null });
    const advanced: Row[] = [];
    /* v0.4.0 M1 暂停冻结：收尾动作照常（环节完成、事件、结束节点可收口任务），但不置下游 is_ready、不派活。 */
    if (!paused) for (const target of flowTargetsOf(tx, t.id, n.id)) {
      if (!flowDepsAllDone(tx, t.id, target.id)) continue;
      advanced.push(target);
      (target.kind === 'human' ? table(tx, 'nodes').patchWhere("id=? AND status='not_started'", { status: 'blocked', is_ready: 0, blocked_reason: 'human', updated_at: now }, target.id) : table(tx, 'nodes').patchWhere("id=? AND status='not_started'", { is_ready: 1, updated_at: now }, target.id));
    }
    const fresh = table(tx, 'tasks').byId(t.id);
    if (n.node_role === 'end') {
      /* D9：暂停中正好是结束环节跑完 → 任务直接 completed（终态，不再有下游可推进）。 */
      table(tx, 'tasks').patch(t.id, { status: 'completed', outcome: n.outcome || 'success', completed_end_node_id: n.id, closed_at: now, updated_at: now });
      table(tx, 'agent_sessions').patchWhere("task_id=? AND status IN ('planned','running','idle')", { status: 'closed', closed_at: now }, t.id);
      insertTaskEvent(tx, { taskId: t.id, nodeId: n.id, type: 'task.complete', note: '收尾节点由任务负责人完成' });
    } else table(tx, 'tasks').patch(t.id, { updated_at: now });
    if (!paused) dispatchForTargets(tx, wctx.globalDb, fresh, n.node_role === 'end' ? [] : advanced, { completedNode: n, evidence: p.evidence || '', skipRevision: true });
  });
  /* v0.4.0 D3-A：任务完成后自动归档顶层 L1 会话，保持侧边栏干净；会话本身保留可找回。 */
  if (n.node_role === 'end' && runtime) {
    const l1 = l1SessionIdJoined(wctx.db, t.id);
    if (l1 && isTopLevelL1(wctx.db, l1)) void archiveTopLevelSession(runtime, String(l1)).catch(() => {});
  }
}
/** 受阻卡的「解除」（Geeson D1-A，2026-12-13）：按受阻原因分四类动作。只对**受阻且不是在等人裁决**的环节生效；
 *  每个动作都记事件 + 通知，让「谁在什么时候把卡解掉了」在任务轨迹里可查。返回 scopedState 供面板刷新。 */

const runningRunOf = (tx: SqlDb, nodeId: string) => table(tx, 'node_runs').findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", nodeId)?.id ?? null;
const clearBlocked = (tx: SqlDb, n: Row, now: number, close: { status: string; result: Row } | null, nextStatus: string, nextReady: number) => {
  if (close) closeRun(tx, runningRunOf(tx, n.id), close.status, close.result, now);
  table(tx, 'node_leases').delWhere('node_id=?', n.id);
  setNodeState(tx, n.id, nextStatus, nextReady, null, now);
};

export function resolveBlockedDomain(wctx: WorkspaceContext, runtime: Row | null, p: Row) {
  const action = String(p?.action || '').trim();
  assertCond(['resume', 'respawn', 'reassign', 'skip', 'terminate'].includes(action), 'resolve/action', '未知的解除动作。', 400);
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
      clearBlocked(tx, n, now, { status: 'completed', result: { verdict: 'skipped', by: 'human', reason: note || '人工跳过' } }, 'completed', 0);
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.skip', from: 'blocked', to: 'completed', note: `人工跳过受阻环节「${n.name}」${note ? `：${note}` : ''}`, actorKind: 'human' });
      insertArtifact(tx, { taskId: t.id, nodeId: n.id, kind: 'decision', title: `跳过「${n.name}」`, value: `人工判定该环节可不做，流程继续。${note ? `说明：${note}` : ''}` });
    });
  } else if (action === 'respawn') {
    /* 派生新会话（Geeson 2026-12-15）= 人确认放弃当前反复崩溃的执行会话：实例回到「无会话」，环节退回就绪，
     * 巡检用**同一个 Agent** 派生新会话并直接派活（新会话从头接手，旧会话的上下文不再沿用）。 */
    assertCond(n.assignee_session_id && n.assignee_session_id !== t.l1_session_id, 'resolve/not-l2', '这个环节没有独立的执行会话，无法派生新会话；请改用「已就绪，继续」。', 409);
    withImmediateTx(wctx.db, tx => {
      const previousSessionId = sessionIdOfInstance(tx, n.assignee_session_id);
      clearBlocked(tx, n, now, { status: 'failed', result: { verdict: 'respawned', by: 'human' } }, 'not_started', paused ? 0 : 1);
      table(tx, 'agent_sessions').patch(n.assignee_session_id, { session_id: null, status: 'planned', closed_at: null });
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.respawn', from: 'blocked', to: 'ready', note: `人工确认派生新会话接手「${n.name}」${note ? `：${note}` : ''}`, payload: { previousSessionId, deferred: paused }, actorKind: 'human' });
    });
  } else if (action === 'reassign') {
    /* 重新指派 = 换人重做。实例是按**工作流会话**建的（不是按 Agent），所以只能改派给本任务里已有会话的 Agent：
     *  把环节指向那个现成实例（会话还在就直接派活，否则由巡检派生），引擎随后用新执行者重做。
     *  指派给没有会话的 Agent 需要凭空建实例，这里明确拒绝而不是留下一个谁也不会接的环节。 */
    const agentId = String(p.agentId || '').trim(), agent = agentId ? table(wctx.db, 'agents').findOne('id=? AND deleted_at IS NULL', agentId) || null : null;
    assertCond(agent, 'resolve/agent', '要指派的 Agent 不存在或已被删除。', 404);
    /* 「改派给当前责任人」先判，且按 Agent 比：环节可能由 L1 自己负责（它没有 L2 实例），
       放到后面才判会变成误导性的「没有会话」。 */
    const ownerAgentId = n.assignee_session_id ? (table(wctx.db, 'agent_sessions').byId(n.assignee_session_id)?.agent_id ?? null) : n.assignee_agent_id;
    assertCond(ownerAgentId !== agent.id, 'resolve/same', '这个环节已经由该 Agent 负责，换一个，或选「已就绪继续」。', 409);
    const inst = table(wctx.db, 'agent_sessions').findOne("task_id=? AND agent_id=? AND role='L2' ORDER BY spawned_at, seq LIMIT 1", t.id, agent.id) || table(wctx.db, 'agent_sessions').findOne("task_id=? AND agent_id=? AND role='L2' LIMIT 1", t.id, agent.id) || null;
    assertCond(inst, 'resolve/no-session', `「${agent.display_name || agent.name}」在这个任务里没有会话，无法直接改派。请改派给工作流里已有的 Agent，或在工作流里给它加一个会话。`, 409);
    withImmediateTx(wctx.db, tx => {
      table(tx, 'nodes').patch(n.id, { assignee_agent_id: agent.id, assignee_session_id: inst.id, updated_at: now });
      clearBlocked(tx, n, now, { status: 'failed', result: { verdict: 'reassigned', by: 'human' } }, 'not_started', paused ? 0 : 1);
      const sess = inst.session_id && !['closed', 'failed', 'planned'].includes(String(inst.status)) ? inst.session_id : null;
      if (sess) { table(tx, 'agent_sessions').patch(inst.id, { status: 'idle', closed_at: null }); if (!paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), 'self'), reassigned: true } }); }
      else table(tx, 'agent_sessions').patch(inst.id, { session_id: null, status: 'planned', closed_at: null });
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.reassign', from: 'blocked', to: 'ready', note: `人工把「${n.name}」改派给 ${agent.display_name || agent.name}${note ? `：${note}` : ''}`, payload: { agentId: agent.id, instanceId: inst.id, deferred: paused }, actorKind: 'human' });
    });
  } else {
    /* 已就绪继续 = 外部条件已满足，原执行者接着做。环节退回就绪；会话还在就直接派回给它，否则由巡检重新派生。 */
    withImmediateTx(wctx.db, tx => {
      clearBlocked(tx, n, now, null, 'not_started', paused ? 0 : 1);
      table(tx, 'agent_sessions').patchWhere('id=? AND session_id IS NOT NULL', { status: 'idle', closed_at: null }, n.assignee_session_id);
      const sess = sessionIdOfInstance(tx, n.assignee_session_id);
      if (sess && !paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_session_id === t.l1_session_id ? 'L1' : 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), 'self'), resumed: true } });
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: 'node.resolve', from: 'blocked', to: 'ready', note: `人工解除「${n.name}」的受阻，继续执行${note ? `：${note}` : ''}`, payload: { deferred: paused }, actorKind: 'human' });
    });
  }
  reconcileTasks(wctx.db);
  return loadScopedTaskState(wctx.db, t.id, new Date().toISOString());
}

export function terminateTaskDomain(wctx: WorkspaceContext, runtime: Row | null, p: Row) {
  const t = getTaskById(wctx.db, p.taskId), actorSession = p.actorSession || wctx.sessionId || null, actorKind = p.actorKind || null, now = Date.now();
  let sessionsToStop: string[] = [];
  withImmediateTx(wctx.db, tx => {
    table(tx, 'tasks').patch(t.id, { status: 'terminated', outcome: 'cancel', status_reason: null, closed_at: now, updated_at: now });
    table(tx, 'nodes').patchWhere("task_id=? AND status NOT IN ('completed')", { is_ready: 0 }, t.id);
    table(tx, 'nodes').patchWhere("task_id=? AND status IN ('running','blocked')", { status: 'not_started', blocked_reason: null }, t.id);
    table(tx, 'node_leases').delWhere('node_id IN (SELECT id FROM nodes WHERE task_id=?)', t.id);
    const live = table(tx, 'agent_sessions').findAll("task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL", t.id);
    sessionsToStop = live.map((i: Row) => String(i.session_id)).filter(Boolean);
    closeAllTaskSessionsKeep(tx, Date.now(), t.id);
    table(tx, 'dispatches').patchWhere("task_id=? AND state='pending'", { state: 'dead', last_error: 'task terminated', updated_at: now }, t.id);
    recordRevision(tx, { taskId: t.id, eventType: 'task.terminate', note: '手动终止', payload: {}, actorSession, actorKind });
    if (!['completed', 'terminated'].includes(t.status)) for (const inst of live) enqueueDispatch(tx, { taskId: t.id, targetSessionId: inst.session_id, targetRole: inst.role === 'L1' ? 'L1' : 'L2', type: 'task.terminated', payload: { taskTitle: t.title, terminatedBy: actorKind === 'human' ? 'user' : (actorKind || 'engine') }, actorSession });
  });
  const interrupt = runtime?.subagents?.interrupt;
  /* v0.4.0：顶层 L1 是普通会话，取消它的当前一轮用宿主会话取消；L2 仍是子代理，沿用 interrupt。
     终止不归档 L1 会话：人需要回看它的最终状态，归档只在任务完成时做（见 completeTaskDomain）。 */
  for (const sid of sessionsToStop) {
    if (isTopLevelL1(wctx.db, sid)) void cancelTopLevelSession(runtime, sid).catch(() => {});
    else try { interrupt?.(sid, { kind: 'user' }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  }
}

function transitionTask(wctx: WorkspaceContext, taskId: string, from: string[], errCode: string, errMsg: string, eventType: string, note: string, apply: (tx: SqlDb, t: Row, now: number) => boolean | void, after?: (tx: SqlDb, t: Row, now: number) => void) {
  const t = getTaskById(wctx.db, taskId);
  assertCond(from.includes(t.status), errCode, errMsg, 409);
  withImmediateTx(wctx.db, tx => {
    const now = Date.now();
    if (apply(tx, t, now) === false) assertCond(false, errCode, errMsg, 409);
    recordRevision(tx, { taskId: t.id, eventType, note, payload: {} });
    after?.(tx, t, now);
  });
}

export function archiveTaskDomain(wctx: WorkspaceContext, taskId: string) {
  transitionTask(wctx, taskId, ['completed', 'terminated'], 'task/not-archivable', '只有已完成或已终止的任务可以归档。', 'task.archive', '归档（软删，不物理删除）', (tx, t, now) => {
    table(tx, 'tasks').patch(t.id, { archived_at: now, updated_at: now });
    table(tx, 'dispatches').patchWhere("task_id=? AND state='pending'", { state: 'dead', last_error: 'task archived', updated_at: now }, t.id);
  });
}

export function pauseTaskDomain(wctx: WorkspaceContext, taskId: string) {
  transitionTask(wctx, taskId, ['running'], 'task/not-running', '只有进行中的任务可以暂停。', 'task.pause', '暂停', (tx, t, now) => table(tx, 'tasks').patchWhere("id=? AND status='running'", { status: 'paused', status_reason: null, updated_at: now }, t.id).changes === 1);
}

export function resumeTaskDomain(wctx: WorkspaceContext, taskId: string) {
  transitionTask(wctx, taskId, ['paused'], 'task/not-paused', '只有已暂停的任务可以恢复。', 'task.resume', '恢复', (tx, t, now) => table(tx, 'tasks').patchWhere("id=? AND status='paused'", { status: 'running', status_reason: null, updated_at: now }, t.id).changes === 1, (tx, t, now) => catchUpAfterResume(tx, wctx.globalDb, table(tx, 'tasks').byId(t.id), now));
}

export function applyReworkDomain(wctx: WorkspaceContext, { taskId, targetNodeId, fromNodeId = null, reason = '', by = '', actorSession = null, actorKind = null, failedRunId = null }: Row) {
  const n = getTaskNode(wctx.db, taskId, targetNodeId, 'Target node not found.');
  const edges = table(wctx.db, 'node_edges');
  const edge = mustGet(fromNodeId ? edges.findOne("task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'", taskId, fromNodeId, n.id) : edges.findOne("task_id=? AND to_node_id=? AND kind='rework'", taskId, n.id), 'rework/edge', 'Node has no incoming rework edge.', 409);
  assertCond(edge.current_iterations < edge.max_iterations, 'rework/limit', 'Rework iteration limit reached.', 409);
  const now = Date.now();
  withImmediateTx(wctx.db, tx => {
    /* v0.4.0 M1 暂停冻结：打回裁决照常记事件/迭代，但不置就绪、不派活；恢复时由追赶补派。 */
    const paused = isTaskPaused(table(tx, 'tasks').byId(taskId));
    if (failedRunId) {
      closeRun(tx, failedRunId, 'failed', { verdict: 'reject', reason: String(reason).slice(0, 2000), by: String(by || '') }, now);
      const from = fromNodeId ? table(tx, 'nodes').byId(fromNodeId) : null;
      if (from) { setNodeState(tx, from.id, 'not_started', 0, null, now, true); recordRevision(tx, { taskId, nodeId: from.id, eventType: 'node.reject', from: 'running', to: 'not_started', note: `执行者打回到 ${n.name}：${String(reason).slice(0, 200)}`, payload: { targetNodeId: n.id, reason: String(reason).slice(0, 300) }, actorSession, actorKind }); }
    }
    /* 打回目标是人工节点时，与 flow 到达人工节点同形：进入人工闸门（blocked/human、不就绪），由人在裁决卡处理；人工闸门不算派活，暂停中照常进入。 */
    if (failedRunId && n.kind === 'human') setNodeState(tx, n.id, 'blocked', 0, 'human', now);
    else setNodeState(tx, n.id, 'not_started', paused ? 0 : 1, null, now);
    table(tx, 'tasks').patchWhere("id=? AND status='completed'", { status: 'running', outcome: null, closed_at: null, updated_at: now }, taskId);
    reopenTaskSessions(tx, taskId);
    incEdgeIteration(tx, edge.id);
    recordRevision(tx, { taskId, nodeId: n.id, eventType: 'task.rework', from: 'completed', to: 'ready', note: `返工到 ${n.name}${reason ? `：${String(reason).slice(0, 200)}` : ''}`, payload: { nodeId: n.id, name: n.name, reason: String(reason).slice(0, 300) }, actorSession, actorKind });
    const causeId = nodeDispatchCause(tx, taskId, n.id), sess = sessionIdOfInstance(tx, n.assignee_session_id);
    /* v0.4.0 消息机制：返工不再通知 L1；被打回环节的执行者会从工人路径收到自己的 node.ready。 */
    if (sess && !paused && n.kind !== 'human') enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_session_id === (table(tx, 'tasks').byId(taskId)?.l1_session_id ?? null) ? 'L1' : 'L2', type: 'node.ready', causeId, payload: { nodeName: n.name, requires: 'self', rework: reworkInfoOf(tx, taskId, n) || true } });
  });
  reconcileTasks(wctx.db);
}

export function applyHumanGateDomain(wctx: WorkspaceContext, runtime: Row | null, p: Row) {
  const verdict = String(p.verdict || '').trim(), actorSession = p.sessionId || p.actorSession || wctx.sessionId || null;
  assertCond(['approve', 'rework', 'abort', 'feedback'].includes(verdict), 'gate/verdict', 'verdict must be approve | rework | abort | feedback.');
  const node = getTaskNode(wctx.db, p.taskId, p.nodeId);
  /* 人机节点（collab）的最终确认卡只有两个选择：通过，或「补充意见继续修改」（feedback，回本环节、给原执行者）。不提供打回与终止。 */
  assertCond(node.kind === 'collab' ? verdict === 'approve' || verdict === 'feedback' : verdict !== 'feedback', 'gate/verdict',
    node.kind === 'collab' ? '人机节点的最终确认只有 approve（完成本环节）或 feedback（补充意见继续修改）。' : 'feedback 只适用于人机协作（collab）节点；人工节点请用 approve / rework / abort。');
  if (verdict === 'feedback') return applyCollabFeedbackDomain(wctx, { taskId: p.taskId, nodeId: p.nodeId, feedback: p.feedback ?? p.note, actorSession, actorKind: 'human' });
  if (verdict === 'approve') {
    /* 人工节点没有 flow 后继（如只有返工出口的失败裁决）时，通过会把任务推进死路：明确拒绝，提示改选打回或终止。 */
    const hasFlow = node.kind !== 'human' || table(wctx.db, 'node_edges').exists("task_id=? AND from_node_id=? AND kind='flow'", p.taskId, p.nodeId);
    assertCond(hasFlow, 'gate/no-flow', '这个人工环节没有后续环节，不能「通过」；请选择打回到某个环节，或终止任务。', 409);
    return completeTaskDomain(wctx, { taskId: p.taskId, nodeId: p.nodeId, evidence: p.note || 'human gate approved', actorSession, actorKind: 'human' });
  }
  if (verdict === 'abort') return terminateTaskDomain(wctx, runtime, { taskId: p.taskId, actorSession, actorKind: 'human' });
  const n = getTaskNode(wctx.db, p.taskId, p.nodeId);
  /* 只能对正在等裁决的环节打回：已裁决完成（如无后续流程的失败裁决选了分支后）或尚未到达的环节不得重复/提前裁决。 */
  assertCond(n.status === 'blocked' && n.blocked_reason === 'human', 'gate/not-waiting', '该环节不在等待人工裁决，不能再打回。', 409);
  const outgoing = table(wctx.db, 'node_edges').findAll("task_id=? AND from_node_id=? AND kind='rework' ORDER BY id", p.taskId, n.id);
  let targetNodeId: string | null = null;
  if (outgoing.length) {
    const wanted = p.targetNodeId ? String(p.targetNodeId) : null;
    assertCond(!wanted || outgoing.some((r: Row) => r.to_node_id === wanted), 'gate/rework-target', '指定的打回目标不是本节点的返工边终点。');
    targetNodeId = wanted || outgoing[0].to_node_id;
  } else targetNodeId = table(wctx.db, 'node_edges').findAll("task_id=? AND to_node_id=? AND kind='flow'", p.taskId, n.id).find((r: Row) => table(wctx.db, 'node_edges').exists("task_id=? AND to_node_id=? AND kind='rework'", p.taskId, r.from_node_id))?.from_node_id || null;
  assertCond(targetNodeId, 'gate/rework', '工作流没有指向上游节点的 rework 边，无法打回；请改用通过或终止。', 409);
  applyReworkDomain(wctx, { taskId: p.taskId, targetNodeId, fromNodeId: n.id, reason: String(p.note || p.reason || '人工打回').slice(0, 500), by: actorSession || 'human', actorSession, actorKind: 'human' });
  /* 没有出 flow 的人工决策节点（如失败裁决）：选了打回分支，本次裁决即完成——节点置 completed、不再出卡、不能重复裁决；
     下次再被打回到这里时按「人工节点作为 rework 目标进闸门」重新进入 blocked/human。有出 flow 的人工节点保持原语义（目标完成后还要回到它）。 */
  if (n.kind === 'human' && !table(wctx.db, 'node_edges').exists("task_id=? AND from_node_id=? AND kind='flow'", p.taskId, n.id)) {
    const target = getTaskNode(wctx.db, p.taskId, String(targetNodeId)), now = Date.now();
    withImmediateTx(wctx.db, tx => {
      setNodeState(tx, n.id, 'completed', 0, null, now, true);
      recordRevision(tx, { taskId: p.taskId, nodeId: n.id, eventType: 'node.complete', from: 'blocked', to: 'completed', note: `已选择打回到 ${target.name}`, payload: { nodeId: n.id, displayId: n.display_id || '', name: n.name, evidence: String(p.note || p.reason || '').slice(0, 500) }, actorSession, actorKind: 'human' });
    });
    reconcileTasks(wctx.db);
  }
}

/** 人机节点「补充意见继续修改」：意见必填并记事件；节点回到就绪（暂停中则只回未开始，恢复时追赶补派），
 *  派工给原执行会话（L1 / L2 由 dispatchForTargets 统一判定），派工单带补充意见；不动任何 rework 边与次数。 */
export function applyCollabFeedbackDomain(wctx: WorkspaceContext, { taskId, nodeId, feedback, actorSession = null, actorKind = 'human' }: Row) {
  const t = getTaskById(wctx.db, taskId), n = getTaskNode(wctx.db, taskId, nodeId);
  assertCond(n.kind === 'collab', 'gate/not-collab', '补充意见只适用于人机协作（collab）节点。', 409);
  assertCond(n.status === 'blocked' && n.blocked_reason === 'human', 'gate/collab-not-waiting', '该环节不在等待人工确认，不能提交补充意见。', 409);
  const text = String(feedback ?? '').trim().slice(0, 2000);
  assertCond(text, 'gate/feedback-required', '请填写要补充给 Agent 的意见。');
  const now = Date.now();
  withImmediateTx(wctx.db, tx => {
    const task = table(tx, 'tasks').byId(taskId), paused = isTaskPaused(task);
    setNodeState(tx, n.id, 'not_started', paused ? 0 : 1, null, now, true);
    recordRevision(tx, { taskId, nodeId: n.id, eventType: 'node.collab-feedback', from: 'blocked', to: 'ready', note: `人给了补充意见，请在本环节继续修改后再交付：${text.slice(0, 200)}`, payload: { nodeId: n.id, displayId: n.display_id, feedback: text.slice(0, 1000) }, actorSession, actorKind });
    if (!paused) dispatchForTargets(tx, wctx.globalDb, table(tx, 'tasks').byId(taskId), [table(tx, 'nodes').byId(n.id)], { skipRevision: true });
  });
  reconcileTasks(wctx.db);
}
