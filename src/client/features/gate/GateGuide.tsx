import React, { useState } from 'react';
import { tr, useLang } from '../../i18n';
import { taskHumanBlocked } from '../../lib/format';
import { usePiline, latestWorkspaceSessionId, cachedWorkspaceStates, TAB_ID } from '../../store/piline-store';
import { decisionBus } from '../../store/decision-bus';

/* Composer-dock gate reminder card (B1). Uses decisionBus pendingTarget queue (no setTimeout race). */
export function GateGuide({ sessionId, ctx }: any) {
  useLang();
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const sid = sessionId || latestWorkspaceSessionId();
  const { state } = usePiline('workspace', sid);
  const states = sid && state ? [state] : cachedWorkspaceStates();

  const pending: Array<{ t: any; n: any }> = [];
  states.forEach((st: any) => (st?.tasks || []).forEach((t: any) => taskHumanBlocked(t).forEach((n: any) => pending.push({ t, n }))));
  const shown = pending.filter(p => !hidden.has(p.n.id));
  if (!shown.length) return null;

  const go = (t: any, n: any) => {
    decisionBus.open({ kind: 'gate', taskId: t.id, nodeId: n.id });
    try { ctx?.sidebarRight?.openTab?.(TAB_ID, {}); } catch {} };

  return (<div className="pl-guide" role="region" aria-label={tr('dp.gateTitle')}>
      {shown.map(({ t, n }) => (<div className="pl-guide-card" key={n.id}><span className="pl-badge l1">PiLine</span>
          <div className="pl-guide-tx"><div className="l">{`${t.displayId || ''} ${t.title || ''}`.trim()}</div><div className="s">{tr('guide.waiting', { node: n.name })}</div></div>
          <button className="pl-button primary sm" onClick={() => go(t, n)}>{tr('guide.go')}</button>
          <button className="pl-button ghost sm" aria-label={tr('dp.later')} onClick={() => setHidden(p => new Set(p).add(n.id))}>{tr('dp.later')}</button></div>))}</div>); }
