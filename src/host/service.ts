// Thin Facade / Composition Root for PiLine Host.
import { join } from 'node:path';
import { PilineError } from './core/errors.js';
import type { ActionPayload } from '../shared/action-contracts.js';
import { BoundedMap, ChangeBus } from './core/change-bus.js';
import { resolveGlobalDbPath, resolveProfileDir, resolveWorkspaceDbPath } from './core/paths.js';
import { StoreManager, type WorkspaceContext } from './core/store-manager.js';
import { withImmediateTx } from './core/db.js';
import { globalStateView, listDesignAgents, listDesignGraphs } from './repo/design-repo.js';
import { runningAgentCountOf } from './repo/session-repo.js';
import { getTaskById, loadScopedTaskState, resolveTaskRef } from './repo/execution-repo.js';
import { insertTaskEvent, upsertSessionBinding } from './repo/collab-repo.js';
import { buildWorkspaceState } from './domain/state.js';
import * as Agent from './domain/agent.js';
import * as Wf from './domain/workflow.js';
import * as Task from './domain/task-engine.js';
import * as Sess from './domain/session.js';
import * as Chat from './domain/agent-chat.js';
import * as Inter from './domain/interaction.js';
import * as Sc from './domain/skills-config.js';
import { createAgentStore, createGraphStore, dispatchGlobalAction, dispatchWorkspaceAction } from './transport/actions.js';
import { buildDiagnostics } from './transport/tools.js';
import { runPilineCommand } from './transport/commands.js';

export { PilineError };
export { reconcileTasks } from './domain/task-engine.js';
export { instanceRoleToken, taskNumOf, instanceHandleOf, dshSpawnNameOf } from './domain/agent.js';
export { PROJECT_PROMPT_KEY, PROJECT_PROMPT_MAX_CHARS, normalizeProjectPrompt, projectPromptOfDb, DEFAULT_L1_AGENT_KEY, agentBasePrompt } from './domain/skills-config.js';
export { sanitizeNodeList, nodeListJson, nodeSkills, mergeSkills, nodeExportView, nodeView, isProviderModel, splitProviderModel, graphConfigWarnings } from '../shared/wf-validate.js';
const GLOBAL_PATHS = { globalDbPath: resolveGlobalDbPath, profileDir: resolveProfileDir, workspaceDbPath: resolveWorkspaceDbPath };

export class PilineService {
  ctx: any; config: any; closed = false; runtime: any = null; dispatcher: any = null;
  storeManager = new StoreManager(); changeBus = new ChangeBus(); sessionState = Sess.createSessionRuntimeState();
  stopConfirmAt = new BoundedMap<string, number>(200, 120000);
  statusPushTimer: any = null; commandRegistry: any = null; commandsInstanceInfo: any = null; currentSessionId: string | null = null;
  registrations: any = { commands: [], skills: [], tools: [], promptSection: [], registeredAt: null };
  promptSectionDiag: any = { state: 'unregistered', error: null, textFailures: 0, lastTextError: null };
  private _lastCtx: WorkspaceContext | null = null;
  private _statusTimer: { current: any };

  constructor(ctx: any, config: ActionPayload = {}) {
    this.ctx = ctx; this.config = config;
    const self = this;
    this._statusTimer = { get current() { return self.statusPushTimer; }, set current(t: any) { self.statusPushTimer = t; } };
  }
  get stores() { return this.storeManager.stores; }
  get global() { return this.storeManager.globalDb; }
  get db() { return this._lastCtx?.db ?? null; }
  get workspaceId() { return this._lastCtx?.workspaceId ?? null; }
  get workspaceObj() { return this._lastCtx?.workspace ?? null; }
  get changeListeners() { return this.changeBus.changeListeners; }
  get closeListeners() { return this.changeBus.closeListeners; }
  get auditSeen() { return this.sessionState.auditSeen; }
  get dshChildren() { return this.sessionState.dshChildren; }

  attachRuntime(runtime: any) { this.runtime = runtime || null; return this; }
  currentRevision() { return this.changeBus.currentRevision(); }
  noteChange(scopes?: string[]) { return this.changeBus.noteChange(scopes ? { scopes } : undefined); }
  /* T014 S3（B2/ST-11）：客户端错误由既有 action 通道顺带上报（body.clientErrors），只读诊断读出。 */
  clientErrors: Array<{ message: string; at: number; ctx?: string }> = [];
  recordClientErrors(list: ActionPayload[]) {
    for (const e of Array.isArray(list) ? list.slice(0, 20) : []) {
      const message = String(e?.message || e || '').slice(0, 500), at = Number(e?.at) || Date.now(), ctx = e?.ctx ? String(e.ctx).slice(0, 50) : undefined;
      if (message) this.clientErrors.push(ctx ? { message, at, ctx } : { message, at });
    }
    if (this.clientErrors.length > 50) this.clientErrors.splice(0, this.clientErrors.length - 50);
  }
  subscribeChanges(fn: (rev: number, meta?: { scopes?: string[] }) => void, onClose?: () => void) { return this.changeBus.subscribeChanges(fn, onClose); }
  normalizeScope(raw: unknown) { return Agent.normalizeScope(raw); }
  workspace(sessionId?: string | null) { return this.storeManager.resolveWorkspace(this.ctx, sessionId); }
  diagnostics(sessionId: string | null = null) { return buildDiagnostics(this, sessionId); }
  recordRegistration(kind: string, name: string) { const list = this.registrations[kind]; if (Array.isArray(list) && !list.includes(name)) list.push(name); this.registrations.registeredAt = new Date().toISOString(); }
  recordPromptSection(state: string, error: any = null) { this.promptSectionDiag = { ...this.promptSectionDiag, state, error: error ? String(error).slice(0, 400) : null }; this.recordRegistration('promptSection', state); }
  recordPromptSectionTextError(error: unknown) { this.promptSectionDiag.textFailures = (this.promptSectionDiag.textFailures || 0) + 1; this.promptSectionDiag.lastTextError = String(error || '').slice(0, 400); }

  ensureGlobalDb() {
    if (this.closed) throw new PilineError('plugin/closed', 'PiLine is shutting down.', 503);
    const wasReady = this.storeManager.globalReady, instanceId = this.ctx.profileContext?.name || 'local';
    const g = this.storeManager.openGlobal(this.ctx, { ...Wf.GLOBAL_DB_OPTS, instanceId, pluginVersion: __PLUGIN_VERSION__ });
    if (!wasReady) Wf.bootstrapGlobalDb(g.db, instanceId, Wf.BUILTIN_PRESETS_DIR);
    return g.db;
  }
  ensureGlobal() { this.ensureGlobalDb(); return this; }
  applyBuiltinPresets() { return Wf.applyBuiltinPresetsDomain(this.ensureGlobalDb(), Wf.BUILTIN_PRESETS_DIR); }
  globalAgentsRaw() { return listDesignAgents(this.ensureGlobalDb(), 'global'); }
  globalGraphsRaw(publishedOnly = false) { return listDesignGraphs(this.ensureGlobalDb(), 'global', publishedOnly); }
  globalState() { return globalStateView(this.ensureGlobalDb(), this.ctx, GLOBAL_PATHS); }
  globalDesignState() { return { scope: 'global', workspace: { id: 'global', name: '全局共享', path: '' }, agents: this.globalAgentsRaw(), graphs: this.globalGraphsRaw(false), tasks: [], instances: [], serverTime: new Date().toISOString() }; }
  openWorkspace(ws: ActionPayload) { return Wf.openWorkspaceDomain(this.storeManager, ws); }
  resolveContext(sessionId?: string | null): WorkspaceContext {
    if (this.closed) throw new PilineError('plugin/closed', 'PiLine is shutting down.', 503);
    const sid = sessionId ?? null;
    this.ensureGlobalDb();
    const ws = this.workspace(sid), store = this.storeManager.getStore(ws.path) || this.openWorkspace(ws);
    store.workspace = ws;
    const wctx = this.storeManager.contextFor(store, sid);
    this.currentSessionId = sid; this._lastCtx = wctx;
    return wctx;
  }
  ensure(sessionId?: string | null) { this.resolveContext(sessionId); return this; }

  private ctxOf(wctx?: WorkspaceContext, sid?: string | null) { return wctx || this._lastCtx || this.resolveContext(sid ?? this.currentSessionId); }
  private wsPathOf(sid?: string | null) { try { return this.workspace(sid)?.path || ''; } catch { return ''; } }
  private dbFor(rawScope: string, wctx?: WorkspaceContext) { const s = Agent.normalizeScope(rawScope), w = s === 'global' ? null : this.ctxOf(wctx); return { s, w, db: s === 'global' ? this.ensureGlobalDb() : w!.db }; }
  private wsMut(wctx: WorkspaceContext | undefined, fn: (w: WorkspaceContext) => void) { const w = this.ctxOf(wctx); fn(w); return this.stateForContext(w); }
  private syncThen(w: WorkspaceContext, kind: string, sync: () => void) { Sc.syncConfigSafe(w.store, kind, sync); return this.stateForContext(w); }
  private wsSync(wctx: WorkspaceContext | undefined, kind: string, fn: (w: WorkspaceContext) => (() => void) | false) { const w = this.ctxOf(wctx), sync = fn(w); return sync ? this.syncThen(w, kind, sync) : this.stateForContext(w); }
  private withActor<T>(sid: string, roles: string[], taskId: string | null, fn: (w: WorkspaceContext, actor: any) => T, notify = false): T {
    const w = this.resolveContext(sid), out = fn(w, Sess.requireTaskActorInDb(w.db, sid, roles, taskId));
    if (notify) this.noteChange();
    return out;
  }
  private l12<T>(sid: string, p: ActionPayload, fn: (w: WorkspaceContext, actor: any) => T, notify = false) { return this.withActor(sid, ['L1', 'L2'], p?.taskId || null, fn, notify); }

  stateForContext(wctx: WorkspaceContext) { return buildWorkspaceState(wctx, { runtime: this.runtime, sessionState: this.sessionState, onChange: () => this.noteChange() }); }
  state(sessionId?: string | null) { return this.stateForContext(this.resolveContext(sessionId)); }
  scopedState(taskId: string, wctx?: WorkspaceContext) { return loadScopedTaskState(this.ctxOf(wctx).db, taskId, new Date().toISOString()); }
  action(body: ActionPayload) { return dispatchWorkspaceAction(this, body); }
  globalAction(body: ActionPayload) { return dispatchGlobalAction(this, body); }
  catalog(sessionId?: string) { return Sc.loadCatalog(this.ctx, sessionId, this.wsPathOf(sessionId) || this._lastCtx?.workspace?.path || ''); }

  // Skills / Prompt / Settings
  taskColumnsKey() { return `task.columns.${this.ctxOf().workspaceId}`; }
  taskColumns(wctx?: WorkspaceContext) { return Sc.readTaskColumns(this.ctxOf(wctx)); }
  projectPrompt(wctx?: WorkspaceContext) { return Sc.projectPromptOfDb(this.ctxOf(wctx).db); }
  setProjectPrompt(p: ActionPayload = {}, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => this.action({ sessionId: w.sessionId, type: 'workspace.prompt.save', payload: p })); }
  workspaceSkillRoot(wctx?: WorkspaceContext) { return Sc.findProjectRoot(this.ctxOf(wctx).workspace.path); }
  workspaceSkillList(wctx?: WorkspaceContext) { return Sc.discoverWorkspaceSkills(this.workspaceSkillRoot(wctx).root); }
  skillsStats(withWorkspace: boolean, systemDirs?: any) { return Sc.skillsStats(this.ensureGlobalDb(), withWorkspace ? this.ctxOf() : null, systemDirs); }
  skillRead(p: any = {}, systemDirs?: any) { return Sc.skillReadWorkspace(this.resolveContext(this.currentSessionId), p, systemDirs); }
  globalSkillRead(p: any = {}, systemDirs?: any) { return Sc.skillReadGlobal(this.ensureGlobalDb(), p, systemDirs); }
  hostReservedSkillNamesFor(sid?: string | null) { return Sc.hostReservedSkillNames(this.ctx, this.wsPathOf(sid)); }
  validateOwnedSkillListAsync(input: ActionPayload, label: string, refsOnly: boolean, sid?: string | null) { return Sc.validateOwnedSkillListAsync(this.ctx, input, label, refsOnly, this.wsPathOf(sid)); }
  readWorkspaceSkill(p: ActionPayload = {}) { return Sc.readWorkspaceSkillForUi(this.ctxOf(), p); }
  syncAgentFile(agentId: string, prevName: string | null = null, wctx?: WorkspaceContext) { return Sc.syncAgentFile(this.ctxOf(wctx), agentId, prevName); }
  async saveWorkspaceSkill(p: ActionPayload = {}, sid?: string) { const r = await Sc.saveWorkspaceSkillDomain(this.ctx, this.resolveContext(sid ?? this.currentSessionId), p); this.noteChange(); return r; }
  deleteWorkspaceSkill(p: ActionPayload = {}, sid?: string) {
    const w = this.resolveContext(sid ?? this.currentSessionId), r = Sc.deleteWorkspaceSkillDomain(w, p, { syncAgent: id => Sc.syncConfigSafe(w.store, 'agent.skillDetach', () => this.syncAgentFile(id, null, w)), syncGraph: id => Sc.syncConfigSafe(w.store, 'graph.skillDetach', () => Sc.syncGraphFile(w, id)) });
    this.noteChange(); return r;
  }

  // Dual-Scope Agent & Workflow
  validateGraph(vid: string, rawScope = 'workspace', reserved?: any) { const { s, db } = this.dbFor(rawScope); return Wf.validateGraphDomain(db, s, vid, Array.isArray(reserved) ? reserved : undefined); }
  publishWantedSkills(vid: string, rawScope = 'workspace') { const { s, db } = this.dbFor(rawScope); return Wf.publishWantedSkills(db, s, vid); }
  publishSkillsCheck(vid: string, rawScope = 'workspace', wctx?: WorkspaceContext) { const { s, w, db } = this.dbFor(rawScope, wctx); return Wf.publishSkillsCheck(this.ctx, db, s, vid, w?.workspace.path); }
  createAgent(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsSync(wctx, 'agent.create', w => { const r = Agent.createAgentDomain(w.db, 'workspace', w.workspaceId, p); return () => this.syncAgentFile(r.id, null, w); }); }
  setAgent(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsSync(wctx, 'agent.save', w => { const r = Agent.saveAgentDomain(w.db, 'workspace', p); return () => this.syncAgentFile(r.id, r.previousName, w); }); }
  setAvatar(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsSync(wctx, 'agent.avatar', w => { const r = Agent.setAvatarDomain(w.db, 'workspace', p); return () => this.syncAgentFile(r.id, null, w); }); }
  deleteAgent(p: ActionPayload, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx), r: any = Agent.deleteAgentDomain(w.db, 'workspace', p); return r.confirmationNeeded ? r : this.syncThen(w, 'agent.delete', () => Sc.removeJsonFile(join(Sc.resolveConfigDirs(w.workspace.path).agents, `${Sc.safeFileStem(r.name)}.json`))); }
  createGraph(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsSync(wctx, 'graph.create', w => { const r = Wf.createGraphDomain(w.db, 'workspace', w.workspaceId, p); return () => Sc.syncGraphFile(w, r.graphId); }); }
  newDraft(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsSync(wctx, 'graph.newDraft', w => { const r = Wf.newDraftDomain(w.db, 'workspace', p.graphId); return r.created ? () => Sc.syncGraphFile(w, r.graphId) : false; }); }
  saveGraph(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsSync(wctx, 'graph.save', w => { const r = Wf.saveGraphDomain(w.db, 'workspace', p); return () => Sc.syncGraphFile(w, r.graphId); }); }
  publishGraph(p: ActionPayload, reserved?: any, wctx?: WorkspaceContext) { return this.wsSync(wctx, 'graph.publish', w => { const r = Wf.commitPublishVersion(w.db, 'workspace', p.versionId, Array.isArray(reserved) ? reserved : undefined); return r.alreadyPublished ? false : () => Sc.syncGraphFile(w, r.graphId); }); }
  archiveGraph(p: ActionPayload, wctx?: WorkspaceContext) {
    const w = this.ctxOf(wctx), r: any = Wf.archiveGraphDomain(w.db, 'workspace', p);
    if (r.confirmationNeeded) return r;
    Sc.syncConfigSafe(w.store, 'graph.archive', () => Sc.removeJsonFile(join(Sc.resolveConfigDirs(w.workspace.path).workflows, `${Sc.safeFileStem(r.key)}.json`)));
    this.noteChange();
    return { archived: r.archived, referencedTasks: r.referencedTasks, onlyArchive: r.onlyArchive, state: this.stateForContext(w) };
  }
  exportGlobalWorkflow(p: ActionPayload) { return Wf.exportWorkflowDomain(this.ensureGlobalDb(), 'global', p.graphId); }
  importGlobalWorkflow(p: ActionPayload) { Wf.importWorkflowDomain(this.ensureGlobalDb(), 'global', null, p); return this.globalDesignState(); }
  exportWorkflow(p: ActionPayload) { return String(p.graphId || '').startsWith('shared:graph:') ? this.exportGlobalWorkflow({ graphId: p.graphId }) : Wf.exportWorkflowDomain(this.resolveContext(p.sessionId).db, 'workspace', p.graphId); }
  importWorkflow(p: ActionPayload) { const w = this.resolveContext(p.sessionId), r = Wf.importWorkflowDomain(w.db, 'workspace', w.workspaceId, p); return this.syncThen(w, 'workflow.import', () => Sc.syncGraphFile(w, r.graphId)); }
  async instantiateWorkflow(rawGraphId: string, sid?: string, wctx?: WorkspaceContext) { const w = wctx || this.resolveContext(sid), r = await Wf.instantiateWorkflowDomain(this.ctx, w, rawGraphId); Sc.syncConfigSafe(w.store, 'workflow.instantiate', () => Sc.syncGraphFile(w, r.graphId)); return r; }
  async instantiateAgent(rawAgentId: string, sid?: string, wctx?: WorkspaceContext) { const w = wctx || this.resolveContext(sid), r = await Wf.instantiateAgentDomain(this.ctx, w, rawAgentId); Sc.syncConfigSafe(w.store, 'agent.instantiate', () => this.syncAgentFile(r.agentId, null, w)); return r; }
  agentStore(rawScope = 'workspace', sid?: string) { return createAgentStore(this, rawScope, sid); }
  graphStore(rawScope = 'workspace', sid?: string) { return createGraphStore(this, rawScope, sid); }

  // Task / Session / Interaction / Command
  roleOf(sid?: string | null) { return Sess.roleOfDb(this.resolveContext(sid).db, sid); }
  /* v29 Agent 直接对话：薄委托，规则在 domain/agent-chat.ts。 */
  agentChats(wctx?: WorkspaceContext) { return Chat.agentChatsView(this.ctxOf(wctx)); }
  /* 对话抽屉的只读预览：该 Agent 实际生效的系统提示词 ＋ 已挂 Skill。 */
  agentChatPreview(p: ActionPayload = {}, wctx?: WorkspaceContext) { return Chat.chatPreviewDomain(this.ctxOf(wctx), p); }
  /* v30 会话归档：薄委托，规则在 domain/session.ts（显示标记，不改 status）。 */
  archiveSession(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Sess.setSessionArchivedDomain(w, p, true)); }
  unarchiveSession(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Sess.setSessionArchivedDomain(w, p, false)); }
  async startAgentChat(p: ActionPayload, wctx?: WorkspaceContext) { const r = await Chat.startAgentChatDomain(this.ctxOf(wctx), this.runtime, p || {}); this.noteChange(); return r; }
  requireTaskActor(sid: string, roles: string[], taskId: string | null = null) { return this.withActor(sid, roles, taskId, (_w, a) => a); }
  bindTaskSession(p: ActionPayload, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); return withImmediateTx(w.db, tx => upsertSessionBinding(tx, w.workspaceId, p)); }
  effectiveNodeRuntime(tx: any, taskId: string, nodeRow: ActionPayload) { return Task.effectiveNodeRuntime(tx, this.storeManager.globalDb, taskId, nodeRow); }
  runningAgentCount(taskId: string, wctx?: WorkspaceContext) { return runningAgentCountOf(this.ctxOf(wctx).db, taskId); }
  resolveTaskRef(ref: ActionPayload, wctx?: WorkspaceContext) { return resolveTaskRef(this.ctxOf(wctx).db, ref); }
  taskById(taskId: string) { return getTaskById(this.ctxOf().db, taskId); }
  taskPendingSkills(taskId: string, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); return Task.pendingSkillsForTask(w.db, w.globalDb, taskId); }
  assertTaskSkillsAvailable(taskId: string, wctx?: WorkspaceContext) { return Task.assertTaskSkillsAvailableDomain(this.ctx, this.ctxOf(wctx), taskId); }
  createTaskRow(p: ActionPayload, wctx?: WorkspaceContext) { return Task.createTaskRowDomain(this.ctxOf(wctx), p); }
  createTask(p: ActionPayload) { return this.wsMut(undefined, w => Task.createTaskRowDomain(w, p)); }
  async runTask(p: ActionPayload = {}, callerAgent: any = null, signal: any = null, wctx?: WorkspaceContext) {
    const w = wctx || this.resolveContext(callerAgent?.id ?? this.currentSessionId);
    if (callerAgent?.id && Sess.roleOfDb(w.db, callerAgent.id).role !== 'L0') throw new PilineError('actor/role', 'piline_run requires the L0/main session; L1/L2 cannot start tasks.', 403);
    const res = await Task.runTaskDomain(this.ctx, w, this.runtime, p, callerAgent, signal);
    this.noteChange(); return res;
  }
  startTask(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.startTaskDomain(w, p.taskId)); }
  completeTask(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.completeTaskDomain(w, p, this.runtime)); }
  terminateTask(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.terminateTaskDomain(w, this.runtime, p)); }
  /* 受阻卡的「解除」：resume / reassign / skip / terminate（Geeson D1-A）。来自插件页，操作者是人。 */
  resolveBlocked(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.resolveBlockedDomain(w, this.runtime, { ...p, actorSession: this.currentSessionId ?? null })); }
  pauseTask(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.pauseTaskDomain(w, p.taskId)); }
  resumeTask(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.resumeTaskDomain(w, p.taskId)); }
  archiveTaskUI(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.archiveTaskDomain(w, p.taskId)); }
  applyHumanGate(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.applyHumanGateDomain(w, this.runtime, p)); }
  applyRework(opts: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.applyReworkDomain(w, opts)); }
  reworkTask(p: ActionPayload, wctx?: WorkspaceContext) { return this.wsMut(wctx, w => Task.applyReworkDomain(w, { taskId: p.taskId, targetNodeId: p.nodeId, reason: String(p.reason || p.note || '显式返工').slice(0, 500), by: 'engine', actorSession: w.sessionId, actorKind: 'human' })); }
  updateTaskUI(p: ActionPayload, wctx?: WorkspaceContext) { const { taskId, sessionId: _s, type: _t, ...rest } = p; return this.wsMut(wctx, w => Task.applyTaskPatchDomain(w, getTaskById(w.db, taskId), Task.pickTaskPatch(rest), 'ui')); }
  updateTaskFields(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => { Task.updateTaskFieldsDomain(w, a, p); return this.stateForContext(w); }); }
  claimNode(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Task.claimNodeDomain(w, a, p), true); }
  completeNode(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Task.completeNodeDomain(w, a, p, this.runtime), true); }
  blockNode(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Task.blockNodeDomain(w, a, p), true); }
  reworkNode(sid: string, p: ActionPayload) { return this.withActor(sid, ['L1'], p.taskId || null, (w, a) => { this.reworkTask({ taskId: a.taskId, nodeId: p.nodeId }, w); return this.scopedState(a.taskId, w); }); }
  getTaskForAgent(sid: string, p: ActionPayload = {}) { return this.l12(sid, (null as unknown as ActionPayload), (w, a) => Task.getTaskForAgentDomain(w, a, p)); }
  agentNote(sid: string, args: any = {}) { return this.l12(sid, args, (w, a) => Task.agentNoteDomain(w, a, args)); }
  putArtifact(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Task.putArtifactDomain(w, a, p), true); }
  listArtifacts(sid: string, p: any = {}) { return this.l12(sid, p, (w, a) => Task.listArtifactsDomain(w, a, p)); }
  taskDirFor(sid: string) { return this.l12(sid, (null as unknown as ActionPayload), (w, a) => { const r = Task.taskDirForDomain(w, a); if (r.created) this.noteChange(); return { taskId: r.taskId, dir: r.dir, prompt: r.prompt }; }); }
  async bindL2(sid: string, p: any, callerAgent: any = null) { const r = await this.withActor(sid, ['L1'], null, (w, a) => Sess.bindL2Domain(w, a, p, callerAgent, this.runtime, this.sessionState)); this.noteChange(); return r; }
  askUser(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Inter.askUserDomain(w, a, p)); }
  answerBatchFromChat(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Inter.answerBatchFromChatDomain(w.db, a, p, () => this.noteChange())); }
  answerBatch(batchId: string, answers: any, sess: any = null, wctx?: WorkspaceContext) { return Inter.answerBatchDomain(this.ctxOf(wctx).db, batchId, answers, { session: sess, via: 'panel' }, () => this.noteChange()); }
  /* 「忽略」一张询问卡（Geeson D2-A）：记为带标记的答案，卡片消失、发问 Agent 收到「人工忽略」。 */
  ignoreAskBatch(batchId: string, note: string, sess: any = null, wctx?: WorkspaceContext) { return Inter.ignoreAskBatchDomain(this.ctxOf(wctx).db, batchId, note, sess, () => this.noteChange()); }
  answerAsk(id: string, ans: any, sess: any = null, wctx?: WorkspaceContext) { return Inter.answerAskDomain(this.ctxOf(wctx).db, id, ans, sess, () => this.noteChange()); }
  expireAsk(id: string, db?: any) { return Inter.expireAskDomain(db || this.ctxOf().db, id, () => this.noteChange()); }
  notifyUser(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Inter.notifyUserDomain(w, a, p, () => this.noteChange())); }
  consult(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Inter.consultDomain(w, a, p, () => this.noteChange())); }
  consultReply(sid: string, p: ActionPayload) { return this.l12(sid, p, (w, a) => Inter.consultReplyDomain(w, a, p, () => this.noteChange())); }
  consultGet(sid: string, p: any = {}) { return this.l12(sid, p, (w, a) => Inter.consultGetDomain(w, a, p)); }
  runHumanGate(sid: any, args: any) { return this.withActor(sid, ['L1'], null, (w, a) => Inter.runHumanGateDomain(w, a, args, payload => this.applyHumanGate(payload, w))); }
  pilineCommand(name: string, agent: any, rawInput: any, signal: any = null) { return runPilineCommand(this, this.resolveContext(agent?.id ?? this.currentSessionId), this.stopConfirmAt, name, agent, rawInput, signal); }
  event(tx: any, opts: any = {}) { return insertTaskEvent(tx, opts); }
  classifyRunEnd(stopReason: any) { return Sess.classifyRunEnd(stopReason); }
  onSubagentStart(info: any) { Sess.onSubagentStartDomain(this.storeManager, this.sessionState, info, () => this.noteChange()); }
  onSubagentEnd(info: any) { Sess.onSubagentEndDomain(this.storeManager, this.sessionState, info, () => this.noteChange()); }
  onAgentStatus(payload: any) { Sess.onAgentStatusDomain(this.sessionState, this._statusTimer, payload, () => this.noteChange(), () => this.closed, this.storeManager); }
  auditWrite(sid: any, tool: string, args: any, ok: boolean, error = '', callId: any = null) {
    let role = '', db: any = null;
    try { const w = this.resolveContext(sid || undefined); db = w.db; role = Sess.roleOfDb(w.db, sid || w.sessionId)?.role || ''; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    if (db) Sess.auditWriteDomain(this.sessionState, db, role, sid, tool, args, ok, error, callId);
    else if (callId) this.sessionState.auditSeen.set(callId, true);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.statusPushTimer) { clearTimeout(this.statusPushTimer); this.statusPushTimer = null; }
    try { this.dispatcher?.stop(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    this.changeBus.close(); this.storeManager.close(); this._lastCtx = null;
  }
}
