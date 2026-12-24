import React, { useState, useEffect, useMemo, useRef } from 'react';
import { tr, errText } from '../../i18n';
import { catalogModelOptions, priorityLabel } from '../../lib/format';
import { fetchCatalog } from '../../store/api';
import { Modal } from '../../components/Modal';
import { Field } from '../../components/FormKit';
import { SessionGridRow, displayAgentForSession, sessionLabelOf, sessionOrderOf } from '../workflows/SessionManageModal';
import { isProviderModel } from '../../../shared/wf-validate';
import type { UiRow } from '../../lib/types';

type FormState = { graphId: string; title: string; priority: string; module: string; cycle: string; description: string };
const FIELD_LABELS = { title: 'tasks.titleRequired', graph: 'tasks.workflowField', desc: 'tasks.descLabel' };

function buildDefaultSessionModels(g: UiRow | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of g?.publishedSessions ?? g?.sessions ?? []) {
    if (s?.key && s.kind !== 'human') out[String(s.key)] = String(s.model || '').trim();
  }
  return out;
}
/* 「已发布视图」：会话与默认负责人取自已发布版本（publishedSessions / publishedDefaultL1*），没有才退回最新版本。
   新建任务用的是已发布版本，默认模型必须同源；此前会话模型的默认值读的是 selectedGraph.sessions（最新版本，可能是未发布草稿）。 */
const pubViewOf = (g: UiRow | null): UiRow | null => (g ? {
  ...g,
  defaultL1AgentId: g.publishedDefaultL1AgentId ?? g.defaultL1AgentId,
  defaultL1Name: g.publishedDefaultL1Name ?? g.defaultL1Name,
  sessions: g.publishedSessions ?? g.sessions ?? [],
} : null);

export function NewTaskDialog({ published, agents, sessionId, busy, onClose, onCreate, onGoWorkflows }: UiRow) {
  const own = useMemo(() => (published || []).filter((g: UiRow) => !String(g?.id || '').startsWith('shared:')), [published]);
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<FormState>(() => ({ graphId: own[0]?.id || '', title: '', priority: '2', module: '', cycle: '', description: '' }));
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<{ providers: UiRow[]; skills: UiRow[] }>({ providers: [], skills: [] });
  const [sessionModels, setSessionModels] = useState<Record<string, string>>(() => buildDefaultSessionModels(pubViewOf(own[0])));
  const loadedGraphIdRef = useRef<string>(own[0]?.id || '');

  useEffect(() => {
    let alive = true; fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {});
    return () => { alive = false; }; }, [sessionId]);
  useEffect(() => { if (!form.graphId && own[0]?.id) setForm(f => ({ ...f, graphId: own[0].id })); }, [own, form.graphId]);

  const selectedGraph = useMemo(() => own.find((g: UiRow) => g.id === form.graphId) || null, [own, form.graphId]);
  const pubView = useMemo(() => pubViewOf(selectedGraph), [selectedGraph]);
  useEffect(() => {
    const gid = form.graphId || ''; if (gid === loadedGraphIdRef.current) return;
    loadedGraphIdRef.current = gid; setSessionModels(buildDefaultSessionModels(pubView));
  }, [form.graphId, pubView]);

  const agentList = agents || [];
  const orderedSessions = useMemo(() => pubView ? [...(pubView.sessions || [])].sort(sessionOrderOf(pubView, agentList)) : [], [pubView, agentList]);
  const modelOptions = useMemo(() => catalogModelOptions(catalog), [catalog]);
  const set = (k: keyof FormState) => (e: React.ChangeEvent<any>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const missingLabel = () => !form.title.trim() ? FIELD_LABELS.title : (!form.graphId || !selectedGraph) ? FIELD_LABELS.graph : !form.description.trim() ? FIELD_LABELS.desc : '';
  const goNext = () => {
    const m = missingLabel();
    if (m) { setError(tr('validation.requiredField', { field: tr(m) })); return; }
    setError(null); setStep(2); };
  const goPrev = () => { setError(null); setStep(1); };
  const submit = async () => {
    const m = missingLabel();
    if (m) { setError(tr('validation.requiredField', { field: tr(m) })); setStep(1); return; }
    const cleaned: Record<string, string> = {};
    for (const s of orderedSessions) {
      if (!s?.key || s.kind === 'human') continue; const model = String(sessionModels[s.key] ?? '').trim();
      if (model && !isProviderModel(model)) { setError(tr('tasks.wizard.invalidModel')); return; }
      cleaned[String(s.key)] = model;
    }
    setError(null);
    const r = await onCreate({ ...form, title: form.title.trim(), module: form.module.trim(), cycle: form.cycle.trim(), sessionModels: cleaned });
    if (r && r.ok === false) setError(errText(r.error, r.code)); };
  const graphTitle = selectedGraph ? (selectedGraph.publishedVersion != null ? `${selectedGraph.name} v${selectedGraph.publishedVersion}` : selectedGraph.name) : '';
  const actions = (lbl: string, onPrimary: () => void, disabled?: boolean, left?: React.ReactNode) => (
    <div className="pl-newtask-actions">
      {left || null}{left ? <span className="pl-spacer" /> : null}
      <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
      <button type="button" className="pl-button primary" disabled={disabled} onClick={onPrimary}>{tr(lbl)}</button>
    </div>); const errorBox = (style: React.CSSProperties) => error ? <div className="pl-error" style={style}>{error}</div> : null;
  const onPriorityKey = (e: React.KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault();
    const cur = Number(form.priority), next = (cur + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 4 : 1)) % 5;
    setForm(f => ({ ...f, priority: String(next) }));
    (e.currentTarget.querySelector(`[data-pri="${next}"]`) as HTMLElement | null)?.focus(); };
  const steps: Array<[1 | 2, string]> = [[1, 'tasks.wizard.stepBasic'], [2, 'tasks.wizard.stepModels']];

  return (
    <Modal onClose={onClose} label={tr('tasks.newTask')} wide={step === 2}>
      <div className="pl-modal-col pl-newtask-wizard">
        <h2>{tr('tasks.newTask')}</h2>
        {own.length ? (
          <div className="pl-wizard-steps" role="list" aria-label={tr('tasks.newTask')}>
            {steps.map(([n, key], i) => (
              <React.Fragment key={n}>
                {i ? <span className="pl-wizard-sep" aria-hidden="true" /> : null}
                <div className={'pl-wizard-step' + (step === n ? ' active' : (n === 1 ? ' done' : ''))} role="listitem" aria-current={step === n ? 'step' : undefined}>
                  <span className="num">{n}</span><span className="lbl">{tr(key)}</span>
                </div>
              </React.Fragment>))}
          </div>) : null}
        {!own.length ? (
          <><div className="pl-newtask-note">{tr('tasks.newTaskBlocked')}</div>{actions('tasks.goWorkflows', () => onGoWorkflows())}</>
        ) : step === 1 ? (
          <>
            <Field id="pl-newtask-title" label={tr('tasks.titleRequired')}><input id="pl-newtask-title" className="pl-input" value={form.title} placeholder={tr('tasks.titlePlaceholder')} aria-required="true" onChange={set('title')} /></Field>
            <Field id="pl-newtask-graph" label={tr('tasks.workflowField')}><select id="pl-newtask-graph" className="pl-select" value={form.graphId} onChange={set('graphId')}><optgroup label={tr('workflows.srcOwn')}>{own.map((g: UiRow) => <option key={g.id} value={g.id}>{g.publishedVersion != null ? `${g.name} v${g.publishedVersion}` : g.name}</option>)}</optgroup></select></Field>
            <Field id="pl-newtask-priority" label={tr('tasks.priorityField')}>
              <div className="pl-pri-pick" role="radiogroup" aria-label={tr('tasks.priorityField')} onKeyDown={onPriorityKey}>
                {[0, 1, 2, 3, 4].map(pr => (
                  <button key={pr} type="button" role="radio" aria-checked={form.priority === String(pr)} data-pri={pr} tabIndex={form.priority === String(pr) ? 0 : -1}
                    className={'pl-pri-pick-opt pl-pri p' + pr} onClick={() => setForm(f => ({ ...f, priority: String(pr) }))}>{priorityLabel(pr)}</button>))}
              </div></Field>
            <Field id="pl-newtask-module" label={tr('tasks.detail.moduleLabel')}><input id="pl-newtask-module" className="pl-input" maxLength={100} value={form.module} onChange={set('module')} /></Field>
            <Field id="pl-newtask-cycle" label={tr('tasks.cycleField')}><input id="pl-newtask-cycle" className="pl-input" value={form.cycle} placeholder={tr('tasks.cyclePlaceholder')} onChange={set('cycle')} /></Field>
            <Field id="pl-newtask-desc" label={tr('tasks.descField')}><textarea id="pl-newtask-desc" className="pl-textarea" value={form.description} placeholder={tr('tasks.descPlaceholder')} aria-required="true" onChange={set('description')} /></Field>
            {errorBox({ marginBottom: 10 })}
            {actions('tasks.wizard.next', goNext, busy)}
          </>) : (
          <>
            <div className="pl-modal-body pl-newtask-models-body">
              <div className="pl-newtask-wf-bar"><span className="wf">{graphTitle}</span><span className="hint">{tr('tasks.wizard.modelsDesc')}</span></div>
              {orderedSessions.length ? (
                <div className="pl-newtask-models-list" role="list" aria-label={tr('tasks.wizard.stepModels')}>
                  <div className="pl-newtask-models-head" role="presentation">
                    <span>{tr('workflows.sessionColSession')}</span><span>{tr('workflows.sessionColAgent')}</span><span>{tr('workflows.sessionColModel')}</span>
                  </div>
                  {orderedSessions.map((s: UiRow) => (
                    <SessionGridRow key={s.key} variant="wizard" session={s} agent={displayAgentForSession(s, pubView ?? {}, agentList)}
                      fixed={s.kind === 'l1_owner' || s.key === 'l1'} human={s.kind === 'human'} label={sessionLabelOf(s)}
                      model={sessionModels[s.key] ?? ''} options={modelOptions}
                      onModelChange={(m: string) => { setError(null); setSessionModels(prev => ({ ...prev, [s.key]: m })); }} />))}
                </div>) : <div className="pl-newtask-note">{tr('tasks.wizard.emptySessions')}</div>}
            </div>
            {errorBox({ marginTop: 10 })}
            {actions('common.create', submit, busy, <button type="button" className="pl-button" disabled={busy} onClick={goPrev}>{tr('tasks.wizard.prev')}</button>)}
          </>
        )}
      </div>
    </Modal>);
}
