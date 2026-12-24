/* T019 · 任务详情「动态」页签：只读消息流。来源 = 请求表 + 事件表（Host 的 task.timeline 已分类并分页）。
   这里只负责展示与本地状态：类型筛选、向上加载更早、正文折叠、系统事件折叠、回复挂在原消息下、去回答/去裁决直达既有决策卡。
   没有任何输入或作答控件（D0）。 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { owner } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { renderMarkdown } from '../../lib/text-utils';
import { queryAction } from '../../store/api';
import { cacheFor } from '../../store/store-core';
import { decisionBus } from '../../store/decision-bus';
import { parseStoredOptions } from '../../../shared/ask-batch';
import type { UiRow } from '../../lib/types';

export type TimelineFilter = 'all' | 'notice' | 'ask' | 'consult' | 'verdict' | 'system';
const FILTERS: TimelineFilter[] = ['all', 'notice', 'ask', 'consult', 'verdict', 'system'];
const PAGE = 50, FOLD_CHARS = 300, FOLD_LINES = 8, NEAR_BOTTOM_PX = 24;
const FILTER_KEY: Record<TimelineFilter, string> = { all: 'tasks.tl.filterAll', notice: 'tasks.tl.filterNotice', ask: 'tasks.tl.filterAsk', consult: 'tasks.tl.filterConsult', verdict: 'tasks.tl.filterVerdict', system: 'tasks.tl.filterSystem' };
const KIND_TAG: Record<string, string> = { notice: 'tasks.tl.tagNotice', ask: 'tasks.tl.tagAsk', consult: 'tasks.tl.tagConsult', warn: 'tasks.tl.tagWarn', verdict: 'tasks.tl.tagVerdict' };
const atOf = (x: UiRow) => Number(x.at || 0);
const byTime = (a: UiRow, b: UiRow) => atOf(a) - atOf(b) || String(a.id).localeCompare(String(b.id));
const itemKey = (x: UiRow) => `${x.src}:${x.id}`;
const timeText = (at: number) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(at));
const dayText = (at: number) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric', day: 'numeric' }).format(new Date(at));
const dayKey = (at: number) => dayText(at);
/* 折叠阈值（契约 §0）：正文渲染为纯文本后 > 300 字，或源 Markdown 换行数 ≥ 8。 */
const plainLength = (text: string) => text.replace(/[#>*_`~[\]()|-]|\s+/g, '').length;
export const needFold = (text: string): boolean => plainLength(text) > FOLD_CHARS || (text.match(/\n/g) || []).length >= FOLD_LINES;
const stripTitle = (t: string) => String(t || '').replace(/^\[(info|warn)\]\s*/, '');
const AGENT_FALLBACK = { name: '', displayName: '', avatarSeed: 'default' };
/* 真人取工作区 Agent 列表里 name==='human' 的那一个（按会话取缓存）；找不到 → null：调用处不画头像，显示名走 humanFallbackName()，不再出现字面 human。 */
export const humanAgentOf = (sessionId?: string): UiRow | null =>
  (cacheFor('workspace', sessionId || '').state?.agents || []).find((x: UiRow) => x.name === 'human') || null;
export const HUMAN_FALLBACK_KEY = 'tasks.tl.humanFallback';
export const humanFallbackName = (): string => tr(HUMAN_FALLBACK_KEY);
/* @对象（消息发给谁）：有真人 → 名字＋头像；没有真人 → 只显示兜底名，不画假头像。 */
const humanNameOf = (human: UiRow | null) => (human ? String(human.displayName || human.name || '') : humanFallbackName());
const HumanTarget = ({ human }: { human: UiRow | null }) => <span className="pl-tl-target" data-testid="pl-dyn-target">@{humanNameOf(human)}{human ? <Avatar agent={human} size={14} /> : null}</span>;
/* 头像种子与底色都取投影里保存的值（与 Agent 配置一致）；底色缺失才退回按名字推导。 */
const agentOf = (seed: unknown, name: string, color?: unknown): UiRow => ({ ...AGENT_FALLBACK, name, displayName: name, avatarSeed: String(seed || name || 'default'), avatarColor: (color as string | undefined) || undefined });

const blockAt = (b: Block): number => atOf(b.kind === 'verdict' ? (b.delivery || (b.verdict as UiRow)) : b.item);
type Block = { kind: 'msg'; item: UiRow } | { kind: 'ask'; rows: UiRow[]; item: UiRow } | { kind: 'verdict'; delivery: UiRow | null; verdict: UiRow | null } | { kind: 'sys'; rows: UiRow[]; item: UiRow };
/* 把升序的条目组织成显示块：成组提问卡、交付＋裁决卡、连续系统事件折叠。回复与裁决按 node 挂到更早的那条交付上。 */
export function groupTimeline(items: UiRow[]): Block[] {
  const blocks: Block[] = [], lastDelivery = new Map<string, number>(), sys: UiRow[] = [];
  const flushSys = () => { if (sys.length) { blocks.push({ kind: 'sys', rows: sys.slice(), item: sys[0] }); sys.length = 0; } };
  const last = () => blocks[blocks.length - 1];
  for (const it of items) {
    if (it.kind === 'system') { sys.push(it); continue; }
    flushSys();
    if (it.kind === 'ask') {
      const p = last();
      if (p && p.kind === 'ask' && p.rows[0].batchId === it.batchId && String(p.item.batchId || '') !== '') { p.rows.push(it); p.rows.sort((x: UiRow, y: UiRow) => (x.seq || 0) - (y.seq || 0)); p.item = p.rows[0]; continue; }
      blocks.push({ kind: 'ask', rows: [it], item: it }); continue;
    }
    if (it.kind === 'verdict') {
      /* C-43.1（§9.B，1-A）：交付与裁决拆成两条独立消息，交付在前、对应裁决在后。 */
      blocks.push({ kind: 'verdict', delivery: it.part === 'delivery' ? it : null, verdict: it.part === 'delivery' ? null : it });
      continue;
    }
    blocks.push({ kind: 'msg', item: it });
  }
  flushSys();
  /* C-47：同一批次跨页/被其他消息隔开时并成一组（一题不漏、标题＝seq 1），保留首次出现的位置。 */
  const askBy = new Map<string, number>();
  const out: Block[] = [];
  for (const b of blocks) {
    if (b.kind !== 'ask') { out.push(b); continue; }
    const k = String(b.item.batchId || '');
    const di = k ? askBy.get(k) : undefined;
    if (di !== undefined) { const t = out[di]; if (t.kind === 'ask') { t.rows.push(...b.rows); t.rows.sort((x: UiRow, y: UiRow) => (x.seq || 0) - (y.seq || 0)); t.item = t.rows[0]; continue; } }
    if (k) askBy.set(k, out.length);
    out.push(b);
  }
  return out;
}

/* ===== 动态 v3（契约 §13 C-47，原型 dynamic-ux-v3）：Talk A（左列头像+名字悬空）/ B（气泡上方 meta 行）/ C（气泡）/ D（独立回复气泡） ===== */

function FoldBody({ text, className = '', forceOpen = false }: { text: string; className?: string; forceOpen?: boolean }) {
  const [open, setOpen] = useState(false), fold = needFold(text);
  if (!text) return null;
  /* C-46.5：forceOpen 时渲染全文，不再截断。 */
  const html = renderMarkdown(forceOpen || open || !fold ? text : text.slice(0, fold ? Math.max(text.lastIndexOf('\n', 280), 280) : text.length) + (fold ? '\n\n…' : ''));
  return (<div className={'pl-tl-body ' + className}>
    <div className={'pl-md pl-tl-text' + (fold && !open && !forceOpen ? ' clamp' : '')} data-testid="pl-dyn-msg-text" dangerouslySetInnerHTML={{ __html: html }} />
    {fold && !forceOpen ? <button type="button" className="pl-tl-fold" data-testid="pl-dyn-body-expand" aria-expanded={open} onClick={() => setOpen(v => !v)}>{tr(open ? 'tasks.tl.collapse' : 'common.expand')}</button> : null}
  </div>);
}

const plainOf = (t: unknown) => String(t || '').replace(/^#{1,6}\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '').replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]*)\*\*/g, '$1').replace(/^#{1,6}\s*/, '').replace(/__([^_]*)__/g, '$1').replace(/~~([^~]*)~~/g, '$1').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_`~]/g, '').replace(/\s+/g, ' ').trim();
/* C-45.6：摘要/标题输出前的兜底清洗——未配对反引号、`**`、残留 `##` 一律去掉。 */
const plainText = (t: unknown) => plainOf(t).replace(/`+/g, '').replace(/\*+/g, '').replace(/#+/g, '').replace(/\s+/g, ' ').trim();
/* 摘要：取正文首行/首句（纯文本，≤60 字，单行省略由 CSS 承担）。 */
/* 摘要截断落在词/路径中时回退到上一个边界（空白或中文句读；西文标点须后接空白）——保证正文从完整字词开始、标题＋正文覆盖原文。 */
const cutAtBoundary = (p: string, max: number): string => {
  if (p.length <= max) return p;
  let k = max;
  while (k > 0) { const c = p[k - 1], nxt = p[k] ?? '';
    if (/[\s，。：；！？]/.test(c)) break;
    if (/[.,:;!?]/.test(c) && (/\s/.test(nxt) || nxt === '')) break;
    if (/[，。：；！？\s]/.test(nxt)) break;
    k--; }
  return (k > 0 ? p.slice(0, k) : p.slice(0, max)).trim();
};
const summaryOf = (t: unknown): string => { const p = plainText(t); if (!p) return ''; const first = p.split(/(?<=[。！？!?；;])\s*/)[0] || p; return cutAtBoundary(first, 60); };
/* 标题已显示的摘要句，正文开头同句不再重复（信息不丢：标题保留；正文从其后开始）。 */
/* C-45.6：title 与 body 去标记后互含 / 「title = 前缀 + 正文片段」→ 视作重叠，只保留一份。 */
const overlapLen = (x: string, y: string) => { const max = Math.min(x.length, y.length); for (let n = max; n >= 20; n--) if (y.startsWith(x.slice(x.length - n))) return n; return 0; };
function dedupeTitleBody(title?: string, body?: string): { effTitle: string; effBody: string } {
  const tPlain = plainOf(title), bPlain = plainOf(body || '');
  const embedded = Boolean(tPlain && bPlain && overlapLen(tPlain, bPlain) > 0);
  const dup = Boolean(tPlain && bPlain && (tPlain.includes(bPlain) || bPlain.includes(tPlain)));
  const prefixOnly = dup && bPlain.length > tPlain.length ? '' : (embedded ? tPlain.slice(0, tPlain.length - (overlapLen(tPlain, bPlain) || 0)).replace(/[：:，,。.\s]+$/, '') : '');
  const effTitle = title ? ((dup && bPlain.length > tPlain.length) ? '' : (embedded ? prefixOnly : title)) : '';
  const effBody = dup && tPlain.length >= bPlain.length ? '' : String(body || '');
  return { effTitle, effBody };
}

/* C-45.6：正文开头与标题摘要同句 → 去掉重复前缀。按「源文 → 明文」索引映射定位：明文去掉 Markdown 标记（#*_`~）、
   行首列表符号/引用符，空白归一；只在正文明文以标题明文开头时切，切点映射回源文——不剥正文自身的标记、不留残句。 */
const stripSummaryPrefix = (body: string, title: string): string => {
  const src = String(body || ''), t = plainOf(title);
  if (!t || !src) return src;
  const norm: string[] = [], map: number[] = []; let i = 0, lineStart = true;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\n') { lineStart = true; if (norm.length && norm[norm.length - 1] !== ' ') { norm.push(' '); map.push(i); } i++; continue; }
    if (lineStart) {
      const m = /^(\s*(?:[-*+]|\d+[.)])\s+|\s*>+\s?)/.exec(src.slice(i, i + 10));
      if (m && m[0].length) { i += m[0].length; continue; }
      if (/\s/.test(ch)) { i++; continue; }
      lineStart = false;
    }
    if ('#*_`~'.includes(ch)) { i++; continue; }
    if (/\s/.test(ch)) { if (norm.length && norm[norm.length - 1] !== ' ') { norm.push(' '); map.push(i); } i++; continue; }
    norm.push(ch); map.push(i); i++;
  }
  let pos = 0; while (pos < norm.length && norm[pos] === ' ') pos++;
  const text = norm.slice(pos).join('');
  if (!text.startsWith(t)) return src;
  let cut = map[pos + t.length - 1] + 1;
  /* 标题已在词边界截断（summaryOf），这里不再延伸——延伸会吞掉正文开头的路径/标识符导致丢字。 */
  /* 边界＝空白/中文句读，或后接空白或行尾的西文标点（路径里的 `.` 不算边界）。 */
  const atBoundary = (k: number) => { const c = src[k]; if (c === undefined) return true; if (/[\s，。：；！？]/.test(c)) return true; if (/[.,:;!?]/.test(c)) { const n = src[k + 1]; return n === undefined || /[\s]/.test(n); } return false; };
  /* 切点后紧跟的标记符若只是闭合符（其后即边界）一并跳过。 */
  let cj = cut; while (cj < src.length && '#*_`~'.includes(src[cj])) cj++;
  if (cj > cut && atBoundary(cj)) cut = cj;
  return src.slice(cut).replace(/^[\s，。：；]+/, '');
};
/* C-47.9：展开/收起改为无边框文字链（默认 muted，hover 品牌色+下划线）。 */
function ExpandLink({ open, onToggle, testId }: { open: boolean; onToggle: () => void; testId: string }) {
  return (<button type="button" className="pl-tl-fold" data-testid={testId} aria-expanded={open} onClick={onToggle}>{tr(open ? 'tasks.tl.collapseFull' : 'tasks.tl.expandFull')}</button>);
}

/* C-47.12：高度缓动（0.28s cubic-bezier(.4,0,.2,1)）——用 grid-template-rows 0fr→1fr 过渡，结束后不残留内联 height/overflow。 */
function useAnimOpen(): [boolean, () => void] {
  const [open, setOpen] = useState(false);
  return [open, () => setOpen((v: boolean) => !v)];
}

/* Talk C：气泡主体——标题（14/650，折叠单行省略，展开完整）→ 分割线（仅正文存在）→ 正文（12.5）；无内容不渲染气泡。 */
function TalkBubble({ title, body, bodyNode, open, onToggle, foldable, testPrefix, replyTime }: { title: string; body: string; bodyNode?: React.ReactNode; open: boolean; onToggle: () => void; foldable: boolean; testPrefix?: string; replyTime?: string }) {
  /* C-45.6：正文开头与标题摘要同句 → 去掉重复前缀；去重后正文为空则按无正文处理（无分割线/无展开，标题保留）。 */
  const effBody = (plainOf(title) && !bodyNode) ? stripSummaryPrefix(body, title) : body;
  const t = plainOf(title), b = bodyNode ? true : plainOf(effBody);
  if (!t && !b) return null;
  {/* T024 附录 A B5：消息标题属用户文本，走统一渲染入口（renderMarkdown）；T022 的单行省略/去重逻辑不变（去重按 plainOf 比较，不依赖渲染形态）。 */}
  const headerNode = t ? <div className={'pl-tl-title pl-md' + (open ? '' : ' clamp1')} data-testid="pl-tl-title" dangerouslySetInnerHTML={{ __html: renderMarkdown(title) }} /> : null;
  const bodyEl = bodyNode ?? (plainOf(effBody) ? <div className="pl-md pl-tl-text" data-testid={testPrefix ? testPrefix + '-text' : 'pl-dyn-msg-text'} dangerouslySetInnerHTML={{ __html: renderMarkdown(effBody) }} /> : null);
  return (<div className="pl-tl-bubble">
    {headerNode}
    {t && b ? <div className="pl-tl-divider" aria-hidden="true" /> : null}
    <div className={'pl-tl-anim' + (open || !foldable ? ' open' : '')}><div className="pl-tl-anim-inner">{bodyEl}</div></div>
    {replyTime ? <div className="pl-tl-time pl-tl-replytime">{tr('tasks.tl.answeredAt', { t: replyTime })}</div> : null}
    {foldable && b ? <ExpandLink open={open} onToggle={onToggle} testId={testPrefix ? testPrefix + '-expand' : 'pl-dyn-msg-expand'} /> : null}
  </div>);
}

/* Talk A：左列 30px 圆形头像 + 名字（12/600）悬空；Talk B：气泡上方 meta 行（默认右对齐「类型＋时间」，hover 左侧出 @对象/环节）。 */
function TalkMessage({ kind, tag, agent, avatarName, target, node, at, title, body, foldable, reply, bodyNode, className = '' }: {
  kind: string; tag: string; agent: UiRow | null; avatarName: string; target?: React.ReactNode; node?: string | null; at: number;
  title: string; body: string; foldable: boolean; reply?: React.ReactNode; bodyNode?: React.ReactNode; className?: string;
}) {
  const [open, toggle] = useAnimOpen();
  const hasBubble = Boolean(plainOf(title) || plainOf(body) || bodyNode);
  return (<div className={'pl-tl-msg ' + (agent ? '' : 'noside ') + className} data-testid="pl-dyn-msg" data-kind={kind} data-at={String(at)} aria-expanded={open} role="article">
    <div className="pl-tl-meta" data-testid="pl-dyn-meta">
      <span className="pl-tl-meta-l">{target}{node ? <span className="pl-tl-node">{node}</span> : null}</span>
      <span className="pl-chip pl-tl-tag">{tag}</span><span className="pl-tl-time">{timeText(at)}</span>
    </div>
    {agent ? (<div className="pl-tl-side">
      <span className="pl-tl-ava" data-testid="pl-dyn-avatar"><Avatar agent={agent} size={30} /></span>
      <span className="pl-tl-name" data-testid="pl-dyn-name">{avatarName}</span>
    </div>) : null}
    <div className="pl-tl-main">
      {hasBubble ? <TalkBubble title={title} body={body} bodyNode={bodyNode} open={open} onToggle={toggle} foldable={foldable && Boolean(plainOf(body) || bodyNode)} /> : null}
      {reply}
    </div>
  </div>);
}

/* Talk D（C-47.4）：有回复时在 C 下方独立气泡，始终显示、默认折叠（标题+时间+展开链）；左侧 24px 圆头像+名字；缩进 24px。 */
function TalkReply({ agent, avatarName, title, body, at }: { agent: UiRow | null; avatarName: string; title: string; body: string; at: number }) {
  const [open, toggle] = useAnimOpen();
  const hasBody = Boolean(plainOf(body));
  return (<div className="pl-tl-reply" data-testid="pl-dyn-reply">
    <div className="pl-tl-side">
      <span className="pl-tl-ava" data-testid="pl-dyn-reply-avatar"><Avatar agent={agent} size={24} /></span>
      <span className="pl-tl-name" data-testid="pl-dyn-reply-name">{avatarName}</span>
    </div>
    <TalkBubble title={title} body={body} open={open} onToggle={toggle} foldable={hasBody} testPrefix="pl-dyn-reply" replyTime={timeText(at)} />
  </div>);
}

/* 通知/预警（C-47.8）：Agent 发出的走 Talk A/B/C（对象 @Geeson）；引擎产生的保持现状——无头像气泡（noside），B 行 hover 只出环节。
   标题+正文都存在且不同文 → 标题→分割线→正文→展开；只有标题 → 标题完整显示、无分割线/展开；只有正文 → 正文直接显示。 */
function NoticeMessage({ item, sessionId }: { item: UiRow; sessionId?: string }) {
  const hasActor = Boolean(item.actorName);
  const agent = hasActor ? agentOf(item.actorSeed, String(item.actorName || ''), item.actorColor) : null;
  const { effTitle, effBody } = dedupeTitleBody(stripTitle(String(item.title || '')), String(item.body || ''));
  const human = humanAgentOf(sessionId);
  const target = hasActor ? <HumanTarget human={human} /> : undefined;
  return <TalkMessage kind={item.kind} tag={tr(KIND_TAG[String(item.kind)] || 'tasks.tl.tagNotice')} agent={agent} avatarName={String(item.actorName || '')} at={atOf(item)} title={effTitle} body={effBody} foldable={Boolean(effBody)} target={target} node={item.nodeName} className={'lv-' + String(item.level || 'info')} />;
}

const letter = (i: number) => String.fromCharCode(65 + i);
/* 提问组：一批次一个气泡（C）；有回答则每题答案汇成一条 Talk D（署名=工作区 human）。 */
function AskCard({ rows, taskId, sessionId }: { rows: UiRow[]; taskId: string; sessionId?: string }) {
  const sorted = rows.slice().sort((x: UiRow, y: UiRow) => (x.seq || 0) - (y.seq || 0)), first = sorted[0], open = rows.some((r) => r.status === 'pending'), expired = !open && rows.some((r) => r.status === 'expired');
  /* 已作答的提问不再显示状态行（分隔线＋「已回答」标记）：回复气泡已给出答案与时间。 */
  const statusKey = open ? 'tasks.tl.askPending' : expired ? 'tasks.tl.askExpired' : '';
  const fromName = String(first.actorName || ''), agent = agentOf(first.actorSeed, fromName, first.actorColor);
  const human = humanAgentOf(sessionId);
  const title = plainText(first.title);
  /* 展开态正文（结构化）：第一题只出描述（标头已是其标题，不重复）；其余题带题号标题；选项恢复字母/文案/建议标/多选提示。 */
  const hasBody = rows.length > 1 || rows.some((q) => plainOf(q.body) || parseStoredOptions(String(q.optionsJson || '[]')).length || q.multi);
  const bodyNode = hasBody ? (<div className="pl-tl-asklist">
    {sorted.map((q, i) => { const opts = parseStoredOptions(String(q.optionsJson || '[]')); return (<div className="pl-tl-q" key={itemKey(q)} data-seq={q.seq}>
      {i > 0 ? <div className="pl-tl-qtitle"><span className="pl-tl-qnum">{q.seq}</span><span className="pl-tl-qtext pl-md" data-testid="pl-tl-qtext" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(q.title || '')) }} /></div> : null}
      {q.body ? <div className="pl-dp-qdetail pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(q.body || '')) }} /> : null}
      {opts.length ? <ol className="pl-tl-opts">{opts.map((o, j) => <li key={j} value={letter(j)}><span className="pl-tl-optletter">{letter(j)}.</span><span className="pl-tl-optlabel pl-md" data-testid="pl-tl-optlabel" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(o.label || '')) }} />{o.recommended ? <span className="pl-chip">{tr('dp.recommended')}</span> : null}{o.description ? <div className="pl-dp-qdetail pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(o.description || '')) }} /> : null}</li>)}</ol> : null}
      {q.multi ? <div className="pl-muted pl-tl-multi">{tr('dp.pickMulti')}</div> : null}
    </div>); })}
  </div>) : undefined;
  const answered = rows.filter((r) => r.status === 'answered' && r.replyText);
  const replyMd = answered.map((q) => (rows.length > 1 ? `**${q.seq}.** ` : '') + String(q.replyText || '')).join('\n\n');
  const reply = answered.length ? <TalkReply agent={human} avatarName={humanNameOf(human)} title={summaryOf(answered[0].replyText)} body={replyMd} at={Number(answered[answered.length - 1].repliedAt || answered[answered.length - 1].at || 0)} /> : null;
  return (<React.Fragment>
    <TalkMessage kind="ask" tag={tr('tasks.tl.tagAsk')} agent={agent} avatarName={fromName} at={atOf(first)} title={title} body="" bodyNode={bodyNode} foldable={true} reply={reply}
      target={<HumanTarget human={human} />} node={first.nodeName} />
    {statusKey ? <div className="pl-tl-status" data-testid="pl-dyn-msg-status">{tr(statusKey)}{open ? <button type="button" className="pl-a-link pl-tl-goto" data-testid="pl-dyn-goto-answer" onClick={() => decisionBus.open({ kind: 'askBatch', batchId: first.batchId, taskId, fromName })}>{tr('inbox.openAsk')}</button> : null}</div> : null}
  </React.Fragment>);
}

/* 互问：回复者为被问对象（targetAgentName，无则 targetNodeName 兜底），不得用 human。 */
function ConsultBubble({ item }: { item: UiRow }) {
  const who = String(item.targetAgentName || ''), node = String(item.targetNodeName || '');
  const replied = Boolean(item.replyText);
  const statusKey = replied ? '' : item.status === 'unroutable' ? 'tasks.tl.consultUnroutable' : 'tasks.tl.consultPending';
  const agent = agentOf(item.actorSeed, String(item.actorName || ''), item.actorColor);
  const { effTitle, effBody } = dedupeTitleBody(String(item.title || ''), String(item.body || ''));
  const replyAgent = who ? agentOf(item.targetAgentSeed, who, item.targetAgentColor) : null;
  const reply = replied ? <TalkReply agent={replyAgent} avatarName={who || node} title={summaryOf(item.replyText)} body={String(item.replyText || '')} at={Number(item.repliedAt || item.at || 0)} /> : null;
  return (<React.Fragment>
    <TalkMessage kind="consult" tag={tr('tasks.tl.tagConsult')} agent={agent} avatarName={String(item.actorName || '')} at={atOf(item)} title={effTitle} body={effBody} foldable={plainOf(effBody).length > 90} reply={reply}
      target={<span className="pl-tl-target" data-testid="pl-dyn-target">@{who}<Avatar agent={agentOf(item.targetAgentSeed, who, item.targetAgentColor)} size={14} /></span>} node={item.nodeName} />
    {statusKey ? <div className="pl-tl-status" data-testid="pl-dyn-msg-status">{tr(statusKey)}{item.status === 'unroutable' ? <span className="pl-muted"> · {tr('tasks.tl.consultNoSession')}</span> : null}</div> : null}
  </React.Fragment>);
}

const VERDICT_KEY: Record<string, string> = { approve: 'tasks.tl.verdictApprove', rework: 'tasks.tl.verdictRework', abort: 'tasks.tl.verdictAbort', feedback: 'tasks.tl.verdictFeedback' };
/* 交付（执行 Agent @Geeson）与裁决（工作区 human 发出；B 行 hover 只显环节不显 @对象——C-47.6 2-B）拆两条独立消息。 */
function VerdictMessages({ delivery, verdict, taskId, humanAgent, sessionId }: { delivery: UiRow | null; verdict: UiRow | null; taskId: string; humanAgent: UiRow | null; sessionId?: string }) {
  const human = humanAgent || humanAgentOf(sessionId);
  const dNode = delivery ? (<TalkMessage kind="delivery" tag={tr('tasks.tl.tagDelivery')} agent={agentOf(delivery.actorSeed, String(delivery.actorName || ''), delivery.actorColor)} avatarName={String(delivery.actorName || '')} at={atOf(delivery)}
    title={summaryOf(delivery.evidence)} body={String(delivery.evidence || '')} foldable={true} className={Number(delivery.waitingHuman) ? 'waiting' : ''}
    target={<HumanTarget human={human} />} node={delivery.nodeName} />) : null;
  const vTag = tr(VERDICT_KEY[String(verdict?.verdict || '')] || 'tasks.tl.tagVerdict');
  const vText = plainOf(verdict?.verdictText), vNote = plainOf(verdict?.note);
  const vEmpty = !((vText && vText !== vTag) || vNote);
  const vTitle = vText && vText !== vTag ? String(verdict?.verdictText) : '';
  const vBody = vNote && !(vText && plainOf(verdict?.note).includes(vText)) ? String(verdict?.note) : '';
  const vNode = verdict && !vEmpty ? (<TalkMessage kind="verdict" tag={vTag} agent={human} avatarName={humanNameOf(human)} at={atOf(verdict)} title={vTitle} body={vBody} foldable={false} node={verdict.nodeName} />) : null;
  return (<React.Fragment>{dNode}{vNode}{delivery && Number(delivery.waitingHuman) ? <div className="pl-tl-status" data-testid="pl-dyn-msg-status">{tr('tasks.tl.awaiting')}<button type="button" className="pl-a-link pl-tl-goto" data-testid="pl-dyn-goto-decide" onClick={() => decisionBus.open({ kind: 'gate', taskId, nodeId: delivery.nodeId })}>{tr('inbox.openGate')}</button></div> : null}</React.Fragment>);
}
function SystemRow({ rows }: { rows: UiRow[] }) {
  return (<>{rows.map((r) => <div className="pl-tl-sys-row" data-testid="pl-dyn-msg" data-kind="system" data-id={itemKey(r)} data-at={String(atOf(r))} key={itemKey(r)}><span className="pl-tl-time">{timeText(atOf(r))}</span>{r.nodeName ? <span className="pl-tl-node">{r.nodeName}</span> : null}
    <span className="pl-tl-ev">{labOf(r)}</span>{r.actorKind === 'human' ? <span className="pl-tl-humanmark">{tr('tasks.tl.byHuman')}</span> : null}</div>)}</>);
}
const labOf = (r: UiRow) => String(r.note || r.type || '');
function SystemBlock({ rows }: { rows: UiRow[] }) {
  const [open, setOpen] = useState(false);
  if (rows.length < 2) return <SystemRow rows={rows} />;
  return (<div className="pl-tl-sys" data-testid="pl-dyn-collapsed" data-count={rows.length}>
    <button type="button" className="pl-tl-sys-toggle" data-testid="pl-dyn-collapsed-toggle" aria-expanded={open} onClick={() => setOpen(v => !v)}>{tr('tasks.tl.sysSummary', { n: rows.length, from: timeText(atOf(rows[0])), to: timeText(atOf(rows[rows.length - 1])) })}<span className="pl-tl-caret">{open ? '▴' : '▾'}</span></button>
    {open ? <SystemRow rows={rows} /> : null}</div>);
}

export function TaskTimeline({ taskId, visible, liveTick, sessionId }: { taskId: string; visible: boolean; liveTick: number; sessionId?: string }) {
  const [items, setItems] = useState<UiRow[]>([]), [counts, setCounts] = useState<UiRow>({}), [filter, setFilter] = useState<TimelineFilter>('all');
  const [loading, setLoading] = useState(true), [loadingMore, setLoadingMore] = useState(false), [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false), [nextCursor, setNextCursor] = useState<string | null>(null), [away, setAway] = useState(false), [attempt, setAttempt] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null), seqRef = useRef(0), visibleRef = useRef(visible), filterRef = useRef(filter);
  visibleRef.current = visible; filterRef.current = filter;
  const scroll = () => scrollRef.current, nearBottom = () => { const el = scroll(); return !!el && el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR_BOTTOM_PX; };
  const toBottom = () => { const el = scroll(); if (el) el.scrollTop = el.scrollHeight; };
  const fetchPage = useCallback(async (cursor: string | null, kind: TimelineFilter, limit = PAGE) => {
    /* T022 M5：取数必须带会话号——不带时 Host 落到注册清单第一个工作区，任务必 not-found（evidence/dynamic-repro）。 */
    const r = await queryAction('workspace', 'task.timeline', { taskId, ...(cursor ? { cursor } : {}), limit: String(limit), kind: kind === 'all' ? undefined : kind }, sessionId);
    if (!r.ok) throw new Error(String(r.error || tr('tasks.tl.loadFailed')));
    return r.data as UiRow;
  }, [taskId]);
  /* 首屏（或切筛选/换任务）：停在最新处。 */
  useEffect(() => {
    const seq = ++seqRef.current; setLoading(true); setError(null); setItems([]); setAway(false);
    Promise.all([fetchPage(null, filter), filter === 'system' || filter === 'notice' || filter === 'consult' || filter === 'verdict' ? Promise.resolve(null) : fetchPage(null, 'ask', 200)]).then(([d, asks]) => { if (seq !== seqRef.current) return;
      /* C-43.6/C-47：提问按批次成组，分页边界会把同组切缺题——首页额外取全部 ask 行并并入（只读、既有白名单 action），一组一气泡一题不漏。 */
      const base = (d.items || []) as UiRow[]; const have = new Set(base.map(itemKey));
      const merged = asks ? [...(asks.items || []).filter((x: UiRow) => !have.has(itemKey(x))), ...base].sort(byTime) : base;
      setItems(merged); setCounts(d.counts || {}); setHasMore(!!d.hasMore); setNextCursor(d.nextCursor || null); setLoading(false); })
      .catch((e: unknown) => { if (seq !== seqRef.current) return; setError(e instanceof Error ? e.message : String(e)); setLoading(false); });
    return () => { seqRef.current += 1; };
  }, [taskId, filter, attempt]);
  /* 停在最新处：首屏取数后，以及页签从隐藏变为可见时（隐藏时滚动容器没有高度，滚不动）。 */
  useEffect(() => { if (!loading && visible) { const t = setTimeout(() => toBottom(), 160); requestAnimationFrame(() => toBottom()); return () => clearTimeout(t); } return undefined; }, [loading, visible]);
  /* 加载更早：位置不跳的量法——记下加载前的 scrollHeight，补进更早的条目后把 scrollTop 加上高度差（契约 §0：原可见首条 top 变化 ≤ 2px）。 */
  const loadEarlier = async () => {
    if (loadingMore || loading || !nextCursor) return;
    const el = scroll(); if (!el) return;
    const h0 = el.scrollHeight, firstVisible = Array.from(el.querySelectorAll('[data-id]')).find((n) => n.getBoundingClientRect().bottom > el.getBoundingClientRect().top + 2) as HTMLElement | null;
    const anchorTop = firstVisible?.getBoundingClientRect().top ?? null;
    setLoadingMore(true); const seq = seqRef.current;
    try {
      const d = await fetchPage(nextCursor, filter); if (seq !== seqRef.current) return;
      setItems((prev) => { const have = new Set(prev.map(itemKey)); return [...(d.items || []).filter((x: UiRow) => !have.has(itemKey(x))), ...prev]; });
      setCounts(d.counts || {}); setHasMore(!!d.hasMore); setNextCursor(d.nextCursor || null);
      requestAnimationFrame(() => {
        const el2 = scroll(); if (!el2) return;
        el2.scrollTop += el2.scrollHeight - h0;
        /* 二次校正：若浏览器滚动锚定已自行补偿，按原可见首条的实际位置对齐。 */
        if (firstVisible && anchorTop !== null) { const now = el2.querySelector(`[data-id="${firstVisible.dataset.id}"]`) as HTMLElement | null; if (now) el2.scrollTop += now.getBoundingClientRect().top - anchorTop; }
      });
    } catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); } finally { setLoadingMore(false); }
  };
  /* 新消息自动补上（不整页重载）：有新写入时取最新一页，合并进已加载的条目（同 id 更新状态）；已向上滚离底部时不拉到底，给「回到最新」。 */
  const seenTick = useRef(liveTick);
  useEffect(() => {
    if (liveTick === seenTick.current || !visibleRef.current || loading) return; seenTick.current = liveTick;
    const kind = filterRef.current, stick = nearBottom(), seq = seqRef.current;
    fetchPage(null, kind).then((d) => {
      if (seq !== seqRef.current) return;
      setItems((prev) => {
        if (!prev.length) return (d.items || []).slice();
        const oldest = atOf(prev[0]), map = new Map(prev.map((x: UiRow) => [itemKey(x), x])), latest = d.items || [];
        for (const x of latest) if (atOf(x) >= oldest) map.set(itemKey(x), x);
        /* 比已加载范围还新但不在最新一页里的条目不会被漏：最新一页覆盖 [倒数第 50 条, 最新]，与已加载区间相接或重叠。 */
        return [...map.values()].sort(byTime);
      });
      setCounts(d.counts || {}); setAway(!stick);
      if (stick) requestAnimationFrame(() => toBottom());
    }).catch(() => { /* 实时补数失败不打扰阅读；下次写入再试 */ });
  }, [liveTick]);
  const blocks = useMemo(() => groupTimeline(items), [items]);
  /* 日期分隔行：跨自然日（北京时间）处插一条。 */
  const days = useMemo(() => { const seen = new Set<string>(); return blocks.map((b) => { const k = dayKey(blockAt(b)); if (seen.has(k)) return null; seen.add(k); return k; }); }, [blocks]);
    return (<div className="pl-tl" data-testid="pl-dyn-panel">
    <div className="pl-tl-bar" role="group" aria-label={tr('tasks.tl.filterLabel')}>{FILTERS.map((f) => <button key={f} type="button" className={'pl-tl-chip' + (filter === f ? ' on' : '')} data-testid={'pl-dyn-filter-' + f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{tr(FILTER_KEY[f])}<span className="pl-tl-count">{Number(counts[f] || 0)}</span></button>)}<span className="pl-tl-count" data-testid="pl-dyn-filter-count">{tr('tasks.tl.total', { n: Number(counts.all || 0) })}</span></div>
    <div className="pl-tl-scroll" ref={scrollRef} data-testid="pl-dyn-timeline" onScroll={() => setAway(!nearBottom())}>
      {hasMore ? <button type="button" className="pl-tl-load" data-testid="pl-dyn-load-earlier" disabled={loadingMore || loading} onClick={loadEarlier}>{tr(loadingMore ? 'common.loading' : 'tasks.tl.loadEarlier')}</button> : null}
      {loading ? <div className="pl-tl-state" role="status">{tr('common.loading')}</div> : null}
      {error ? <div className="pl-tl-state err" role="alert" data-testid="pl-dyn-error">{error}<button type="button" className="pl-button" data-testid="pl-dyn-retry" onClick={() => setAttempt(n => n + 1)}>{tr('common.retry')}</button></div> : null}
      {!loading && !error && !items.length ? <div className="pl-tl-state" data-testid="pl-dyn-empty">{tr('tasks.tl.empty')}</div> : null}
      {blocks.map((b, i) => (<React.Fragment key={b.kind + ':' + itemKey(b.kind === 'verdict' ? (b.delivery || (b.verdict as UiRow)) : b.item) + ':' + i}>{days[i] ? <div className="pl-tl-day" data-testid="pl-dyn-day">{days[i]}</div> : null}
        {b.kind === 'msg' && b.item.kind === 'notice' ? <NoticeMessage item={b.item} sessionId={sessionId} /> : null}
        {b.kind === 'msg' && b.item.kind === 'warn' ? <NoticeMessage item={b.item} sessionId={sessionId} /> : null}
        {b.kind === 'msg' && b.item.kind === 'consult' ? <ConsultBubble item={b.item} /> : null}
        {b.kind === 'ask' ? <AskCard rows={b.rows} taskId={taskId} sessionId={sessionId} /> : null}
        {b.kind === 'verdict' ? <VerdictMessages delivery={b.delivery} verdict={b.verdict} taskId={taskId} humanAgent={humanAgentOf(sessionId)} sessionId={sessionId} /> : null}
        {b.kind === 'sys' ? <SystemBlock rows={b.rows} /> : null}
      </React.Fragment>))}
    </div>
    {away && !loading ? <button type="button" className="pl-tl-latest" data-testid="pl-dyn-back-latest" onClick={() => { toBottom(); setAway(false); }}>{tr('tasks.tl.backLatest')}</button> : null}
    <div className="pl-tl-foot pl-muted">{tr('tasks.tl.readOnly')}</div>
  </div>);
}
