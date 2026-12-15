/* Agent 直接对话（v0.4.0）界面：卡片 / 详情页上的一个「对话」按钮，以及点开后右侧的对话抽屉。
   抽屉里自上而下是：Agent 显示名 → 系统提示词（只读，默认 4 行）→ 已挂 Skill → 模型 / 思考强度 → 开启对话。
   点「开启对话」→ agent.chat.start 建一个不挂任务的顶层会话 → 切到该会话并打开 PiLine 侧栏。
   真人不显示按钮、也不开抽屉；共享 Agent 不必先复制到工作区。 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { tr, errText } from '../../i18n';
import { catalogModelOptions, modelDisplayLabel, relativeTime } from '../../lib/format';
import { postAction, queryAction } from '../../store/api';
import { openAgentSession } from '../../bridge/resource';
import { scopeRectOf } from '../../bridge/overlay';
import { useDialogFocus, useScopeRect, scopedStyle } from '../../components/Modal';
import { SESSION_STATUSES, SESSION_STATUS_LABEL } from '../../../shared/status';
import {
  chatEffortOptions, chatModelGroups, chatRefPayload, chatStartPayload, chatsOfAgent, chatStatusOf, effectiveChatEffort, isGlobalChatAgent,
  promptPreview, rememberedChatEffort, rememberedChatModel,
} from './agentChatLogic';
import { isArchived } from './treeFilter';

/** 卡片 / 详情页上的唯一入口：「对话」按钮。真人不渲染；没有可用的项目工作区会话（全局面板未绑定工作区）时禁用并提示。 */
export function AgentChatButton({ agent, busy, disabled, cannot, onOpen }: any) {
  if (!agent || agent.kind === 'human') return null;
  const off = Boolean(busy) || Boolean(disabled) || Boolean(cannot);
  return (<div className="pl-agent-chat" role="group" aria-label={tr('agents.chat.group', { name: agent.displayName || agent.name })} onClick={e => e.stopPropagation()}>
    <button type="button" className="pl-button primary pl-agent-chat-start" disabled={off} title={tr(cannot ? 'workflows.templateNeedWorkspace' : 'agents.chat.hint')}
      aria-haspopup="dialog" onClick={e => { e.stopPropagation(); if (!off) onOpen?.(agent); }}>{tr('agents.chat.start')}</button>
  </div>);
}

/** 右侧对话抽屉：只读预览该 Agent 实际生效的系统提示词与已挂 Skill，选定模型 / 思考强度后开启对话。
 *  浮层由 AgentPage 经 OverlaySlot 挂载（R7：只有抽屉真的打开时才挂，没有空遮罩）。 */
export function AgentChatDrawer({ agent, scope, sessionId, models, efforts, catalog, ctx, busy, cannot, onClose }: any) {
  const boxRef = useRef<HTMLDivElement | null>(null), panelRef = useRef<HTMLDivElement | null>(null);
  const [picked, setPicked] = useState<string | null>(null), [pickedEffort, setPickedEffort] = useState<string | null>(null);
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null), [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState<{ text: string; skills: string[] } | null>(null), [previewFailed, setPreviewFailed] = useState(false);
  const rect = useScopeRect(boxRef, scopeRectOf, '.pl-root');
  useDialogFocus(panelRef, onClose, Boolean(agent) && agent.kind !== 'human');

  const ref = useMemo(() => chatRefPayload(agent, scope), [agent?.id, scope]);
  useEffect(() => {
    let alive = true;
    setPreview(null); setPreviewFailed(false);
    queryAction('workspace', 'agent.chat.preview', { agentId: ref.agentId, scope: ref.scope }, sessionId)
      .then((r: any) => { if (!alive) return; if (r.ok && r.data) setPreview({ text: String(r.data.text ?? ''), skills: Array.isArray(r.data.skills) ? r.data.skills.map(String) : [] }); else setPreviewFailed(true); })
      .catch(() => { if (alive) setPreviewFailed(true); });
    return () => { alive = false; };
  }, [ref.agentId, ref.scope, sessionId]);

  if (!agent || agent.kind === 'human') return null;
  const name = agent.displayName || agent.name, model = picked === null ? rememberedChatModel(models, agent, scope) : picked;
  const option = chatEffortOptions(catalog, model), effort = option ? effectiveChatEffort(option, pickedEffort === null ? rememberedChatEffort(efforts, agent, scope) : pickedEffort) : '';
  const disabled = Boolean(busy) || pending || Boolean(cannot), shown = preview ? promptPreview(preview.text, 4) : null;

  const start = async () => {
    if (disabled) return;
    setPending(true); setError(null);
    const r: any = await postAction('workspace', 'agent.chat.start', chatStartPayload(agent, scope, model, effort), sessionId);
    setPending(false);
    if (!r.ok) { setError(errText(r.error, r.code)); return; }
    const sid = r.data?.chat?.sessionId;
    if (!sid || !openAgentSession(ctx, sid)) { setError(tr('agents.chat.openFailed', { name })); return; }
    onClose?.();
  };

  const skillList = preview?.skills || [];
  return (<div ref={boxRef} className="pl-drawer pl-agent-chat-drawer" style={scopedStyle(rect)} onClick={onClose} role="presentation">
    <div className="pl-drawer-panel pl-agent-chat-panel" ref={panelRef} role="dialog" aria-modal="true" aria-label={tr('agents.chat.drawerLabel', { name })} onClick={e => e.stopPropagation()}>
      <div className="pl-agent-chat-head">
        <h2 className="pl-agent-chat-title">{name}</h2>
        <button type="button" className="pl-drawer-close pl-iconbtn" onClick={onClose} aria-label={tr('common.close')} title={tr('common.close')}>✕</button>
      </div>
      <div className="pl-agent-chat-body">
        <section className="pl-agent-chat-sec">
          <h4>{tr('agents.chat.promptTitle')}</h4>
          {preview ? (shown && shown.text.trim()
            ? <><pre className="pl-agent-chat-prompt">{expanded ? preview.text : shown.text}</pre>
              {shown.clipped ? <button type="button" className="pl-mini" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{tr(expanded ? 'agents.chat.collapse' : 'agents.chat.expand')}</button> : null}</>
            : <div className="pl-agent-note">{tr('agents.chat.promptEmpty')}</div>)
            : <div className="pl-agent-note">{tr(previewFailed ? 'agents.chat.previewFailed' : 'common.loading')}</div>}
        </section>
        <section className="pl-agent-chat-sec">
          <h4>{tr('agents.chat.skillsTitle')}</h4>
          {preview ? (skillList.length ? <div className="pl-chip-row">{skillList.map(s => <span key={s} className="pl-chip">{s}</span>)}</div>
            : <div className="pl-agent-note">{tr('agents.chat.skillsEmpty')}</div>) : <div className="pl-agent-note">{tr(previewFailed ? 'agents.chat.previewFailed' : 'common.loading')}</div>}
        </section>
      </div>
      <div className="pl-agent-chat-foot">
        <label className="pl-agent-chat-field"><span className="k">{tr('agents.chat.modelLabel', { name })}</span>
          <select className="pl-select" value={model} disabled={disabled} title={tr('agents.chat.modelTitle')} onChange={e => { setPicked(e.target.value); setPickedEffort(null); setError(null); }}>
            <option value="">{tr('agents.chat.modelDefault')}</option>
            {chatModelGroups(catalogModelOptions(catalog)).map(g => g.group
              ? <optgroup key={g.group} label={g.group}>{g.items.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}</optgroup>
              : g.items.map(i => <option key={i.value} value={i.value}>{i.label}</option>))}
          </select></label>
        {option ? <label className="pl-agent-chat-field"><span className="k">{tr('agents.chat.effortLabel')}</span>
          <select className="pl-select pl-agent-chat-effort" value={effort} disabled={disabled} title={tr('agents.chat.effortTitle')} onChange={e => { setPickedEffort(e.target.value); setError(null); }}>
            <option value="">{tr('agents.chat.effortDefault')}</option>
            {option.efforts.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select></label> : null}
        {error ? <div className="pl-error pl-agent-chat-error" role="alert">{error}</div> : null}
        <button type="button" className="pl-button primary pl-agent-chat-open" disabled={disabled} aria-busy={pending} onClick={start}>{tr(pending ? 'agents.chat.starting' : 'agents.chat.open')}</button>
      </div>
    </div>
  </div>);
}

/** 「最近对话」：某 Agent 的直接对话，最新在前；状态词取会话枚举；点击进入该会话。 */
export function AgentRecentChats({ agent, scope, chats, ctx, limit = 3, title }: any) {
  if (!agent || agent.kind === 'human') return null;
  /* v30：已归档的直接对话默认不进「最近对话」（取消归档后在 Agent 树的「显示已归档」视图里操作）。 */
  const list = chatsOfAgent(chats, agent, scope).filter((c: any) => !isArchived(c)).slice(0, limit);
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
export const chatEligibility = (agent: any, scope: any) => ({ eligible: Boolean(agent) && agent.kind !== 'human', shared: isGlobalChatAgent(agent, scope), key: chatRefPayload(agent, scope).agentId });
