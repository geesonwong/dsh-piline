import React, { useEffect, useMemo, useState } from 'react';
import { tr, errText } from '../../i18n';
import { catalogModelOptions, priorityLabel } from '../../lib/format';
import { fetchCatalog } from '../../store/api';
import { Modal } from '../../components/Modal';
import { Field } from '../../components/FormKit';
import { SessionGridRow, displayAgentForSession } from '../workflows/SessionManageModal';
import { isProviderModel } from '../../../shared/wf-validate';
import type { UiRow } from '../../lib/types';

/* T025 跟进：任务信息编辑弹框——标题/优先级/版本/描述之外的会话默认模型。
   会话实例已生成运行时 DSH 会话（sessionId 非空）时模型已固定，不再提供可编辑字段；
   还没创建的会话仍可在 task.update 里改 agent_sessions.model，启动/派发时生效。 */
export function TaskEditDialog({ heading, task, instances, agents, sessionId, busy, onClose, onSubmit }: UiRow) {
  const [form, setForm] = useState(() => ({
    title: task.title || '', priority: task.priority == null || task.priority === '' ? '' : String(task.priority),
    cycle: task.cycle || '', description: task.description || '',
  }));
  const [catalog, setCatalog] = useState<{ providers: UiRow[]; skills: UiRow[] }>({ providers: [], skills: [] });
  const [models, setModels] = useState<Record<string, string> | null>(null), [error, setError] = useState<string | null>(null);
  useEffect(() => { let alive = true; fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {}); return () => { alive = false; }; }, [sessionId]);
  const modelOptions = useMemo(() => catalogModelOptions(catalog), [catalog]);
  const rows = useMemo(() => {
    const map = new Map<string, UiRow>();
    for (const i of (instances || [])) {
      if (i.taskId !== task.id || !i.sessionKey || map.has(String(i.sessionKey))) continue;
      map.set(String(i.sessionKey), {
        key: String(i.sessionKey), name: String(i.sessionName || i.sessionKey), kind: i.kind === 'L1' ? 'l1_owner' : 'agent',
        agentId: i.agentId || null, model: String(i.model || ''), locked: Boolean(i.sessionId),
      });
    }
    return [...map.values()].sort((a: UiRow, b: UiRow) => (a.kind === 'l1_owner' ? 0 : 1) - (b.kind === 'l1_owner' ? 0 : 1) || a.name.localeCompare(b.name));
  }, [instances, task.id]);
  const initial = useMemo(() => Object.fromEntries(rows.map((r: UiRow) => [r.key, r.model])), [rows]);
  const current = models ?? initial;
  const agentList = agents || [];
  const draft = useMemo(() => ({ defaultL1AgentId: task.l1AgentId || null, sessions: rows }), [task.l1AgentId, rows]);
  const setField = (k: string) => (e: React.ChangeEvent<any>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async () => {
    if (!String(form.title || '').trim()) { setError(tr('validation.requiredField', { field: tr('tasks.titleField') })); return; }
    const out: Record<string, string> = {};
    for (const r of rows) {
      if (r.locked) continue;
      const m = String(current[r.key] ?? '').trim();
      if (m && !isProviderModel(m)) { setError(tr('tasks.wizard.invalidModel')); return; }
      out[r.key] = m;
    }
    setError(null);
    const res = await onSubmit({ ...form, sessionModels: out });
    if (res && res.ok === false) setError(errText(res.error, res.code));
  };
  return (<Modal onClose={onClose} label={heading} wide>
    <div className="pl-modal-col pl-newtask-wizard">
      <h2>{heading}</h2>
      <Field id="pl-edit-title" label={tr('tasks.titleField')}><input id="pl-edit-title" className="pl-input" value={form.title} onChange={setField('title')} /></Field>
      <Field id="pl-edit-priority" label={tr('tasks.priorityField')}><select id="pl-edit-priority" className="pl-select" value={form.priority} onChange={setField('priority')}>
        <option value="">{tr('tasks.notSet')}</option>{[0, 1, 2, 3, 4].map(p => <option key={p} value={String(p)}>{priorityLabel(p)}</option>)}</select></Field>
      <Field id="pl-edit-cycle" label={tr('tasks.cycleField')}><input id="pl-edit-cycle" className="pl-input" value={form.cycle} onChange={setField('cycle')} /></Field>
      <Field id="pl-edit-desc" label={tr('tasks.descLabel')}><textarea id="pl-edit-desc" className="pl-textarea" value={form.description} onChange={setField('description')} /></Field>
      <div className="pl-newtask-models-body">
        <div className="pl-newtask-wf-bar"><span className="wf">{tr('tasks.wizard.stepModels')}</span><span className="hint">{tr('tasks.editModelsDesc')}</span></div>
        {rows.length ? (
          <div className="pl-newtask-models-list" role="list" aria-label={tr('tasks.wizard.stepModels')}>
            <div className="pl-newtask-models-head" role="presentation"><span>{tr('workflows.sessionColSession')}</span><span>{tr('workflows.sessionColAgent')}</span><span>{tr('workflows.sessionColModel')}</span></div>
            {rows.map((r: UiRow) => (
              <SessionGridRow key={r.key} variant="wizard" session={r} agent={displayAgentForSession(r, draft, agentList)} fixed={r.kind === 'l1_owner'} human={false}
                label={r.name} model={current[r.key] ?? ''} options={modelOptions} locked={r.locked}
                onModelChange={(m: string) => { setError(null); setModels(prev => ({ ...(prev ?? initial), [r.key]: m })); }} />))}
          </div>) : <div className="pl-newtask-note">{tr('tasks.wizard.emptySessions')}</div>}
      </div>
      {error ? <div className="pl-error" style={{ marginBottom: 10 }}>{error}</div> : null}
      <div className="pl-edit-actions"><span className="pl-spacer" />
        <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
        <button type="button" className="pl-button primary" disabled={busy} onClick={submit}>{tr('common.save')}</button>
      </div>
    </div></Modal>);
}
