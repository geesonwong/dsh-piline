// Table-driven native Tools, Skills, Slash Commands, Hooks, Dispatcher,
// ActionCard, and registration diagnostics. Zero raw SQL (.prepare).

import { PilineError } from '../core/errors.js';
import { PILINE_SKILLS } from '../skills.js';
import { createDispatcher } from '../dispatch.js';
import { COMMAND_DEFS } from './commands.js';
import type { ActorRole } from '../../shared/contracts.js';

const output = { schema: { type: 'object' }, render: (_a: any, v: any) => [{ type: 'text', text: JSON.stringify(v ?? {}) }] };
const obj = (properties: any, required: string[] = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = (description: string, extra: any = {}) => ({ type: 'string', description, ...extra });
const int = (description: string) => ({ type: 'integer', description });
const bool = (description: string) => ({ type: 'boolean', description });
const strArr = (description: string) => ({ type: 'array', items: { type: 'string' }, description });
const scopeArg = (what: string, prefix: string, detail: string) =>
  str(`作用域：workspace＝本工作区（默认）；global＝全局共享${what}（id 接受 ${prefix}<id> 或裸 id）。${detail}`, { enum: ['workspace', 'global'] });
const ownedSkillsArg = (description: string) => ({
  type: 'array', description,
  items: {
    type: 'object', additionalProperties: false, required: ['name', 'files'],
    properties: {
      name: str('技能名（目录名以 SKILL.md 文件头的 name 为准）'),
      files: { type: 'object', description: '相对路径 → 文本内容；必须含 SKILL.md', additionalProperties: { type: 'string' } },
    },
  },
});
const restArgs = (args: any) => { const { scope: _s, ...rest } = args || {}; return rest; };

export function buildDiagnostics(service: any, sessionId: any = null) {
  const sub = service.runtime?.subagents;
  const outAny: any = {
    commands: [...service.registrations.commands],
    skills: [...service.registrations.skills],
    tools: [...service.registrations.tools],
    registeredAt: service.registrations.registeredAt,
    promptSection: { ...service.promptSectionDiag },
  };
  outAny.runtime = {
    hasSubagents: !!sub,
    hasAgents: !!service.runtime?.agents,
    continuableProvider: service.runtime?.continuableProvider || null,
    providers: sub?.listProviders ? sub.listProviders() : null,
  };
  if (service.commandsInstanceInfo) outAny.commandsInstanceInfo = service.commandsInstanceInfo;
  if (sessionId) {
    const reg = service.commandRegistry;
    let agent: any = null;
    try { agent = service.runtime?.agents?.get?.(String(sessionId)) || null; } catch {}
    if (!reg?.list) outAny.commandsForSession = { error: 'commands registry not captured by the plugin' };
    else if (!agent) outAny.commandsForSession = { error: `no agent resolved for session ${sessionId} (runtime.agents unavailable or unknown session)` };
    else {
      try {
        outAny.commandsForSession = {
          sessionId: String(sessionId),
          agentId: agent?.id != null ? String(agent.id) : null,
          commands: (reg.list(agent) || []).map((r: any) => r?.name ?? r?.descriptor?.name).filter(Boolean),
        };
      } catch (e: any) {
        outAny.commandsForSession = { error: String(e?.message || e) };
      }
    }
  }
  return outAny;
}

export function registerAutomation(ctx: any, service: any) {
  const disposers: Array<() => void> = [];
  const track = (fn: any) => { if (typeof fn === 'function') disposers.push(fn); return fn; };
  const warned = new Set<string>();
  const warnOnce = (msg: string) => { if (!warned.has(msg)) { warned.add(msg); console.warn(msg); } };
  const withService = (name: string, cb: (svc: any, scope: any) => void, optional = false) => {
    if (typeof ctx.inject === 'function') { ctx.inject([name], (scope: any) => cb(scope[name], scope)); return; }
    const svc = ctx.get?.(name) || ctx[name] || null;
    if (svc?.register) cb(svc, null);
    else if (!optional) warnOnce(`[piline] ${name} service unavailable; piline ${name} registrations skipped (routes/hooks/dispatch still active)`);
  };

  const safeGet = name => {
    try { return ctx[name] !== undefined ? ctx[name] : (ctx.get ? ctx.get(name) : undefined); }
    catch { return undefined; }
  };
  service.attachRuntime({
    subagents: safeGet('subagents') || null,
    agents: safeGet('agents') || null,
    userQuestions: safeGet('userQuestions') || null,
    continuableProvider: undefined,
  });

  withService('skills', (skillsSvc, scope) => {
    for (const def of PILINE_SKILLS) {
      try {
        const reg = () => skillsSvc.register({ ...def, source: 'runtime', invocation: { modelInvocable: true, userInvocable: true } });
        track(scope?.effect ? scope.effect(reg, `piline: skill ${def.name}`) : reg());
        service.recordRegistration('skills', def.name);
      } catch (e: any) { console.warn(`[piline] skill ${def.name} registration failed: ${e?.message || e}`); }
    }
  });

  withService('commands', (injected, scope) => {
    const rootCtx = ctx.root || null;
    const rootCmds = rootCtx?.get?.('commands') || null;
    const cmds = rootCmds?.register ? rootCmds : injected;
    service.commandRegistry = cmds;
    service.commandsInstanceInfo = { hasRootCtx: !!rootCtx, usedRootInstance: !!(rootCmds && cmds === rootCmds), sameInstanceAsInjected: cmds === injected };
    const effectHost = typeof ctx.effect === 'function' ? ctx : (scope?.effect ? scope : null);
    for (const def of COMMAND_DEFS) {
      try {
        const reg = () => cmds.register({
          name: def.name, description: def.description,
          handler: (inv: any) => service.pilineCommand(def.name, inv.agent, inv.rawInput, inv.signal),
        });
        track(effectHost ? effectHost.effect(reg, `piline: command ${def.name}`) : reg());
        service.recordRegistration('commands', def.name);
      } catch (e: any) { console.warn(`[piline] command ${def.name} registration failed: ${e?.message || e}`); }
    }
  });

  const on = (ev: string, fn: any) => { try { track(ctx.on?.(ev, fn)); } catch {} };
  on('subagent/provider-added', (p: any) => { if (p?.prepareContinuable && service.runtime) service.runtime.continuableProvider = p.name; });
  on('subagent/start', (i: any) => { try { service.onSubagentStart(i); } catch {} });
  on('subagent/end', (i: any) => { try { service.onSubagentEnd(i); } catch {} });
  on('agent/status', (p: any) => { try { service.onAgentStatus(p); } catch {} });
  on('tools/result', (exec: any, res: any) => {
    try {
      if (!String(exec?.name || '').startsWith('piline_') || service.auditSeen.has(exec.callId)) return;
      service.auditWrite(exec?.agent?.id ? String(exec.agent.id) : undefined, exec.name, exec.arguments, !res?.isError, res?.error?.message || '', exec.callId);
    } catch {}
  });

  const dispatcher = createDispatcher(service);
  service.dispatcher = dispatcher;
  dispatcher.start();

  withService('tools', toolsSvc => {
    if (!toolsSvc?.register) return;
    const visibleFor = (...roles: ActorRole[]) => (c: any) => { try { return roles.includes(service.roleOf(c.agent.id).role); } catch { return false; } };
    const tool = (name: string, description: string, parameters: any, roles: ActorRole[], handler: any, write = true) => {
      try {
        const dispose = toolsSvc.register({
          name, description, parameters, output,
          async execute(args: any, exec: any) {
            const sid = exec?.agent?.id ? String(exec.agent.id) : undefined;
            try {
              if (roles.includes('L0')) {
                let role: ActorRole = 'L0';
                try { role = service.roleOf(sid).role; } catch {}
                if (!roles.includes(role)) throw new PilineError('actor/role', `此工具仅限 ${roles.join('/')} 会话使用；当前角色 ${role}。`, 403);
              }
              const val = await handler(args || {}, exec, sid);
              service.auditWrite(sid, name, args, true, '', exec?.callId);
              if (write) service.noteChange();
              return val;
            } catch (e: any) {
              service.auditWrite(sid, name, args, false, e?.message || String(e), exec?.callId);
              throw e;
            }
          },
        }, { when: roles.includes('L0') ? undefined : visibleFor(...roles), write });
        track(dispose);
        service.recordRegistration('tools', name);
      } catch (e: any) { console.warn(`[piline] tool ${name} registration failed: ${e?.message || e}`); }
    };

    const wfScope = (d: string) => scopeArg('工作流', 'shared:graph:', d);
    const agScope = (d: string) => scopeArg('Agent', 'shared:agent:', d);
    const wfTool = (name: string, desc: string, props: any, req: string[], method: string, write = true, strip = true) =>
      tool(name, desc, obj({ ...props, scope: wfScope(desc) }, req), ['L0'], (a: any, _e: any, s: any) => service.graphStore(a.scope, s)[method](strip ? restArgs(a) : undefined), write);
    const agTool = (name: string, desc: string, props: any, req: string[], method: string, write = true, strip = true) =>
      tool(name, desc, obj({ ...props, scope: agScope(desc) }, req), ['L0'], (a: any, _e: any, s: any) => service.agentStore(a.scope, s)[method](strip ? restArgs(a) : undefined), write);

    // Core L0 / L1 / L2 runtime tools
    const runtimeSpecs: Array<[string, string, any, ActorRole[], any, boolean?]> = [
      ['piline_run', 'PiLine 一键启动：创建 Task 并派生可继续 L1 subagent。', obj({ graphId: str('本工作区工作流 graphId'), title: str('任务标题'), description: str('任务描述（必填）'), priority: int('P0..P4 -> 0..4'), cycle: str('Cycle'), module: str('模块名，≤100字'), taskId: str('重启已有 Task') }, ['title', 'description']), ['L0'], (a: any, e: any) => service.runTask(a, e?.agent || null, e?.signal)],
      ['piline_task_list', '列出本工作区 Task（按状态/cycle 过滤）。', obj({ status: str('todo|running|blocked|done|terminated'), cycle: str('按 Cycle 过滤') }), ['L0', 'L1'], (a: any, _e: any, s: any) => {
        let tasks = service.state(s).tasks;
        if (a.status) tasks = tasks.filter((t: any) => t.status === a.status);
        if (a.cycle) tasks = tasks.filter((t: any) => (t.cycle || '').includes(a.cycle));
        return { tasks: tasks.map((t: any) => ({ id: t.id, displayId: t.displayId, title: t.title, status: t.status, priority: t.priority, cycle: t.cycle, module: t.module, revision: t.revision, graphName: t.graphName })) };
      }, false],
      ['piline_agent_tree', '读取当前工作区 Agent 树（L0→L1→L2）。', obj({}), ['L0', 'L1'], (_a: any, _e: any, s: any) => ({ agentTree: service.state(s).agentTree }), false],
      ['piline_pause', '暂停 Task。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a: any) => ({ state: service.pauseTask(a).tasks })],
      ['piline_resume', '恢复已暂停的 Task。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a: any) => ({ state: service.resumeTask(a).tasks })],
      ['piline_stop', '终止 Task（不可逆，撤销 pending dispatch 并通知收尾）。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a: any, e: any) => ({ state: service.terminateTask({ taskId: a.taskId, actorSession: e?.agent?.id || null, actorKind: 'agent' }).tasks })],
      ['piline_task_archive', '归档 Task（软删，须先向用户确认）。', obj({ taskId: str('Task id') }, ['taskId']), ['L0'], (a: any) => ({ state: service.archiveTaskUI(a).tasks })],
      ['piline_task_get', '读取自己绑定的 Task（可选 nodeId 过滤单节点）。', obj({ nodeId: str('可选：只看某个 Node') }), ['L1', 'L2'], (a: any, _e: any, s: any) => service.getTaskForAgent(s, a), false],
      ['piline_task_update', '修改 Task 内容字段（带 baseRevision 乐观锁）。', obj({ title: str('新标题'), description: str('新描述'), priority: int('P0..P4'), cycle: str('Cycle'), module: str('模块名'), baseRevision: int('乐观锁 revision') }), ['L1', 'L2'], (a: any, _e: any, s: any) => service.updateTaskFields(s, a)],
      ['piline_task_dir', '返回本 Task 临时目录绝对路径与协作提示词。', obj({}), ['L1', 'L2'], (_a: any, _e: any, s: any) => service.taskDirFor(s)],
      ['piline_node_claim', '领取 Node 租约；human Node 拒绝。', obj({ nodeId: str('Node id'), leaseMs: int('租约毫秒') }, ['nodeId']), ['L1', 'L2'], (a: any, _e: any, s: any) => service.claimNode(s, a)],
      ['piline_node_complete', '完成（pass）或打回（reject）Node，必带 evidence。', obj({ nodeId: str('Node id'), evidence: str('证据'), verdict: str('pass | reject'), reason: str('reject 必填'), targetNodeKey: str('reject 目标节点 key') }, ['nodeId', 'evidence']), ['L1', 'L2'], (a: any, _e: any, s: any) => service.completeNode(s, a)],
      ['piline_node_block', '标记 Node 为 external/failed 阻塞并通知 L1。', obj({ nodeId: str('Node id'), reason: str('external | failed'), note: str('补充说明') }, ['nodeId', 'reason']), ['L1', 'L2'], (a: any, _e: any, s: any) => service.blockNode(s, a)],
      ['piline_node_rework', '显式返工到目标 Node（仅 L1）。', obj({ nodeId: str('目标 Node id') }, ['nodeId']), ['L1'], (a: any, _e: any, s: any) => ({ state: service.reworkNode(s, a).tasks })],
      ['piline_consult', '向同 Task 另一环节 Agent 发起询问（fire-and-return）。', obj({ targetNodeKey: str('目标节点 key'), question: str('问题'), note: str('补充说明') }, ['targetNodeKey', 'question']), ['L1', 'L2'], (a: any, _e: any, s: any) => service.consult(s, a)],
      ['piline_consult_reply', '回复收到的询问。', obj({ messageId: str('询问 id'), reply: str('回复正文') }, ['messageId', 'reply']), ['L1', 'L2'], (a: any, _e: any, s: any) => service.consultReply(s, a)],
      ['piline_consult_get', '只读查询本会话发起或收到的询问。', obj({ messageId: str('可选 id') }), ['L1', 'L2'], (a: any, _e: any, s: any) => service.consultGet(s, a), false],
      ['piline_note', '任务笔记（Task Note）读写：action=get/set/delete。', obj({ action: str('get | set | delete，默认 get'), patch: { type: 'object', description: 'set 用 KV' }, keys: strArr('delete 用键名列表') }), ['L1', 'L2'], (a: any, _e: any, s: any) => service.agentNote(s, a)],
      ['piline_artifact_put', '写入 Task 公共资料/证据。', obj({ kind: str('类型'), title: str('标题'), value: str('内容'), nodeId: str('可选关联 Node') }, ['value']), ['L1', 'L2'], (a: any, _e: any, s: any) => service.putArtifact(s, a)],
      ['piline_artifact_list', '列出 Task 公共资料/证据。', obj({ limit: int('条数上限') }), ['L1', 'L2'], (a: any, _e: any, s: any) => ({ artifacts: service.listArtifacts(s, a) }), false],
      ['piline_agent_bind', '（仅 L1）绑定派生的 L2 child session 并返回 l2Prompt。', obj({ childSessionId: str('子会话 id'), nodeId: str('可选 Node'), agentId: str('工作区 Agent id/名') }, ['childSessionId']), ['L1'], (a: any, e: any, s: any) => service.bindL2(s, a, e?.agent || null)],
      ['piline_human_card', '（仅 L1）向发起会话推送人工闸门 Action Card。', obj({ nodeId: str('人工 Node id'), title: str('标题'), brief: str('说明') }, ['nodeId']), ['L1'], (a: any, e: any, s: any) => service.sendHumanCard(s, a, e)],
      ['piline_ask_user', '向用户发起单题或多题（questions，最多 5 题）提问。', obj({
        question: str('单题问题'), options: strArr('选项'), multi: bool('多选'), note: str('说明'), header: str('标题'),
        questions: { type: 'array', description: '多题列表', items: { type: 'object', required: ['question'], properties: { question: str('问题'), multi: bool('多选'), note: str('说明'), options: { type: 'array', description: '选项', items: { type: 'object', required: ['label'], properties: { label: str('选项'), description: str('后果说明') } } } } } },
      }), ['L1', 'L2'], (a: any, e: any, s: any) => service.askUser(s, a, e)],
      ['piline_notify_user', '告知式消息（info/warn），立即返回。', obj({ title: str('标题'), body: str('正文'), level: str('info | warn') }, ['title']), ['L1', 'L2'], (a: any, _e: any, s: any) => service.notifyUser(s, a)],
      ['piline_human_gate', '（仅 L1）人工/人机协作节点裁决闸门（approve/rework/abort）。', obj({ nodeId: str('Node id'), question: str('问题'), verdict: str('可选直接裁决', { enum: ['approve', 'rework', 'abort'] }) }, ['nodeId']), ['L1'], (a: any, e: any, s: any) => service.runHumanGate(s, a, e)],
      ['piline_workflow_instantiate', '复制全局工作流模板（含 Agent 与归属技能）到当前工作区。', obj({ graphId: str('全局模板 graphId') }, ['graphId']), ['L0'], (a: any, _e: any, s: any) => service.instantiateWorkflow(a.graphId, s)],
      ['piline_agent_instantiate', '复制全局 Agent 模板（含归属技能）到当前工作区。', obj({ agentId: str('全局模板 agentId') }, ['agentId']), ['L0'], (a: any, _e: any, s: any) => service.instantiateAgent(a.agentId, s)],
      ['piline_skill_save', '原子保存工作区归属技能到 .agents/skills/<name>/。', obj({ name: str('目录名，可省略'), files: { type: 'object', description: '相对路径→内容，必含 SKILL.md', additionalProperties: { type: 'string' } } }, ['files']), ['L0'], (a: any, _e: any, s: any) => service.saveWorkspaceSkill(a, s)],
      ['piline_skill_delete', '删除未被本工作区引用的工作区归属技能。', obj({ name: str('技能名') }, ['name']), ['L0'], (a: any, _e: any, s: any) => service.deleteWorkspaceSkill(a, s)],
      ['piline_workspace_prompt_get', '读取本项目提示词（只读）。', obj({}), ['L0'], (_a: any, _e: any, s: any) => { service.ensure(s); return { projectPrompt: service.projectPrompt() }; }, false],
      ['piline_workspace_prompt_update', '写入/清除本项目提示词（空串＝清除）。', obj({ prompt: str('项目提示词原文') }, ['prompt']), ['L0'], (a: any, _e: any, s: any) => {
        const st = service.action({ sessionId: s, type: 'workspace.prompt.save', payload: { prompt: a.prompt } });
        return { projectPrompt: st.workspaceSettings?.projectPrompt ?? '', projectPromptChars: st.workspaceSettings?.projectPromptChars ?? 0 };
      }],
    ];
    for (const [n, d, p, r, h, w = true] of runtimeSpecs) tool(n, d, p, r, h, w);

    // Dual-scope Workflow CRUD tools
    wfTool('piline_workflow_list', '列出工作流。', {}, [], 'list', false, false);
    wfTool('piline_workflow_get', '读取工作流详情（节点/边/指派）。', { graphId: str('graphId 或 key') }, ['graphId'], 'get', false);
    wfTool('piline_workflow_create', '新建工作流草稿（Start+End）。', { name: str('名称'), description: str('描述') }, ['name'], 'create');
    wfTool('piline_workflow_update', '差量保存工作流草稿（支持 expectedDraftRevision 乐观锁）。', {
      versionId: str('版本 id'), name: str('工作流名'), defaultL1AgentId: str('默认 L1 agent'), expectedDraftRevision: int('乐观锁草稿版本'),
      nodes: { type: 'array', description: '节点数组', items: { type: 'object', required: ['key'], properties: { key: str('节点键'), name: str('名称'), nodeRole: str('start|normal|end'), kind: str('节点类型'), x: { type: 'number', description: 'x' }, y: { type: 'number', description: 'y' }, prompt: str('提示词'), outcome: str('结果键'), configJson: str('配置 JSON'), skills: strArr('技能'), models: strArr('模型'), ownedSkills: ownedSkillsArg('归属技能'), assigneeKind: str('agent|human|l1_owner'), agentId: str('指派 Agent') } } },
      edges: { type: 'array', description: '边数组', items: { type: 'object', required: ['fromKey', 'toKey'], properties: { fromKey: str('起点'), toKey: str('终点'), kind: str('flow|rework'), guardJson: str('条件'), maxIterations: int('最大返工次数'), label: str('标签') } } },
    }, ['versionId'], 'update');
    wfTool('piline_workflow_draft', '为已发布工作流开新草稿。', { graphId: str('graphId') }, ['graphId'], 'draft');
    wfTool('piline_workflow_publish', '发布工作流版本（不可变）。', { versionId: str('版本 id') }, ['versionId'], 'publish');
    wfTool('piline_workflow_validate', '发布预检（只读）。', { versionId: str('版本 id') }, ['versionId'], 'validate', false);
    wfTool('piline_workflow_delete', '归档工作流（软删，须 confirm:true）。', { graphId: str('graphId'), confirm: bool('用户确认后置 true') }, ['graphId'], 'archive');
    wfTool('piline_workflow_clone', '克隆工作流为可编辑副本。', { graphId: str('graphId') }, ['graphId'], 'clone');
    wfTool('piline_workflow_import', '导入 piline.workflow JSON。', { workflow: { type: 'object', description: 'JSON 内容' } }, ['workflow'], 'import');
    wfTool('piline_workflow_export', '导出 piline.workflow JSON。', { graphId: str('graphId') }, ['graphId'], 'export', false);

    // Dual-scope Agent CRUD tools
    const agentProps = { name: str('名称'), displayName: str('显示名'), role: str('角色'), kind: str('agent|human'), model: str('模型'), models: strArr('模型列表'), basePrompt: str('基础提示词'), avatarColor: str('头像色'), avatarSeed: str('头像 seed'), skills: strArr('skill keys'), ownedSkills: ownedSkillsArg('归属技能') };
    agTool('piline_agent_list', '列出 Agent。', {}, [], 'list', false, false);
    agTool('piline_agent_get', '读取单个 Agent。', { agentId: str('agentId 或 name') }, ['agentId'], 'get', false);
    agTool('piline_agent_create', '新建 Agent。', agentProps, ['name'], 'create');
    agTool('piline_agent_update', '编辑 Agent。', { agentId: str('agentId'), ...agentProps }, ['agentId'], 'update');
    agTool('piline_agent_delete', '软删 Agent（须 confirm:true）。', { agentId: str('agentId'), confirm: bool('确认后置 true') }, ['agentId'], 'remove');
    agTool('piline_agent_validate', '校验 Agent 完整性（只读）。', { agentId: str('agentId') }, ['agentId'], 'validate', false);
  });

  withService('actionCards', (cards, scope) => {
    if (!cards?.register) return;
    try {
      const reg = () => cards.register({
        action: 'piline_gate',
        details: { safeParse: (v: any) => (v && typeof v === 'object' && typeof v.taskId === 'string' && typeof v.nodeId === 'string' && (!v.options || Array.isArray(v.options)) ? { success: true, data: v } : { success: false, error: new Error('invalid piline_gate details') }) },
        verbs: { approve: { writes: true }, rework: { writes: true }, abort: { writes: true } },
        openPhases: ['pending'],
        statusGuidance: 'PiLine 人工闸门已按用户选择写回；下一步由引擎 dispatch 推进。',
        statusFields: ['verdict', 'taskId', 'nodeId'],
        async act(agent: any, proposal: any, verb: string, payload: any) {
          const d = proposal?.details || {};
          if (!['approve', 'rework', 'abort'].includes(verb)) return { status: 'refused', reason: 'unavailable' };
          try {
            const wctx = service.resolveContext(agent?.id ? String(agent.id) : undefined);
            service.applyHumanGate({ taskId: d.taskId, nodeId: d.nodeId, verdict: verb, note: `Action Card ${verb}`, targetNodeId: typeof payload?.targetNodeId === 'string' ? payload.targetNodeId : undefined }, wctx);
            const decision = { cardId: proposal.cardId, action: 'piline_gate', phase: 'decided', data: { verdict: verb, taskId: d.taskId, nodeId: d.nodeId } };
            cards.record(agent, decision);
            service.noteChange();
            return { status: 'settled', decision };
          } catch (e: any) { return { status: 'refused', reason: String(e?.message || e).slice(0, 300) }; }
        },
      });
      track(scope?.effect ? scope.effect(reg, 'piline: actionCard piline_gate') : reg());
    } catch (e: any) { console.warn('[piline] actionCards register skipped:', e?.message || e); }
  }, true);

  return () => {
    try { dispatcher.stop(); } catch {}
    for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
    service.dispatcher = null;
  };
}
