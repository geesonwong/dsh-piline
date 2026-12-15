export const stripSharedId = (id: unknown) => String(id || '').replace(/^shared:(agent|graph|version):/, '');
const listOf = (agents: any): any[] => (agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : []);
const nameOf = (a: { displayName?: string; name?: string } | null | undefined) => (a ? a.displayName || a.name || '' : '');

export function l1OwnerOf(graph: any, agents: any) {
  const rawId = stripSharedId(graph?.defaultL1AgentId);
  const list = listOf(agents).filter((a: any) => a?.id);
  const agent = rawId ? (list.find((a: any) => a.id === rawId) || list.find((a: any) => stripSharedId(a.id) === rawId) || null) : null;
  return { agent, name: agent ? nameOf(agent) : String(graph?.defaultL1Name || '') };
}

function findAgentIn(agents: any, id: any) {
  if (!id) return null;
  if (agents instanceof Map) return agents.get(id) || agents.get(stripSharedId(id)) || null;
  const raw = stripSharedId(id);
  return listOf(agents).find((a: any) => a?.id === id) || listOf(agents).find((a: any) => a?.id && stripSharedId(a.id) === raw) || null;
}

/** 统一解析会话对应的 Agent：l1_owner 实时取当前 L1 负责人，human 取会话或工作区真人，agent 按 agentId 查。 */
export function resolveSessionAgent(session: any, graph: any, agents: any) {
  if (!session) return null;
  if (session.kind === 'l1_owner' || session.key === 'l1') return l1OwnerOf(graph, agents).agent || null;
  const direct = findAgentIn(agents, session.agentId);
  if (direct || session.kind !== 'human') return direct || null;
  return listOf(agents).find((a: any) => a?.kind === 'human') || null;
}

/** 统一解析工作流节点视图的 Agent（Canvas 与 Inspector 唯一入口）：
 *  l1_owner 指派或绑定 l1_owner 会话（含 key='l1'）实时取当前 L1 负责人；
 *  其它节点优先按绑定会话解析，再回落 node.agentId。 */
export function resolveNodeAgent(node: any, graph: any, agents: any, sessions?: any[]) {
  const list = Array.isArray(sessions) ? sessions : (Array.isArray(graph?.sessions) ? graph.sessions : []);
  const sess = node?.sessionKey ? (list.find((s: any) => s.key === node.sessionKey) || null) : null;
  const l1 = l1OwnerOf(graph, agents);
  const isL1 = node?.assigneeKind === 'l1_owner' || sess?.kind === 'l1_owner' || node?.sessionKey === 'l1';
  const view = (agent: { displayName?: string; name?: string; kind?: string } | null, name: string) => ({ isL1, agent, name, session: sess });
  if (isL1) return view(l1.agent || null, l1.agent ? nameOf(l1.agent) : l1.name || '');
  const raw = node?.kind === 'human'
    ? ((sess?.kind === 'human' ? resolveSessionAgent(sess, graph, agents) : null) || findAgentIn(agents, node?.agentId))
    : ((sess?.agentId ? findAgentIn(agents, sess.agentId) : null) || findAgentIn(agents, node?.agentId));
  const agent = node?.kind === 'human' ? ((raw && raw.kind === 'human' ? raw : raw || null)) : raw;
  return view(agent, agent ? nameOf(agent) : String(node?.agentName || ''));
}
