import { marked } from "marked";
import DOMPurify from "dompurify";
marked.setOptions({ gfm: true, breaks: true });
const TRAILING_PUNCT = /* @__PURE__ */ new Set([".", ",", ";", ":", "!", "?", "、", "。", "，", "；", "：", "！", "？", "）", "】", "》", "」", "』", "]", "}", '"', "'", "’"]);
const BARE_PATH_START = /~\/|\/(?![/])/;
const BARE_PATH_PRECEDED = /(^|[\s（(\[【「『“"'《<])$/;
const barePathStartIn = (src) => {
  for (const m of src.matchAll(new RegExp(BARE_PATH_START.source, "g"))) {
    if (BARE_PATH_PRECEDED.test(src.slice(0, m.index))) return m.index;
  }
  return -1;
};
const BARE_PATH_RE = /^(~\/[^\s<`]+|\/[^\s<`]+)/;
const HTML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => HTML_ESC[c]);
const stripTrailingPunct = (raw) => {
  let text = raw;
  for (; ; ) {
    const last = text.at(-1) || "";
    if (!last) return text;
    if (last === ")" && (text.match(/\)/g) || []).length <= (text.match(/\(/g) || []).length) return text;
    if (!TRAILING_PUNCT.has(last) && last !== ")") return text;
    text = text.slice(0, -1);
  }
};
const barePathIn = (src) => {
  if (!BARE_PATH_START.test(src)) return null;
  const m = BARE_PATH_RE.exec(src);
  if (!m) return null;
  if (m[1].startsWith("//")) return null;
  const href = stripTrailingPunct(m[1]);
  return /^[~/]/.test(href) && href.length > 1 ? { raw: m[1], href } : null;
};
const RELATIVE_PATH_RE = /^(?:\.{1,2}\/[\w@.%/-]*[\w-]|[\w-]+(?:\/[\w@.%-]*[\w-])+)/;
const HAS_EXTENSION_SEG = (href) => href.split("/").some((seg, i) => i > 0 && /[\w-]\.[\w-]/.test(seg));
const SEG_OK = (seg) => seg === ".." || seg === "." || /^[\w@%-]+$|^(?:[\w@%-]+\.)+[\w@%-]+$/.test(seg);
const relativePathIn = (src) => {
  const scan = new RegExp(RELATIVE_PATH_RE.source.replace(/^\^/, ""), "g");
  for (const m of src.matchAll(scan)) {
    if (!BARE_PATH_PRECEDED.test(src.slice(0, m.index))) continue;
    if (/(^|\s)(?:~?\/)[^\s]*$/.test(src.slice(0, m.index))) continue;
    const href = stripTrailingPunct(m[0]);
    if (href.length < 2) continue;
    if (!href.split("/").every(SEG_OK)) continue;
    if (/^\.{1,2}\//.test(href) || HAS_EXTENSION_SEG(href)) return { raw: m[0], href, index: m.index };
  }
  return null;
};
const spacedHrefIn = (src) => {
  const m = /\[([^\]\n]+)\]\(([^()\n]+)\)/.exec(src);
  if (!m) return null;
  const href = m[2].trim();
  if (!/^(\/|~\/|\.{1,2}\/)/.test(href) || !href.includes(" ")) return null;
  return { raw: m[0], href: href.replace(/ /g, "%20") };
};
function mapLocalUrl(url, mapping) {
  const host = String(mapping || "").trim();
  if (!host) return url;
  try {
    const u = new URL(url);
    if (u.hostname !== "127.0.0.1" && u.hostname !== "localhost") return url;
    const m = /^(\[[^\]]+\]|[^:/\s]+)(?::(\d+))?$/.exec(host);
    if (!m) return url;
    u.hostname = m[1].replace(/^\[|\]$/g, "");
    return u.toString();
  } catch {
    return url;
  }
}
const linkKindOf = (href) => /^https?:\/\//i.test(href) ? "url" : /^(\/|~\/)/.test(href) || relativePathIn(href) ? "file" : null;
const linkHtml = (href, inner, title) => {
  const kind = linkKindOf(href);
  const attrs = kind ? ' data-testid="pl-md-link" data-link-kind="' + kind + '"' : "";
  return `<a href="${escapeHtml(href)}"${title ? ' title="' + escapeHtml(title) + '"' : ""}${attrs}>${inner}</a>`;
};
marked.use({
  renderer: {
    link(token) {
      let href = token.href;
      try {
        href = encodeURI(token.href).replace(/%25/g, "%");
      } catch {
        return token.autolink ? token.text : this.parser.parseInline(token.tokens || []);
      }
      return linkHtml(href, token.autolink ? token.text : this.parser.parseInline(token.tokens || []), token.title || void 0);
    }
  }
});
const PRELINK_BOUNDARY = /[\s、。，；：！？）】》」』)\]},;:!?"'][\s\u4e00-\u9fff、。，；：！？）】》」』)\]},;:!?"']?$/;
const rawOf = (s, i, j) => s.slice(i, j);
const LAST_SEG_EXT = (s) => {
  const seg = s.slice(s.lastIndexOf("/") + 1);
  return /^[\w@ %./\u4e00-\u9fff-]*[\w\u4e00-\u9fff-]\.[A-Za-z0-9]{1,10}$|^\.[A-Za-z0-9]{1,10}$/.test(seg);
};
const PRECED_OK = /(^|[\s（(\[【「『“‘"'《<，。、；：！？])$/;
const preLink = (src) => {
  const protectedSpans = [];
  for (const m of src.matchAll(/```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`|\[[^\]\n]*\]\([^)\n]*\)|!\[[^\]\n]*\]\([^)\n]*\)/g)) protectedSpans.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
  const inProtected = (i) => protectedSpans.some(([a, b]) => i >= a && i < b);
  const HARD = /[\s、。，；：！？）】》」』”’)\]},;:!?"]/;
  const startOK = (c) => /^(\/|~\/|\.{1,2}\/)/.test(c) || !/^[^/]*\./.test(c.split("/")[0]);
  const acceptSpaced = (c) => startOK(c) && LAST_SEG_EXT(c);
  const acceptPlain = (c) => /^(\/|~\/)/.test(c) ? !!barePathIn(c) : !!relativePathIn(c);
  const hits = [];
  for (let i = 0; i < src.length; i++) {
    if (inProtected(i)) continue;
    if (!PRECED_OK.test(src.slice(0, i))) continue;
    if (!/^[/~.A-Za-z0-9_]$/.test(src[i])) continue;
    const pieces = src.slice(i).split(/([\s、。，；：！？）】》」』”’)\]},;:!?"])/);
    let cur = "", bestHere = null, bestCut = "", fallback = null, extended = false, consumed = 0;
    for (let k = 0; k < pieces.length; k++) {
      const piece = pieces[k];
      if (!piece) continue;
      consumed += piece.length;
      if (HARD.test(piece)) {
        if (piece === " " && cur.includes("/")) {
          {
            const st = stripTrailingPunct(cur);
            if (!fallback && st && acceptPlain(st)) fallback = st;
          }
          const next = pieces[k + 1] || "";
          if (startOK(cur) && !/[（(\[【「『“‘"'《<，。、；：！？]/.test(cur) && /^[/~.\w\u4e00-\u9fff]/.test(next)) {
            extended = true;
            cur += " ";
            continue;
          }
          break;
        }
        break;
      }
      cur += piece;
      const cand = stripTrailingPunct(cur);
      if (cand && acceptSpaced(cand)) {
        bestHere = cand;
        bestCut = cur;
        break;
      }
    }
    const strippedCur = stripTrailingPunct(cur);
    let finalRaw = bestHere || (!extended ? fallback : null);
    if (!finalRaw && !extended && strippedCur && strippedCur.includes("/") && acceptPlain(strippedCur)) finalRaw = strippedCur;
    if (finalRaw && finalRaw.includes("/") && acceptPlain(finalRaw) || finalRaw && acceptSpaced(finalRaw)) {
      hits.push({ at: i, len: (bestCut || finalRaw).length, href: finalRaw });
      i = i + (bestCut || finalRaw).length - 1;
    }
  }
  if (!hits.length) return src;
  let out = "", last = 0;
  for (const h of hits) {
    if (h.at < last) continue;
    out += src.slice(last, h.at) + "[" + h.href + "](" + h.href.replace(/ /g, "%20") + ")";
    last = h.at + h.len;
  }
  return out + src.slice(last);
};
function renderMarkdown(text) {
  const src = typeof text === "string" ? text : String(text == null ? "" : text);
  if (src.trim() === "") return "";
  const prepared = preLink(src).replace(/\[([^\]\n]+)\]\(([^()\n]*[^()\s][^()\n]*)\)/g, (whole, inner, href) => {
    const h = href.trim();
    return /^(\/|~\/|\.{1,2}\/)/.test(h) && h.includes(" ") ? `[${inner}](${h.replace(/ /g, "%20")})` : whole;
  });
  return DOMPurify.sanitize(marked.parse(prepared, { async: false }), { USE_PROFILES: { html: true } });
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
  barePathIn,
  barePathStartIn,
  friendlyTime,
  l1OwnerOf,
  linkKindOf,
  mapLocalUrl,
  metaJoin,
  pluralText,
  preLink,
  relativePathIn,
  renderMarkdown,
  resolveNodeAgent,
  resolveSessionAgent,
  shortDate,
  spacedHrefIn,
  stripSharedId,
  stripTrailingPunct,
  taskBreakpoint
};
