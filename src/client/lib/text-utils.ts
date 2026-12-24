// Text & display pure logic: timestamps, breakpoints/plurals, Agent ownership resolution, markdown.
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

/* ===== Markdown 链接（T020）：所有 <a> 带 data-testid="pl-md-link" 与 data-link-kind（url / file），点击由 bridge/resource 的统一处理接管。
   裸网址由 marked 的 gfm autolink 负责；裸绝对路径（/… 或 ~/…，代码块、行内代码、链接文字内不识别）在这里补。
   裸路径取到第一个空白为止，并去掉末尾紧贴的中英文标点（右括号仅在多于左括号时去掉）；相对路径与不带协议的域名不识别。 ===== */
const TRAILING_PUNCT = new Set(['.', ',', ';', ':', '!', '?', '、', '。', '，', '；', '：', '！', '？', '）', '】', '》', '」', '』', ']', '}', '"', "'", '’']);
const BARE_PATH_START = /~\/|\/(?![/])/;
/* 裸路径必须出现在行首，或空白 / 左开括号引号之后：紧跟在别的字符后面的斜杠（如网址里的 \/\/, a\/b）不算。 */
const BARE_PATH_PRECEDED = /(^|[\s（(\[【「『“"'《<])$/;
export const barePathStartIn = (src: string): number => {
  for (const m of src.matchAll(new RegExp(BARE_PATH_START.source, 'g'))) { if (BARE_PATH_PRECEDED.test(src.slice(0, m.index))) return m.index; }
  return -1;
};
/* 路径字符不含反引号：行内代码前的 `/`（如 ``拆分/`noside` ``）不得被当成裸路径起点（T022 §14 C-48.6）。 */
const BARE_PATH_RE = /^(~\/[^\s<`]+|\/[^\s<`]+)/;
const HTML_ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => HTML_ESC[c]);
export const stripTrailingPunct = (raw: string): string => {
  let text = raw;
  for (;;) {
    const last = text.at(-1) || '';
    if (!last) return text;
    if (last === ')' && (text.match(/\)/g) || []).length <= (text.match(/\(/g) || []).length) return text;
    if (!TRAILING_PUNCT.has(last) && last !== ')') return text;
    text = text.slice(0, -1);
  }
};
/** 取第一个裸绝对路径；没有返回 null。链接文字内、原始 HTML 块内不识别。 */
export const barePathIn = (src: string): { raw: string; href: string } | null => {
  if (!BARE_PATH_START.test(src)) return null;
  const m = BARE_PATH_RE.exec(src);
  if (!m) return null;
  if (m[1].startsWith("//")) return null;
  const href = stripTrailingPunct(m[1]);
  return /^[~/]/.test(href) && href.length > 1 ? { raw: m[1], href } : null;
};
/* 相对路径（T024 M4 / RQ-T024-1，C-15/C-15b 收紧版）：
   ① `./`、`../` 开头（单段也接管，如 ../outside.txt）；② 无点前缀时要求 ≥2 段且至少一段带扩展名点（docs/README.md）。
   这样日期（12/22）、比例（3/4）、读写词（read/write）、N/A、A/B、单段词都不会被误判为链接；
   首段带点的多段串（example.com/a）视为域名不识别；首段是单个点开头的隐藏目录（.piline/x/a.md）按 ② 接管。点击由宿主 link.open 按工作区根解析。 */
/* 首段可以是单个点开头的隐藏目录（.piline/tasks/x/a.md）；首段中间带点的（example.com/a）仍不匹配。
   段内允许中文（与 preLink 一致）：否则带中文目录的路径被 preLink 成链后，linkKindOf 判不成文件，点击不被接管。 */
const RELATIVE_PATH_RE = /^(?:\.{1,2}\/[\w@.%\u4e00-\u9fff/-]*[\w\u4e00-\u9fff-]|(?:\.[\w\u4e00-\u9fff-]+|[\w\u4e00-\u9fff-]+)(?:\/[\w@.%\u4e00-\u9fff-]*[\w\u4e00-\u9fff-])+)/;
const HAS_EXTENSION_SEG = (href: string) => href.split('/').some((seg, i) => i > 0 && /[\w\u4e00-\u9fff-]\.[\w\u4e00-\u9fff-]/.test(seg));
/* 段合法：普通段（可含中文）、单个点开头的隐藏目录段（.piline）、或中间带点的段（v1.2）。 */
const SEG_OK = (seg: string) => seg === '..' || seg === '.' || /^[\w@\u4e00-\u9fff%-]+$|^\.[\w@\u4e00-\u9fff%-]+$|^(?:[\w@\u4e00-\u9fff%-]+\.)+[\w@\u4e00-\u9fff%-]+$/.test(seg);
export const relativePathIn = (src: string): { raw: string; href: string; index: number } | null => {
  const scan = new RegExp(RELATIVE_PATH_RE.source.replace(/^\^/, ''), 'g');
  for (const m of src.matchAll(scan)) {
    if (!BARE_PATH_PRECEDED.test(src.slice(0, m.index))) continue;
    /* 在一个被空格截断的绝对路径尾部（如 “/Volumes/Work Space/my” 里的 Space/my）不接管：前文以 / 或 ~/ 的路径 token 结尾。 */
    if (/(^|\s)(?:~?\/)[^\s]*$/.test(src.slice(0, m.index))) continue;
    const href = stripTrailingPunct(m[0]);
    if (href.length < 2) continue;
    if (!href.split('/').every(SEG_OK)) continue;
    if (/^\.{1,2}\//.test(href) || HAS_EXTENSION_SEG(href)) return { raw: m[0], href, index: m.index };
  }
  return null;
};
/** 「带空格的未加链接路径」（T024 M4）：Markdown 链接写法里 href 含空格时 marked 不成链；
   在进 marked 之前把这类 href 的空格编码成 %20（marked 原生按链接处理，渲染器统一加锚点）。仅接管路径形态。 */
export const spacedHrefIn = (src: string): { raw: string; href: string } | null => {
  const m = /\[([^\]\n]+)\]\(([^()\n]+)\)/.exec(src);
  if (!m) return null;
  const href = m[2].trim();
  if (!/^(\/|~\/|\.{1,2}\/)/.test(href) || !href.includes(' ')) return null;
  return { raw: m[0], href: href.replace(/ /g, '%20') };
};
/** 「本机地址映射」（T020）：网址主机是 127.0.0.1 或 localhost 时换成 mapping 里的主机（端口与路径不变）；mapping 为空或不合法 → 原样返回。 */
export function mapLocalUrl(url: string, mapping: string): string {
  const host = String(mapping || '').trim();
  if (!host) return url;
  try {
    const u = new URL(url);
    if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') return url;
    const m = /^(\[[^\]]+\]|[^:/\s]+)(?::(\d+))?$/.exec(host);
    if (!m) return url;
    u.hostname = m[1].replace(/^\[|\]$/g, '');
    return u.toString();
  } catch { return url; }
}
/** 链接类别：http(s) 网址 → url；以 / 或 ~/ 开头、或相对路径形态（需带扩展名段，判定同 relativePathIn）→ file；其余不接管。 */
export const linkKindOf = (href: string): 'url' | 'file' | null => (/^https?:\/\//i.test(href) ? 'url' : (/^(\/|~\/)/.test(href) || relativePathIn(href) ? 'file' : null));
const linkHtml = (href: string, inner: string, title?: string): string => {
  const kind = linkKindOf(href);
  const attrs = kind ? ' data-testid="pl-md-link" data-link-kind="' + kind + '"' : '';
  return `<a href="${escapeHtml(href)}"${title ? ' title="' + escapeHtml(title) + '"' : ''}${attrs}>${inner}</a>`;
};
marked.use({
  renderer: {
    link(this: any, token: { href: string; title?: string | null; text: string; tokens?: any[]; autolink?: boolean }) {
      let href = token.href;
      try { href = encodeURI(token.href).replace(/%25/g, '%'); } catch { return token.autolink ? token.text : this.parser.parseInline(token.tokens || []); }
      return linkHtml(href, token.autolink ? token.text : this.parser.parseInline(token.tokens || []), token.title || undefined);
    },
  },
});

/* ===== 裸路径预链（T024 M4/C-15c）：解析前在「完整上下文」里统一扫描裸路径并替换成 Markdown 链接，
   取代 v1 的 marked 扩展（扩展的 start 切点拿不到前文，导致 A/B、N/A 被误链、带空格路径识别不可行）。
   规则（L1 冻结，C-15c）：起点在行首/空白/左开括号/引号/中文标点之后；token 到空白、中文标点（含汉字）、
   英文收尾标点（) ] } , ; : ! ? " '）为止；末段须带扩展名（1–10 位字母数字）：
   · 含空格（C-15c 新纳）：以 /、~/、./、../ 开头，或首段不含点的相对路径；不含扩展名的带空格裸路径不识别；
   · 不含空格：绝对（/、~/）维持 T020 行为（无扩展名也可）；相对维持 v2（./ ../ 单段可，否则须有扩展名段）。
   代码块/行内代码、既有 Markdown 链接写法整体跳过（后者另由 renderMarkdown 预处理编码 %20）。 ===== */
const PRELINK_BOUNDARY = /[\s、。，；：！？）】》」』)\]},;:!?"'][\s\u4e00-\u9fff、。，；：！？）】》」』)\]},;:!?"']?$/;
const rawOf = (s: string, i: number, j: number) => s.slice(i, j);
const LAST_SEG_EXT = (s: string) => { const seg = s.slice(s.lastIndexOf('/') + 1); return /^[\w@ %./\u4e00-\u9fff-]*[\w\u4e00-\u9fff-]\.[A-Za-z0-9]{1,10}$|^\.[A-Za-z0-9]{1,10}$/.test(seg); };
const PRECED_OK = /(^|[\s（(\[【「『“‘"'《<，。、；：！？])$/;
/* 行内代码里的文件路径（2026-12-24 Geeson 拍板 D3 A）：Agent 常把路径包进反引号，渲染成行内代码后点不开（T013-2）。
   整段内容就是一个「末段带扩展名的文件路径」时，去掉反引号交给后续预链；命令、普通词、围栏代码块不动。 */
const FILE_PATH_CODE_RE = /`([^`\n]+)`/g;
const FENCE_RE = /```[\s\S]*?```|~~~[\s\S]*?~~~/g;
const isWholeFilePath = (raw: string): boolean => {
  const t = raw.trim();
  if (!t || t !== raw || /\s/.test(t.slice(1, -1)) && !/^\/|^~\//.test(t)) return false;
  if (!LAST_SEG_EXT(t.replace(/[.,;:!?'"”）】》」』]+$/, ''))) return false;
  return linkKindOf(t) === 'file' || !!barePathIn(t);
};
export const unbacktickPathCode = (src: string): string => {
  const fences: Array<[number, number]> = [];
  for (const m of src.matchAll(FENCE_RE)) fences.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
  if (!FILE_PATH_CODE_RE.test(src)) return src;
  FILE_PATH_CODE_RE.lastIndex = 0;
  return src.replace(FILE_PATH_CODE_RE, (whole: string, inner: string, at: number) => (fences.some(([a, b]) => at >= a && at < b) || !isWholeFilePath(inner)) ? whole : inner);
};
export const preLink = (input: string): string => {
  const src = unbacktickPathCode(input);
  /* 保护区（围栏/行内代码、既有 Markdown 链接）用**原文**索引；扫描也在原文上做，只记录命中区间，最后一次性拼装。
     此前在 rest 上边扫边替换，替换后 rest 变长、与原文保护区索引失配——前文已有链接时，后置围栏代码块会被改写（C-16 断言 2）。 */
  const protectedSpans: Array<[number, number]> = [];
  for (const m of src.matchAll(/```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`|\[[^\]\n]*\]\([^)\n]*\)|!\[[^\]\n]*\]\([^)\n]*\)/g)) protectedSpans.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
  const inProtected = (i: number) => protectedSpans.some(([a, b]) => i >= a && i < b);
  /* 边界＝空白与中文/英文收尾标点；汉字属于路径内容（C-15c 样本 9） */
  const HARD = /[\s、。，；：！？）】》」』”’)\]},;:!?"]/;
  /* 首段是单个点开头的隐藏目录（.piline/…）也算路径起点（T013-2：Agent 写的草案路径点不开）。 */
  const startOK = (c: string) => /^(\/|~\/|\.{1,2}\/)/.test(c) || /^\.[\w\u4e00-\u9fff-]+\//.test(c) || !/^[^/]*\./.test(c.split('/')[0]);
  const acceptSpaced = (c: string) => startOK(c) && LAST_SEG_EXT(c);
  const acceptPlain = (c: string) => (/^(\/|~\/)/.test(c) ? !!barePathIn(c) : !!relativePathIn(c));
  const hits: Array<{ at: number; len: number; href: string }> = [];
  for (let i = 0; i < src.length; i++) {
    if (inProtected(i)) continue;
    if (!PRECED_OK.test(src.slice(0, i))) continue;
    if (!/^[/~.A-Za-z0-9_]$/.test(src[i])) continue;
    /* 按「硬边界分隔符」切 token，逐 token 累加候选：末段带扩展名即收口（C-15c）；
       首个空格处若候选已满足 T020/v2 规则则收口（不含空格路径维持旧行为），否则若形态可延伸则吃掉空格继续。 */
    /* 左开括号/引号同样终止路径 token：路径后面紧跟「（已确认…」「（草案）」是说明文字，不是路径的一部分。 */
    const pieces = src.slice(i).split(/([\s、。，；：！？（(【「『“‘《<）】》」』”’)\]},;:!?"])/);
    let cur = '', bestHere: string | null = null, bestCut = '', fallback: string | null = null, extended = false, consumed = 0;
    for (let k = 0; k < pieces.length; k++) {
      const piece = pieces[k];
      if (!piece) continue;
      consumed += piece.length;
      if (HARD.test(piece)) {
        if (piece === ' ' && cur.includes('/')) {
          { const st = stripTrailingPunct(cur); if (!fallback && st && acceptPlain(st)) fallback = st; }
          const next = pieces[k + 1] || '';
          /* 已经到一个带扩展名的完整文件、后面隔着空白跟一个短的中文词（与／和／及／或）：那是连接词，不是路径里的空格段。 */
          const conjAfterFile = LAST_SEG_EXT(stripTrailingPunct(cur)) && /^[\u4e00-\u9fff]{1,2}$/.test(next);
          if (startOK(cur) && !conjAfterFile && !/[（(\[【「『“‘"'《<，。、；：！？]/.test(cur) && /^[/~.\w\u4e00-\u9fff]/.test(next)) { extended = true; cur += ' '; continue; }
          break;
        }
        break;
      }
      cur += piece;
      const cand = stripTrailingPunct(cur);
      if (cand && acceptSpaced(cand)) { bestHere = cand; bestCut = cur; break; }
    }
    const strippedCur = stripTrailingPunct(cur);
    let finalRaw = bestHere || (!extended ? fallback : null);
    /* 只取识别规则真正命中的前缀（barePathIn / relativePathIn 的 raw），不能用整段 cur：否则路径后面未列入分隔符的文字会被并进链接。 */
    if (!finalRaw && !extended && strippedCur && strippedCur.includes('/')) finalRaw = (relativePathIn(strippedCur) || barePathIn(strippedCur))?.raw || null;
    if (finalRaw && finalRaw.includes('/') && acceptPlain(finalRaw) || finalRaw && acceptSpaced(finalRaw)) {
      hits.push({ at: i, len: (bestCut || finalRaw).length, href: finalRaw });
      i = i + (bestCut || finalRaw).length - 1; // 跳过本次命中，继续向后找
    }
  }
  if (!hits.length) return src;
  let out = '', last = 0;
  for (const h of hits) {
    if (h.at < last) continue; // 防御：命中区间重叠时丢弃后者
    out += src.slice(last, h.at) + '[' + h.href + '](' + h.href.replace(/ /g, '%20') + ')';
    last = h.at + h.len;
  }
  return out + src.slice(last);
};

export function renderMarkdown(text: unknown): string {
  const src = typeof text === 'string' ? text : String(text == null ? '' : text); if (src.trim() === '') return '';
  /* 裸路径预链（C-15c）＋ 带空格 Markdown 链接的 href 空格编码 %20（T024 M4），marked 原生成链（渲染器统一加锚点）。 */
  const prepared = preLink(src).replace(/\[([^\]\n]+)\]\(([^()\n]*[^()\s][^()\n]*)\)/g, (whole, inner: string, href: string) => {
    const h = href.trim();
    return /^(\/|~\/|\.{1,2}\/)/.test(h) && h.includes(' ') ? `[${inner}](${h.replace(/ /g, '%20')})` : whole;
  });
  return DOMPurify.sanitize(marked.parse(prepared, { async: false }) as unknown as string, { USE_PROFILES: { html: true } }) as unknown as string;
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
