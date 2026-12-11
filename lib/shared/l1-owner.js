function stripSharedId(id) {
  return String(id || "").replace(/^shared:(agent|graph|version):/, "");
}
function agentList(agents) {
  if (agents instanceof Map) return [...agents.values()];
  return Array.isArray(agents) ? agents : [];
}
function l1OwnerOf(graph, agents) {
  const rawId = stripSharedId(graph && graph.defaultL1AgentId);
  const list = agentList(agents).filter((a) => a && a.id);
  const agent = rawId ? list.find((a) => a.id === rawId) || list.find((a) => stripSharedId(a.id) === rawId) || null : null;
  const name = agent ? agent.displayName || agent.name || "" : String(graph && graph.defaultL1Name || "");
  return { agent, name };
}
export {
  l1OwnerOf,
  stripSharedId
};
