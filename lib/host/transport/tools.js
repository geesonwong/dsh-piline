import { PilineError } from "../core/errors.js";
import { PILINE_SKILLS } from "../skills.js";
import { createDispatcher } from "../dispatch.js";
import { COMMAND_DEFS } from "./commands.js";
const output = { schema: { type: "object" }, render: (_a, v) => [{ type: "text", text: JSON.stringify(v ?? {}) }] };
const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const str = (description, extra = {}) => ({ type: "string", description, ...extra });
const int = (description) => ({ type: "integer", description });
const bool = (description) => ({ type: "boolean", description });
const strArr = (description) => ({ type: "array", items: { type: "string" }, description });
const scopeArg = (what, prefix, detail) => str(
  `作用域：workspace＝本工作区（默认，省略即此）；global＝全局共享${what}（跨工作区；id 接受 ${prefix}<id> 或裸 id）。${detail}`,
  { enum: ["workspace", "global"] }
);
const ownedSkillsArg = (description) => ({
  type: "array",
  description,
  items: {
    type: "object",
    additionalProperties: false,
    required: ["name", "files"],
    properties: {
      name: str("技能名（目录名以 SKILL.md 文件头的 name 为准）"),
      files: { type: "object", description: "相对路径 → 文本内容；必须含 SKILL.md", additionalProperties: { type: "string" } }
    }
  }
});
const restArgs = (args) => {
  const { scope: _s, ...rest } = args || {};
  return rest;
};
function buildDiagnostics(service, sessionId = null) {
  const sub = service.runtime?.subagents;
  const outAny = {
    commands: [...service.registrations.commands],
    skills: [...service.registrations.skills],
    tools: [...service.registrations.tools],
    registeredAt: service.registrations.registeredAt,
    promptSection: { ...service.promptSectionDiag }
  };
  outAny.runtime = {
    hasSubagents: !!sub,
    hasAgents: !!service.runtime?.agents,
    continuableProvider: service.runtime?.continuableProvider || null,
    providers: sub?.listProviders ? sub.listProviders() : null
  };
  if (service.commandsInstanceInfo) outAny.commandsInstanceInfo = service.commandsInstanceInfo;
  if (sessionId) {
    const reg = service.commandRegistry;
    let agent = null;
    try {
      agent = service.runtime?.agents?.get?.(String(sessionId)) || null;
    } catch {
      agent = null;
    }
    if (!reg?.list) outAny.commandsForSession = { error: "commands registry not captured by the plugin" };
    else if (!agent) outAny.commandsForSession = { error: `no agent resolved for session ${sessionId} (runtime.agents unavailable or unknown session)` };
    else {
      try {
        outAny.commandsForSession = { sessionId: String(sessionId), agentId: agent?.id != null ? String(agent.id) : null, commands: (reg.list(agent) || []).map((r) => r?.name ?? r?.descriptor?.name).filter(Boolean) };
      } catch (e) {
        outAny.commandsForSession = { error: String(e?.message || e) };
      }
    }
  }
  return outAny;
}
function registerAutomation(ctx, service) {
  const disposers = [];
  const track = (fn) => {
    if (typeof fn === "function") disposers.push(fn);
    return fn;
  };
  const warned = /* @__PURE__ */ new Set();
  const warnOnce = (msg) => {
    if (!warned.has(msg)) {
      warned.add(msg);
      console.warn(msg);
    }
  };
  const withService = (name, cb, { optional = false } = {}) => {
    if (typeof ctx.inject === "function") {
      ctx.inject([name], (scope) => cb(scope[name], scope));
      return;
    }
    const svc = ctx.get?.(name) || ctx[name] || null;
    if (svc && typeof svc.register === "function") {
      cb(svc, null);
      return;
    }
    if (!optional) warnOnce(`[piline] ${name} service unavailable; piline ${name} registrations skipped (routes/hooks/dispatch still active)`);
  };
  const safeGet = (name) => {
    try {
      return ctx[name] !== void 0 ? ctx[name] : ctx.get ? ctx.get(name) : void 0;
    } catch {
      return void 0;
    }
  };
  service.attachRuntime({ subagents: safeGet("subagents") || null, agents: safeGet("agents") || null, userQuestions: safeGet("userQuestions") || null, continuableProvider: void 0 });
  withService("skills", (skillsService, scope) => {
    const useScopeEffect = scope && typeof scope.effect === "function";
    for (const def of PILINE_SKILLS) {
      try {
        const reg = () => skillsService.register({
          name: def.name,
          description: def.description,
          whenToUse: def.whenToUse,
          source: "runtime",
          content: def.content,
          invocation: { modelInvocable: true, userInvocable: true }
        });
        track(useScopeEffect ? scope.effect(reg, `piline: skill ${def.name}`) : reg());
        service.recordRegistration("skills", def.name);
      } catch (e) {
        console.warn(`[piline] skill ${def.name} registration failed: ${e?.message || e}`);
      }
    }
  });
  withService("commands", (injectedCommands, scope) => {
    const rootCtx = ctx.root || null;
    const rootCommands = rootCtx?.get?.("commands") || null;
    const commandsService = rootCommands?.register ? rootCommands : injectedCommands;
    service.commandRegistry = commandsService;
    service.commandsInstanceInfo = { hasRootCtx: !!rootCtx, usedRootInstance: !!(rootCommands && commandsService === rootCommands), sameInstanceAsInjected: commandsService === injectedCommands };
    const useCtxEffect = typeof ctx.effect === "function";
    const useScopeEffect = !useCtxEffect && scope && typeof scope.effect === "function";
    for (const def of COMMAND_DEFS) {
      try {
        const reg = () => commandsService.register({
          name: def.name,
          description: def.description,
          handler: (inv) => service.pilineCommand(def.name, inv.agent, inv.rawInput, inv.signal)
        });
        track(useCtxEffect ? ctx.effect(reg, `piline: command ${def.name}`) : useScopeEffect ? scope.effect(reg, `piline: command ${def.name}`) : reg());
        service.recordRegistration("commands", def.name);
      } catch (e) {
        console.warn(`[piline] command ${def.name} registration failed: ${e?.message || e}`);
      }
    }
  });
  const on = (ev, fn) => {
    try {
      track(ctx.on?.(ev, fn));
    } catch {
    }
  };
  on("subagent/provider-added", (p) => {
    if (p?.prepareContinuable && service.runtime) service.runtime.continuableProvider = p.name;
  });
  on("subagent/start", (info) => {
    try {
      service.onSubagentStart(info);
    } catch {
    }
  });
  on("subagent/end", (info) => {
    try {
      service.onSubagentEnd(info);
    } catch {
    }
  });
  on("agent/status", (payload) => {
    try {
      service.onAgentStatus(payload);
    } catch {
    }
  });
  on("tools/result", (exec, result) => {
    try {
      if (!String(exec?.name || "").startsWith("piline_") || service.auditSeen.has(exec.callId)) return;
      service.auditWrite(exec?.agent?.id ? String(exec.agent.id) : void 0, exec.name, exec.arguments, !result?.isError, result?.error?.message || "", exec.callId);
    } catch {
    }
  });
  const dispatcher = createDispatcher(service);
  service.dispatcher = dispatcher;
  dispatcher.start();
  const registerTools = (toolsService) => {
    if (!toolsService?.register) return;
    const visibleFor = (...roles) => (context) => {
      try {
        return roles.includes(service.roleOf(context.agent.id).role);
      } catch {
        return false;
      }
    };
    const tool = (name, description, parameters, roles, handler, write = true) => {
      try {
        const dispose = toolsService.register({
          name,
          description,
          parameters,
          output,
          async execute(args, exec) {
            const sid = exec?.agent?.id ? String(exec.agent.id) : void 0;
            try {
              if (roles.includes("L0")) {
                let role = "L0";
                try {
                  role = service.roleOf(sid).role;
                } catch {
                }
                if (!roles.includes(role)) throw new PilineError("actor/role", `此工具仅限 ${roles.join("/")} 会话使用；当前角色 ${role}。`, 403);
              }
              const val = await handler(args || {}, exec, sid);
              service.auditWrite(sid, name, args, true, "", exec?.callId);
              if (write) service.noteChange();
              return val;
            } catch (error) {
              service.auditWrite(sid, name, args, false, error?.message || String(error), exec?.callId);
              throw error;
            }
          }
        }, { when: roles.includes("L0") ? void 0 : visibleFor(...roles), write });
        track(dispose);
        service.recordRegistration("tools", name);
      } catch (e) {
        console.warn(`[piline] tool ${name} registration failed: ${e?.message || e}`);
      }
    };
    const wfScope = (detail) => scopeArg("工作流", "shared:graph:", detail);
    const agScope = (detail) => scopeArg("Agent", "shared:agent:", detail);
    const scoped = (storeFn, method, strip = true) => (a, _e, s) => service[storeFn](a.scope, s)[method](strip ? restArgs(a) : void 0);
    const specs = [
      [
        "piline_run",
        "PiLine 一键启动：创建 Task（需 title+description）、启动流程，并从当前会话派生可继续的 L1 subagent 并绑定 task_id+session_id+role=L1。返回 taskId 与 L1 sessionId。",
        obj({ graphId: str("本工作区的工作流 graphId（全局工作流是模板，不能直接建任务：请先在面板复制到工作区）"), title: str("任务标题"), description: str("任务描述（必填）"), priority: int("优先级 P0..P4 -> 0..4，默认 2"), cycle: str("Cycle 名称快照，可选"), module: str("模块名称（任务表按模块展示，可选，≤100 字）"), taskId: str("改为重启已有 Task 时提供") }, ["title", "description"]),
        ["L0"],
        (a, e) => service.runTask(a, e?.agent || null, e?.signal)
      ],
      [
        "piline_task_list",
        "列出本工作区 Task（按状态/cycle 过滤），含 priority/cycle/revision/tempDir 摘要。",
        obj({ status: str("按状态过滤：todo|running|blocked|done|terminated"), cycle: str("按 Cycle 名称过滤") }),
        ["L0", "L1"],
        (a, _e, s) => {
          let tasks = service.state(s).tasks;
          if (a.status) tasks = tasks.filter((t) => t.status === a.status);
          if (a.cycle) tasks = tasks.filter((t) => (t.cycle || "").includes(a.cycle));
          return { tasks: tasks.map((t) => ({ id: t.id, displayId: t.displayId, title: t.title, status: t.status, priority: t.priority, cycle: t.cycle, module: t.module, revision: t.revision, graphName: t.graphName })) };
        },
        false
      ],
      [
        "piline_agent_tree",
        "读取当前工作区 Agent 树（L0→L1→L2 全树，含 sessionId/name/role/parentSessionId/taskId/nodeId/status）。",
        obj({}),
        ["L0", "L1"],
        (_a, _e, s) => ({ agentTree: service.state(s).agentTree }),
        false
      ],
      [
        "piline_pause",
        "暂停 Task（状态 blocked/paused；只能由 Node 动作恢复推进语义，本工具只停推进）。",
        obj({ taskId: str("Task id") }, ["taskId"]),
        ["L0"],
        (a) => ({ state: service.pauseTask(a).tasks })
      ],
      [
        "piline_resume",
        "恢复已暂停的 Task。",
        obj({ taskId: str("Task id") }, ["taskId"]),
        ["L0"],
        (a) => ({ state: service.resumeTask(a).tasks })
      ],
      [
        "piline_stop",
        "终止 Task（终态，撤销 pending dispatch，通知全部运行中实例收尾；不可逆）。",
        obj({ taskId: str("Task id") }, ["taskId"]),
        ["L0"],
        (a, e) => ({ state: service.terminateTask({ taskId: a.taskId, actorSession: e?.agent?.id || null, actorKind: "agent" }).tasks })
      ],
      [
        "piline_task_archive",
        "归档 Task（软删：archived_at 置位，不物理删除；须先向用户确认）。",
        obj({ taskId: str("Task id") }, ["taskId"]),
        ["L0"],
        (a) => ({ state: service.archiveTaskUI(a).tasks })
      ],
      // L1 / L2 task & node tools
      [
        "piline_task_get",
        "读取自己绑定的 Task：字段、当前 Node、ready/blocked、最近证据与 revision。不返回整库。",
        obj({ nodeId: str("可选：只看某个 Node") }),
        ["L1", "L2"],
        (a, _e, s) => service.getTaskForAgent(s, a),
        false
      ],
      [
        "piline_task_update",
        "修改 Task 内容字段（title/description/priority/cycle/module）；带 baseRevision 乐观锁。status/outcome 等不可改。",
        obj({ title: str("新标题"), description: str("新描述"), priority: int("P0..P4 -> 0..4"), cycle: str("Cycle 名称快照"), module: str("模块名称（≤100 字；空串＝未归属模块）"), baseRevision: int("当前已知的 revision；不匹配则拒绝") }),
        ["L1", "L2"],
        (a, _e, s) => service.updateTaskFields(s, a)
      ],
      [
        "piline_task_dir",
        "返回本 Task 的临时目录绝对路径（创建/校验目录）与协作提示词。所有文件协作必须在该目录内。",
        obj({}),
        ["L1", "L2"],
        (_a, _e, s) => service.taskDirFor(s)
      ],
      [
        "piline_node_claim",
        "领取 Node 租约（防止两个 Agent 同时做一个 Node）；返回租约与下一步。human Node 拒绝。",
        obj({ nodeId: str("Node id"), leaseMs: int("租约时长毫秒，默认 30 分钟") }, ["nodeId"]),
        ["L1", "L2"],
        (a, _e, s) => service.claimNode(s, a)
      ],
      [
        "piline_node_complete",
        "完成或打回 Node。pass（默认）＝完成，必带 evidence，引擎自动推进下一节点；reject＝返工，必带 reason 与 targetNodeKey（工作流里画了 rework 边的目标节点），超限会把 Task 置 blocked 并通知 L0。human Node 一律拒绝。",
        obj({ nodeId: str("Node id"), evidence: str("证据：结论+路径/读数"), verdict: str("可选：pass | reject（默认 pass）"), reason: str("reject 必填：打回理由"), targetNodeKey: str("reject 必填：rework 边指向的目标节点 key") }, ["nodeId", "evidence"]),
        ["L1", "L2"],
        (a, _e, s) => service.completeNode(s, a)
      ],
      [
        "piline_node_block",
        "标记 Node 为 external/failed 阻塞并通知 L1；human 闸门不允许 Agent 代做。",
        obj({ nodeId: str("Node id"), reason: str("external | failed"), note: str("补充说明") }, ["nodeId", "reason"]),
        ["L1", "L2"],
        (a, _e, s) => service.blockNode(s, a)
      ],
      [
        "piline_node_rework",
        "显式返工到目标 Node（仅 L1）；校验 rework 边与 max_iterations。",
        obj({ nodeId: str("要返工到的目标 Node id") }, ["nodeId"]),
        ["L1"],
        (a, _e, s) => ({ state: service.reworkNode(s, a).tasks })
      ],
      [
        "piline_consult",
        "向另一个环节的 Agent 发起询问（同 Task 内）：只给 targetNodeKey，引擎按该节点最近一次已完成尝试的执行实例路由。发起即返回 {messageId,status}，不阻塞、不改环节状态；答案以 consult.answered 消息推送，可用 piline_consult_get 查看。",
        obj({ targetNodeKey: str("目标节点的 key（工作流里的节点 key，须属于本 Task）"), question: str("问题正文"), note: str("补充说明，可选") }, ["targetNodeKey", "question"]),
        ["L1", "L2"],
        (a, _e, s) => service.consult(s, a)
      ],
      [
        "piline_consult_reply",
        "回复收到的询问（只有被路由到的会话，或绑定在目标节点上的 Agent 能回复）；幂等，已回复再回返回冲突。回复会以 consult.answered 推送给提问方。",
        obj({ messageId: str("收到的询问 messageId"), reply: str("回复正文（必填）") }, ["messageId", "reply"]),
        ["L1", "L2"],
        (a, _e, s) => service.consultReply(s, a)
      ],
      [
        "piline_consult_get",
        "读取本会话发起或收到的询问及回复状态（messageId 可选；不给则返回全部）。只读、不发消息、不等待。",
        obj({ messageId: str("可选：只查这一条") }),
        ["L1", "L2"],
        (a, _e, s) => service.consultGet(s, a),
        false
      ],
      [
        "piline_note",
        "任务笔记（Task Note）读写：同一 Task 内各环节 Agent 共享的单层字符串字典。action=get/set/delete。",
        obj({ action: str("get | set | delete，默认 get"), patch: { type: "object", description: 'set 用：{ "goal": "…", "obsoleteKey": null }' }, keys: strArr("delete 用：要删除的键名列表") }),
        ["L1", "L2"],
        (a, _e, s) => service.agentNote(s, a)
      ],
      [
        "piline_artifact_put",
        "写入 Task 公共资料/证据（task_artifacts）。",
        obj({ kind: str("类型：evidence|note|file-index…"), title: str("标题"), value: str("内容"), nodeId: str("可选关联 Node") }, ["value"]),
        ["L1", "L2"],
        (a, _e, s) => service.putArtifact(s, a)
      ],
      [
        "piline_artifact_list",
        "列出 Task 公共资料/证据。",
        obj({ limit: int("条数上限，默认 50") }),
        ["L1", "L2"],
        (a, _e, s) => ({ artifacts: service.listArtifacts(s, a) }),
        false
      ],
      [
        "piline_agent_bind",
        "（仅 L1）把派生出的 L2 child session 绑定到本 Task（可带 nodeId/agentId）。返回 l2Prompt；若该 L2 的 Node 已 ready，会自动补发 node.ready dispatch。",
        obj({ childSessionId: str("L1 自己派生出的 child session id"), nodeId: str("可选：绑定的 Node"), agentId: str("可选：工作区 Agent 的 id、name 或显示名") }, ["childSessionId"]),
        ["L1"],
        (a, e, s) => service.bindL2(s, a, e?.agent || null)
      ],
      [
        "piline_human_card",
        "（仅 L1）向发起会话推送 PiLine 自定义人工闸门卡；用户点通过/打回/终止后由 Host 应用。human Node 专用。",
        obj({ nodeId: str("人工 Node id"), title: str("卡片标题"), brief: str("卡片说明") }, ["nodeId"]),
        ["L1"],
        (a, e, s) => service.sendHumanCard(s, a, e)
      ],
      [
        "piline_ask_user",
        "向用户发起提问（单选/多选/纯文字）。问题写入待决策收件箱（24h 超时），并立即通过聊天向用户提问；一次问多题用 questions（最多 5 题），只问一题用 question。",
        obj({
          question: str("问题（只问一题时用）"),
          options: strArr("选项列表；为空＝纯文字回答"),
          multi: bool("允许多选，默认 false"),
          note: str("补充说明（背景）"),
          header: str("提问卡的标题，默认「PiLine 提问」"),
          questions: { type: "array", description: "一次问多题（最多 5 题）时用；只问一题请用 question", items: { type: "object", required: ["question"], properties: {
            question: str("问题"),
            multi: bool("允许多选"),
            note: str("这一题的背景说明"),
            options: { type: "array", description: "选项；为空＝纯文字回答", items: { type: "object", required: ["label"], properties: { label: str("选项"), description: str("这个选项的后果，一句话") } } }
          } } }
        }),
        ["L1", "L2"],
        (a, e, s) => service.askUser(s, a, e)
      ],
      [
        "piline_notify_user",
        "告知式消息（info/warn）：写给用户，立即返回；不等回复、不产生 dispatch、不改状态。任务详情动态区可见。",
        obj({ title: str("标题"), body: str("正文"), level: str("info | warn，默认 info") }, ["title"]),
        ["L1", "L2"],
        (a, _e, s) => service.notifyUser(s, a)
      ],
      [
        "piline_human_gate",
        "（仅 L1）人工闸门，human 与 collab 节点通用：默认向用户展示「通过/打回/终止」三选一；用户已在对话里明确表态时，直接传 verdict 记录人话，不再弹卡。",
        obj({ nodeId: str("人工／人机协作 Node id"), question: str("展示给用户的问题"), verdict: str("可选：用户已明确表态时直接应用 approve|rework|abort", { enum: ["approve", "rework", "abort"] }) }, ["nodeId"]),
        ["L1"],
        (a, e, s) => service.runHumanGate(s, a, e)
      ],
      // L0 dual-scope Workflow CRUD
      [
        "piline_workflow_list",
        "列出工作流（含最新版本号、状态、节点数）。scope=global 列全局共享工作流。",
        obj({ scope: wfScope("全局列表只报摘要，详情用 piline_workflow_get。") }),
        ["L0"],
        scoped("graphStore", "list", false),
        false
      ],
      [
        "piline_workflow_get",
        "读取工作流详情：节点、边、指派。scope=global 读全局共享工作流。",
        obj({ graphId: str("graphId"), scope: wfScope("也可传工作流 key。") }, ["graphId"]),
        ["L0"],
        scoped("graphStore", "get"),
        false
      ],
      [
        "piline_workflow_create",
        "新建工作流草稿（Start+End）。scope=global 建全局共享工作流。",
        obj({ name: str("名称"), description: str("描述"), scope: wfScope("全局草稿同样从 Start+End 起。") }, ["name"]),
        ["L0"],
        scoped("graphStore", "create")
      ],
      [
        "piline_workflow_update",
        "保存草稿节点/边/指派（published 版本不可变，先 newDraft）。按 key 差量更新保留已有节点 id 与未传的 ownedSkills；可传 expectedDraftRevision 做乐观锁。scope=global 改全局共享草稿。",
        obj({
          versionId: str("版本 id"),
          name: str("可选：改工作流名"),
          defaultL1AgentId: str("可选：默认 L1 agent"),
          expectedDraftRevision: int("可选：乐观锁草稿版本号"),
          nodes: { type: "array", description: "节点数组", items: { type: "object", required: ["key"], properties: {
            key: str("节点键"),
            name: str("名称"),
            nodeRole: str("start|normal|end"),
            kind: str("节点类型"),
            x: { type: "number", description: "横坐标" },
            y: { type: "number", description: "纵坐标" },
            prompt: str("环节提示词"),
            outcome: str("结果键"),
            configJson: str("节点配置（JSON 字符串）"),
            skills: strArr("技能名"),
            models: strArr("模型"),
            ownedSkills: ownedSkillsArg("节点自己的归属技能"),
            assigneeKind: str("agent|human|l1_owner"),
            agentId: str("指派的 Agent")
          } } },
          edges: { type: "array", description: "边数组", items: { type: "object", required: ["fromKey", "toKey"], properties: {
            fromKey: str("起点节点键"),
            toKey: str("终点节点键"),
            kind: str("边类型，默认 flow，返工边为 rework"),
            guardJson: str("返工边的触发条件"),
            maxIterations: int("返工边最大次数"),
            label: str("边标签")
          } } },
          scope: wfScope("全局草稿的默认 L1 必须是全局共享 Agent 的 id。")
        }, ["versionId"]),
        ["L0"],
        scoped("graphStore", "update")
      ],
      [
        "piline_workflow_draft",
        "为已发布工作流开新草稿（发布版本不可变，改图前先开草稿）。scope=global 作用于全局共享工作流。",
        obj({ graphId: str("graphId"), scope: wfScope("全局共享工作流同样适用。") }, ["graphId"]),
        ["L0"],
        scoped("graphStore", "draft")
      ],
      [
        "piline_workflow_publish",
        "发布版本（校验 Start/End、连通性）。发布后不可变。scope=global 发布全局共享版本。",
        obj({ versionId: str("版本 id"), scope: wfScope("全局发布后同样不可变。") }, ["versionId"]),
        ["L0"],
        scoped("graphStore", "publish")
      ],
      [
        "piline_workflow_validate",
        "发布预检：连通性、Start/End、指派、默认 L1；不落任何写。scope=global 预检全局共享版本。",
        obj({ versionId: str("版本 id"), scope: wfScope("只做校验，不落写。") }, ["versionId"]),
        ["L0"],
        scoped("graphStore", "validate"),
        false
      ],
      [
        "piline_workflow_delete",
        "归档工作流（软删，永不硬删）；必须带 confirm:true。scope=global 归档全局共享工作流。",
        obj({ graphId: str("graphId"), confirm: bool("用户确认后置 true"), scope: wfScope("全局图不挂工作区任务，被引用数恒为 0。") }, ["graphId"]),
        ["L0"],
        scoped("graphStore", "archive")
      ],
      [
        "piline_workflow_clone",
        "克隆工作流为可编辑副本（export/import 通道）。scope=global 在同一作用域内克隆。",
        obj({ graphId: str("graphId"), scope: wfScope("副本落在同一作用域内。") }, ["graphId"]),
        ["L0"],
        scoped("graphStore", "clone")
      ],
      [
        "piline_workflow_import",
        "导入 piline.workflow JSON。scope=global 导入为全局共享工作流。",
        obj({ workflow: { type: "object", description: "piline.workflow 文件内容" }, scope: wfScope("导入目标作用域。") }, ["workflow"]),
        ["L0"],
        scoped("graphStore", "import")
      ],
      [
        "piline_workflow_export",
        "导出 piline.workflow JSON（自包含，无内部 id）。scope=global 导出全局共享工作流。",
        obj({ graphId: str("graphId"), scope: wfScope("导出的 sourceScope 标出作用域。") }, ["graphId"]),
        ["L0"],
        scoped("graphStore", "export"),
        false
      ],
      [
        "piline_workflow_instantiate",
        "把全局工作流模板（最新已发布版本）整套复制到当前工作区：生成可编辑草稿、复制被指派 Agent、归属技能落盘 .agents/skills/。",
        obj({ graphId: str("全局工作流模板的 graphId（接受 shared:graph:<id>）") }, ["graphId"]),
        ["L0"],
        (a, _e, s) => service.instantiateWorkflow(a.graphId, s)
      ],
      [
        "piline_agent_instantiate",
        "把单个全局 Agent 模板复制到当前工作区，并把它的归属技能写到项目根 .agents/skills/<name>/。",
        obj({ agentId: str("全局 Agent 模板的 id（接受 shared:agent:<id>）") }, ["agentId"]),
        ["L0"],
        (a, _e, s) => service.instantiateAgent(a.agentId, s)
      ],
      // L0 dual-scope Agent CRUD
      [
        "piline_agent_list",
        "列出 Agent（含 role/model/models/skills）。scope=global 列全局共享 Agent。",
        obj({ scope: agScope("工作区列表含 shared:agent:* 只读投影。") }),
        ["L0"],
        scoped("agentStore", "list", false),
        false
      ],
      [
        "piline_agent_get",
        "读取单个 Agent。scope=global 读全局共享 Agent。",
        obj({ agentId: str("agentId"), scope: agScope("也可传 agent name。") }, ["agentId"]),
        ["L0"],
        scoped("agentStore", "get"),
        false
      ],
      [
        "piline_agent_create",
        "新建 Agent（kind agent/human）。scope=global 新建全局共享 Agent。",
        obj({ name: str("名称"), displayName: str("显示名"), role: str("角色说明"), kind: str("agent|human"), model: str("模型"), models: strArr("模型列表（首个为默认）"), basePrompt: str("基础提示词"), avatarColor: str("头像色"), avatarSeed: str("头像 seed"), skills: strArr("skill keys"), ownedSkills: ownedSkillsArg("归属技能"), scope: agScope("全局 Agent 跨工作区共享。") }, ["name"]),
        ["L0"],
        scoped("agentStore", "create")
      ],
      [
        "piline_agent_update",
        "编辑 Agent（shared: 克隆只读）。scope=global 改全局共享 Agent。",
        obj({ agentId: str("agentId"), name: str("名称"), displayName: str("显示名"), role: str("角色"), model: str("模型"), models: strArr("模型列表（首个为默认）"), basePrompt: str("提示词"), avatarColor: str("头像色"), avatarSeed: str("seed"), skills: strArr("skill keys"), ownedSkills: ownedSkillsArg("归属技能"), scope: agScope("工作区语义下全局 Agent 只读。") }, ["agentId"]),
        ["L0"],
        scoped("agentStore", "update")
      ],
      [
        "piline_agent_delete",
        "软删 Agent（deleted_at）；被工作流/Task/节点/实例引用时拒绝。必须带 confirm:true。scope=global 软删全局共享 Agent。",
        obj({ agentId: str("agentId"), confirm: bool("用户确认后置 true"), scope: agScope("全局引用数为共享图版本默认 L1／节点指派。") }, ["agentId"]),
        ["L0"],
        scoped("agentStore", "remove")
      ],
      [
        "piline_agent_validate",
        "校验 Agent 名称/类型完整性。scope=global 校验全局共享 Agent。",
        obj({ agentId: str("agentId"), scope: agScope("只读校验。") }, ["agentId"]),
        ["L0"],
        scoped("agentStore", "validate"),
        false
      ],
      // L0 workspace skills & project prompt
      [
        "piline_skill_save",
        "保存一个工作区归属技能到项目 .agents/skills/<name>/（原子写，同名覆盖）。与系统技能/协议技能同名一律拒绝。",
        obj({ name: str("目录名（以 SKILL.md 文件头的 name 为准，可省略）"), files: { type: "object", description: "相对路径 → 文本内容；必须含 SKILL.md", additionalProperties: { type: "string" } } }, ["files"]),
        ["L0"],
        (a, _e, s) => service.saveWorkspaceSkill(a, s)
      ],
      [
        "piline_skill_delete",
        "删除一个工作区归属技能目录；仍被本工作区的 Agent 或工作流节点引用时拒绝并列出引用来源。",
        obj({ name: str("技能名（SKILL.md 文件头的 name）") }, ["name"]),
        ["L0"],
        (a, _e, s) => service.deleteWorkspaceSkill(a, s)
      ],
      [
        "piline_workspace_prompt_get",
        "读取本项目提示词（工作区级宪法文档，运行时三层提示词的第一层）。未配置返回空串。只读。",
        obj({}),
        ["L0"],
        (_a, _e, s) => {
          service.ensure(s);
          return { projectPrompt: service.projectPrompt() };
        },
        false
      ],
      [
        "piline_workspace_prompt_update",
        "写入/清除本项目提示词（三层提示词的第一层；空串＝清除）。必须先向用户展示并确认再调用。",
        obj({ prompt: str("项目提示词原文；空串＝清除") }, ["prompt"]),
        ["L0"],
        (a, _e, s) => {
          const st = service.action({ sessionId: s, type: "workspace.prompt.save", payload: { prompt: a.prompt } });
          return { projectPrompt: st.workspaceSettings?.projectPrompt ?? "", projectPromptChars: st.workspaceSettings?.projectPromptChars ?? 0 };
        }
      ]
    ];
    for (const [name, desc, params, roles, handler, write = true] of specs) {
      tool(name, desc, params, roles, handler, write);
    }
  };
  withService("tools", (svc) => registerTools(svc));
  withService("actionCards", (actionCards, scope) => {
    if (!actionCards?.register) return;
    try {
      const reg = () => actionCards.register({
        action: "piline_gate",
        details: {
          safeParse(v) {
            const ok = v && typeof v === "object" && typeof v.taskId === "string" && typeof v.nodeId === "string" && (!v.options || Array.isArray(v.options));
            return ok ? { success: true, data: v } : { success: false, error: new Error("invalid piline_gate details") };
          }
        },
        verbs: { approve: { writes: true }, rework: { writes: true }, abort: { writes: true } },
        openPhases: ["pending"],
        statusGuidance: "PiLine 人工闸门已按用户选择写回；下一步由引擎 dispatch 推进。",
        statusFields: ["verdict", "taskId", "nodeId"],
        async act(agent, proposal, verb, payload) {
          const d = proposal?.details || {};
          if (!["approve", "rework", "abort"].includes(verb)) return { status: "refused", reason: "unavailable" };
          try {
            const wctx = service.resolveContext(agent?.id ? String(agent.id) : void 0);
            const targetNodeId = payload && typeof payload.targetNodeId === "string" ? payload.targetNodeId : void 0;
            service.applyHumanGate({ taskId: d.taskId, nodeId: d.nodeId, verdict: verb, note: `Action Card ${verb}`, targetNodeId }, wctx);
            const decision = { cardId: proposal.cardId, action: "piline_gate", phase: "decided", data: { verdict: verb, taskId: d.taskId, nodeId: d.nodeId } };
            actionCards.record(agent, decision);
            service.noteChange();
            return { status: "settled", decision };
          } catch (e) {
            return { status: "refused", reason: String(e?.message || e).slice(0, 300) };
          }
        }
      });
      track(scope?.effect ? scope.effect(reg, "piline: actionCard piline_gate") : reg());
    } catch (e) {
      console.warn("[piline] actionCards register skipped:", e?.message || e);
    }
  }, { optional: true });
  return () => {
    try {
      dispatcher.stop();
    } catch {
    }
    for (const dispose of disposers.reverse()) {
      try {
        dispose();
      } catch {
      }
    }
    service.dispatcher = null;
  };
}
export {
  buildDiagnostics,
  registerAutomation
};
