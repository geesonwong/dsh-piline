// Text & display pure logic: timestamps, breakpoints/plurals, Agent ownership resolution, markdown.
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

export function renderMarkdown(text: unknown): string {
  const src = typeof text === 'string' ? text : String(text == null ? '' : text); if (src.trim() === '') return '';
  return DOMPurify.sanitize(marked.parse(src, { async: false }) as unknown as string, { USE_PROFILES: { html: true } }) as unknown as string;
}

/* ===== Time formatting ===== */
export type FriendlyKind = 'just_now' | 'minutes' | 'hours' | 'yesterday' | 'days' | 'absolute';

export interface FriendlyTime {
  kind: FriendlyKind; amount?: number;
  /** 带时分的绝对时间（悬浮提示等需要精确到分的场合用）。 */
  absolute: string;
  /** 只带日期的绝对时间（MM-DD，跨年 YYYY-MM-DD）：界面正文落到「绝对时间」档时显示它（调整 20）。 */
  date: string;
  clock?: string;
}

const MINUTE = 60_000, HOUR = 3_600_000, DAY = 86_400_000; const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
const parts = (ms: number) => {
  const d = new Date(ms);
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds() }; };

function formatDate(ms: number, now: number, mode: 'date' | 'hm' | 'hms'): string {
  if (!Number.isFinite(ms)) return '—'; const t = parts(ms);
  const dateStr = t.y === parts(now).y ? `${pad(t.mo)}-${pad(t.d)}` : `${t.y}-${pad(t.mo)}-${pad(t.d)}`;
  if (mode === 'date') return dateStr; return `${dateStr} ${pad(t.h)}:${pad(t.mi)}${mode === 'hms' ? `:${pad(t.s)}` : ''}`;
}

export function absoluteTime(ms: number, now = Date.now()): string { return formatDate(ms, now, 'hm'); }

export function absoluteTimeSeconds(ms: number, now = Date.now()): string { return formatDate(ms, now, 'hms'); }

export function shortDate(ms: number, now = Date.now()): string { return formatDate(ms, now, 'date'); }

export function friendlyTime(ms: number, now = Date.now()): FriendlyTime {
  if (!Number.isFinite(ms)) return { kind: 'absolute', absolute: '—', date: '—' }; const absolute = absoluteTime(ms, now), date = formatDate(ms, now, 'date'), diff = now - ms;
  if (diff < 0) return { kind: 'absolute', absolute, date }; if (diff < MINUTE) return { kind: 'just_now', absolute, date };
  if (diff < HOUR) return { kind: 'minutes', amount: Math.floor(diff / MINUTE), absolute, date };
  if (diff < DAY) return { kind: 'hours', amount: Math.floor(diff / HOUR), absolute, date }; const then = parts(ms), today = parts(now);
  const dayGap = Math.round((new Date(today.y, today.mo - 1, today.d).getTime() - new Date(then.y, then.mo - 1, then.d).getTime()) / DAY);
  if (dayGap === 1) return { kind: 'yesterday', clock: `${pad(then.h)}:${pad(then.mi)}`, absolute, date };
  if (dayGap < 7) return { kind: 'days', amount: dayGap, absolute, date }; return { kind: 'absolute', absolute, date };
}

/* ===== Breakpoints & plurals ===== */
export const taskBreakpoint = (w: number): 'narrow' | 'medium' | 'wide' => {
  const x = Number(w) || 0; return x < 520 ? 'narrow' : (x <= 760 ? 'medium' : 'wide');
};

export const metaJoin = (parts: (string | null | undefined)[]): string =>
  (parts || []).filter(p => typeof p === 'string' && p.length > 0).join(' · ');

export const pluralText = (n: number, one: string, other: string): string =>
  String(Number(n) === 1 ? one : other).replace(/\{n\}/g, String(n));

/* ===== Agent resolution (L1 owner / session / node view) ===== */
type AgentLike = Record<string, any> & { id?: string; name?: string; displayName?: string; kind?: string; avatarSeed?: string; avatarColor?: string };
type AgentCollection = Map<string, AgentLike> | AgentLike[] | null | undefined;
type GraphLike = Record<string, any> & { defaultL1AgentId?: string; defaultL1Name?: string; sessions?: SessionLike[] } | null | undefined;
type SessionLike = Record<string, any> & { key?: string; kind?: string; agentId?: string; agentName?: string; name?: string } | null | undefined;
type NodeLike = Record<string, any> & { key?: string; kind?: string; sessionKey?: string; assigneeKind?: string; agentId?: string; agentName?: string };

/** Agent 集合铺平为列表：agentById() 为旧 `clone:agent:` 引用给同一对象再挂了一个键，Map 的 values 要按对象身份去重。 */
export function agentListOf(agents: AgentCollection): AgentLike[] {
  if (agents instanceof Map) return [...new Set(agents.values())];
  return Array.isArray(agents) ? agents : [];
}

export function stripSharedId(id: unknown): string {
  return String(id || '').replace(/^shared:(agent|graph|version):/, '');
}

export function l1OwnerOf(graph: GraphLike, agents: AgentCollection): { agent: AgentLike | null; name: string } {
  const rawId = stripSharedId(graph?.defaultL1AgentId);
  const list = (agents instanceof Map ? [...agents.values()] : (Array.isArray(agents) ? agents : [])).filter(a => a?.id);
  const agent = rawId
    ? (list.find(a => a.id === rawId) || list.find(a => stripSharedId(a.id) === rawId) || null)
    : null; return { agent, name: agent ? (agent.displayName || agent.name || '') : String(graph?.defaultL1Name || '') };
}

function findAgentIn(agents: AgentCollection, id: string | null | undefined): AgentLike | null {
  if (!id) return null; if (agents instanceof Map) return agents.get(id) || agents.get(stripSharedId(id)) || null;
  const list = Array.isArray(agents) ? agents : []; const raw = stripSharedId(id);
  return list.find(a => a?.id === id) || list.find(a => a?.id && stripSharedId(a.id) === raw) || null;
}

/** 统一解析会话对应的 Agent：l1_owner 实时取当前 L1 负责人，human 取会话或工作区真人，agent 按 agentId 查。 */
export function resolveSessionAgent(session: SessionLike, graph: GraphLike, agents: AgentCollection): AgentLike | null {
  if (!session) return null; if (session.kind === 'l1_owner' || session.key === 'l1') return l1OwnerOf(graph, agents).agent || null;
  const direct = findAgentIn(agents, session.agentId); if (direct) return direct;
  if (session.kind === 'human') {
    const list = agents instanceof Map ? [...agents.values()] : (Array.isArray(agents) ? agents : []);
    return list.find(a => a?.kind === 'human') || null;
  }
  return null;
}

/** 统一解析工作流节点视图的 Agent（Canvas 与 Inspector 唯一入口）。 */
export function resolveNodeAgent(node: NodeLike, graph: GraphLike, agents: AgentCollection, sessions?: SessionLike[]) {
  const list = Array.isArray(sessions) ? sessions : (Array.isArray(graph?.sessions) ? graph.sessions : []);
  const sess = node?.sessionKey ? (list.find(s => s?.key === node.sessionKey) || null) : null; const l1 = l1OwnerOf(graph, agents);
  const isL1 = node?.assigneeKind === 'l1_owner' || sess?.kind === 'l1_owner' || node?.sessionKey === 'l1';
  if (isL1) {
    return { isL1: true, agent: l1.agent || null, name: l1.agent ? (l1.agent.displayName || l1.agent.name || '') : (l1.name || ''), session: sess };
  }
  if (node?.kind === 'human') {
    const h = (sess?.kind === 'human' ? resolveSessionAgent(sess, graph, agents) : null) || findAgentIn(agents, node?.agentId);
    const agent = h && h.kind === 'human' ? h : (h || null);
    return { isL1: false, agent, name: agent ? (agent.displayName || agent.name || '') : String(node?.agentName || ''), session: sess };
  }
  const agent = (sess?.agentId ? findAgentIn(agents, sess.agentId) : null) || findAgentIn(agents, node?.agentId);
  return { isL1: false, agent, name: agent ? (agent.displayName || agent.name || '') : String(node?.agentName || ''), session: sess };
}
