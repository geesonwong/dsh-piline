import React, { useState } from 'react';
import { tr, errText } from '../../i18n';
import { priorityLabel } from '../../lib/format';
import { Modal } from '../../components/Modal';
import { Field } from '../../components/FormPrimitives';

export function NewTaskDialog({ published, busy, onClose, onCreate, onGoWorkflows }: any) {
  const own = (published || []).filter((g: any) => !String(g?.id || '').startsWith('shared:'));
  const [form, setForm] = useState({ graphId: own[0]?.id || '', title: '', priority: '2', module: '', cycle: '', description: '' });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: any) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async () => {
    if (!form.title.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.titleField') })); return; }
    if (!form.description.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.descLabel') })); return; }
    const r = await onCreate({ ...form, title: form.title.trim(), module: form.module.trim(), cycle: form.cycle.trim() });
    if (r && r.ok === false) setError(errText(r.error, r.code));
  };
  const actions = (lbl: string, onPrimary: () => void, disabled?: boolean) => <div className="pl-newtask-actions"><button className="pl-button" onClick={onClose}>{tr('common.cancel')}</button><button className="pl-button primary" disabled={disabled} onClick={onPrimary}>{tr(lbl)}</button></div>;
  return (<Modal onClose={onClose} label={tr('tasks.newTask')}><h2>{tr('tasks.newTask')}</h2>
    {!own.length ? <><div className="pl-newtask-note">{tr('tasks.newTaskBlocked')}</div>{actions('tasks.goWorkflows', () => onGoWorkflows())}</> : (<>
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
      {error ? <div className="pl-error" style={{ marginBottom: 10 }}>{error}</div> : null}{actions('common.create', submit, busy)}</>)}</Modal>);
}
