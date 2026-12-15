// Declarative workspace/global action routing tables + dual-scope stores.
import { PilineError, mustGet } from '../core/errors.js';
import { ACTION_PAYLOAD_SCHEMAS, validateActionPayload, type ActionPayload, type ActionBody } from '../../shared/action-contracts.js';
import { READONLY_WORKSPACE_ACTIONS, READONLY_GLOBAL_ACTIONS } from '../../shared/contracts.js';
import type { WorkspaceContext } from '../core/store-manager.js';
import { sharedVersionStatusOf } from '../repo/prompt-repo.js';
import { createAgentDomain, deleteAgentDomain, normalizeScope, saveAgentDomain, setAvatarDomain, setDefaultL1AgentDomain } from '../domain/agent.js';
import { archiveGraphDomain, commitPublishVersion, configImportAllDomain, createGraphDomain, newDraftDomain, publishSkillsCheck, saveGraphDomain, validateGraphDomain } from '../domain/workflow.js';
import { archiveTaskDomain, pauseTaskDomain, resumeTaskDomain, taskNoteGetDomain, taskNoteSetDomain } from '../domain/task-engine.js';
import { buildTaskDirsView, configExportAllDomain, configStatusView, fileOpenDomain, previewProjectPromptDomain, setProjectPromptDomain, skillReadGlobal, skillReadWorkspace, skillsStats, taskDirListingDomain, writeTaskColumns } from '../domain/skills-config.js';
import { buildDiagnostics } from './tools.js';
import { startAgentChatDomain } from '../domain/agent-chat.js';

/* C2（ST-13/15）：Handler 的 p/body 用共享契约类型，不再裸 any；svc/ctx 用结构别名。 */
export type ServiceLike = {
  noteChange: (scopes?: string[]) => number;
  stateForContext: (w: WorkspaceContext) => any;
  [key: string]: any;
};
type CtxLike = any; /* 工作区上下文在 Handlers 中被宽泛使用（db/globalDb/state 组装），收敛到 ActionPayload/ActionBody 两契约参数；svc 同理经 ServiceLike。 */
type Handler = (svc: ServiceLike, ctx: CtxLike, p: ActionPayload, body: ActionBody) => unknown;
const mutateGlobal = (fn: (g: any, p: any) => void): Handler => (s, g, p) => { fn(g, p); return s.globalDesignState(); };
const mutateWs = (fn: (w: any, p: any) => void, notify = false): Handler => (s, w, p) => { fn(w, p); if (notify) s.noteChange(); return s.stateForContext(w); };
const fwd = (method: string): Handler => (s, _w, p) => s[method](p);
const fwdW = (fn: (w: any, p: any) => any): Handler => (_s, w, p) => fn(w, p);
const dispatch = (table: Record<string, Handler>, label: string, scope: 'global' | 'workspace', svc: ServiceLike, ctx: CtxLike, body: ActionBody) => {
  const type = String(body?.type || '');
  const h = table[type];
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
  'skills.stats': (_s, g) => skillsStats(g, null),
  'skill.read': (_s, g, p) => skillReadGlobal(g, p),
  'agent.avatar': mutateGlobal((g, p) => setAvatarDomain(g, 'global', p)),
  'agent.save': mutateGlobal((g, p) => saveAgentDomain(g, 'global', p)),
  'agent.create': mutateGlobal((g, p) => createAgentDomain(g, 'global', null, p)),
  'agent.delete': (s, g, p) => { const r: any = deleteAgentDomain(g, 'global', p); return r.confirmationNeeded ? r : { ...s.globalDesignState(), deleted: r.deleted }; },
  'graph.create': mutateGlobal((g, p) => createGraphDomain(g, 'global', null, p)),
  'graph.newDraft': mutateGlobal((g, p) => newDraftDomain(g, 'global', p.graphId)),
  'graph.save': mutateGlobal((g, p) => saveGraphDomain(g, 'global', p)),
  'graph.publish': (s, g, p) => {
    const reserved = Array.isArray(p.reservedSkillNames) ? p.reservedSkillNames : undefined, vid = String(p.versionId || '').replace(/^shared:version:/, '');
    const v = mustGet(sharedVersionStatusOf(g, vid), 'version/not-found', 'Shared version not found.');
    if (v.status === 'published') return s.globalDesignState();
    const val = validateGraphDomain(g, 'global', vid, reserved);
    if (!val.ok) throw new PilineError('graph/invalid', val.errors.join('；'));
    const check = publishSkillsCheck(s.ctx, g, 'global', vid), done = () => { commitPublishVersion(g, 'global', vid, reserved); return s.globalDesignState(); };
    return check ? check.then(done) : done();
  },
  'graph.archive': (_s, g, p) => { const r: any = archiveGraphDomain(g, 'global', p); return r.confirmationNeeded ? r : { archived: r.archived, referencedTasks: 0, onlyArchive: false }; },
};

const WORKSPACE: Record<string, Handler> = {
  'piline.diagnostics': (s, _w, p, b) => buildDiagnostics(s, p?.sessionId || b?.sessionId || null),
  'task.create': (s, w, p) => { s.createTaskRow(p, w); return s.stateForContext(w); },
  'task.run': (s, w, p, b) => s.runTask(p, s.runtime?.agents?.get?.(b?.sessionId) || null, null, w).then((run: any) => ({ ...s.stateForContext(w), run })),
  'task.start': (s, w, p) => (s.taskPendingSkills(p.taskId, w).length ? s.assertTaskSkillsAvailable(p.taskId, w).then(() => s.startTask(p, w)) : s.startTask(p, w)),
  'task.update': fwd('updateTaskUI'), 'task.dir': fwdW(taskDirListingDomain), 'task.note.get': fwdW(taskNoteGetDomain), 'task.note.set': fwdW(taskNoteSetDomain),
  'file.open': fwdW(fileOpenDomain), 'task.columns.get': (s, w) => s.stateForContext(w), 'task.columns.set': mutateWs(writeTaskColumns),
  'workspace.prompt.save': mutateWs(setProjectPromptDomain, true), 'workspace.prompt.preview': fwdW(previewProjectPromptDomain),
  'skill.save': (s, _w, p, b) => s.saveWorkspaceSkill(p, b?.sessionId), 'skill.delete': (s, _w, p, b) => s.deleteWorkspaceSkill(p, b?.sessionId),
  'skill.list': (s, w) => ({ skills: s.workspaceSkillList(w) }), 'config.status': (_s, w) => configStatusView(w, true),
  'config.export': (_s, w) => configExportAllDomain(w), 'config.import': fwdW(configImportAllDomain),
  'skills.stats': (_s, w) => skillsStats(w.globalDb, w), 'skill.get': fwd('readWorkspaceSkill'), 'skill.read': fwdW(skillReadWorkspace),
  'workspace.defaultL1Agent.set': mutateWs(setDefaultL1AgentDomain, true), 'workspace.taskDirs.get': (_s, w) => buildTaskDirsView(w),
  'task.archive': mutateWs((w, p) => archiveTaskDomain(w, p.taskId)), 'task.pause': mutateWs((w, p) => pauseTaskDomain(w, p.taskId)), 'task.resume': mutateWs((w, p) => resumeTaskDomain(w, p.taskId)),
  'task.gate': (s, _w, p, b) => s.applyHumanGate({ ...p, sessionId: b?.sessionId || null }),
  'ask.answer': (s, w, p, b) => ({ ...s.stateForContext(w), result: s.answerAsk(p.messageId, p.answer, b?.sessionId || null, w) }),
  'ask.batchAnswer': (s, w, p, b) => ({ ...s.stateForContext(w), result: s.answerBatch(p.batchId, p.answers, b?.sessionId || null, w) }),
  'task.complete': fwd('completeTask'), 'task.terminate': (s, w, p, b) => s.terminateTask({ ...p, actorSession: b?.sessionId || w.sessionId || null, actorKind: 'human' }, w), 'task.rework': fwd('reworkTask'),
  /* 受阻卡「解除」（写操作，操作者是人）：action = resume | reassign | skip | terminate。 */
  'node.resolveBlocked': (s, w, p, b) => s.resolveBlocked({ ...p, actorSession: b?.sessionId || w.sessionId || null }, w),
  /* 「忽略」一张询问卡（写操作）：记为人工忽略，发问 Agent 会收到。 */
  'ask.ignore': (s, w, p, b) => ({ ...s.stateForContext(w), result: s.ignoreAskBatch(p.batchId, String(p.note || ''), b?.sessionId || w.sessionId || null, w) }),
  'agent.avatar': fwd('setAvatar'), 'agent.save': fwd('setAgent'), 'agent.create': fwd('createAgent'), 'agent.delete': fwd('deleteAgent'),
  'graph.create': fwd('createGraph'), 'graph.save': fwd('saveGraph'), 'graph.newDraft': fwd('newDraft'), 'graph.archive': fwd('archiveGraph'),
  'graph.publish': (s, w, p) => { const c = publishSkillsCheck(s.ctx, w.db, 'workspace', p.versionId, w.workspace.path); return c ? c.then(() => s.publishGraph(p, null, w)) : s.publishGraph(p, null, w); },
  'workflow.instantiate': (s, w, p) => s.instantiateWorkflow(p.graphId ?? p.globalId, w.sessionId ?? undefined, w).then((result: any) => ({ ...s.stateForContext(w), result })),
  /* v29 Agent 直接对话：开一个不挂任务的顶层会话（写操作）。返回完整工作区状态 ＋ chat 结果。 */
  'agent.chats': (s, w) => s.agentChats(w),
  /* 只读：对话抽屉的提示词与 Skills 预览（不推 revision）。 */
  'agent.chat.preview': (s, w, p) => s.agentChatPreview(p, w),
  'agent.chat.start': (s, w, p) => startAgentChatDomain(w, s.runtime, { agentId: p?.agentId, scope: p?.scope, model: p?.model, reasoningEffort: p?.reasoningEffort, message: p?.message }).then((chat: any) => ({ ...s.stateForContext(w), chat })),
  /* v30 会话归档：写操作（显示标记 archived_at，不改 status）；入参 { id } = agent_sessions.id 行 id。 */
  'agent.session.archive': (s, w, p) => s.archiveSession(p, w),
  'agent.session.unarchive': (s, w, p) => s.unarchiveSession(p, w),
  'agent.instantiate': (s, w, p) => s.instantiateAgent(p.agentId ?? p.globalId, w.sessionId ?? undefined, w).then((result: any) => ({ ...s.stateForContext(w), result })),
};

export const dispatchGlobalAction = (svc: ServiceLike, body: ActionBody) => dispatch(GLOBAL, 'shared ', 'global', svc, svc.ensureGlobalDb(), body);
export const dispatchWorkspaceAction = (svc: ServiceLike, body: ActionBody) => dispatch(WORKSPACE, '', 'workspace', svc, svc.resolveContext(body?.sessionId), body);

export function createAgentStore(svc: any, rawScope = 'workspace', sessionId?: string) {
  const global = normalizeScope(rawScope) === 'global', sid = sessionId ?? svc.currentSessionId;
  const all = () => (global ? svc.globalAgentsRaw() : svc.state(sid).agents);
  const bare = (r: any) => (global ? String(r ?? '').replace(/^shared:agent:/, '') : String(r ?? ''));
  const norm = async (p: any, label: string) => (p?.ownedSkills === undefined ? (p || {}) : { ...p, ownedSkills: await svc.validateOwnedSkillListAsync(p.ownedSkills, label, !global, sid) });
  const run = (type: string, payload: any) => (global ? (svc.globalAction({ type, payload }), svc.noteChange(), { agents: all() }) : { agents: svc.action({ sessionId: sid, type, payload }).agents });
  return {
    scope: global ? 'global' : 'workspace',
    list: () => ({ agents: all().map((a: any) => ({ id: a.id, name: a.name, displayName: a.displayName, role: a.role, kind: a.kind, skills: a.skills, ...(global ? { scope: 'global', shared: true } : {}) })) }),
    get: (p: any) => { const id = bare(p?.agentId); return { agent: all().find((a: any) => a.id === id || a.name === id || (!global && a.sourceId === id)) || null }; },
    create: async (p: any) => run('agent.create', await norm(p, `Agent ${p?.name || ''}`)),
    update: async (p: any) => run('agent.save', { ...(await norm(p, `Agent ${p?.name || p?.agentId || ''}`)), ...(global ? { agentId: bare(p?.agentId) } : {}) }),
    remove: (p: any) => {
      const r: any = global ? svc.globalAction({ type: 'agent.delete', payload: { ...(p || {}), agentId: bare(p?.agentId) } }) : svc.action({ sessionId: sid, type: 'agent.delete', payload: p || {} });
      if (r?.confirmationNeeded) return r;
      if (global) svc.noteChange();
      return { deleted: bare(p?.agentId) };
    },
    validate: (p: any) => {
      const id = bare(p?.agentId), a = mustGet(all().find((x: any) => x.id === id || x.name === id), 'agent/not-found', 'Agent not found.');
      const issues = [...(!a.name ? ['name missing'] : []), ...(!['agent', 'human'].includes(a.kind) ? [`invalid kind ${a.kind}`] : [])];
      return { agentId: a.id, ok: !issues.length, issues };
    },
  };
}

export function createGraphStore(svc: any, rawScope = 'workspace', sessionId?: string) {
  const global = normalizeScope(rawScope) === 'global', sid = sessionId ?? svc.currentSessionId;
  const all = () => (global ? svc.globalGraphsRaw(false) : svc.state(sid).graphs);
  const gid = (r: any) => (global ? String(r ?? '').replace(/^shared:graph:/, '') : String(r ?? ''));
  const vid = (r: any) => (global ? String(r ?? '').replace(/^shared:version:/, '') : String(r ?? ''));
  const list = () => ({ graphs: all().map((g: any) => ({ id: g.id, key: g.key, name: g.name, versionId: g.versionId, version: g.version, status: g.versionStatus, nodes: g.nodes?.length || 0, ...(global ? { scope: 'global', shared: true } : {}) })) });
  const run = async (type: string, p: any) => {
    const nodes = Array.isArray(p?.nodes) && p.nodes.some((n: any) => n?.ownedSkills !== undefined)
      ? await Promise.all(p.nodes.map(async (n: any) => (n?.ownedSkills === undefined ? n : { ...n, ownedSkills: await svc.validateOwnedSkillListAsync(n.ownedSkills, `节点 ${n.key}`, !global, sid) })))
      : p?.nodes;
    const payload = nodes === p?.nodes ? (p || {}) : { ...(p || {}), nodes };
    if (global) { svc.globalAction({ type, payload }); svc.noteChange(); return list(); }
    return { graphs: svc.action({ sessionId: sid, type, payload }).graphs };
  };
  return {
    scope: global ? 'global' : 'workspace', list,
    get: (p: any) => { const id = gid(p?.graphId); return { graph: all().find((g: any) => g.id === id || g.key === id) || null }; },
    create: (p: any) => run('graph.create', p || {}),
    update: (p: any) => run('graph.save', global ? { ...p, versionId: vid(p?.versionId) } : p),
    draft: (p: any) => run('graph.newDraft', { ...(p || {}), graphId: gid(p?.graphId) }),
    publish: async (p: any) => {
      const reserved = await svc.hostReservedSkillNamesFor(sid);
      if (global) { await svc.globalAction({ type: 'graph.publish', payload: { ...(p || {}), versionId: vid(p?.versionId), reservedSkillNames: reserved } }); svc.noteChange(); return list(); }
      const w = svc.resolveContext(sid);
      await svc.publishSkillsCheck(p?.versionId, 'workspace', w);
      return { graphs: svc.publishGraph(p || {}, reserved, w).graphs };
    },
    archive: (p: any) => {
      const r: any = global ? svc.globalAction({ type: 'graph.archive', payload: { ...(p || {}), graphId: gid(p?.graphId) } }) : svc.archiveGraph({ ...(p || {}), graphId: gid(p?.graphId) });
      return r?.confirmationNeeded ? r : { archived: r.archived, referencedTasks: r.referencedTasks, note: r.referencedTasks ? `该工作流被 ${r.referencedTasks} 个 Task 引用，只能归档（软删除），不能彻底删除。` : '已归档（软删除）。' };
    },
    clone: (p: any) => (global ? (svc.importGlobalWorkflow({ workflow: svc.exportGlobalWorkflow({ graphId: gid(p?.graphId) }) }), svc.noteChange(), list()) : { graphs: svc.importWorkflow({ workflow: svc.exportWorkflow({ graphId: p?.graphId, sessionId: sid }), sessionId: sid }).graphs }),
    import: (p: any) => (global ? (svc.importGlobalWorkflow({ workflow: p?.workflow }), svc.noteChange(), list()) : { graphs: svc.importWorkflow({ workflow: p?.workflow, sessionId: sid }).graphs }),
    export: (p: any) => (global ? svc.exportGlobalWorkflow({ graphId: gid(p?.graphId) }) : svc.exportWorkflow({ graphId: p?.graphId, sessionId: sid })),
    validate: async (p: any) => svc.validateGraph(vid(p?.versionId), global ? 'global' : 'workspace', await svc.hostReservedSkillNamesFor(sid)),
  };
}
