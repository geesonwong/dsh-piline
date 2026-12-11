import React, { useState, useMemo } from 'react';
import { tr, errText } from '../../i18n';
import { agentKeyOf, avatarBg, isShared, MACARON_COLORS, macaronFor, modelsOf, randomSeed, usageOf } from '../../lib/format';
import { skillAction } from '../../store/api';
import { latestWorkspaceSessionId } from '../../store/piline-store';
import { BackIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';
import { ConfirmButton } from '../../components/Modal';
import { AssetFields } from '../../components/AssetFields';
import { PromptField } from '../../components/PromptEditor';
import { SkillConfigDialog } from '../../components/SkillConfigDialog';
import { parseOwnedSkills } from '../../../shared/owned-skills';

export function AgentProfile({ agent, isNew, scope, graphs, act, busy, catalog, onClose, onCopy, initialKind, sessionId }: any) {
  const shared = scope !== 'global' && agent && isShared(agent.id), readOnly = Boolean(shared); const [f, setF] = useState(() => {
    const displayName = agent?.displayName || agent?.name || '', avatarSeed = agent?.avatarSeed || agent?.name || '';
    return {displayName, role: agent?.role || '', kind: agent?.kind || initialKind || 'agent', models: modelsOf(agent), basePrompt: agent?.basePrompt || '', avatarSeed,
      avatarColor: avatarBg({ avatarColor: agent?.avatarColor, avatarSeed: avatarSeed || displayName }), skills: Array.isArray(agent?.skills) ? [...agent.skills] : [], ownedSkills: parseOwnedSkills(agent?.ownedSkills),
    }; });
  const human = f.kind === 'human'; const [skillDialog, setSkillDialog] = useState(false), [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false), [leave, setLeave] = useState(false); const usage = useMemo(() => agent ? usageOf(agent.id, graphs) : [], [agent, graphs]);
  const set = (k: string, v: any) => { setF(p => ({ ...p, [k]: v })); setDirty(true); };
  const shuffleAvatar = () => { setF(p => ({ ...p, avatarSeed: randomSeed(), avatarColor: MACARON_COLORS[Math.floor(Math.random() * MACARON_COLORS.length)] })); setDirty(true); };

  const save = async () => {if (readOnly) return;
    if (!String(f.displayName).trim()) { setError(tr('agents.nameEmpty')); return; }
    const payload: any = {name: agent?.name || agentKeyOf(f.displayName), displayName: f.displayName.trim(), role: f.role, models: human ? [] : f.models, basePrompt: f.basePrompt,
      avatarSeed: f.avatarSeed || agentKeyOf(f.displayName), avatarColor: f.avatarColor || macaronFor(f.avatarSeed || f.displayName), ...(!human ? { skills: f.skills, ownedSkills: f.ownedSkills } : {}),
      ...(isNew ? { kind: human ? 'human' : 'agent' } : { agentId: agent.agentId || agent.id }), };
    const r = await act(isNew ? 'agent.create' : 'agent.save', payload, tr(isNew ? 'toast.agentCreated' : 'toast.agentSaved'));
    if (r.ok) { setDirty(false); onClose(); } else setError(errText(r.error, r.code)); };

  const remove = async () => {if (readOnly || !agent) return; const r = await act('agent.delete', { agentId: agent.agentId || agent.id, confirm: true }, tr('toast.agentDeleted'));
    if (r.ok) onClose(); else setError(errText(r.error, r.code)); };

  const title = isNew ? tr(human ? 'agents.newHuman' : 'agents.newAgent') : (f.displayName || 'Agent'); const source = tr(shared || scope === 'global' ? 'workflows.srcGlobal' : 'workflows.srcOwn');
  const canDelete = !isNew && !readOnly && scope === 'workspace', canCopy = (readOnly || scope === 'global') && !human; const noSession = scope === 'global' && !latestWorkspaceSessionId(), ws = scope === 'workspace';

  return (<div className="pl-agent-detail">
      <div className="pl-agent-detail-head">
        <button className="pl-button pl-icon-btn" onClick={() => dirty ? setLeave(true) : onClose()} aria-label={tr('nav.backAgents')} title={tr('nav.backAgents')}><BackIcon /></button>
        <div className="title"><span className="txt">{title}</span>{human ? <span className="pl-badge human">{tr('agents.kindHuman')}</span> : <span className="pl-badge agent">Agent</span>}<span className="pl-badge shared">{source}</span></div>
        <div className="pl-spacer" />
        {canCopy ? <button className="pl-button" disabled={busy || noSession} title={tr(noSession ? 'workflows.templateNeedWorkspace' : 'workflows.copyToWorkspace')} onClick={() => onCopy?.(agent)}>{tr('workflows.copyToWorkspace')}</button> : null}
        {canDelete ? <ConfirmButton label={tr('common.delete')} confirmLabel={tr('agents.deleteConfirm')} className="pl-button danger" armedClassName="" resetMs={3000} disabled={busy || usage.length > 0} title={usage.length ? tr('agents.deleteBlocked', { n: usage.length }) : tr('agents.softDeleteHint')} onConfirm={remove} /> : null}
        {!readOnly ? <button className="pl-button primary" disabled={busy} onClick={save}>{tr(isNew ? 'common.create' : 'common.save')}</button> : null}
      </div>
      {leave ? (<div className="pl-agent-leave">
          <span>{tr('agents.unsavedBadge')}</span><span className="spacer" />
          <button className="pl-mini" onClick={() => { setLeave(false); save(); }}>{tr('common.saveLeave')}</button>
          <button className="pl-mini" onClick={onClose}>{tr('workflows.editor.discard')}</button>
          <button className="pl-mini" onClick={() => setLeave(false)}>{tr('common.cancel')}</button>
        </div>) : null}
      <div className="pl-agent-detail-grid">
        <div className="pl-agent-block">
          <div className="pl-agent-identity">
            <Avatar agent={{ ...agent, ...f, avatarSeed: f.avatarSeed, avatarColor: f.avatarColor }} size="big" />
            <div className="who"><div className="n">{f.displayName || tr('common.unnamed')}</div><div className="s">{human ? tr('agents.humanGateBadge') : (f.role || tr('agents.noRole'))}</div></div>
            {readOnly ? null : <button className="pl-mini" onClick={shuffleAvatar}>{tr('common.shuffle')}</button>}
          </div>
          <div className="pl-agent-form">
            <div className="field"><label>{tr('agents.nameField')}</label><input value={f.displayName} disabled={readOnly} placeholder={tr('agents.namePlaceholder')} onChange={e => set('displayName', e.target.value)} /></div>
            <div className="field"><label>{tr('agents.roleField')}</label><input value={f.role} disabled={readOnly} placeholder={tr('agents.rolePlaceholder')} onChange={e => set('role', e.target.value)} /></div>
            {human ? null : (<>
                <AssetFields models={f.models} skills={f.skills} ownedSkills={f.ownedSkills} catalog={catalog} readOnly={readOnly} busy={busy} emptyModelsText={tr('empty.models')} emptySkillsText={tr('empty.skills')} modelPlaceholder={tr('agents.modelPlaceholder')} skillsLabel={tr('agents.skillField')} onChangeModels={(models: string[]) => set('models', models)} onChangeSkills={(skills: string[]) => set('skills', skills)} onOpenSkillConfig={() => setSkillDialog(true)} onError={setError} />
                <div className="field"><label>{tr('agents.promptField')}</label><PromptField value={f.basePrompt} onChange={(v: string) => set('basePrompt', v)} disabled={readOnly} height={180} ariaLabel={tr('agents.promptField')} /></div>
              </>)}
          </div>
        </div>
        <div className="pl-agent-block">
          <h4>{tr('agents.usedByTitle')}</h4><p className="pl-agent-hint">{tr('agents.usedByHint')}</p>
          {usage.length ? usage.map((u: any, i: number) => <div className="pl-agent-usage-row" key={i}><span className="u"><strong>{u.graph}</strong><span className="pl-muted"> / </span>{u.node}</span></div>) : <div className="pl-agent-note">{tr('empty.usedBy')}</div>}
          <h4 style={{ marginTop: 14 }}>{tr('agents.semanticsTitle')}</h4>
          <div className="pl-agent-note">{tr(human ? 'agents.humanSemantics' : 'agents.agentSemantics')}</div>
          {error ? <div className="pl-error" style={{ marginTop: 12 }}>{error}</div> : null}
        </div>
      </div>
      {skillDialog ? (<SkillConfigDialog
          scope={scope} skills={f.skills} ownedSkills={f.ownedSkills} catalog={catalog} ownerRef={ws && agent ? { kind: 'agent', name: agent.name } : null}
          getWorkspaceSkill={ws ? (name: string) => skillAction('workspace', 'skill.get', { name }, sessionId) : null}
          saveWorkspaceSkill={ws ? (payload: any) => skillAction('workspace', 'skill.save', payload, sessionId) : null}
          deleteWorkspaceSkill={ws && agent ? (name: string) => skillAction('workspace', 'skill.delete', { name, owner: { kind: 'agent', name: agent.name } }, sessionId) : null}
          onApply={(r: any) => { setF(prev => ({ ...prev, skills: r.skills, ownedSkills: r.ownedSkills })); setDirty(true); }} onClose={() => setSkillDialog(false)}/>) : null}
    </div>); }
