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
const humanAgentOf = (sessionId?: string): UiRow => {
  const h = (cacheFor('workspace', sessionId || '').state?.agents || []).find((x: UiRow) => x.name === 'human');
  return { ...AGENT_FALLBACK, name: h?.name || 'human', displayName: h?.displayName || 'human', avatarSeed: String(h?.avatarSeed || 'human'), avatarColor: h?.avatarColor || undefined } as UiRow;
};
const agentOf = (seed: unknown, name: string): UiRow => ({ ...AGENT_FALLBACK, name, displayName: name, avatarSeed: String(seed || 'default') });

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
      if (p && p.kind === 'ask' && p.rows[0].batchId === it.batchId && String(p.item.batchId || '') !== '') { p.rows.push(it); continue; }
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
  return blocks;
}

function FoldBody({ text, className = '', forceOpen = false }: { text: string; className?: string; forceOpen?: boolean }) {
  const [open, setOpen] = useState(false), fold = needFold(text);
  if (!text) return null;
  const html = renderMarkdown(open || !fold ? text : text.slice(0, fold ? Math.max(text.lastIndexOf('\n', 280), 280) : text.length) + (fold ? '\n\n…' : ''));
  return (<div className={'pl-tl-body ' + className}>
    <div className={'pl-md pl-tl-text' + (fold && !open && !forceOpen ? ' clamp' : '')} data-testid="pl-dyn-msg-text" dangerouslySetInnerHTML={{ __html: html }} />
    {fold && !forceOpen ? <button type="button" className="pl-tl-fold" data-testid="pl-dyn-body-expand" aria-expanded={open} onClick={() => setOpen(v => !v)}>{tr(open ? 'tasks.tl.collapse' : 'common.expand')}</button> : null}
  </div>);
}

/* T022 S4 反馈返工 R3（C-40）：每条消息默认只显示标题/一行摘要；pl-dyn-msg-expand 原地展开、再点收起（aria-expanded 对账）。 */
const plainOf = (t: unknown) => String(t || '').replace(/^#{1,6}\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '').replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]*)\*\*/g, '$1').replace(/^#{1,6}\s*/, '').replace(/[#>*_`~\[\]()|-]/g, '').replace(/\s+/g, ' ').trim();
/* C-45.6：摘要/标题输出前的兜底清洗——未配对反引号、`**`、残留 `##` 一律去掉。 */
const plainText = (t: unknown) => plainOf(t).replace(/`+/g, '').replace(/\*+/g, '').replace(/#+/g, '').replace(/\s+/g, ' ').trim();
function Collapsible({ summary, children, msgOpen, onToggle, empty, foldable = true }: { summary: React.ReactNode; children: React.ReactNode; msgOpen: boolean; onToggle: () => void; empty?: boolean; foldable?: boolean }) {
  /* C-44.7：无可显示内容 → 不渲染气泡与展开按钮。C-45.4：没有「折叠后未显示的内容」（foldable=false）→ 直接显示全文、不渲染展开按钮。 */
  if (empty) return null;
  /* C-45.4：不折叠时只渲染一份完整内容（children 自带全文/标题），不叠加摘要。 */
  if (!foldable) return (<React.Fragment>{children}</React.Fragment>);
  return (<React.Fragment>
    {summary}
    {open0(msgOpen, children)}
    <button type="button" className="pl-tl-fold" data-testid="pl-dyn-msg-expand" aria-expanded={msgOpen} onClick={onToggle}>{tr(msgOpen ? 'tasks.tl.collapse' : 'common.expand')}</button>
  </React.Fragment>);
}
const open0 = (msgOpen: boolean, children: React.ReactNode) => (msgOpen ? children : null);
/* 左侧对话框：头像在左列（头像上、名字下），气泡在右；默认折叠，点展开按钮原地显示完整内容（C-40）。 */
function Bubble({ item, tag, name, node, engine, body, title, className = '', children, target, avatarName }: { item: UiRow; tag: string; name: string; node?: string | null; engine?: boolean; body: string; title?: string; className?: string; children?: React.ReactNode; target?: React.ReactNode; avatarName?: string }) {
  /* C-43（§9.B）：meta 行（类型/对象/环节/时间）在气泡外上方；气泡第一行＝标题或一行摘要；身份外置左列。 */
  const [msgOpen, setMsgOpen] = useState(false);
  const agent = engine ? null : agentOf(item.actorSeed, String(item.actorName || ''));
  /* C-45.6：title 与 body 去标记后互含（预警标题常嵌正文）→ 只保留一份较长者；摘要走纯文本不出原始 Markdown。 */
  const tPlain = plainOf(title), bPlain = plainOf(body);
  /* 互含，或「title = 前缀 + 正文片段」（tPlain 末尾与 bPlain 开头有 ≥20 字公共片段）都视作重叠。 */
  const overlapLen = (x: string, y: string) => { const max = Math.min(x.length, y.length); for (let n = max; n >= 20; n--) if (y.startsWith(x.slice(x.length - n))) return n; return 0; };
  const embedded = Boolean(tPlain && bPlain && overlapLen(tPlain, bPlain) > 0);
  const dup = Boolean(tPlain && bPlain && (tPlain.includes(bPlain) || bPlain.includes(tPlain)));
  const prefixOnly = dup && bPlain.length > tPlain.length ? '' : (embedded ? tPlain.slice(0, tPlain.length - (overlapLen(tPlain, bPlain) || 0)).replace(/[：:，,。.\s]+$/, '') : '');
  const effTitle = title ? ((dup && bPlain.length > tPlain.length) ? '' : (embedded ? prefixOnly : title)) : '';
  const effBody = dup && tPlain.length >= bPlain.length ? '' : body;
  const sumText = plainText(effTitle ? effTitle : effBody).slice(0, 90);
  const bEmpty = !plainOf(effTitle) && !plainOf(effBody) && children === undefined;
  /* C-45.4：正文短（≤90 字）或与标题同文 → 直接全文，不折叠。 */
  const bFold = plainOf(effBody).length > 90 && !(effTitle && plainOf(effBody) === plainOf(effTitle));
  return (<div className={'pl-tl-msg' + (engine ? ' noside' : '') + (className ? ' ' + className : '')} data-testid="pl-dyn-msg" data-kind={item.kind} data-id={itemKey(item)} data-at={String(atOf(item))} aria-expanded={msgOpen} role="article">
    {!engine ? (<div className="pl-tl-side">
      <span className="pl-tl-ava" data-testid="pl-dyn-avatar"><Avatar agent={agent} size={30} /></span>
      <span className="pl-tl-name" data-testid="pl-dyn-name">{avatarName || name}</span>
    </div>) : null}
    <div className="pl-tl-main">
      <div className="pl-tl-meta" data-testid="pl-dyn-meta"><span className={'pl-chip pl-tl-tag k-' + item.kind}>{tag}</span>{target}{node ? <span className="pl-tl-node">{node}</span> : null}<span className="pl-tl-time">{timeText(atOf(item))}</span></div>
      {!bEmpty ? (<div className="pl-tl-bubble">
        <Collapsible msgOpen={msgOpen} onToggle={() => setMsgOpen(v => !v)} empty={bEmpty} foldable={bFold} summary={<div className="pl-tl-sum"><span className={effTitle ? 'pl-tl-title' : 'pl-tl-sumtxt'}>{sumText}</span></div>}>
          <div className="pl-tl-body">{!bFold && plainOf(effTitle) ? <div className="pl-tl-title">{plainText(effTitle)}</div> : null}{plainOf(effBody) ? <div className="pl-md pl-tl-text" data-testid="pl-dyn-msg-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(effBody) }} /> : null}</div>
        </Collapsible>
      </div>) : null}
    </div>
  </div>);
}
const letter = (i: number) => String.fromCharCode(65 + i);
function AskCard({ rows, taskId, sessionId }: { rows: UiRow[]; taskId: string; sessionId?: string }) {
  /* C-43.6（2-A）：一组分批一个气泡；meta 行在气泡外；默认首题标题一行；展开按题号列全部题目/选项/回复＋状态与去回答。 */
  const first = rows[0], open = rows.some((r) => r.status === 'pending'), expired = !open && rows.some((r) => r.status === 'expired');
  const statusKey = open ? 'tasks.tl.askPending' : expired ? 'tasks.tl.askExpired' : 'tasks.tl.askAnswered';
  const fromName = String(first.actorName || ''), agent = agentOf(first.actorSeed, fromName);
  const [msgOpen, setMsgOpen] = useState(false);
  const summary = <div className="pl-tl-sum"><span className="pl-tl-title">{plainText(rows[0]?.title)}</span></div>;
  /* C-45.4：提问组有选项/多题/正文/回复才可展开；仅单题纯标题时直接显示。 */
  const aFold = rows.length > 1 || rows.some((r) => parseStoredOptions(String(r.optionsJson || '[]')).length > 0 || plainOf(r.body) || r.status === 'answered');
  return (<div className="pl-tl-msg k-ask" data-testid="pl-dyn-msg" data-kind="ask" data-id={itemKey(first)} data-rows={rows.length} data-at={String(atOf(first))} aria-expanded={msgOpen} role="article">
    <div className="pl-tl-side">
      <span className="pl-tl-ava" data-testid="pl-dyn-avatar"><Avatar agent={agent} size={30} /></span>
      <span className="pl-tl-name" data-testid="pl-dyn-name">{fromName}</span>
    </div>
    <div className="pl-tl-main">
      <div className="pl-tl-meta" data-testid="pl-dyn-meta"><span className="pl-chip pl-tl-tag k-ask">{tr('tasks.tl.tagAsk')}</span><span className="pl-tl-target" data-testid="pl-dyn-target">{tr('tasks.tl.targetYou')}</span>{first.nodeName ? <span className="pl-tl-node">{first.nodeName}</span> : null}<span className="pl-tl-time">{timeText(atOf(first))}</span></div>
      <div className="pl-tl-bubble">
        <Collapsible msgOpen={msgOpen} onToggle={() => setMsgOpen(v => !v)} foldable={aFold} summary={summary}>
          {rows.map((q, i) => { const options = parseStoredOptions(String(q.optionsJson || '[]')), answered = q.status === 'answered'; return (<div className="pl-tl-q" key={itemKey(q)} data-seq={q.seq}>
            <div className="pl-tl-qtitle"><span className="pl-tl-qnum">{q.seq}</span><span className="pl-tl-qtext">{q.title}</span></div>
            {q.body ? <div className="pl-dp-qdetail pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(q.body || '')) }} /> : null}
            {options.length ? <ol className="pl-tl-opts">{options.map((o, j) => <li key={j} value={letter(j)}><span className="pl-tl-optletter">{letter(j)}.</span><span className="pl-tl-optlabel">{o.label}{o.recommended ? <span className="pl-chip">{tr('dp.recommended')}</span> : null}</span>{o.description ? <div className="pl-dp-qdetail pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(o.description || '')) }} /> : null}</li>)}</ol> : null}
            {q.multi ? <div className="pl-muted pl-tl-multi">{tr('dp.pickMulti')}</div> : null}
            {answered ? <div className="pl-tl-reply" data-testid="pl-dyn-reply"><span className="pl-tl-replywho">{humanAgentOf(sessionId).displayName}</span><div className="pl-md pl-tl-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(q.replyText || '')) }} />{q.repliedAt ? <span className="pl-tl-time">{tr('tasks.tl.answeredAt', { t: timeText(atOf({ at: q.repliedAt } as UiRow)) })}</span> : null}</div> : null}
          </div>); })}
          <div className="pl-tl-status" data-testid="pl-dyn-msg-status">{tr(statusKey)}{open ? <button type="button" className="pl-a-link pl-tl-goto" data-testid="pl-dyn-goto-answer" onClick={() => decisionBus.open({ kind: 'askBatch', batchId: first.batchId, taskId, fromName })}>{tr('inbox.openAsk')}</button> : null}</div>
        </Collapsible>
      </div>
    </div>
  </div>);
}
function ConsultBubble({ item, sessionId }: { item: UiRow; sessionId?: string }) {
  /* C-43：meta 行在气泡外；气泡首行＝标题摘要，展开＝正文＋回复。 */
  const [msgOpen, setMsgOpen] = useState(false);
  const who = String(item.targetAgentName || ''), node = String(item.targetNodeName || '');
  const replied = Boolean(item.replyText);
  const statusKey = replied ? '' : item.status === 'unroutable' ? 'tasks.tl.consultUnroutable' : 'tasks.tl.consultPending';
  const target = who ? (<span className="pl-tl-target" data-testid="pl-dyn-target">@{who}<Avatar agent={agentOf(item.targetAgentSeed, who)} size={14} /></span>) : null; /* node 由 meta 行环节名承担 */
  const agent = agentOf(item.actorSeed, String(item.actorName || ''));
  const sumText = plainText(item.title).slice(0, 90);
  const cEmpty = !sumText && !plainOf(item.body) && !replied && !statusKey;
  const cFold = plainOf(item.body).length > 90 || replied || Boolean(statusKey);
  return (<div className="pl-tl-msg" data-testid="pl-dyn-msg" data-kind="consult" data-id={itemKey(item)} data-at={String(atOf(item))} aria-expanded={msgOpen} role="article">
    <div className="pl-tl-side">
      <span className="pl-tl-ava" data-testid="pl-dyn-avatar"><Avatar agent={agent} size={30} /></span>
      <span className="pl-tl-name" data-testid="pl-dyn-name">{String(item.actorName || '')}</span>
    </div>
    <div className="pl-tl-main">
      <div className="pl-tl-meta" data-testid="pl-dyn-meta"><span className="pl-chip pl-tl-tag k-consult">{tr('tasks.tl.tagConsult')}</span>{target}{node ? <span className="pl-tl-node">{node}</span> : null}<span className="pl-tl-time">{timeText(atOf(item))}</span></div>
      {!cEmpty ? (<div className="pl-tl-bubble">
        <Collapsible msgOpen={msgOpen} onToggle={() => setMsgOpen(v => !v)} empty={cEmpty} foldable={cFold} summary={<div className="pl-tl-sum"><span className="pl-tl-sumtxt">{sumText}</span></div>}>
          <div className="pl-tl-body">
            {item.body ? <FoldBody text={String(item.body)} forceOpen /> : null}
            {replied ? <div className="pl-tl-reply" data-testid="pl-dyn-reply"><span className="pl-tl-replywho">{humanAgentOf(sessionId).displayName}</span><FoldBody text={String(item.replyText || '')} forceOpen />{item.repliedAt ? <span className="pl-tl-time">{tr('tasks.tl.answeredAt', { t: timeText(atOf({ at: item.repliedAt } as UiRow)) })}</span> : null}</div> : null}
            {statusKey ? <div className="pl-tl-status" data-testid="pl-dyn-msg-status">{tr(statusKey)}{item.status === 'unroutable' ? <span className="pl-muted"> · {tr('tasks.tl.consultNoSession')}</span> : null}</div> : null}
          </div>
        </Collapsible>
      </div>) : null}
    </div>
  </div>);
}
const VERDICT_KEY: Record<string, string> = { approve: 'tasks.tl.verdictApprove', rework: 'tasks.tl.verdictRework', abort: 'tasks.tl.verdictAbort', feedback: 'tasks.tl.verdictFeedback' };
function VerdictMessages({ delivery, verdict, taskId, humanAgent }: { delivery: UiRow | null; verdict: UiRow | null; taskId: string; humanAgent: UiRow | null }) {
  /* C-43.1（1-A）：交付与裁决拆成两条独立消息。交付＝执行 Agent @你；裁决＝工作区内置 human（真实头像/名字），无 target。 */
  const [dOpen, setDOpen] = useState(false), [vOpen, setVOpen] = useState(false);
  const dAgent = agentOf(delivery?.actorSeed, String(delivery?.actorName || ''));
  const dSum = plainText(delivery?.evidence).slice(0, 90);
  const vTag = tr(VERDICT_KEY[String(verdict?.verdict || '')] || 'tasks.tl.tagVerdict');
  const vText = plainOf(verdict?.verdictText), vNote = plainOf(verdict?.note);
  /* C-44.7：无正文＝verdictText 为空或与动作标签同文，且无 note → 不渲染气泡。 */
  const vEmpty = !((vText && vText !== vTag) || vNote);
  const vSum = plainText(vText && vText !== vTag ? vText : (vNote || vTag));
  const dEmpty = !plainOf(delivery?.evidence) && !Number(delivery?.waitingHuman);
  const dFold = plainOf(delivery?.evidence).length > 90;
  const dNode = delivery && (<div className="pl-tl-msg" data-testid="pl-dyn-msg" data-kind="delivery" data-id={itemKey(delivery)} data-at={String(atOf(delivery))} aria-expanded={dOpen} role="article">
    <div className="pl-tl-side">
      <span className="pl-tl-ava" data-testid="pl-dyn-avatar"><Avatar agent={dAgent} size={30} /></span>
      <span className="pl-tl-name" data-testid="pl-dyn-name">{String(delivery?.actorName || '')}</span>
    </div>
    <div className="pl-tl-main">
      <div className="pl-tl-meta" data-testid="pl-dyn-meta"><span className="pl-chip pl-tl-tag k-delivery">{tr('tasks.tl.tagDelivery')}</span><span className="pl-tl-target" data-testid="pl-dyn-target">{tr('tasks.tl.targetYou')}</span>{delivery?.nodeName ? <span className="pl-tl-node">{delivery.nodeName}</span> : null}<span className="pl-tl-time">{timeText(atOf(delivery))}</span></div>
      {!dEmpty ? (<div className="pl-tl-bubble">
        <Collapsible msgOpen={dOpen} onToggle={() => setDOpen(v => !v)} empty={dEmpty} foldable={dFold} summary={<div className="pl-tl-sum"><span className="pl-tl-sumtxt">{dSum}</span></div>}>
          <div className="pl-tl-body">
            <div className="pl-md pl-tl-text" data-testid="pl-dyn-msg-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(delivery?.evidence || '')) }} />
            {Number(delivery?.waitingHuman) ? <div className="pl-tl-status" data-testid="pl-dyn-msg-status">{tr('tasks.tl.awaiting')}<button type="button" className="pl-a-link pl-tl-goto" data-testid="pl-dyn-goto-decide" onClick={() => decisionBus.open({ kind: 'gate', taskId, nodeId: delivery.nodeId })}>{tr('inbox.openGate')}</button></div> : null}
          </div>
        </Collapsible>
      </div>) : null}
    </div>
  </div>);
  const vNode = verdict && (<div className="pl-tl-msg" data-testid="pl-dyn-msg" data-kind="verdict" data-id={itemKey(verdict)} data-at={String(atOf(verdict))} aria-expanded={vOpen} role="article">
    <div className="pl-tl-side">
      <span className="pl-tl-ava" data-testid="pl-dyn-avatar"><Avatar agent={humanAgent} size={30} /></span>
      <span className="pl-tl-name" data-testid="pl-dyn-name">{humanAgent?.displayName || humanAgent?.name || ''}</span>
    </div>
    <div className="pl-tl-main">
      <div className="pl-tl-meta" data-testid="pl-dyn-meta"><span className="pl-chip pl-tl-tag k-verdict">{tr(VERDICT_KEY[String(verdict?.verdict || '')] || 'tasks.tl.tagVerdict')}</span>{verdict?.nodeName ? <span className="pl-tl-node">{verdict.nodeName}</span> : null}<span className="pl-tl-time">{timeText(atOf(verdict))}</span></div>
      {!vEmpty ? (<div className="pl-tl-bubble">
        <Collapsible msgOpen={vOpen} onToggle={() => setVOpen(v => !v)} empty={vEmpty} foldable={false} summary={<div className="pl-tl-sum"><span className="pl-tl-sumtxt">{vSum}</span></div>}>
          <div className="pl-tl-body">
            {verdict?.verdictText ? <div className="pl-md pl-tl-text" data-testid="pl-dyn-msg-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(verdict.verdictText)) }} /> : null}
            {verdict?.note && !(vText && plainOf(verdict.note).includes(vText)) ? <div className="pl-md pl-tl-text pl-tl-note-extra" data-testid="pl-dyn-reply" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(verdict.note)) }} /> : null}
          </div>
        </Collapsible>
      </div>) : null}
    </div>
  </div>);
  return (<React.Fragment>{delivery ? dNode : null}{verdict ? vNode : null}</React.Fragment>);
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
    fetchPage(null, filter).then((d) => { if (seq !== seqRef.current) return; setItems(d.items || []); setCounts(d.counts || {}); setHasMore(!!d.hasMore); setNextCursor(d.nextCursor || null); setLoading(false); })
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
        {b.kind === 'msg' && b.item.kind === 'notice' ? <Bubble item={b.item} tag={tr('tasks.tl.tagNotice')} name={String(b.item.actorName || tr('tasks.tl.engine'))} engine={!b.item.actorName} node={b.item.nodeName} title={stripTitle(String(b.item.title || ''))} body={String(b.item.body || '')} className={'k-notice lv-' + String(b.item.level || 'info')}  target={<span className="pl-tl-target" data-testid="pl-dyn-target">{tr('tasks.tl.targetYou')}</span>} /> : null}
        {/* 预警级通知：Agent 发出的（piline_notify_user level=warn）显示 Agent 名与环节；引擎产生的显示「引擎」且不带环节（D9 / D16）。 */}
        {b.kind === 'msg' && b.item.kind === 'warn' ? <Bubble item={b.item} tag={tr('tasks.tl.tagWarn')} name={String(b.item.actorName || tr('tasks.tl.engine'))} engine={!b.item.actorName} body={String(b.item.body || '')} title={stripTitle(String(b.item.title || ''))} className="k-warn"  target={<span className="pl-tl-target" data-testid="pl-dyn-target">{tr('tasks.tl.targetYou')}</span>} /> : null}
        {b.kind === 'msg' && b.item.kind === 'consult' ? <ConsultBubble item={b.item} sessionId={sessionId} /> : null}
        {b.kind === 'ask' ? <AskCard rows={b.rows} taskId={taskId} sessionId={sessionId} /> : null}
        {b.kind === 'verdict' ? <VerdictMessages delivery={b.delivery} verdict={b.verdict} taskId={taskId} humanAgent={(cacheFor('workspace', sessionId || '').state?.agents || []).find((a: UiRow) => a.name === 'human') || null} /> : null}
        {b.kind === 'sys' ? <SystemBlock rows={b.rows} /> : null}
      </React.Fragment>))}
    </div>
    {away && !loading ? <button type="button" className="pl-tl-latest" data-testid="pl-dyn-back-latest" onClick={() => { toBottom(); setAway(false); }}>{tr('tasks.tl.backLatest')}</button> : null}
    <div className="pl-tl-foot pl-muted">{tr('tasks.tl.readOnly')}</div>
  </div>);
}
