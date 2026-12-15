import { resolve } from "node:path";
import { PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_NODE_TITLE, PROMPT_LAYER_PROJECT_TITLE } from "./domain/task-engine.js";
import { agentBasePrompt, projectPromptOfDb } from "./domain/skills-config.js";
import { SOLO_NOTE, SOLO_NOTE_TITLE } from "./domain/agent-chat.js";
const PROJECT_CONTEXT_SECTION_NAME = "piline/project-context", PROJECT_CONTEXT_SECTION_ORDER = 4e3;
const warned = /* @__PURE__ */ new Set(), warnOnce = (msg) => {
  if (!warned.has(msg)) {
    warned.add(msg);
    console.warn(msg);
  }
};
function registerProjectPromptSection(ctx, service) {
  const fail = (state, err, warn) => {
    service?.recordPromptSection?.(state, err);
    warnOnce(warn);
    return null;
  };
  let sp;
  try {
    sp = ctx?.systemPrompt;
  } catch (e) {
    return fail("unavailable", `ctx.systemPrompt 读取失败：${e?.message || e}`, "[piline] systemPrompt service unreadable; piline/project-context section not registered");
  }
  if (!sp?.section) return fail("unavailable", "宿主没有可用的 ctx.systemPrompt 服务（或签名不符）", "[piline] systemPrompt service unavailable; piline/project-context section not registered");
  try {
    const dispose = sp.section({ name: PROJECT_CONTEXT_SECTION_NAME, order: PROJECT_CONTEXT_SECTION_ORDER, interpolate: false, text: (ac) => projectContextSectionText(service, ac) });
    service?.recordPromptSection?.("registered");
    return typeof dispose === "function" ? dispose : null;
  } catch (e) {
    return fail("failed", e?.message || e, `[piline] piline/project-context section registration failed: ${e?.message || e}`);
  }
}
function projectContextSectionText(service, assemblyContext) {
  try {
    const session = assemblyContext?.session, cwd = session?.header?.cwd;
    if (typeof cwd !== "string" || !cwd.trim()) return "";
    const abs = resolve(cwd), hit = [...service.stores.values()].find((s) => {
      const r = resolve(String(s?.workspace?.path ?? ""));
      return r && (abs === r || abs.startsWith(r + "/"));
    });
    if (!hit) return "";
    const parts = [], pp = projectPromptOfDb(hit.db), sid = String(session.id ?? "");
    if (pp.trim()) parts.push(`${PROMPT_LAYER_PROJECT_TITLE}
${pp}`);
    const binding = sid ? hit.db.prepare("SELECT id,role,task_id,agent_id,global_agent_id FROM agent_sessions WHERE session_id=?").get(sid) : null;
    if (binding?.role === "solo") {
      const aRow = binding.global_agent_id ? service.global?.prepare("SELECT * FROM global_agents WHERE id=?").get(binding.global_agent_id) : binding.agent_id ? hit.db.prepare("SELECT * FROM agents WHERE id=?").get(binding.agent_id) : null;
      const ap = agentBasePrompt(aRow);
      if (ap) parts.push(`${PROMPT_LAYER_AGENT_TITLE}
${ap}`);
      parts.push(`${SOLO_NOTE_TITLE}
${SOLO_NOTE}`);
      return parts.join("\n\n");
    }
    if (binding) {
      const ap = binding.agent_id ? agentBasePrompt(hit.db.prepare("SELECT * FROM agents WHERE id=?").get(binding.agent_id)) : "";
      if (ap) parts.push(`${PROMPT_LAYER_AGENT_TITLE}
${ap}`);
      const nodeRow = binding.task_id ? hit.db.prepare("SELECT prompt FROM nodes WHERE task_id=? AND assignee_session_id=? AND node_role='normal' AND (status IN ('running','blocked') OR EXISTS (SELECT 1 FROM task_events e WHERE e.task_id=nodes.task_id AND e.node_id=nodes.id AND e.type='node.bind' AND json_extract(e.payload_json,'$.sessionId')=?)) ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END, updated_at DESC LIMIT 1").get(binding.task_id, binding.id, sid) : null;
      const np = nodeRow ? String(nodeRow.prompt || "") : "";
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
