import { PilineError } from "./core/errors.js";
import { PILINE_SKILLS } from "./skills.js";
import { createDispatcher } from "./dispatch.js";
const OUT = { type: "object" };
const render = (_args, value) => [{ type: "text", text: JSON.stringify(value ?? {}) }];
const output = { schema: OUT, render };
const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const str = (description, extra = {}) => ({ type: "string", description, ...extra });
const ownedSkillsArg = (description) => ({
  type: "array",
  description,
  items: {
    type: "object",
    additionalProperties: false,
    required: ["name", "files"],
    properties: {
      name: { type: "string", description: "\u6280\u80FD\u540D\uFF08\u76EE\u5F55\u540D\u4EE5 SKILL.md \u6587\u4EF6\u5934\u7684 name \u4E3A\u51C6\uFF09" },
      files: { type: "object", description: "\u76F8\u5BF9\u8DEF\u5F84 \u2192 \u6587\u672C\u5185\u5BB9\uFF1B\u5FC5\u987B\u542B SKILL.md", additionalProperties: { type: "string" } }
    }
  }
});
function registerAutomation(ctx, service) {
  const disposers = [];
  const track = (fn) => {
    if (typeof fn === "function") disposers.push(fn);
    return fn;
  };
  const warned = /* @__PURE__ */ new Set();
  const warnOnce = (message) => {
    if (!warned.has(message)) {
      warned.add(message);
      console.warn(message);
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
  service.attachRuntime({
    subagents: safeGet("subagents") || null,
    agents: safeGet("agents") || null,
    userQuestions: safeGet("userQuestions") || null,
    continuableProvider: void 0
  });
  withService("skills", (skillsService, scope) => {
    const useScopeEffect = scope && typeof scope.effect === "function";
    for (const def of PILINE_SKILLS) {
      try {
        const register = () => skillsService.register({
          name: def.name,
          description: def.description,
          whenToUse: def.whenToUse,
          source: "runtime",
          content: def.content,
          invocation: { modelInvocable: true, userInvocable: true }
        });
        const dispose = useScopeEffect ? scope.effect(register, `piline: skill ${def.name}`) : register();
        if (typeof dispose === "function") track(dispose);
        service.recordRegistration("skills", def.name);
      } catch (error) {
        console.warn(`[piline] skill ${def.name} registration failed: ${error?.message || error}`);
      }
    }
  });
  withService("commands", (injectedCommands, scope) => {
    const rootCtx = ctx.root || null;
    const rootCommands = rootCtx && typeof rootCtx.get === "function" ? rootCtx.get("commands") : null;
    const commandsService = rootCommands && typeof rootCommands.register === "function" ? rootCommands : injectedCommands;
    service.commandRegistry = commandsService;
    service.commandsInstanceInfo = {
      hasRootCtx: !!rootCtx,
      usedRootInstance: !!(rootCommands && commandsService === rootCommands),
      sameInstanceAsInjected: commandsService === injectedCommands
    };
    const commandDefs = [
      { name: "piline-run", description: "\u542F\u52A8 PiLine \u4EFB\u52A1\uFF1A/piline-run <\u5DE5\u4F5C\u6D41\u540D> <\u9700\u6C42\u4E00\u53E5\u8BDD>\uFF1B\u5148\u505A\u542F\u52A8\u524D\u6821\u9A8C" },
      { name: "piline-tasks", description: "PiLine\uFF1A\u5217\u51FA\u8FD0\u884C\u4E2D\u4E0E\u5F85\u4EBA\u5DE5\u51B3\u7B56\u7684\u4EFB\u52A1\u6E05\u5355" },
      { name: "piline-workflows", description: "PiLine\uFF1A\u5217\u51FA\u53EF\u7528\u5DE5\u4F5C\u6D41\u53CA\u5DF2\u53D1\u5E03\u7248\u672C\u53F7\uFF08\u590D\u5236\u540D\u5B57\u7ED9 /piline-run\uFF09" },
      { name: "piline-pause", description: "PiLine\uFF1A\u6682\u505C\u4EFB\u52A1\uFF0C\u53C2\u6570\u4E3A\u4EFB\u52A1\u7F16\u53F7\uFF08\u5982 T06\uFF09\u6216\u4EFB\u52A1 id" },
      { name: "piline-resume", description: "PiLine\uFF1A\u6062\u590D\u5DF2\u6682\u505C\u7684\u4EFB\u52A1\uFF0C\u53C2\u6570\u4E3A\u4EFB\u52A1\u7F16\u53F7\u6216\u4EFB\u52A1 id" },
      { name: "piline-stop", description: "PiLine\uFF1A\u7EC8\u6B62\u4EFB\u52A1\uFF08\u5371\u9669\uFF09\uFF1A\u7B2C\u4E00\u6B21\u6267\u884C\u4EC5\u8981\u6C42\u786E\u8BA4\uFF0C60 \u79D2\u5185\u518D\u6267\u884C\u624D\u7EC8\u6B62\uFF1B\u53C2\u6570\u4E3A\u4EFB\u52A1\u7F16\u53F7\u6216 id" }
    ];
    const useCtxEffect = typeof ctx.effect === "function";
    const useScopeEffect = !useCtxEffect && scope && typeof scope.effect === "function";
    for (const def of commandDefs) {
      try {
        const register = () => commandsService.register({
          name: def.name,
          description: def.description,
          handler: (invocation) => service.pilineCommand(def.name, invocation.agent, invocation.rawInput, invocation.signal)
        });
        const dispose = useCtxEffect ? ctx.effect(register, `piline: command ${def.name}`) : useScopeEffect ? scope.effect(register, `piline: command ${def.name}`) : register();
        if (typeof dispose === "function") track(dispose);
        service.recordRegistration("commands", def.name);
      } catch (error) {
        console.warn(`[piline] command ${def.name} registration failed: ${error?.message || error}`);
      }
    }
  });
  const on = (event, handler) => {
    try {
      track(ctx.on?.(event, handler));
    } catch {
    }
  };
  on("subagent/provider-added", (provider) => {
    if (provider?.prepareContinuable && service.runtime) service.runtime.continuableProvider = provider.name;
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
      if (!String(exec?.name || "").startsWith("piline_")) return;
      if (service.auditSeen.has(exec.callId)) return;
      service.auditWrite(
        exec?.agent?.id ? String(exec.agent.id) : void 0,
        exec.name,
        exec.arguments,
        !result?.isError,
        result?.error?.message || "",
        exec.callId
      );
    } catch {
    }
  });
  const dispatcher = createDispatcher(service);
  service.dispatcher = dispatcher;
  dispatcher.start();
  const registerTools = (toolsService) => {
    if (!toolsService || typeof toolsService.register !== "function") return;
    const visibleFor = (...roles) => (context) => {
      try {
        return roles.includes(service.roleOf(context.agent.id).role);
      } catch {
        return false;
      }
    };
    const tool = (name, description, parameters, roles, handler, options = {}) => {
      if (!toolsService || typeof toolsService.register !== "function") return;
      const { write = true, when: whenOverride } = options;
      let dispose;
      try {
        dispose = toolsService.register({
          name,
          description,
          parameters,
          output,
          async execute(args, exec) {
            const sessionId = exec?.agent?.id ? String(exec.agent.id) : void 0;
            try {
              if (roles.includes("L0")) {
                let role = "L0";
                try {
                  role = service.roleOf(sessionId).role;
                } catch {
                }
                if (!roles.includes(role)) {
                  const allowed = roles.join("/");
                  throw new PilineError("actor/role", `\u6B64\u5DE5\u5177\u4EC5\u9650 ${allowed} \u4F1A\u8BDD\u4F7F\u7528\uFF1B\u5F53\u524D\u89D2\u8272 ${role}\u3002`, 403);
                }
              }
              const value = await handler(args || {}, exec, sessionId);
              service.auditWrite(sessionId, name, args, true, "", exec?.callId);
              if (write) service.noteChange();
              return value;
            } catch (error) {
              service.auditWrite(sessionId, name, args, false, error?.message || String(error), exec?.callId);
              throw error;
            }
          }
        }, { when: whenOverride !== void 0 ? whenOverride : roles.includes("L0") ? void 0 : visibleFor(...roles), write });
      } catch (error) {
        console.warn(`[piline] tool ${name} registration failed: ${error?.message || error}`);
        return;
      }
      track(dispose);
      service.recordRegistration("tools", name);
    };
    const askUser = async (exec, questions) => {
      const uq = service.runtime?.userQuestions;
      if (!uq?.ask) throw new PilineError("ask/unavailable", "userQuestions service is unavailable; answer in chat instead.");
      let agent = exec?.agent;
      try {
        agent = service.runtime.subagents?.rootOf?.(exec.agent) || exec.agent;
      } catch {
      }
      return uq.ask({ questions, agent, signal: exec?.signal });
    };
    const run = (args, exec) => service.runTask(args, exec?.agent || null, exec?.signal);
    tool("piline_run", "PiLine \u4E00\u952E\u542F\u52A8\uFF1A\u521B\u5EFA Task\uFF08\u9700 title+description\uFF09\u3001\u542F\u52A8\u6D41\u7A0B\uFF0C\u5E76\u4ECE\u5F53\u524D\u4F1A\u8BDD\u6D3E\u751F\u53EF\u7EE7\u7EED\u7684 L1 subagent \u5E76\u7ED1\u5B9A task_id+session_id+role=L1\u3002\u8FD4\u56DE taskId \u4E0E L1 sessionId\u3002", obj({
      graphId: str("\u672C\u5DE5\u4F5C\u533A\u7684\u5DE5\u4F5C\u6D41 graphId\uFF08\u5168\u5C40\u5DE5\u4F5C\u6D41\u662F\u6A21\u677F\uFF0C\u4E0D\u80FD\u76F4\u63A5\u5EFA\u4EFB\u52A1\uFF1A\u8BF7\u5148\u5728\u9762\u677F\u590D\u5236\u5230\u5DE5\u4F5C\u533A\uFF09"),
      title: str("\u4EFB\u52A1\u6807\u9898"),
      description: str("\u4EFB\u52A1\u63CF\u8FF0\uFF08\u5FC5\u586B\uFF09"),
      priority: { type: "integer", description: "\u4F18\u5148\u7EA7 P0..P4 -> 0..4\uFF0C\u9ED8\u8BA4 2" },
      cycle: str("Cycle \u540D\u79F0\u5FEB\u7167\uFF0C\u53EF\u9009"),
      module: str("\u6A21\u5757\u540D\u79F0\uFF08\u4EFB\u52A1\u8868\u6309\u6A21\u5757\u5C55\u793A\uFF0C\u53EF\u9009\uFF0C\u2264100 \u5B57\uFF09"),
      taskId: str("\u6539\u4E3A\u91CD\u542F\u5DF2\u6709 Task \u65F6\u63D0\u4F9B")
    }, ["title", "description"]), ["L0"], run);
    tool("piline_task_list", "\u5217\u51FA\u672C\u5DE5\u4F5C\u533A Task\uFF08\u6309\u72B6\u6001/cycle \u8FC7\u6EE4\uFF09\uFF0C\u542B priority/cycle/revision/tempDir \u6458\u8981\u3002", obj({
      status: str("\u6309\u72B6\u6001\u8FC7\u6EE4\uFF1Atodo|running|blocked|done|terminated"),
      cycle: str("\u6309 Cycle \u540D\u79F0\u8FC7\u6EE4")
    }), ["L0", "L1"], async (args, _exec, sessionId) => {
      const state = service.state(sessionId);
      let tasks = state.tasks;
      if (args.status) tasks = tasks.filter((t) => t.status === args.status);
      if (args.cycle) tasks = tasks.filter((t) => (t.cycle || "").includes(args.cycle));
      return { tasks: tasks.map((t) => ({ id: t.id, displayId: t.displayId, title: t.title, status: t.status, priority: t.priority, cycle: t.cycle, module: t.module, revision: t.revision, graphName: t.graphName })) };
    }, { write: false });
    tool(
      "piline_agent_tree",
      "\u8BFB\u53D6\u5F53\u524D\u5DE5\u4F5C\u533A Agent \u6811\uFF08L0\u2192L1\u2192L2 \u5168\u6811\uFF0C\u542B sessionId/name/role/parentSessionId/taskId/nodeId/status\uFF09\u3002",
      obj({}),
      ["L0", "L1"],
      (_args, _exec, sessionId) => ({ agentTree: service.state(sessionId).agentTree }),
      { write: false }
    );
    const lifecycle = (name, description, fn) => tool(
      name,
      description,
      obj({ taskId: str("Task id") }, ["taskId"]),
      ["L0"],
      async (args, exec) => ({ state: await Promise.resolve(fn(args, exec)) })
    );
    lifecycle(
      "piline_pause",
      "\u6682\u505C Task\uFF08\u72B6\u6001 blocked/paused\uFF1B\u53EA\u80FD\u7531 Node \u52A8\u4F5C\u6062\u590D\u63A8\u8FDB\u8BED\u4E49\uFF0C\u672C\u5DE5\u5177\u53EA\u505C\u63A8\u8FDB\uFF09\u3002",
      (args) => service.pauseTask(args).tasks
    );
    lifecycle("piline_resume", "\u6062\u590D\u5DF2\u6682\u505C\u7684 Task\u3002", (args) => service.resumeTask(args).tasks);
    lifecycle(
      "piline_stop",
      "\u7EC8\u6B62 Task\uFF08\u7EC8\u6001\uFF0C\u64A4\u9500 pending dispatch\uFF0C\u901A\u77E5\u5168\u90E8\u8FD0\u884C\u4E2D\u5B9E\u4F8B\u6536\u5C3E\uFF1B\u4E0D\u53EF\u9006\uFF09\u3002",
      (args, exec) => service.terminateTask({ taskId: args.taskId, actorSession: exec?.agent?.id || null, actorKind: "agent" }).tasks
    );
    lifecycle("piline_task_archive", "\u5F52\u6863 Task\uFF08\u8F6F\u5220\uFF1Aarchived_at \u7F6E\u4F4D\uFF0C\u4E0D\u7269\u7406\u5220\u9664\uFF1B\u987B\u5148\u5411\u7528\u6237\u786E\u8BA4\uFF09\u3002", (args) => service.archiveTaskUI(args).tasks);
    tool("piline_task_get", "\u8BFB\u53D6\u81EA\u5DF1\u7ED1\u5B9A\u7684 Task\uFF1A\u5B57\u6BB5\u3001\u5F53\u524D Node\u3001ready/blocked\u3001\u6700\u8FD1\u8BC1\u636E\u4E0E revision\u3002\u4E0D\u8FD4\u56DE\u6574\u5E93\u3002", obj({
      nodeId: str("\u53EF\u9009\uFF1A\u53EA\u770B\u67D0\u4E2A Node")
    }), ["L1", "L2"], async (_args, _exec, sessionId) => {
      const actor = service.requireTaskActor(sessionId, ["L1", "L2"]);
      const t = service.taskById(actor.taskId);
      const nodes = service.db.prepare("SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ORDER BY n.display_id").all(t.id);
      const artifacts = service.db.prepare("SELECT id,kind,title,created_at FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10").all(t.id);
      return {
        task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, module: t.module, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
        nodes: nodes.map((n) => ({ id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName })),
        artifacts,
        boundRole: actor.role,
        sessionId: actor.sessionId
      };
    }, { write: false });
    tool("piline_task_update", "\u4FEE\u6539 Task \u5185\u5BB9\u5B57\u6BB5\uFF08title/description/priority/cycle/module\uFF09\uFF1B\u5E26 baseRevision \u4E50\u89C2\u9501\u3002status/outcome \u7B49\u4E0D\u53EF\u6539\u3002", obj({
      title: str("\u65B0\u6807\u9898"),
      description: str("\u65B0\u63CF\u8FF0"),
      priority: { type: "integer", description: "P0..P4 -> 0..4" },
      cycle: str("Cycle \u540D\u79F0\u5FEB\u7167"),
      module: str("\u6A21\u5757\u540D\u79F0\uFF08\u2264100 \u5B57\uFF1B\u7A7A\u4E32\uFF1D\u672A\u5F52\u5C5E\u6A21\u5757\uFF09"),
      baseRevision: { type: "integer", description: "\u5F53\u524D\u5DF2\u77E5\u7684 revision\uFF1B\u4E0D\u5339\u914D\u5219\u62D2\u7EDD" }
    }), ["L1", "L2"], (args, _exec, sessionId) => service.updateTaskFields(sessionId, args));
    tool(
      "piline_task_dir",
      "\u8FD4\u56DE\u672C Task \u7684\u4E34\u65F6\u76EE\u5F55\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u521B\u5EFA/\u6821\u9A8C\u76EE\u5F55\uFF09\u4E0E\u534F\u4F5C\u63D0\u793A\u8BCD\u3002\u6240\u6709\u6587\u4EF6\u534F\u4F5C\u5FC5\u987B\u5728\u8BE5\u76EE\u5F55\u5185\u3002",
      obj({}),
      ["L1", "L2"],
      (_args, _exec, sessionId) => service.taskDirFor(sessionId)
    );
    tool("piline_node_claim", "\u9886\u53D6 Node \u79DF\u7EA6\uFF08\u9632\u6B62\u4E24\u4E2A Agent \u540C\u65F6\u505A\u4E00\u4E2A Node\uFF09\uFF1B\u8FD4\u56DE\u79DF\u7EA6\u4E0E\u4E0B\u4E00\u6B65\u3002human Node \u62D2\u7EDD\u3002", obj({
      nodeId: str("Node id", {}),
      leaseMs: { type: "integer", description: "\u79DF\u7EA6\u65F6\u957F\u6BEB\u79D2\uFF0C\u9ED8\u8BA4 30 \u5206\u949F" }
    }, ["nodeId"]), ["L1", "L2"], (args, _exec, sessionId) => service.claimNode(sessionId, args));
    tool("piline_node_complete", "\u5B8C\u6210\u6216\u6253\u56DE Node\u3002pass\uFF08\u9ED8\u8BA4\uFF09\uFF1D\u5B8C\u6210\uFF0C\u5FC5\u5E26 evidence\uFF0C\u5F15\u64CE\u81EA\u52A8\u63A8\u8FDB\u4E0B\u4E00\u8282\u70B9\uFF1Breject\uFF1D\u8FD4\u5DE5\uFF0C\u5FC5\u5E26 reason \u4E0E targetNodeKey\uFF08\u5DE5\u4F5C\u6D41\u91CC\u753B\u4E86 rework \u8FB9\u7684\u76EE\u6807\u8282\u70B9\uFF09\uFF0C\u8D85\u9650\u4F1A\u628A Task \u7F6E blocked \u5E76\u901A\u77E5 L0\u3002human Node \u4E00\u5F8B\u62D2\u7EDD\u3002", obj({
      nodeId: str("Node id"),
      evidence: str("\u8BC1\u636E\uFF1A\u7ED3\u8BBA+\u8DEF\u5F84/\u8BFB\u6570"),
      verdict: str("\u53EF\u9009\uFF1Apass | reject\uFF08\u9ED8\u8BA4 pass\uFF09"),
      reason: str("reject \u5FC5\u586B\uFF1A\u6253\u56DE\u7406\u7531"),
      targetNodeKey: str("reject \u5FC5\u586B\uFF1Arework \u8FB9\u6307\u5411\u7684\u76EE\u6807\u8282\u70B9 key")
    }, ["nodeId", "evidence"]), ["L1", "L2"], (args, _exec, sessionId) => service.completeNode(sessionId, args));
    tool("piline_node_block", "\u6807\u8BB0 Node \u4E3A external/failed \u963B\u585E\u5E76\u901A\u77E5 L1\uFF1Bhuman \u95F8\u95E8\u4E0D\u5141\u8BB8 Agent \u4EE3\u505A\u3002", obj({
      nodeId: str("Node id"),
      reason: str("external | failed"),
      note: str("\u8865\u5145\u8BF4\u660E")
    }, ["nodeId", "reason"]), ["L1", "L2"], (args, _exec, sessionId) => service.blockNode(sessionId, args));
    tool("piline_node_rework", "\u663E\u5F0F\u8FD4\u5DE5\u5230\u76EE\u6807 Node\uFF08\u4EC5 L1\uFF09\uFF1B\u6821\u9A8C rework \u8FB9\u4E0E max_iterations\u3002", obj({
      nodeId: str("\u8981\u8FD4\u5DE5\u5230\u7684\u76EE\u6807 Node id")
    }, ["nodeId"]), ["L1"], (args, _exec, sessionId) => ({ state: service.reworkNode(sessionId, args).tasks }));
    tool("piline_consult", "\u5411\u53E6\u4E00\u4E2A\u73AF\u8282\u7684 Agent \u53D1\u8D77\u8BE2\u95EE\uFF08\u540C Task \u5185\uFF09\uFF1A\u53EA\u7ED9 targetNodeKey\uFF0C\u5F15\u64CE\u6309\u8BE5\u8282\u70B9\u6700\u8FD1\u4E00\u6B21\u5DF2\u5B8C\u6210\u5C1D\u8BD5\u7684\u6267\u884C\u5B9E\u4F8B\u8DEF\u7531\u3002\u53D1\u8D77\u5373\u8FD4\u56DE {messageId,status}\uFF0C\u4E0D\u963B\u585E\u3001\u4E0D\u6539\u73AF\u8282\u72B6\u6001\uFF1B\u7B54\u6848\u4EE5 consult.answered \u6D88\u606F\u63A8\u9001\uFF0C\u53EF\u7528 piline_consult_get \u67E5\u770B\u3002\u76EE\u6807\u8282\u70B9\u5FC5\u987B\u6709\u8FC7\u4EA7\u51FA\uFF1B\u540C\u4E00\u53D1\u8D77\u8005\u5BF9\u540C\u4E00\u76EE\u6807\u540C\u65F6\u6700\u591A 1 \u6761\u672A\u56DE\u590D\u8BE2\u95EE\u3002", obj({
      targetNodeKey: str("\u76EE\u6807\u8282\u70B9\u7684 key\uFF08\u5DE5\u4F5C\u6D41\u91CC\u7684\u8282\u70B9 key\uFF0C\u987B\u5C5E\u4E8E\u672C Task\uFF09"),
      question: str("\u95EE\u9898\u6B63\u6587"),
      note: str("\u8865\u5145\u8BF4\u660E\uFF0C\u53EF\u9009")
    }, ["targetNodeKey", "question"]), ["L1", "L2"], (args, _exec, sessionId) => service.consult(sessionId, args));
    tool("piline_consult_reply", "\u56DE\u590D\u6536\u5230\u7684\u8BE2\u95EE\uFF08\u53EA\u6709\u88AB\u8DEF\u7531\u5230\u7684\u4F1A\u8BDD\uFF0C\u6216\u7ED1\u5B9A\u5728\u76EE\u6807\u8282\u70B9\u4E0A\u7684 Agent \u80FD\u56DE\u590D\uFF09\uFF1B\u5E42\u7B49\uFF0C\u5DF2\u56DE\u590D\u518D\u56DE\u8FD4\u56DE\u51B2\u7A81\u3002\u56DE\u590D\u4F1A\u4EE5 consult.answered \u63A8\u9001\u7ED9\u63D0\u95EE\u65B9\u3002", obj({
      messageId: str("\u6536\u5230\u7684\u8BE2\u95EE messageId"),
      reply: str("\u56DE\u590D\u6B63\u6587\uFF08\u5FC5\u586B\uFF09")
    }, ["messageId", "reply"]), ["L1", "L2"], (args, _exec, sessionId) => service.consultReply(sessionId, args));
    tool("piline_consult_get", "\u8BFB\u53D6\u672C\u4F1A\u8BDD\u53D1\u8D77\u6216\u6536\u5230\u7684\u8BE2\u95EE\u53CA\u56DE\u590D\u72B6\u6001\uFF08messageId \u53EF\u9009\uFF1B\u4E0D\u7ED9\u5219\u8FD4\u56DE\u5168\u90E8\uFF09\u3002\u53EA\u8BFB\u3001\u4E0D\u53D1\u6D88\u606F\u3001\u4E0D\u7B49\u5F85\u3002", obj({
      messageId: str("\u53EF\u9009\uFF1A\u53EA\u67E5\u8FD9\u4E00\u6761")
    }), ["L1", "L2"], (args, _exec, sessionId) => service.consultGet(sessionId, args), { write: false });
    tool("piline_note", "\u4EFB\u52A1\u7B14\u8BB0\uFF08Task Note\uFF09\u8BFB\u5199\uFF1A\u540C\u4E00 Task \u5185\u5404\u73AF\u8282 Agent \u5171\u4EAB\u7684\u5355\u5C42\u5B57\u7B26\u4E32\u5B57\u5178\uFF0C\u7528\u6765\u7EA6\u5B9A\u91CF\u5316\u76EE\u6807 / \u9A8C\u6536\u6761\u4EF6 / Spec \u6307\u9488 / \u73AF\u8282\u4EA7\u51FA\u7B49\u3002action=get \u8BFB\u5168\u90E8\uFF08{note:{k:v}}\uFF09\uFF1Bset \u5408\u5E76\u5199\u5165\uFF0Cpatch \u91CC\u503C\u4E3A null \u8868\u793A\u5220\u9664\u8BE5\u952E\uFF1Bdelete \u6309 keys \u6279\u91CF\u5220\u9664\u3002\u9650\u5236\uFF1A\u952E 1\u201364 \u5B57\u7B26\u4E14\u4EC5 [A-Za-z0-9_.-]\uFF0C\u5355\u503C \u22644KB\uFF0C\u603B\u91CF \u226432KB\uFF0C\u6700\u591A 200 \u952E\u3002\u4E0D\u8BB0\u5F55\u4F5C\u8005\u4E0E\u65F6\u95F4\uFF08D1=A\uFF09\u3002", obj({
      action: str("get | set | delete\uFF0C\u9ED8\u8BA4 get"),
      patch: { type: "object", description: 'set \u7528\uFF1A{ "goal": "\u2026", "spec": "work/s5-spec.md", "obsoleteKey": null }' },
      keys: { type: "array", items: { type: "string" }, description: "delete \u7528\uFF1A\u8981\u5220\u9664\u7684\u952E\u540D\u5217\u8868" }
    }), ["L1", "L2"], (args, _exec, sessionId) => service.agentNote(sessionId, args));
    tool("piline_artifact_put", "\u5199\u5165 Task \u516C\u5171\u8D44\u6599/\u8BC1\u636E\uFF08task_artifacts\uFF09\u3002", obj({
      kind: str("\u7C7B\u578B\uFF1Aevidence|note|file-index\u2026"),
      title: str("\u6807\u9898"),
      value: str("\u5185\u5BB9"),
      nodeId: str("\u53EF\u9009\u5173\u8054 Node")
    }, ["value"]), ["L1", "L2"], (args, _exec, sessionId) => service.putArtifact(sessionId, args));
    tool(
      "piline_artifact_list",
      "\u5217\u51FA Task \u516C\u5171\u8D44\u6599/\u8BC1\u636E\u3002",
      obj({ limit: { type: "integer", description: "\u6761\u6570\u4E0A\u9650\uFF0C\u9ED8\u8BA4 50" } }),
      ["L1", "L2"],
      (args, _exec, sessionId) => ({ artifacts: service.listArtifacts(sessionId, args) }),
      { write: false }
    );
    tool("piline_agent_bind", "\uFF08\u4EC5 L1\uFF09\u628A\u6D3E\u751F\u51FA\u7684 L2 child session \u7ED1\u5B9A\u5230\u672C Task\uFF08\u53EF\u5E26 nodeId/agentId\uFF09\u3002\u8FD4\u56DE l2Prompt\uFF08Task \u4E0A\u4E0B\u6587+Node \u6307\u4EE4+\u534F\u4F5C\u7EAA\u5F8B\uFF0C\u539F\u6587\u8F6C\u4EA4\u7ED9 L2 \u5373\u53EF\u5F00\u5DE5\uFF09\uFF1B\u82E5\u8BE5 L2 \u7684 Node \u5DF2 ready\uFF0C\u4F1A\u81EA\u52A8\u8865\u53D1 node.ready dispatch\uFF08\u5E42\u7B49\uFF0C\u4E0D\u91CD\u590D\uFF09\u3002", obj({
      childSessionId: str("L1 \u81EA\u5DF1\u6D3E\u751F\u51FA\u7684 child session id"),
      nodeId: str("\u53EF\u9009\uFF1A\u7ED1\u5B9A\u7684 Node"),
      agentId: str("\u53EF\u9009\uFF1A\u5DE5\u4F5C\u533A Agent \u7684 id\u3001name \u6216\u663E\u793A\u540D\uFF08\u586B\u67D0\u4E2A Agent \u7684\u540D\u5B57\u6216\u663E\u793A\u540D\uFF09")
    }, ["childSessionId"]), ["L1"], (args, exec, sessionId) => service.bindL2(sessionId, args, exec?.agent || null));
    tool("piline_human_card", "\uFF08\u4EC5 L1\uFF09\u5411\u53D1\u8D77\u4F1A\u8BDD\u63A8\u9001 PiLine \u81EA\u5B9A\u4E49\u4EBA\u5DE5\u95F8\u95E8\u5361\uFF1B\u7528\u6237\u70B9\u901A\u8FC7/\u6253\u56DE/\u7EC8\u6B62\u540E\u7531 Host \u5E94\u7528\u3002human Node \u4E13\u7528\u3002", obj({
      nodeId: str("\u4EBA\u5DE5 Node id"),
      title: str("\u5361\u7247\u6807\u9898"),
      brief: str("\u5361\u7247\u8BF4\u660E")
    }, ["nodeId"]), ["L1"], async (args, exec) => {
      const actor = service.requireTaskActor(exec?.agent?.id ? String(exec.agent.id) : void 0, ["L1"]);
      const n = service.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(String(args.nodeId), actor.taskId);
      if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
      if (n.kind !== "human") throw new PilineError("gate/not-human", "\u4EBA\u5DE5\u95F8\u95E8\u53EA\u9002\u7528\u4E8E human Node\u3002", 400);
      const sub = service.runtime?.subagents;
      const root = sub?.rootOf?.(exec.agent);
      if (!sub?.sendMessage || !root) return { requested: false, reason: "subagent \u8FD0\u884C\u65F6\u4E0D\u53EF\u7528" };
      const reworkTargets = service.db.prepare(`SELECT no.id AS nodeId, no.name AS name FROM node_edges ne JOIN nodes no ON no.id=ne.to_node_id AND no.task_id=? WHERE ne.task_id=? AND ne.from_node_id=? AND ne.kind='rework' ORDER BY ne.id LIMIT 5`).all(actor.taskId, actor.taskId, n.id);
      const fence = "```action-card\n" + JSON.stringify({
        action: "piline_gate",
        title: String(args.title || `\u4EBA\u5DE5\u8282\u70B9\u300C${n.name}\u300D\u5F85\u88C1\u51B3`),
        brief: String(args.brief || "\u8BF7\u9009\u62E9\u901A\u8FC7\u3001\u6253\u56DE\u6216\u7EC8\u6B62\uFF1B\u9009\u62E9\u540E\u4F1A\u5199\u56DE PiLine\u3002"),
        details: { taskId: actor.taskId, nodeId: n.id, options: ["approve", "rework", "abort"], reworkTargets }
      }) + "\n```";
      const instruction = [
        `PiLine \u4EBA\u5DE5\u95F8\u95E8\u9700\u8981\u7528\u6237\u88C1\u51B3\uFF1ATask ${actor.taskId} / Node ${n.name}\u3002`,
        "\u8BF7\u5728\u6700\u7EC8\u56DE\u7B54\u4E2D\u539F\u6837\u8F93\u51FA\u4E0B\u9762\u8FD9\u4E2A fenced block\uFF08\u653E\u5728\u9876\u5C42\uFF0C\u4E0D\u8981\u589E\u5220 JSON \u5B57\u6BB5\uFF1B\u8FD9\u662F\u7ED9\u7528\u6237\u70B9\u9009\u7684 Action Card\uFF09\uFF1A",
        fence
      ].join("\n\n");
      await sub.sendMessage(exec.agent, root.id, [{ type: "text", text: instruction }], { signal: exec.signal });
      return { requested: true, taskId: actor.taskId, nodeId: n.id, action: "piline_gate" };
    });
    tool("piline_ask_user", "\u5411\u7528\u6237\u53D1\u8D77\u63D0\u95EE\uFF08\u5355\u9009/\u591A\u9009/\u7EAF\u6587\u5B57\uFF09\u3002\u95EE\u9898\u5199\u5165\u5F85\u51B3\u7B56\u6536\u4EF6\u7BB1\uFF08kind=ask\uFF0C24h \u8D85\u65F6\uFF09\uFF0C\u5E76\u7ACB\u5373\u901A\u8FC7\u804A\u5929\u5411\u7528\u6237\u63D0\u95EE\uFF1B\u7528\u6237\u56DE\u7B54\u540E\u672C\u8C03\u7528\u8FD4\u56DE\u7B54\u6848\u3002\u4E00\u6B21\u8981\u95EE\u591A\u9898\u65F6\u7528 questions\uFF08\u6700\u591A 5 \u9898\uFF0C\u6BCF\u9898\u53EF\u5E26\u5404\u81EA\u7684\u9009\u9879\u4E0E\u4E00\u53E5\u8BF4\u660E\uFF09\uFF0C\u8FD4\u56DE {ok,answers:[\u2026]}\uFF1B\u53EA\u95EE\u4E00\u9898\u7528 question\u3002\u8D85\u65F6\u672A\u7B54\u8FD4\u56DE {timeout:true,\u2026} \u5E76\u901A\u77E5 L0\uFF1B\u4E4B\u540E\u4ECD\u53EF\u5728\u6536\u4EF6\u7BB1\u8865\u7B54\u3002", obj({
      question: str("\u95EE\u9898\uFF08\u53EA\u95EE\u4E00\u9898\u65F6\u7528\uFF09"),
      options: { type: "array", items: { type: "string" }, description: "\u9009\u9879\u5217\u8868\uFF1B\u4E3A\u7A7A\uFF1D\u7EAF\u6587\u5B57\u56DE\u7B54" },
      multi: { type: "boolean", description: "\u5141\u8BB8\u591A\u9009\uFF0C\u9ED8\u8BA4 false" },
      note: str("\u8865\u5145\u8BF4\u660E\uFF08\u80CC\u666F\uFF09"),
      questions: { type: "array", items: { type: "object", properties: {
        question: { type: "string", description: "\u95EE\u9898" },
        options: { type: "array", items: { type: "object", properties: { label: { type: "string", description: "\u9009\u9879" }, description: { type: "string", description: "\u8FD9\u4E2A\u9009\u9879\u7684\u540E\u679C\uFF0C\u4E00\u53E5\u8BDD" } }, required: ["label"] }, description: "\u9009\u9879\uFF1B\u4E3A\u7A7A\uFF1D\u7EAF\u6587\u5B57\u56DE\u7B54" },
        multi: { type: "boolean", description: "\u5141\u8BB8\u591A\u9009" },
        note: { type: "string", description: "\u8FD9\u4E00\u9898\u7684\u80CC\u666F\u8BF4\u660E" }
      }, required: ["question"] }, description: "\u4E00\u6B21\u95EE\u591A\u9898\uFF08\u6700\u591A 5 \u9898\uFF09\u65F6\u7528\uFF1B\u53EA\u95EE\u4E00\u9898\u8BF7\u7528 question" },
      header: str("\u63D0\u95EE\u5361\u7684\u6807\u9898\uFF0C\u9ED8\u8BA4\u300CPiLine \u63D0\u95EE\u300D")
    }), ["L1", "L2"], (args, exec, sessionId) => service.askUser(sessionId, args, exec));
    tool("piline_notify_user", "\u544A\u77E5\u5F0F\u6D88\u606F\uFF08info/warn\uFF09\uFF1A\u5199\u7ED9\u7528\u6237\uFF0C\u7ACB\u5373\u8FD4\u56DE\uFF1B\u4E0D\u7B49\u56DE\u590D\u3001\u4E0D\u4EA7\u751F dispatch\u3001\u4E0D\u6539\u72B6\u6001\u3002\u4EFB\u52A1\u8BE6\u60C5\u52A8\u6001\u533A\u53EF\u89C1\u3002", obj({
      title: str("\u6807\u9898"),
      body: str("\u6B63\u6587"),
      level: str("info | warn\uFF0C\u9ED8\u8BA4 info")
    }, ["title"]), ["L1", "L2"], (args, _exec, sessionId) => service.notifyUser(sessionId, args));
    tool("piline_human_gate", "\uFF08\u4EC5 L1\uFF09\u4EBA\u5DE5\u95F8\u95E8\uFF0Chuman \u4E0E collab \u8282\u70B9\u901A\u7528\uFF1A\u9ED8\u8BA4\u5411\u7528\u6237\u5C55\u793A\u300C\u901A\u8FC7/\u6253\u56DE/\u7EC8\u6B62\u300D\u4E09\u9009\u4E00\uFF1B\u7528\u6237\u5DF2\u5728\u5BF9\u8BDD\u91CC\u660E\u786E\u8868\u6001\u65F6\uFF0C\u76F4\u63A5\u4F20 verdict \u8BB0\u5F55\u4EBA\u8BDD\uFF0C\u4E0D\u518D\u5F39\u5361\u3002Agent \u4E0D\u5F97\u81EA\u62DF\u88C1\u51B3\u3002", obj({
      nodeId: str("\u4EBA\u5DE5\uFF0F\u4EBA\u673A\u534F\u4F5C Node id"),
      question: str("\u5C55\u793A\u7ED9\u7528\u6237\u7684\u95EE\u9898"),
      verdict: str("\u53EF\u9009\uFF1A\u7528\u6237\u5DF2\u660E\u786E\u8868\u6001\u65F6\u76F4\u63A5\u5E94\u7528 approve|rework|abort", { enum: ["approve", "rework", "abort"] })
    }, ["nodeId"]), ["L1"], async (args, exec, sessionId) => {
      const actor = service.requireTaskActor(sessionId, ["L1"]);
      const n = service.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(String(args.nodeId), actor.taskId);
      if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
      if (n.kind !== "human" && n.kind !== "collab") throw new PilineError("gate/not-human", "\u4EBA\u5DE5\u95F8\u95E8\u53EA\u9002\u7528\u4E8E human \u6216 collab Node\u3002", 400);
      const spoken = String(args.verdict || "").trim();
      if (spoken) {
        if (!["approve", "rework", "abort"].includes(spoken)) throw new PilineError("gate/verdict", "verdict must be approve | rework | abort.", 400);
        return { verdict: spoken, source: "spoken", applied: service.applyHumanGate({ taskId: actor.taskId, nodeId: n.id, verdict: spoken, sessionId: actor.sessionId }) };
      }
      const answer = await askUser(exec, [{
        id: "gate",
        question: String(args.question || `\u4EBA\u5DE5\u8282\u70B9\u300C${n.name}\u300D\u8BF7\u88C1\u51B3`),
        header: "\u4EBA\u5DE5\u95F8\u95E8",
        options: [
          { label: "\u901A\u8FC7", description: "\u5B8C\u6210\u8BE5\u8282\u70B9\u5E76\u63A8\u8FDB" },
          { label: "\u6253\u56DE", description: "\u6309 rework \u8FB9\u6253\u56DE\u4E0A\u6E38\u8282\u70B9" },
          { label: "\u7EC8\u6B62", description: "\u7EC8\u6B62\u6574\u4E2A Task" }
        ]
      }]);
      const pick = String(answer?.answers?.[0]?.selected?.[0] || "").trim();
      const verdict = pick.includes("\u901A\u8FC7") ? "approve" : pick.includes("\u6253\u56DE") ? "rework" : pick.includes("\u7EC8\u6B62") ? "abort" : "";
      if (!verdict) throw new PilineError("gate/answer", `\u65E0\u6CD5\u8BC6\u522B\u7684\u7528\u6237\u9009\u62E9\uFF1A${pick || "(\u7A7A)"}`);
      return { verdict, applied: service.applyHumanGate({ taskId: actor.taskId, nodeId: n.id, verdict, sessionId: actor.sessionId }) };
    });
    const scopeArg = (what, prefix, detail) => str(
      `\u4F5C\u7528\u57DF\uFF1Aworkspace\uFF1D\u672C\u5DE5\u4F5C\u533A\uFF08\u9ED8\u8BA4\uFF0C\u7701\u7565\u5373\u6B64\uFF09\uFF1Bglobal\uFF1D\u5168\u5C40\u5171\u4EAB${what}\uFF08\u8DE8\u5DE5\u4F5C\u533A\uFF1Bid \u63A5\u53D7 ${prefix}<id> \u6216\u88F8 id\uFF09\u3002${detail}`,
      { enum: ["workspace", "global"] }
    );
    const restArgs = (args) => {
      const { scope: _scope, ...rest } = args || {};
      return rest;
    };
    tool(
      "piline_workflow_list",
      "\u5217\u51FA\u5DE5\u4F5C\u6D41\uFF08\u542B\u6700\u65B0\u7248\u672C\u53F7\u3001\u72B6\u6001\u3001\u8282\u70B9\u6570\uFF09\u3002\u5B58\u5728\u672A\u53D1\u5E03\u8349\u7A3F\u65F6\u72B6\u6001\u663E\u793A\u4E3A draft\uFF0C\u6B64\u65F6\u8BE5\u5DE5\u4F5C\u6D41\u53EF\u80FD\u540C\u65F6\u6709\u5DF2\u53D1\u5E03\u7684\u65E7\u7248\u672C\u2014\u2014\u8981\u786E\u8BA4\u5DF2\u53D1\u5E03\u7248\u672C\u8BF7\u770B\u7248\u672C\u5217\u8868\u3002scope=global \u5217\u5168\u5C40\u5171\u4EAB\u5DE5\u4F5C\u6D41\u3002",
      obj({
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5168\u5C40\u5217\u8868\u53EA\u62A5\u6458\u8981\uFF0C\u8BE6\u60C5\u7528 piline_workflow_get\u3002")
      }),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).list(),
      { write: false }
    );
    tool(
      "piline_workflow_get",
      "\u8BFB\u53D6\u5DE5\u4F5C\u6D41\u8BE6\u60C5\uFF1A\u8282\u70B9\u3001\u8FB9\u3001\u6307\u6D3E\u3002\u5B58\u5728\u672A\u53D1\u5E03\u8349\u7A3F\u65F6\u8FD4\u56DE\u7684\u662F\u8349\u7A3F\u800C\u4E0D\u662F\u5DF2\u53D1\u5E03\u7248\u672C\uFF0C\u8FD4\u56DE\u91CC\u7684 status \u4E0E version \u6807\u660E\u662F\u54EA\u4E00\u4E2A\uFF1B\u4E0D\u8981\u636E\u6B64\u5224\u65AD\u300C\u6CA1\u6709\u5DF2\u53D1\u5E03\u7248\u672C\u300D\u3002\u8282\u70B9\u7684 id \u4E0E\u8FB9\u7684 id \u6BCF\u6B21\u4FDD\u5B58\u8349\u7A3F\u90FD\u4F1A\u91CD\u65B0\u751F\u6210\uFF0C\u5BF9\u7167\u8BF7\u6309 key \u4E0E from/to\u3002",
      obj({
        graphId: str("graphId"),
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u4E5F\u53EF\u4F20\u5DE5\u4F5C\u6D41 key\u3002")
      }, ["graphId"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).get(restArgs(args)),
      { write: false }
    );
    tool(
      "piline_workflow_create",
      "\u65B0\u5EFA\u5DE5\u4F5C\u6D41\u8349\u7A3F\uFF08Start+End\uFF09\u3002scope=global \u5EFA\u5168\u5C40\u5171\u4EAB\u5DE5\u4F5C\u6D41\u3002",
      obj({
        name: str("\u540D\u79F0"),
        description: str("\u63CF\u8FF0"),
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5168\u5C40\u8349\u7A3F\u540C\u6837\u4ECE Start+End \u8D77\u3002")
      }, ["name"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).create(restArgs(args))
    );
    tool("piline_workflow_update", "\u4FDD\u5B58\u8349\u7A3F\u8282\u70B9/\u8FB9/\u6307\u6D3E\uFF08published \u7248\u672C\u4E0D\u53EF\u53D8\uFF0C\u5148 newDraft\uFF09\u3002nodes \u4E0E edges \u5404\u81EA\u6574\u4F53\u66FF\u6362\uFF1A\u4F20\u4E86 nodes \u5C31\u5FC5\u987B\u5E26\u8BE5\u8349\u7A3F\u7684\u5168\u90E8\u8282\u70B9\uFF08\u542B\u4E14\u4EC5\u542B\u4E00\u4E2A Start\u3001\u4E00\u4E2A End\uFF09\uFF0C\u53EA\u4F20\u8981\u6539\u7684\u51E0\u4E2A\u8282\u70B9\u4F1A\u62A5 Exactly one Start and one End are required\uFF1B\u6CA1\u4F20\u7684\u90A3\u4E2A\u6570\u7EC4\u4FDD\u6301\u539F\u6837\uFF0C\u53EA\u4F20 nodes \u4E0D\u4F1A\u6E05\u7A7A\u8FB9\u3002\u53EA\u60F3\u6539\u4E2A\u522B\u8282\u70B9\u65F6\uFF0C\u5148 get \u8BFB\u51FA\u5168\u90E8\u8282\u70B9\u539F\u6837\u5E26\u56DE\u518D\u6539\u3002\u6BCF\u6B21\u4FDD\u5B58\u4F1A\u91CD\u65B0\u751F\u6210\u5168\u90E8\u8282\u70B9\u4E0E\u8FB9\u7684 id\uFF0C\u5185\u5BB9\u4E0D\u4E22\u3002scope=global \u6539\u5168\u5C40\u5171\u4EAB\u8349\u7A3F\u3002", obj({
      versionId: str("\u7248\u672C id"),
      nodes: { type: "array", description: "\u8282\u70B9\u6570\u7EC4", items: { type: "object", properties: {
        key: str("\u8282\u70B9\u952E"),
        name: str("\u540D\u79F0"),
        nodeRole: str("start|normal|end"),
        kind: str("\u8282\u70B9\u7C7B\u578B"),
        x: { type: "number", description: "\u6A2A\u5750\u6807" },
        y: { type: "number", description: "\u7EB5\u5750\u6807" },
        prompt: str("\u73AF\u8282\u63D0\u793A\u8BCD"),
        outcome: str("\u7ED3\u679C\u952E"),
        configJson: str("\u8282\u70B9\u914D\u7F6E\uFF08JSON \u5B57\u7B26\u4E32\uFF09"),
        skills: { type: "array", description: "\u6280\u80FD\u540D", items: { type: "string" } },
        models: { type: "array", description: "\u6A21\u578B", items: { type: "string" } },
        ownedSkills: ownedSkillsArg("\u8282\u70B9\u81EA\u5DF1\u7684\u5F52\u5C5E\u6280\u80FD\uFF08\u6A21\u677F\u91CC\u542B SKILL.md \u5168\u6587\uFF1B\u5DE5\u4F5C\u533A\u526F\u672C\u65C1\u8FB9\u53EA\u8BB0\u540D\u5B57\uFF09"),
        assigneeKind: str("agent|human|l1_owner"),
        agentId: str("\u6307\u6D3E\u7684 Agent")
      }, required: ["key"] } },
      edges: { type: "array", description: "\u8FB9\u6570\u7EC4", items: { type: "object", properties: {
        fromKey: str("\u8D77\u70B9\u8282\u70B9\u952E"),
        toKey: str("\u7EC8\u70B9\u8282\u70B9\u952E"),
        kind: str("\u8FB9\u7C7B\u578B\uFF0C\u9ED8\u8BA4 flow\uFF0C\u8FD4\u5DE5\u8FB9\u4E3A rework"),
        guardJson: str("\u8FD4\u5DE5\u8FB9\u7684\u89E6\u53D1\u6761\u4EF6"),
        maxIterations: { type: "integer", description: "\u8FD4\u5DE5\u8FB9\u6700\u5927\u6B21\u6570" },
        label: str("\u8FB9\u6807\u7B7E")
      }, required: ["fromKey", "toKey"] } },
      name: str("\u53EF\u9009\uFF1A\u6539\u5DE5\u4F5C\u6D41\u540D"),
      defaultL1AgentId: str("\u53EF\u9009\uFF1A\u9ED8\u8BA4 L1 agent"),
      scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5168\u5C40\u8349\u7A3F\u7684\u9ED8\u8BA4 L1 \u5FC5\u987B\u662F\u5168\u5C40\u5171\u4EAB Agent \u7684 id\u3002")
    }, ["versionId"]), ["L0"], (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).update(restArgs(args)));
    tool(
      "piline_workflow_draft",
      "\u4E3A\u5DF2\u53D1\u5E03\u5DE5\u4F5C\u6D41\u5F00\u65B0\u8349\u7A3F\uFF08\u53D1\u5E03\u7248\u672C\u4E0D\u53EF\u53D8\uFF0C\u6539\u56FE\u524D\u5148\u5F00\u8349\u7A3F\uFF09\u3002\u5DF2\u6709\u8349\u7A3F\u65F6\u76F4\u63A5\u8FD4\u56DE\u5F53\u524D\u8349\u7A3F\u3002scope=global \u4F5C\u7528\u4E8E\u5168\u5C40\u5171\u4EAB\u5DE5\u4F5C\u6D41\u3002",
      obj({
        graphId: str("graphId"),
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5168\u5C40\u5171\u4EAB\u5DE5\u4F5C\u6D41\u540C\u6837\u9002\u7528\u3002")
      }, ["graphId"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).draft(restArgs(args))
    );
    tool(
      "piline_workflow_publish",
      "\u53D1\u5E03\u7248\u672C\uFF08\u6821\u9A8C Start/End\u3001\u8FDE\u901A\u6027\uFF09\u3002\u53D1\u5E03\u540E\u4E0D\u53EF\u53D8\u3002scope=global \u53D1\u5E03\u5168\u5C40\u5171\u4EAB\u7248\u672C\u3002",
      obj({
        versionId: str("\u7248\u672C id"),
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5168\u5C40\u53D1\u5E03\u540E\u540C\u6837\u4E0D\u53EF\u53D8\u3002")
      }, ["versionId"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).publish(restArgs(args))
    );
    tool(
      "piline_workflow_validate",
      "\u53D1\u5E03\u9884\u68C0\uFF1A\u8FDE\u901A\u6027\u3001Start/End\u3001\u6307\u6D3E\u3001\u9ED8\u8BA4 L1\uFF1B\u4E0D\u843D\u4EFB\u4F55\u5199\u3002scope=global \u9884\u68C0\u5168\u5C40\u5171\u4EAB\u7248\u672C\u3002",
      obj({
        versionId: str("\u7248\u672C id"),
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u53EA\u505A\u6821\u9A8C\uFF0C\u4E0D\u843D\u5199\u3002")
      }, ["versionId"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).validate(restArgs(args)),
      { write: false }
    );
    tool("piline_workflow_delete", "\u5F52\u6863\u5DE5\u4F5C\u6D41\uFF08\u8F6F\u5220\uFF0C\u6C38\u4E0D\u786C\u5220\uFF09\uFF1B\u8FD4\u56DE\u88AB\u5F15\u7528 Task \u6570\u3002\u5FC5\u987B\u5E26 confirm:true\uFF08\u5148\u5411\u7528\u6237\u786E\u8BA4\uFF09\u3002scope=global \u5F52\u6863\u5168\u5C40\u5171\u4EAB\u5DE5\u4F5C\u6D41\u3002", obj({
      graphId: str("graphId"),
      confirm: { type: "boolean", description: "\u7528\u6237\u786E\u8BA4\u540E\u7F6E true" },
      scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5168\u5C40\u56FE\u4E0D\u6302\u5DE5\u4F5C\u533A\u4EFB\u52A1\uFF0C\u88AB\u5F15\u7528\u6570\u6052\u4E3A 0\u3002")
    }, ["graphId"]), ["L0"], (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).archive(restArgs(args)));
    tool(
      "piline_workflow_clone",
      "\u514B\u9686\u5DE5\u4F5C\u6D41\u4E3A\u53EF\u7F16\u8F91\u526F\u672C\uFF08export/import \u901A\u9053\uFF09\u3002scope=global \u5728\u540C\u4E00\u4F5C\u7528\u57DF\u5185\u514B\u9686\u3002",
      obj({
        graphId: str("graphId"),
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u526F\u672C\u843D\u5728\u540C\u4E00\u4F5C\u7528\u57DF\u5185\u3002")
      }, ["graphId"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).clone(restArgs(args))
    );
    tool(
      "piline_workflow_import",
      "\u5BFC\u5165 piline.workflow JSON\u3002scope=global \u5BFC\u5165\u4E3A\u5168\u5C40\u5171\u4EAB\u5DE5\u4F5C\u6D41\u3002",
      obj({
        workflow: { type: "object", description: "piline.workflow \u6587\u4EF6\u5185\u5BB9" },
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5BFC\u5165\u76EE\u6807\u4F5C\u7528\u57DF\u3002")
      }, ["workflow"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).import(restArgs(args))
    );
    tool(
      "piline_workflow_export",
      "\u5BFC\u51FA piline.workflow JSON\uFF08\u81EA\u5305\u542B\uFF0C\u65E0\u5185\u90E8 id\uFF09\u3002scope=global \u5BFC\u51FA\u5168\u5C40\u5171\u4EAB\u5DE5\u4F5C\u6D41\u3002",
      obj({
        graphId: str("graphId"),
        scope: scopeArg("\u5DE5\u4F5C\u6D41", "shared:graph:", "\u5BFC\u51FA\u7684 sourceScope \u6807\u51FA\u4F5C\u7528\u57DF\u3002")
      }, ["graphId"]),
      ["L0"],
      (args, _exec, sessionId) => service.graphStore(args.scope, sessionId).export(restArgs(args)),
      { write: false }
    );
    tool("piline_workflow_instantiate", "\u628A\u5168\u5C40\u5DE5\u4F5C\u6D41\u6A21\u677F\uFF08\u6700\u65B0\u5DF2\u53D1\u5E03\u7248\u672C\uFF09\u6574\u5957\u590D\u5236\u5230\u5F53\u524D\u5DE5\u4F5C\u533A\uFF1A\u751F\u6210\u53EF\u7F16\u8F91\u8349\u7A3F\uFF1B\u88AB\u6307\u6D3E\u7684\u5168\u5C40 Agent\uFF08\u542B\u9ED8\u8BA4 L1\uFF09\u590D\u5236\u6210\u5DE5\u4F5C\u533A Agent\uFF08\u540D\u5B57\u3001\u663E\u793A\u540D\u3001\u89D2\u8272\u3001\u5934\u50CF\u3001\u63D0\u793A\u8BCD\u3001\u6280\u80FD\u7167\u642C\uFF09\uFF1B\u6A21\u677F\u7684\u5F52\u5C5E\u6280\u80FD\u5199\u5230\u9879\u76EE\u6839 .agents/skills/<name>/\uFF08\u5DF2\u5B58\u5728\u540C\u540D\u76EE\u5F55\u8DF3\u8FC7\u4E0D\u8986\u76D6\uFF09\u3002\u5DE5\u4F5C\u533A\u526F\u672C\u91CC ownedSkills \u53EA\u8BB0\u540D\u5B57\uFF0C\u5185\u5BB9\u4EE5\u78C1\u76D8\u4E3A\u51C6\u3002\u8FD4\u56DE graphId/versionId\u3001\u6A21\u677F Agent \u4E0E\u526F\u672C\u7684\u5BF9\u5E94\u3001\u5199\u5165\u7684\u6280\u80FD\u76EE\u5F55\u3001\u8DF3\u8FC7\u7684\u6280\u80FD\u3001\u8B66\u544A\u3002", obj({
      graphId: str("\u5168\u5C40\u5DE5\u4F5C\u6D41\u6A21\u677F\u7684 graphId\uFF08\u63A5\u53D7 shared:graph:<id>\uFF09")
    }, ["graphId"]), ["L0"], (args, _exec, sessionId) => service.instantiateWorkflow(args.graphId, sessionId));
    tool("piline_agent_instantiate", "\u628A\u5355\u4E2A\u5168\u5C40 Agent \u6A21\u677F\u590D\u5236\u5230\u5F53\u524D\u5DE5\u4F5C\u533A\uFF08\u540D\u5B57\u3001\u663E\u793A\u540D\u3001\u89D2\u8272\u3001\u5934\u50CF\u3001\u63D0\u793A\u8BCD\u3001\u6280\u80FD\u7167\u642C\uFF1B\u540C\u540D\u540C\u7C7B\u578B\u5DF2\u5B58\u5728\u65F6\u590D\u7528\uFF09\uFF0C\u5E76\u628A\u5B83\u7684\u5F52\u5C5E\u6280\u80FD\u5199\u5230\u9879\u76EE\u6839 .agents/skills/<name>/\uFF08\u5DF2\u5B58\u5728\u540C\u540D\u76EE\u5F55\u8DF3\u8FC7\u4E0D\u8986\u76D6\uFF09\u3002\u8FD4\u56DE\u526F\u672C agentId\u3001\u5BF9\u5E94\u5173\u7CFB\u3001\u5199\u5165\u76EE\u5F55\u3001\u8DF3\u8FC7\u7684\u6280\u80FD\u3001\u8B66\u544A\u3002", obj({
      agentId: str("\u5168\u5C40 Agent \u6A21\u677F\u7684 id\uFF08\u63A5\u53D7 shared:agent:<id>\uFF09")
    }, ["agentId"]), ["L0"], (args, _exec, sessionId) => service.instantiateAgent(args.agentId, sessionId));
    tool(
      "piline_agent_list",
      "\u5217\u51FA Agent\uFF08\u542B role/model/models/skills\uFF09\u3002scope=global \u5217\u5168\u5C40\u5171\u4EAB Agent\uFF08\u8FD4\u56DE\u5E26 scope/shared \u6807\u8BB0\uFF09\u3002",
      obj({
        scope: scopeArg("Agent", "shared:agent:", "\u5DE5\u4F5C\u533A\u5217\u8868\u542B shared:agent:* \u53EA\u8BFB\u6295\u5F71\u3002")
      }),
      ["L0"],
      (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).list(),
      { write: false }
    );
    tool(
      "piline_agent_get",
      "\u8BFB\u53D6\u5355\u4E2A Agent\u3002scope=global \u8BFB\u5168\u5C40\u5171\u4EAB Agent\uFF08\u63A5\u53D7 shared:agent:<id> \u6216\u88F8 id\uFF09\u3002",
      obj({
        agentId: str("agentId"),
        scope: scopeArg("Agent", "shared:agent:", "\u4E5F\u53EF\u4F20 agent name\u3002")
      }, ["agentId"]),
      ["L0"],
      (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).get(restArgs(args)),
      { write: false }
    );
    tool("piline_agent_create", "\u65B0\u5EFA Agent\uFF08kind agent/human\uFF09\u3002scope=global \u65B0\u5EFA\u5168\u5C40\u5171\u4EAB Agent\u3002", obj({
      name: str("\u540D\u79F0"),
      displayName: str("\u663E\u793A\u540D"),
      role: str("\u89D2\u8272\u8BF4\u660E"),
      kind: str("agent|human"),
      model: str("\u6A21\u578B"),
      models: { type: "array", items: { type: "string" }, description: "\u6A21\u578B\u5217\u8868\uFF08\u9996\u4E2A\u4E3A\u9ED8\u8BA4\uFF09" },
      basePrompt: str("\u57FA\u7840\u63D0\u793A\u8BCD"),
      avatarColor: str("\u5934\u50CF\u8272"),
      avatarSeed: str("\u5934\u50CF seed"),
      skills: { type: "array", items: { type: "string" }, description: "skill keys" },
      ownedSkills: ownedSkillsArg("\u5F52\u5C5E\u6280\u80FD\uFF08\u6A21\u677F\u91CC\u542B SKILL.md \u5168\u6587\uFF09"),
      scope: scopeArg("Agent", "shared:agent:", "\u5168\u5C40 Agent \u8DE8\u5DE5\u4F5C\u533A\u5171\u4EAB\u3002")
    }, ["name"]), ["L0"], (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).create(restArgs(args)));
    tool("piline_agent_update", "\u7F16\u8F91 Agent\uFF08shared: \u514B\u9686\u53EA\u8BFB\uFF09\u3002scope=global \u6539\u5168\u5C40\u5171\u4EAB Agent\u3002", obj({
      agentId: str("agentId"),
      name: str("\u540D\u79F0"),
      displayName: str("\u663E\u793A\u540D"),
      role: str("\u89D2\u8272"),
      model: str("\u6A21\u578B"),
      models: { type: "array", items: { type: "string" }, description: "\u6A21\u578B\u5217\u8868\uFF08\u9996\u4E2A\u4E3A\u9ED8\u8BA4\uFF09" },
      basePrompt: str("\u63D0\u793A\u8BCD"),
      avatarColor: str("\u5934\u50CF\u8272"),
      avatarSeed: str("seed"),
      skills: { type: "array", items: { type: "string" } },
      ownedSkills: ownedSkillsArg("\u5F52\u5C5E\u6280\u80FD\uFF08\u6A21\u677F\u91CC\u542B SKILL.md \u5168\u6587\uFF1B\u4E0D\u4F20\uFF1D\u4FDD\u6301\u539F\u6837\uFF09"),
      scope: scopeArg("Agent", "shared:agent:", "\u5DE5\u4F5C\u533A\u8BED\u4E49\u4E0B\u5168\u5C40 Agent \u53EA\u8BFB\u3002")
    }, ["agentId"]), ["L0"], (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).update(restArgs(args)));
    tool("piline_agent_delete", "\u8F6F\u5220 Agent\uFF08deleted_at\uFF09\uFF1B\u88AB\u5DE5\u4F5C\u6D41/Task \u5F15\u7528\u65F6\u62D2\u7EDD\u3002\u5FC5\u987B\u5E26 confirm:true\uFF08\u5148\u5411\u7528\u6237\u786E\u8BA4\uFF09\u3002scope=global \u8F6F\u5220\u5168\u5C40\u5171\u4EAB Agent\u3002", obj({
      agentId: str("agentId"),
      confirm: { type: "boolean", description: "\u7528\u6237\u786E\u8BA4\u540E\u7F6E true" },
      scope: scopeArg("Agent", "shared:agent:", "\u5168\u5C40\u5F15\u7528\u6570\u4E3A\u5171\u4EAB\u56FE\u7248\u672C\u9ED8\u8BA4 L1\uFF0F\u8282\u70B9\u6307\u6D3E\u3002")
    }, ["agentId"]), ["L0"], (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).remove(restArgs(args)));
    tool(
      "piline_agent_validate",
      "\u6821\u9A8C Agent \u540D\u79F0/\u7C7B\u578B\u5B8C\u6574\u6027\u3002scope=global \u6821\u9A8C\u5168\u5C40\u5171\u4EAB Agent\u3002",
      obj({
        agentId: str("agentId"),
        scope: scopeArg("Agent", "shared:agent:", "\u53EA\u8BFB\u6821\u9A8C\u3002")
      }, ["agentId"]),
      ["L0"],
      (args, _exec, sessionId) => service.agentStore(args.scope, sessionId).validate(restArgs(args)),
      { write: false }
    );
    tool("piline_skill_save", "\u4FDD\u5B58\u4E00\u4E2A\u5DE5\u4F5C\u533A\u5F52\u5C5E\u6280\u80FD\u5230\u9879\u76EE .agents/skills/<name>/\uFF08\u539F\u5B50\u5199\uFF0C\u540C\u540D\u8986\u76D6\uFF09\u3002name \u53D6 SKILL.md \u6587\u4EF6\u5934\u7684 name\uFF1Bfiles \u5FC5\u987B\u542B SKILL.md\uFF0C\u5176\u4F59\u952E\u662F\u76F8\u5BF9\u8DEF\u5F84\u3002\u4E0E\u7CFB\u7EDF\u6280\u80FD/\u534F\u8BAE\u6280\u80FD\u540C\u540D\u4E00\u5F8B\u62D2\u7EDD\u3002", obj({
      name: str("\u76EE\u5F55\u540D\uFF08\u4EE5 SKILL.md \u6587\u4EF6\u5934\u7684 name \u4E3A\u51C6\uFF0C\u53EF\u7701\u7565\uFF09"),
      files: { type: "object", description: "\u76F8\u5BF9\u8DEF\u5F84 \u2192 \u6587\u672C\u5185\u5BB9\uFF1B\u5FC5\u987B\u542B SKILL.md", additionalProperties: { type: "string" } }
    }, ["files"]), ["L0"], (args, _exec, sessionId) => service.saveWorkspaceSkill(args, sessionId));
    tool("piline_skill_delete", "\u5220\u9664\u4E00\u4E2A\u5DE5\u4F5C\u533A\u5F52\u5C5E\u6280\u80FD\u76EE\u5F55\uFF1B\u4ECD\u88AB\u672C\u5DE5\u4F5C\u533A\u7684 Agent \u6216\u5DE5\u4F5C\u6D41\u8282\u70B9\u5F15\u7528\u65F6\u62D2\u7EDD\u5E76\u5217\u51FA\u5F15\u7528\u6765\u6E90\u3002", obj({
      name: str("\u6280\u80FD\u540D\uFF08SKILL.md \u6587\u4EF6\u5934\u7684 name\uFF09")
    }, ["name"]), ["L0"], (args, _exec, sessionId) => service.deleteWorkspaceSkill(args, sessionId));
    tool(
      "piline_workspace_prompt_get",
      "\u8BFB\u53D6\u672C\u9879\u76EE\u63D0\u793A\u8BCD\uFF08\u5DE5\u4F5C\u533A\u7EA7\u5BAA\u6CD5\u6587\u6863\uFF0C\u8FD0\u884C\u65F6\u4E09\u5C42\u63D0\u793A\u8BCD\u7684\u7B2C\u4E00\u5C42\uFF09\u3002\u672A\u914D\u7F6E\u8FD4\u56DE\u7A7A\u4E32\u3002\u53EA\u8BFB\u3002",
      obj({}),
      ["L0"],
      (_args, _exec, sessionId) => {
        service.ensure(sessionId);
        return { projectPrompt: service.projectPrompt() };
      },
      { write: false }
    );
    tool("piline_workspace_prompt_update", "\u5199\u5165/\u6E05\u9664\u672C\u9879\u76EE\u63D0\u793A\u8BCD\uFF08\u4E09\u5C42\u63D0\u793A\u8BCD\u7684\u7B2C\u4E00\u5C42\uFF1B\u7A7A\u4E32\uFF1D\u6E05\u9664\uFF09\u3002\u5FC5\u987B\u5148\u5411\u7528\u6237\u5C55\u793A\u5E76\u786E\u8BA4\u518D\u8C03\u7528\u3002\u53C2\u6570 { prompt }\uFF1A\u5B57\u7B26\u4E32\uFF0C\u2264131072 \u5B57\u7B26\uFF08UTF-16 \u8BA1\u957F\uFF09\uFF0C\u7EAF\u7A7A\u767D\u89C6\u4E3A\u7A7A\u4E32\uFF0C\u9664\u7EAF\u7A7A\u767D\u5916\u4E0D trim \u5185\u6587\u3002", obj({
      prompt: str("\u9879\u76EE\u63D0\u793A\u8BCD\u539F\u6587\uFF1B\u7A7A\u4E32\uFF1D\u6E05\u9664")
    }, ["prompt"]), ["L0"], (args, _exec, sessionId) => {
      const state = service.action({ sessionId, type: "workspace.prompt.save", payload: { prompt: args.prompt } });
      return { projectPrompt: state.workspaceSettings?.projectPrompt ?? "", projectPromptChars: state.workspaceSettings?.projectPromptChars ?? 0 };
    });
  };
  withService("tools", (svc) => registerTools(svc));
  withService("actionCards", (actionCards, scope) => {
    if (!actionCards || typeof actionCards.register !== "function") return;
    try {
      const details = {
        safeParse(value) {
          const ok = value && typeof value === "object" && typeof value.taskId === "string" && typeof value.nodeId === "string" && (!value.options || Array.isArray(value.options));
          return ok ? { success: true, data: value } : { success: false, error: new Error("invalid piline_gate details") };
        }
      };
      const register = () => actionCards.register({
        action: "piline_gate",
        details,
        verbs: { approve: { writes: true }, rework: { writes: true }, abort: { writes: true } },
        openPhases: ["pending"],
        statusGuidance: "PiLine \u4EBA\u5DE5\u95F8\u95E8\u5DF2\u6309\u7528\u6237\u9009\u62E9\u5199\u56DE\uFF1B\u4E0B\u4E00\u6B65\u7531\u5F15\u64CE dispatch \u63A8\u8FDB\u3002",
        statusFields: ["verdict", "taskId", "nodeId"],
        async act(agent, proposal, verb, payload) {
          const d = proposal?.details || {};
          if (!["approve", "rework", "abort"].includes(verb)) return { status: "refused", reason: "unavailable" };
          try {
            service.ensure(agent?.id ? String(agent.id) : void 0);
            const targetNodeId = payload && typeof payload.targetNodeId === "string" ? payload.targetNodeId : void 0;
            service.applyHumanGate({ taskId: d.taskId, nodeId: d.nodeId, verdict: verb, note: `Action Card ${verb}`, targetNodeId });
            const decision = {
              cardId: proposal.cardId,
              action: "piline_gate",
              phase: "decided",
              data: { verdict: verb, taskId: d.taskId, nodeId: d.nodeId }
            };
            actionCards.record(agent, decision);
            service.noteChange();
            return { status: "settled", decision };
          } catch (error) {
            return { status: "refused", reason: String(error?.message || error).slice(0, 300) };
          }
        }
      });
      const useScopeEffect = scope && typeof scope.effect === "function";
      const dispose = useScopeEffect ? scope.effect(register, "piline: actionCard piline_gate") : register();
      if (typeof dispose === "function") track(dispose);
    } catch (error) {
      console.warn("[piline] actionCards register skipped:", error?.message || error);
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
  registerAutomation
};
