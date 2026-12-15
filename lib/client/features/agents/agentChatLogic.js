const SHARED_AGENT_PREFIX = "shared:agent:";
function chatAgentKey(agent, scope) {
  const id = String(agent?.id ?? "");
  if (id.startsWith("shared:")) return id;
  return scope === "global" ? `${SHARED_AGENT_PREFIX}${id}` : id;
}
const isGlobalChatAgent = (agent, scope) => scope === "global" || String(agent?.id ?? "").startsWith("shared:");
function chatStartPayload(agent, scope, model) {
  return { agentId: String(agent?.id ?? "").replace(/^shared:agent:/, ""), scope: isGlobalChatAgent(agent, scope) ? "global" : "workspace", model: String(model ?? "") };
}
const chatsOfAgent = (chats, agent, scope) => {
  const key = chatAgentKey(agent, scope);
  return (Array.isArray(chats) ? chats : []).filter((c) => c && c.agentRef === key && c.sessionId);
};
const rememberedChatModel = (models, agent, scope) => String(models?.[chatAgentKey(agent, scope)] ?? "");
const chatStatusOf = (chat, statuses) => statuses.includes(String(chat?.status)) ? String(chat.status) : "idle";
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
export {
  SHARED_AGENT_PREFIX,
  chatAgentKey,
  chatModelGroups,
  chatStartPayload,
  chatStatusOf,
  chatsOfAgent,
  isGlobalChatAgent,
  rememberedChatModel
};
