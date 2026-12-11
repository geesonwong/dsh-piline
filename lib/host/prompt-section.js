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
  } catch (e) {
    service?.recordPromptSection?.("unavailable", `ctx.systemPrompt 读取失败：${e?.message || e}`);
    warnOnce("[piline] systemPrompt service unreadable; piline/project-context section not registered");
    return null;
  }
  if (!sp?.section) {
    service?.recordPromptSection?.("unavailable", "宿主没有可用的 ctx.systemPrompt 服务（或签名不符）");
    warnOnce("[piline] systemPrompt service unavailable; piline/project-context section not registered");
    return null;
  }
  try {
    const dispose = sp.section({
      name: PROJECT_CONTEXT_SECTION_NAME,
      order: PROJECT_CONTEXT_SECTION_ORDER,
      interpolate: false,
      text: (ac) => projectContextSectionText(service, ac)
    });
    service?.recordPromptSection?.("registered");
    return typeof dispose === "function" ? dispose : null;
  } catch (e) {
    service?.recordPromptSection?.("failed", e?.message || e);
    warnOnce(`[piline] piline/project-context section registration failed: ${e?.message || e}`);
    return null;
  }
}
function projectContextSectionText(service, assemblyContext) {
  try {
    const session = assemblyContext?.session;
    const cwd = session?.header?.cwd;
    if (typeof cwd !== "string" || !cwd.trim()) return "";
    const abs = resolve(cwd);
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
    const pp = projectPromptOfDb(hit.db);
    if (pp.trim()) parts.push(`${PROMPT_LAYER_PROJECT_TITLE}
${pp}`);
    const sid = String(session.id ?? "");
    const binding = sid ? hit.db.prepare("SELECT node_id,agent_id FROM agent_sessions WHERE session_id=?").get(sid) : null;
    if (binding) {
      const ap = binding.agent_id ? agentBasePrompt(hit.db.prepare("SELECT * FROM agents WHERE id=?").get(binding.agent_id)) : "";
      if (ap) parts.push(`${PROMPT_LAYER_AGENT_TITLE}
${ap}`);
      const np = binding.node_id ? String(hit.db.prepare("SELECT prompt FROM nodes WHERE id=?").get(binding.node_id)?.prompt || "") : "";
      if (np.trim()) parts.push(`${PROMPT_LAYER_NODE_TITLE}
${np}`);
    }
    return parts.join("\n\n");
  } catch (e) {
    warnOnce(`[piline] piline/project-context section text failed: ${e?.message || e}`);
    service?.recordPromptSectionTextError?.(e?.message || e);
    return "";
  }
}
export {
  PROJECT_CONTEXT_SECTION_NAME,
  PROJECT_CONTEXT_SECTION_ORDER,
  projectContextSectionText,
  registerProjectPromptSection
};
