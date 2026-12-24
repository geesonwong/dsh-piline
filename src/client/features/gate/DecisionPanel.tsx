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
import type { UiRow } from '../../lib/types';
import { decisionSuccessToast } from './decisionMessage';
import { gateSummary, noteRows, blockedReason, gateChoices, gateDefaultChoice, gateSubmitError, type GateChoice } from './gateEvidence';
import { Avatar } from '../../components/Avatar';

/* 决策弹框的打开目标（gate / askBatch / verdict 等形态的宽松记录）。 */
export type DecisionTarget = Record<string, unknown>;
const isStepDone = (st: unknown) => st === 'done' || st === 'completed';
const RESOLVE_ACTIONS = [
  ['resume', 'dp.resolveResume', 'dp.resolveResumeDesc'], ['respawn', 'dp.resolveRespawn', 'dp.resolveRespawnDesc'],
  ['reassign', 'dp.resolveReassign', 'dp.resolveReassignDesc'], ['skip', 'dp.resolveSkip', 'dp.resolveSkipDesc'],
  ['terminate', 'dp.resolveTerminate', 'dp.resolveTerminateDesc'],
] as const;
/* T022 M6（需求 2.5 / C-29）：选项去掉圆点／方点标记，只以高亮表示选中；每项带 decision-option 锚点与 data-key。 */
const OptionRow = ({ label, desc, on, onClick, multi = false, letter, recommended = false }: UiRow) => (
  <div className={'pl-dp-opt' + (on ? ' on' : '') + (multi ? ' multi' : '')} data-testid="decision-option" data-key={letter || ''} {...(pressable(onClick, { role: multi ? 'checkbox' : 'radio', 'aria-checked': on }) as any)}>
    {letter ? <span className="pl-dp-letter">{letter}</span> : null}<span className="tx"><span className="l">{label}{recommended ? <span className="rec">{tr('dp.recommended')}</span> : null}</span>{desc ? <span className="d">{desc}</span> : null}</span></div>
);
type AskDraft = { selected: string[]; text: string };
const answered = (d?: AskDraft) => Boolean(d && (d.selected.length || d.text.trim()));

/* T022 M6（需求 2.5 / C-31/C-32）：询问草稿存浏览器本地——收起（稍后/点外/Esc）保留，重开恢复；提交成功清掉；决策卡已不存在时丢弃。 */
const DRAFT_PREFIX = 'piline.askDraft.v1:';
const draftIdOf = (key: string) => key.slice(DRAFT_PREFIX.length);
const loadDrafts = (asks: UiRow[]): Record<string, AskDraft> => {
  const out: Record<string, AskDraft> = {};
  try { for (const m of asks) { const raw = localStorage.getItem(DRAFT_PREFIX + String(m.id)); if (raw) { const d = JSON.parse(raw); if (d && Array.isArray(d.selected)) out[String(m.id)] = { selected: d.selected.map(String), text: String(d.text || '') }; } } } catch { /* 尽力而为：本地存储不可用时草稿退化回内存态 */ }
  return out;
};
const saveDraft = (id: string, d: AskDraft) => { try { localStorage.setItem(DRAFT_PREFIX + id, JSON.stringify(d)); } catch { /* ignore */ } };
const clearDrafts = (ids: string[]) => { try { ids.forEach(id => localStorage.removeItem(DRAFT_PREFIX + id)); } catch { /* ignore */ } };
export const pruneDrafts = (keep: Set<string>) => { try { const drop: string[] = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ''; if (k.startsWith(DRAFT_PREFIX) && !keep.has(draftIdOf(k))) drop.push(k); } drop.forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ } };

/** 插件页统一弹框：重决策（人工环节裁决）与轻询问（一组题逐题作答，最后一次确认提交）。 */
/* C-38.B（S4 反馈 2）：背景分区——区标题＋分割线（相邻分区 border-top）。 */
function BgSection({ section, title, children }: { section: string; title: string; children?: React.ReactNode }) {
  return (<div className="pl-dp-bg-section" data-testid="decision-bg-section" data-section={section}>
    <div className="pl-dp-bg-title">{title}</div>
    {children}
  </div>);
}

export function DecisionPanel(props: UiRow) {
  const panel = usePanel(), state = props.state ?? panel?.state, sessionId = props.sessionId ?? panel?.sessionId;
  useLang();
  /* T022 M6：两种挂载位置同一份代码（C-27）——默认走 decisionBus（插件页内）；fullscreen + directTarget 受控挂载（右上角入口 → 全屏，portal 到 body）。 */
  const controlled = props.directTarget !== undefined;
  const panelRef = useRef<HTMLDivElement>(null), anchorRef = useRef<HTMLSpanElement>(null), [busTarget, setBusTarget] = useState<any>(null), [rawChoice, setChoice] = useState('approve'), [dest, setDest] = useState<string | null>(null);
  const target = controlled ? props.directTarget : busTarget;
  const setTarget = (t: DecisionTarget | null) => { if (!controlled) setBusTarget(t); };
  const [comment, setComment] = useState(''), [step, setStep] = useState(0), [drafts, setDrafts] = useState<Record<string, AskDraft>>({});
  const { busy, error, setError, run } = useAsyncAction();
  /* 「忽略」要二次确认：confirmIgnore=true 时正文换成确认视图，说清忽略代表什么。 */
  const [confirmIgnore, setConfirmIgnore] = useState(false);
  /* T022 M6（C-28）：询问卡默认折叠「任务名／环节名／决策卡编号」，点开关展开；重决策／受阻卡不简化。 */
  const [askDetailOpen, setAskDetailOpen] = useState(false);

  useEffect(() => decisionBus.subscribe((t: UiRow) => {
    if (!isInVisiblePlRoot(anchorRef.current)) return false;
    setTarget(t); setChoice(t?.kind === 'blocked' ? 'resume' : 'approve'); setDest(null); setComment(''); setStep(0); setDrafts({}); setError(null); setConfirmIgnore(false); setAskDetailOpen(false);
    return true;
  }), []);
  const busyRef = useRef(busy); busyRef.current = busy;
  const close = useCallback(() => { if (!busyRef.current) { if (controlled) props.onClose?.(); else setBusTarget(null); } }, [controlled]);
  /* 成功：关闭弹框后由面板底部提示条告知，不再停留在弹框的「已完成」页。 */
  const finish = (text: string) => { if (controlled) props.onClose?.(); else setBusTarget(null); panel?.setToast?.({ text }); };
  /* 这组提问已在别处入账（另一个面板/会话先答了，本面板缓存还没刷新）：不算失败——关闭弹框、提示并补刷缓存，卡片随之消失。 */
  const answeredElsewhere = (code: string | undefined) => { if (code !== 'ask/answered') return false; refreshLoadedScopes(); finish(tr('toast.askAnsweredElsewhere')); return true; };
  /* 草稿恢复与丢弃（C-31/C-32）：打开一组询问时按本地存储恢复；已不在待处理序列里的草稿键清掉。 */
  const stateRef = useRef(state); stateRef.current = state;
  /* C-32.2（S4 退回）：决策卡已不存在（已答/失效/任务关闭）→ 对应草稿立即丢弃，不等下次打开同组。 */
  useEffect(() => {
    const asks = ((state?.asks || []) as UiRow[]).filter((m: UiRow) => m && m.status !== 'answered');
    pruneDrafts(new Set(asks.map((m: UiRow) => String(m.id))));
  }, [state]);
  useEffect(() => {
    if (!target || target.kind !== 'askBatch') return;
    const asks = ((stateRef.current?.asks || []) as UiRow[]).filter((m: UiRow) => m.batchId === target.batchId && m.status !== 'answered');
    pruneDrafts(new Set(asks.map((m: UiRow) => String(m.id))));
    setDrafts(loadDrafts(asks));
  }, [target?.kind, target?.batchId]);
  useEffect(() => { if (target && target.kind === 'askBatch') for (const [id, d] of Object.entries(drafts)) saveDraft(id, d); }, [drafts, target?.kind, target?.batchId]);
  useDialogFocus(panelRef, close, !!target);
  const busScope = useScopeRect(anchorRef, scopeRectOf, '.pl-root');
  /* 全屏挂载：作用域＝整个 DSH 视口（遮罩盖满窗口，C-26 第 2 条）。 */
  const viewportScope = { left: 0, top: 0, width: typeof window !== 'undefined' ? window.innerWidth : 0, height: typeof window !== 'undefined' ? window.innerHeight : 0 };
  const scope = props.fullscreen ? viewportScope : busScope;
  const anchor = <span ref={anchorRef} aria-hidden="true" style={{ display: 'none' }} />;
  /* C-39：等待/受阻草稿恢复。 */
  useEffect(() => {
    if (!target || !(target.kind === 'gate' || target.kind === 'blocked')) return;
    const d = loadGateDraft(target.taskId, target.nodeId);
    if (d) { if (d.choice) setChoice(d.choice); setDest(d.dest ?? null); if (d.comment) setComment(d.comment); }
  }, [target?.kind, target?.taskId, target?.nodeId]);
  useEffect(() => {
    if (target && (target.kind === 'gate' || target.kind === 'blocked')) saveGateDraft(target.taskId, target.nodeId, { choice, dest, comment });
  }, [rawChoice, dest, comment, target?.kind, target?.taskId, target?.nodeId]);
  useEffect(() => {
    const keep = new Set<string>();
    for (const t of ((state?.tasks || []) as UiRow[])) {
      if (!t || t.archivedAt) continue;
      for (const n of taskHumanBlocked(t)) keep.add(`${String(t.id)}:${String(n.id)}`);
      for (const n of taskNodesStuck(t)) keep.add(`${String(t.id)}:${String(n.id)}`);
    }
    pruneGateDrafts(keep);
  }, [state]);

  if (!target) return anchor;

  const isGate = target.kind === 'gate', isBatch = target.kind === 'askBatch', isBlocked = target.kind === 'blocked';
  const task = (state?.tasks || []).find((t: UiRow) => t.id === target.taskId) || null;
  const node = (isGate || isBlocked) && task ? (task.nodes || []).find((n: UiRow) => n.id === target.nodeId) : null;
  const agentName = (id: string) => (state?.agents || []).find((a: UiRow) => a.id === id)?.displayName || (state?.agents || []).find((a: UiRow) => a.id === id)?.name || id;
  /* 改派只列本任务里**有会话**的 L2 Agent，并排除当前责任人。 */
  /* 可改派对象来自整体状态里的会话实例（按本任务过滤）；任务对象上没有 instances（快照任务不带该字段，读了恒为空）。 */
  const reassignable = isBlocked && task ? ((state?.instances || []) as UiRow[]).filter((i: UiRow) => i.kind === 'L2' && i.taskId === task.id && i.agentId && i.agentId !== node?.assigneeAgentId).map((i: UiRow) => ({ agentId: i.agentId, name: agentName(i.agentId) || String(i.agentName || i.agentId) })) : [];
  const batch = isBatch ? (state?.asks || []).filter((m: UiRow) => m.batchId === target.batchId && m.status !== 'answered').sort((a: UiRow, b: UiRow) => (a.seq || 0) - (b.seq || 0)) : [];
  const cur = batch[step] || batch[0] || null, curDraft = cur ? (drafts[cur.id] || { selected: [], text: '' }) : { selected: [], text: '' }, asker = target.fromName || cur?.batchFromName || cur?.fromName || 'Agent';
  /* 去会话回答：只看这组提问自己的发问 Agent 运行时会话 id（repo 投影的 actorRuntimeSessionId）。 */
  const goChatId = isBatch ? String(cur?.actorRuntimeSessionId || batch.find((m: UiRow) => String(m.actorRuntimeSessionId || '').trim())?.actorRuntimeSessionId || '').trim() : '';
  const goChat = () => { if (!goChatId) return; setTarget(null); openAgentSession(panel?.ctx || {}, goChatId); };
  const targets = isGate && task ? (task.edges || []).filter((e: UiRow) => e.kind === 'rework' && e.fromId === target.nodeId).map((e: UiRow) => ({ nodeId: e.toId, name: (task.nodes || []).find((n: UiRow) => n.id === e.toId)?.name || e.toId, label: String(e.label || '').trim(), used: e.currentIterations || 0, max: e.maxIterations || 0 })) : [];
  /* 最终确认卡的选择集：collab 两选项（完成 / 补充意见）；human 无返工目标时不显示打回。 */
  const flowSuccessors = isGate && task ? (task.edges || []).filter((e: UiRow) => e.kind === 'flow' && e.fromId === target.nodeId).length : 0;
  const gate = isGate ? gateChoices(node?.kind, targets.length, flowSuccessors) : null, isCollab = !!gate?.collab;
  /* 无 flow 后继的人工决策节点（如失败裁决）：没有“通过”，每条 rework 边就是一个人可以直接点选的分支
     （边标签如「再试一次」「现场快速修复」），加终止；不再用「打回」+ 再选目标的两段式。 */
  const directBranch = !!gate && !isCollab && flowSuccessors === 0 && targets.length > 0;
  const activeDest = dest || targets[0]?.nodeId || null;
  /* 当前选项必须落在选择集里（人工节点没有 flow 后继时没有「通过」，默认落到打回或终止）。 */
  const choice: string = gate && !gate.choices.includes(rawChoice as GateChoice) ? gateDefaultChoice(gate.choices) : rawChoice;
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
      const gateError = gateSubmitError(choice as GateChoice, gate?.choices || [], comment, directBranch);
      if (gateError) { setError(tr(gateError)); return; }
      type = 'task.gate'; payload = { taskId: target.taskId, nodeId: target.nodeId, verdict: choice, ...(choice === 'rework' ? { targetNodeId: dest || targets[0]?.nodeId } : {}), ...(comment.trim() ? { note: comment.trim() } : {}), ...(choice === 'feedback' ? { feedback: comment.trim() } : {}) };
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
      clearDrafts(batch.map((m: UiRow) => String(m.id)));
      const label = String(r.data?.result?.batchLabel || batch[0]?.batchLabel || target.batchId || ''), receipt = String(r.data?.result?.receipt || tr('inbox.answered'));
      finish(decisionSuccessToast({ kind: 'ask', label, receipt }, tr));
    } else if (isGate) {
      const branchLabel = directBranch && choice === 'rework' ? (targets.find((t: UiRow) => t.nodeId === activeDest)?.label || tr('gate.rework')) : undefined;
      clearGateDraft(target.taskId, target.nodeId);
      finish(decisionSuccessToast({ kind: 'gate', verdict: choice, ...(branchLabel ? { label: branchLabel } : {}) }, tr));
    } else {
      clearGateDraft(target.taskId, target.nodeId);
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

  /* 裁决时看什么：平台通用的节点交付证据 → 环节提示词 → 明确提示。不读任何工作流自定义的 Task Note 键（见 gateEvidence.ts）。 */
  const verdict = gateSummary(task?.events, target.nodeId, node?.prompt), notes = isGate ? noteRows(task?.note) : [], title = tr(isBlocked ? 'dp.blockedTitle' : isCollab ? 'dp.collabTitle' : isGate ? 'dp.gateTitle' : 'dp.askTitle');
  const submitLabel = busy ? tr('dp.working') : isBlocked ? tr('dp.resolveSubmit') : isGate ? (choice === 'approve' ? tr('dp.submitDecision') : choice === 'rework' ? (directBranch ? tr('dp.submitDecision') : tr('dp.submitRework')) : choice === 'feedback' ? tr('dp.submitFeedback') : tr('gate.abort')) : tr('dp.submitBatch');
  const last = step >= batch.length - 1;
  const closeBar = (label = tr('dp.close')) => <div className="pl-dp-bar"><button className="pl-button" onClick={close}>{label}</button></div>;
  const goneView = Boolean((isGate || isBlocked) && (!task || !node)) || (isBatch && !batch.length);
  const gone = <div className="pl-dp-body">{tr('dp.gone')}{closeBar()}</div>;
  const area = (rows: number, placeholder: string, disabled: boolean, value: string, onChange: (v: string) => void) => <textarea className="pl-dp-text" rows={rows} value={value} placeholder={placeholder} disabled={disabled} onChange={e => onChange(e.target.value)} />;
  /* T022 S4 反馈返工 R2（C-38）：三类卡统一上下单列的公共件。 */
  const kindTag = tr(isBatch ? 'inbox.kindLight' : isBlocked ? 'inbox.kindBlocked' : 'inbox.kindHeavy');
  const kindCls = isBatch ? 'kind-light' : isBlocked ? 'kind-blocked' : 'kind-heavy';
  /* C-38.3（S4 第 6 轮 §二）：发起人与停靠卡来源一致——等待＝任务负责人（owner），受阻＝环节执行者。 */
  const ownerAgent = !isBatch && task ? (state?.agents || []).find((a: UiRow) => a.id === task.l1AgentId) : null;
  const agentLabel = isBatch ? asker : (isBlocked ? (node?.assigneeName || task?.ownerName || 'Agent') : (task?.ownerName || 'Agent'));
  const nodeSeq = !isBatch && task && node ? steps.indexOf(node) + 1 : 0;
  /* 头像以环节上记录的负责人为准（任务实例化时直接带的种子与底色，2026-12-10 修复口径）；Agent 列表查不到时也不退回「按名字生成」。 */
  const assigneeAvatar = isBlocked ? { avatarSeed: node?.assigneeAvatarSeed as string | undefined, avatarColor: node?.assigneeAvatarColor as string | undefined } : { avatarSeed: ownerAgent?.avatarSeed, avatarColor: ownerAgent?.avatarColor };
  const cardId = isBatch ? String(cur?.batchLabel || target.batchId || '') : (task && node ? `${task.displayId}-${nodeSeq}` : '');
  const infoRow = (<div className="pl-dp-info">
    <span className="pl-dp-agent" data-testid="decision-dialog-agent"><Avatar agent={{ name: agentLabel, displayName: agentLabel, avatarSeed: String((isBatch ? cur?.actorSeed : assigneeAvatar.avatarSeed) || agentLabel || 'default'), avatarColor: (isBatch ? cur?.actorColor : assigneeAvatar.avatarColor) || undefined }} size={20} />{agentLabel}</span>
    {cardId ? <span className="pl-dp-cardid" data-testid="decision-dialog-card-id">{cardId}</span> : null}
    {isBatch && cur ? <span className="pl-dp-step" data-testid="decision-dialog-step">{tr('dp.batchStep', { n: cur.seq || step + 1, total: batch.length })}</span> : null}
  </div>);
  /* C-38.D（S4 反馈 2）：无框三角按钮＋max-height 滑动；展开逐项一行带字段标题。 */
  const detailRow = (<div className="pl-dp-detailrow">
    <button type="button" className="pl-dp-detail-toggle" data-testid="decision-dialog-detail-toggle" aria-expanded={askDetailOpen} onClick={() => setAskDetailOpen(v => !v)}><span className="tri">▸</span>{tr('dp.detailToggle')}</button>
    <div className={'pl-dp-detail-wrap' + (askDetailOpen ? ' open' : '')}>
      <div className="pl-dp-detail" data-testid="decision-dialog-detail">
        {task ? <div className="pl-dp-detail-item">{tr('dp.fieldTaskId')}：{task.displayId}</div> : null}
        {task ? <div className="pl-dp-detail-item">{tr('dp.fieldTaskName')}：{task.title}</div> : null}
        {/* 询问卡的环节名从提问行取（batchNodeName/nodeName）；等待/受阻从 node 取。 */}
        <div className="pl-dp-detail-item">{tr('dp.fieldNodeName')}：{isBatch ? (cur?.batchNodeName || cur?.nodeName || '—') : (node?.name || '—')}</div>
      </div>
    </div>
    {isBatch && cur?.status === 'expired' ? <span className="pl-chip">{tr('inbox.expired')}</span> : null}
  </div>);
  const footer = (<>{error ? <div className="pl-dp-error" role="alert">{error}</div> : null}
    <div className="pl-dp-bar">
      {isBatch && !confirmIgnore ? <button className="pl-button ghost danger" onClick={() => setConfirmIgnore(true)} disabled={busy} title={tr('inbox.ignoreTip')}>{tr('inbox.ignore')}</button> : null}
      {isBatch && goChatId ? <button type="button" className="pl-button" onClick={goChat} disabled={busy}>{tr('dp.goToChat')}</button> : null}
      <button className="pl-button ghost" data-testid="decision-btn-later" onClick={close} disabled={busy}>{tr('dp.later')}</button>
      {!isGate && step > 0 ? <button className="pl-button" onClick={() => setStep((s) => s - 1)} disabled={busy}>{tr('dp.prev')}</button> : null}
      {!isGate && !last ? <button className="pl-button primary" onClick={() => setStep((s) => s + 1)} disabled={busy}>{tr('dp.next')}</button> : null}
      <button className={'pl-button primary' + ((isGate && choice === 'rework') || (isBlocked && (choice === 'skip' || choice === 'terminate')) ? ' warn' : '')} onClick={submit} disabled={busy || (isBatch && !last) || (isBlocked && choice === 'reassign' && !reassignable.length)}>{submitLabel}</button></div></>);

  return (<>{anchor}<div className="pl-modal pl-modal-dp" style={scopedStyle(scope)} onClick={close} role="presentation">
    {/* T022 S4 反馈返工 R2（C-38）：三类卡统一上下单列。顶行只有号召＋类型色标；信息行→详情行→背景模块→选择与回应→按钮行；关闭＝稍后／Esc／点外面。 */}
    <div className={'pl-dp-panel' + (isGate ? ' wide' : '')} ref={panelRef} data-testid="decision-dialog" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
      <div className="pl-dp-head" data-testid="decision-dialog-head">
        <span className="pl-dp-title" data-testid="decision-dialog-title">{title}</span>
        <span className={'pl-dp-kind ' + kindCls} data-testid="decision-dialog-kind">{kindTag}</span>
      </div>
      {!goneView ? (<>
        {infoRow}
        {detailRow}
        {confirmIgnore && isBatch ? (<div className="pl-dp-body">
          <div className="pl-dp-sec">{tr('dp.ignoreConfirmTitle')}</div>
          <div className="pl-dp-background" data-testid="decision-dialog-background"><div className="pl-dp-bg"><div className="pl-dp-qdetail pl-md" data-testid="decision-dialog-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(tr('dp.ignoreConfirmBody', { name: asker, n: batch.length })) }} /></div></div>
          <div className="pl-dp-response"><div className="pl-dp-opt static" role="presentation"><span className="tx"><span className="l">{tr('dp.ignoreNoteLabel', { name: asker })}</span></span></div>
          {area(2, tr('dp.resolveNote'), busy, comment, setComment)}</div>
          {error ? <div className="pl-dp-error" role="alert">{error}</div> : null}
          <div className="pl-dp-bar"><button className="pl-button ghost" onClick={() => { setConfirmIgnore(false); setError(null); }} disabled={busy}>{tr('dp.ignoreCancel')}</button>
            <span className="pl-spacer" /><button className="pl-button warn" onClick={ignore} disabled={busy}>{busy ? tr('dp.working') : tr('dp.ignoreConfirm')}</button></div>
        </div>)
        : isBlocked && node && node.status !== 'blocked' ? (<div className="pl-dp-body"><div className="pl-dp-background" data-testid="decision-dialog-background"><div className="pl-dp-bg"><span className="pl-dp-q pre">{tr('dp.resolveGone')}</span></div></div>{closeBar()}</div>)
        : isBlocked ? (<div className="pl-dp-body">
          {/* C-38.5 受阻背景：环节名＋受阻原因＋执行者。 */}
          <div className="pl-dp-background" data-testid="decision-dialog-background">
            <div className="pl-dp-bg"><span className="pl-dp-q">{node.name}</span><div className="pl-dp-qdetail pl-md" data-testid="decision-dialog-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(target.reason || tr('inbox.blockedGeneric')) }} /></div>
            <div className="pl-dp-meta">{node.assigneeName ? tr('inbox.blockedBy', { name: node.assigneeName }) : null}</div>
          </div>
          <div className="pl-dp-response">
            <div className="pl-dp-sec">{tr('dp.yourDecision')}</div>
            {RESOLVE_ACTIONS.map(([id, label, desc]) => (<React.Fragment key={id}>
              <OptionRow label={tr(label)} desc={id === 'reassign' && !reassignable.length ? tr('dp.noReassignable') : tr(desc)} on={choice === id} onClick={() => { setChoice(id); setDest(id === 'reassign' ? (reassignable[0]?.agentId || null) : null); }} />
              {id === 'reassign' && choice === 'reassign' && reassignable.length ? <div className="pl-dp-dest">{tr('dp.pickAgent')}{reassignable.map((s: UiRow) => <button key={s.agentId} className={'pl-button sm' + (dest === s.agentId ? ' primary' : '')} onClick={() => setDest(s.agentId)}>{s.name}</button>)}</div> : null}
            </React.Fragment>))}
            {area(2, tr('dp.resolveNote'), busy, comment, setComment)}
          </div>
          {footer}
        </div>)
        : isGate ? (<div className="pl-dp-body">
          {/* C-38.5 等待背景：流程进度＋交付内容＋环节提示＋任务备注＋决策记录，一直显示。 */}
          <div className="pl-dp-background" data-testid="decision-dialog-background">
            <BgSection section="flow" title={tr('dp.sectionFlow')}>
            <div className="pl-dp-flow">{steps.map((s: UiRow, i: number) => <React.Fragment key={s.id}>{i ? <span className={'ln' + (isStepDone(s.status) ? ' done' : '')} /> : null}<span className={'st' + (isStepDone(s.status) ? ' done' : '') + (s.id === node?.id ? ' cur' : '')}><i />{s.name}</span></React.Fragment>)}</div>
            {node?.prompt ? <div className="pl-dp-check" data-testid="dp-check-line"><span>{tr('dp.check')} · </span><span className="pl-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(node.prompt)) }} /></div> : null}
          </BgSection>
          <BgSection section="delivery" title={tr('dp.sectionDelivery')}>
            {verdict ? <div className="pl-dp-verdict pl-md" data-testid="decision-dialog-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(verdict) }} /> : <div className="pl-dp-note">{tr('dp.verdictEmpty')}</div>}
          </BgSection>
          <BgSection section="notes" title={tr('dp.sectionNotes')}>
            {notes.length ? <div className="pl-dp-notes" data-testid="dp-notes">
              {notes.map((r) => <div key={r.key} className="pl-dp-note-row"><span className="pl-chip">{r.key}</span><span className="pl-dp-note-val pl-md" data-testid="dp-note-value" dangerouslySetInnerHTML={{ __html: renderMarkdown(r.value) }} /></div>)}</div> : null}
          </BgSection>
          <BgSection section="history" title={tr('dp.sectionHistory')}>
            {history.length ? <div className="pl-dp-history">
              {history.map((e: UiRow, i: number) => <div key={i} className="h"><span className="pl-chip">{clockOf(e.createdAt)}</span>
                <span>{EVENT_LABEL[e.type] ? tr(EVENT_LABEL[e.type]) : String(e.type || '')}</span>{e.note ? <span className="note pl-md" data-testid="dp-history-note" dangerouslySetInnerHTML={{ __html: renderMarkdown(String(e.note).slice(0, 80)) }} /> : null}</div>)}</div> : null}
          </BgSection>
          </div>
          <div className="pl-dp-response">
            <div className="pl-dp-sec">{tr('dp.yourDecision')}</div>
            {isCollab ? (<React.Fragment>
              <OptionRow label={tr('dp.collabApprove')} desc={tr('dp.collabApproveDesc')} on={choice === 'approve'} onClick={() => setChoice('approve')} />
              <OptionRow label={tr('dp.collabFeedback')} desc={tr('dp.collabFeedbackDesc')} on={choice === 'feedback'} onClick={() => setChoice('feedback')} />
              {choice === 'feedback' ? <div className="pl-dp-sec">{tr('dp.feedbackComment')}</div> : null}
              {area(3, tr('dp.feedbackPlaceholder'), busy, comment, setComment)}
            </React.Fragment>) : (<React.Fragment>
              {gate?.choices.includes('approve') ? <OptionRow label={tr('gate.approve')} desc={tr('dp.approveDesc')} on={choice === 'approve'} onClick={() => setChoice('approve')} /> : null}
              {gate?.choices.includes('rework') ? (directBranch ? targets.map((t: UiRow, i: number) => <OptionRow key={t.nodeId} label={t.label || tr('gate.rework')} desc={`→ ${t.name} ${tr('dp.reworkCount', { n: t.used, max: t.max })}`} on={choice === 'rework' && activeDest === t.nodeId} onClick={() => { setChoice('rework'); setDest(t.nodeId); }} letter={String.fromCharCode(65 + i)} />) : (<React.Fragment>
                <OptionRow label={tr('gate.rework')} desc={tr('dp.reworkDesc', { max: targets[0].max })} on={choice === 'rework'} onClick={() => { setChoice('rework'); setDest(targets[0]?.nodeId || null); }} />
                {choice === 'rework' && targets.length > 1 ? <div className="pl-dp-dest">{tr('dp.pickTarget')}{targets.map((t: UiRow) => <button key={t.nodeId} className={'pl-button sm' + (dest === t.nodeId ? ' primary' : '')} onClick={() => setDest(t.nodeId)}>{t.name}</button>)}</div> : null}
                {choice === 'rework' && targets.length === 1 ? <div className="pl-dp-dest one">→ {targets[0].name} {tr('dp.reworkCount', { n: targets[0].used, max: targets[0].max })}</div> : null}
              </React.Fragment>)) : null}
              <OptionRow label={tr('gate.abort')} desc={tr('dp.abortDesc')} on={choice === 'abort'} onClick={() => setChoice('abort')} letter={directBranch ? String.fromCharCode(65 + targets.length) : undefined} />
              {directBranch ? <div className="pl-dp-sec">{tr('dp.resolveNote')}</div> : choice === 'rework' ? <div className="pl-dp-sec">{tr('dp.reworkComment')}</div> : null}
              {area(3, directBranch ? tr('dp.freeTextAsk') : tr('dp.reworkPlaceholder'), busy, comment, setComment)}
            </React.Fragment>)}
          </div>
          {footer}
        </div>)
        : cur ? (<div className="pl-dp-body">
          {/* C-38.5 询问背景：题目标题＋描述。 */}
          {/* C-38.B.4（S4 反馈 2）：询问背景两分区——标题／内容，分割线分隔。 */}
          <div className="pl-dp-background" data-testid="decision-dialog-background">
            <BgSection section="title" title={tr('dp.sectionTitle')}>
              {cur.question ? <div className="pl-dp-q pl-md" data-testid="decision-dialog-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(cur.question) }} /> : null}
            </BgSection>
            <BgSection section="content" title={tr('dp.sectionContent')}>
              {cur.detail ? <div className="pl-dp-qdetail pl-md" data-testid="decision-dialog-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(cur.detail) }} /> : null}
            </BgSection>
          </div>
          <div className="pl-dp-response">
            {(cur.options || []).length ? <div className="pl-dp-sec">{tr('dp.pick')}{cur.multi ? <span className="pl-dp-multi-hint" data-testid="decision-multi-hint">{tr('dp.pickMulti')}</span> : null}</div> : null}
            {(cur.options || []).map((o: UiRow, i: number) => <OptionRow key={'o' + i} label={o.label} desc={o.description} recommended={o.recommended} multi={!!cur.multi} letter={ASK_LETTERS[i]} on={curDraft.selected.includes(o.label)} onClick={() => togglePick(cur.id, o.label, !!cur.multi)} />)}
            {area(3, tr('dp.freeTextAsk'), busy, curDraft.text, v => setText(cur.id, v))}
          </div>
          {footer}
        </div>)
        : gone}
      </>) : null}
    </div>
  </div></>);
}

/** 三类待决策卡：轻询问（Agent 提的一组问题）、重决策（人工环节等裁决）、受阻（执行者做不下去了）。 */
export type DecisionKind = 'light' | 'heavy' | 'blocked';

export type DecisionCard = { key: string; kind: DecisionKind; taskId: string; nodeId?: string; batchId?: string; taskLabel: string; nodeName: string; fromName: string; at: string | number | Date | null | undefined; count: number; expired: boolean; reason?: string; brief?: string };
const ts = (v: string | number | Date | null | undefined) => Number(v) || 0;
/** 受阻码 → 用户看得懂的一句话（通知缺失时的兜底）。 */
const BLOCKED_REASON_KEYS: Record<string, string> = { external: 'inbox.blockedExternal', human: 'inbox.blockedHuman' };

/** 受阻环节：status=blocked 且不是在等人裁决（blockedReason!=='human'）——执行者做不下去了，需要人介入。 */
const taskNodesStuck = (t: UiRow) => (t?.nodes || []).filter((n: UiRow) => n.status === 'blocked' && n.blockedReason !== 'human');

/** **唯一的卡片组装函数**：三类卡片都从这里产出同一形状的数据，渲染组件与角标计数共用。
 *  排序：受阻（流程已停）→ 重决策（等人裁决）→ 轻询问。同类内按时间新到旧。 */

export function decisionCards(state: UiRow): DecisionCard[] {
  const cards: DecisionCard[] = [];
  const label = (t: UiRow) => `${t.displayId || ''} ${t.title || ''}`.trim();
  /* v0.6：同一环节同时存在未答提问时，提问卡就是当前等待态，不再同时派生受阻卡（防御旧数据/异常路径造成成对出现）。 */
  const openAskNode = new Set<string>();
  for (const m of (Array.isArray(state?.asks) ? state.asks : [])) {
    if (!m || m.status === 'answered') continue;
    if (m.taskId && m.nodeId) openAskNode.add(`${m.taskId}:${m.nodeId}`);
  }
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
      if (openAskNode.has(`${t.id}:${n.id}`)) continue;
      /* 原因只取结构化的 escalate 通知（kind=escalate，按 nodeId 关联；兜底规则见 gateEvidence.ts）；不解析文案，普通通知不命中。 */
      cards.push({
        key: 'b:' + n.id, kind: 'blocked', taskId: t.id, nodeId: n.id, taskLabel: label(t),
        nodeName: n.name || '', fromName: n.assigneeName || t.ownerName || 'Agent', at: n.updatedAt || t.updatedAt, count: 1, expired: false,
        /* 原因优先取受阻通知；节点早于「受阻写通知」逻辑被阻塞时没有通知，退回用受阻码翻译一句人话，保证卡片不会空着。 */
        reason: (blockedReason(t.notices, n.id, taskNodesStuck(t).length) || tr(BLOCKED_REASON_KEYS[String(n.blockedReason || '')] || 'inbox.blockedGeneric')).slice(0, 120),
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

/** 卡片 → 决策弹框 target 的唯一映射（T022 S3：右上角全屏入口与停靠栏卡片共用同一正本，S4 第 4 轮退回）。 */
export function decisionCardToTarget(card: DecisionCard): DecisionTarget {
  return card.kind === 'blocked' ? { kind: 'blocked', taskId: card.taskId, nodeId: card.nodeId, reason: card.reason }
    : card.kind === 'heavy' ? { kind: 'gate', taskId: card.taskId, nodeId: card.nodeId }
    : { kind: 'askBatch', batchId: card.batchId, taskId: card.taskId, fromName: card.fromName };
}

/** 每类卡片**只有这几处不同**：三个文案 + 点击行为。布局与结构完全一致，改样式只改这一张表和 CSS 的一个变量。 */
const KIND: Record<DecisionKind, { badge: string; source: (c: DecisionCard) => string; foot: string; action: string; open: (c: DecisionCard) => any }> = {
  light:   { badge: 'inbox.kindLight',   source: (c) => tr('inbox.askBy', { name: c.fromName }),      foot: 'inbox.askCount',  action: 'inbox.openAsk',  open: (c) => ({ kind: 'askBatch', batchId: c.batchId, taskId: c.taskId, fromName: c.fromName }) },
  heavy:   { badge: 'inbox.kindHeavy',   source: (c) => tr('inbox.askBy', { name: c.fromName }),      foot: 'inbox.humanNode', action: 'inbox.openGate', open: (c) => ({ kind: 'gate', taskId: c.taskId, nodeId: c.nodeId }) },
  blocked: { badge: 'inbox.kindBlocked', source: (c) => tr('inbox.blockedBy', { name: c.fromName }), foot: 'inbox.needsHuman', action: 'inbox.openTask', open: null as any },
};
/* C-39（S4 反馈返工）：等待/受阻卡草稿——键 `piline.gateDraft.v1:<taskId>:<nodeId>`，存 { choice, dest, comment }；
   收起保留、重开恢复；提交成功清掉；卡失效（不再等待/受阻）即丢弃。 */
const GATE_DRAFT_PREFIX = 'piline.gateDraft.v1:';
const loadGateDraft = (taskId: unknown, nodeId: unknown): { choice?: string; dest?: string | null; comment?: string } | null => {
  try { const raw = localStorage.getItem(`${GATE_DRAFT_PREFIX}${String(taskId)}:${String(nodeId)}`); if (raw) { const d = JSON.parse(raw); if (d && typeof d === 'object') return { choice: d.choice ? String(d.choice) : undefined, dest: d.dest == null ? null : String(d.dest), comment: String(d.comment || '') }; } } catch { /* ignore */ }
  return null;
};
const saveGateDraft = (taskId: unknown, nodeId: unknown, d: { choice: string; dest: string | null; comment: string }) => { try { localStorage.setItem(`${GATE_DRAFT_PREFIX}${String(taskId)}:${String(nodeId)}`, JSON.stringify(d)); } catch { /* ignore */ } };
const clearGateDraft = (taskId: unknown, nodeId: unknown) => { try { localStorage.removeItem(`${GATE_DRAFT_PREFIX}${String(taskId)}:${String(nodeId)}`); } catch { /* ignore */ } };
const pruneGateDrafts = (keep: Set<string>) => {
  try {
    const drop: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ''; if (k.startsWith(GATE_DRAFT_PREFIX) && !keep.has(k.slice(GATE_DRAFT_PREFIX.length))) drop.push(k); }
    drop.forEach(k => localStorage.removeItem(k));
  } catch { /* ignore */ }
};

/** 单张待决策卡。四行固定结构：任务行 / 来源行 /（仅受阻）原因行 / 页脚行。
 *  调整 23：卡片本体只保留这一个组件，由底部停靠栏（InboxDock）竖向排列；卡片内部结构与交互不变。 */
export function InboxCard({ card }: { card: DecisionCard }) {
  const k = KIND[card.kind];
  const words = card.taskLabel.split(' ');
  const foot = card.kind === 'light' ? tr(k.foot, { n: card.count }) : tr(k.foot);
  const onClick = () => decisionBus.open(decisionCardToTarget(card));
  return (<button type="button" className={'pl-inbox-card kind-' + card.kind} data-testid="inbox-card" data-kind={card.kind} data-task-id={card.taskId} data-ts={String(Number(card.at) || 0)} onClick={onClick} title={card.reason || undefined}>
    {/* T025 M4（C-17）：类型标签与时间固定右上角同侧——标题撑满后两者贴右；标签紧邻时间（右缘间距 ≤2px）。 */}
    <span className="pl-inbox-row top"><span className="pl-id">{words[0]}</span><span className="pl-inbox-card-task">{words.slice(1).join(' ')}</span>
      <span className="pl-spacer" /><span className="pl-inbox-card-kind">{tr(k.badge)}</span><span className="pl-inbox-card-at">{relativeTime(card.at) || ''}</span></span>
    <span className="pl-inbox-row src">{card.nodeName ? <span className="pl-inbox-node">{card.nodeName}</span> : null}{k.source(card)}</span>
    {(card.kind === 'blocked' ? card.reason : card.brief)
      ? <span className="pl-inbox-row reason pl-md" data-testid="inbox-card-reason" title={card.kind === 'blocked' ? card.reason : card.brief} dangerouslySetInnerHTML={{ __html: renderMarkdown(card.kind === 'blocked' ? card.reason : card.brief) }} />
      : <span className="pl-inbox-row reason empty" aria-hidden="true">&nbsp;</span>}
    <span className="pl-inbox-row foot"><span className="pl-inbox-card-kind sub">{foot}</span>
      {card.expired ? <span className="pl-inbox-expired">{tr('inbox.expired')}</span> : null}<span className="pl-spacer" />
      <span className="go">{tr(k.action)} →</span></span>
  </button>);
}
