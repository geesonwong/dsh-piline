import React, { useState, useEffect, useMemo, useRef } from 'react';
import { tr, errText } from '../../i18n';
import { catalogModelOptions, priorityLabel } from '../../lib/format';
import { fetchCatalog } from '../../store/api';
import { Modal } from '../../components/Modal';
import { Field } from '../../components/FormPrimitives';
import { SessionAgentInline, SessionModelPicker, displayAgentForSession, sessionLabelOf, sessionOrderOf } from '../workflows/SessionManageModal';
import { isProviderModel } from '../../../shared/wf-validate';

function buildDefaultSessionModels(g: any): Record<string, string> {
  const list = g?.publishedSessions ?? g?.sessions ?? [];
  const out: Record<string, string> = {};
  for (const s of list) {
    if (!s?.key || s.kind === 'human') continue;
    out[String(s.key)] = String(s.model || '').trim();
  }
  return out;
}

export function NewTaskDialog({ published, agents, sessionId, busy, onClose, onCreate, onGoWorkflows }: any) {
  const own = useMemo(() => (published || []).filter((g: any) => !String(g?.id || '').startsWith('shared:')), [published]);
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({ graphId: own[0]?.id || '', title: '', priority: '2', module: '', cycle: '', description: '' });
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<{ providers: any[]; skills: any[] }>({ providers: [], skills: [] });
  const [sessionModels, setSessionModels] = useState<Record<string, string>>(() => buildDefaultSessionModels(own[0]));
  const loadedGraphIdRef = useRef<string>(own[0]?.id || '');

  useEffect(() => {
    let alive = true;
    fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {});
    return () => { alive = false; };
  }, [sessionId]);

  useEffect(() => {
    if (!form.graphId && own[0]?.id) setForm(f => ({ ...f, graphId: own[0].id }));
  }, [own, form.graphId]);

  const selectedGraph = useMemo(() => own.find((g: any) => g.id === form.graphId) || null, [own, form.graphId]);
  const pubView = useMemo(() => {
    if (!selectedGraph) return null;
    return {
      ...selectedGraph,
      defaultL1AgentId: selectedGraph.publishedDefaultL1AgentId ?? selectedGraph.defaultL1AgentId,
      defaultL1Name: selectedGraph.publishedDefaultL1Name ?? selectedGraph.defaultL1Name,
      sessions: selectedGraph.publishedSessions ?? selectedGraph.sessions ?? [],
    };
  }, [selectedGraph]);

  useEffect(() => {
    const gid = form.graphId || '';
    if (gid === loadedGraphIdRef.current) return;
    loadedGraphIdRef.current = gid;
    setSessionModels(buildDefaultSessionModels(selectedGraph));
  }, [form.graphId, selectedGraph]);

  const agentList = agents || [];
  const orderedSessions = useMemo(() => {
    if (!pubView) return [];
    return [...(pubView.sessions || [])].sort(sessionOrderOf(pubView, agentList));
  }, [pubView, agentList]);
  const modelOptions = useMemo(() => catalogModelOptions(catalog), [catalog]);

  const set = (k: keyof typeof form) => (e: any) => setForm(f => ({ ...f, [k]: e.target.value }));
  const goNext = () => {
    if (!form.title.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.titleField') })); return; }
    if (!form.graphId || !selectedGraph) { setError(tr('validation.requiredField', { field: tr('tasks.workflowField') })); return; }
    if (!form.description.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.descLabel') })); return; }
    setError(null);
    setStep(2);
  };
  const goPrev = () => { setError(null); setStep(1); };
  const submit = async () => {
    if (!form.title.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.titleField') })); setStep(1); return; }
    if (!form.description.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.descLabel') })); setStep(1); return; }
    const cleaned: Record<string, string> = {};
    for (const s of orderedSessions) {
      if (!s?.key || s.kind === 'human') continue;
      const m = String(sessionModels[s.key] ?? '').trim();
      if (m && !isProviderModel(m)) {
        setError(tr('tasks.wizard.invalidModel'));
        return;
      }
      cleaned[String(s.key)] = m;
    }
    setError(null);
    const r = await onCreate({
      ...form,
      title: form.title.trim(),
      module: form.module.trim(),
      cycle: form.cycle.trim(),
      sessionModels: cleaned,
    });
    if (r && r.ok === false) setError(errText(r.error, r.code));
  };
  const graphTitle = selectedGraph ? (selectedGraph.publishedVersion != null ? `${selectedGraph.name} v${selectedGraph.publishedVersion}` : selectedGraph.name) : '';
  const actions = (lbl: string, onPrimary: () => void, disabled?: boolean, left?: React.ReactNode) => (
    <div className="pl-newtask-actions">
      {left || null}
      {left ? <span className="pl-spacer" /> : null}
      <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
      <button type="button" className="pl-button primary" disabled={disabled} onClick={onPrimary}>{tr(lbl)}</button>
    </div>);

  return (
    <Modal onClose={onClose} label={tr('tasks.newTask')} wide={step === 2}>
      <div className="pl-modal-col pl-newtask-wizard">
        <h2>{tr('tasks.newTask')}</h2>
        {own.length ? (
          <div className="pl-wizard-steps" role="list" aria-label={tr('tasks.newTask')}>
            <div className={'pl-wizard-step' + (step === 1 ? ' active' : ' done')} role="listitem" aria-current={step === 1 ? 'step' : undefined}>
              <span className="num">1</span><span className="lbl">{tr('tasks.wizard.stepBasic')}</span>
            </div>
            <span className="pl-wizard-sep" aria-hidden="true" />
            <div className={'pl-wizard-step' + (step === 2 ? ' active' : '')} role="listitem" aria-current={step === 2 ? 'step' : undefined}>
              <span className="num">2</span><span className="lbl">{tr('tasks.wizard.stepModels')}</span>
            </div>
          </div>
        ) : null}
        {!own.length ? (
          <><div className="pl-newtask-note">{tr('tasks.newTaskBlocked')}</div>{actions('tasks.goWorkflows', () => onGoWorkflows())}</>
        ) : step === 1 ? (
          <>
            <Field id="pl-newtask-title" label={tr('tasks.titleRequired')}><input id="pl-newtask-title" className="pl-input" value={form.title} placeholder={tr('tasks.titlePlaceholder')} aria-required="true" onChange={set('title')} /></Field>
            <Field id="pl-newtask-graph" label={tr('tasks.workflowField')}><select id="pl-newtask-graph" className="pl-select" value={form.graphId} onChange={set('graphId')}><optgroup label={tr('workflows.srcOwn')}>{own.map((g: any) => <option key={g.id} value={g.id}>{g.publishedVersion != null ? `${g.name} v${g.publishedVersion}` : g.name}</option>)}</optgroup></select></Field>
            {/* v0.3.0 M4：优先级平铺单选（P0–P4，完整文案 + 令牌配色 + 明显选中态 + 键盘左右切换）。 */}
            <Field id="pl-newtask-priority" label={tr('tasks.priorityField')}>
              <div className="pl-pri-pick" role="radiogroup" aria-label={tr('tasks.priorityField')}
                onKeyDown={(e: any) => {
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  e.preventDefault();
                  const cur = Number(form.priority), next = (cur + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 4 : 1)) % 5;
                  setForm(f => ({ ...f, priority: String(next) }));
                  e.currentTarget.querySelector(`[data-pri="${next}"]`)?.focus();
                }}>
                {[0, 1, 2, 3, 4].map(pr => (
                  <button key={pr} type="button" role="radio" aria-checked={form.priority === String(pr)} data-pri={pr} tabIndex={form.priority === String(pr) ? 0 : -1}
                    className={'pl-pri-pick-opt pl-pri p' + pr} onClick={() => setForm(f => ({ ...f, priority: String(pr) }))}>{priorityLabel(pr)}</button>))}
              </div></Field>
            <Field id="pl-newtask-module" label={tr('tasks.detail.moduleLabel')}><input id="pl-newtask-module" className="pl-input" maxLength={100} value={form.module} onChange={set('module')} /></Field>
            <Field id="pl-newtask-cycle" label={tr('tasks.cycleField')}><input id="pl-newtask-cycle" className="pl-input" value={form.cycle} placeholder={tr('tasks.cyclePlaceholder')} onChange={set('cycle')} /></Field>
            <Field id="pl-newtask-desc" label={tr('tasks.descField')}><textarea id="pl-newtask-desc" className="pl-textarea" value={form.description} placeholder={tr('tasks.descPlaceholder')} aria-required="true" onChange={set('description')} /></Field>
            {error ? <div className="pl-error" style={{ marginBottom: 10 }}>{error}</div> : null}
            {actions('tasks.wizard.next', goNext, busy)}
          </>
        ) : (
          <>
            <div className="pl-modal-body pl-newtask-models-body">
              <div className="pl-newtask-wf-bar">
                <span className="wf">{graphTitle}</span>
                <span className="hint">{tr('tasks.wizard.modelsDesc')}</span>
              </div>
              {orderedSessions.length ? (
                <div className="pl-newtask-models-list" role="list" aria-label={tr('tasks.wizard.stepModels')}>
                  <div className="pl-newtask-models-head" role="presentation">
                    <span>{tr('workflows.sessionColSession')}</span>
                    <span>{tr('workflows.sessionColAgent')}</span>
                    <span>{tr('workflows.sessionColModel')}</span>
                  </div>
                  {orderedSessions.map((s: any) => {
                    const fixed = s.kind === 'l1_owner' || s.key === 'l1';
                    const isHuman = s.kind === 'human';
                    const agent = displayAgentForSession(s, pubView, agentList);
                    return (
                      <div key={s.key} className="pl-newtask-models-row" role="listitem" data-wizard-session={s.key}>
                        <div className="pl-newtask-models-name" title={sessionLabelOf(s)}>{sessionLabelOf(s)}</div>
                        <div className="pl-newtask-models-agent">
                          <SessionAgentInline agent={agent} size={18} badge={fixed ? <span className="pl-badge L1">L1</span> : null} />
                        </div>
                        <div className="pl-newtask-models-picker">
                          <SessionModelPicker value={sessionModels[s.key] ?? ''} options={modelOptions} disabled={isHuman}
                            ariaLabel={`${sessionLabelOf(s)} ${tr('workflows.sessionColModel')}`}
                            onChange={(m: string) => { setError(null); setSessionModels(prev => ({ ...prev, [s.key]: m })); }} />
                        </div>
                      </div>);
                  })}
                </div>
              ) : (
                <div className="pl-newtask-note">{tr('tasks.wizard.emptySessions')}</div>
              )}
            </div>
            {error ? <div className="pl-error" style={{ marginTop: 10 }}>{error}</div> : null}
            {actions('common.create', submit, busy, <button type="button" className="pl-button" disabled={busy} onClick={goPrev}>{tr('tasks.wizard.prev')}</button>)}
          </>
        )}
      </div>
    </Modal>);
}
