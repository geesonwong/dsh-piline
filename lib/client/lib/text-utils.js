import { marked } from "marked";
import DOMPurify from "dompurify";
marked.setOptions({ gfm: true, breaks: true });
function renderMarkdown(text) {
  const src = typeof text === "string" ? text : String(text == null ? "" : text);
  if (src.trim() === "") return "";
  return DOMPurify.sanitize(marked.parse(src, { async: false }), { USE_PROFILES: { html: true } });
}
const MINUTE = 6e4, HOUR = 36e5, DAY = 864e5;
const pad = (n) => n < 10 ? `0${n}` : String(n);
const parts = (ms) => {
  const d = new Date(ms);
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds() };
};
function formatDate(ms, now, mode) {
  if (!Number.isFinite(ms)) return "—";
  const t = parts(ms);
  const dateStr = t.y === parts(now).y ? `${pad(t.mo)}-${pad(t.d)}` : `${t.y}-${pad(t.mo)}-${pad(t.d)}`;
  if (mode === "date") return dateStr;
  return `${dateStr} ${pad(t.h)}:${pad(t.mi)}${mode === "hms" ? `:${pad(t.s)}` : ""}`;
}
function absoluteTime(ms, now = Date.now()) {
  return formatDate(ms, now, "hm");
}
function absoluteTimeSeconds(ms, now = Date.now()) {
  return formatDate(ms, now, "hms");
}
function shortDate(ms, now = Date.now()) {
  return formatDate(ms, now, "date");
}
function friendlyTime(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return { kind: "absolute", absolute: "—", date: "—" };
  const absolute = absoluteTime(ms, now), date = formatDate(ms, now, "date"), diff = now - ms;
  if (diff < 0) return { kind: "absolute", absolute, date };
  if (diff < MINUTE) return { kind: "just_now", absolute, date };
  if (diff < HOUR) return { kind: "minutes", amount: Math.floor(diff / MINUTE), absolute, date };
  if (diff < DAY) return { kind: "hours", amount: Math.floor(diff / HOUR), absolute, date };
  const then = parts(ms), today = parts(now);
  const dayGap = Math.round((new Date(today.y, today.mo - 1, today.d).getTime() - new Date(then.y, then.mo - 1, then.d).getTime()) / DAY);
  if (dayGap === 1) return { kind: "yesterday", clock: `${pad(then.h)}:${pad(then.mi)}`, absolute, date };
  if (dayGap < 7) return { kind: "days", amount: dayGap, absolute, date };
  return { kind: "absolute", absolute, date };
}
const taskBreakpoint = (w) => {
  const x = Number(w) || 0;
  return x < 520 ? "narrow" : x <= 760 ? "medium" : "wide";
};
const metaJoin = (parts2) => (parts2 || []).filter((p) => typeof p === "string" && p.length > 0).join(" · ");
const pluralText = (n, one, other) => String(Number(n) === 1 ? one : other).replace(/\{n\}/g, String(n));
function agentListOf(agents) {
  if (agents instanceof Map) return [...new Set(agents.values())];
  return Array.isArray(agents) ? agents : [];
}
function stripSharedId(id) {
  return String(id || "").replace(/^shared:(agent|graph|version):/, "");
}
function l1OwnerOf(graph, agents) {
  const rawId = stripSharedId(graph?.defaultL1AgentId);
  const list = (agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : []).filter((a) => a?.id);
  const agent = rawId ? list.find((a) => a.id === rawId) || list.find((a) => stripSharedId(a.id) === rawId) || null : null;
  return { agent, name: agent ? agent.displayName || agent.name || "" : String(graph?.defaultL1Name || "") };
}
function findAgentIn(agents, id) {
  if (!id) return null;
  if (agents instanceof Map) return agents.get(id) || agents.get(stripSharedId(id)) || null;
  const list = Array.isArray(agents) ? agents : [];
  const raw = stripSharedId(id);
  return list.find((a) => a?.id === id) || list.find((a) => a?.id && stripSharedId(a.id) === raw) || null;
}
function resolveSessionAgent(session, graph, agents) {
  if (!session) return null;
  if (session.kind === "l1_owner" || session.key === "l1") return l1OwnerOf(graph, agents).agent || null;
  const direct = findAgentIn(agents, session.agentId);
  if (direct) return direct;
  if (session.kind === "human") {
    const list = agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : [];
    return list.find((a) => a?.kind === "human") || null;
  }
  return null;
}
function resolveNodeAgent(node, graph, agents, sessions) {
  const list = Array.isArray(sessions) ? sessions : Array.isArray(graph?.sessions) ? graph.sessions : [];
  const sess = node?.sessionKey ? list.find((s) => s?.key === node.sessionKey) || null : null;
  const l1 = l1OwnerOf(graph, agents);
  const isL1 = node?.assigneeKind === "l1_owner" || sess?.kind === "l1_owner" || node?.sessionKey === "l1";
  if (isL1) {
    return { isL1: true, agent: l1.agent || null, name: l1.agent ? l1.agent.displayName || l1.agent.name || "" : l1.name || "", session: sess };
  }
  if (node?.kind === "human") {
    const h = (sess?.kind === "human" ? resolveSessionAgent(sess, graph, agents) : null) || findAgentIn(agents, node?.agentId);
    const agent2 = h && h.kind === "human" ? h : h || null;
    return { isL1: false, agent: agent2, name: agent2 ? agent2.displayName || agent2.name || "" : String(node?.agentName || ""), session: sess };
  }
  const agent = (sess?.agentId ? findAgentIn(agents, sess.agentId) : null) || findAgentIn(agents, node?.agentId);
  return { isL1: false, agent, name: agent ? agent.displayName || agent.name || "" : String(node?.agentName || ""), session: sess };
}
export {
  absoluteTime,
  absoluteTimeSeconds,
  agentListOf,
  friendlyTime,
  l1OwnerOf,
  metaJoin,
  pluralText,
  renderMarkdown,
  resolveNodeAgent,
  resolveSessionAgent,
  shortDate,
  stripSharedId,
  taskBreakpoint
};
