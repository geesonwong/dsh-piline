const stripSharedId = (id) => String(id || "").replace(/^shared:(agent|graph|version):/, "");
const listOf = (agents) => agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : [];
const nameOf = (a) => a ? a.displayName || a.name || "" : "";
function l1OwnerOf(graph, agents) {
  const rawId = stripSharedId(graph?.defaultL1AgentId);
  const list = listOf(agents).filter((a) => a?.id);
  const agent = rawId ? list.find((a) => a.id === rawId) || list.find((a) => stripSharedId(a.id) === rawId) || null : null;
  return { agent, name: agent ? nameOf(agent) : String(graph?.defaultL1Name || "") };
}
function findAgentIn(agents, id) {
  if (!id) return null;
  if (agents instanceof Map) return agents.get(id) || agents.get(stripSharedId(id)) || null;
  const raw = stripSharedId(id);
  return listOf(agents).find((a) => a?.id === id) || listOf(agents).find((a) => a?.id && stripSharedId(a.id) === raw) || null;
}
function resolveSessionAgent(session, graph, agents) {
  if (!session) return null;
  if (session.kind === "l1_owner" || session.key === "l1") return l1OwnerOf(graph, agents).agent || null;
  const direct = findAgentIn(agents, session.agentId);
  if (direct || session.kind !== "human") return direct || null;
  return listOf(agents).find((a) => a?.kind === "human") || null;
}
function resolveNodeAgent(node, graph, agents, sessions) {
  const list = Array.isArray(sessions) ? sessions : Array.isArray(graph?.sessions) ? graph.sessions : [];
  const sess = node?.sessionKey ? list.find((s) => s.key === node.sessionKey) || null : null;
  const l1 = l1OwnerOf(graph, agents);
  const isL1 = node?.assigneeKind === "l1_owner" || sess?.kind === "l1_owner" || node?.sessionKey === "l1";
  const view = (agent2, name) => ({ isL1, agent: agent2, name, session: sess });
  if (isL1) return view(l1.agent || null, l1.agent ? nameOf(l1.agent) : l1.name || "");
  const raw = node?.kind === "human" ? (sess?.kind === "human" ? resolveSessionAgent(sess, graph, agents) : null) || findAgentIn(agents, node?.agentId) : (sess?.agentId ? findAgentIn(agents, sess.agentId) : null) || findAgentIn(agents, node?.agentId);
  const agent = node?.kind === "human" ? raw && raw.kind === "human" ? raw : raw || null : raw;
  return view(agent, agent ? nameOf(agent) : String(node?.agentName || ""));
}
export {
  l1OwnerOf,
  resolveNodeAgent,
  resolveSessionAgent,
  stripSharedId
};
