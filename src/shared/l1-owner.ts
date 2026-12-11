/* 「L1 总负责人」节点（assigneeKind='l1_owner'，agentId 为 null）的真实身份解析。
   图的默认 L1 存在 graph_version.default_l1_agent_id；工作区图与全局图共用一套逻辑，
   只是公共库里的 id 会带 shared:agent: / shared:graph: / shared:version: 前缀——先剥
   前缀再匹配，工作区图与全局图两种场景都成立。纯函数，node --test 直接测。 */

/** 去掉共享库前缀（shared:agent:<id> → <id>）；非共享 id 原样返回。 */
export function stripSharedId(id) {
  return String(id || '').replace(/^shared:(agent|graph|version):/, '');
}

/** 把 Agents 列表（数组或 id→agent 的 Map）转成数组。 */
function agentList(agents) {
  if (agents instanceof Map) return [...agents.values()];
  return Array.isArray(agents) ? agents : [];
}

/**
 * 解析图的默认 L1：{ agent, name }。
 * - agent 命中不到（被删/未同步/空 id）时为 null，name 退回 defaultL1Name；
 * - 两者都没有时 name 为空串，由调用方决定兜底文案（不在这里发明文案）。
 */
export function l1OwnerOf(graph, agents) {
  const rawId = stripSharedId(graph && graph.defaultL1AgentId);
  const list = agentList(agents).filter(a => a && a.id);
  const agent = rawId
    ? (list.find(a => a.id === rawId) || list.find(a => stripSharedId(a.id) === rawId) || null)
    : null;
  const name = agent ? (agent.displayName || agent.name || '') : String((graph && graph.defaultL1Name) || '');
  return { agent, name };
}