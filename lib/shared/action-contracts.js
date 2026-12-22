const s = (required = false) => ({ kind: "string", required });
const b = (required = false) => ({ kind: "boolean", required });
const a = (required = false) => ({ kind: "array", required });
const o = (required = false) => ({ kind: "object", required });
const ACTION_PAYLOAD_SCHEMAS = {
  // —— GLOBAL（12 条；shared 与 workspace 同名共用） ——
  "skills.stats": {},
  "skill.read": { name: s(true) },
  "link.open": { kind: s(true), url: s(), path: s(), workspacePath: s(), forceSystem: b() },
  "host.addresses": {},
  "agent.avatar": { agentId: s(true), seed: s(true) },
  "agent.save": { agentId: s(true) },
  "agent.create": { name: s(true) },
  "agent.delete": { agentId: s(true), confirm: b() },
  "graph.create": { name: s(true) },
  "graph.newDraft": { graphId: s(true) },
  "graph.save": { versionId: s(true) },
  "graph.publish": { versionId: s(true) },
  "graph.archive": { graphId: s(), confirm: b() },
  // —— WORKSPACE ——
  "piline.diagnostics": {},
  "task.create": { graphId: s(true), title: s(true) },
  "task.run": { taskId: s(), graphId: s(), title: s(), description: s(), sessionModels: o() },
  "task.start": { taskId: s(true) },
  "task.update": { taskId: s(true) },
  "task.dir": { taskId: s(true) },
  "task.timeline": { taskId: s(true), cursor: s(), limit: s(), kind: s() },
  "task.note.get": { taskId: s(true) },
  "task.note.set": { taskId: s(true), patch: o(true) },
  "file.open": { taskId: s(true), path: s(true) },
  "task.columns.get": { taskId: s(true) },
  "task.columns.set": { taskId: s(), columns: a(true) },
  "workspace.prompt.save": { prompt: s() },
  "workspace.prompt.preview": {},
  "skill.save": { files: o(true), name: s() },
  "skill.delete": { name: s(true) },
  "skill.list": {},
  "config.status": {},
  "config.export": {},
  "config.import": { agents: a(), workflows: a() },
  "skill.get": { name: s(true) },
  "workspace.defaultL1Agent.set": { agentId: s() },
  "workspace.taskDirs.get": {},
  "task.archive": { taskId: s(true) },
  "task.pause": { taskId: s(true) },
  "task.resume": { taskId: s(true) },
  "task.gate": { taskId: s(true), verdict: s(true), feedback: s(false) },
  "ask.answer": { messageId: s(true), answer: s(true) },
  "ask.batchAnswer": { batchId: s(true), answers: a(true) },
  "task.complete": { taskId: s(true), nodeId: s(true), evidence: s() },
  "task.terminate": { taskId: s(true) },
  "task.rework": { taskId: s(true), nodeId: s(true) },
  "task.upgrade": { taskId: s(true), versionId: s(), confirm: b() },
  "node.resolveBlocked": { taskId: s(true), action: s(true) },
  "ask.ignore": { batchId: s(true) },
  "workflow.instantiate": { graphId: s(), globalId: s() },
  "agent.chats": {},
  "agent.chat.preview": {},
  "agent.chat.start": { agentId: s(), scope: s(), model: s(), reasoningEffort: s(), message: s() },
  "agent.session.archive": { id: s() },
  "agent.session.unarchive": { id: s() },
  "agent.instantiate": { agentId: s(), globalId: s() }
};
const KIND_OF = (v) => Array.isArray(v) ? "array" : ["string", "number", "boolean"].includes(typeof v) ? typeof v : v && typeof v === "object" ? "object" : null;
function validateActionPayload(type, payload, schema = ACTION_PAYLOAD_SCHEMAS[type]) {
  if (!schema) return null;
  const p = payload && typeof payload === "object" ? payload : {};
  for (const [field, spec] of Object.entries(schema)) {
    const v = p[field];
    if (v === void 0 || v === null || v === "") {
      if (spec.required) return `payload.${field} is required (${spec.kind})`;
      continue;
    }
    if (KIND_OF(v) !== spec.kind) return `payload.${field} must be ${spec.kind}`;
  }
  return null;
}
const READONLY_GLOBAL_ACTIONS = /* @__PURE__ */ new Set(["skills.stats", "skill.read", "link.open", "host.addresses"]);
const READONLY_WORKSPACE_ACTIONS = /* @__PURE__ */ new Set([
  "skills.stats",
  "skill.read",
  "skill.get",
  "skill.list",
  "task.dir",
  "task.note.get",
  "task.columns.get",
  "workspace.prompt.preview",
  "config.status",
  "piline.diagnostics",
  "workspace.taskDirs.get",
  "agent.chats",
  "agent.chat.preview",
  "task.timeline"
]);
function isReadonlyAction(scope, type, payload) {
  const t = String(type || "");
  if (scope === "global") return READONLY_GLOBAL_ACTIONS.has(t);
  if (READONLY_WORKSPACE_ACTIONS.has(t)) return true;
  return t === "file.open" && (Boolean(payload?.probe) || !payload?.mode || payload.mode === "probe");
}
export {
  ACTION_PAYLOAD_SCHEMAS,
  READONLY_GLOBAL_ACTIONS,
  READONLY_WORKSPACE_ACTIONS,
  isReadonlyAction,
  validateActionPayload
};
