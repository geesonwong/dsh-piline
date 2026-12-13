import React, { useState } from 'react';
import { tr } from '../../i18n';
import { relativeTime, taskHumanBlocked } from '../../lib/format';
import { decisionBus } from '../../store/decision-bus';
import { FoldIcon } from '../../components/Icons';

export type DecisionCard = { key: string; heavy: boolean; blocked?: boolean; taskId: string; nodeId?: string; batchId?: string; taskLabel: string; nodeName: string; fromName: string; at: any; count: number; expired: boolean; reason?: string };
const ts = (v: any) => Number(v) || 0;
/** 受阻码 → 用户看得懂的一句话（通知缺失时的兜底）。 */
const BLOCKED_REASON_KEYS: Record<string, string> = { external: 'inbox.blockedExternal', human: 'inbox.blockedHuman' };

/** 受阻环节：status=blocked 且不是在等人裁决（blockedReason!=='human'）——执行者做不下去了，需要人介入。 */
export const taskNodesStuck = (t: any) => (t?.nodes || []).filter((n: any) => n.status === 'blocked' && n.blockedReason !== 'human');

/** 待决策卡片：重决策（人工环节）一张、受阻环节一张、轻询问按提问组一张；同一数据供角标计数与列表渲染使用。 */
export function decisionCards(state: any): DecisionCard[] {
  const cards: DecisionCard[] = [];
  (state?.tasks || []).forEach((t: any) => taskHumanBlocked(t).forEach((n: any) => cards.push({
    key: 'g:' + n.id, heavy: true, taskId: t.id, nodeId: n.id, taskLabel: `${t.displayId || ''} ${t.title || ''}`.trim(),
    nodeName: n.name || '', fromName: t.ownerName || 'Agent', at: n.updatedAt || t.updatedAt, count: 1, expired: false,
  })));
  /* v0.4.0 消息机制：执行者受阻后不再叫醒 L1，改为在这里给 人 一张卡，写清哪个环节、为什么。 */
  (state?.tasks || []).forEach((t: any) => taskNodesStuck(t).forEach((n: any) => {
    /* 优先按 nodeId 精确匹配该环节的受阻通知；通知没带节点时才退回按文案找（任务里只有一个受阻环节时才可靠）。 */
    const stuckText = (x: any) => /受阻/.test(String(x?.summary || x?.title || ''));
    const notice = (t.notices || []).find((x: any) => x.nodeId === n.id && stuckText(x))
      || ((t.notices || []).filter((x: any) => !x.nodeId && stuckText(x)).length === 1 ? (t.notices || []).find((x: any) => !x.nodeId && stuckText(x)) : undefined);
    cards.push({
      key: 'b:' + n.id, heavy: true, blocked: true, taskId: t.id, nodeId: n.id, taskLabel: `${t.displayId || ''} ${t.title || ''}`.trim(),
      nodeName: n.name || '', fromName: n.assigneeName || t.ownerName || 'Agent', at: n.updatedAt || t.updatedAt, count: 1, expired: false,
      /* 原因优先取受阻通知；节点早于「受阻写通知」逻辑被阻塞时没有通知，退回用受阻码翻译一句人话，保证卡片不会空着。 */
      reason: (String(notice?.summary || notice?.title || '').replace(/^环节「[^」]*」受阻\s*(?:（[^）]*）|\([^)]*\))?\s*[：:]?\s*/, '').trim()
        || tr(BLOCKED_REASON_KEYS[String(n.blockedReason || '')] || 'inbox.blockedGeneric')).slice(0, 120),
    });
  }));
  const batches = new Map<string, any>();
  for (const m of (Array.isArray(state?.asks) ? state.asks : [])) {
    if (!m?.batchId || m.status === 'answered') continue;
    const b = batches.get(m.batchId);
    if (b) { b.count += 1; b.expired = b.expired || m.status === 'expired'; }
    else batches.set(m.batchId, { ...m, count: 1, expired: m.status === 'expired' });
  }
  for (const b of batches.values()) cards.push({
    key: 'a:' + b.batchId, heavy: false, taskId: b.taskId, batchId: b.batchId, taskLabel: `${b.taskDisplayId || ''} ${b.taskTitle || ''}`.trim(),
    nodeName: b.batchNodeName || b.nodeName || '', fromName: b.batchFromName || b.fromName || 'Agent', at: b.batchFirstAt || b.createdAt, count: b.count, expired: b.expired,
  });
  /* 受阻排最前（流程已停），其次人工裁决，最后轻询问。 */
  const rank = (c: DecisionCard) => (c.blocked ? 2 : c.heavy ? 1 : 0);
  return cards.sort((a, b) => (rank(b) - rank(a)) || (ts(b.at) - ts(a.at)));
}

/** 插件页顶部提醒卡：只写来源（任务 · 环节 · Agent · 时间），不展示题目；点击在弹框里逐题作答。 */
const COLLAPSE_KEY = 'piline.inbox.collapsed';
/** 待决策「篮子」：可折叠（状态记在本机），卡片小固定宽度横向流式排列，尽量少占地方。 */
export function DecisionInbox({ state, openTask }: any) {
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
    <div className="pl-inbox-cards" hidden={collapsed}>{cards.map((c) => (<button key={c.key} className={'pl-inbox-card' + (c.heavy ? ' heavy' : '') + (c.blocked ? ' blocked' : '')}
      onClick={() => c.blocked ? (openTask ? openTask(state.tasks.find((t: any) => t.id === c.taskId)) : null) : decisionBus.open(c.heavy ? { kind: 'gate', taskId: c.taskId, nodeId: c.nodeId } : { kind: 'askBatch', batchId: c.batchId, taskId: c.taskId })}>
      <span className="pl-inbox-card-top"><span className="pl-id">{c.taskLabel.split(' ')[0]}</span><span className="pl-inbox-card-task">{c.taskLabel.split(' ').slice(1).join(' ')}</span>
        <span className={'pl-inbox-card-kind' + (c.blocked ? ' blocked' : '')}>{tr(c.blocked ? 'inbox.kindBlocked' : c.heavy ? 'inbox.kindHeavy' : 'inbox.kindLight')}</span><span className="pl-spacer" /><span className="pl-inbox-card-at">{relativeTime(c.at) || ''}</span></span>
      <span className="pl-inbox-card-src">{c.nodeName ? <span className="pl-inbox-node">{c.nodeName}</span> : null}{tr(c.blocked ? 'inbox.blockedBy' : 'inbox.askBy', { name: c.fromName })}</span>
      {c.blocked && c.reason ? <span className="pl-inbox-card-reason" title={c.reason}>{c.reason}</span> : null}
      <span className="pl-inbox-card-foot">{c.blocked ? <span className="pl-inbox-card-kind sub">{tr('inbox.needsHuman')}</span> : c.heavy ? <span className="pl-inbox-card-kind sub">{tr('inbox.humanNode')}</span> : <span className="pl-inbox-card-n">{tr('inbox.askCount', { n: c.count })}</span>}
        {c.expired ? <span className="pl-inbox-expired">{tr('inbox.expired')}</span> : null}<span className="pl-spacer" /><span className="go">{tr(c.blocked ? 'inbox.openTask' : c.heavy ? 'inbox.openGate' : 'inbox.openAsk')} →</span></span>
    </button>))}</div>
  </div>);
}
