import React, { useState } from 'react';
import { tr, useLang } from '../../i18n';

/* Chat Action Card body for `piline_gate` (dsh-action-cards ActionCardBodyProps). */
export function GateCardBody(p: any) {
  useLang();
  const decision = p?.decision, act = p?.act || (() => {}), proposal = p?.proposal || {};
  const details = proposal.details && typeof proposal.details === 'object' ? proposal.details : {};
  const targets = Array.isArray(details.reworkTargets) ? details.reworkTargets.filter((t: any) => t && t.nodeId && t.name).slice(0, 5) : [];
  const toTarget = (t: any) => `${tr('gate.rework')} → ${t.name}`;

  const [busy, setBusy] = useState<string | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; verb: string; error?: string } | null>(null);
  const done = !!decision, disabled = done || !!busy;

  const run = async (verb: string, payload?: any) => {
    if (disabled) return;
    setBusy(verb); setResult(null);
    try {
      const r = await act(verb, payload);
      if (r === undefined) setResult({ ok: false, verb, error: tr('gate.lostReply') });
      else if (r.status === 'refused' || r.status === 'unconfirmed') setResult({ ok: false, verb, error: String(r.reason || r.status) });
      else setResult({ ok: true, verb });
    } catch (e: any) { setResult({ ok: false, verb, error: String(e?.message || e) }); }
    finally { setBusy(null); setPickOpen(false); } };
  const btn = (verb: string, label: string, extra?: any) => <button className="pl-button" disabled={disabled} onClick={() => run(verb)} {...extra}>{label}</button>;

  const lbl = (verb: string, fallback: string) => (busy === verb ? tr('gate.working') : fallback);
  const single = targets.length === 1 ? targets[0] : null;

  return (<div className="pl-gate-card">
      {p?.summary != null
        ? <div className="pl-gate-summary">{p.summary}</div>
        : <div><h3>{proposal.title || tr('gate.title')}</h3><p>{proposal.brief || tr('gate.brief')}</p></div>}<div className="pl-gate-actions">
        <button className="pl-button primary" disabled={disabled} onClick={() => run('approve')}>{lbl('approve', tr('gate.approve'))}</button>
        <button className="pl-button" disabled={disabled || !targets.length} title={!targets.length ? tr('gate.noReworkTarget') : (single?.name || undefined)} onClick={() => (single ? run('rework', { targetNodeId: single.nodeId }) : setPickOpen(v => !v))}>
          {lbl('rework', single ? toTarget(single) : tr('gate.rework'))}</button>
        <button className="pl-button" disabled={disabled} onClick={() => run('abort')}>{lbl('abort', tr('gate.abort'))}</button>{btn('dismiss', tr('gate.dismiss'))}</div>
      {pickOpen && targets.length > 1 ? (
        <div className="pl-gate-targets">{targets.map((t: any) => <button key={t.nodeId} className="pl-button" disabled={disabled} onClick={() => run('rework', { targetNodeId: t.nodeId })}>{toTarget(t)}</button>)}</div>
      ) : null}
      {!targets.length && !done ? <div className="pl-gate-hint">{tr('gate.noReworkTarget')}</div> : null}
      {result ? <div className={'pl-gate-result' + (result.ok ? '' : ' error')}>{result.ok ? tr(result.verb === 'rework' ? 'gate.reworked' : 'gate.done') : result.error}</div> : null}
      {done ? <div className="pl-gate-decision">{tr('gate.decided', { decision: decision.phase || decision.action || tr('gate.done') })}</div> : null}</div>); }
