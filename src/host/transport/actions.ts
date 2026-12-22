// Declarative workspace/global action routing tables + dual-scope stores.
import { join } from 'node:path';
import { PilineError, mustGet } from '../core/errors.js';
import { validateActionPayload, READONLY_GLOBAL_ACTIONS, READONLY_WORKSPACE_ACTIONS, type ActionPayload, type ActionBody } from '../../shared/action-contracts.js';
import type { WorkspaceContext } from '../core/store-manager.js';
import { table } from '../core/db.js';
import * as Agent from '../domain/agent.js';
import * as Wf from '../domain/workflow.js';
import * as Task from '../domain/task-engine.js';
import * as Sc from '../domain/skills-config.js';
import * as Sess from '../domain/session.js';
import * as Inter from '../domain/interaction.js';
import * as Chat from '../domain/agent-chat.js';
import { buildDiagnostics } from './tools.js';
import { getTaskById, listTaskTimeline, timelineCounts } from '../repo/execution-repo.js';

/* C2（ST-13/15）：Handler 的 p/body 用共享契约类型；svc/ctx 用结构别名。 */
export type ServiceLike = {
  ctx: ActionPayload;
  runtime: ActionPayload | null;
  noteChange: (scopes?: string[]) => number;
  stateForContext: (w: WorkspaceContext) => ActionPayload;
  [key: string]: any;
};
type Handler = (svc: ServiceLike, ctx: WorkspaceContext, p: ActionPayload, body: ActionBody) => unknown;
const mutateGlobal = (fn: (g: ActionPayload, p: ActionPayload) => void): Handler => (s, g, p) => { fn(g, p); return s.globalDesignState(); };
const mutateWs = (fn: (w: WorkspaceContext, p: ActionPayload) => void, notify = false): Handler => (s, w, p) => { fn(w, p); if (notify) s.noteChange(); return s.stateForContext(w); };
const dispatch = (handlers: Record<string, Handler>, label: string, scope: 'global' | 'workspace', svc: ServiceLike, ctx: WorkspaceContext, body: ActionBody) => {
  const type = String(body?.type || ''), h = handlers[type];
  if (!h) throw new PilineError(type ? 'action/unknown' : 'action/missing', type ? `Unknown ${label}action: ${type}` : 'Missing action type.');
  const readonly = scope === 'global' ? READONLY_GLOBAL_ACTIONS.has(String(type)) : READONLY_WORKSPACE_ACTIONS.has(String(type));
  if (!readonly) {
    /* C2（ST-14）：写路由入口校验——缺必填/错类型 → action/invalid（400）；既有合法 payload 不误拒。 */
    const invalid = validateActionPayload(String(type), body?.payload);
    if (invalid) throw new PilineError('action/invalid', invalid, 400);
  }
  return h(svc, ctx, (body?.payload || {}) as ActionPayload, body);
};

const GLOBAL: Record<string, Handler> = {
  'skills.stats': (_s, g) => Sc.skillsStats(g, null),
  'skill.read': (_s, g, p) => Sc.skillReadGlobal(g, p),
  /* Markdown 链接打开（T020）：不读写任何库，不推 revision；页面用只读通道 queryAction 调用。 */
  'link.open': (_s, _g, p) => Sc.openLinkDomain(p),
  /* 本机地址候选（T024 M5）：只读，不推 revision。 */
  'host.addresses': () => Sc.localAddressCandidates(),
  'agent.avatar': mutateGlobal((g, p) => Agent.setAvatarDomain(g, 'global', p)),
  'agent.save': mutateGlobal((g, p) => Agent.saveAgentDomain(g, 'global', p)),
  'agent.create': mutateGlobal((g, p) => Agent.createAgentDomain(g, 'global', null, p)),
  'agent.delete': (s, g, p) => { const r: ActionPayload = Agent.deleteAgentDomain(g, 'global', p); return r.confirmationNeeded ? r : { ...s.globalDesignState(), deleted: r.deleted }; },
  'graph.create': mutateGlobal((g, p) => Wf.createGraphDomain(g, 'global', null, p)),
  'graph.newDraft': mutateGlobal((g, p) => Wf.newDraftDomain(g, 'global', p.graphId)),
  'graph.save': mutateGlobal((g, p) => Wf.saveGraphDomain(g, 'global', p)),
  'graph.publish': (s, g, p) => {
    const reserved = Array.isArray(p.reservedSkillNames) ? p.reservedSkillNames : undefined, vid = String(p.versionId || '').replace(/^shared:version:/, '');
    const v = mustGet(table(g, 'global_graph_versions').byId(vid), 'version/not-found', 'Shared version not found.');
    if (v.status === 'published') return s.globalDesignState();
    const val = Wf.validateGraphDomain(g, 'global', vid, reserved);
    if (!val.ok) throw new PilineError('graph/invalid', val.errors.join('；'));
    const check = Wf.publishSkillsCheck(s.ctx, g, 'global', vid), done = () => { Wf.commitPublishVersion(g, 'global', vid, reserved); return s.globalDesignState(); };
    return check ? check.then(done) : done();
  },
  'graph.archive': (_s, g, p) => { const r: ActionPayload = Wf.archiveGraphDomain(g, 'global', p); return r.confirmationNeeded ? r : { archived: r.archived, referencedTasks: 0, onlyArchive: false }; },
};

const WORKSPACE: Record<string, Handler> = {
  'piline.diagnostics': (s, _w, p, b) => buildDiagnostics(s, p?.sessionId || b?.sessionId || null),
  'task.create': (s, w, p) => { Task.createTaskRowDomain(w, p); return s.stateForContext(w); },
  /* 2026-12-17：task.run 同时承载「会话里 Agent 调工具」与「插件页人点按钮」两条入口，
   * origin 由入口决定：工具 / 斜杠命令走 'agent'（L1/L2 调用 403），页面 Action 走 'human'（面板挂在哪个会话上不限角色）。 */
  'task.run': (s, w, p, b) => s.runTask(p, s.runtime?.agents?.get?.(b?.sessionId) || null, null, w, 'human').then((run: ActionPayload) => ({ ...s.stateForContext(w), run })),
  'task.start': (s, w, p) => (Task.pendingSkillsForTask(w.db, w.globalDb, p.taskId).length ? Task.assertTaskSkillsAvailableDomain(s.ctx, w, p.taskId).then(() => { Task.startTaskDomain(w, p.taskId); return s.stateForContext(w); }) : (Task.startTaskDomain(w, p.taskId), s.stateForContext(w))),
  'task.update': (s, w, p) => { const { taskId, sessionId: _s, type: _t, ...rest } = p; Task.applyTaskPatchDomain(w, getTaskById(w.db, String(taskId)), Task.pickTaskPatch(rest), 'ui'); return s.stateForContext(w); }, 'task.dir': (_s, w, p) => Sc.taskDirListingDomain(w, p), 'task.note.get': (_s, w, p) => Task.taskNoteGetDomain(w, p), 'task.note.set': (_s, w, p) => Task.taskNoteSetDomain(w, p),
  'task.timeline': (_s, w, p) => { const tid = String(p.taskId || ''); getTaskById(w.db, tid); return { ...listTaskTimeline(w.db, tid, p), counts: timelineCounts(w.db, tid) }; },
  'file.open': (_s, w, p) => Sc.fileOpenDomain(w, p), 'task.columns.get': (s, w) => s.stateForContext(w), 'task.columns.set': mutateWs(Sc.writeTaskColumns),
  'workspace.prompt.save': mutateWs(Sc.setProjectPromptDomain, true), 'workspace.prompt.preview': (_s, w, p) => Sc.previewProjectPromptDomain(w, p),
  'skill.save': (s, _w, p, b) => s.saveWorkspaceSkill(p, b?.sessionId), 'skill.delete': (s, _w, p, b) => s.deleteWorkspaceSkill(p, b?.sessionId),
  'skill.list': (_s, w) => ({ skills: Sc.discoverWorkspaceSkills(Sc.findProjectRoot(w.workspace.path).root) }), 'config.status': (_s, w) => Sc.configStatusView(w, true),
  'config.export': (_s, w) => Sc.configExportAllDomain(w), 'config.import': (_s, w, p) => Wf.configImportAllDomain(w, p),
  'skills.stats': (_s, w) => Sc.skillsStats(w.globalDb, w), 'skill.get': (_s, w, p) => Sc.readWorkspaceSkillForUi(w, p), 'skill.read': (_s, w, p) => Sc.skillReadWorkspace(w, p),
  'workspace.defaultL1Agent.set': mutateWs(Agent.setDefaultL1AgentDomain, true), 'workspace.taskDirs.get': (_s, w) => Sc.buildTaskDirsView(w),
  'task.archive': mutateWs((w, p) => Task.archiveTaskDomain(w, p.taskId)), 'task.pause': mutateWs((w, p) => Task.pauseTaskDomain(w, p.taskId)), 'task.resume': mutateWs((w, p) => Task.resumeTaskDomain(w, p.taskId)),
  'task.gate': (s, w, p, b) => { Task.applyHumanGateDomain(w, s.runtime, { ...p, sessionId: b?.sessionId || null }); return s.stateForContext(w); },
  'ask.answer': (s, w, p, b) => ({ ...s.stateForContext(w), result: Inter.answerAskDomain(w.db, String(p.messageId || ''), p.answer, b?.sessionId || null, () => s.noteChange()) }),
  'ask.batchAnswer': (s, w, p, b) => ({ ...s.stateForContext(w), result: Inter.answerBatchDomain(w.db, p.batchId, p.answers as ActionPayload[], { session: b?.sessionId || null, via: 'panel' }, () => s.noteChange()) }),
  'task.complete': (s, w, p) => s.completeTask(p, w),
  'task.terminate': (s, w, p, b) => s.terminateTask({ ...p, actorSession: b?.sessionId || w.sessionId || null, actorKind: 'human' }, w),
  'task.upgrade': (s, w, p) => Task.upgradeTaskDomain(w, { ...p, actorSession: w.sessionId || null }),
  'task.rework': (s, w, p) => { Task.applyReworkDomain(w, { taskId: p.taskId, targetNodeId: p.nodeId, reason: String(p.reason || p.note || '显式返工').slice(0, 500), by: 'engine', actorSession: w.sessionId, actorKind: 'human' }); return s.stateForContext(w); },
  /* 受阻卡「解除」（写操作，操作者是人）：action = resume | reassign | skip | terminate。 */
  'node.resolveBlocked': (s, w, p, b) => s.resolveBlocked({ ...p, actorSession: b?.sessionId || w.sessionId || null }, w),
  /* 「忽略」一张询问卡（写操作）：记为人工忽略，发问 Agent 会收到。 */
  'ask.ignore': (s, w, p, b) => ({ ...s.stateForContext(w), result: Inter.ignoreAskBatchDomain(w.db, p.batchId, String(p.note || ''), b?.sessionId || w.sessionId || null, () => s.noteChange()) }),
  'agent.avatar': (s, w, p) => { const r = Agent.setAvatarDomain(w.db, 'workspace', p); return s.syncThen(w, 'agent.avatar', () => s.syncAgentFile(r.id, null, w)); },
  'agent.save': (s, w, p) => { const r = Agent.saveAgentDomain(w.db, 'workspace', p); return s.syncThen(w, 'agent.save', () => s.syncAgentFile(r.id, r.previousName, w)); },
  'agent.create': (s, w, p) => { const r = Agent.createAgentDomain(w.db, 'workspace', w.workspaceId, p); return s.syncThen(w, 'agent.create', () => s.syncAgentFile(r.id, null, w)); },
  'agent.delete': (s, w, p) => { const r: ActionPayload = Agent.deleteAgentDomain(w.db, 'workspace', p); return r.confirmationNeeded ? r : s.syncThen(w, 'agent.delete', () => Sc.removeJsonFile(join(Sc.resolveConfigDirs(w.workspace.path).agents, `${Sc.safeFileStem(r.name)}.json`))); },
  'graph.create': (s, w, p) => { const r = Wf.createGraphDomain(w.db, 'workspace', w.workspaceId, p); return s.syncThen(w, 'graph.create', () => Sc.syncGraphFile(w, r.graphId)); },
  'graph.save': (s, w, p) => { const r = Wf.saveGraphDomain(w.db, 'workspace', p); return s.syncThen(w, 'graph.save', () => Sc.syncGraphFile(w, r.graphId)); },
  'graph.newDraft': (s, w, p) => { const r = Wf.newDraftDomain(w.db, 'workspace', p.graphId); return s.syncThen(w, 'graph.newDraft', r.created ? () => Sc.syncGraphFile(w, r.graphId) : () => {}); },
  'graph.archive': (s, w, p) => s.archiveGraph(p, w),
  'graph.publish': (s, w, p) => { const c = Wf.publishSkillsCheck(s.ctx, w.db, 'workspace', p.versionId, w.workspace.path); return c ? c.then(() => s.publishGraph(p, null, w)) : s.publishGraph(p, null, w); },
  'workflow.instantiate': (s, w, p) => s.instantiateWorkflow(p.graphId ?? p.globalId, w.sessionId ?? undefined, w).then((result: ActionPayload) => ({ ...s.stateForContext(w), result })),
  /* v29 Agent 直接对话：开一个不挂任务的顶层会话（写操作）。返回完整工作区状态 ＋ chat 结果。 */
  'agent.chats': (_s, w) => Chat.agentChatsView(w),
  /* 只读：对话抽屉的提示词与 Skills 预览（不推 revision）。 */
  'agent.chat.preview': (_s, w, p) => Chat.chatPreviewDomain(w, p),
  'agent.chat.start': (s, w, p) => Chat.startAgentChatDomain(w, s.runtime, { agentId: p?.agentId, scope: p?.scope, model: p?.model, reasoningEffort: p?.reasoningEffort, message: p?.message }).then((chat: ActionPayload) => ({ ...s.stateForContext(w), chat })),
  /* v30 会话归档：写操作（显示标记 archived_at，不改 status）；入参 { id } = agent_sessions.id 行 id。 */
  'agent.session.archive': (s, w, p) => { Sess.setSessionArchivedDomain(w, p, true); return s.stateForContext(w); },
  'agent.session.unarchive': (s, w, p) => { Sess.setSessionArchivedDomain(w, p, false); return s.stateForContext(w); },
  'agent.instantiate': (s, w, p) => s.instantiateAgent(p.agentId ?? p.globalId, w.sessionId ?? undefined, w).then((result: ActionPayload) => ({ ...s.stateForContext(w), result })),
};

export const dispatchGlobalAction = (svc: ServiceLike, body: ActionBody) => dispatch(GLOBAL, 'shared ', 'global', svc, svc.ensureGlobalDb(), body);
export const dispatchWorkspaceAction = (svc: ServiceLike, body: ActionBody) => dispatch(WORKSPACE, '', 'workspace', svc, svc.resolveContext(body?.sessionId), body);

/* —— 双作用域工具 Store：Agent / Graph 共用同一套 scope/sid/前缀归一胶水 —— */
export function createAgentStore(svc: ActionPayload, rawScope = 'workspace', sessionId?: string) {
  const global = Agent.normalizeScope(rawScope) === 'global', sid = sessionId ?? svc.currentSessionId;
  const all = () => (global ? svc.globalAgentsRaw() : svc.state(sid).agents);
  const bare = (r: unknown) => (global ? String(r ?? '').replace(/^shared:agent:/, '') : String(r ?? ''));
  const norm = async (p: ActionPayload, label: string) => (p?.ownedSkills === undefined ? (p || {}) : { ...p, ownedSkills: await svc.validateOwnedSkillListAsync(p.ownedSkills, label, !global, sid) });
  const run = (type: string, payload: ActionPayload) => (global ? (svc.globalAction({ type, payload }), svc.noteChange(), { agents: all() }) : { agents: svc.action({ sessionId: sid, type, payload }).agents });
  return {
    scope: global ? 'global' : 'workspace',
    list: () => ({ agents: all().map((a: ActionPayload) => ({ id: a.id, name: a.name, displayName: a.displayName, kind: a.kind, skills: a.skills, ...(global ? { scope: 'global', shared: true } : {}) })) }),
    get: (p: ActionPayload) => { const id = bare(p?.agentId); return { agent: all().find((a: ActionPayload) => a.id === id || a.name === id || (!global && a.sourceId === id)) || null }; },
    create: async (p: ActionPayload) => run('agent.create', await norm(p, `Agent ${p?.name || ''}`)),
    update: async (p: ActionPayload) => run('agent.save', { ...(await norm(p, `Agent ${p?.name || p?.agentId || ''}`)), ...(global ? { agentId: bare(p?.agentId) } : {}) }),
    remove: (p: ActionPayload) => {
      const r: ActionPayload = global ? svc.globalAction({ type: 'agent.delete', payload: { ...(p || {}), agentId: bare(p?.agentId) } }) : svc.action({ sessionId: sid, type: 'agent.delete', payload: p || {} });
      if (r?.confirmationNeeded) return r;
      if (global) svc.noteChange();
      return { deleted: bare(p?.agentId) };
    },
    validate: (p: ActionPayload) => {
      const id = bare(p?.agentId), a = mustGet(all().find((x: ActionPayload) => x.id === id || x.name === id), 'agent/not-found', 'Agent not found.');
      const issues = [...(!a.name ? ['name missing'] : []), ...(!['agent', 'human'].includes(a.kind) ? [`invalid kind ${a.kind}`] : [])];
      return { agentId: a.id, ok: !issues.length, issues };
    },
  };
}

export function createGraphStore(svc: ActionPayload, rawScope = 'workspace', sessionId?: string) {
  const global = Agent.normalizeScope(rawScope) === 'global', sid = sessionId ?? svc.currentSessionId;
  const all = () => (global ? svc.globalGraphsRaw(false) : svc.state(sid).graphs);
  const gid = (r: unknown) => (global ? String(r ?? '').replace(/^shared:graph:/, '') : String(r ?? ''));
  const vid = (r: unknown) => (global ? String(r ?? '').replace(/^shared:version:/, '') : String(r ?? ''));
  const list = () => ({ graphs: all().map((g: ActionPayload) => ({ id: g.id, key: g.key, name: g.name, versionId: g.versionId, version: g.version, status: g.versionStatus, nodes: g.nodes?.length || 0, ...(global ? { scope: 'global', shared: true } : {}) })) });
  const run = async (type: string, p: ActionPayload) => {
    const nodes = Array.isArray(p?.nodes) && p.nodes.some((n: ActionPayload) => n?.ownedSkills !== undefined)
      ? await Promise.all(p.nodes.map(async (n: ActionPayload) => (n?.ownedSkills === undefined ? n : { ...n, ownedSkills: await svc.validateOwnedSkillListAsync(n.ownedSkills, `节点 ${n.key}`, !global, sid) })))
      : p?.nodes;
    const payload = nodes === p?.nodes ? (p || {}) : { ...(p || {}), nodes };
    if (global) { svc.globalAction({ type, payload }); svc.noteChange(); return list(); }
    return { graphs: svc.action({ sessionId: sid, type, payload }).graphs };
  };
  return {
    scope: global ? 'global' : 'workspace', list,
    get: (p: ActionPayload) => { const id = gid(p?.graphId); return { graph: all().find((g: ActionPayload) => g.id === id || g.key === id) || null }; },
    create: (p: ActionPayload) => run('graph.create', p || {}),
    update: (p: ActionPayload) => run('graph.save', global ? { ...p, versionId: vid(p?.versionId) } : p),
    draft: (p: ActionPayload) => run('graph.newDraft', { ...(p || {}), graphId: gid(p?.graphId) }),
    publish: async (p: ActionPayload) => {
      const reserved = await svc.hostReservedSkillNamesFor(sid);
      if (global) { await svc.globalAction({ type: 'graph.publish', payload: { ...(p || {}), versionId: vid(p?.versionId), reservedSkillNames: reserved } }); svc.noteChange(); return list(); }
      const w = svc.resolveContext(sid);
      await svc.publishSkillsCheck(p?.versionId, 'workspace', w);
      return { graphs: svc.publishGraph(p || {}, reserved, w).graphs };
    },
    archive: (p: ActionPayload) => {
      const r: ActionPayload = global ? svc.globalAction({ type: 'graph.archive', payload: { ...(p || {}), graphId: gid(p?.graphId) } }) : svc.archiveGraph({ ...(p || {}), graphId: gid(p?.graphId) });
      return r?.confirmationNeeded ? r : { archived: r.archived, referencedTasks: r.referencedTasks, note: r.referencedTasks ? `工作流已删除；它被 ${r.referencedTasks} 个 Task 引用过，这些任务保留各自的实例快照，不受影响。` : '工作流已删除（软删除，配置文件已移除）。' };
    },
    clone: (p: ActionPayload) => (global ? (svc.importGlobalWorkflow({ workflow: svc.exportGlobalWorkflow({ graphId: gid(p?.graphId) }) }), svc.noteChange(), list()) : { graphs: svc.importWorkflow({ workflow: svc.exportWorkflow({ graphId: p?.graphId, sessionId: sid }), sessionId: sid }).graphs }),
    import: (p: ActionPayload) => (global ? (svc.importGlobalWorkflow({ workflow: p?.workflow }), svc.noteChange(), list()) : { graphs: svc.importWorkflow({ workflow: p?.workflow, sessionId: sid }).graphs }),
    export: (p: ActionPayload) => (global ? svc.exportGlobalWorkflow({ graphId: gid(p?.graphId) }) : svc.exportWorkflow({ graphId: p?.graphId, sessionId: sid })),
    validate: async (p: ActionPayload) => svc.validateGraph(vid(p?.versionId), global ? 'global' : 'workspace', await svc.hostReservedSkillNamesFor(sid)),
  };
}
