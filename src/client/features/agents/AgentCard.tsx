import React from 'react';
import { tr } from '../../i18n';
import { isShared, modelsOf, pressable } from '../../lib/format';
import { latestWorkspaceSessionId } from '../../store/piline-store';
import { Avatar } from '../../components/Avatar';
import { modelDisplayName } from '../../components/AssetFields';
import { pluralText } from '../../../shared/ui-format';

export function AgentCard({ agent, scope, usage, onOpen, onCopy, busy, catalog }: any) {const human = agent.kind === 'human', models = modelsOf(agent);
  const shared = scope !== 'global' && isShared(agent.id), globalScope = shared || scope === 'global'; const source = tr(globalScope ? 'workflows.srcGlobal' : 'workflows.srcOwn');
  const canCopy = scope === 'global' ? !human : shared, noSession = scope === 'global' && !latestWorkspaceSessionId();
  const labelOf = (v: string) => { const raw = modelDisplayName(v, catalog); return raw.replace(/^[^\p{L}\p{N}]+/u, '') || raw; };

  return (<div className={'pl-agent-card' + (globalScope ? ' shared' : '')} title={`${agent.displayName || agent.name} · ${source} · ${agent.id}`} {...pressable(onOpen, { 'aria-label': tr('agents.openChat', { name: agent.displayName || agent.name }) })}>
      <div className="av"><Avatar agent={agent} size={40} /></div>
      <div className="idn">
        <div className="name"><span className="txt">{agent.displayName || agent.name}</span>{human ? <span className="pl-badge human badge">{tr('agents.kindHuman')}</span> : null}</div>
        <div className="role" title={agent.role || ''}>{agent.role || ''}</div>
      </div>
      <div className="facts">
        {human ? null : (models.length ? <span className="pill model" title={models.map(labelOf).join('\n')}>{labelOf(models[0])}{models.length > 1 ? ` +${models.length - 1}` : ''}</span>
          : <span className="nomodel" title={tr('agents.noModel')}>{tr('agents.noModel')}</span>)}
        {human ? null : <span className="pill">{pluralText((agent.skills || []).length, tr('plural.skillOne'), tr('plural.skill'))}</span>}
        <span className="pill" title={tr('agents.usedByHint')}>{pluralText(usage, tr('plural.usedByOne'), tr('plural.usedBy'))}</span>
        {canCopy ? <button className="pl-mini copy" disabled={busy || noSession} title={tr(noSession ? 'workflows.templateNeedWorkspace' : 'workflows.copyToWorkspace')} onClick={e => { e.stopPropagation(); onCopy?.(agent); }}>{tr('workflows.copyToWorkspace')}</button> : null}
      </div>
    </div>); }
