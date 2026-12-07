import { PilineError } from "./service.js";
import { createDispatcher } from "./dispatch.js";
const OUT = { type: "object" };
const render = (_args, value) => [{ type: "text", text: JSON.stringify(value ?? {}) }];
const output = { schema: OUT, render };
const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const str = (description, extra = {}) => ({ type: "string", description, ...extra });
function registerAutomation(ctx, service) {
  const disposers = [];
  const track = (fn) => {
    if (typeof fn === "function") disposers.push(fn);
    return fn;
  };
  const toolsService = ctx.get?.("tools") || ctx.tools || null;
  if (!toolsService || typeof toolsService.register !== "function") {
    console.warn("[piline] ctx.tools unavailable; piline_* Tools not registered (routes/hooks/dispatch still active)");
  }
  service.attachRuntime({
    subagents: ctx.get?.("subagents"),
    agents: ctx.get?.("agents"),
    userQuestions: ctx.get?.("userQuestions"),
    continuableProvider: void 0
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
  const visibleFor = (...roles) => (context) => {
    try {
      return roles.includes(service.roleOf(context.agent.id).role);
    } catch {
      return false;
    }
  };
  const tool = (name, description, parameters, roles, handler, { write = true } = {}, ..._legacy) => {
    if (!toolsService || typeof toolsService.register !== "function") return;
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
            const value = await handler(args || {}, exec, sessionId);
            service.auditWrite(sessionId, name, args, true, "", exec?.callId);
            if (write) service.noteChange();
            return value;
          } catch (error) {
            service.auditWrite(sessionId, name, args, false, error?.message || String(error), exec?.callId);
            throw error;
          }
        }
      }, { when: visibleFor(...roles) });
    } catch (error) {
      console.warn(`[piline] tool ${name} registration failed: ${error?.message || error}`);
      return;
    }
    track(dispose);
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
    graphId: str("\u5DE5\u4F5C\u6D41 graphId\uFF08shared:graph: \u524D\u7F00\u4F1A\u81EA\u52A8\u514B\u9686\uFF09"),
    title: str("\u4EFB\u52A1\u6807\u9898"),
    description: str("\u4EFB\u52A1\u63CF\u8FF0\uFF08\u5FC5\u586B\uFF09"),
    priority: { type: "integer", description: "\u4F18\u5148\u7EA7 P0..P4 -> 0..4\uFF0C\u9ED8\u8BA4 2" },
    cycle: str("Cycle \u540D\u79F0\u5FEB\u7167\uFF0C\u53EF\u9009"),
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
    return { tasks: tasks.map((t) => ({ id: t.id, displayId: t.displayId, title: t.title, status: t.status, priority: t.priority, cycle: t.cycle, revision: t.revision, graphName: t.graphName })) };
  }, { write: false });
  tool(
    "piline_agent_tree",
    "\u8BFB\u53D6\u5F53\u524D\u5DE5\u4F5C\u533A Agent \u6811\uFF08L0\u2192L1\u2192L2 \u5168\u6811\uFF0C\u542B sessionId/name/role/tier/parentSessionId/taskId/nodeId/status\uFF09\u3002",
    obj({}),
    ["L0", "L1"],
    (_args, _exec, sessionId) => ({ agentTree: service.state(sessionId).agentTree }),
    ["L0", "L1"],
    { write: false }
  );
  const lifecycle = (name, description, fn) => tool(
    name,
    description,
    obj({ taskId: str("Task id") }, ["taskId"]),
    ["L0"],
    async (args) => ({ state: await Promise.resolve(fn(args)) })
  );
  lifecycle(
    "piline_pause",
    "\u6682\u505C Task\uFF08\u72B6\u6001 blocked/paused\uFF1B\u53EA\u80FD\u7531 Node \u52A8\u4F5C\u6062\u590D\u63A8\u8FDB\u8BED\u4E49\uFF0C\u672C\u5DE5\u5177\u53EA\u505C\u63A8\u8FDB\uFF09\u3002",
    (args) => service.pauseTask(args).tasks
  );
  lifecycle("piline_resume", "\u6062\u590D\u5DF2\u6682\u505C\u7684 Task\u3002", (args) => service.resumeTask(args).tasks);
  lifecycle("piline_stop", "\u7EC8\u6B62 Task\uFF08\u7EC8\u6001\uFF0C\u64A4\u9500 pending dispatch\uFF1B\u4E0D\u53EF\u9006\uFF09\u3002", (args) => service.terminateTask(args).tasks);
  lifecycle("piline_task_archive", "\u5F52\u6863 Task\uFF08\u8F6F\u5220\uFF1Aarchived_at \u7F6E\u4F4D\uFF0C\u4E0D\u7269\u7406\u5220\u9664\uFF1B\u987B\u5148\u5411\u7528\u6237\u786E\u8BA4\uFF09\u3002", (args) => service.archiveTaskUI(args).tasks);
  tool("piline_task_get", "\u8BFB\u53D6\u81EA\u5DF1\u7ED1\u5B9A\u7684 Task\uFF1A\u5B57\u6BB5\u3001\u5F53\u524D Node\u3001ready/blocked\u3001\u6700\u8FD1\u8BC1\u636E\u4E0E revision\u3002\u4E0D\u8FD4\u56DE\u6574\u5E93\u3002", obj({
    nodeId: str("\u53EF\u9009\uFF1A\u53EA\u770B\u67D0\u4E2A Node")
  }), ["L1", "L2"], async (_args, _exec, sessionId) => {
    const actor = service.requireTaskActor(sessionId, ["L1", "L2"]);
    const t = service.taskById(actor.taskId);
    const nodes = service.db.prepare("SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ORDER BY n.display_id").all(t.id);
    const artifacts = service.db.prepare("SELECT id,kind,title,created_at FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10").all(t.id);
    return {
      task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
      nodes: nodes.map((n) => ({ id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName })),
      artifacts,
      boundRole: actor.role,
      sessionId: actor.sessionId
    };
  }, ["L1", "L2"], { write: false });
  tool("piline_task_update", "\u4FEE\u6539 Task \u5185\u5BB9\u5B57\u6BB5\uFF08title/description/priority/cycle\uFF09\uFF1B\u5E26 baseRevision \u4E50\u89C2\u9501\u3002status/outcome \u7B49\u4E0D\u53EF\u6539\u3002", obj({
    title: str("\u65B0\u6807\u9898"),
    description: str("\u65B0\u63CF\u8FF0"),
    priority: { type: "integer", description: "P0..P4 -> 0..4" },
    cycle: str("Cycle \u540D\u79F0\u5FEB\u7167"),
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
  tool("piline_node_complete", "\u5B8C\u6210 Node\uFF1B\u5FC5\u987B\u5E26 evidence\uFF08\u8BC1\u636E\uFF09\u3002human Node \u4E00\u5F8B\u62D2\u7EDD\uFF08\u8D70 piline_human_gate \u6216 UI\uFF09\u3002\u5B8C\u6210\u540E\u5F15\u64CE\u81EA\u52A8\u63A8\u8FDB\u4E0B\u4E00\u8282\u70B9\u3002", obj({
    nodeId: str("Node id"),
    evidence: str("\u8BC1\u636E\uFF1A\u7ED3\u8BBA+\u8DEF\u5F84/\u8BFB\u6570")
  }, ["nodeId", "evidence"]), ["L1", "L2"], (args, _exec, sessionId) => service.completeNode(sessionId, args));
  tool("piline_node_block", "\u6807\u8BB0 Node \u4E3A external/failed \u963B\u585E\u5E76\u901A\u77E5 L1\uFF1Bhuman \u95F8\u95E8\u4E0D\u5141\u8BB8 Agent \u4EE3\u505A\u3002", obj({
    nodeId: str("Node id"),
    reason: str("external | failed"),
    note: str("\u8865\u5145\u8BF4\u660E")
  }, ["nodeId", "reason"]), ["L1", "L2"], (args, _exec, sessionId) => service.blockNode(sessionId, args));
  tool("piline_node_rework", "\u663E\u5F0F\u8FD4\u5DE5\u5230\u76EE\u6807 Node\uFF08\u4EC5 L1\uFF09\uFF1B\u6821\u9A8C rework \u8FB9\u4E0E max_iterations\u3002", obj({
    nodeId: str("\u8981\u8FD4\u5DE5\u5230\u7684\u76EE\u6807 Node id")
  }, ["nodeId"]), ["L1"], (args, _exec, sessionId) => ({ state: service.reworkNode(sessionId, args).tasks }));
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
    agentId: str("\u53EF\u9009\uFF1APiLine agent\uFF08tier L2/both\uFF09")
  }, ["childSessionId"]), ["L1"], (args, exec, sessionId) => service.bindL2(sessionId, args));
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
    const fence = "```action-card\n" + JSON.stringify({
      action: "piline_gate",
      title: String(args.title || `\u4EBA\u5DE5\u8282\u70B9\u300C${n.name}\u300D\u5F85\u88C1\u51B3`),
      brief: String(args.brief || "\u8BF7\u9009\u62E9\u901A\u8FC7\u3001\u6253\u56DE\u6216\u7EC8\u6B62\uFF1B\u9009\u62E9\u540E\u4F1A\u5199\u56DE PiLine\u3002"),
      details: { taskId: actor.taskId, nodeId: n.id, options: ["approve", "rework", "abort"] }
    }) + "\n```";
    const instruction = [
      `PiLine \u4EBA\u5DE5\u95F8\u95E8\u9700\u8981\u7528\u6237\u88C1\u51B3\uFF1ATask ${actor.taskId} / Node ${n.name}\u3002`,
      "\u8BF7\u5728\u6700\u7EC8\u56DE\u7B54\u4E2D\u539F\u6837\u8F93\u51FA\u4E0B\u9762\u8FD9\u4E2A fenced block\uFF08\u653E\u5728\u9876\u5C42\uFF0C\u4E0D\u8981\u589E\u5220 JSON \u5B57\u6BB5\uFF1B\u8FD9\u662F\u7ED9\u7528\u6237\u70B9\u9009\u7684 Action Card\uFF09\uFF1A",
      fence
    ].join("\n\n");
    await sub.sendMessage(exec.agent, root.id, [{ type: "text", text: instruction }], { signal: exec.signal });
    return { requested: true, taskId: actor.taskId, nodeId: n.id, action: "piline_gate" };
  });
  tool("piline_ask_user", "\u5411\u7528\u6237\u53D1\u8D77\u9009\u62E9\u9898/\u81EA\u5B9A\u4E49\u8F93\u5165\uFF08\u804A\u5929\u5185\u56DE\u7B54\uFF09\uFF1B\u8FD4\u56DE\u7528\u6237\u7684\u9009\u62E9\u3002", obj({
    question: str("\u95EE\u9898"),
    header: str("\u77ED\u6807\u9898"),
    detail: str("\u8865\u5145\u8BF4\u660E"),
    multiSelect: { type: "boolean", description: "\u5141\u8BB8\u591A\u9009" },
    options: { type: "array", items: { type: "object", properties: { label: str("\u9009\u9879"), description: str("\u8BF4\u660E") }, required: ["label"] }, description: "2-4 \u4E2A\u9009\u9879" }
  }, ["question"]), ["L1", "L2"], async (args, exec) => {
    const options = (Array.isArray(args.options) ? args.options : []).filter((o) => o?.label).slice(0, 4);
    const answer = await askUser(exec, [{
      id: "q1",
      question: String(args.question),
      header: args.header || "PiLine \u63D0\u95EE",
      detail: args.detail,
      multiSelect: Boolean(args.multiSelect),
      options: options.length ? options : void 0
    }]);
    return answer;
  });
  tool("piline_human_gate", "\uFF08\u4EC5 L1\uFF09\u4EBA\u5DE5\u95F8\u95E8\uFF1A\u5411\u7528\u6237\u5C55\u793A\u300C\u901A\u8FC7/\u6253\u56DE/\u7EC8\u6B62\u300D\u4E09\u9009\u4E00\u5E76\u5E94\u7528\u7ED3\u679C\uFF1BAgent \u4E0D\u5F97\u4EE3\u505A\uFF0C\u9009\u9879\u7531\u7528\u6237\u70B9\u9009\u3002", obj({
    nodeId: str("\u4EBA\u5DE5 Node id"),
    question: str("\u5C55\u793A\u7ED9\u7528\u6237\u7684\u95EE\u9898")
  }, ["nodeId"]), ["L1"], async (args, exec, sessionId) => {
    const actor = service.requireTaskActor(sessionId, ["L1"]);
    const n = service.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(String(args.nodeId), actor.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    if (n.kind !== "human") throw new PilineError("gate/not-human", "\u4EBA\u5DE5\u95F8\u95E8\u53EA\u9002\u7528\u4E8E human Node\u3002", 400);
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
    return { verdict, applied: service.applyHumanGate({ taskId: actor.taskId, nodeId: n.id, verdict }) };
  });
  const act = (sessionId, type, payload) => service.action({ sessionId, type, payload });
  const graphsOf = (sessionId) => service.state(sessionId).graphs;
  const agentsOf = (sessionId) => service.state(sessionId).agents;
  tool(
    "piline_workflow_list",
    "\u5217\u51FA\u5DE5\u4F5C\u6D41\uFF08\u542B\u7248\u672C/\u72B6\u6001/\u8282\u70B9\u6570\uFF09\u3002",
    obj({}),
    ["L0"],
    (_args, _exec, sessionId) => ({ graphs: graphsOf(sessionId).map((g) => ({ id: g.id, key: g.key, name: g.name, versionId: g.versionId, version: g.version, status: g.versionStatus, nodes: g.nodes?.length || 0 })) }),
    ["L0"],
    { write: false }
  );
  tool(
    "piline_workflow_get",
    "\u8BFB\u53D6\u5DE5\u4F5C\u6D41\u8BE6\u60C5\uFF1A\u8282\u70B9\u3001\u8FB9\u3001\u6307\u6D3E\u3002",
    obj({ graphId: str("graphId") }, ["graphId"]),
    ["L0"],
    (args, _exec, sessionId) => ({ graph: graphsOf(sessionId).find((g) => g.id === args.graphId || g.key === args.graphId) || null }),
    ["L0"],
    { write: false }
  );
  tool(
    "piline_workflow_create",
    "\u65B0\u5EFA\u5DE5\u4F5C\u6D41\u8349\u7A3F\uFF08Start+End\uFF09\u3002",
    obj({ name: str("\u540D\u79F0"), description: str("\u63CF\u8FF0") }, ["name"]),
    ["L0"],
    (args, _exec, sessionId) => ({ graphs: act(sessionId, "graph.create", args).graphs })
  );
  tool("piline_workflow_update", "\u4FDD\u5B58\u8349\u7A3F\u8282\u70B9/\u8FB9/\u6307\u6D3E\uFF08published \u7248\u672C\u4E0D\u53EF\u53D8\uFF0C\u5148 newDraft\uFF09\u3002", obj({
    versionId: str("\u7248\u672C id"),
    nodes: { type: "array", description: "\u8282\u70B9\u6570\u7EC4\uFF08key/name/nodeRole/kind/x/y/prompt/assigneeKind/agentId\uFF09" },
    edges: { type: "array", description: "\u8FB9\u6570\u7EC4\uFF08fromKey/toKey/kind/guardJson/maxIterations\uFF09" },
    name: str("\u53EF\u9009\uFF1A\u6539\u5DE5\u4F5C\u6D41\u540D"),
    defaultL1AgentId: str("\u53EF\u9009\uFF1A\u9ED8\u8BA4 L1 agent")
  }, ["versionId"]), ["L0"], (args, _exec, sessionId) => ({ graphs: act(sessionId, "graph.save", args).graphs }));
  tool(
    "piline_workflow_publish",
    "\u53D1\u5E03\u7248\u672C\uFF08\u6821\u9A8C Start/End\u3001\u8FDE\u901A\u6027\uFF09\u3002\u53D1\u5E03\u540E\u4E0D\u53EF\u53D8\u3002",
    obj({ versionId: str("\u7248\u672C id") }, ["versionId"]),
    ["L0"],
    (args, _exec, sessionId) => ({ graphs: act(sessionId, "graph.publish", args).graphs })
  );
  tool(
    "piline_workflow_validate",
    "\u53D1\u5E03\u9884\u68C0\uFF1A\u8FDE\u901A\u6027\u3001Start/End\u3001\u6307\u6D3E\u3001\u9ED8\u8BA4 L1\uFF1B\u4E0D\u843D\u4EFB\u4F55\u5199\u3002",
    obj({ versionId: str("\u7248\u672C id") }, ["versionId"]),
    ["L0"],
    (args, _exec, sessionId) => {
      service.ensure(sessionId);
      return service.validateGraph(args.versionId);
    },
    ["L0"],
    { write: false }
  );
  tool("piline_workflow_delete", "\u5F52\u6863\u5DE5\u4F5C\u6D41\uFF08\u8F6F\u5220\uFF09\uFF1B\u88AB Task \u5F15\u7528\u65F6\u62D2\u7EDD\u3002\u5FC5\u987B\u5E26 confirm:true\uFF08\u5148\u5411\u7528\u6237\u786E\u8BA4\uFF09\u3002", obj({
    graphId: str("graphId"),
    confirm: { type: "boolean", description: "\u7528\u6237\u786E\u8BA4\u540E\u7F6E true" }
  }, ["graphId"]), ["L0"], (args, _exec, sessionId) => {
    if (!args.confirm) return { confirmationNeeded: true, message: `\u5C06\u5F52\u6863\u5DE5\u4F5C\u6D41 ${args.graphId}\uFF1B\u8BF7\u5411\u7528\u6237\u786E\u8BA4\u540E\u5E26 confirm:true \u91CD\u8BD5\u3002` };
    service.ensure(sessionId);
    const g = service.db.prepare("SELECT * FROM graphs WHERE id=?").get(String(args.graphId));
    if (!g) throw new PilineError("graph/not-found", "Workflow not found.", 404);
    const used = service.db.prepare("SELECT count(*) n FROM tasks WHERE graph_id=?").get(g.id).n;
    if (used) throw new PilineError("graph/in-use", `\u88AB ${used} \u4E2A Task \u5F15\u7528\uFF0C\u7981\u6B62\u5220\u9664\u3002`, 409);
    service.db.prepare("UPDATE graphs SET archived_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(g.id);
    return { archived: g.id };
  });
  tool(
    "piline_workflow_clone",
    "\u514B\u9686\u5DE5\u4F5C\u6D41\u4E3A\u53EF\u7F16\u8F91\u526F\u672C\uFF08export/import \u901A\u9053\uFF09\u3002",
    obj({ graphId: str("graphId") }, ["graphId"]),
    ["L0"],
    (args, _exec, sessionId) => {
      const exported = service.exportWorkflow({ graphId: args.graphId, sessionId });
      return service.importWorkflow({ workflow: exported, sessionId });
    }
  );
  tool(
    "piline_workflow_import",
    "\u5BFC\u5165 piline.workflow JSON\u3002",
    obj({ workflow: { type: "object", description: "piline.workflow \u6587\u4EF6\u5185\u5BB9" } }, ["workflow"]),
    ["L0"],
    (args, _exec, sessionId) => ({ graphs: service.importWorkflow({ workflow: args.workflow, sessionId }).graphs })
  );
  tool(
    "piline_workflow_export",
    "\u5BFC\u51FA piline.workflow JSON\uFF08\u81EA\u5305\u542B\uFF0C\u65E0\u5185\u90E8 id\uFF09\u3002",
    obj({ graphId: str("graphId") }, ["graphId"]),
    ["L0"],
    (args, _exec, sessionId) => service.exportWorkflow({ graphId: args.graphId, sessionId }),
    ["L0"],
    { write: false }
  );
  tool(
    "piline_agent_list",
    "\u5217\u51FA Agent\uFF08\u542B tier/role/model/skills\uFF09\u3002",
    obj({}),
    ["L0"],
    (_args, _exec, sessionId) => ({ agents: agentsOf(sessionId).map((a) => ({ id: a.id, name: a.name, displayName: a.displayName, role: a.role, tier: a.tier, kind: a.kind, model: a.model, skills: a.skills })) }),
    ["L0"],
    { write: false }
  );
  tool(
    "piline_agent_get",
    "\u8BFB\u53D6\u5355\u4E2A Agent\u3002",
    obj({ agentId: str("agentId") }, ["agentId"]),
    ["L0"],
    (args, _exec, sessionId) => ({ agent: agentsOf(sessionId).find((a) => a.id === args.agentId || a.name === args.agentId || a.sourceId === args.agentId) || null }),
    ["L0"],
    { write: false }
  );
  tool("piline_agent_create", "\u65B0\u5EFA Agent\uFF08kind agent/human\uFF1Btier L1|L2|both|human\uFF09\u3002", obj({
    name: str("\u540D\u79F0"),
    displayName: str("\u663E\u793A\u540D"),
    role: str("\u89D2\u8272\u8BF4\u660E"),
    tier: str("L1|L2|both|human"),
    model: str("\u6A21\u578B"),
    basePrompt: str("\u57FA\u7840\u63D0\u793A\u8BCD"),
    avatarColor: str("\u5934\u50CF\u8272"),
    avatarSeed: str("\u5934\u50CF seed"),
    skills: { type: "array", items: { type: "string" }, description: "skill keys" }
  }, ["name"]), ["L0"], (args, _exec, sessionId) => ({ agents: act(sessionId, "agent.create", args).agents }));
  tool("piline_agent_update", "\u7F16\u8F91 Agent\uFF08shared: \u514B\u9686\u53EA\u8BFB\uFF09\u3002L1 \u6863\u4F4D\u5B88\u536B\uFF1A\u9ED8\u8BA4 L1/\u88AB Task \u6301\u6709\u7684 agent \u4E0D\u80FD\u964D\u4E3A\u7EAF L2\u3002", obj({
    agentId: str("agentId"),
    name: str("\u540D\u79F0"),
    displayName: str("\u663E\u793A\u540D"),
    role: str("\u89D2\u8272"),
    tier: str("tier"),
    model: str("\u6A21\u578B"),
    basePrompt: str("\u63D0\u793A\u8BCD"),
    avatarColor: str("\u5934\u50CF\u8272"),
    avatarSeed: str("seed"),
    skills: { type: "array", items: { type: "string" } }
  }, ["agentId"]), ["L0"], (args, _exec, sessionId) => ({ agents: act(sessionId, "agent.save", args).agents }));
  tool("piline_agent_delete", "\u8F6F\u5220 Agent\uFF08deleted_at\uFF09\uFF1B\u88AB\u5DE5\u4F5C\u6D41/Task \u5F15\u7528\u65F6\u62D2\u7EDD\u3002\u5FC5\u987B\u5E26 confirm:true\uFF08\u5148\u5411\u7528\u6237\u786E\u8BA4\uFF09\u3002", obj({
    agentId: str("agentId"),
    confirm: { type: "boolean", description: "\u7528\u6237\u786E\u8BA4\u540E\u7F6E true" }
  }, ["agentId"]), ["L0"], (args, _exec, sessionId) => {
    if (!args.confirm) return { confirmationNeeded: true, message: `\u5C06\u8F6F\u5220 Agent ${args.agentId}\uFF1B\u8BF7\u5411\u7528\u6237\u786E\u8BA4\u540E\u5E26 confirm:true \u91CD\u8BD5\u3002` };
    service.ensure(sessionId);
    const a = service.db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL").get(String(args.agentId));
    if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
    const refs = service.db.prepare("SELECT (SELECT count(*) FROM graph_versions WHERE default_l1_agent_id=?)+(SELECT count(*) FROM tasks WHERE l1_agent_id=?)+(SELECT count(*) FROM node_assignments WHERE agent_id=?) n").get(a.id, a.id, a.id).n;
    if (refs) throw new PilineError("agent/in-use", `\u88AB ${refs} \u5904\u5F15\u7528\uFF08\u7248\u672C\u9ED8\u8BA4 L1/Task/\u8282\u70B9\u6307\u6D3E\uFF09\uFF0C\u7981\u6B62\u5220\u9664\u3002`, 409);
    service.db.prepare("UPDATE agents SET deleted_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(a.id);
    return { deleted: a.id };
  });
  tool(
    "piline_agent_validate",
    "\u6821\u9A8C Agent \u6863\u4F4D/\u89D2\u8272/skills \u5B8C\u6574\u6027\u3002",
    obj({ agentId: str("agentId") }, ["agentId"]),
    ["L0"],
    (args, _exec, sessionId) => {
      const a = agentsOf(sessionId).find((x) => x.id === args.agentId || x.name === args.agentId) || null;
      if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
      const issues = [];
      if (!a.name) issues.push("name missing");
      if (a.kind === "agent" && !["L1", "L2", "both"].includes(a.tier)) issues.push(`invalid tier ${a.tier}`);
      if (a.kind === "human" && a.tier !== "human") issues.push("human agent must have tier human");
      if (a.tier === "L1" && !a.basePrompt) issues.push("L1 agent without base prompt");
      return { agentId: a.id, ok: issues.length === 0, issues };
    },
    ["L0"],
    { write: false }
  );
  const actionCards = ctx.get?.("actionCards") || null;
  if (actionCards && typeof actionCards.register === "function") {
    try {
      const details = {
        safeParse(value) {
          const ok = value && typeof value === "object" && typeof value.taskId === "string" && typeof value.nodeId === "string" && (!value.options || Array.isArray(value.options));
          return ok ? { success: true, data: value } : { success: false, error: new Error("invalid piline_gate details") };
        }
      };
      track(actionCards.register({
        action: "piline_gate",
        details,
        verbs: { approve: { writes: true }, rework: { writes: true }, abort: { writes: true } },
        openPhases: ["pending"],
        statusGuidance: "PiLine \u4EBA\u5DE5\u95F8\u95E8\u5DF2\u6309\u7528\u6237\u9009\u62E9\u5199\u56DE\uFF1B\u4E0B\u4E00\u6B65\u7531\u5F15\u64CE dispatch \u63A8\u8FDB\u3002",
        statusFields: ["verdict", "taskId", "nodeId"],
        async act(agent, proposal, verb) {
          const d = proposal?.details || {};
          if (!["approve", "rework", "abort"].includes(verb)) return { status: "refused", reason: "unavailable" };
          try {
            service.ensure(agent?.id ? String(agent.id) : void 0);
            service.applyHumanGate({ taskId: d.taskId, nodeId: d.nodeId, verdict: verb, note: `Action Card ${verb}` });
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
      }));
    } catch (error) {
      console.warn("[piline] actionCards register skipped:", error?.message || error);
    }
  }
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
