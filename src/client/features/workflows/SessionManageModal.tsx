import React, { useState, useEffect, useMemo } from 'react';
import { tr } from '../../i18n';
import { catalogModelOptions, formatModelOption } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import { SearchableCombo } from '../../components/FormKit';
import type { ComboOption } from '../../components/FormKit';
import { l1OwnerOf, resolveSessionAgent } from '../../lib/text-utils';
import { isProviderModel } from '../../../shared/wf-validate';
import type { UiRow } from '../../lib/types';

type AgentLike = Record<string, any>; type SessionLike = Record<string, any>;

export const sessionLabelOf = (s: SessionLike) => String(s?.name || s?.key || '');

/** 统一解析每个会话行要展示的 Agent 对象（头像 + Agent Name + Agent ID）。 */
export function displayAgentForSession(s: SessionLike, draft: UiRow, agents: AgentLike[]) {
  const resolved = resolveSessionAgent(s, draft, agents); if (resolved) return resolved;
  if (s?.kind === 'l1_owner' || s?.key === 'l1') {
    const l1 = l1OwnerOf(draft, agents), id = String(draft?.defaultL1AgentId || 'l1');
    return { id, name: id, displayName: l1.name || id, kind: 'agent', avatarSeed: id, avatarColor: '#475569' };
  }
  if (s?.kind === 'human') {
    const dn = String(s?.agentName || '').trim() || 'Boss';
    return { id: 'human', name: 'human', displayName: dn, kind: 'human', avatarSeed: 'g4t7w2h6', avatarColor: '#475569' };
  }
  const fallbackId = String(s?.agentId || s?.key || '');
  return { id: fallbackId, name: fallbackId, displayName: String(s?.agentName || fallbackId), kind: 'agent', avatarSeed: fallbackId || 'agent', avatarColor: '#475569' };
}

export function sessionOrderOf(draft: UiRow, agents: AgentLike[]) {
  const rank = (x: SessionLike) => x.kind === 'l1_owner' ? 0 : x.kind === 'human' ? 1 : 2;
  return (a: SessionLike, b: SessionLike) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.kind === 'agent' && b.kind === 'agent') {
      const aa = displayAgentForSession(a, draft, agents), ba = displayAgentForSession(b, draft, agents);
      const an = String(aa?.displayName || aa?.name || ''), bn = String(ba?.displayName || ba?.name || '');
      if (an !== bn) return an.localeCompare(bn);
    }
    return String(a.key).localeCompare(String(b.key)); };
}

/** 统一会话行 Agent 展示：头像 + Agent Name + Agent ID。 */
export function SessionAgentInline({ agent, size = 16, badge }: { agent: AgentLike; size?: number; badge?: UiRow }) {
  const dn = agent ? (agent.displayName || agent.name || '') : '', slug = agent?.name || '';
  return (
    <div className="pl-session-agent" title={slug ? `${dn} (${slug})` : dn}>
      <Avatar agent={agent} size={size} />
      <span className="nm">{dn}</span>
      {slug ? <span className="pl-mono slug">{slug}</span> : null}
      {badge || null}
    </div>);
}

/** 会话改名输入框：左对齐、透明底、仅 hover/focus 显示边框。 */
export function SessionName({ name, editable, onCommit }: { name: string; editable?: boolean; onCommit: (next: string) => void }) {
  const [editing, setEditing] = useState(false), [val, setVal] = useState(name); useEffect(() => { setVal(name); }, [name]);
  if (!editable) return <span className="pl-session-name fixed">{name}</span>;
  if (!editing) return <button type="button" className="pl-session-name" title={name} onClick={() => { setVal(name); setEditing(true); }}>{name}</button>;
  return (
    <input className="pl-session-name-input" value={val} autoFocus aria-label={name}
      onChange={e => setVal(e.target.value)}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); onCommit(val.trim() || name); setEditing(false); }
        if (e.key === 'Escape') { e.stopPropagation(); setVal(name); setEditing(false); }
      }}
      onBlur={() => { onCommit(val.trim() || name); setEditing(false); }} />);
}

/** 会话默认模型单选可搜索下拉：自动向上避障由 SearchableCombo 统一承担。 */
export function SessionModelPicker({ value, options, disabled, onChange, ariaLabel }: {
  value: string; options: Array<{ value: string; label: string; group?: string; sub?: string; keywords?: string }>;
  disabled?: boolean; onChange: (model: string) => void; ariaLabel?: string;
}) {
  const currentVal = String(value || '').trim(), inheritText = tr('workflows.sessionModelInherit');
  return (
    <SearchableCombo value={value} options={options} onSelect={onChange} formatValue={formatModelOption}
      placeholder={currentVal ? formatModelOption(currentVal) : inheritText}
      ariaLabel={ariaLabel || tr('workflows.sessionColModel')} disabled={disabled}
      invalid={Boolean(currentVal) && !isProviderModel(currentVal)} errorText={tr('workflows.sessionModelInvalid')}
      inheritLabel={inheritText} clearLabel={tr('workflows.sessionModelClear')} />);
}

/** 会话表行（管理会话弹框与新建任务向导共用）。 */
export function SessionGridRow({ variant, session, agent, fixed, human, label, model, options, onModelChange, onRename, onRemove, used, locked }: {
  variant: 'manage' | 'wizard'; session: SessionLike; agent: AgentLike; fixed: boolean; human: boolean; label: string;
  model: string; options: ComboOption[]; onModelChange: (m: string) => void; onRename?: (name: string) => void; onRemove?: () => void; used?: number;
  locked?: boolean;
}) {
  const manage = variant === 'manage', p = manage ? 'pl-session-modal' : 'pl-newtask-models';
  const attrs = manage ? { 'data-session-manage': session.key } : { 'data-wizard-session': session.key };
  return (
    <div className={p + '-row'} role="listitem" {...attrs}>
      <div className={manage ? 'pl-session-modal-name' : 'pl-newtask-models-name'} title={label}>
        {manage ? <SessionName name={label} editable onCommit={(v: string) => onRename?.(v)} /> : label}
        {locked ? <span className="pl-badge pl-session-locked-badge" data-testid="session-model-created" title={tr('tasks.editSessionLockedHint')}>{tr('tasks.editSessionCreated')}</span> : null}
      </div>
      <div className={p + '-agent'}><SessionAgentInline agent={agent} size={18} badge={fixed ? <span className="pl-badge L1">L1</span> : null} /></div>
      <div className={p + (manage ? '-model' : '-picker')}>
        {locked
          ? <span className="pl-session-model-fixed" data-testid="session-model-fixed" title={tr('tasks.editSessionLockedHint')}>{model ? formatModelOption(model) : tr('workflows.sessionModelInherit')}</span>
          : <SessionModelPicker value={model} options={options} disabled={human} ariaLabel={`${label} ${tr('workflows.sessionColModel')}`} onChange={onModelChange} />}
      </div>
      {manage ? (
        <div className="pl-session-modal-actions">
          <span className="pl-session-used">{tr('workflows.sessionUsedBy', { n: used || 0 })}</span>
          <button type="button" className="pl-mini danger" disabled={fixed || (used || 0) > 0}
            title={fixed ? tr('workflows.sessionL1Fixed') : ((used || 0) > 0 ? tr('workflows.sessionDeleteBlocked', { n: used }) : tr('common.delete'))}
            onClick={onRemove} aria-label={tr('common.delete')}>{tr('common.delete')}</button>
        </div>) : null}
    </div>);
}

/** 「管理会话」弹框：改会话名 + 删除会话（被引用/L1 保护）+ 配置单选默认模型。 */
export function SessionManageModal({ draft, agents, catalog, renameSession, removeSession, setSessionModel, onClose }: {
  draft: UiRow; agents: AgentLike[]; catalog: UiRow;
  renameSession: (key: string, name: string) => void; removeSession: (key: string) => void;
  setSessionModel: (key: string, model: string) => void; onClose: () => void;
}) {
  const list = agents || [], sessions = draft?.sessions || []; const order = useMemo(() => sessionOrderOf(draft, list), [draft, list]);
  const modelOptions = useMemo(() => catalogModelOptions(catalog), [catalog]);
  const usageOf = (key: string) => (draft?.nodes || []).filter((n: UiRow) => n.sessionKey === key).length;
  const cols = ['workflows.sessionColSession', 'workflows.sessionColAgent', 'workflows.sessionColModel', 'workflows.sessionColActions'];
  return (
    <Modal onClose={onClose} label={tr('workflows.manageSessionsTitle')} scope wide>
      <div className="pl-modal-col pl-session-modal">
        <h2>{tr('workflows.manageSessionsTitle')}</h2>
        <div className="pl-modal-body pl-session-modal-body">
          <p className="pl-ws-desc" style={{ marginTop: 0 }}>{tr('workflows.manageSessionsDesc')}</p>
          <div className="pl-session-modal-list" role="list" aria-label={tr('workflows.manageSessionsTitle')}>
            <div className="pl-session-modal-head" role="presentation">{cols.map(k => <span key={k}>{tr(k)}</span>)}</div>
            {[...sessions].sort(order).map((s: SessionLike) => {
              const used = usageOf(s.key), fixed = s.kind === 'l1_owner' || s.key === 'l1';
              return (
                <SessionGridRow key={s.key} variant="manage" session={s} agent={displayAgentForSession(s, draft, list)}
                  fixed={fixed} human={s.kind === 'human'} label={sessionLabelOf(s)} model={s.model || ''} options={modelOptions}
                  onModelChange={(m: string) => setSessionModel(s.key, m)} onRename={(v: string) => renameSession(s.key, v)}
                  onRemove={() => removeSession(s.key)} used={used} />);
            })}
          </div>
        </div>
        <div className="pl-modal-actions"><button type="button" className="pl-button primary" onClick={onClose}>{tr('common.close')}</button></div>
      </div>
    </Modal>);
}
