/* Agent 直接对话（v0.4.0）界面：卡片 / 详情页的「对话」按钮 + 模型下拉，以及「最近对话」。
   点「对话」→ agent.chat.start 建一个不挂任务的顶层会话 → 切到该会话并打开 PiLine 侧栏。 */
import React, { useMemo, useState } from 'react';
import { tr, errText } from '../../i18n';
import { catalogModelOptions, modelDisplayLabel, relativeTime } from '../../lib/format';
import { postAction } from '../../store/api';
import { openAgentSession } from '../../bridge/resource';
import { SESSION_STATUSES, SESSION_STATUS_LABEL } from '../../../shared/status';
import { chatAgentKey, chatModelGroups, chatStartPayload, chatsOfAgent, chatStatusOf, isGlobalChatAgent, rememberedChatModel } from './agentChatLogic';

/** 「对话」主按钮 + 模型下拉。真人不渲染；没有可用的项目工作区会话（全局面板未绑定工作区）时禁用并提示。 */
export function AgentChatControls({ agent, scope, sessionId, models, catalog, ctx, busy }: any) {
  const [pending, setPending] = useState(false), [picked, setPicked] = useState<string | null>(null), [error, setError] = useState<string | null>(null);
  const options = useMemo(() => chatModelGroups(catalogModelOptions(catalog)), [catalog]);
  if (!agent || agent.kind === 'human') return null;
  const name = agent.displayName || agent.name, remembered = rememberedChatModel(models, agent, scope), model = picked === null ? remembered : picked;
  const disabled = Boolean(busy) || pending, noSession = !sessionId, cannot = disabled || noSession;
  const start = async () => {
    if (cannot) return;
    setPending(true); setError(null);
    const r: any = await postAction('workspace', 'agent.chat.start', chatStartPayload(agent, scope, model), sessionId);
    setPending(false);
    if (!r.ok) { setError(errText(r.error, r.code)); return; }
    const sid = r.data?.chat?.sessionId;
    if (!sid || !openAgentSession(ctx, sid)) setError(tr('agents.chat.openFailed', { name }));
  };
  return (<div className="pl-agent-chat" role="group" aria-label={tr('agents.chat.group', { name })} onClick={e => e.stopPropagation()}>
    <select className="pl-select pl-agent-chat-model" aria-label={tr('agents.chat.modelLabel', { name })} value={model} disabled={cannot} title={tr('agents.chat.modelTitle')} onChange={e => { setPicked(e.target.value); setError(null); }}>
      <option value="">{tr('agents.chat.modelDefault')}</option>
      {options.map(g => g.group
        ? <optgroup key={g.group} label={g.group}>{g.items.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}</optgroup>
        : g.items.map(i => <option key={i.value} value={i.value}>{i.label}</option>))}
    </select>
    <button type="button" className="pl-button primary pl-agent-chat-start" disabled={cannot} aria-busy={pending}
      title={tr(noSession ? 'workflows.templateNeedWorkspace' : 'agents.chat.hint')} onClick={start}>{tr(pending ? 'agents.chat.starting' : 'agents.chat.start')}</button>
    {error ? <span className="pl-error pl-agent-chat-error" role="alert">{error}</span> : null}
  </div>);
}

/** 「最近对话」：某 Agent 的直接对话，最新在前；状态词取会话枚举；点击进入该会话。 */
export function AgentRecentChats({ agent, scope, chats, ctx, limit = 3, title }: any) {
  if (!agent || agent.kind === 'human') return null;
  const list = chatsOfAgent(chats, agent, scope).slice(0, limit);
  const body = list.length ? (<div className="pl-agent-chats" role="list" aria-label={tr('agents.chat.recent')}>
    {list.map((c: any) => { const status = chatStatusOf(c, SESSION_STATUSES); return (
      <div role="listitem" key={c.id} className="pl-agent-chat-row">
        <button type="button" className="pl-agent-usage-row pl-agent-chat-link" title={tr('agents.chat.openSession')} aria-label={tr('agents.chat.openSession')}
          onClick={e => { e.stopPropagation(); if (c.sessionId) openAgentSession(ctx, c.sessionId); }}>
          <span className={'pl-badge ' + status}>{tr(SESSION_STATUS_LABEL[status as keyof typeof SESSION_STATUS_LABEL])}</span>
          {c.agentGone ? <span className="pl-badge">{tr('agents.chat.agentGone')}</span> : null}
          {c.lastActiveAt ? <span className="when">{relativeTime(new Date(Number(c.lastActiveAt)).toISOString())}</span> : null}
          <span className="model">{c.model ? modelDisplayLabel(c.model) : tr('agents.chat.modelDefault')}</span>
        </button>
      </div>); })}
  </div>) : <div className="pl-agent-note">{tr('agents.chat.recentEmpty')}</div>;
  return (<div className="pl-agent-chat-block" onClick={e => e.stopPropagation()}>
    {title ? <h4>{tr('agents.chat.recent')}</h4> : null}{body}</div>);
}

/* 供守卫与调用方核对口径：直接对话只对 AI Agent 开放，共享 Agent 不需要先复制。 */
export const chatEligibility = (agent: any, scope: any) => ({ eligible: Boolean(agent) && agent.kind !== 'human', shared: isGlobalChatAgent(agent, scope), key: chatAgentKey(agent, scope) });
