// Thin Facade / Composition Root for PiLine Host.
// Wires StoreManager, ChangeBus, SessionRuntimeState, domain services, and
// transport dispatchers while keeping the backward-compatible surface.
// All async & domain paths operate on immutable WorkspaceContext snapshots.

import { join } from 'node:path';
import { PilineError } from './core/errors.js';
import { BoundedMap, ChangeBus } from './core/change-bus.js';
import { resolveGlobalDbPath, resolveProfileDir, resolveWorkspaceDbPath } from './core/paths.js';
import { StoreManager, type WorkspaceContext } from './core/store-manager.js';
import { withImmediateTx } from './core/db.js';
import { globalStateView, listDesignAgents, listDesignGraphs } from './repo/design-repo.js';
import { getTaskById, loadScopedTaskState, resolveTaskRef } from './repo/task-repo.js';
import { insertTaskEvent, upsertSessionBinding } from './repo/collab-repo.js';
import { buildWorkspaceState } from './domain/state.js';
import * as Agent from './domain/agent.js';
import * as Wf from './domain/workflow.js';
import * as Task from './domain/task-engine.js';
import * as Sess from './domain/session.js';
import * as Inter from './domain/interaction.js';
import * as Sc from './domain/skills-config.js';
import { createAgentStore, createGraphStore, dispatchGlobalAction, dispatchWorkspaceAction } from './transport/actions.js';
import { buildDiagnostics } from './transport/tools.js';
import { runPilineCommand } from './transport/commands.js';

export { PilineError };
export { reconcileTasks } from './domain/task-engine.js';
export { instanceRoleToken, taskNumOf, instanceHandleOf, dshSpawnNameOf } from './domain/agent.js';
export { PROJECT_PROMPT_KEY, PROJECT_PROMPT_MAX_CHARS, normalizeProjectPrompt, projectPromptOfDb, DEFAULT_L1_AGENT_KEY, agentBasePrompt } from './domain/skills-config.js';
export { sanitizeNodeList, nodeListJson, nodeSkills, nodeModels, mergeSkills, nodeExportView, nodeView, isProviderModel, graphConfigWarnings } from '../shared/wf-validate.js';

const GLOBAL_PATHS = { globalDbPath: resolveGlobalDbPath, profileDir: resolveProfileDir, workspaceDbPath: resolveWorkspaceDbPath };

export class PilineService {
  ctx: any; config: any; closed = false; runtime: any = null; dispatcher: any = null;
  storeManager = new StoreManager(); changeBus = new ChangeBus(); sessionState = Sess.createSessionRuntimeState();
  askWaiters = new Map<string, (v: any) => void>(); stopConfirmAt = new BoundedMap<string, number>(200, 120000);
  statusPushTimer: any = null; commandRegistry: any = null; commandsInstanceInfo: any = null;
  registrations: any = { commands: [], skills: [], tools: [], promptSection: [], registeredAt: null };
  promptSectionDiag: any = { state: 'unregistered', error: null, textFailures: 0, lastTextError: null };
  currentSessionId: string | null = null;
  private _lastCtx: WorkspaceContext | null = null;
  private _statusTimer: { current: any };

  constructor(ctx: any, config: any = {}) {
    this.ctx = ctx;
    this.config = config;
    const self = this;
    this._statusTimer = {
      get current() { return self.statusPushTimer; },
      set current(t: any) { self.statusPushTimer = t; },
    };
  }

  // Legacy read-only accessors mapped onto the most recently resolved store.
  get stores() { return this.storeManager.stores; }
  get global() { return this.storeManager.globalDb; }
  get db() { return this._lastCtx?.db ?? null; }
  get workspaceId() { return this._lastCtx?.workspaceId ?? null; }
  get workspaceObj() { return this._lastCtx?.workspace ?? null; }
  get changeListeners() { return this.changeBus.changeListeners; }
  get closeListeners() { return this.changeBus.closeListeners; }
  get auditSeen() { return this.sessionState.auditSeen; }
  get dshActivity() { return this.sessionState.dshActivity; }
  get dshChildren() { return this.sessionState.dshChildren; }

  attachRuntime(runtime: any) { this.runtime = runtime || null; return this; }
  currentRevision() { return this.changeBus.currentRevision(); }
  noteChange() { return this.changeBus.noteChange(); }
  subscribeChanges(fn: any, onClose?: any) { return this.changeBus.subscribeChanges(fn, onClose); }
  normalizeScope(raw: any) { return Agent.normalizeScope(raw); }
  workspace(sessionId?: string | null) { return this.storeManager.resolveWorkspace(this.ctx, sessionId); }
  diagnostics(sessionId: any = null) { return buildDiagnostics(this, sessionId); }

  recordRegistration(kind: string, name: string) { const list = this.registrations[kind]; if (Array.isArray(list) && !list.includes(name)) list.push(name); this.registrations.registeredAt = new Date().toISOString(); }
  recordPromptSection(state: string, error: any = null) { this.promptSectionDiag = { ...this.promptSectionDiag, state, error: error ? String(error).slice(0, 400) : null }; this.recordRegistration('promptSection', state); }
  recordPromptSectionTextError(error: any) { this.promptSectionDiag.textFailures = (this.promptSectionDiag.textFailures || 0) + 1; this.promptSectionDiag.lastTextError = String(error || '').slice(0, 400); }

  ensureGlobalDb() {
    if (this.closed) throw new PilineError('plugin/closed', 'PiLine is shutting down.', 503);
    const wasReady = this.storeManager.globalReady;
    const instanceId = this.ctx.profileContext?.name || 'local';
    const g = this.storeManager.openGlobal(this.ctx, { ...Wf.GLOBAL_DB_OPTS, instanceId, pluginVersion: '0.9.0' });
    if (!wasReady) Wf.bootstrapGlobalDb(g.db, instanceId, Wf.BUILTIN_PRESETS_DIR);
    return g.db;
  }
  ensureGlobal() { this.ensureGlobalDb(); return this; }
  applyBuiltinPresets() { return Wf.applyBuiltinPresetsDomain(this.ensureGlobalDb(), Wf.BUILTIN_PRESETS_DIR); }
  globalAgentsRaw() { return listDesignAgents(this.ensureGlobalDb(), 'global'); }
  globalGraphsRaw(publishedOnly = false) { return listDesignGraphs(this.ensureGlobalDb(), 'global', publishedOnly); }
  globalState() { return globalStateView(this.ensureGlobalDb(), this.ctx, GLOBAL_PATHS); }
  globalDesignState() {
    return {
      scope: 'global', workspace: { id: 'global', name: '全局共享', path: '' },
      agents: this.globalAgentsRaw(), graphs: this.globalGraphsRaw(false),
      tasks: [], instances: [], serverTime: new Date().toISOString(),
    };
  }

  openWorkspace(ws: any) { return Wf.openWorkspaceDomain(this.storeManager, ws); }

  resolveContext(sessionId?: string | null): WorkspaceContext {
    if (this.closed) throw new PilineError('plugin/closed', 'PiLine is shutting down.', 503);
    const sid = sessionId ?? null;
    this.ensureGlobalDb();
    const ws = this.workspace(sid);
    const store = this.storeManager.getStore(ws.path) || this.openWorkspace(ws);
    store.workspace = ws;
    const wctx = this.storeManager.contextFor(store, sid);
    this.currentSessionId = sid;
    this._lastCtx = wctx;
    return wctx;
  }
  ensure(sessionId?: string | null) { this.resolveContext(sessionId); return this; }

  private ctxOf(wctx?: WorkspaceContext, sid?: string | null) { return wctx || this._lastCtx || this.resolveContext(sid ?? this.currentSessionId); }
  private wsPathOf(sid?: string | null) { try { return this.workspace(sid)?.path || ''; } catch { return ''; } }
  private actorIn(sid: any, roles: string[], taskId: string | null = null) {
    const w = this.resolveContext(sid);
    return { w, actor: Sess.requireTaskActorInDb(w.db, sid, roles, taskId, () => this.noteChange()) };
  }
  private syncThen(w: WorkspaceContext, kind: string, sync: () => void) {
    Sc.syncConfigSafe(w.store, kind, sync);
    return this.stateForContext(w);
  }

  stateForContext(wctx: WorkspaceContext) { return buildWorkspaceState(wctx, { runtime: this.runtime, sessionState: this.sessionState, onChange: () => this.noteChange() }); }
  state(sessionId?: string | null) { return this.stateForContext(this.resolveContext(sessionId)); }
  scopedState(taskId: string, wctx?: WorkspaceContext) { return loadScopedTaskState(this.ctxOf(wctx).db, taskId, new Date().toISOString()); }
  action(body: any) { return dispatchWorkspaceAction(this, body); }
  globalAction(body: any) { return dispatchGlobalAction(this, body); }
  async catalog(sessionId?: string) { return Sc.loadCatalog(this.ctx, sessionId, this.wsPathOf(sessionId) || this._lastCtx?.workspace?.path || ''); }

  // ===== Skills / Prompt / Settings =====
  taskColumnsKey() { return `task.columns.${this.ctxOf().workspaceId}`; }
  taskColumns(wctx?: WorkspaceContext) { return Sc.readTaskColumns(this.ctxOf(wctx)); }
  projectPrompt(wctx?: WorkspaceContext) { return Sc.projectPromptOfDb(this.ctxOf(wctx).db); }
  setProjectPrompt(p: any = {}, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); this.action({ sessionId: w.sessionId, type: 'workspace.prompt.save', payload: p }); return this.stateForContext(w); }
  workspaceSkillRoot(wctx?: WorkspaceContext) { return Sc.findProjectRoot(this.ctxOf(wctx).workspace.path); }
  workspaceSkillList(wctx?: WorkspaceContext) { return Sc.discoverWorkspaceSkills(this.workspaceSkillRoot(wctx).root); }
  skillsStats(withWorkspace: boolean, systemDirs?: any) { return Sc.skillsStats(this.ensureGlobalDb(), withWorkspace ? this.ctxOf() : null, systemDirs); }
  skillRead(p: any = {}, systemDirs?: any) { return Sc.skillReadWorkspace(this.resolveContext(this.currentSessionId), p, systemDirs); }
  globalSkillRead(p: any = {}, systemDirs?: any) { return Sc.skillReadGlobal(this.ensureGlobalDb(), p, systemDirs); }
  hostReservedSkillNamesFor(sid?: string | null) { return Sc.hostReservedSkillNames(this.ctx, this.wsPathOf(sid)); }
  validateOwnedSkillListAsync(input: any, label: string, refsOnly: boolean, sid?: string | null) { return Sc.validateOwnedSkillListAsync(this.ctx, input, label, refsOnly, this.wsPathOf(sid)); }
  async saveWorkspaceSkill(p: any = {}, sid?: string) { const r = await Sc.saveWorkspaceSkillDomain(this.ctx, this.resolveContext(sid ?? this.currentSessionId), p); this.noteChange(); return r; }
  readWorkspaceSkill(p: any = {}) { return Sc.readWorkspaceSkillForUi(this.ctxOf(), p); }
  deleteWorkspaceSkill(p: any = {}, sid?: string) {
    const w = this.resolveContext(sid ?? this.currentSessionId);
    const r = Sc.deleteWorkspaceSkillDomain(w, p, {
      syncAgent: id => Sc.syncConfigSafe(w.store, 'agent.skillDetach', () => this.syncAgentFile(id, null, w)),
      syncGraph: id => Sc.syncConfigSafe(w.store, 'graph.skillDetach', () => Sc.syncGraphFile(w, id)),
    });
    this.noteChange();
    return r;
  }
  syncAgentFile(agentId: string, prevName: string | null = null, wctx?: WorkspaceContext) { return Sc.syncAgentFile(this.ctxOf(wctx), agentId, prevName); }

  // ===== Dual-Scope Agent & Workflow =====
  validateGraph(vid: string, rawScope = 'workspace', reserved?: any) {
    const s = Agent.normalizeScope(rawScope);
    return Wf.validateGraphDomain(s === 'global' ? this.ensureGlobalDb() : this.ctxOf().db, s, vid, Array.isArray(reserved) ? reserved : undefined);
  }
  publishWantedSkills(vid: string, rawScope = 'workspace') { const s = Agent.normalizeScope(rawScope); return Wf.publishWantedSkills(s === 'global' ? this.ensureGlobalDb() : this.ctxOf().db, s, vid); }
  publishSkillsCheck(vid: string, rawScope = 'workspace', wctx?: WorkspaceContext) {
    const s = Agent.normalizeScope(rawScope), w = s === 'global' ? null : this.ctxOf(wctx);
    return Wf.publishSkillsCheck(this.ctx, s === 'global' ? this.ensureGlobalDb() : w!.db, s, vid, w?.workspace.path);
  }
  createAgent(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); const r = Agent.createAgentDomain(w.db, 'workspace', w.workspaceId, p); return this.syncThen(w, 'agent.create', () => this.syncAgentFile(r.id, null, w)); }
  setAgent(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); const r = Agent.saveAgentDomain(w.db, 'workspace', p); return this.syncThen(w, 'agent.save', () => this.syncAgentFile(r.id, r.previousName, w)); }
  setAvatar(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); const r = Agent.setAvatarDomain(w.db, 'workspace', p); return this.syncThen(w, 'agent.avatar', () => this.syncAgentFile(r.id, null, w)); }
  deleteAgent(p: any, wctx?: WorkspaceContext) {
    const w = this.ctxOf(wctx), r: any = Agent.deleteAgentDomain(w.db, 'workspace', p);
    return r.confirmationNeeded ? r : this.syncThen(w, 'agent.delete', () => Sc.removeJsonFile(join(Sc.resolveConfigDirs(w.workspace.path).agents, `${Sc.safeFileStem(r.name)}.json`)));
  }
  createGraph(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); const r = Wf.createGraphDomain(w.db, 'workspace', w.workspaceId, p); return this.syncThen(w, 'graph.create', () => Sc.syncGraphFile(w, r.graphId)); }
  newDraft(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); const r = Wf.newDraftDomain(w.db, 'workspace', p.graphId); return r.created ? this.syncThen(w, 'graph.newDraft', () => Sc.syncGraphFile(w, r.graphId)) : this.stateForContext(w); }
  saveGraph(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); const r = Wf.saveGraphDomain(w.db, 'workspace', p); return this.syncThen(w, 'graph.save', () => Sc.syncGraphFile(w, r.graphId)); }
  publishGraph(p: any, reserved?: any, wctx?: WorkspaceContext) {
    const w = this.ctxOf(wctx), r = Wf.commitPublishVersion(w.db, 'workspace', p.versionId, Array.isArray(reserved) ? reserved : undefined);
    return r.alreadyPublished ? this.stateForContext(w) : this.syncThen(w, 'graph.publish', () => Sc.syncGraphFile(w, r.graphId));
  }
  archiveGraph(p: any, wctx?: WorkspaceContext) {
    const w = this.ctxOf(wctx), r: any = Wf.archiveGraphDomain(w.db, 'workspace', p);
    if (r.confirmationNeeded) return r;
    Sc.syncConfigSafe(w.store, 'graph.archive', () => Sc.removeJsonFile(join(Sc.resolveConfigDirs(w.workspace.path).workflows, `${Sc.safeFileStem(r.key)}.json`)));
    this.noteChange();
    return { archived: r.archived, referencedTasks: r.referencedTasks, onlyArchive: r.onlyArchive, state: this.stateForContext(w) };
  }
  exportGlobalWorkflow(p: any) { return Wf.exportWorkflowDomain(this.ensureGlobalDb(), 'global', p.graphId); }
  importGlobalWorkflow(p: any) { Wf.importWorkflowDomain(this.ensureGlobalDb(), 'global', null, p); return this.globalDesignState(); }
  exportWorkflow(p: any) { return String(p.graphId || '').startsWith('shared:graph:') ? this.exportGlobalWorkflow({ graphId: p.graphId }) : Wf.exportWorkflowDomain(this.resolveContext(p.sessionId).db, 'workspace', p.graphId); }
  importWorkflow(p: any) { const w = this.resolveContext(p.sessionId), r = Wf.importWorkflowDomain(w.db, 'workspace', w.workspaceId, p); return this.syncThen(w, 'workflow.import', () => Sc.syncGraphFile(w, r.graphId)); }
  async instantiateWorkflow(rawGraphId: string, sid?: string, wctx?: WorkspaceContext) {
    const w = wctx || this.resolveContext(sid), r = await Wf.instantiateWorkflowDomain(this.ctx, w, rawGraphId);
    Sc.syncConfigSafe(w.store, 'workflow.instantiate', () => Sc.syncGraphFile(w, r.graphId));
    return r;
  }
  async instantiateAgent(rawAgentId: string, sid?: string, wctx?: WorkspaceContext) {
    const w = wctx || this.resolveContext(sid), r = await Wf.instantiateAgentDomain(this.ctx, w, rawAgentId);
    Sc.syncConfigSafe(w.store, 'agent.instantiate', () => this.syncAgentFile(r.agentId, null, w));
    return r;
  }
  agentStore(rawScope = 'workspace', sid?: string) { return createAgentStore(this, rawScope, sid); }
  graphStore(rawScope = 'workspace', sid?: string) { return createGraphStore(this, rawScope, sid); }

  // ===== Task, Session, Interaction & Command =====
  roleOf(sid?: string | null) { return Sess.roleOfDb(this.resolveContext(sid).db, sid); }
  requireTaskActor(sid: any, roles: string[], taskId: string | null = null) { return this.actorIn(sid, roles, taskId).actor; }
  bindTaskSession(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); return withImmediateTx(w.db, tx => upsertSessionBinding(tx, w.workspaceId, p)); }
  effectiveNodeRuntime(tx: any, taskId: string, nodeRow: any) { return Task.effectiveNodeRuntime(tx, this.storeManager.globalDb, taskId, nodeRow); }
  runningAgentCount(taskId: string, wctx?: WorkspaceContext) { return this.ctxOf(wctx).db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND status='active' AND session_id IS NOT NULL").get(String(taskId))?.n || 0; }
  resolveTaskRef(ref: any, wctx?: WorkspaceContext) { return resolveTaskRef(this.ctxOf(wctx).db, ref); }
  taskById(taskId: string) { return getTaskById(this.ctxOf().db, taskId); }
  taskPendingSkills(taskId: string, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); return Task.pendingSkillsForTask(w.db, w.globalDb, taskId); }
  assertTaskSkillsAvailable(taskId: string, wctx?: WorkspaceContext) { return Task.assertTaskSkillsAvailableDomain(this.ctx, this.ctxOf(wctx), taskId); }
  createTaskRow(p: any, wctx?: WorkspaceContext) { return Task.createTaskRowDomain(this.ctxOf(wctx), p); }
  createTask(p: any) { this.createTaskRow(p); return this.state(this.currentSessionId); }
  async runTask(p: any = {}, callerAgent: any = null, signal: any = null, wctx?: WorkspaceContext) {
    const w = wctx || this.resolveContext(callerAgent?.id ?? this.currentSessionId);
    if (callerAgent?.id && Sess.roleOfDb(w.db, callerAgent.id).role !== 'L0') throw new PilineError('actor/role', 'piline_run requires the L0/main session; L1/L2 cannot start tasks.', 403);
    const res = await Task.runTaskDomain(this.ctx, w, this.runtime, p, callerAgent, signal);
    this.noteChange();
    return res;
  }
  startTask(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.startTaskDomain(w, p.taskId); return this.stateForContext(w); }
  completeTask(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.completeTaskDomain(w, p); return this.stateForContext(w); }
  terminateTask(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.terminateTaskDomain(w, this.runtime, p); return this.stateForContext(w); }
  pauseTask(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.pauseTaskDomain(w, p.taskId); return this.stateForContext(w); }
  resumeTask(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.resumeTaskDomain(w, p.taskId); return this.stateForContext(w); }
  archiveTaskUI(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.archiveTaskDomain(w, p.taskId); return this.stateForContext(w); }
  updateTaskUI(p: any, wctx?: WorkspaceContext) {
    const w = this.ctxOf(wctx), { taskId, sessionId: _s, type: _t, ...rest } = p;
    Task.applyTaskPatchDomain(w, getTaskById(w.db, taskId), Task.pickTaskPatch(rest), 'ui');
    return this.stateForContext(w);
  }
  updateTaskFields(sid: string, p: any) {
    const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null);
    Task.updateTaskFieldsDomain(w, actor, p);
    return this.stateForContext(w);
  }
  applyHumanGate(p: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.applyHumanGateDomain(w, this.runtime, p); return this.stateForContext(w); }
  applyRework(opts: any, wctx?: WorkspaceContext) { const w = this.ctxOf(wctx); Task.applyReworkDomain(w, opts); return this.stateForContext(w); }
  reworkTask(p: any, wctx?: WorkspaceContext) {
    const w = this.ctxOf(wctx);
    return this.applyRework({ taskId: p.taskId, targetNodeId: p.nodeId, reason: String(p.reason || p.note || '显式返工').slice(0, 500), by: 'engine', actorSession: w.sessionId, actorKind: 'human' }, w);
  }
  claimNode(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); const r = Task.claimNodeDomain(w, actor, p); this.noteChange(); return r; }
  completeNode(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); const r = Task.completeNodeDomain(w, actor, p); this.noteChange(); return r; }
  blockNode(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); const r = Task.blockNodeDomain(w, actor, p); this.noteChange(); return r; }
  reworkNode(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1'], p.taskId || null); this.reworkTask({ taskId: actor.taskId, nodeId: p.nodeId }, w); return this.scopedState(actor.taskId, w); }
  getTaskForAgent(sid: any, p: any = {}) { const { w, actor } = this.actorIn(sid, ['L1', 'L2']); return Task.getTaskForAgentDomain(w, actor, p); }
  agentNote(sid: string, args: any = {}) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], args.taskId || null); return Task.agentNoteDomain(w, actor, args); }
  putArtifact(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); const r = Task.putArtifactDomain(w, actor, p); this.noteChange(); return r; }
  listArtifacts(sid: string, p: any = {}) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); return Task.listArtifactsDomain(w, actor, p); }
  taskDirFor(sid: string) { const { w, actor } = this.actorIn(sid, ['L1', 'L2']); const r = Task.taskDirForDomain(w, actor); if (r.created) this.noteChange(); return { taskId: r.taskId, dir: r.dir, prompt: r.prompt }; }
  async bindL2(sid: string, p: any, callerAgent: any = null) { const { w, actor } = this.actorIn(sid, ['L1']); const r = await Sess.bindL2Domain(w, actor, p, callerAgent, this.runtime, this.sessionState); this.noteChange(); return r; }
  async askUser(sid: string, p: any, exec: any = null) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); return Inter.askUserDomain(w, actor, p, exec, this.runtime, this.askWaiters, () => this.noteChange()); }
  answerAsk(id: string, ans: any, sess: any = null, wctx?: WorkspaceContext) { return Inter.answerAskDomain(this.ctxOf(wctx).db, id, ans, sess, this.askWaiters, () => this.noteChange()); }
  expireAsk(id: string, db?: any) { return Inter.expireAskDomain(db || this.ctxOf().db, id, () => this.noteChange()); }
  notifyUser(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); return Inter.notifyUserDomain(w, actor, p, () => this.noteChange()); }
  consult(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); return Inter.consultDomain(w, actor, p, () => this.noteChange()); }
  consultReply(sid: string, p: any) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); return Inter.consultReplyDomain(w, actor, p, () => this.noteChange()); }
  consultGet(sid: string, p: any = {}) { const { w, actor } = this.actorIn(sid, ['L1', 'L2'], p.taskId || null); return Inter.consultGetDomain(w, actor, p); }
  async sendHumanCard(sid: any, args: any, exec: any) { const { w, actor } = this.actorIn(sid, ['L1']); return Inter.sendHumanCardDomain(w, actor, args, exec, this.runtime); }
  async runHumanGate(sid: any, args: any, exec: any) { const { w, actor } = this.actorIn(sid, ['L1']); return Inter.runHumanGateDomain(w, actor, args, exec, this.runtime, payload => this.applyHumanGate(payload, w)); }
  async pilineCommand(name: string, agent: any, rawInput: any, signal: any = null) { return runPilineCommand(this, this.resolveContext(agent?.id ?? this.currentSessionId), this.stopConfirmAt, name, agent, rawInput, signal); }
  event(tx: any, opts: any = {}) { return insertTaskEvent(tx, opts); }
  classifyRunEnd(stopReason: any) { return Sess.classifyRunEnd(stopReason); }
  resumeIfL1Exited(taskId: string, wctx?: WorkspaceContext) { const ok = Sess.resumeIfL1ExitedInDb(this.ctxOf(wctx).db, taskId); if (ok) this.noteChange(); return ok; }
  onSubagentStart(info: any) { Sess.onSubagentStartDomain(this.storeManager, this.sessionState, info, () => this.noteChange()); }
  onSubagentEnd(info: any) { Sess.onSubagentEndDomain(this.storeManager, this.sessionState, info, () => this.noteChange()); }
  onAgentStatus(payload: any) { Sess.onAgentStatusDomain(this.sessionState, this._statusTimer, payload, () => this.noteChange(), () => this.closed); }
  auditWrite(sid: any, tool: string, args: any, ok: boolean, error = '', callId: any = null) {
    let role = '', db: any = null;
    try { const w = this.resolveContext(sid || undefined); db = w.db; role = Sess.roleOfDb(w.db, sid || w.sessionId)?.role || ''; } catch {}
    if (db) Sess.auditWriteDomain(this.sessionState, db, role, sid, tool, args, ok, error, callId);
    else if (callId) this.sessionState.auditSeen.set(callId, true);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.statusPushTimer) { clearTimeout(this.statusPushTimer); this.statusPushTimer = null; }
    try { this.dispatcher?.stop(); } catch {}
    this.changeBus.close();
    this.storeManager.close();
    this._lastCtx = null;
  }
}
