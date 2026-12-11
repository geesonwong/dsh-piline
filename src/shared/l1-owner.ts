export function stripSharedId(id: any) { return String(id || '').replace(/^shared:(agent|graph|version):/, ''); }

export function l1OwnerOf(graph: any, agents: any) {
  const rawId = stripSharedId(graph?.defaultL1AgentId);
  const list = (agents instanceof Map ? [...agents.values()] : (Array.isArray(agents) ? agents : [])).filter((a: any) => a?.id);
  const agent = rawId ? (list.find((a: any) => a.id === rawId) || list.find((a: any) => stripSharedId(a.id) === rawId) || null) : null;
  return { agent, name: agent ? (agent.displayName || agent.name || '') : String(graph?.defaultL1Name || '') };
}
