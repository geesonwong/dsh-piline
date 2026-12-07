// Automation control plane wiring: native Tools via ctx.tools.register,
// lifecycle hooks, the dispatch outbox loop, and the injected DSH runtime
// handles. No MCP. Callers are identified by exec.agent.id; argument taskIds
// are never trusted (service.requireTaskActor enforces the binding).

import { PilineError } from './service.js';
import { createDispatcher } from './dispatch.js';

const OUT = { type: 'object' };
const render = (_args, value) => [{ type: 'text', text: JSON.stringify(value ?? {}) }];
const output = { schema: OUT, render };

const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = (description, extra = {}) => ({ type: 'string', description, ...extra });

export function registerAutomation(ctx, service) {
  const disposers = [];
  const track = fn => { if (typeof fn === 'function') disposers.push(fn); return fn; };

  // Runtime handles: real DSH services here; a test fake via attachRuntime.
  // `tools` is an optional service — resolve it defensively instead of a hard
  // inject, so a minimal composition degrades to hooks + dispatcher only.
  const toolsService = ctx.get?.('tools') || ctx.tools || null;
  if (!toolsService || typeof toolsService.register !== 'function') {
    console.warn('[piline] ctx.tools unavailable; piline_* Tools not registered (routes/hooks/dispatch still active)');
  }
  service.attachRuntime({
    subagents: ctx.get?.('subagents'),
    agents: ctx.get?.('agents'),
    userQuestions: ctx.get?.('userQuestions'),
    continuableProvider: undefined,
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

  const visibleFor = (...roles) => context => {
    try { return roles.includes(service.roleOf(context.agent.id).role); } catch { return false; }
  };

  const tool = (name, description, parameters, roles, handler, { write = true }: any = {}, ..._legacy: any[]) => {
    if (!toolsService || typeof toolsService.register !== 'function') return;
    let dispose;
    try {
      dispose = toolsService.register({
        name, description, parameters, output,
        async execute(args, exec) {
          const sessionId = exec?.agent?.id ? String(exec.agent.id) : undefined;
          try {
            const value = await handler(args || {}, exec, sessionId);
            service.auditWrite(sessionId, name, args, true, '', exec?.callId);
            if (write) service.noteChange();
            return value;
          } catch (error) {
            service.auditWrite(sessionId, name, args, false, error?.message || String(error), exec?.callId);
            throw error;
          }
        },
      }, { when: visibleFor(...roles) });
    } catch (error) {
      // One colliding tool must not sink activation; the gap is logged loudly.
      console.warn(`[piline] tool ${name} registration failed: ${error?.message || error}`);
      return;
    }
    track(dispose);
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
    graphId: str('工作流 graphId（shared:graph: 前缀会自动克隆）'),
    title: str('任务标题'),
    description: str('任务描述（必填）'),
    priority: { type: 'integer', description: '优先级 P0..P4 -> 0..4，默认 2' },
    cycle: str('Cycle 名称快照，可选'),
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
    return { tasks: tasks.map(t => ({ id: t.id, displayId: t.displayId, title: t.title, status: t.status, priority: t.priority, cycle: t.cycle, revision: t.revision, graphName: t.graphName })) };
  }, { write: false });

  tool('piline_agent_tree', '读取当前工作区 Agent 树（L0→L1→L2 全树，含 sessionId/name/role/tier/parentSessionId/taskId/nodeId/status）。', obj({}), ['L0', 'L1'],
    (_args, _exec, sessionId) => ({ agentTree: service.state(sessionId).agentTree }), ['L0', 'L1'], { write: false });

  const lifecycle = (name, description, fn) => tool(name, description, obj({ taskId: str('Task id') }, ['taskId']), ['L0'],
    async args => ({ state: await Promise.resolve(fn(args)) }));
  lifecycle('piline_pause', '暂停 Task（状态 blocked/paused；只能由 Node 动作恢复推进语义，本工具只停推进）。',
    args => service.pauseTask(args).tasks);
  lifecycle('piline_resume', '恢复已暂停的 Task。', args => service.resumeTask(args).tasks);
  lifecycle('piline_stop', '终止 Task（终态，撤销 pending dispatch；不可逆）。', args => service.terminateTask(args).tasks);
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
      task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
      nodes: nodes.map(n => ({ id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName })),
      artifacts, boundRole: actor.role, sessionId: actor.sessionId,
    };
  }, ['L1', 'L2'], { write: false });

  tool('piline_task_update', '修改 Task 内容字段（title/description/priority/cycle）；带 baseRevision 乐观锁。status/outcome 等不可改。', obj({
    title: str('新标题'),
    description: str('新描述'),
    priority: { type: 'integer', description: 'P0..P4 -> 0..4' },
    cycle: str('Cycle 名称快照'),
    baseRevision: { type: 'integer', description: '当前已知的 revision；不匹配则拒绝' },
  }), ['L1', 'L2'], (args, _exec, sessionId) => service.updateTaskFields(sessionId, args));

  tool('piline_task_dir', '返回本 Task 的临时目录绝对路径（创建/校验目录）与协作提示词。所有文件协作必须在该目录内。', obj({}), ['L1', 'L2'],
    (_args, _exec, sessionId) => service.taskDirFor(sessionId));

  tool('piline_node_claim', '领取 Node 租约（防止两个 Agent 同时做一个 Node）；返回租约与下一步。human Node 拒绝。', obj({
    nodeId: str('Node id', {}),
    leaseMs: { type: 'integer', description: '租约时长毫秒，默认 30 分钟' },
  }, ['nodeId']), ['L1', 'L2'], (args, _exec, sessionId) => service.claimNode(sessionId, args));

  tool('piline_node_complete', '完成 Node；必须带 evidence（证据）。human Node 一律拒绝（走 piline_human_gate 或 UI）。完成后引擎自动推进下一节点。', obj({
    nodeId: str('Node id'),
    evidence: str('证据：结论+路径/读数'),
  }, ['nodeId', 'evidence']), ['L1', 'L2'], (args, _exec, sessionId) => service.completeNode(sessionId, args));

  tool('piline_node_block', '标记 Node 为 external/failed 阻塞并通知 L1；human 闸门不允许 Agent 代做。', obj({
    nodeId: str('Node id'),
    reason: str('external | failed'),
    note: str('补充说明'),
  }, ['nodeId', 'reason']), ['L1', 'L2'], (args, _exec, sessionId) => service.blockNode(sessionId, args));

  tool('piline_node_rework', '显式返工到目标 Node（仅 L1）；校验 rework 边与 max_iterations。', obj({
    nodeId: str('要返工到的目标 Node id'),
  }, ['nodeId']), ['L1'], (args, _exec, sessionId) => ({ state: service.reworkNode(sessionId, args).tasks }));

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
    agentId: str('可选：PiLine agent（tier L2/both）'),
  }, ['childSessionId']), ['L1'], (args, exec, sessionId) => service.bindL2(sessionId, args));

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
    const fence = '```action-card\n' + JSON.stringify({
      action: 'piline_gate',
      title: String(args.title || `人工节点「${n.name}」待裁决`),
      brief: String(args.brief || '请选择通过、打回或终止；选择后会写回 PiLine。'),
      details: { taskId: actor.taskId, nodeId: n.id, options: ['approve', 'rework', 'abort'] },
    }) + '\n```';
    const instruction = [
      `PiLine 人工闸门需要用户裁决：Task ${actor.taskId} / Node ${n.name}。`,
      '请在最终回答中原样输出下面这个 fenced block（放在顶层，不要增删 JSON 字段；这是给用户点选的 Action Card）：',
      fence,
    ].join('\n\n');
    await sub.sendMessage(exec.agent, root.id, [{ type: 'text', text: instruction }], { signal: exec.signal });
    return { requested: true, taskId: actor.taskId, nodeId: n.id, action: 'piline_gate' };
  });

  tool('piline_ask_user', '向用户发起选择题/自定义输入（聊天内回答）；返回用户的选择。', obj({
    question: str('问题'),
    header: str('短标题'),
    detail: str('补充说明'),
    multiSelect: { type: 'boolean', description: '允许多选' },
    options: { type: 'array', items: { type: 'object', properties: { label: str('选项'), description: str('说明') }, required: ['label'] }, description: '2-4 个选项' },
  }, ['question']), ['L1', 'L2'], async (args, exec) => {
    const options = (Array.isArray(args.options) ? args.options : []).filter(o => o?.label).slice(0, 4);
    const answer = await askUser(exec, [{
      id: 'q1', question: String(args.question), header: args.header || 'PiLine 提问', detail: args.detail,
      multiSelect: Boolean(args.multiSelect),
      options: options.length ? options : undefined,
    }]);
    return answer;
  });

  tool('piline_human_gate', '（仅 L1）人工闸门：向用户展示「通过/打回/终止」三选一并应用结果；Agent 不得代做，选项由用户点选。', obj({
    nodeId: str('人工 Node id'),
    question: str('展示给用户的问题'),
  }, ['nodeId']), ['L1'], async (args, exec, sessionId) => {
    const actor = service.requireTaskActor(sessionId, ['L1']);
    const n = service.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(args.nodeId), actor.taskId);
    if (!n) throw new PilineError('node/not-found', 'Node not found.', 404);
    if (n.kind !== 'human') throw new PilineError('gate/not-human', '人工闸门只适用于 human Node。', 400);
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
    return { verdict, applied: service.applyHumanGate({ taskId: actor.taskId, nodeId: n.id, verdict }) };
  });

  /* ---- L0: workflow / agent CRUD (reuse the existing service actions) ---- */
  const act = (sessionId, type, payload) => service.action({ sessionId, type, payload });
  const graphsOf = sessionId => service.state(sessionId).graphs;
  const agentsOf = sessionId => service.state(sessionId).agents;

  tool('piline_workflow_list', '列出工作流（含版本/状态/节点数）。', obj({}), ['L0'],
    (_args, _exec, sessionId) => ({ graphs: graphsOf(sessionId).map(g => ({ id: g.id, key: g.key, name: g.name, versionId: g.versionId, version: g.version, status: g.versionStatus, nodes: g.nodes?.length || 0 })) }), ['L0'], { write: false });

  tool('piline_workflow_get', '读取工作流详情：节点、边、指派。', obj({ graphId: str('graphId') }, ['graphId']), ['L0'],
    (args, _exec, sessionId) => ({ graph: graphsOf(sessionId).find(g => g.id === args.graphId || g.key === args.graphId) || null }), ['L0'], { write: false });

  tool('piline_workflow_create', '新建工作流草稿（Start+End）。', obj({ name: str('名称'), description: str('描述') }, ['name']), ['L0'],
    (args, _exec, sessionId) => ({ graphs: act(sessionId, 'graph.create', args).graphs }));

  tool('piline_workflow_update', '保存草稿节点/边/指派（published 版本不可变，先 newDraft）。', obj({
    versionId: str('版本 id'),
    nodes: { type: 'array', description: '节点数组（key/name/nodeRole/kind/x/y/prompt/assigneeKind/agentId）' },
    edges: { type: 'array', description: '边数组（fromKey/toKey/kind/guardJson/maxIterations）' },
    name: str('可选：改工作流名'),
    defaultL1AgentId: str('可选：默认 L1 agent'),
  }, ['versionId']), ['L0'], (args, _exec, sessionId) => ({ graphs: act(sessionId, 'graph.save', args).graphs }));

  tool('piline_workflow_publish', '发布版本（校验 Start/End、连通性）。发布后不可变。', obj({ versionId: str('版本 id') }, ['versionId']), ['L0'],
    (args, _exec, sessionId) => ({ graphs: act(sessionId, 'graph.publish', args).graphs }));

  tool('piline_workflow_validate', '发布预检：连通性、Start/End、指派、默认 L1；不落任何写。', obj({ versionId: str('版本 id') }, ['versionId']), ['L0'],
    (args, _exec, sessionId) => { service.ensure(sessionId); return service.validateGraph(args.versionId); }, ['L0'], { write: false });

  tool('piline_workflow_delete', '归档工作流（软删）；被 Task 引用时拒绝。必须带 confirm:true（先向用户确认）。', obj({
    graphId: str('graphId'), confirm: { type: 'boolean', description: '用户确认后置 true' },
  }, ['graphId']), ['L0'], (args, _exec, sessionId) => {
    if (!args.confirm) return { confirmationNeeded: true, message: `将归档工作流 ${args.graphId}；请向用户确认后带 confirm:true 重试。` };
    service.ensure(sessionId);
    const g = service.db.prepare('SELECT * FROM graphs WHERE id=?').get(String(args.graphId));
    if (!g) throw new PilineError('graph/not-found', 'Workflow not found.', 404);
    const used = service.db.prepare('SELECT count(*) n FROM tasks WHERE graph_id=?').get(g.id).n;
    if (used) throw new PilineError('graph/in-use', `被 ${used} 个 Task 引用，禁止删除。`, 409);
    service.db.prepare('UPDATE graphs SET archived_at=CAST(strftime(\'%s\',\'now\') AS INTEGER)*1000 WHERE id=?').run(g.id);
    return { archived: g.id };
  });

  tool('piline_workflow_clone', '克隆工作流为可编辑副本（export/import 通道）。', obj({ graphId: str('graphId') }, ['graphId']), ['L0'],
    (args, _exec, sessionId) => {
      const exported = service.exportWorkflow({ graphId: args.graphId, sessionId });
      return service.importWorkflow({ workflow: exported, sessionId });
    });

  tool('piline_workflow_import', '导入 piline.workflow JSON。', obj({ workflow: { type: 'object', description: 'piline.workflow 文件内容' } }, ['workflow']), ['L0'],
    (args, _exec, sessionId) => ({ graphs: service.importWorkflow({ workflow: args.workflow, sessionId }).graphs }));

  tool('piline_workflow_export', '导出 piline.workflow JSON（自包含，无内部 id）。', obj({ graphId: str('graphId') }, ['graphId']), ['L0'],
    (args, _exec, sessionId) => service.exportWorkflow({ graphId: args.graphId, sessionId }), ['L0'], { write: false });

  tool('piline_agent_list', '列出 Agent（含 tier/role/model/skills）。', obj({}), ['L0'],
    (_args, _exec, sessionId) => ({ agents: agentsOf(sessionId).map(a => ({ id: a.id, name: a.name, displayName: a.displayName, role: a.role, tier: a.tier, kind: a.kind, model: a.model, skills: a.skills })) }), ['L0'], { write: false });

  tool('piline_agent_get', '读取单个 Agent。', obj({ agentId: str('agentId') }, ['agentId']), ['L0'],
    (args, _exec, sessionId) => ({ agent: agentsOf(sessionId).find(a => a.id === args.agentId || a.name === args.agentId || a.sourceId === args.agentId) || null }), ['L0'], { write: false });

  tool('piline_agent_create', '新建 Agent（kind agent/human；tier L1|L2|both|human）。', obj({
    name: str('名称'), displayName: str('显示名'), role: str('角色说明'), tier: str('L1|L2|both|human'),
    model: str('模型'), basePrompt: str('基础提示词'), avatarColor: str('头像色'), avatarSeed: str('头像 seed'),
    skills: { type: 'array', items: { type: 'string' }, description: 'skill keys' },
  }, ['name']), ['L0'], (args, _exec, sessionId) => ({ agents: act(sessionId, 'agent.create', args).agents }));

  tool('piline_agent_update', '编辑 Agent（shared: 克隆只读）。L1 档位守卫：默认 L1/被 Task 持有的 agent 不能降为纯 L2。', obj({
    agentId: str('agentId'), name: str('名称'), displayName: str('显示名'), role: str('角色'), tier: str('tier'),
    model: str('模型'), basePrompt: str('提示词'), avatarColor: str('头像色'), avatarSeed: str('seed'),
    skills: { type: 'array', items: { type: 'string' } },
  }, ['agentId']), ['L0'], (args, _exec, sessionId) => ({ agents: act(sessionId, 'agent.save', args).agents }));

  tool('piline_agent_delete', '软删 Agent（deleted_at）；被工作流/Task 引用时拒绝。必须带 confirm:true（先向用户确认）。', obj({
    agentId: str('agentId'), confirm: { type: 'boolean', description: '用户确认后置 true' },
  }, ['agentId']), ['L0'], (args, _exec, sessionId) => {
    if (!args.confirm) return { confirmationNeeded: true, message: `将软删 Agent ${args.agentId}；请向用户确认后带 confirm:true 重试。` };
    service.ensure(sessionId);
    const a = service.db.prepare('SELECT * FROM agents WHERE id=? AND deleted_at IS NULL').get(String(args.agentId));
    if (!a) throw new PilineError('agent/not-found', 'Agent not found.', 404);
    const refs = service.db.prepare('SELECT (SELECT count(*) FROM graph_versions WHERE default_l1_agent_id=?)+(SELECT count(*) FROM tasks WHERE l1_agent_id=?)+(SELECT count(*) FROM node_assignments WHERE agent_id=?) n').get(a.id, a.id, a.id).n;
    if (refs) throw new PilineError('agent/in-use', `被 ${refs} 处引用（版本默认 L1/Task/节点指派），禁止删除。`, 409);
    service.db.prepare("UPDATE agents SET deleted_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(a.id);
    return { deleted: a.id };
  });

  tool('piline_agent_validate', '校验 Agent 档位/角色/skills 完整性。', obj({ agentId: str('agentId') }, ['agentId']), ['L0'],
    (args, _exec, sessionId) => {
      const a = agentsOf(sessionId).find(x => x.id === args.agentId || x.name === args.agentId) || null;
      if (!a) throw new PilineError('agent/not-found', 'Agent not found.', 404);
      const issues = [];
      if (!a.name) issues.push('name missing');
      if (a.kind === 'agent' && !['L1', 'L2', 'both'].includes(a.tier)) issues.push(`invalid tier ${a.tier}`);
      if (a.kind === 'human' && a.tier !== 'human') issues.push('human agent must have tier human');
      if (a.tier === 'L1' && !a.basePrompt) issues.push('L1 agent without base prompt');
      return { agentId: a.id, ok: issues.length === 0, issues };
    }, ['L0'], { write: false });

  const actionCards = ctx.get?.('actionCards') || null;
  if (actionCards && typeof actionCards.register === 'function') {
    try {
      const details = {
        safeParse(value) {
          const ok = value && typeof value === 'object'
            && typeof value.taskId === 'string' && typeof value.nodeId === 'string'
            && (!value.options || Array.isArray(value.options));
          return ok ? { success: true, data: value } : { success: false, error: new Error('invalid piline_gate details') };
        },
      };
      track(actionCards.register({
        action: 'piline_gate',
        details,
        verbs: { approve: { writes: true }, rework: { writes: true }, abort: { writes: true } },
        openPhases: ['pending'],
        statusGuidance: 'PiLine 人工闸门已按用户选择写回；下一步由引擎 dispatch 推进。',
        statusFields: ['verdict', 'taskId', 'nodeId'],
        async act(agent, proposal, verb) {
          const d = proposal?.details || {};
          if (!['approve', 'rework', 'abort'].includes(verb)) return { status: 'refused', reason: 'unavailable' };
          try {
            service.ensure(agent?.id ? String(agent.id) : undefined);
            service.applyHumanGate({ taskId: d.taskId, nodeId: d.nodeId, verdict: verb, note: `Action Card ${verb}` });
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
      }));
    } catch (error) {
      console.warn('[piline] actionCards register skipped:', error?.message || error);
    }
  }

  return () => {
    try { dispatcher.stop(); } catch {}
    for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
    service.dispatcher = null;
  };
}