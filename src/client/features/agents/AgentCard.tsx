import React from 'react';
import { tr } from '../../i18n';
import { isShared, pressable } from '../../lib/format';
import { latestWorkspaceSessionId } from '../../store/piline-store';
import { Avatar } from '../../components/Avatar';
import { pluralText } from '../../../shared/ui-format';
import { AgentChatControls, AgentRecentChats } from './AgentChat';

export function AgentCard({ agent, scope, usage, onOpen, onCopy, busy, catalog, chats, models, ctx, chatSessionId }: any) {
  const human = agent.kind === 'human', shared = scope !== 'global' && isShared(agent.id), globalScope = shared || scope === 'global';
  const source = tr(globalScope ? 'workflows.srcGlobal' : 'workflows.srcOwn'), canCopy = scope === 'global' ? !human : shared, noSession = scope === 'global' && !latestWorkspaceSessionId();
  return (<div className={'pl-agent-card' + (globalScope ? ' shared' : '')} title={`${agent.displayName || agent.name} · ${source} · ${agent.id}`} {...pressable(onOpen, { 'aria-label': tr('agents.openChat', { name: agent.displayName || agent.name }) })}>
    <div className="av"><Avatar agent={agent} size={40} /></div>
    <div className="idn"><div className="name"><span className="txt">{agent.displayName || agent.name}</span>{human ? <span className="pl-badge human badge">{tr('agents.kindHuman')}</span> : null}</div><div className="role" title={agent.name}>{agent.name}</div></div>
    <div className="facts">
      {/* 模型入口已关闭（2026-12-12）：卡片不再展示模型标签，也不再提示「未设置模型」。 */}
      {human ? null : <span className="pill">{pluralText((agent.skills || []).length, tr('plural.skillOne'), tr('plural.skill'))}</span>}
      <span className="pill" title={tr('agents.usedByHint')}>{pluralText(usage, tr('plural.usedByOne'), tr('plural.usedBy'))}</span>
      {canCopy ? <button className="pl-mini copy" disabled={busy || noSession} title={tr(noSession ? 'workflows.templateNeedWorkspace' : 'workflows.copyToWorkspace')} onClick={e => { e.stopPropagation(); onCopy?.(agent); }}>{tr('workflows.copyToWorkspace')}</button> : null}
      {/* v29 直接对话：AI Agent 卡片的「最近对话」＋「对话」按钮与模型下拉；真人不显示。 */}</div>
    <AgentRecentChats agent={agent} scope={scope} chats={chats} ctx={ctx} limit={3} />
    <AgentChatControls agent={agent} scope={scope} sessionId={chatSessionId} models={models} catalog={catalog} ctx={ctx} busy={busy} /></div>);
}
