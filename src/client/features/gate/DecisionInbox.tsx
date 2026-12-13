import React, { useState } from 'react';
import { tr, errText } from '../../i18n';
import { relativeTime, taskHumanBlocked } from '../../lib/format';
import { decisionBus } from '../../store/decision-bus';
import { postAction } from '../../store/api';
import { FoldIcon } from '../../components/Icons';

/** 三类待决策卡：轻询问（Agent 提的一组问题）、重决策（人工环节等裁决）、受阻（执行者做不下去了）。 */
export type DecisionKind = 'light' | 'heavy' | 'blocked';
export type DecisionCard = { key: string; kind: DecisionKind; taskId: string; nodeId?: string; batchId?: string; taskLabel: string; nodeName: string; fromName: string; at: any; count: number; expired: boolean; reason?: string; brief?: string };
const ts = (v: any) => Number(v) || 0;
/** 受阻码 → 用户看得懂的一句话（通知缺失时的兜底）。 */
const BLOCKED_REASON_KEYS: Record<string, string> = { external: 'inbox.blockedExternal', human: 'inbox.blockedHuman' };

/** 受阻环节：status=blocked 且不是在等人裁决（blockedReason!=='human'）——执行者做不下去了，需要人介入。 */
export const taskNodesStuck = (t: any) => (t?.nodes || []).filter((n: any) => n.status === 'blocked' && n.blockedReason !== 'human');

/** **唯一的卡片组装函数**：三类卡片都从这里产出同一形状的数据，渲染组件与角标计数共用。
 *  排序：受阻（流程已停）→ 重决策（等人裁决）→ 轻询问。同类内按时间新到旧。 */
export function decisionCards(state: any): DecisionCard[] {
  const cards: DecisionCard[] = [];
  const label = (t: any) => `${t.displayId || ''} ${t.title || ''}`.trim();
  /* 任务已关（终止 / 完成 / 归档）就不再出卡：它的问题已无人可答、环节已无需解除，留着只会像 T010 那样悬在那。
     注意这与 D7「超时问题仍留收件箱可补答」不冲突——D7 说的是仍然开着的任务。 */
  const open = (t: any) => !t?.archivedAt && t?.status !== 'terminated' && t?.status !== 'completed';
  for (const t of (state?.tasks || [])) {
    if (!open(t)) continue;
    for (const n of taskHumanBlocked(t)) cards.push({
      key: 'g:' + n.id, kind: 'heavy', taskId: t.id, nodeId: n.id, taskLabel: label(t),
      nodeName: n.name || '', fromName: t.ownerName || 'Agent', at: n.updatedAt || t.updatedAt, count: 1, expired: false,
      brief: tr('inbox.waitingOn', { node: n.name || '' }),
    });
    /* v0.4.0 消息机制：执行者受阻后不再叫醒 L1，改为在这里给人一张卡，写清哪个环节、为什么。 */
    for (const n of taskNodesStuck(t)) {
      /* 优先按 nodeId 精确匹配该环节的受阻通知；通知没带节点时才退回按文案找（任务里只有一个受阻环节时才可靠）。 */
      const stuckText = (x: any) => /受阻/.test(String(x?.summary || x?.title || ''));
      const nodeless = (t.notices || []).filter((x: any) => !x.nodeId && stuckText(x));
      const notice = (t.notices || []).find((x: any) => x.nodeId === n.id && stuckText(x)) || (nodeless.length === 1 ? nodeless[0] : undefined);
      cards.push({
        key: 'b:' + n.id, kind: 'blocked', taskId: t.id, nodeId: n.id, taskLabel: label(t),
        nodeName: n.name || '', fromName: n.assigneeName || t.ownerName || 'Agent', at: n.updatedAt || t.updatedAt, count: 1, expired: false,
        /* 原因优先取受阻通知；节点早于「受阻写通知」逻辑被阻塞时没有通知，退回用受阻码翻译一句人话，保证卡片不会空着。 */
        reason: (String(notice?.summary || notice?.title || '').replace(/^环节「[^」]*」受阻\s*(?:（[^）]*）|\([^)]*\))?\s*[：:]?\s*/, '').trim()
          || tr(BLOCKED_REASON_KEYS[String(n.blockedReason || '')] || 'inbox.blockedGeneric')).slice(0, 120),
      });
    }
  }
  const batches = new Map<string, any>();
  for (const m of (Array.isArray(state?.asks) ? state.asks : [])) {
    if (!m?.batchId || m.status === 'answered') continue;
    const taskOpen = (state?.tasks || []).find((t: any) => t.id === m.taskId);
    if (taskOpen && !open(taskOpen)) continue;
    const b = batches.get(m.batchId);
    if (b) { b.count += 1; b.expired = b.expired || m.status === 'expired'; }
    else batches.set(m.batchId, { ...m, count: 1, expired: m.status === 'expired' });
  }
  for (const b of batches.values()) cards.push({
    key: 'a:' + b.batchId, kind: 'light', taskId: b.taskId, batchId: b.batchId, taskLabel: `${b.taskDisplayId || ''} ${b.taskTitle || ''}`.trim(),
    nodeName: b.batchNodeName || b.nodeName || '', fromName: b.batchFromName || b.fromName || 'Agent', at: b.batchFirstAt || b.createdAt, count: b.count, expired: b.expired,
    /* 中间一行：这组问题的第一题，让人不点开也知道在问什么。 */
    brief: String(b.title || b.question || '').trim(),
  });
  const rank: Record<DecisionKind, number> = { blocked: 2, heavy: 1, light: 0 };
  return cards.sort((a, b) => (rank[b.kind] - rank[a.kind]) || (ts(b.at) - ts(a.at)));
}

/** 每类卡片**只有这几处不同**：三个文案 + 点击行为。布局与结构完全一致，改样式只改这一张表和 CSS 的一个变量。 */
const KIND: Record<DecisionKind, { badge: string; source: (c: DecisionCard) => string; foot: string; action: string; open: (c: DecisionCard) => any }> = {
  light:   { badge: 'inbox.kindLight',   source: (c) => tr('inbox.askBy', { name: c.fromName }),      foot: 'inbox.askCount',  action: 'inbox.openAsk',  open: (c) => ({ kind: 'askBatch', batchId: c.batchId, taskId: c.taskId, fromName: c.fromName }) },
  heavy:   { badge: 'inbox.kindHeavy',   source: (c) => tr('inbox.askBy', { name: c.fromName }),      foot: 'inbox.humanNode', action: 'inbox.openGate', open: (c) => ({ kind: 'gate', taskId: c.taskId, nodeId: c.nodeId }) },
  blocked: { badge: 'inbox.kindBlocked', source: (c) => tr('inbox.blockedBy', { name: c.fromName }), foot: 'inbox.needsHuman', action: 'inbox.openTask', open: null as any },
};

/** 单张待决策卡。四行固定结构：任务行 / 来源行 /（仅受阻）原因行 / 页脚行。 */
function InboxCard({ card, state, sessionId, onError }: { card: DecisionCard; state: any; sessionId?: string; onError?: (msg: string) => void }) {
  const k = KIND[card.kind];
  const words = card.taskLabel.split(' ');
  const foot = card.kind === 'light' ? tr(k.foot, { n: card.count }) : tr(k.foot);
  const [ignoring, setIgnoring] = useState(false);
  const onClick = () => decisionBus.open(card.kind === 'blocked'
    ? { kind: 'blocked', taskId: card.taskId, nodeId: card.nodeId, reason: card.reason }
    : k.open(card));
  /* 「忽略」（Geeson D2-A）：人在聊天里聊开了、Agent 却忘了入账时，给卡片一个出口。只对询问卡——等待要你确认，受阻要你解除，都不能「忽略」。 */
  const ignore = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (ignoring || !card.batchId) return;
    setIgnoring(true);
    const r: any = await postAction('workspace', 'ask.ignore', { batchId: card.batchId, note: tr('inbox.ignoredNote') }, sessionId);
    setIgnoring(false);
    if (!r.ok) { onError?.(errText(r.error, r.code)); return; } /* 失败不能静默：忽略没生效时卡片还在，要让人知道为什么。 */
  };
  return (<button type="button" className={'pl-inbox-card kind-' + card.kind} data-kind={card.kind} onClick={onClick} title={card.reason || undefined}>
    <span className="pl-inbox-row top"><span className="pl-id">{words[0]}</span><span className="pl-inbox-card-task">{words.slice(1).join(' ')}</span>
      <span className="pl-inbox-card-kind">{tr(k.badge)}</span><span className="pl-spacer" /><span className="pl-inbox-card-at">{relativeTime(card.at) || ''}</span></span>
    <span className="pl-inbox-row src">{card.nodeName ? <span className="pl-inbox-node">{card.nodeName}</span> : null}{k.source(card)}</span>
    {(card.kind === 'blocked' ? card.reason : card.brief)
      ? <span className="pl-inbox-row reason" title={card.kind === 'blocked' ? card.reason : card.brief}>{card.kind === 'blocked' ? card.reason : card.brief}</span>
      : <span className="pl-inbox-row reason empty" aria-hidden="true">&nbsp;</span>}
    <span className="pl-inbox-row foot"><span className="pl-inbox-card-kind sub">{foot}</span>
      {card.expired ? <span className="pl-inbox-expired">{tr('inbox.expired')}</span> : null}<span className="pl-spacer" />
      {card.kind === 'light' ? <span className="pl-inbox-ignore" role="button" tabIndex={0} aria-label={tr('inbox.ignore')} title={tr('inbox.ignoreTip')}
        onClick={ignore} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ignore(e as any); } }}>{ignoring ? tr('dp.working') : tr('inbox.ignore')}</span> : null}
      <span className="go">{tr(k.action)} →</span></span>
  </button>);
}

/** 插件页顶部提醒卡：只写来源（任务 · 环节 · Agent · 时间），不展示题目；点击在弹框里逐题作答。 */
const COLLAPSE_KEY = 'piline.inbox.collapsed';
/** 待决策「篮子」：可折叠（状态记在本机），卡片小固定宽度横向流式排列，尽量少占地方。 */
export function DecisionInbox({ state, openTask, sessionId, onError }: any) {
  const cards = decisionCards(state);
  const [collapsed, setCollapsed] = useState<boolean>(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } });
  const toggle = () => setCollapsed((v) => { const n = !v; try { localStorage.setItem(COLLAPSE_KEY, n ? '1' : '0'); } catch {} return n; });
  if (!cards.length) return null;
  const expanded = !collapsed;
  return (<div className={'pl-inbox' + (expanded ? '' : ' collapsed')} role="region" aria-label={tr('inbox.title')}>
    <button type="button" className="pl-inbox-head" onClick={toggle} aria-expanded={expanded} title={tr(expanded ? 'inbox.collapse' : 'inbox.expand')}>
      <span className="pl-chev-btn" aria-hidden="true"><FoldIcon open={expanded} size={13} /></span>
      <span className="pl-inbox-badge">{cards.length}</span>{tr('inbox.title')}
      {collapsed ? <span className="pl-inbox-sum">{cards.map((c) => c.taskLabel.split(' ')[0]).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</span> : null}
      <span className="pl-spacer" /><span className="pl-inbox-hint">{tr(expanded ? 'inbox.collapse' : 'inbox.expand')}</span></button>
    <div className="pl-inbox-cards" hidden={collapsed}>{cards.map((c) => <InboxCard key={c.key} card={c} state={state} sessionId={sessionId} onError={onError} />)}</div>
  </div>);
}
