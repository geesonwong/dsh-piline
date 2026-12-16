const SHARED_AGENT_PREFIX = "shared:agent:";
function chatAgentKey(agent, scope) {
  const id = String(agent?.id ?? "");
  if (id.startsWith("shared:")) return id;
  return scope === "global" ? `${SHARED_AGENT_PREFIX}${id}` : id;
}
const isGlobalChatAgent = (agent, scope) => scope === "global" || String(agent?.id ?? "").startsWith("shared:");
function chatRefPayload(agent, scope) {
  return { agentId: String(agent?.id ?? "").replace(/^shared:agent:/, ""), scope: isGlobalChatAgent(agent, scope) ? "global" : "workspace" };
}
function chatStartPayload(agent, scope, model, reasoningEffort = "") {
  const effort = String(reasoningEffort ?? "").trim(), base = { ...chatRefPayload(agent, scope), model: String(model ?? "") };
  return effort ? { ...base, reasoningEffort: effort } : base;
}
const chatsOfAgent = (chats, agent, scope) => {
  const key = chatAgentKey(agent, scope);
  return (Array.isArray(chats) ? chats : []).filter((c) => c && c.agentRef === key && c.sessionId);
};
const rememberedChatModel = (models, agent, scope) => String(models?.[chatAgentKey(agent, scope)] ?? "");
const rememberedChatEffort = (efforts, agent, scope) => String(efforts?.[chatAgentKey(agent, scope)] ?? "");
const chatStatusOf = (chat, statuses) => statuses.includes(String(chat?.status)) ? String(chat?.status) : "idle";
function chatModelGroups(options) {
  const groups = /* @__PURE__ */ new Map();
  for (const o of Array.isArray(options) ? options : []) {
    if (!o || !o.value) continue;
    const g = String(o.group || ""), list = groups.get(g) || [];
    list.push({ value: String(o.value), label: String(o.label || o.value) });
    groups.set(g, list);
  }
  return [...groups].map(([group, items]) => ({ group, items }));
}
function chatEffortOptions(catalog, model) {
  const raw = String(model ?? "").trim(), slash = raw.indexOf("/");
  if (slash <= 0) return null;
  const provider = raw.slice(0, slash), id = raw.slice(slash + 1);
  const p = (catalog?.providers || []).find((x) => String(x?.id) === provider);
  const m = (p?.models || []).find((x) => String(x?.id) === id), declared = m?.reasoning;
  const efforts = (Array.isArray(declared?.efforts) ? declared.efforts : []).map((e) => ({ id: String(e?.id ?? ""), name: String(e?.name || e?.id || "") })).filter((e) => e.id);
  if (!efforts.length) return null;
  return { efforts, defaultEffort: String(declared?.defaultEffort || "") };
}
function effectiveChatEffort(option, remembered) {
  const v = String(remembered ?? ""), list = option?.efforts || [];
  return list.some((e) => e.id === v) ? v : "";
}
function promptPreview(text, maxLines = 4) {
  const lines = String(text ?? "").split("\n");
  if (lines.length <= maxLines) return { text: lines.join("\n"), clipped: false };
  return { text: lines.slice(0, maxLines).join("\n"), clipped: true };
}
export {
  SHARED_AGENT_PREFIX,
  chatAgentKey,
  chatEffortOptions,
  chatModelGroups,
  chatRefPayload,
  chatStartPayload,
  chatStatusOf,
  chatsOfAgent,
  effectiveChatEffort,
  isGlobalChatAgent,
  promptPreview,
  rememberedChatEffort,
  rememberedChatModel
};
