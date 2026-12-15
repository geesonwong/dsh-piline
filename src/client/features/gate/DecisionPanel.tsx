import React, { useState, useEffect, useRef, useCallback } from 'react';
import { tr, useLang, errText, EVENT_LABEL } from '../../i18n';
import { clockOf, pressable } from '../../lib/format';
import { postAction } from '../../store/api';
import { refreshLoadedScopes } from '../../store/piline-store';
import { decisionBus, isInVisiblePlRoot } from '../../store/decision-bus';
import { useDialogFocus } from '../../components/Modal';
import { ASK_LETTERS } from '../../../shared/ask-batch';

const isStepDone = (st: any) => st === 'done' || st === 'completed';
const OptionRow = ({ label, desc, on, onClick, multi = false, letter, recommended = false }: any) => (
  <div className={'pl-dp-opt' + (on ? ' on' : '') + (multi ? ' multi' : '')} {...(pressable(onClick, { role: multi ? 'checkbox' : 'radio', 'aria-checked': on }) as any)}>
    <span className="dot" /><span className="tx"><span className="l">{letter ? <span className="pl-dp-letter">{letter}</span> : null}{label}{recommended ? <span className="rec">{tr('dp.recommended')}</span> : null}</span>{desc ? <span className="d">{desc}</span> : null}</span></div>
);
type AskDraft = { selected: string[]; text: string };
const answered = (d?: AskDraft) => Boolean(d && (d.selected.length || d.text.trim()));

/** 插件页统一弹框：重决策（人工环节裁决）与轻询问（一组题逐题作答，最后一次确认提交）。 */
export function DecisionPanel({ state, sessionId }: any) {
  useLang();
  /* 这组提问已在别处入账（另一个面板/会话先答了，本面板缓存还没刷新）：不算失败——按已处理收尾并补刷缓存，卡片随之消失。 */
  const answeredElsewhere = (code: any) => { if (code !== 'ask/answered') return false; refreshLoadedScopes(); setDone(tr('dp.batchAnsweredElsewhere')); return true; };
  const panelRef = useRef<HTMLDivElement>(null), anchorRef = useRef<HTMLSpanElement>(null), [target, setTarget] = useState<any>(null), [choice, setChoice] = useState('approve'), [dest, setDest] = useState<string | null>(null);
  const [comment, setComment] = useState(''), [step, setStep] = useState(0), [drafts, setDrafts] = useState<Record<string, AskDraft>>({});
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null);
  /* 「忽略」要二次确认（Geeson 2026-12-14）：confirmIgnore=true 时正文换成确认视图，说清忽略代表什么。 */
  const [confirmIgnore, setConfirmIgnore] = useState(false), [ignored, setIgnored] = useState(false);

  useEffect(() => decisionBus.subscribe((t: any) => {
    if (!isInVisiblePlRoot(anchorRef.current)) return false;
    setTarget(t); setChoice(t?.kind === 'blocked' ? 'resume' : 'approve'); setDest(null); setComment(''); setStep(0); setDrafts({}); setError(null); setDone(null); setConfirmIgnore(false); setIgnored(false);
    return true;
  }), []);
  const busyRef = useRef(busy); busyRef.current = busy;
  const close = useCallback(() => { if (!busyRef.current) setTarget(null); }, []);
  useDialogFocus(panelRef, close, !!target);
  const anchor = <span ref={anchorRef} aria-hidden="true" style={{ display: 'none' }} />;
  if (!target) return anchor;

  const isGate = target.kind === 'gate', isBatch = target.kind === 'askBatch', isBlocked = target.kind === 'blocked';
  const task = (state?.tasks || []).find((t: any) => t.id === target.taskId) || null;
  const node = (isGate || isBlocked) && task ? (task.nodes || []).find((n: any) => n.id === target.nodeId) : null;
  /* 受阻卡的「解除」（Geeson D1-A）：四类动作。改派只列本任务里**有会话**的 Agent——实例是按会话建的，没有会话的 Agent 无法直接改派（Host 也会拒）。 */
  const RESOLVE_ACTIONS = [
    { id: 'resume', label: 'dp.resolveResume', desc: 'dp.resolveResumeDesc' },
    { id: 'respawn', label: 'dp.resolveRespawn', desc: 'dp.resolveRespawnDesc' },
    { id: 'reassign', label: 'dp.resolveReassign', desc: 'dp.resolveReassignDesc' },
    { id: 'skip', label: 'dp.resolveSkip', desc: 'dp.resolveSkipDesc' },
    { id: 'terminate', label: 'dp.resolveTerminate', desc: 'dp.resolveTerminateDesc' },
  ];
  /* 数据源是 task.instances（本次任务的真实例），不是 task.sessions（那只是工作流的会话定义）。
     只列有会话的 L2 Agent，并排除当前责任人。 */
  const agentName = (id: string) => (state?.agents || []).find((a: any) => a.id === id)?.displayName || (state?.agents || []).find((a: any) => a.id === id)?.name || id;
  const reassignable = isBlocked && task ? (task.instances || []).filter((i: any) => i.kind === 'L2' && i.agentId && i.agentId !== node?.assigneeAgentId).map((i: any) => ({ agentId: i.agentId, name: agentName(i.agentId) })) : [];
  const batch = isBatch ? (state?.asks || []).filter((m: any) => m.batchId === target.batchId && m.status !== 'answered').sort((a: any, b: any) => (a.seq || 0) - (b.seq || 0)) : [];
  const cur = batch[step] || batch[0] || null, curDraft = cur ? (drafts[cur.id] || { selected: [], text: '' }) : { selected: [], text: '' };
  const targets = isGate && task ? (task.edges || []).filter((e: any) => e.kind === 'rework' && e.fromId === target.nodeId).map((e: any) => ({ nodeId: e.toId, name: (task.nodes || []).find((n: any) => n.id === e.toId)?.name || e.toId, used: e.currentIterations || 0, max: e.maxIterations || 0 })) : [];
  const steps = isGate && task ? (task.nodes || []).filter((n: any) => n.nodeRole !== 'start' && n.nodeRole !== 'end') : [];
  const history = isGate && task ? [...(task.decisions || [])].reverse() : [];
  const togglePick = (id: string, label: string, multi: boolean) => setDrafts((p) => { const d = p[id] || { selected: [], text: '' }; return { ...p, [id]: { ...d, selected: multi ? (d.selected.includes(label) ? d.selected.filter((x) => x !== label) : [...d.selected, label]) : [label] } }; });
  const setText = (id: string, text: string) => setDrafts((p) => ({ ...p, [id]: { selected: p[id]?.selected || [], text } }));

  const submit = async () => {
    if (busy) return;
    let payload: any, type: string;
    if (isBlocked) {
      if (choice === 'reassign' && !dest) { setError(tr('dp.pickAgent')); return; }
      type = 'node.resolveBlocked'; payload = { taskId: target.taskId, nodeId: target.nodeId, action: choice, ...(choice === 'reassign' ? { agentId: dest } : {}), ...(comment.trim() ? { note: comment.trim() } : {}) };
    } else if (isGate) {
      if (choice === 'rework') { if (!targets.length) { setError(tr('dp.noTarget')); return; } if (!comment.trim()) { setError(tr('dp.commentNeed')); return; } }
      type = 'task.gate'; payload = { taskId: target.taskId, nodeId: target.nodeId, verdict: choice, ...(choice === 'rework' ? { targetNodeId: dest || targets[0]?.nodeId } : {}), ...(comment.trim() ? { note: comment.trim() } : {}) };
    } else {
      if (!batch.length) { setError(tr('dp.gone')); return; }
      const miss = batch.findIndex((m: any) => !answered(drafts[m.id]));
      if (miss >= 0) { setStep(miss); setError(tr('dp.batchAnswerNeed', { n: batch[miss].seq || miss + 1 })); return; }
      type = 'ask.batchAnswer'; payload = { batchId: target.batchId, answers: batch.map((m: any) => ({ messageId: m.id, selected: drafts[m.id]?.selected || [], text: drafts[m.id]?.text || '' })) };
    }
    setBusy(true); setError(null);
    const r: any = await postAction('workspace', type, payload, sessionId); setBusy(false);
    if (!r.ok) { if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code)); return; }
    setDone(isGate ? choice : String(r.data?.result?.receipt || tr('inbox.answered')));
  };

  /* 忽略 = 这组问题不答了、按「人工忽略」关闭，并通知发问 Agent 不要再追问。给「在聊天里聊开了、Agent 却忘了入账」兜底。 */
  const ignore = async () => {
    if (busy || !isBatch) return;
    setBusy(true); setError(null);
    const r: any = await postAction('workspace', 'ask.ignore', { batchId: target.batchId, note: comment.trim() || tr('inbox.ignoredNote') }, sessionId);
    setBusy(false);
    if (!r.ok) { if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code)); return; }
    setIgnored(true); setDone(String(r.data?.result?.ignored ?? batch.length));
  };

  /* 验收结论：优先执行者写进 note.verdict 的结论；没写就退回它交付环节时的证据（node.collab-wait / node.complete 的
     evidence，按时间新到旧找本环节最近一次）；都没有给一句明确提示，不留一块空白让人猜（Creess T004 R1 现场）。 */
  const delivered = (task?.events || []).find((e: any) => e?.nodeId === target.nodeId && ['node.collab-wait', 'node.complete'].includes(e.type) && String(e?.payload?.evidence || '').trim());
  const verdict = String(task?.note?.verdict || delivered?.payload?.evidence || node?.prompt || '').trim(), title = tr(isBlocked ? 'dp.blockedTitle' : isGate ? 'dp.gateTitle' : 'dp.askTitle');
  const submitLabel = isBlocked ? (busy ? tr('dp.working') : done ? tr('dp.resolved') : tr('dp.resolveSubmit')) : isGate ? (busy ? tr('dp.working') : done ? tr('dp.decided') : choice === 'approve' ? tr('dp.submitDecision') : choice === 'rework' ? tr('dp.submitRework') : tr('gate.abort')) : (busy ? tr('dp.working') : tr('dp.submitBatch'));
  const last = step >= batch.length - 1;
  const footer = (<>{error ? <div className="pl-dp-error" role="alert">{error}</div> : null}
    {done ? <div className="pl-dp-done">{isBlocked ? tr('dp.resolved') : isGate ? tr('dp.decided') : tr('dp.batchDone', { name: cur?.batchFromName || cur?.fromName || 'Agent', receipt: done })}</div> : null}
    <div className="pl-dp-bar">
      {isBatch && !done && !confirmIgnore ? <button className="pl-button ghost danger" onClick={() => setConfirmIgnore(true)} disabled={busy} title={tr('inbox.ignoreTip')}>{tr('inbox.ignore')}</button> : null}
      <button className="pl-button ghost" onClick={close} disabled={busy}>{tr('dp.later')}</button>
      {!isGate && step > 0 ? <button className="pl-button" onClick={() => setStep((s) => s - 1)} disabled={busy}>{tr('dp.prev')}</button> : null}
      {!isGate && !last ? <button className="pl-button primary" onClick={() => setStep((s) => s + 1)} disabled={busy}>{tr('dp.next')}</button> : null}
      <button className={'pl-button primary' + ((isGate && choice === 'rework') || (isBlocked && (choice === 'skip' || choice === 'terminate')) ? ' warn' : '')} onClick={submit} disabled={busy || !!done || (isBatch && !last) || (isBlocked && choice === 'reassign' && !reassignable.length)}>{submitLabel}</button></div></>);

  return (<>{anchor}<div className="pl-modal pl-modal-dp" onClick={close} role="presentation">
    <div className={'pl-dp-panel' + (isGate ? ' wide' : '')} ref={panelRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
      <div className="pl-dp-head"><span className="pl-dp-title">{title}</span>{task ? <><span className="pl-id">{task.displayId}</span><span className="pl-dp-sub">{task.title}</span></> : null}<span className="pl-spacer" /><button className="pl-button ghost" onClick={close} aria-label={tr('dp.close')}>✕</button></div>
      {/* 已经提交成功（done 有值）就优先显示回执：提交后 asks 立刻变成 answered、batch 随之为空，
          若不先判 done 会落到下面的「已处理或不存在」分支，让人以为没答上。 */}
    {done ? (<div className="pl-dp-body">
          <div className="pl-dp-done">{isBlocked ? tr('dp.resolved') : ignored ? tr('dp.ignoredDone', { name: target.fromName || cur?.batchFromName || cur?.fromName || 'Agent', n: done }) : isGate ? tr('dp.decided') : tr('dp.batchDone', { name: target.fromName || cur?.batchFromName || cur?.fromName || 'Agent', receipt: done })}</div>
          <div className="pl-dp-bar"><button className="pl-button primary" onClick={close}>{tr('dp.close')}</button></div>
        </div>)
        : confirmIgnore && isBatch ? (<div className="pl-dp-body">
          <div className="pl-dp-sec">{tr('dp.ignoreConfirmTitle')}</div>
          <div className="pl-dp-bg"><span className="pl-dp-qdetail pre">{tr('dp.ignoreConfirmBody', { name: (target.fromName || cur?.batchFromName || cur?.fromName || 'Agent'), n: batch.length })}</span></div>
          <div className="pl-dp-opt static" role="presentation">
            <span className="tx"><span className="l">{tr('dp.ignoreNoteLabel', { name: (target.fromName || cur?.batchFromName || cur?.fromName || 'Agent') })}</span></span></div>
          <textarea className="pl-dp-text" rows={2} value={comment} placeholder={tr('dp.resolveNote')} disabled={busy} onChange={e => setComment(e.target.value)} />
          {error ? <div className="pl-dp-error" role="alert">{error}</div> : null}
          <div className="pl-dp-bar"><button className="pl-button ghost" onClick={() => { setConfirmIgnore(false); setError(null); }} disabled={busy}>{tr('dp.ignoreCancel')}</button>
            <span className="pl-spacer" /><button className="pl-button warn" onClick={ignore} disabled={busy}>{busy ? tr('dp.working') : tr('dp.ignoreConfirm')}</button></div>
        </div>)
        : (isGate || isBlocked) && (!task || !node) || isBatch && !batch.length ? <div className="pl-dp-body">{tr('dp.gone')}<div className="pl-dp-bar"><button className="pl-button" onClick={close}>{tr('dp.close')}</button></div></div>
        : isBlocked ? (<div className="pl-dp-body">
          {node.status !== 'blocked' ? <div className="pl-dp-bg"><span className="pl-dp-q">{tr('dp.resolveGone')}</span></div> : (<>
          <div className="pl-dp-bg"><span className="pl-dp-q">{node.name}</span><span className="pl-dp-qdetail">{target.reason || tr('inbox.blockedGeneric')}</span></div>
          <div className="pl-dp-meta">{node.assigneeName ? tr('inbox.blockedBy', { name: node.assigneeName }) : null}</div>
          <div className="pl-dp-sec">{tr('dp.yourDecision')}</div>
          {RESOLVE_ACTIONS.map((a) => (<React.Fragment key={a.id}>
            <OptionRow label={tr(a.label)} desc={a.id === 'reassign' && !reassignable.length ? tr('dp.noReassignable') : tr(a.desc)} on={choice === a.id} onClick={() => { setChoice(a.id); setDest(a.id === 'reassign' ? (reassignable[0]?.agentId || null) : null); }} />
            {a.id === 'reassign' && choice === 'reassign' && reassignable.length ? <div className="pl-dp-dest">{tr('dp.pickAgent')}{reassignable.map((s: any) => <button key={s.agentId} className={'pl-button sm' + (dest === s.agentId ? ' primary' : '')} onClick={() => setDest(s.agentId)}>{s.name}</button>)}</div> : null}
          </React.Fragment>))}
          <textarea className="pl-dp-text" rows={2} value={comment} placeholder={tr('dp.resolveNote')} disabled={busy || !!done} onChange={e => setComment(e.target.value)} />{footer}</>)}
        </div>)
        : isGate ? (<div className="pl-dp-body">
          <div className="pl-dp-flow">{steps.map((s: any, i: number) => <React.Fragment key={s.id}>{i ? <span className={'ln' + (isStepDone(s.status) ? ' done' : '')} /> : null}<span className={'st' + (isStepDone(s.status) ? ' done' : '') + (s.id === node?.id ? ' cur' : '')}><i />{s.name}</span></React.Fragment>)}</div>
          <div className="pl-dp-grid"><div>
            <div className="pl-dp-sec">{tr('dp.verdict')}</div>{verdict ? <div className={'pl-dp-verdict' + (task?.note?.verdict ? '' : ' pre')}>{verdict}</div> : <div className="pl-dp-note">{tr('dp.verdictEmpty')}</div>}
            {node?.prompt && verdict ? <div className="pl-dp-check">{tr('dp.check')} · {String(node.prompt)}</div> : null}
            <div className="pl-dp-links">{task.note?.report ? <span className="pl-chip">{tr('dp.report')} · {String(task.note.report)}</span> : null}{(['requirements', 'spec', 'worktree'] as const).map((k) => (task.note?.[k] ? <span key={k} className="pl-chip">{tr(k === 'worktree' ? 'dp.branch' : 'dp.' + k)}</span> : null))}</div>
          </div><div>
            <div className="pl-dp-sec">{tr('dp.yourDecision')}</div>
            <OptionRow label={tr('gate.approve')} desc={tr('dp.approveDesc')} on={choice === 'approve'} onClick={() => setChoice('approve')} />
            <OptionRow label={tr('gate.rework')} desc={targets.length ? tr('dp.reworkDesc', { max: targets[0].max }) : tr('dp.noTarget')} on={choice === 'rework'} onClick={() => { setChoice('rework'); setDest(targets[0]?.nodeId || null); }} />
            {choice === 'rework' && targets.length > 1 ? <div className="pl-dp-dest">{tr('dp.pickTarget')}{targets.map((t: any) => <button key={t.nodeId} className={'pl-button sm' + (dest === t.nodeId ? ' primary' : '')} onClick={() => setDest(t.nodeId)}>{t.name}</button>)}</div> : null}
            {choice === 'rework' && targets.length === 1 ? <div className="pl-dp-dest one">→ {targets[0].name} {tr('dp.reworkCount', { n: targets[0].used, max: targets[0].max })}</div> : null}
            <OptionRow label={tr('gate.abort')} desc={tr('dp.abortDesc')} on={choice === 'abort'} onClick={() => setChoice('abort')} />
            {choice === 'rework' ? <div className="pl-dp-sec">{tr('dp.reworkComment')}</div> : null}
            <textarea className="pl-dp-text" rows={3} value={comment} placeholder={tr('dp.reworkPlaceholder')} disabled={busy} onChange={e => setComment(e.target.value)} />{footer}
            {history.length ? <div className="pl-dp-history"><div className="pl-dp-sec">{tr('dp.history')}</div>
              {history.map((e: any, i: number) => <div key={i} className="h"><span className="pl-chip">{clockOf(e.createdAt)}</span>
                <span>{EVENT_LABEL[e.type] ? tr(EVENT_LABEL[e.type]) : String(e.type || '')}</span>{e.note ? <span className="note">{String(e.note).slice(0, 80)}</span> : null}</div>)}</div> : null}
          </div></div></div>
        ) : cur ? (<div className="pl-dp-body">
          <div className="pl-dp-meta">{tr('dp.askedBy', { name: cur.batchFromName || cur.fromName || 'Agent' })}{cur.batchNodeName || cur.nodeName ? <span className="pl-chip">{cur.batchNodeName || cur.nodeName}</span> : null}<span className="pl-chip">{cur.batchLabel}</span>{cur.status === 'expired' ? <span className="pl-chip">{tr('inbox.expired')}</span> : null}</div>
          <div className="pl-dp-step">{tr('dp.batchStep', { n: cur.seq || step + 1, total: batch.length })}</div>
          <div className="pl-dp-bg"><span className="pl-dp-q">{String(cur.question || '')}</span>{cur.detail ? <span className="pl-dp-qdetail">{String(cur.detail)}</span> : null}</div>
          {(cur.options || []).length ? <div className="pl-dp-sec">{tr(cur.multi ? 'dp.pickMulti' : 'dp.pick')}</div> : null}
          {(cur.options || []).map((o: any, i: number) => <OptionRow key={'o' + i} label={o.label} desc={o.description} recommended={o.recommended} multi={!!cur.multi} letter={ASK_LETTERS[i]} on={curDraft.selected.includes(o.label)} onClick={() => togglePick(cur.id, o.label, !!cur.multi)} />)}
          <textarea className="pl-dp-text" rows={3} value={curDraft.text} placeholder={tr('dp.freeTextAsk')} disabled={busy || !!done} onChange={e => setText(cur.id, e.target.value)} />{footer}</div>)
        : (<div className="pl-dp-body">{tr('dp.gone')}<div className="pl-dp-bar"><button className="pl-button" onClick={close}>{tr('dp.close')}</button></div></div>)}
    </div></div></>);
}
