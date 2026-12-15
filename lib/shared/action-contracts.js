const s = (required = false) => ({ kind: "string", required });
const n = (required = false) => ({ kind: "number", required });
const b = (required = false) => ({ kind: "boolean", required });
const a = (required = false) => ({ kind: "array", required });
const o = (required = false) => ({ kind: "object", required });
const ACTION_PAYLOAD_SCHEMAS = {
  // —— GLOBAL（11 条；shared 与 workspace 同名共用） ——
  "skills.stats": {},
  "skill.read": { name: s(true) },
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
  "task.gate": { taskId: s(true), verdict: s(true) },
  "ask.answer": { messageId: s(true), answer: s(true) },
  "ask.batchAnswer": { batchId: s(true), answers: a(true) },
  "task.complete": { taskId: s(true), nodeId: s(true), evidence: s() },
  "task.terminate": { taskId: s(true) },
  "task.rework": { taskId: s(true), nodeId: s(true) },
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
const KIND_OF = (v) => {
  if (typeof v === "string") return "string";
  if (typeof v === "number") return "number";
  if (typeof v === "boolean") return "boolean";
  if (Array.isArray(v)) return "array";
  if (v && typeof v === "object") return "object";
  return null;
};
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
export {
  ACTION_PAYLOAD_SCHEMAS,
  validateActionPayload
};
