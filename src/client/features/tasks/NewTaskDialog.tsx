import React, { useState } from 'react';
import { tr, errText } from '../../i18n';
import { priorityLabel } from '../../lib/format';
import { Modal } from '../../components/Modal';
import { Field } from '../../components/FormPrimitives';

/* New task creation dialog (§6.7): workspace-owned published workflows only. */
export function NewTaskDialog({ published, busy, onClose, onCreate, onGoWorkflows }: any) {
  const own = (published || []).filter((g: any) => !String(g?.id || '').startsWith('shared:'));
  const [form, setForm] = useState({ graphId: own[0]?.id || '', title: '', priority: '2', module: '', cycle: '', description: '' });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: any) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.title.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.titleField') })); return; }
    if (!form.description.trim()) { setError(tr('validation.requiredField', { field: tr('tasks.descLabel') })); return; }
    const r = await onCreate({ ...form, title: form.title.trim(), module: form.module.trim(), cycle: form.cycle.trim() });
    if (r && r.ok === false) setError(errText(r.error, r.code)); };
  const actions = (primaryLabel: string, onPrimary: () => void, disabled?: boolean) => (<div className="pl-newtask-actions">
      <button className="pl-button" onClick={onClose}>{tr('common.cancel')}</button><button className="pl-button primary" disabled={disabled} onClick={onPrimary}>{tr(primaryLabel)}</button></div>);

  return (<Modal onClose={onClose} label={tr('tasks.newTask')}><h2>{tr('tasks.newTask')}</h2>
      {!own.length ? (<><div className="pl-newtask-note">{tr('tasks.newTaskBlocked')}</div>{actions('tasks.goWorkflows', () => onGoWorkflows())}</>
      ) : (<><Field id="pl-newtask-graph" label={tr('tasks.workflowField')}><select id="pl-newtask-graph" className="pl-select" value={form.graphId} onChange={set('graphId')}>
              <optgroup label={tr('workflows.srcOwn')}>{own.map((g: any) => <option key={g.id} value={g.id}>{g.version ? `${g.name} v${g.version}` : g.name}</option>)}</optgroup>
            </select></Field><Field id="pl-newtask-title" label={tr('tasks.titleRequired')}>
            <input id="pl-newtask-title" className="pl-input" value={form.title} placeholder={tr('tasks.titlePlaceholder')} aria-required="true" onChange={set('title')} /></Field>
          <Field id="pl-newtask-priority" label={tr('tasks.priorityField')}><select id="pl-newtask-priority" className="pl-select" value={form.priority} onChange={set('priority')}>
              {[0, 1, 2, 3, 4].map(pr => <option key={pr} value={String(pr)}>{priorityLabel(pr)}</option>)}</select></Field><Field id="pl-newtask-module" label={tr('tasks.detail.moduleLabel')}>
            <input id="pl-newtask-module" className="pl-input" maxLength={100} value={form.module} onChange={set('module')} /></Field><Field id="pl-newtask-cycle" label={tr('tasks.cycleField')}>
            <input id="pl-newtask-cycle" className="pl-input" value={form.cycle} placeholder={tr('tasks.cyclePlaceholder')} onChange={set('cycle')} /></Field>
          <Field id="pl-newtask-desc" label={tr('tasks.descField')}>
            <textarea id="pl-newtask-desc" className="pl-textarea" value={form.description} placeholder={tr('tasks.descPlaceholder')} aria-required="true" onChange={set('description')} /></Field>
          {error ? <div className="pl-error" style={{ marginBottom: 10 }}>{error}</div> : null}{actions('common.create', submit, busy)}</>)}</Modal>); }
