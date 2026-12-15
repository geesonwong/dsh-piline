/* Agent 直接对话（v0.4.0）的纯逻辑：无 React / DOM 依赖，供组件与守卫共用。
   Agent 页同一张卡片在两种页面下 id 写法不同：工作区页里共享 Agent 的 id 带 `shared:agent:` 前缀，
   全局页里是裸 id。Host 的「最近对话」统一用 agentRef（工作区 Agent id 或 `shared:agent:<id>`）标识，
   这里把页面上的 Agent 归一到同一个键。 */

export const SHARED_AGENT_PREFIX = 'shared:agent:';

/** 页面上的 Agent → Host 的 agentRef。 */
export function chatAgentKey(agent: any, scope: any): string {
  const id = String(agent?.id ?? '');
  if (id.startsWith('shared:')) return id;
  return scope === 'global' ? `${SHARED_AGENT_PREFIX}${id}` : id;
}

/** Agent 直接对话是全局共享的（不复制到工作区）还是本工作区自有的。 */
export const isGlobalChatAgent = (agent: any, scope: any): boolean => scope === 'global' || String(agent?.id ?? '').startsWith('shared:');

/** 点「对话」时发给 Host 的入参：共享 Agent 传裸 id + scope='global'；工作区 Agent 传其 id。 */
export function chatStartPayload(agent: any, scope: any, model: string): { agentId: string; scope: 'workspace' | 'global'; model: string } {
  return { agentId: String(agent?.id ?? '').replace(/^shared:agent:/, ''), scope: isGlobalChatAgent(agent, scope) ? 'global' : 'workspace', model: String(model ?? '') };
}

/** 某个 Agent 的直接对话（Host 已按最新在前排序）。 */
export const chatsOfAgent = (chats: any, agent: any, scope: any): any[] => {
  const key = chatAgentKey(agent, scope);
  return (Array.isArray(chats) ? chats : []).filter((c: any) => c && c.agentRef === key && c.sessionId);
};

/** 该 Agent 上次选的模型；没有则空串（＝宿主默认）。 */
export const rememberedChatModel = (models: any, agent: any, scope: any): string => String(models?.[chatAgentKey(agent, scope)] ?? '');

/** 最近对话的状态词只用会话枚举（计划中 / 运行中 / 空闲 / 已完成 / 失败）；未知值归到「空闲」。 */
export const chatStatusOf = (chat: any, statuses: readonly string[]): string => (statuses.includes(String(chat?.status)) ? String(chat.status) : 'idle');

/** 模型下拉的选项：来自 catalogModelOptions（与新建任务向导同一数据源），按 provider 分组。 */
export function chatModelGroups(options: any[]): Array<{ group: string; items: Array<{ value: string; label: string }> }> {
  const groups = new Map<string, Array<{ value: string; label: string }>>();
  for (const o of Array.isArray(options) ? options : []) {
    if (!o || !o.value) continue;
    const g = String(o.group || ''), list = groups.get(g) || [];
    list.push({ value: String(o.value), label: String(o.label || o.value) });
    groups.set(g, list);
  }
  return [...groups].map(([group, items]) => ({ group, items }));
}
