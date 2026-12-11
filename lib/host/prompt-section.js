import { resolve } from "node:path";
import { PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_NODE_TITLE, PROMPT_LAYER_PROJECT_TITLE } from "./domain/task-engine.js";
import { agentBasePrompt, projectPromptOfDb } from "./domain/skills-config.js";
const PROJECT_CONTEXT_SECTION_NAME = "piline/project-context";
const PROJECT_CONTEXT_SECTION_ORDER = 4e3;
const warned = /* @__PURE__ */ new Set();
const warnOnce = (msg) => {
  if (!warned.has(msg)) {
    warned.add(msg);
    console.warn(msg);
  }
};
function registerProjectPromptSection(ctx, service) {
  let sp;
  try {
    sp = ctx?.systemPrompt;
  } catch (error) {
    service?.recordPromptSection?.("unavailable", `ctx.systemPrompt 读取失败：${error?.message || error}`);
    warnOnce("[piline] systemPrompt service unreadable; piline/project-context section not registered");
    return null;
  }
  if (!sp || typeof sp.section !== "function") {
    service?.recordPromptSection?.("unavailable", "宿主没有可用的 ctx.systemPrompt 服务（或签名不符）");
    warnOnce("[piline] systemPrompt service unavailable; piline/project-context section not registered");
    return null;
  }
  try {
    const dispose = sp.section({
      name: PROJECT_CONTEXT_SECTION_NAME,
      order: PROJECT_CONTEXT_SECTION_ORDER,
      interpolate: false,
      text: (assemblyContext) => projectContextSectionText(service, assemblyContext)
    });
    service?.recordPromptSection?.("registered");
    return typeof dispose === "function" ? dispose : null;
  } catch (error) {
    service?.recordPromptSection?.("failed", error?.message || error);
    warnOnce(`[piline] piline/project-context section registration failed: ${error?.message || error}`);
    return null;
  }
}
function projectContextSectionText(service, assemblyContext) {
  try {
    const session = assemblyContext?.session;
    const cwd = session?.header?.cwd;
    if (typeof cwd !== "string" || cwd.trim() === "") return "";
    const abs = resolve(String(cwd));
    let hit = null;
    for (const store of service.stores.values()) {
      const root = resolve(String(store?.workspace?.path ?? ""));
      if (root && (abs === root || abs.startsWith(root + "/"))) {
        hit = store;
        break;
      }
    }
    if (!hit) return "";
    const parts = [];
    const projectPrompt = projectPromptOfDb(hit.db);
    if (projectPrompt.trim() !== "") parts.push(`${PROMPT_LAYER_PROJECT_TITLE}
${projectPrompt}`);
    const sessionId = String(session.id ?? "");
    if (sessionId) {
      const binding = hit.db.prepare("SELECT node_id,agent_id FROM agent_sessions WHERE session_id=?").get(sessionId);
      if (binding) {
        const agentRow = binding.agent_id ? hit.db.prepare("SELECT * FROM agents WHERE id=?").get(binding.agent_id) : null;
        const agentPrompt = agentBasePrompt(agentRow);
        if (agentPrompt !== "") parts.push(`${PROMPT_LAYER_AGENT_TITLE}
${agentPrompt}`);
        const nodeRow = binding.node_id ? hit.db.prepare("SELECT prompt FROM nodes WHERE id=?").get(binding.node_id) : null;
        const nodePrompt = typeof nodeRow?.prompt === "string" ? nodeRow.prompt : "";
        if (nodePrompt.trim() !== "") parts.push(`${PROMPT_LAYER_NODE_TITLE}
${nodePrompt}`);
      }
    }
    return parts.join("\n\n");
  } catch (error) {
    warnOnce(`[piline] piline/project-context section text failed: ${error?.message || error}`);
    service?.recordPromptSectionTextError?.(error?.message || error);
    return "";
  }
}
export {
  PROJECT_CONTEXT_SECTION_NAME,
  PROJECT_CONTEXT_SECTION_ORDER,
  projectContextSectionText,
  registerProjectPromptSection
};
