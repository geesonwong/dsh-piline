import React, { useState, useEffect, useRef, useCallback } from 'react';
import { tr, useLang, errText, EVENT_LABEL } from '../../i18n';
import { clockOf, pressable, relativeTime, taskHumanBlocked } from '../../lib/format';
import { renderMarkdown } from '../../lib/text-utils';
import { postAction } from '../../store/api';
import { refreshLoadedScopes } from '../../store/piline-store';
import { usePanel, useAsyncAction } from '../../store/panel-context';
import { decisionBus, isInVisiblePlRoot } from '../../store/decision-bus';
import { useDialogFocus, useScopeRect, scopedStyle } from '../../components/Modal';
import { scopeRectOf } from '../../bridge/overlay';
import { openAgentSession } from '../../bridge/resource';
import { ASK_LETTERS } from '../../../shared/ask-batch';
import { isClosedTaskStatus, taskStatusOf } from '../../../shared/status';
import { FoldIcon } from '../../components/Icons';
import type { UiRow } from '../../lib/types';
import { decisionSuccessToast } from './decisionMessage';

const isStepDone = (st: any) => st === 'done' || st === 'completed';
const RESOLVE_ACTIONS = [
  ['resume', 'dp.resolveResume', 'dp.resolveResumeDesc'], ['respawn', 'dp.resolveRespawn', 'dp.resolveRespawnDesc'],
  ['reassign', 'dp.resolveReassign', 'dp.resolveReassignDesc'], ['skip', 'dp.resolveSkip', 'dp.resolveSkipDesc'],
  ['terminate', 'dp.resolveTerminate', 'dp.resolveTerminateDesc'],
] as const;
const OptionRow = ({ label, desc, on, onClick, multi = false, letter, recommended = false }: UiRow) => (
  <div className={'pl-dp-opt' + (on ? ' on' : '') + (multi ? ' multi' : '')} {...(pressable(onClick, { role: multi ? 'checkbox' : 'radio', 'aria-checked': on }) as any)}>
    <span className="dot" /><span className="tx"><span className="l">{letter ? <span className="pl-dp-letter">{letter}</span> : null}{label}{recommended ? <span className="rec">{tr('dp.recommended')}</span> : null}</span>{desc ? <span className="d">{desc}</span> : null}</span></div>
);
type AskDraft = { selected: string[]; text: string };
const answered = (d?: AskDraft) => Boolean(d && (d.selected.length || d.text.trim()));

/** 插件页统一弹框：重决策（人工环节裁决）与轻询问（一组题逐题作答，最后一次确认提交）。 */
export function DecisionPanel(props: UiRow) {
  const panel = usePanel(), state = props.state ?? panel?.state, sessionId = props.sessionId ?? panel?.sessionId;
  useLang();
  const panelRef = useRef<HTMLDivElement>(null), anchorRef = useRef<HTMLSpanElement>(null), [target, setTarget] = useState<any>(null), [choice, setChoice] = useState('approve'), [dest, setDest] = useState<string | null>(null);
  const [comment, setComment] = useState(''), [step, setStep] = useState(0), [drafts, setDrafts] = useState<Record<string, AskDraft>>({});
  const { busy, error, setError, run } = useAsyncAction();
  /* 「忽略」要二次确认：confirmIgnore=true 时正文换成确认视图，说清忽略代表什么。 */
  const [confirmIgnore, setConfirmIgnore] = useState(false);

  useEffect(() => decisionBus.subscribe((t: UiRow) => {
    if (!isInVisiblePlRoot(anchorRef.current)) return false;
    setTarget(t); setChoice(t?.kind === 'blocked' ? 'resume' : 'approve'); setDest(null); setComment(''); setStep(0); setDrafts({}); setError(null); setConfirmIgnore(false);
    return true;
  }), []);
  const busyRef = useRef(busy); busyRef.current = busy;
  const close = useCallback(() => { if (!busyRef.current) setTarget(null); }, []);
  /* 成功：关闭弹框后由面板底部提示条告知，不再停留在弹框的「已完成」页。 */
  const finish = (text: string) => { setTarget(null); panel?.setToast?.({ text }); };
  /* 这组提问已在别处入账（另一个面板/会话先答了，本面板缓存还没刷新）：不算失败——关闭弹框、提示并补刷缓存，卡片随之消失。 */
  const answeredElsewhere = (code: string | undefined) => { if (code !== 'ask/answered') return false; refreshLoadedScopes(); finish(tr('toast.askAnsweredElsewhere')); return true; };
  useDialogFocus(panelRef, close, !!target);
  const scope = useScopeRect(anchorRef, scopeRectOf, '.pl-root');
  const anchor = <span ref={anchorRef} aria-hidden="true" style={{ display: 'none' }} />;
  if (!target) return anchor;

  const isGate = target.kind === 'gate', isBatch = target.kind === 'askBatch', isBlocked = target.kind === 'blocked';
  const task = (state?.tasks || []).find((t: UiRow) => t.id === target.taskId) || null;
  const node = (isGate || isBlocked) && task ? (task.nodes || []).find((n: UiRow) => n.id === target.nodeId) : null;
  const agentName = (id: string) => (state?.agents || []).find((a: UiRow) => a.id === id)?.displayName || (state?.agents || []).find((a: UiRow) => a.id === id)?.name || id;
  /* 改派只列本任务里**有会话**的 L2 Agent，并排除当前责任人。 */
  const reassignable = isBlocked && task ? (task.instances || []).filter((i: UiRow) => i.kind === 'L2' && i.agentId && i.agentId !== node?.assigneeAgentId).map((i: UiRow) => ({ agentId: i.agentId, name: agentName(i.agentId) })) : [];
  const batch = isBatch ? (state?.asks || []).filter((m: UiRow) => m.batchId === target.batchId && m.status !== 'answered').sort((a: UiRow, b: UiRow) => (a.seq || 0) - (b.seq || 0)) : [];
  const cur = batch[step] || batch[0] || null, curDraft = cur ? (drafts[cur.id] || { selected: [], text: '' }) : { selected: [], text: '' }, asker = target.fromName || cur?.batchFromName || cur?.fromName || 'Agent';
  /* 去会话回答：只看这组提问自己的发问 Agent 运行时会话 id（repo 投影的 actorRuntimeSessionId）。 */
  const goChatId = isBatch ? String(cur?.actorRuntimeSessionId || batch.find((m: UiRow) => String(m.actorRuntimeSessionId || '').trim())?.actorRuntimeSessionId || '').trim() : '';
  const goChat = () => { if (!goChatId) return; setTarget(null); openAgentSession(panel?.ctx || {}, goChatId); };
  const targets = isGate && task ? (task.edges || []).filter((e: UiRow) => e.kind === 'rework' && e.fromId === target.nodeId).map((e: UiRow) => ({ nodeId: e.toId, name: (task.nodes || []).find((n: UiRow) => n.id === e.toId)?.name || e.toId, used: e.currentIterations || 0, max: e.maxIterations || 0 })) : [];
  const steps = isGate && task ? (task.nodes || []).filter((n: UiRow) => n.nodeRole !== 'start' && n.nodeRole !== 'end') : [], history = isGate && task ? [...(task.decisions || [])].reverse() : [];
  const togglePick = (id: string, label: string, multi: boolean) => setDrafts((p) => { const d = p[id] || { selected: [], text: '' }; return { ...p, [id]: { ...d, selected: multi ? (d.selected.includes(label) ? d.selected.filter((x) => x !== label) : [...d.selected, label]) : [label] } }; });
  const setText = (id: string, text: string) => setDrafts((p) => ({ ...p, [id]: { selected: p[id]?.selected || [], text } }));
  const request = (type: string, payload: UiRow) => run(async () => { setError(null); const r: UiRow = await postAction('workspace', type, payload, sessionId); return r; });

  const submit = async () => {
    if (busy) return;
    let payload: UiRow, type: string;
    if (isBlocked) {
      if (choice === 'reassign' && !dest) { setError(tr('dp.pickAgent')); return; }
      type = 'node.resolveBlocked'; payload = { taskId: target.taskId, nodeId: target.nodeId, action: choice, ...(choice === 'reassign' ? { agentId: dest } : {}), ...(comment.trim() ? { note: comment.trim() } : {}) };
    } else if (isGate) {
      if (choice === 'rework') { if (!targets.length) { setError(tr('dp.noTarget')); return; } if (!comment.trim()) { setError(tr('dp.commentNeed')); return; } }
      type = 'task.gate'; payload = { taskId: target.taskId, nodeId: target.nodeId, verdict: choice, ...(choice === 'rework' ? { targetNodeId: dest || targets[0]?.nodeId } : {}), ...(comment.trim() ? { note: comment.trim() } : {}) };
    } else {
      if (!batch.length) { setError(tr('dp.gone')); return; }
      const miss = batch.findIndex((m: UiRow) => !answered(drafts[m.id]));
      if (miss >= 0) { setStep(miss); setError(tr('dp.batchAnswerNeed', { n: batch[miss].seq || miss + 1 })); return; }
      type = 'ask.batchAnswer'; payload = { batchId: target.batchId, answers: batch.map((m: UiRow) => ({ messageId: m.id, selected: drafts[m.id]?.selected || [], text: drafts[m.id]?.text || '' })) };
    }
    const r = await request(type, payload);
    if (!r) return;
    if (!r.ok) { if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code)); return; }
    if (isBatch) {
      const label = String(r.data?.result?.batchLabel || batch[0]?.batchLabel || target.batchId || ''), receipt = String(r.data?.result?.receipt || tr('inbox.answered'));
      finish(decisionSuccessToast({ kind: 'ask', label, receipt }, tr));
    } else if (isGate) {
      finish(decisionSuccessToast({ kind: 'gate', verdict: choice }, tr));
    } else {
      finish(decisionSuccessToast({ kind: 'blocked', action: choice }, tr));
    }
  };
  /* 忽略 = 这组问题不答了、按「人工忽略」关闭，并通知发问 Agent 不要再追问。 */
  const ignore = async () => {
    if (busy || !isBatch) return;
    const r = await request('ask.ignore', { batchId: target.batchId, note: comment.trim() || tr('inbox.ignoredNote') });
    if (!r) return;
    if (!r.ok) { if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code)); return; }
    finish(decisionSuccessToast({ kind: 'ignored', label: String(batch[0]?.batchLabel || target.batchId || ''), name: asker }, tr));
  };

  /* 验收结论：优先执行者写进 note.verdict 的结论；没写就退回它交付环节时的证据；都没有给明确提示。 */
  const delivered = (task?.events || []).find((e: any) => e?.nodeId === target.nodeId && ['node.collab-wait', 'node.complete'].includes(e.type) && String(e?.payload?.evidence || '').trim());
  const verdict = String(task?.note?.verdict || delivered?.payload?.evidence || node?.prompt || '').trim(), title = tr(isBlocked ? 'dp.blockedTitle' : isGate ? 'dp.gateTitle' : 'dp.askTitle');
  const submitLabel = busy ? tr('dp.working') : isBlocked ? tr('dp.resolveSubmit') : isGate ? (choice === 'approve' ? tr('dp.submitDecision') : choice === 'rework' ? tr('dp.submitRework') : tr('gate.abort')) : tr('dp.submitBatch');
  const last = step >= batch.length - 1;
  const closeBar = (label = tr('dp.close')) => <div className="pl-dp-bar"><button className="pl-button" onClick={close}>{label}</button></div>;
  const gone = <div className="pl-dp-body">{tr('dp.gone')}{closeBar()}</div>;
  const area = (rows: number, placeholder: string, disabled: boolean, value: string, onChange: (v: string) => void) => <textarea className="pl-dp-text" rows={rows} value={value} placeholder={placeholder} disabled={disabled} onChange={e => onChange(e.target.value)} />;
  const footer = (<>{error ? <div className="pl-dp-error" role="alert">{error}</div> : null}
    <div className="pl-dp-bar">
      {isBatch && !confirmIgnore ? <button className="pl-button ghost danger" onClick={() => setConfirmIgnore(true)} disabled={busy} title={tr('inbox.ignoreTip')}>{tr('inbox.ignore')}</button> : null}
      {isBatch && goChatId ? <button type="button" className="pl-button" onClick={goChat} disabled={busy}>{tr('dp.goToChat')}</button> : null}
      <button className="pl-button ghost" onClick={close} disabled={busy}>{tr('dp.later')}</button>
      {!isGate && step > 0 ? <button className="pl-button" onClick={() => setStep((s) => s - 1)} disabled={busy}>{tr('dp.prev')}</button> : null}
      {!isGate && !last ? <button className="pl-button primary" onClick={() => setStep((s) => s + 1)} disabled={busy}>{tr('dp.next')}</button> : null}
      <button className={'pl-button primary' + ((isGate && choice === 'rework') || (isBlocked && (choice === 'skip' || choice === 'terminate')) ? ' warn' : '')} onClick={submit} disabled={busy || (isBatch && !last) || (isBlocked && choice === 'reassign' && !reassignable.length)}>{submitLabel}</button></div></>);

  return (<>{anchor}<div className="pl-modal pl-modal-dp" style={scopedStyle(scope)} onClick={close} role="presentation">
    <div className={'pl-dp-panel' + (isGate ? ' wide' : '')} ref={panelRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
      <div className="pl-dp-head"><span className="pl-dp-title">{title}</span>{task ? <><span className="pl-id">{task.displayId}</span><span className="pl-dp-sub">{task.title}</span></> : null}<span className="pl-spacer" /><button className="pl-button ghost" onClick={close} aria-label={tr('dp.close')}>✕</button></div>
      {confirmIgnore && isBatch ? (<div className="pl-dp-body">
          <div className="pl-dp-sec">{tr('dp.ignoreConfirmTitle')}</div>
          <div className="pl-dp-bg"><div className="pl-dp-qdetail pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(tr('dp.ignoreConfirmBody', { name: asker, n: batch.length })) }} /></div>
          <div className="pl-dp-opt static" role="presentation"><span className="tx"><span className="l">{tr('dp.ignoreNoteLabel', { name: asker })}</span></span></div>
          {area(2, tr('dp.resolveNote'), busy, comment, setComment)}
          {error ? <div className="pl-dp-error" role="alert">{error}</div> : null}
          <div className="pl-dp-bar"><button className="pl-button ghost" onClick={() => { setConfirmIgnore(false); setError(null); }} disabled={busy}>{tr('dp.ignoreCancel')}</button>
            <span className="pl-spacer" /><button className="pl-button warn" onClick={ignore} disabled={busy}>{busy ? tr('dp.working') : tr('dp.ignoreConfirm')}</button></div>
        </div>)
        : ((isGate || isBlocked) && (!task || !node)) || (isBatch && !batch.length) ? gone
        : isBlocked ? (<div className="pl-dp-body">
          {node.status !== 'blocked' ? <div className="pl-dp-bg"><span className="pl-dp-q pre">{tr('dp.resolveGone')}</span></div> : (<>
          <div className="pl-dp-bg"><span className="pl-dp-q">{node.name}</span><div className="pl-dp-qdetail pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(target.reason || tr('inbox.blockedGeneric')) }} /></div>
          <div className="pl-dp-meta">{node.assigneeName ? tr('inbox.blockedBy', { name: node.assigneeName }) : null}</div>
          <div className="pl-dp-sec">{tr('dp.yourDecision')}</div>
          {RESOLVE_ACTIONS.map(([id, label, desc]) => (<React.Fragment key={id}>
            <OptionRow label={tr(label)} desc={id === 'reassign' && !reassignable.length ? tr('dp.noReassignable') : tr(desc)} on={choice === id} onClick={() => { setChoice(id); setDest(id === 'reassign' ? (reassignable[0]?.agentId || null) : null); }} />
            {id === 'reassign' && choice === 'reassign' && reassignable.length ? <div className="pl-dp-dest">{tr('dp.pickAgent')}{reassignable.map((s: UiRow) => <button key={s.agentId} className={'pl-button sm' + (dest === s.agentId ? ' primary' : '')} onClick={() => setDest(s.agentId)}>{s.name}</button>)}</div> : null}
          </React.Fragment>))}
          {area(2, tr('dp.resolveNote'), busy, comment, setComment)}{footer}</>)}
        </div>)
        : isGate ? (<div className="pl-dp-body">
          <div className="pl-dp-flow">{steps.map((s: UiRow, i: number) => <React.Fragment key={s.id}>{i ? <span className={'ln' + (isStepDone(s.status) ? ' done' : '')} /> : null}<span className={'st' + (isStepDone(s.status) ? ' done' : '') + (s.id === node?.id ? ' cur' : '')}><i />{s.name}</span></React.Fragment>)}</div>
          <div className="pl-dp-grid"><div>
            <div className="pl-dp-sec">{tr('dp.verdict')}</div>{verdict ? <div className="pl-dp-verdict pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(verdict) }} /> : <div className="pl-dp-note">{tr('dp.verdictEmpty')}</div>}
            {node?.prompt && verdict ? <div className="pl-dp-check">{tr('dp.check')} · {String(node.prompt)}</div> : null}
            <div className="pl-dp-links">{task.note?.report ? <span className="pl-chip">{tr('dp.report')} · {String(task.note.report)}</span> : null}{(['requirements', 'spec', 'worktree'] as const).map((k) => (task.note?.[k] ? <span key={k} className="pl-chip">{tr(k === 'worktree' ? 'dp.workspace' : 'dp.' + k)}</span> : null))}</div>
          </div><div>
            <div className="pl-dp-sec">{tr('dp.yourDecision')}</div>
            <OptionRow label={tr('gate.approve')} desc={tr('dp.approveDesc')} on={choice === 'approve'} onClick={() => setChoice('approve')} />
            <OptionRow label={tr('gate.rework')} desc={targets.length ? tr('dp.reworkDesc', { max: targets[0].max }) : tr('dp.noTarget')} on={choice === 'rework'} onClick={() => { setChoice('rework'); setDest(targets[0]?.nodeId || null); }} />
            {choice === 'rework' && targets.length > 1 ? <div className="pl-dp-dest">{tr('dp.pickTarget')}{targets.map((t: UiRow) => <button key={t.nodeId} className={'pl-button sm' + (dest === t.nodeId ? ' primary' : '')} onClick={() => setDest(t.nodeId)}>{t.name}</button>)}</div> : null}
            {choice === 'rework' && targets.length === 1 ? <div className="pl-dp-dest one">→ {targets[0].name} {tr('dp.reworkCount', { n: targets[0].used, max: targets[0].max })}</div> : null}
            <OptionRow label={tr('gate.abort')} desc={tr('dp.abortDesc')} on={choice === 'abort'} onClick={() => setChoice('abort')} />
            {choice === 'rework' ? <div className="pl-dp-sec">{tr('dp.reworkComment')}</div> : null}
            {area(3, tr('dp.reworkPlaceholder'), busy, comment, setComment)}{footer}
            {history.length ? <div className="pl-dp-history"><div className="pl-dp-sec">{tr('dp.history')}</div>
              {history.map((e: UiRow, i: number) => <div key={i} className="h"><span className="pl-chip">{clockOf(e.createdAt)}</span>
                <span>{EVENT_LABEL[e.type] ? tr(EVENT_LABEL[e.type]) : String(e.type || '')}</span>{e.note ? <span className="note">{String(e.note).slice(0, 80)}</span> : null}</div>)}</div> : null}
          </div></div></div>
        ) : cur ? (<div className="pl-dp-body">
          <div className="pl-dp-meta">{tr('dp.askedBy', { name: cur.batchFromName || cur.fromName || 'Agent' })}{cur.batchNodeName || cur.nodeName ? <span className="pl-chip">{cur.batchNodeName || cur.nodeName}</span> : null}<span className="pl-chip">{cur.batchLabel}</span>{cur.status === 'expired' ? <span className="pl-chip">{tr('inbox.expired')}</span> : null}</div>
          <div className="pl-dp-step">{tr('dp.batchStep', { n: cur.seq || step + 1, total: batch.length })}</div>
          <div className="pl-dp-bg">{cur.question ? <div className="pl-dp-q pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(cur.question) }} /> : null}{cur.detail ? <div className="pl-dp-qdetail pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(cur.detail) }} /> : null}</div>
          {(cur.options || []).length ? <div className="pl-dp-sec">{tr(cur.multi ? 'dp.pickMulti' : 'dp.pick')}</div> : null}
          {(cur.options || []).map((o: UiRow, i: number) => <OptionRow key={'o' + i} label={o.label} desc={o.description} recommended={o.recommended} multi={!!cur.multi} letter={ASK_LETTERS[i]} on={curDraft.selected.includes(o.label)} onClick={() => togglePick(cur.id, o.label, !!cur.multi)} />)}
          {area(3, tr('dp.freeTextAsk'), busy, curDraft.text, v => setText(cur.id, v))}{footer}</div>)
        : gone}
    </div></div></>);
}

/** 三类待决策卡：轻询问（Agent 提的一组问题）、重决策（人工环节等裁决）、受阻（执行者做不下去了）。 */
export type DecisionKind = 'light' | 'heavy' | 'blocked';

export type DecisionCard = { key: string; kind: DecisionKind; taskId: string; nodeId?: string; batchId?: string; taskLabel: string; nodeName: string; fromName: string; at: string | number | Date | null | undefined; count: number; expired: boolean; reason?: string; brief?: string };
const ts = (v: string | number | Date | null | undefined) => Number(v) || 0;
/** 受阻码 → 用户看得懂的一句话（通知缺失时的兜底）。 */
const BLOCKED_REASON_KEYS: Record<string, string> = { external: 'inbox.blockedExternal', human: 'inbox.blockedHuman' };

/** 受阻环节：status=blocked 且不是在等人裁决（blockedReason!=='human'）——执行者做不下去了，需要人介入。 */
const taskNodesStuck = (t: UiRow) => (t?.nodes || []).filter((n: UiRow) => n.status === 'blocked' && n.blockedReason !== 'human');
const stuckText = (x: UiRow) => /受阻/.test(String(x?.summary || x?.title || ''));

/** **唯一的卡片组装函数**：三类卡片都从这里产出同一形状的数据，渲染组件与角标计数共用。
 *  排序：受阻（流程已停）→ 重决策（等人裁决）→ 轻询问。同类内按时间新到旧。 */

export function decisionCards(state: UiRow): DecisionCard[] {
  const cards: DecisionCard[] = [];
  const label = (t: UiRow) => `${t.displayId || ''} ${t.title || ''}`.trim();
  /* 任务已关（终止 / 完成 / 归档）就不再出卡：它的问题已无人可答、环节已无需解除，留着只会像 T010 那样悬在那。
     注意这与 D7「超时问题仍留收件箱可补答」不冲突——D7 说的是仍然开着的任务。 */
  /* 调整 22：任务视图的 status 是旧 UI 名（完成 = 'done'），只经 taskStatusOf 归一后比较；直接比 'completed' 会让已完成任务继续出卡。 */
  const open = (t: UiRow) => !t?.archivedAt && !isClosedTaskStatus(taskStatusOf(t));
  const tasks = state?.tasks || [], taskById: Map<string, UiRow> = new Map(tasks.map((t: UiRow) => [String(t.id), t] as const));
  for (const t of tasks) {
    if (!open(t)) continue;
    /* v0.4.0 M3：卡片按任务关注标记来源对齐（attention 字段缺失时保持旧行为，兼容缓存/测试夹具）。 */
    const att = Array.isArray(t.attention) ? t.attention : null;
    if (!att || att.includes('awaiting_confirm')) for (const n of taskHumanBlocked(t)) cards.push({
      key: 'g:' + n.id, kind: 'heavy', taskId: t.id, nodeId: n.id, taskLabel: label(t),
      nodeName: n.name || '', fromName: t.ownerName || 'Agent', at: n.updatedAt || t.updatedAt, count: 1, expired: false,
      brief: tr('inbox.waitingOn', { node: n.name || '' }),
    });
    /* v0.4.0 消息机制：执行者受阻后不再叫醒 L1，改为在这里给人一张卡，写清哪个环节、为什么。
       M3 起：受阻卡 ← attention 含「待你处理」或「打回超限」。 */
    if (!att || att.includes('needs_handling') || att.includes('rework_limit')) for (const n of taskNodesStuck(t)) {
      /* 优先按 nodeId 精确匹配该环节的受阻通知；通知没带节点时才退回按文案找（任务里只有一个受阻环节时才可靠）。 */
      const nodeless = (t.notices || []).filter((x: UiRow) => !x.nodeId && stuckText(x));
      const notice = (t.notices || []).find((x: UiRow) => x.nodeId === n.id && stuckText(x)) || (nodeless.length === 1 ? nodeless[0] : undefined);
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
    const taskOpen = taskById.get(m.taskId);
    if (taskOpen && !open(taskOpen)) continue;
    /* M3：询问卡 ← attention 含「等你回答」。 */
    if (taskOpen && Array.isArray(taskOpen.attention) && !taskOpen.attention.includes('ask_pending')) continue;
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
function InboxCard({ card }: { card: DecisionCard }) {
  const k = KIND[card.kind];
  const words = card.taskLabel.split(' ');
  const foot = card.kind === 'light' ? tr(k.foot, { n: card.count }) : tr(k.foot);
  const onClick = () => decisionBus.open(card.kind === 'blocked' ? { kind: 'blocked', taskId: card.taskId, nodeId: card.nodeId, reason: card.reason } : k.open(card));
  return (<button type="button" className={'pl-inbox-card kind-' + card.kind} data-kind={card.kind} onClick={onClick} title={card.reason || undefined}>
    <span className="pl-inbox-row top"><span className="pl-id">{words[0]}</span><span className="pl-inbox-card-task">{words.slice(1).join(' ')}</span>
      <span className="pl-inbox-card-kind">{tr(k.badge)}</span><span className="pl-spacer" /><span className="pl-inbox-card-at">{relativeTime(card.at) || ''}</span></span>
    <span className="pl-inbox-row src">{card.nodeName ? <span className="pl-inbox-node">{card.nodeName}</span> : null}{k.source(card)}</span>
    {(card.kind === 'blocked' ? card.reason : card.brief)
      ? <span className="pl-inbox-row reason" title={card.kind === 'blocked' ? card.reason : card.brief}>{card.kind === 'blocked' ? card.reason : card.brief}</span>
      : <span className="pl-inbox-row reason empty" aria-hidden="true">&nbsp;</span>}
    <span className="pl-inbox-row foot"><span className="pl-inbox-card-kind sub">{foot}</span>
      {card.expired ? <span className="pl-inbox-expired">{tr('inbox.expired')}</span> : null}<span className="pl-spacer" />
      <span className="go">{tr(k.action)} →</span></span>
  </button>);
}

/** 插件页顶部提醒卡：只写来源（任务 · 环节 · Agent · 时间），不展示题目；点击在弹框里逐题作答。 */
const COLLAPSE_KEY = 'piline.inbox.collapsed';
/** 待决策「篮子」：可折叠（状态记在本机），卡片小固定宽度横向流式排列，尽量少占地方。 */
export function DecisionInbox({ state }: UiRow) {
  const cards = decisionCards(state);
  const [collapsed, setCollapsed] = useState<boolean>(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } });
  const toggle = () => setCollapsed((v) => { const n = !v; try { localStorage.setItem(COLLAPSE_KEY, n ? '1' : '0'); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } return n; });
  if (!cards.length) return null;
  const expanded = !collapsed;
  return (<div className={'pl-inbox' + (expanded ? '' : ' collapsed')} role="region" aria-label={tr('inbox.title')}>
    <button type="button" className="pl-inbox-head" onClick={toggle} aria-expanded={expanded} title={tr(expanded ? 'inbox.collapse' : 'inbox.expand')}>
      <span className="pl-chev-btn" aria-hidden="true"><FoldIcon open={expanded} size={13} /></span>
      <span className="pl-inbox-badge">{cards.length}</span>{tr('inbox.title')}
      {collapsed ? <span className="pl-inbox-sum">{cards.map((c) => c.taskLabel.split(' ')[0]).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</span> : null}
      <span className="pl-spacer" /><span className="pl-inbox-hint">{tr(expanded ? 'inbox.collapse' : 'inbox.expand')}</span></button>
    <div className="pl-inbox-cards" hidden={collapsed}>{cards.map((c) => <InboxCard key={c.key} card={c} />)}</div>
  </div>);
}
