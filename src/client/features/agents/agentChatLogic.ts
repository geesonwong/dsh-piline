import type { UiRow } from '../../lib/types';
/* Agent 直接对话（v0.4.0）的纯逻辑：无 React / DOM 依赖，供组件与守卫共用。
   Agent 页同一张卡片在两种页面下 id 写法不同：工作区页里共享 Agent 的 id 带 `shared:agent:` 前缀，
   全局页里是裸 id。Host 的「最近对话」统一用 agentRef（工作区 Agent id 或 `shared:agent:<id>`）标识，
   这里把页面上的 Agent 归一到同一个键。 */

export const SHARED_AGENT_PREFIX = 'shared:agent:';

/** 页面上的 Agent → Host 的 agentRef。 */
export function chatAgentKey(agent: UiRow | null | undefined, scope: string): string {
  const id = String(agent?.id ?? ''); if (id.startsWith('shared:')) return id;
  return scope === 'global' ? `${SHARED_AGENT_PREFIX}${id}` : id;
}

/** Agent 直接对话是全局共享的（不复制到工作区）还是本工作区自有的。 */
export const isGlobalChatAgent = (agent: UiRow | null | undefined, scope: string): boolean => scope === 'global' || String(agent?.id ?? '').startsWith('shared:');

/** 只读预览 / 开对话两处共用的 Agent 定位入参：共享 Agent 传裸 id + scope='global'；工作区 Agent 传其 id。 */
export function chatRefPayload(agent: UiRow | null | undefined, scope: string): { agentId: string; scope: 'workspace' | 'global' } {
  return { agentId: String(agent?.id ?? '').replace(/^shared:agent:/, ''), scope: isGlobalChatAgent(agent, scope) ? 'global' : 'workspace' };
}

/** 点「开始」时发给 Host 的入参：模型空串＝宿主默认；思考强度只在选中具体模型且非空时才下发（缺省＝适配器默认）。 */
export function chatStartPayload(agent: UiRow | null | undefined, scope: string, model: string, reasoningEffort = ''): { agentId: string; scope: 'workspace' | 'global'; model: string; reasoningEffort?: string } {
  const effort = String(reasoningEffort ?? '').trim(), base = { ...chatRefPayload(agent, scope), model: String(model ?? '') };
  return effort ? { ...base, reasoningEffort: effort } : base;
}

/** 某个 Agent 的直接对话（Host 已按最新在前排序）。 */
export const chatsOfAgent = (chats: UiRow[] | null | undefined, agent: UiRow | null | undefined, scope: string): UiRow[] => {
  const key = chatAgentKey(agent, scope);
  return (Array.isArray(chats) ? chats : []).filter((c: UiRow) => c && c.agentRef === key && c.sessionId); };

/** 该 Agent 上次选的模型；没有则空串（＝宿主默认）。 */
export const rememberedChatModel = (models: Record<string, string> | null | undefined, agent: UiRow | null | undefined, scope: string): string => String(models?.[chatAgentKey(agent, scope)] ?? '');

/** 该 Agent 上次选的思考强度；没有则空串（＝适配器默认）。 */
export const rememberedChatEffort = (efforts: Record<string, string> | null | undefined, agent: UiRow | null | undefined, scope: string): string => String(efforts?.[chatAgentKey(agent, scope)] ?? '');

/** 最近对话的状态词只用会话枚举（计划中 / 运行中 / 空闲 / 已完成 / 失败）；未知值归到「空闲」。 */
export const chatStatusOf = (chat: UiRow | null | undefined, statuses: readonly string[]): string => (statuses.includes(String(chat?.status)) ? String(chat?.status) : 'idle');

/** 模型下拉的选项：来自 catalogModelOptions（与新建任务向导同一数据源），按 provider 分组。 */
export function chatModelGroups(options: UiRow[] | null | undefined): Array<{ group: string; items: Array<{ value: string; label: string }> }> {
  const groups = new Map<string, Array<{ value: string; label: string }>>();
  for (const o of Array.isArray(options) ? options : []) {
    if (!o || !o.value) continue; const g = String(o.group || ''), list = groups.get(g) || [];
    list.push({ value: String(o.value), label: String(o.label || o.value) }); groups.set(g, list);
  }
  return [...groups].map(([group, items]) => ({ group, items }));
}

/** 某个 'provider/model' 在宿主模型目录里声明的思考强度（适配器定义，宿主 llm.resolveModelInfo 的可投影部分）。
 *  没有声明 / 取不到 → null：前端据此隐藏强度下拉，绝不自己编「低/中/高」。 */

export function chatEffortOptions(catalog: UiRow | null | undefined, model: string | null | undefined): { efforts: Array<{ id: string; name: string }>; defaultEffort: string } | null {
  const raw = String(model ?? '').trim(), slash = raw.indexOf('/');
  if (slash <= 0) return null;   // 空串＝宿主默认：默认模型的强度由宿主决定，界面不自造
  const provider = raw.slice(0, slash), id = raw.slice(slash + 1);
  const p = (catalog?.providers || []).find((x: UiRow) => String(x?.id) === provider);
  const m = (p?.models || []).find((x: UiRow) => String(x?.id) === id), declared = m?.reasoning;
  const efforts = (Array.isArray(declared?.efforts) ? declared.efforts : [])
    .map((e: UiRow) => ({ id: String(e?.id ?? ''), name: String(e?.name || e?.id || '') })).filter((e: { id: string }) => e.id);
  if (!efforts.length) return null; return { efforts, defaultEffort: String(declared?.defaultEffort || '') };
}

/** 实际生效的思考强度：记住的值只在「当前模型确实声明了这个 effort」时才算数——换模型后不把上一个模型的字符串带过去。 */
export function effectiveChatEffort(option: { efforts: Array<{ id: string }> } | null, remembered: string | null | undefined): string {
  const v = String(remembered ?? ''), list = option?.efforts || []; return list.some(e => e.id === v) ? v : '';
}

/** 提示词预览：默认只看前 4 行，超出时给 clipped 标记（由界面决定要不要「展开」）。空文本原样返回空串。 */
export function promptPreview(text: string | null | undefined, maxLines = 4): { text: string; clipped: boolean } {
  const lines = String(text ?? '').split('\n'); if (lines.length <= maxLines) return { text: lines.join('\n'), clipped: false };
  return { text: lines.slice(0, maxLines).join('\n'), clipped: true };
}
