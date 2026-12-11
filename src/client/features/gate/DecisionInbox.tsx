import React, { useState } from 'react';
import { tr } from '../../i18n';
import { relativeTime, taskHumanBlocked } from '../../lib/format';
import { decisionBus } from '../../store/decision-bus';

/* Pending decision inbox (RP R2): human-gate nodes + pending/expired agent asks. */
export function DecisionInbox({ state, act, busy }: any) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [textAnswer, setTextAnswer] = useState<Record<string, string>>({});
  const asks = Array.isArray(state?.asks) ? state.asks : [];
  const humanPending: Array<{ t: any; n: any }> = [];
  (state?.tasks || []).forEach((t: any) => taskHumanBlocked(t).forEach((n: any) => humanPending.push({ t, n })));
  if (!asks.length && !humanPending.length) return null;

  const toggle = (id: string, label: string, multi: boolean) => setPicked(p => {
    const cur = p[id] || [];
    return { ...p, [id]: !multi ? [label] : (cur.includes(label) ? cur.filter(x => x !== label) : [...cur, label]) }; });
  const submit = async (m: any) => {
    const sel = picked[m.id] || [];
    const answer = sel.length ? (m.multi ? JSON.stringify(sel) : sel[0]) : String(textAnswer[m.id] || '').trim();
    if (answer) await act('ask.answer', { messageId: m.id, answer }, tr('inbox.answered')); };
  const time = (at: any) => <span>{relativeTime(at) || ''}</span>;

  return (<div className="pl-inbox" role="region" aria-label={tr('inbox.title')}>
      <div className="pl-inbox-head"><span className="pl-inbox-badge">{asks.length + humanPending.length}</span>{tr('inbox.title')}</div>
      {humanPending.map(({ t, n }) => (<button key={'h' + n.id} className="pl-inbox-row" onClick={() => decisionBus.open({ kind: 'gate', taskId: t.id, nodeId: n.id })}>
          <span className="pl-inbox-title"><span className="pl-id">{t.displayId}</span><span className="pl-inbox-q">{t.title}</span>{n.name ? <span className="pl-inbox-node">{n.name}</span> : null}
            <span className="pl-inbox-expired">{tr('inbox.humanNode')}</span></span><span className="pl-inbox-meta">{time(t.updatedAt)}</span></button>))}
      {asks.map((m: any) => {
        const sel = picked[m.id] || [], txt = textAnswer[m.id] || '';
        return (<div className="pl-inbox-row" key={m.id}><span className="pl-inbox-title"><span className="pl-id">{m.taskTitle || '—'}</span><span className="pl-inbox-q">{m.nodeName || ''}</span>
              {m.status === 'expired' ? <span className="pl-inbox-expired">{tr('inbox.expired')}</span> : null}</span>
            <span className="pl-inbox-meta"><span>{tr('inbox.askBy', { name: m.fromName || 'Agent' })}</span>{time(m.createdAt)}</span>
            <button className="pl-inbox-q as-btn" onClick={() => decisionBus.open({ kind: 'ask', messageId: m.id, taskId: m.taskId, msg: m })}>{m.question}</button>
            {(m.options || []).length ? (<span className="pl-inbox-opts">
                {m.options.map((o: string) => <button key={o} className={'pl-button' + (sel.includes(o) ? ' primary' : '')} disabled={busy} onClick={() => toggle(m.id, o, !!m.multi)}>{o}</button>)}
              </span>) : null}<span className="pl-inbox-actions">
              <input className="pl-inbox-text" placeholder={tr('inbox.textPlaceholder')} value={txt} disabled={busy} onChange={e => setTextAnswer(p => ({ ...p, [m.id]: e.target.value }))} />
              <button className="pl-button primary" disabled={busy || !(sel.length || txt.trim())} onClick={() => submit(m)}>{tr('inbox.submit')}</button></span></div>); })}</div>); }
