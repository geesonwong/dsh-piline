// Automation control plane wiring: native Tools via ctx.tools.register,
// lifecycle hooks, the dispatch outbox loop, and the injected DSH runtime
// handles. No MCP. Callers are identified by exec.agent.id; argument taskIds
// are never trusted (service.requireTaskActor enforces the binding).

import { PilineError } from './core/errors.js';
import { PILINE_SKILLS } from './skills.js';
import { createDispatcher } from './dispatch.js';
import type { ActorRole } from '../shared/contracts.js';

const OUT = { type: 'object' };
const render = (_args, value) => [{ type: 'text', text: JSON.stringify(value ?? {}) }];
const output = { schema: OUT, render };

const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
/* 归属技能（v17）：[{ name, files: { 'SKILL.md': '<文本>', 'references/x.md': '<文本>' } }]。
   技能名以 SKILL.md 文件头的 name 为准；文件名必须是相对路径。 */
const ownedSkillsArg = (description) => ({
  type: 'array', description,
  items: {
    type: 'object', additionalProperties: false, required: ['name', 'files'],
    properties: {
      name: { type: 'string', description: '技能名（目录名以 SKILL.md 文件头的 name 为准）' },
      files: { type: 'object', description: '相对路径 → 文本内容；必须含 SKILL.md', additionalProperties: { type: 'string' } },
    },
  },
});

export function registerAutomation(ctx, service) {
  const disposers = [];
  const track = fn => { if (typeof fn === 'function') disposers.push(fn); return fn; };
  const warned = new Set();
  const warnOnce = message => { if (!warned.has(message)) { warned.add(message); console.warn(message); } };

  /* RP R4: DSH services (tools/skills/commands) may be provided *after* this
     plugin activates. A snapshot `ctx.get('commands')` at activation time
     returns undefined and the registration was silently skipped — that is how
     the /piline-* slash commands vanished from the Web GUI. Preferred path is
     therefore declared dependency injection (`ctx.inject([name], …)`), which
     runs the callback whenever the service is provided; test fakes without
     `inject` fall back to a snapshot with a single warn instead of silence. */
  const withService = (name, cb, { optional = false } = {}) => {
    if (typeof ctx.inject === 'function') {
      ctx.inject([name], scope => cb(scope[name], scope));
      return;
    }
    const svc = ctx.get?.(name) || ctx[name] || null;
    if (svc && typeof svc.register === 'function') { cb(svc, null); return; }
    if (!optional) warnOnce(`[piline] ${name} service unavailable; piline ${name} registrations skipped (routes/hooks/dispatch still active)`);
  };

  // Runtime handles: real DSH services here; a test fake via attachRuntime.
  /* 2026-12-08 冒烟：宿主的插件 ctx 是严格代理——未注入（inject）的属性连读取都
     会抛错（cannot get property "subagents" without inject），且该异常发生在
     automation 步会让整个插件激活失败、路由全 404。因此这里不能直接摸
     ctx.subagents；正确做法是把 'subagents'/'agents' 加进 apply 的 inject 声明，
     由宿主注入后再取。 */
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

  /* RP R4: protocol Skills into the catalogue (host layer → visible to the
     root session and derived subagents). Failures per skill warn without
     blocking activation. */
  withService('skills', (skillsService, scope) => {
    const useScopeEffect = scope && typeof scope.effect === 'function';
    for (const def of PILINE_SKILLS) {
      try {
        // SkillRegistration = Omit<SkillDefinition, 'invocation' | 'provider'>:
        // `source` is a required SkillSource string. Without it the catalogue
        // lists the name but the skill tool fails at load ("source must be a
        // string"), which blocks every turn in the host.
        const register = () => skillsService.register({
          name: def.name, description: def.description, whenToUse: def.whenToUse, source: 'runtime', content: def.content,
          invocation: { modelInvocable: true, userInvocable: true },
        });
        const dispose = useScopeEffect ? scope.effect(register, `piline: skill ${def.name}`) : register();
        if (typeof dispose === 'function') track(dispose);
        service.recordRegistration('skills', def.name);
      } catch (error) {
        console.warn(`[piline] skill ${def.name} registration failed: ${error?.message || error}`);
      }
    }
  });

  /* RP R4: /piline-* slash commands. Declared dependency on the `commands`
     service: registration runs via scope.effect (lifecycle-bound, so HMR or
     repeated set_plugin cannot duplicate or leak), and every successful
     registration is recorded for the piline.diagnostics action. */
  withService('commands', (injectedCommands, scope) => {
    /* Visibility is decided by the CommandRuntime INSTANCE we register on, not
       by the caller: register() always layers on the runtime's OWN ctx
       (dsh-commands lib/index.js — `this.layers.effect(this.ctx, …)`), so a
       per-agent/scoped instance would hide our definitions from other
       sessions' list(). Prefer the root (unscoped) instance when one exists;
       fall back to the injected service. The probe action
       `piline.diagnostics {sessionId}` verifies the real list(agent) output. */
    const rootCtx = ctx.root || null;
    const rootCommands = rootCtx && typeof rootCtx.get === 'function' ? rootCtx.get('commands') : null;
    const commandsService = rootCommands && typeof rootCommands.register === 'function' ? rootCommands : injectedCommands;
    service.commandRegistry = commandsService;
    service.commandsInstanceInfo = {
      hasRootCtx: !!rootCtx,
      usedRootInstance: !!(rootCommands && commandsService === rootCommands),
      sameInstanceAsInjected: commandsService === injectedCommands,
    };
    const commandDefs = [
      { name: 'piline-run', description: '启动 PiLine 任务：/piline-run <工作流名> <需求一句话>；先做启动前校验' },
      { name: 'piline-tasks', description: 'PiLine：列出运行中与待人工决策的任务清单' },
      { name: 'piline-workflows', description: 'PiLine：列出可用工作流及已发布版本号（复制名字给 /piline-run）' },
      { name: 'piline-pause', description: 'PiLine：暂停任务，参数为任务编号（如 T06）或任务 id' },
      { name: 'piline-resume', description: 'PiLine：恢复已暂停的任务，参数为任务编号或任务 id' },
      { name: 'piline-stop', description: 'PiLine：终止任务（危险）：第一次执行仅要求确认，60 秒内再执行才终止；参数为任务编号或 id' },
    ];
    const useCtxEffect = typeof ctx.effect === 'function';
    const useScopeEffect = !useCtxEffect && scope && typeof scope.effect === 'function';
    for (const def of commandDefs) {
      try {
        const register = () => commandsService.register({
          name: def.name,
          description: def.description,
          handler: invocation => service.pilineCommand(def.name, invocation.agent, invocation.rawInput, invocation.signal),
        });
        // Register from the plugin's ROOT ctx effect, not the inject child
        // scope, so the disposer lives on the same layer as the other
        // registrations (routes/tools) and cannot outlive them.
        const dispose = useCtxEffect ? ctx.effect(register, `piline: command ${def.name}`) : useScopeEffect ? scope.effect(register, `piline: command ${def.name}`) : register();
        if (typeof dispose === 'function') track(dispose);
        service.recordRegistration('commands', def.name);
      } catch (error) {
        console.warn(`[piline] command ${def.name} registration failed: ${error?.message || error}`);
      }
    }
  });

  const on = (event, handler) => {
    try { track(ctx.on?.(event, handler)); } catch { /* hooks are optional */ }
  };
  on('subagent/provider-added', provider => {
    if (provider?.prepareContinuable && service.runtime) service.runtime.continuableProvider = provider.name;
  });
  on('subagent/start', info => { try { service.onSubagentStart(info); } catch { /* never break the runtime */ } });
  on('subagent/end', info => { try { service.onSubagentEnd(info); } catch { /* never break the runtime */ } });
  on('agent/status', payload => { try { service.onAgentStatus(payload); } catch {} });
  // Audit fallback: the tool wrapper already records piline_* calls it executed;
  // this catches results whose wrapper could not run (e.g. guard denials).
  on('tools/result', (exec, result) => {
    try {
      if (!String(exec?.name || '').startsWith('piline_')) return;
      if (service.auditSeen.has(exec.callId)) return;
      service.auditWrite(exec?.agent?.id ? String(exec.agent.id) : undefined, exec.name, exec.arguments, !result?.isError,
        result?.error?.message || '', exec.callId);
    } catch { /* auditing must never break the runtime */ }
  });

  const dispatcher = createDispatcher(service);
  service.dispatcher = dispatcher;
  dispatcher.start();

  /* RP R4: native Tools — declared dependency as well. All piline_* tool
     definitions live here; with a real host ctx the block runs via
     ctx.inject(['tools']) so late-provided services still register. */
  const registerTools = toolsService => {
    if (!toolsService || typeof toolsService.register !== 'function') return;
    const visibleFor = (...roles) => context => {
      try { return roles.includes(service.roleOf(context.agent.id).role); } catch { return false; }
    };

    const tool = (
      name: string,
      description: string,
      parameters: any,
      roles: ActorRole[],
      handler: (args: any, exec: any, sessionId: string | undefined) => any,
      options: { write?: boolean; when?: (context: any) => boolean } = {},
    ) => {
      if (!toolsService || typeof toolsService.register !== 'function') return;
      const { write = true, when: whenOverride } = options;
      let dispose;
      try {
        dispose = toolsService.register({
          name, description, parameters, output,
          async execute(args, exec) {
            const sessionId = exec?.agent?.id ? String(exec.agent.id) : undefined;
            try {
              /* RP R4: L0 tools carry no `when` (conditional registrations are
                 excluded on paths without a resolved tool set, tools.md), so the
                 role boundary is enforced here: unresolvable callers default to
                 L0 (the main session); callers whose role is not in `roles` are
                 rejected (so ['L0', 'L1'] tools allow both L0 and L1). */
              if (roles.includes('L0')) {
                let role: ActorRole = 'L0';
                try { role = service.roleOf(sessionId).role; } catch { /* unresolvable caller = the main session */ }
                if (!roles.includes(role)) {
                  const allowed = roles.join('/');
                  throw new PilineError('actor/role', `此工具仅限 ${allowed} 会话使用；当前角色 ${role}。`, 403);
                }
              }
              const value = await handler(args || {}, exec, sessionId);
              service.auditWrite(sessionId, name, args, true, '', exec?.callId);
              if (write) service.noteChange();
              return value;
            } catch (error) {
              service.auditWrite(sessionId, name, args, false, error?.message || String(error), exec?.callId);
              throw error;
            }
          },
        }, { when: whenOverride !== undefined ? whenOverride : (roles.includes('L0') ? undefined : visibleFor(...roles)), write });
      } catch (error) {
        // One colliding tool must not sink activation; the gap is logged loudly.
        console.warn(`[piline] tool ${name} registration failed: ${error?.message || error}`);
        return;
      }
      track(dispose);
      service.recordRegistration('tools', name);
    };

    const askUser = async (exec, questions) => {
      const uq = service.runtime?.userQuestions;
      if (!uq?.ask) throw new PilineError('ask/unavailable', 'userQuestions service is unavailable; answer in chat instead.');
      let agent = exec?.agent;
      try { agent = service.runtime.subagents?.rootOf?.(exec.agent) || exec.agent; } catch { /* keep exec.agent */ }
      return uq.ask({ questions, agent, signal: exec?.signal });
    };

    const run = (args, exec) => service.runTask(args, exec?.agent || null, exec?.signal);

    /* ---- L0: run / lifecycle / admin ---- */
    tool('piline_run', 'PiLine 一键启动：创建 Task（需 title+description）、启动流程，并从当前会话派生可继续的 L1 subagent 并绑定 task_id+session_id+role=L1。返回 taskId 与 L1 sessionId。', obj({
      graphId: str('本工作区的工作流 graphId（全局工作流是模板，不能直接建任务：请先在面板复制到工作区）'),
      title: str('任务标题'),
      description: str('任务描述（必填）'),
      priority: { type: 'integer', description: '优先级 P0..P4 -> 0..4，默认 2' },
      cycle: str('Cycle 名称快照，可选'),
      module: str('模块名称（任务表按模块展示，可选，≤100 字）'),
      taskId: str('改为重启已有 Task 时提供'),
    }, ['title', 'description']), ['L0'], run);

    tool('piline_task_list', '列出本工作区 Task（按状态/cycle 过滤），含 priority/cycle/revision/tempDir 摘要。', obj({
      status: str('按状态过滤：todo|running|blocked|done|terminated'),
      cycle: str('按 Cycle 名称过滤'),
    }), ['L0', 'L1'], async (args, _exec, sessionId) => {
      const state = service.state(sessionId);
      let tasks = state.tasks;
      if (args.status) tasks = tasks.filter(t => t.status === args.status);
      if (args.cycle) tasks = tasks.filter(t => (t.cycle || '').includes(args.cycle));
      return { tasks: tasks.map(t => ({ id: t.id, displayId: t.displayId, title: t.title, status: t.status, priority: t.priority, cycle: t.cycle, module: t.module, revision: t.revision, graphName: t.graphName })) };
    }, { write: false });

    tool('piline_agent_tree', '读取当前工作区 Agent 树（L0→L1→L2 全树，含 sessionId/name/role/parentSessionId/taskId/nodeId/status）。', obj({}), ['L0', 'L1'],
      (_args, _exec, sessionId) => ({ agentTree: service.state(sessionId).agentTree }), { write: false });

    const lifecycle = (name, description, fn) => tool(name, description, obj({ taskId: str('Task id') }, ['taskId']), ['L0'],
      async (args, exec) => ({ state: await Promise.resolve(fn(args, exec)) }));
    lifecycle('piline_pause', '暂停 Task（状态 blocked/paused；只能由 Node 动作恢复推进语义，本工具只停推进）。',
      args => service.pauseTask(args).tasks);
    lifecycle('piline_resume', '恢复已暂停的 Task。', args => service.resumeTask(args).tasks);
    lifecycle('piline_stop', '终止 Task（终态，撤销 pending dispatch，通知全部运行中实例收尾；不可逆）。',
      (args, exec) => service.terminateTask({ taskId: args.taskId, actorSession: exec?.agent?.id || null, actorKind: 'agent' }).tasks);
    lifecycle('piline_task_archive', '归档 Task（软删：archived_at 置位，不物理删除；须先向用户确认）。', args => service.archiveTaskUI(args).tasks);

    /* ---- L1/L2: task content + nodes ---- */
    tool('piline_task_get', '读取自己绑定的 Task：字段、当前 Node、ready/blocked、最近证据与 revision。不返回整库。', obj({
      nodeId: str('可选：只看某个 Node'),
    }), ['L1', 'L2'], async (_args, _exec, sessionId) => {
      const actor = service.requireTaskActor(sessionId, ['L1', 'L2']);
      const t = service.taskById(actor.taskId);
      const nodes = service.db.prepare('SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ORDER BY n.display_id').all(t.id);
      const artifacts = service.db.prepare('SELECT id,kind,title,created_at FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10').all(t.id);
      return {
        task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, module: t.module, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
        nodes: nodes.map(n => ({ id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName })),
        artifacts, boundRole: actor.role, sessionId: actor.sessionId,
      };
    }, { write: false });

    tool('piline_task_update', '修改 Task 内容字段（title/description/priority/cycle/module）；带 baseRevision 乐观锁。status/outcome 等不可改。', obj({
      title: str('新标题'),
      description: str('新描述'),
      priority: { type: 'integer', description: 'P0..P4 -> 0..4' },
      cycle: str('Cycle 名称快照'),
      module: str('模块名称（≤100 字；空串＝未归属模块）'),
      baseRevision: { type: 'integer', description: '当前已知的 revision；不匹配则拒绝' },
    }), ['L1', 'L2'], (args, _exec, sessionId) => service.updateTaskFields(sessionId, args));

    tool('piline_task_dir', '返回本 Task 的临时目录绝对路径（创建/校验目录）与协作提示词。所有文件协作必须在该目录内。', obj({}), ['L1', 'L2'],
      (_args, _exec, sessionId) => service.taskDirFor(sessionId));

    tool('piline_node_claim', '领取 Node 租约（防止两个 Agent 同时做一个 Node）；返回租约与下一步。human Node 拒绝。', obj({
      nodeId: str('Node id', {}),
      leaseMs: { type: 'integer', description: '租约时长毫秒，默认 30 分钟' },
    }, ['nodeId']), ['L1', 'L2'], (args, _exec, sessionId) => service.claimNode(sessionId, args));

    tool('piline_node_complete', '完成或打回 Node。pass（默认）＝完成，必带 evidence，引擎自动推进下一节点；reject＝返工，必带 reason 与 targetNodeKey（工作流里画了 rework 边的目标节点），超限会把 Task 置 blocked 并通知 L0。human Node 一律拒绝。', obj({
      nodeId: str('Node id'),
      evidence: str('证据：结论+路径/读数'),
      verdict: str('可选：pass | reject（默认 pass）'),
      reason: str('reject 必填：打回理由'),
      targetNodeKey: str('reject 必填：rework 边指向的目标节点 key'),
    }, ['nodeId', 'evidence']), ['L1', 'L2'], (args, _exec, sessionId) => service.completeNode(sessionId, args));

    tool('piline_node_block', '标记 Node 为 external/failed 阻塞并通知 L1；human 闸门不允许 Agent 代做。', obj({
      nodeId: str('Node id'),
      reason: str('external | failed'),
      note: str('补充说明'),
    }, ['nodeId', 'reason']), ['L1', 'L2'], (args, _exec, sessionId) => service.blockNode(sessionId, args));

    tool('piline_node_rework', '显式返工到目标 Node（仅 L1）；校验 rework 边与 max_iterations。', obj({
      nodeId: str('要返工到的目标 Node id'),
    }, ['nodeId']), ['L1'], (args, _exec, sessionId) => ({ state: service.reworkNode(sessionId, args).tasks }));

    tool('piline_consult', '向另一个环节的 Agent 发起询问（同 Task 内）：只给 targetNodeKey，引擎按该节点最近一次已完成尝试的执行实例路由。发起即返回 {messageId,status}，不阻塞、不改环节状态；答案以 consult.answered 消息推送，可用 piline_consult_get 查看。目标节点必须有过产出；同一发起者对同一目标同时最多 1 条未回复询问。', obj({
      targetNodeKey: str('目标节点的 key（工作流里的节点 key，须属于本 Task）'),
      question: str('问题正文'),
      note: str('补充说明，可选'),
    }, ['targetNodeKey', 'question']), ['L1', 'L2'], (args, _exec, sessionId) => service.consult(sessionId, args));

    tool('piline_consult_reply', '回复收到的询问（只有被路由到的会话，或绑定在目标节点上的 Agent 能回复）；幂等，已回复再回返回冲突。回复会以 consult.answered 推送给提问方。', obj({
      messageId: str('收到的询问 messageId'),
      reply: str('回复正文（必填）'),
    }, ['messageId', 'reply']), ['L1', 'L2'], (args, _exec, sessionId) => service.consultReply(sessionId, args));

    tool('piline_consult_get', '读取本会话发起或收到的询问及回复状态（messageId 可选；不给则返回全部）。只读、不发消息、不等待。', obj({
      messageId: str('可选：只查这一条'),
    }), ['L1', 'L2'], (args, _exec, sessionId) => service.consultGet(sessionId, args), { write: false });

    tool('piline_note', '任务笔记（Task Note）读写：同一 Task 内各环节 Agent 共享的单层字符串字典，用来约定量化目标 / 验收条件 / Spec 指针 / 环节产出等。action=get 读全部（{note:{k:v}}）；set 合并写入，patch 里值为 null 表示删除该键；delete 按 keys 批量删除。限制：键 1–64 字符且仅 [A-Za-z0-9_.-]，单值 ≤4KB，总量 ≤32KB，最多 200 键。不记录作者与时间（D1=A）。', obj({
      action: str('get | set | delete，默认 get'),
      patch: { type: 'object', description: 'set 用：{ "goal": "…", "spec": "work/s5-spec.md", "obsoleteKey": null }' },
      keys: { type: 'array', items: { type: 'string' }, description: 'delete 用：要删除的键名列表' },
    }), ['L1', 'L2'], (args, _exec, sessionId) => service.agentNote(sessionId, args));

    tool('piline_artifact_put', '写入 Task 公共资料/证据（task_artifacts）。', obj({
      kind: str('类型：evidence|note|file-index…'),
      title: str('标题'),
      value: str('内容'),
      nodeId: str('可选关联 Node'),
    }, ['value']), ['L1', 'L2'], (args, _exec, sessionId) => service.putArtifact(sessionId, args));

    tool('piline_artifact_list', '列出 Task 公共资料/证据。', obj({ limit: { type: 'integer', description: '条数上限，默认 50' } }), ['L1', 'L2'],
      (args, _exec, sessionId) => ({ artifacts: service.listArtifacts(sessionId, args) }), { write: false });

    tool('piline_agent_bind', '（仅 L1）把派生出的 L2 child session 绑定到本 Task（可带 nodeId/agentId）。返回 l2Prompt（Task 上下文+Node 指令+协作纪律，原文转交给 L2 即可开工）；若该 L2 的 Node 已 ready，会自动补发 node.ready dispatch（幂等，不重复）。', obj({
      childSessionId: str('L1 自己派生出的 child session id'),
      nodeId: str('可选：绑定的 Node'),
      agentId: str('可选：工作区 Agent 的 id、name 或显示名（填某个 Agent 的名字或显示名）'),
    }, ['childSessionId']), ['L1'], (args, exec, sessionId) => service.bindL2(sessionId, args, exec?.agent || null));

    tool('piline_human_card', '（仅 L1）向发起会话推送 PiLine 自定义人工闸门卡；用户点通过/打回/终止后由 Host 应用。human Node 专用。', obj({
      nodeId: str('人工 Node id'),
      title: str('卡片标题'),
      brief: str('卡片说明'),
    }, ['nodeId']), ['L1'], async (args, exec) => {
      const actor = service.requireTaskActor(exec?.agent?.id ? String(exec.agent.id) : undefined, ['L1']);
      const n = service.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(args.nodeId), actor.taskId);
      if (!n) throw new PilineError('node/not-found', 'Node not found.', 404);
      if (n.kind !== 'human') throw new PilineError('gate/not-human', '人工闸门只适用于 human Node。', 400);
      const sub = service.runtime?.subagents;
      const root = sub?.rootOf?.(exec.agent);
      if (!sub?.sendMessage || !root) return { requested: false, reason: 'subagent 运行时不可用' };
      /* 2026-12-10 Geeson：打回必须显示目的地。把本节点的返工边终点（{nodeId,name}，
         最多 5 条，没有边时空数组）随卡带出去，界面按钮直接展示目标名。 */
      const reworkTargets = service.db.prepare(`SELECT no.id AS nodeId, no.name AS name FROM node_edges ne JOIN nodes no ON no.id=ne.to_node_id AND no.task_id=? WHERE ne.task_id=? AND ne.from_node_id=? AND ne.kind='rework' ORDER BY ne.id LIMIT 5`).all(actor.taskId, actor.taskId, n.id);
      const fence = '```action-card\n' + JSON.stringify({
        action: 'piline_gate',
        title: String(args.title || `人工节点「${n.name}」待裁决`),
        brief: String(args.brief || '请选择通过、打回或终止；选择后会写回 PiLine。'),
        details: { taskId: actor.taskId, nodeId: n.id, options: ['approve', 'rework', 'abort'], reworkTargets },
      }) + '\n```';
      const instruction = [
        `PiLine 人工闸门需要用户裁决：Task ${actor.taskId} / Node ${n.name}。`,
        '请在最终回答中原样输出下面这个 fenced block（放在顶层，不要增删 JSON 字段；这是给用户点选的 Action Card）：',
        fence,
      ].join('\n\n');
      await sub.sendMessage(exec.agent, root.id, [{ type: 'text', text: instruction }], { signal: exec.signal });
      return { requested: true, taskId: actor.taskId, nodeId: n.id, action: 'piline_gate' };
    });

    tool('piline_ask_user', '向用户发起提问（单选/多选/纯文字）。问题写入待决策收件箱（kind=ask，24h 超时），并立即通过聊天向用户提问；用户回答后本调用返回答案。一次要问多题时用 questions（最多 5 题，每题可带各自的选项与一句说明），返回 {ok,answers:[…]}；只问一题用 question。超时未答返回 {timeout:true,…} 并通知 L0；之后仍可在收件箱补答。', obj({
      question: str('问题（只问一题时用）'),
      options: { type: 'array', items: { type: 'string' }, description: '选项列表；为空＝纯文字回答' },
      multi: { type: 'boolean', description: '允许多选，默认 false' },
      note: str('补充说明（背景）'),
      questions: { type: 'array', items: { type: 'object', properties: {
        question: { type: 'string', description: '问题' },
        options: { type: 'array', items: { type: 'object', properties: { label: { type: 'string', description: '选项' }, description: { type: 'string', description: '这个选项的后果，一句话' } }, required: ['label'] }, description: '选项；为空＝纯文字回答' },
        multi: { type: 'boolean', description: '允许多选' },
        note: { type: 'string', description: '这一题的背景说明' },
      }, required: ['question'] }, description: '一次问多题（最多 5 题）时用；只问一题请用 question' },
      header: str('提问卡的标题，默认「PiLine 提问」'),
    }), ['L1', 'L2'], (args, exec, sessionId) => service.askUser(sessionId, args, exec));

    tool('piline_notify_user', '告知式消息（info/warn）：写给用户，立即返回；不等回复、不产生 dispatch、不改状态。任务详情动态区可见。', obj({
      title: str('标题'),
      body: str('正文'),
      level: str('info | warn，默认 info'),
    }, ['title']), ['L1', 'L2'], (args, _exec, sessionId) => service.notifyUser(sessionId, args));

    tool('piline_human_gate', '（仅 L1）人工闸门，human 与 collab 节点通用：默认向用户展示「通过/打回/终止」三选一；用户已在对话里明确表态时，直接传 verdict 记录人话，不再弹卡。Agent 不得自拟裁决。', obj({
      nodeId: str('人工／人机协作 Node id'),
      question: str('展示给用户的问题'),
      verdict: str('可选：用户已明确表态时直接应用 approve|rework|abort', { enum: ['approve', 'rework', 'abort'] }),
    }, ['nodeId']), ['L1'], async (args, exec, sessionId) => {
      const actor = service.requireTaskActor(sessionId, ['L1']);
      const n = service.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(args.nodeId), actor.taskId);
      if (!n) throw new PilineError('node/not-found', 'Node not found.', 404);
      if (n.kind !== 'human' && n.kind !== 'collab') throw new PilineError('gate/not-human', '人工闸门只适用于 human 或 collab Node。', 400);
      /* 人话通道：用户在对话里已经说了「可以／打回／终止」，L1 直接把结论记下来。
         界面通道：没表态时弹三选一卡。两条通道落到同一个 applyHumanGate。 */
      const spoken = String(args.verdict || '').trim();
      if (spoken) {
        if (!['approve', 'rework', 'abort'].includes(spoken)) throw new PilineError('gate/verdict', 'verdict must be approve | rework | abort.', 400);
        return { verdict: spoken, source: 'spoken', applied: service.applyHumanGate({ taskId: actor.taskId, nodeId: n.id, verdict: spoken as any, sessionId: actor.sessionId }) };
      }
      const answer = await askUser(exec, [{
        id: 'gate',
        question: String(args.question || `人工节点「${n.name}」请裁决`),
        header: '人工闸门',
        options: [
          { label: '通过', description: '完成该节点并推进' },
          { label: '打回', description: '按 rework 边打回上游节点' },
          { label: '终止', description: '终止整个 Task' },
        ],
      }]);
      const pick = String(answer?.answers?.[0]?.selected?.[0] || '').trim();
      const verdict = pick.includes('通过') ? 'approve' : pick.includes('打回') ? 'rework' : pick.includes('终止') ? 'abort' : '';
      if (!verdict) throw new PilineError('gate/answer', `无法识别的用户选择：${pick || '(空)'}`);
      return { verdict, applied: service.applyHumanGate({ taskId: actor.taskId, nodeId: n.id, verdict, sessionId: actor.sessionId }) };
    });

    /* ---- L0: workflow / agent CRUD ----
       2026-12-10 双作用域合并：同一组工具用可选 `scope` 兼管「工作区定义」与
       「全局共享定义」两套实现（全局此前只有 HTTP 路由、没有工具面）。路由与入参
       归一全部落在 service.agentStore() / service.graphStore()，本层只透传，
       不再持有业务分支；省略 scope 时调用路径与改动前逐一等价。 */
    const scopeArg = (what, prefix, detail) => str(
      `作用域：workspace＝本工作区（默认，省略即此）；global＝全局共享${what}（跨工作区；id 接受 ${prefix}<id> 或裸 id）。${detail}`,
      { enum: ['workspace', 'global'] },
    );
    /* scope 只用于路由，不进业务 payload（等价于改动前 args 原样下发）。 */
    const restArgs = args => { const { scope: _scope, ...rest } = args || {}; return rest; };

    tool('piline_workflow_list', '列出工作流（含最新版本号、状态、节点数）。存在未发布草稿时状态显示为 draft，此时该工作流可能同时有已发布的旧版本——要确认已发布版本请看版本列表。scope=global 列全局共享工作流。', obj({
      scope: scopeArg('工作流', 'shared:graph:', '全局列表只报摘要，详情用 piline_workflow_get。'),
    }), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).list(), { write: false });

    tool('piline_workflow_get', '读取工作流详情：节点、边、指派。存在未发布草稿时返回的是草稿而不是已发布版本，返回里的 status 与 version 标明是哪一个；不要据此判断「没有已发布版本」。节点的 id 与边的 id 每次保存草稿都会重新生成，对照请按 key 与 from/to。', obj({
      graphId: str('graphId'), scope: scopeArg('工作流', 'shared:graph:', '也可传工作流 key。'),
    }, ['graphId']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).get(restArgs(args)), { write: false });

    tool('piline_workflow_create', '新建工作流草稿（Start+End）。scope=global 建全局共享工作流。', obj({
      name: str('名称'), description: str('描述'), scope: scopeArg('工作流', 'shared:graph:', '全局草稿同样从 Start+End 起。'),
    }, ['name']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).create(restArgs(args)));

    tool('piline_workflow_update', '保存草稿节点/边/指派（published 版本不可变，先 newDraft）。nodes 与 edges 各自整体替换：传了 nodes 就必须带该草稿的全部节点（含且仅含一个 Start、一个 End），只传要改的几个节点会报 Exactly one Start and one End are required；没传的那个数组保持原样，只传 nodes 不会清空边。只想改个别节点时，先 get 读出全部节点原样带回再改。每次保存会重新生成全部节点与边的 id，内容不丢。scope=global 改全局共享草稿。', obj({
      versionId: str('版本 id'),
      nodes: { type: 'array', description: '节点数组', items: { type: 'object', properties: {
        key: str('节点键'), name: str('名称'), nodeRole: str('start|normal|end'), kind: str('节点类型'),
        x: { type: 'number', description: '横坐标' }, y: { type: 'number', description: '纵坐标' },
        prompt: str('环节提示词'), outcome: str('结果键'),
        configJson: str('节点配置（JSON 字符串）'), skills: { type: 'array', description: '技能名', items: { type: 'string' } },
        models: { type: 'array', description: '模型', items: { type: 'string' } },
        ownedSkills: ownedSkillsArg('节点自己的归属技能（模板里含 SKILL.md 全文；工作区副本旁边只记名字）'),
        assigneeKind: str('agent|human|l1_owner'), agentId: str('指派的 Agent'),
      }, required: ['key'] } },
      edges: { type: 'array', description: '边数组', items: { type: 'object', properties: {
        fromKey: str('起点节点键'), toKey: str('终点节点键'), kind: str('边类型，默认 flow，返工边为 rework'),
        guardJson: str('返工边的触发条件'), maxIterations: { type: 'integer', description: '返工边最大次数' }, label: str('边标签'),
      }, required: ['fromKey', 'toKey'] } },
      name: str('可选：改工作流名'),
      defaultL1AgentId: str('可选：默认 L1 agent'),
      scope: scopeArg('工作流', 'shared:graph:', '全局草稿的默认 L1 必须是全局共享 Agent 的 id。'),
    }, ['versionId']), ['L0'], (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).update(restArgs(args)));

    tool('piline_workflow_draft', '为已发布工作流开新草稿（发布版本不可变，改图前先开草稿）。已有草稿时直接返回当前草稿。scope=global 作用于全局共享工作流。', obj({
      graphId: str('graphId'), scope: scopeArg('工作流', 'shared:graph:', '全局共享工作流同样适用。'),
    }, ['graphId']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).draft(restArgs(args)));

    tool('piline_workflow_publish', '发布版本（校验 Start/End、连通性）。发布后不可变。scope=global 发布全局共享版本。', obj({
      versionId: str('版本 id'), scope: scopeArg('工作流', 'shared:graph:', '全局发布后同样不可变。'),
    }, ['versionId']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).publish(restArgs(args)));

    tool('piline_workflow_validate', '发布预检：连通性、Start/End、指派、默认 L1；不落任何写。scope=global 预检全局共享版本。', obj({
      versionId: str('版本 id'), scope: scopeArg('工作流', 'shared:graph:', '只做校验，不落写。'),
    }, ['versionId']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).validate(restArgs(args)), { write: false });

    tool('piline_workflow_delete', '归档工作流（软删，永不硬删）；返回被引用 Task 数。必须带 confirm:true（先向用户确认）。scope=global 归档全局共享工作流。', obj({
      graphId: str('graphId'), confirm: { type: 'boolean', description: '用户确认后置 true' },
      scope: scopeArg('工作流', 'shared:graph:', '全局图不挂工作区任务，被引用数恒为 0。'),
    }, ['graphId']), ['L0'], (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).archive(restArgs(args)));

    tool('piline_workflow_clone', '克隆工作流为可编辑副本（export/import 通道）。scope=global 在同一作用域内克隆。', obj({
      graphId: str('graphId'), scope: scopeArg('工作流', 'shared:graph:', '副本落在同一作用域内。'),
    }, ['graphId']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).clone(restArgs(args)));

    tool('piline_workflow_import', '导入 piline.workflow JSON。scope=global 导入为全局共享工作流。', obj({
      workflow: { type: 'object', description: 'piline.workflow 文件内容' },
      scope: scopeArg('工作流', 'shared:graph:', '导入目标作用域。'),
    }, ['workflow']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).import(restArgs(args)));

    tool('piline_workflow_export', '导出 piline.workflow JSON（自包含，无内部 id）。scope=global 导出全局共享工作流。', obj({
      graphId: str('graphId'), scope: scopeArg('工作流', 'shared:graph:', '导出的 sourceScope 标出作用域。'),
    }, ['graphId']), ['L0'],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).export(restArgs(args)), { write: false });

    tool('piline_workflow_instantiate', '把全局工作流模板（最新已发布版本）整套复制到当前工作区：生成可编辑草稿；被指派的全局 Agent（含默认 L1）复制成工作区 Agent（名字、显示名、角色、头像、提示词、技能照搬）；模板的归属技能写到项目根 .agents/skills/<name>/（已存在同名目录跳过不覆盖）。工作区副本里 ownedSkills 只记名字，内容以磁盘为准。返回 graphId/versionId、模板 Agent 与副本的对应、写入的技能目录、跳过的技能、警告。', obj({
      graphId: str('全局工作流模板的 graphId（接受 shared:graph:<id>）'),
    }, ['graphId']), ['L0'], (args, _exec, sessionId) => service.instantiateWorkflow(args.graphId, sessionId));

    tool('piline_agent_instantiate', '把单个全局 Agent 模板复制到当前工作区（名字、显示名、角色、头像、提示词、技能照搬；同名同类型已存在时复用），并把它的归属技能写到项目根 .agents/skills/<name>/（已存在同名目录跳过不覆盖）。返回副本 agentId、对应关系、写入目录、跳过的技能、警告。', obj({
      agentId: str('全局 Agent 模板的 id（接受 shared:agent:<id>）'),
    }, ['agentId']), ['L0'], (args, _exec, sessionId) => service.instantiateAgent(args.agentId, sessionId));

    tool('piline_agent_list', '列出 Agent（含 role/model/models/skills）。scope=global 列全局共享 Agent（返回带 scope/shared 标记）。', obj({
      scope: scopeArg('Agent', 'shared:agent:', '工作区列表含 shared:agent:* 只读投影。'),
    }), ['L0'],
      (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).list(), { write: false });

    tool('piline_agent_get', '读取单个 Agent。scope=global 读全局共享 Agent（接受 shared:agent:<id> 或裸 id）。', obj({
      agentId: str('agentId'), scope: scopeArg('Agent', 'shared:agent:', '也可传 agent name。'),
    }, ['agentId']), ['L0'],
      (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).get(restArgs(args)), { write: false });

    tool('piline_agent_create', '新建 Agent（kind agent/human）。scope=global 新建全局共享 Agent。', obj({
      name: str('名称'), displayName: str('显示名'), role: str('角色说明'), kind: str('agent|human'),
      model: str('模型'), models: { type: 'array', items: { type: 'string' }, description: '模型列表（首个为默认）' },
      basePrompt: str('基础提示词'), avatarColor: str('头像色'), avatarSeed: str('头像 seed'),
      skills: { type: 'array', items: { type: 'string' }, description: 'skill keys' },
      ownedSkills: ownedSkillsArg('归属技能（模板里含 SKILL.md 全文）'),
      scope: scopeArg('Agent', 'shared:agent:', '全局 Agent 跨工作区共享。'),
    }, ['name']), ['L0'], (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).create(restArgs(args)));

    tool('piline_agent_update', '编辑 Agent（shared: 克隆只读）。scope=global 改全局共享 Agent。', obj({
      agentId: str('agentId'), name: str('名称'), displayName: str('显示名'), role: str('角色'),
      model: str('模型'), models: { type: 'array', items: { type: 'string' }, description: '模型列表（首个为默认）' },
      basePrompt: str('提示词'), avatarColor: str('头像色'), avatarSeed: str('seed'),
      skills: { type: 'array', items: { type: 'string' } },
      ownedSkills: ownedSkillsArg('归属技能（模板里含 SKILL.md 全文；不传＝保持原样）'),
      scope: scopeArg('Agent', 'shared:agent:', '工作区语义下全局 Agent 只读。'),
    }, ['agentId']), ['L0'], (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).update(restArgs(args)));

    tool('piline_agent_delete', '软删 Agent（deleted_at）；被工作流/Task 引用时拒绝。必须带 confirm:true（先向用户确认）。scope=global 软删全局共享 Agent。', obj({
      agentId: str('agentId'), confirm: { type: 'boolean', description: '用户确认后置 true' },
      scope: scopeArg('Agent', 'shared:agent:', '全局引用数为共享图版本默认 L1／节点指派。'),
    }, ['agentId']), ['L0'], (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).remove(restArgs(args)));

    tool('piline_agent_validate', '校验 Agent 名称/类型完整性。scope=global 校验全局共享 Agent。', obj({
      agentId: str('agentId'), scope: scopeArg('Agent', 'shared:agent:', '只读校验。'),
    }, ['agentId']), ['L0'],
      (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).validate(restArgs(args)), { write: false });

    /* ---- L0: 工作区归属技能目录（只作用于工作区）----
       模板（全局）的归属技能随模板保存，内容存在库里；工作区的归属技能是项目
       `.agents/skills/<name>/` 目录，主人身上只记名字。 */
    tool('piline_skill_save', '保存一个工作区归属技能到项目 .agents/skills/<name>/（原子写，同名覆盖）。name 取 SKILL.md 文件头的 name；files 必须含 SKILL.md，其余键是相对路径。与系统技能/协议技能同名一律拒绝。', obj({
      name: str('目录名（以 SKILL.md 文件头的 name 为准，可省略）'),
      files: { type: 'object', description: '相对路径 → 文本内容；必须含 SKILL.md', additionalProperties: { type: 'string' } },
    }, ['files']), ['L0'], (args, _exec, sessionId) => service.saveWorkspaceSkill(args, sessionId));

    tool('piline_skill_delete', '删除一个工作区归属技能目录；仍被本工作区的 Agent 或工作流节点引用时拒绝并列出引用来源。', obj({
      name: str('技能名（SKILL.md 文件头的 name）'),
    }, ['name']), ['L0'], (args, _exec, sessionId) => service.deleteWorkspaceSkill(args, sessionId));

    /* ---- L0: 项目提示词（工作区设置，阶段 1）---- */
    tool('piline_workspace_prompt_get', '读取本项目提示词（工作区级宪法文档，运行时三层提示词的第一层）。未配置返回空串。只读。', obj({}), ['L0'],
      (_args, _exec, sessionId) => {
        service.ensure(sessionId);
        return { projectPrompt: service.projectPrompt() };
      }, { write: false });

    tool('piline_workspace_prompt_update', '写入/清除本项目提示词（三层提示词的第一层；空串＝清除）。必须先向用户展示并确认再调用。参数 { prompt }：字符串，≤131072 字符（UTF-16 计长），纯空白视为空串，除纯空白外不 trim 内文。', obj({
      prompt: str('项目提示词原文；空串＝清除'),
    }, ['prompt']), ['L0'], (args, _exec, sessionId) => {
      const state = service.action({ sessionId, type: 'workspace.prompt.save', payload: { prompt: args.prompt } });
      return { projectPrompt: state.workspaceSettings?.projectPrompt ?? '', projectPromptChars: state.workspaceSettings?.projectPromptChars ?? 0 };
    });


  };
  withService('tools', svc => registerTools(svc));

  withService('actionCards', (actionCards, scope) => {
    if (!actionCards || typeof actionCards.register !== 'function') return;
    try {
      const details = {
        safeParse(value) {
          const ok = value && typeof value === 'object'
            && typeof value.taskId === 'string' && typeof value.nodeId === 'string'
            && (!value.options || Array.isArray(value.options));
          return ok ? { success: true, data: value } : { success: false, error: new Error('invalid piline_gate details') };
        },
      };
      const register = () => actionCards.register({
        action: 'piline_gate',
        details,
        verbs: { approve: { writes: true }, rework: { writes: true }, abort: { writes: true } },
        openPhases: ['pending'],
        statusGuidance: 'PiLine 人工闸门已按用户选择写回；下一步由引擎 dispatch 推进。',
        statusFields: ['verdict', 'taskId', 'nodeId'],
        async act(agent, proposal, verb, payload) {
          const d = proposal?.details || {};
          if (!['approve', 'rework', 'abort'].includes(verb)) return { status: 'refused', reason: 'unavailable' };
          try {
            service.ensure(agent?.id ? String(agent.id) : undefined);
            /* 2026-12-10：多返工目标时卡片让人选目标，targetNodeId 随 payload 传入；
               未指定时 applyHumanGate 沿用第一条出边。 */
            const targetNodeId = payload && typeof payload.targetNodeId === 'string' ? payload.targetNodeId : undefined;
            service.applyHumanGate({ taskId: d.taskId, nodeId: d.nodeId, verdict: verb, note: `Action Card ${verb}`, targetNodeId });
            const decision = {
              cardId: proposal.cardId, action: 'piline_gate', phase: 'decided',
              data: { verdict: verb, taskId: d.taskId, nodeId: d.nodeId },
            };
            actionCards.record(agent, decision);
            service.noteChange();
            return { status: 'settled', decision };
          } catch (error) {
            return { status: 'refused', reason: String(error?.message || error).slice(0, 300) };
          }
        },
      });
      const useScopeEffect = scope && typeof scope.effect === 'function';
      const dispose = useScopeEffect ? scope.effect(register, 'piline: actionCard piline_gate') : register();
      if (typeof dispose === 'function') track(dispose);
    } catch (error) {
      console.warn('[piline] actionCards register skipped:', error?.message || error);
    }
  }, { optional: true });

  return () => {
    try { dispatcher.stop(); } catch {}
    for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
    service.dispatcher = null;
  };
}