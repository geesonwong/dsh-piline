// Table-driven native Tools, Skills, Slash Commands, Hooks, Dispatcher, ActionCard & diagnostics. Zero raw SQL.
import { PilineError } from '../core/errors.js';
import { PILINE_SKILLS } from '../skills.js';
import { createDispatcher } from '../dispatch.js';
import { COMMAND_DEFS } from './commands.js';
import { isContinuableSpawnProvider } from '../domain/node-advance.js';
import { ASK_USER_LAYOUT_HINT, COMPLETE_LAYOUT_HINT, NOTE_LAYOUT_HINT, NOTIFY_LAYOUT_HINT } from '../domain/task-layout.js';
import type { ActorRole } from '../../shared/contracts.js';
import type { ActionPayload } from '../../shared/action-contracts.js';

type ServiceLike = Record<string, any>;
type ToolExec = { callId?: string; agent?: { id?: unknown }; signal?: unknown } | null | undefined;
type ToolHandler = (args: ActionPayload, exec: ToolExec, sessionId?: string) => unknown;

const output = { schema: { type: 'object' }, render: (_a: unknown, v: unknown) => [{ type: 'text', text: JSON.stringify(v ?? {}) }] };
const obj = (properties: ActionPayload, required: string[] = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = (description: string, extra: ActionPayload = {}) => ({ type: 'string', description, ...extra });
const int = (description: string) => ({ type: 'integer', description }), bool = (description: string) => ({ type: 'boolean', description });
const strArr = (description: string) => ({ type: 'array', items: { type: 'string' }, description });
const scopeArg = (what: string, prefix: string, detail: string) => str(`作用域：workspace＝本工作区（默认）；global＝全局共享${what}（id 接受 ${prefix}<id> 或裸 id）。${detail}`, { enum: ['workspace', 'global'] });
const ownedSkillsArg = (description: string) => ({
  type: 'array', description,
  items: { type: 'object', additionalProperties: false, required: ['name', 'files'], properties: { name: str('技能名（目录名以 SKILL.md 文件头的 name 为准）'), files: { type: 'object', description: '相对路径 → 文本内容；必须含 SKILL.md', additionalProperties: { type: 'string' } } } },
});
const restArgs = (args: ActionPayload) => { const { scope: _s, ...rest } = args || {}; return rest; };
const catchMsg = (e: unknown) => (e as { message?: string })?.message || String(e);

export function buildDiagnostics(service: ServiceLike, sessionId: unknown = null) {
  const sub = service.runtime?.subagents;
  const out: ActionPayload = { commands: [...service.registrations.commands], skills: [...service.registrations.skills], tools: [...service.registrations.tools], registeredAt: service.registrations.registeredAt, promptSection: { ...service.promptSectionDiag }, runtime: { hasSubagents: !!sub, hasAgents: !!service.runtime?.agents, continuableProvider: service.runtime?.continuableProvider || null, providers: sub?.listProviders ? sub.listProviders() : null } };
  if (service.commandsInstanceInfo) out.commandsInstanceInfo = service.commandsInstanceInfo;
  if (sessionId) {
    const reg = service.commandRegistry;
    let agent: ActionPayload | null = null; try { agent = service.runtime?.agents?.get?.(String(sessionId)) || null; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    if (!reg?.list) out.commandsForSession = { error: 'commands registry not captured by the plugin' };
    else if (!agent) out.commandsForSession = { error: `no agent resolved for session ${sessionId} (runtime.agents unavailable or unknown session)` };
    else try { out.commandsForSession = { sessionId: String(sessionId), agentId: agent?.id != null ? String(agent.id) : null, commands: (reg.list(agent) || []).map((r: ActionPayload) => r?.name ?? r?.descriptor?.name).filter(Boolean) }; }
    catch (e: unknown) { out.commandsForSession = { error: catchMsg(e) }; }
  }
  out.clientErrors = [...(service.clientErrors || [])];
  return out;
}

export function registerAutomation(ctx: ServiceLike, service: ServiceLike) {
  const disposers: Array<() => void> = [], warned = new Set<string>();
  const track = (fn: unknown) => { if (typeof fn === 'function') disposers.push(fn as () => void); return fn; };
  const warnOnce = (msg: string) => { if (!warned.has(msg)) { warned.add(msg); console.warn(msg); } };
  const withService = (name: string, cb: (svc: ServiceLike, scope: ServiceLike) => void, optional = false) => {
    if (typeof ctx.inject === 'function') return void ctx.inject([name], (scope: ServiceLike) => cb(scope[name] as ServiceLike, scope));
    const svc = ctx.get?.(name) || ctx[name] || null;
    if (svc?.register) cb(svc as ServiceLike, { get: () => svc } as ServiceLike);
    else if (!optional) warnOnce(`[piline] ${name} service unavailable; piline ${name} registrations skipped (routes/hooks/dispatch still active)`);
  };
  const registerItems = (kind: string, items: ActionPayload[], effectHost: ServiceLike, regOf: (d: ActionPayload) => () => unknown) => {
    for (const d of items) try { const reg = regOf(d); track(effectHost?.effect ? effectHost.effect(reg, `piline: ${kind.slice(0, -1)} ${d.name}`) : reg()); service.recordRegistration(kind, d.name); }
    catch (e: unknown) { console.warn(`[piline] ${kind.slice(0, -1)} ${d.name} registration failed: ${catchMsg(e)}`); }
  };
  const safeGet = (name: string) => { try { return ctx[name] !== undefined ? ctx[name] : (ctx.get ? ctx.get(name) : undefined); } catch { return undefined; } };
  service.attachRuntime({ subagents: safeGet('subagents') || null, agents: safeGet('agents') || null, continuableProvider: undefined, sessionController: safeGet('sessionController') || null, workspaceController: safeGet('workspaceController') || null });
  withService('skills', (skillsSvc, scope) => registerItems('skills', PILINE_SKILLS, scope, def => () => skillsSvc.register({ ...def, source: 'runtime', invocation: { modelInvocable: true, userInvocable: true } })));
  withService('commands', (injected, scope) => {
    const rootCtx = safeGet('root') || null; let rootCmds: ActionPayload | null = null; try { rootCmds = rootCtx?.get?.('commands') || null; } catch { rootCmds = null; }
    const cmds = rootCmds?.register ? rootCmds : injected;
    service.commandRegistry = cmds; service.commandsInstanceInfo = { hasRootCtx: !!rootCtx, usedRootInstance: !!(rootCmds && cmds === rootCmds), sameInstanceAsInjected: cmds === injected };
    registerItems('commands', COMMAND_DEFS, typeof ctx.effect === 'function' ? ctx : scope, def => () => cmds.register({ name: def.name, description: def.description, handler: (inv: ActionPayload) => service.pilineCommand(def.name, inv.agent, inv.rawInput, inv.signal) }));
  });
  const on = (ev: string, fn: (...args: ActionPayload[]) => void) => { try { track(ctx.on?.(ev, fn)); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
  on('subagent/provider-added', (p: ActionPayload) => { if (isContinuableSpawnProvider(p) && service.runtime && (!service.runtime.continuableProvider || p.name === 'spawn')) service.runtime.continuableProvider = p.name; });
  on('subagent/start', (i: ActionPayload) => { try { service.onSubagentStart(i); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } });
  on('subagent/end', (i: ActionPayload) => { try { service.onSubagentEnd(i); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } });
  on('agent/status', (p: ActionPayload) => { try { service.onAgentStatus(p); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } });
  on('tools/result', (exec: ActionPayload, res: ActionPayload) => { try { if (String(exec?.name || '').startsWith('piline_') && !service.auditSeen.has(exec.callId)) service.auditWrite(exec?.agent?.id ? String(exec.agent.id) : undefined, exec.name, exec.arguments, !res?.isError, res?.error?.message || '', exec.callId); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } });
  const dispatcher = createDispatcher(service);
  service.dispatcher = dispatcher; dispatcher.start();

  withService('tools', toolsSvc => {
    if (!toolsSvc?.register) return;
    const visibleFor = (...roles: ActorRole[]) => (c: { agent?: { id?: unknown } }) => { try { return roles.includes(service.roleOf(c.agent?.id).role); } catch { return false; } };
    const tool = (name: string, description: string, parameters: ActionPayload, roles: ActorRole[], handler: ToolHandler, write = true) => {
      try {
        track(toolsSvc.register({
          name, description, parameters, output,
          async execute(args: ActionPayload, exec: ToolExec) {
            const sid = exec?.agent?.id ? String(exec.agent.id) : undefined;
            try {
              if (roles.includes('L0')) { let role: ActorRole = 'L0'; try { role = service.roleOf(sid).role; } catch { /* ignore */ } if (!roles.includes(role)) throw new PilineError('actor/role', `此工具仅限 ${roles.join('/')} 会话使用；当前角色 ${role}。`, 403); }
              const val = await handler(args || {}, exec, sid);
              service.auditWrite(sid, name, args, true, '', exec?.callId); if (write) service.noteChange();
              return val;
            } catch (e: unknown) { service.auditWrite(sid, name, args, false, catchMsg(e), exec?.callId); throw e; }
          },
        }, { when: roles.includes('L0') ? undefined : visibleFor(...roles), write }));
        service.recordRegistration('tools', name);
      } catch (e: unknown) { console.warn(`[piline] tool ${name} registration failed: ${catchMsg(e)}`); }
    };
    const scopedTools = (store: 'graphStore' | 'agentStore', what: string, prefix: string, specs: Array<[string, string, any, string[], string, boolean?, boolean?]>) => {
      for (const [name, desc, props, req, method, write = true, strip = true] of specs) tool(name, desc, obj({ ...props, scope: scopeArg(what, prefix, desc) }, req), ['L0'], (a, _e, s) => service[store](a.scope, s)[method](strip ? restArgs(a) : undefined), write);
    };
    const runtimeSpecs: Array<[string, string, ActionPayload, ActorRole[], ToolHandler, boolean?]> = [
      ['piline_run', 'PiLine 一键启动：创建 Task 并派生可继续 L1 subagent。', obj({ graphId: str('本工作区工作流 graphId'), title: str('任务标题'), description: str('任务描述（必填）'), priority: int('P0..P4 -> 0..4'), cycle: str('Cycle'), module: str('模块名，≤100字'), taskId: str('重启已有 Task'), sessionModels: { type: 'object', description: '可选：按会话 key 覆盖本任务各会话的模型（provider/model，空串表示沿用默认）', additionalProperties: { type: 'string' } } }, ['title', 'description']), ['L0'], (a, e) => service.runTask(a, e?.agent || null, e?.signal)],
      ['piline_task_list', '列出本工作区 Task（按状态/cycle 过滤）。', obj({ status: str('todo|running|blocked|done|terminated'), cycle: str('按 Cycle 过滤') }), ['L0', 'L1'], (a, _e, s) => ({ tasks: service.state(s).tasks.filter((t: ActionPayload) => (!a.status || t.status === a.status) && (!a.cycle || (t.cycle || '').includes(a.cycle))).map((t: ActionPayload) => ({ id: t.id, displayId: t.displayId, title: t.title, status: t.status, priority: t.priority, cycle: t.cycle, module: t.module, revision: t.revision, graphName: t.graphName })) }), false],
      ['piline_agent_tree', '读取当前工作区 Agent 树（L0→L1→L2）。', obj({}), ['L0', 'L1'], (_a, _e, s) => ({ agentTree: service.state(s).agentTree }), false],
      ['piline_pause', '暂停 Task。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a) => ({ state: service.pauseTask(a).tasks })],
      ['piline_resume', '恢复已暂停的 Task。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a) => ({ state: service.resumeTask(a).tasks })],
      ['piline_stop', '终止 Task（不可逆，撤销 pending dispatch 并通知收尾）。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a, e) => ({ state: service.terminateTask({ taskId: a.taskId, actorSession: e?.agent?.id || null, actorKind: 'agent' }).tasks })],
      ['piline_task_archive', '归档 Task（软删，须先向用户确认）。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a) => ({ state: service.archiveTaskUI(a).tasks })],
      ['piline_task_get', '读取自己绑定的 Task（可选 nodeId 过滤单节点）。', obj({ nodeId: str('可选：只看某个 Node') }), ['L1', 'L2'], (a, _e, s) => service.getTaskForAgent(s, a), false],
      ['piline_task_update', '修改 Task 内容字段（带 baseRevision 乐观锁）。', obj({ title: str('新标题'), description: str('新描述'), priority: int('P0..P4'), cycle: str('Cycle'), module: str('模块名'), baseRevision: int('乐观锁 revision') }), ['L1', 'L2'], (a, _e, s) => service.updateTaskFields(s, a)],
      ['piline_task_dir', '返回本 Task 临时目录绝对路径与协作提示词。', obj({}), ['L1', 'L2'], (_a, _e, s) => service.taskDirFor(s)],
      ['piline_node_claim', '领取 Node 租约；human Node 拒绝。', obj({ nodeId: str('Node id'), leaseMs: int('租约毫秒') }, ['nodeId']), ['L1', 'L2'], (a, _e, s) => service.claimNode(s, a)],
      ['piline_node_complete', '完成（pass）或打回（reject）Node，必带 evidence。' + COMPLETE_LAYOUT_HINT, obj({ nodeId: str('Node id'), evidence: str(COMPLETE_LAYOUT_HINT), verdict: str('pass | reject'), reason: str('reject 必填。' + COMPLETE_LAYOUT_HINT), targetNodeKey: str('reject 目标节点 key') }, ['nodeId', 'evidence']), ['L1', 'L2'], (a, _e, s) => service.completeNode(s, a)],
      ['piline_node_block', '标记 Node 为 external/failed 阻塞并交给人处理；只用于规则外确实做不下去，等待回答/裁决必须用 piline_ask_user，不得把等待标成受阻。', obj({ nodeId: str('Node id'), reason: str('external | failed'), note: str('必填：缺什么、卡在哪、需要人做什么；只写「等人回答/裁决」会被拒绝，那属于 piline_ask_user') }, ['nodeId', 'reason', 'note']), ['L1', 'L2'], (a, _e, s) => service.blockNode(s, a)],
      ['piline_node_rework', '显式返工到目标 Node（仅 L1）。', obj({ nodeId: str('目标 Node id') }, ['nodeId']), ['L1'], (a, _e, s) => ({ state: service.reworkNode(s, a).tasks })],
      ['piline_consult', '向同 Task 的另一个 Agent 发起临时询问（B 模式：一问一答，不回退环节）。优先给 targetAgent（对方 Agent 的 id 或名字），按 Agent 路由；也可给 targetNodeKey 按环节路由。发起后继续自己的工作，对方回复后另行送达。', obj({ title: str('标题：一行说清问什么'), targetNodeKey: str('可选：目标节点 key（按环节路由）'), targetAgent: str('可选：目标 Agent 的 id 或名字（按 Agent 路由，推荐）'), question: str('问题'), note: str('补充说明') }, ['title', 'question']), ['L1', 'L2'], (a, _e, s) => service.consult(s, a)],
      ['piline_consult_reply', '回复收到的询问。', obj({ messageId: str('询问 id'), reply: str('回复正文') }, ['messageId', 'reply']), ['L1', 'L2'], (a, _e, s) => service.consultReply(s, a)],
      ['piline_consult_get', '只读查询本会话发起或收到的询问。', obj({ messageId: str('可选 id') }), ['L1', 'L2'], (a, _e, s) => service.consultGet(s, a), false],
      ['piline_note', '任务笔记（Task Note）读写：action=get/set/delete。' + NOTE_LAYOUT_HINT, obj({ action: str('get | set | delete，默认 get'), patch: { type: 'object', description: 'set 用 KV。' + NOTE_LAYOUT_HINT }, keys: strArr('delete 用键名列表') }), ['L1', 'L2'], (a, _e, s) => service.agentNote(s, a)],
      ['piline_artifact_put', '写入 Task 公共资料/证据。', obj({ kind: str('类型'), title: str('标题'), value: str('内容'), nodeId: str('可选关联 Node') }, ['value']), ['L1', 'L2'], (a, _e, s) => service.putArtifact(s, a)],
      ['piline_artifact_list', '列出 Task 公共资料/证据。', obj({ limit: int('条数上限') }), ['L1', 'L2'], (a, _e, s) => ({ artifacts: service.listArtifacts(s, a) }), false],
      ['piline_agent_bind', '（仅 L1）绑定派生的 L2 child session 并返回 l2Prompt。', obj({ childSessionId: str('子会话 id'), nodeId: str('可选 Node'), agentId: str('工作区 Agent id/名') }, ['childSessionId']), ['L1'], (a, e, s) => service.bindL2(s, a, e?.agent || null)],
      ['piline_ask_user', '向用户发起一组提问（questions 数组，题数不限；同一环节的未答提问自动并成一组）。一组 = 此刻你想问的全部问题，一次提完，不要一题一提；后面要依赖前答的问题，等这一组答完再另起一组。不等待答案：把返回的 listText 原样作为回复正文输出后结束回合，用户会在本对话回复。选项 label 只写正文，不要自带 A./B. 序号（插件按位置统一生成字母）。' + ASK_USER_LAYOUT_HINT, obj({ questions: { type: 'array', description: '题目数组；每题 { title 标题, detail 描述, options 选项数组, multi 是否多选 }；title 一行说清问题，detail 用 Markdown 分段分点', items: { type: 'object', required: ['title'], properties: { title: str('问题标题：一行说清问题'), detail: str('问题描述：用 Markdown 分段分点（段落之间空行；并列要点用 - 或 1. 分点，一事一行；使用真实换行）'), multi: bool('是否多选'), options: { type: 'array', description: '选项数组', items: { type: 'object', required: ['label'], properties: { label: str('选项标题：短句，不带 A./B. 序号'), description: str('选项描述：可换行，可用简短 Markdown'), recommended: bool('是否建议选项') } } } } } } }, ['questions']), ['L1', 'L2'], (a, _e, s) => service.askUser(s, a)],
      ['piline_ask_answer', '把用户在本对话里的整组回复一次入账。给 batchId 或 batchLabel（如 T004-1）＋ answers[{ n 题号, options 选项字母或文字（多选连写如 AC）, text 文字补充 }]。这一组必须每一道都有答案才能入账；若用户只答了其中几道，本工具会返回「还差哪几道」的清单——把它原样转给用户、请他补齐，不要自己替用户编答案，也不要反复重试。成功后把返回的 receipt 原样作为回复正文输出后继续工作，不要向上级转述。', obj({ batchId: str('提问组 id'), batchLabel: str('提问组编号，如 T004-1'), answers: { type: 'array', description: '逐题答案', items: { type: 'object', required: ['n'], properties: { n: int('题号（1 起）'), options: str('选项字母或选项文字；多选连写如 AC'), text: str('文字补充') } } } }, ['answers']), ['L1', 'L2'], (a, _e, s) => service.answerBatchFromChat(s, a)],
      ['piline_notify_user', '告知式消息（info/warn），立即返回。' + NOTIFY_LAYOUT_HINT, obj({ title: str('标题：一行说清'), body: str(NOTIFY_LAYOUT_HINT), level: str('info | warn') }, ['title']), ['L1', 'L2'], (a, _e, s) => service.notifyUser(s, a)],
      ['piline_human_gate', '（仅 L1）人工/人机协作节点直接裁决（verdict=approve/rework/abort；人机协作节点另可用 feedback 并带 feedback 文本：人给了补充意见，请 Agent 在本环节继续修改）。不带 verdict 时只返回指引：裁决在 PiLine 插件页的待决策卡片完成。', obj({ nodeId: str('Node id'), verdict: str('可选直接裁决', { enum: ['approve', 'rework', 'abort', 'feedback'] }), feedback: str('verdict=feedback 必填：补充意见') }, ['nodeId']), ['L1'], (a, e, s) => service.runHumanGate(s, a, e)],
      ['piline_workflow_instantiate', '复制全局工作流模板（含 Agent 与归属技能）到当前工作区。', obj({ graphId: str('全局模板 graphId') }, ['graphId']), ['L0'], (a, _e, s) => service.instantiateWorkflow(a.graphId, s)],
      ['piline_agent_instantiate', '复制全局 Agent 模板（含归属技能）到当前工作区。', obj({ agentId: str('全局模板 agentId') }, ['agentId']), ['L0'], (a, _e, s) => service.instantiateAgent(a.agentId, s)],
      ['piline_skill_save', '原子保存工作区归属技能到 .agents/skills/<name>/。', obj({ name: str('目录名，可省略'), files: { type: 'object', description: '相对路径→内容，必含 SKILL.md', additionalProperties: { type: 'string' } } }, ['files']), ['L0'], (a, _e, s) => service.saveWorkspaceSkill(a, s)],
      ['piline_skill_delete', '删除未被本工作区引用的工作区归属技能。', obj({ name: str('技能名') }, ['name']), ['L0'], (a, _e, s) => service.deleteWorkspaceSkill(a, s)],
      ['piline_workspace_prompt_get', '读取本项目提示词（只读）。', obj({}), ['L0'], (_a, _e, s) => { service.ensure(s); return { projectPrompt: service.projectPrompt() }; }, false],
      ['piline_workspace_prompt_update', '写入/清除本项目提示词（空串＝清除）。', obj({ prompt: str('项目提示词原文') }, ['prompt']), ['L0'], (a, _e, s) => { const st = service.action({ sessionId: s, type: 'workspace.prompt.save', payload: { prompt: a.prompt } }); return { projectPrompt: st.workspaceSettings?.projectPrompt ?? '', projectPromptChars: st.workspaceSettings?.projectPromptChars ?? 0 }; }],
    ];
    for (const [n, d, p, r, h, w = true] of runtimeSpecs) tool(n, d, p, r, h, w);
    scopedTools('graphStore', '工作流', 'shared:graph:', [
      ['piline_workflow_list', '列出工作流。', {}, [], 'list', false, false],
      ['piline_workflow_get', '读取工作流详情（节点/边/指派）。', { graphId: str('graphId 或 key') }, ['graphId'], 'get', false],
      ['piline_workflow_create', '新建工作流草稿（Start+End）。', { name: str('名称'), description: str('描述') }, ['name'], 'create'],
      ['piline_workflow_update', '差量保存工作流草稿（支持 expectedDraftRevision 乐观锁）。', {
        versionId: str('版本 id'), name: str('工作流名'), defaultL1AgentId: str('默认 L1 agent'), expectedDraftRevision: int('乐观锁草稿版本'),
        nodes: { type: 'array', description: '节点数组', items: { type: 'object', required: ['key'], properties: { key: str('节点键'), name: str('名称'), nodeRole: str('start|normal|end'), kind: str('节点类型'), x: { type: 'number', description: 'x' }, y: { type: 'number', description: 'y' }, prompt: str('提示词'), outcome: str('结果键'), configJson: str('配置 JSON'), skills: strArr('技能'), ownedSkills: ownedSkillsArg('归属技能'), assigneeKind: str('agent|human|l1_owner'), agentId: str('指派 Agent'), sessionKey: str('绑定会话 key') } } },
        edges: { type: 'array', description: '边数组', items: { type: 'object', required: ['fromKey', 'toKey'], properties: { fromKey: str('起点'), toKey: str('终点'), kind: str('flow|rework'), guardJson: str('条件'), maxIterations: int('最大返工次数'), label: str('标签') } } },
        sessions: { type: 'array', description: '会话数组（整体替换）', items: { type: 'object', required: ['key'], properties: { key: str('会话 key'), name: str('会话名'), kind: str('agent|human|l1_owner'), agentId: str('绑定的 Agent id'), model: str('默认模型（provider/model，空串表示沿用默认）') } } },
      }, ['versionId'], 'update'],
      ['piline_workflow_draft', '为已发布工作流开新草稿。', { graphId: str('graphId') }, ['graphId'], 'draft'],
      ['piline_workflow_publish', '发布工作流版本（不可变）。', { versionId: str('版本 id') }, ['versionId'], 'publish'],
      ['piline_workflow_validate', '发布预检（只读）。', { versionId: str('版本 id') }, ['versionId'], 'validate', false],
      ['piline_workflow_delete', '归档工作流（软删，须 confirm:true）。', { graphId: str('graphId'), confirm: bool('用户确认后置 true') }, ['graphId'], 'archive'],
      ['piline_workflow_clone', '克隆工作流为可编辑副本。', { graphId: str('graphId') }, ['graphId'], 'clone'],
      ['piline_workflow_import', '导入 piline.workflow JSON。', { workflow: { type: 'object', description: 'JSON 内容' } }, ['workflow'], 'import'],
      ['piline_workflow_export', '导出 piline.workflow JSON。', { graphId: str('graphId') }, ['graphId'], 'export', false],
    ]);
    const agentProps = { name: str('名称'), displayName: str('显示名'), kind: str('agent|human'), basePrompt: str('基础提示词'), avatarColor: str('头像色'), avatarSeed: str('头像 seed'), skills: strArr('skill keys'), ownedSkills: ownedSkillsArg('归属技能') };
    scopedTools('agentStore', 'Agent', 'shared:agent:', [
      ['piline_agent_list', '列出 Agent。', {}, [], 'list', false, false],
      ['piline_agent_get', '读取单个 Agent。', { agentId: str('agentId 或 name') }, ['agentId'], 'get', false],
      ['piline_agent_create', '新建 Agent。', agentProps, ['name'], 'create'],
      ['piline_agent_update', '编辑 Agent。', { agentId: str('agentId'), ...agentProps }, ['agentId'], 'update'],
      ['piline_agent_delete', '软删 Agent（须 confirm:true）。', { agentId: str('agentId'), confirm: bool('确认后置 true') }, ['agentId'], 'remove'],
      ['piline_agent_validate', '校验 Agent 完整性（只读）。', { agentId: str('agentId') }, ['agentId'], 'validate', false],
    ]);
  });

  return () => { try { dispatcher.stop(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } for (const dispose of disposers.reverse()) { try { dispose(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } } service.dispatcher = null; };
}
