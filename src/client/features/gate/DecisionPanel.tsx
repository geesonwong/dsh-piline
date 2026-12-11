import React, { useState, useEffect, useRef, useCallback } from 'react';
import { tr, useLang, errText, EVENT_LABEL } from '../../i18n';
import { clockOf, pressable } from '../../lib/format';
import { postAction } from '../../store/api';
import { decisionBus } from '../../store/decision-bus';
import { useDialogFocus } from '../../components/Modal';

const isStepDone = (st: any) => st === 'done' || st === 'completed';
const OptionRow = ({ label, desc, on, onClick }: any) => (<div className={'pl-dp-opt' + (on ? ' on' : '')} {...(pressable(onClick, { role: 'radio', 'aria-checked': on }) as any)}>
    <span className="dot" /><span className="tx"><span className="l">{label}</span>{desc ? <span className="d">{desc}</span> : null}</span></div>);

/* Unified human-decision modal for human gates (`task.gate`) and agent asks (`ask.answer`). */
export function DecisionPanel({ state, sessionId }: any) {
  useLang();
  const panelRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<any>(null);
  const [choice, setChoice] = useState('approve');
  const [dest, setDest] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => decisionBus.subscribe((t: any) => {
    setTarget(t); setChoice(t.kind === 'gate' ? 'approve' : ''); setDest(null);
    setComment(''); setPicked([]); setText(''); setError(null); setDone(null);
  }), []);

  const busyRef = useRef(busy);
  busyRef.current = busy;
  const close = useCallback(() => { if (!busyRef.current) setTarget(null); }, []);
  useDialogFocus(panelRef, close, !!target);
  if (!target) return null;

  const isGate = target.kind === 'gate';
  const task = (state?.tasks || []).find((t: any) => t.id === target.taskId) || null;
  const node = isGate && task ? (task.nodes || []).find((n: any) => n.id === target.nodeId) : null;
  const msg = !isGate ? ((state?.asks || []).find((m: any) => m.id === target.messageId) || target.msg || null) : null;
  const targets = isGate && task
    ? (task.edges || []).filter((e: any) => e.kind === 'rework' && e.fromId === target.nodeId).map((e: any) => {
        const to = (task.nodes || []).find((n: any) => n.id === e.toId);
        return { nodeId: e.toId, name: to?.name || e.toId, used: e.currentIterations || 0, max: e.maxIterations || 0 };
      }) : [];
  const steps = isGate && task ? (task.nodes || []).filter((n: any) => n.nodeRole !== 'start' && n.nodeRole !== 'end') : [];
  const history = isGate && task ? [...(task.decisions || [])].reverse() : [];
  const togglePick = (label: string) => setPicked(p => (msg?.multi ? (p.includes(label) ? p.filter(x => x !== label) : [...p, label]) : [label]));
  const answer = picked.length ? (msg?.multi ? JSON.stringify(picked) : picked[0]) : text.trim();

  const submit = async () => {
    if (busy) return;
    if (isGate && choice === 'rework') {
      if (!targets.length) { setError(tr('dp.noTarget')); return; }
      if (!comment.trim()) { setError(tr('dp.commentNeed')); return; } }
    if (!isGate && !answer) { setError(tr('dp.answerNeed')); return; }
    setBusy(true); setError(null);
    const payload = isGate
      ? { taskId: target.taskId, nodeId: target.nodeId, verdict: choice, ...(choice === 'rework' ? { targetNodeId: dest || targets[0]?.nodeId } : {}), ...(comment.trim() ? { note: comment.trim() } : {}) }
      : { messageId: target.messageId, answer };
    const r: any = await postAction('workspace', isGate ? 'task.gate' : 'ask.answer', payload, sessionId);
    setBusy(false);
    if (!r.ok) { setError(errText(r.error, r.code)); return; }
    setDone(isGate ? choice : 'answered'); };

  const verdict = String(task?.note?.verdict || node?.prompt || '');
  const submitLabel = isGate
    ? (busy ? tr('dp.working') : done ? tr('dp.decided') : choice === 'approve' ? tr('dp.submitDecision') : choice === 'rework' ? tr('dp.submitRework') : tr('gate.abort'))
    : (busy ? tr('dp.working') : tr('dp.submitAnswer'));
  const footer = (<>{error ? <div className="pl-dp-error" role="alert">{error}</div> : null}{done ? <div className="pl-dp-done">{tr(isGate ? 'dp.decided' : 'inbox.answered')}</div> : null}
      <div className="pl-dp-bar"><button className="pl-button ghost" onClick={close} disabled={busy}>{tr('dp.later')}</button>
        <button className={'pl-button primary' + (isGate && choice === 'rework' ? ' warn' : '')} onClick={submit} disabled={busy || !!done}>{submitLabel}</button></div></>);
  const title = tr(isGate ? 'dp.gateTitle' : 'dp.askTitle');
  const note = task?.note || {}, noteKeys = ['requirements', 'spec', 'worktree'] as const;

  return (<div className="pl-modal pl-modal-dp" onClick={close} role="presentation">
      <div className={'pl-dp-panel' + (isGate ? ' wide' : '')} ref={panelRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}><div className="pl-dp-head">
          <span className="pl-dp-title">{title}</span>{task ? <><span className="pl-id">{task.displayId}</span><span className="pl-dp-sub">{task.title}</span></> : null}<span className="pl-spacer" />
          <button className="pl-button ghost" onClick={close} aria-label={tr('dp.close')}>✕</button></div>
        {!task || (isGate ? !node : !msg) ? (<div className="pl-dp-body">{tr('dp.gone')}<div className="pl-dp-bar"><button className="pl-button" onClick={close}>{tr('dp.close')}</button></div></div>
        ) : isGate ? (<div className="pl-dp-body"><div className="pl-dp-flow">
              {steps.map((s: any, i: number) => (<React.Fragment key={s.id}>{i ? <span className={'ln' + (isStepDone(s.status) ? ' done' : '')} /> : null}
                  <span className={'st' + (isStepDone(s.status) ? ' done' : '') + (s.id === node?.id ? ' cur' : '')}><i />{s.name}</span></React.Fragment>))}</div><div className="pl-dp-grid"><div>
                <div className="pl-dp-sec">{tr('dp.verdict')}</div>{verdict ? <div className="pl-dp-verdict">{verdict}</div> : null}
                {node?.prompt && note.verdict ? <div className="pl-dp-check">{tr('dp.check')} · {String(node.prompt)}</div> : null}<div className="pl-dp-links">
                  {note.report ? <span className="pl-chip">{tr('dp.report')} · {String(note.report)}</span> : null}
                  {noteKeys.map(k => (note[k] ? <span key={k} className="pl-chip">{tr(k === 'worktree' ? 'dp.branch' : 'dp.' + k)}</span> : null))}</div></div><div>
                <div className="pl-dp-sec">{tr('dp.yourDecision')}</div>
                <OptionRow label={tr('gate.approve')} desc={tr('dp.approveDesc')} on={choice === 'approve'} onClick={() => setChoice('approve')} />
                <OptionRow label={tr('gate.rework')} desc={targets.length ? tr('dp.reworkDesc', { max: targets[0].max }) : tr('dp.noTarget')} on={choice === 'rework'} onClick={() => { setChoice('rework'); setDest(targets[0]?.nodeId || null); }} />
                {choice === 'rework' && targets.length > 1 ? (
                  <div className="pl-dp-dest">{tr('dp.pickTarget')}{targets.map((t: any) => <button key={t.nodeId} className={'pl-button sm' + (dest === t.nodeId ? ' primary' : '')} onClick={() => setDest(t.nodeId)}>{t.name}</button>)}</div>
                ) : null}
                {choice === 'rework' && targets.length === 1 ? <div className="pl-dp-dest one">→ {targets[0].name} {tr('dp.reworkCount', { n: targets[0].used, max: targets[0].max })}</div> : null}
                <OptionRow label={tr('gate.abort')} desc={tr('dp.abortDesc')} on={choice === 'abort'} onClick={() => setChoice('abort')} />
                {choice === 'rework' ? <div className="pl-dp-sec">{tr('dp.reworkComment')}</div> : null}
                <textarea className="pl-dp-text" rows={3} value={comment} placeholder={tr('dp.reworkPlaceholder')} disabled={busy} onChange={e => setComment(e.target.value)} />{footer}
                {history.length ? (<div className="pl-dp-history"><div className="pl-dp-sec">{tr('dp.history')}</div>
                    {history.map((e: any, i: number) => (
                      <div key={i} className="h"><span className="pl-chip">{clockOf(e.createdAt)}</span><span>{EVENT_LABEL[e.type] ? tr(EVENT_LABEL[e.type]) : String(e.type || '')}</span>{e.note ? <span className="note">{String(e.note).slice(0, 80)}</span> : null}</div>
                    ))}</div>) : null}</div></div></div>
        ) : (<div className="pl-dp-body"><div className="pl-dp-meta">{tr('dp.askedBy', { name: msg?.fromName || 'Agent' })}{msg?.nodeName ? <span className="pl-chip">{msg.nodeName}</span> : null}
              {msg?.status === 'expired' ? <span className="pl-chip">{tr('inbox.expired')}</span> : null}</div><div className="pl-dp-bg">{String(msg?.question || '')}</div>
            {(msg?.options || []).length ? <div className="pl-dp-sec">{tr('dp.pick')}</div> : null}
            {(msg?.options || []).map((o: string, i: number) => <OptionRow key={'o' + i} label={o} on={picked.includes(o)} onClick={() => togglePick(o)} />)}
            <textarea className="pl-dp-text" rows={2} value={text} placeholder={tr('dp.freeText')} disabled={busy || !!done} onChange={e => setText(e.target.value)} />{footer}</div>)}</div></div>); }
