import React, { useRef, useState, useEffect } from 'react';
import { tr } from '../../i18n';
import { isShared, usageOf } from '../../lib/format';
import { fetchCatalog } from '../../store/api';
import { nextOverlayKey, OverlaySlot } from '../../bridge/overlay';
import { EmptyState, FilterBar, SectionHead } from '../../components/FormPrimitives';
import { Modal } from '../../components/Modal';
import { Avatar } from '../../components/Avatar';
import { AgentCard } from './AgentCard';
import { AgentProfile } from './AgentProfile';
import { AgentChatDrawer } from './AgentChat';

export function AgentPage({ scope, agents, graphs, act, busy, copyAgent, sessionId, chats, models, efforts, ctx, chatSessionId }: any) {
  const [query, setQuery] = useState(''), [detail, setDetail] = useState<{ agent: any; isNew: boolean; initialKind: string } | null>(null);
  const [catalog, setCatalog] = useState<{ providers: any[]; skills: any[] }>({ providers: [], skills: [] }), [tplOpen, setTplOpen] = useState(false), [tplPicked, setTplPicked] = useState<string | null>(null);
  /* v29 直接对话抽屉：数据源在本页（catalog / 模型记忆 / 思考强度 / 绑定会话）。浮层经 OverlaySlot 挂载，
     只有抽屉真的打开时才挂（R7：不留空遮罩）；Esc 与关闭按钮都在抽屉内。 */
  const [chatAgent, setChatAgent] = useState<any>(null);
  const chatOverlayRef = useRef<string | null>(null); if (chatOverlayRef.current === null) chatOverlayRef.current = nextOverlayKey();
  const chatDisabled = !chatSessionId;
  useEffect(() => { let alive = true; fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {}); return () => { alive = false; }; }, [sessionId]);
  const chatDrawer = chatAgent ? <OverlaySlot id={chatOverlayRef.current}>
    <AgentChatDrawer agent={chatAgent} scope={scope} sessionId={chatSessionId} models={models} efforts={efforts} catalog={catalog} ctx={ctx} busy={busy} cannot={chatDisabled} onClose={() => setChatAgent(null)} />
  </OverlaySlot> : null;

  const all = Array.isArray(agents) ? agents : [], local = scope === 'global' ? [] : all.filter((a: any) => !isShared(a.id)), global = all.filter((a: any) => scope === 'global' || isShared(a.id));
  /* v0.3.0 M2：模板创建弹框的数据源＝全局 Agent 模板。 */
  /* 真人不是模板：v20 起全局库已无真人，这里再挡一道，避免旧库或投影残留把真人列进来。 */
  const tplPool = all.filter((a: any) => isShared(a.id) && a.kind !== 'human'), tplAgent = tplPool.find((a: any) => a.id === tplPicked) || null;
  const needle = query.trim().toLowerCase(), match = (a: any) => !needle || [a.displayName, a.name, a.role, ...(a.skills || [])].join(' ').toLowerCase().includes(needle);
  const sortList = (list: any[]) => [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || String(a.displayName || a.name || '').localeCompare(String(b.displayName || b.name || '')));
  const localList = sortList(local.filter(match)), globalList = sortList(global.filter(match));
  const open = (agent: any, isNew = false, initialKind = 'agent') => setDetail({ agent, isNew, initialKind }), onCopy = (agent: any) => copyAgent?.(agent);
  if (detail) return <div className="pl-agent-page"><div className="pl-agent-body"><AgentProfile agent={detail.agent} isNew={detail.isNew} initialKind={detail.initialKind} scope={scope} graphs={graphs} act={act} busy={busy} catalog={catalog} sessionId={chatSessionId || sessionId} onClose={() => setDetail(null)} onCopy={onCopy} chats={chats} ctx={ctx} onChat={setChatAgent} /></div>{chatDrawer}</div>;

  /* v0.3.0 M2 / v0.4 M10：工作区只列自有 Agent，分组标题为 Agents（不误用工作流的 workflows.groupOwn）。 */
  const groups = scope === 'global' ? [{ key: 'global', title: tr('workflows.templateGroup'), list: globalList }] : [{ key: 'local', title: tr('agents.groupOwn'), list: localList }];
  const grid = (list: any[]) => <div className="pl-agent-grid">{list.map((a: any) => <AgentCard key={a.id} agent={a} scope={scope} usage={usageOf(a.id, graphs).length} busy={busy} onOpen={() => open(a)} onCopy={onCopy} chats={chats} ctx={ctx} onChat={setChatAgent} chatDisabled={chatDisabled} />)}</div>;
  /* 真人只能有一个：工作区种子已带一个，界面不再提供新建入口（2026-12-12 Geeson）。
     既有真人的改名、头像与删除仍走 AgentProfile；Host 的 agent.create 能力保留。 */
  const blankBtn = <button className="pl-button primary" disabled={busy} onClick={() => open(null, true, 'agent')}>{tr(scope === 'global' ? 'agents.newShared' : 'agents.newAgent')}</button>;
  /* v0.3.0 M2：工作区 Agent 页两个入口＝空白创建 → 模板创建（无导入）。 */
  const tplBtn = scope === 'global' ? null : <button className="pl-button" disabled={busy} onClick={() => { setTplPicked(null); setTplOpen(true); }} aria-haspopup="dialog">{tr('agents.newFromTemplate')}</button>;
  const createBtns = <>{blankBtn}{tplBtn}</>;
  const groupBody = (g: { key: string; list: any[] }) => {
    if (!g.list.length) return (<EmptyState className="pl-agent-empty"
      title={tr(g.key === 'local' ? 'empty.agentsOwn' : (scope === 'global' ? 'empty.agentsShared' : 'empty.agentsGlobal'))}
      hint={<span>{tr(g.key === 'local' ? 'empty.agentsOwnHint' : (scope === 'global' ? 'empty.agentsSharedHint' : 'empty.agentsGlobalHint'))}</span>}
      actions={g.key === 'local' || scope === 'global' ? createBtns : null} />);
    const ai = g.list.filter((a: any) => a.kind !== 'human'), humans = g.list.filter((a: any) => a.kind === 'human');
    return !humans.length ? grid(ai) : !ai.length ? grid(humans) : <>{grid(ai)}<div className="pl-agent-human-sep" role="presentation" />{grid(humans)}</>;
  };

  return (<div className="pl-agent-page">
    {scope === 'global' ? <div className="pl-skills-note">{tr('workflows.templateNote')}</div> : null}
    <FilterBar className="pl-agent-toolbar" search={query} onSearchChange={setQuery} searchType="text" searchClassName="pl-agent-search" searchPlaceholder={tr('workflows.palette.searchPlaceholder')} searchAriaLabel={tr('workflows.palette.searchPlaceholder')} countText={<span className="pl-agent-count">{tr('agents.count', { n: scope === 'global' ? global.length : local.length })}</span>}>{createBtns}</FilterBar>
    <div className="pl-agent-body">{groups.map(g => <section className="pl-agent-section" key={g.key}><SectionHead title={g.title} count={g.list.length} />{groupBody(g)}</section>)}</div>
    {tplOpen ? <Modal onClose={() => setTplOpen(false)} label={tr('agents.templatePickerTitle')} scope={true}>
      <div className="pl-modal-col"><h2>{tr('agents.templatePickerTitle')}</h2>
        <div className="pl-modal-body">
          <p className="pl-ws-desc" style={{ marginTop: 0 }}>{tr('agents.templatePickerDesc')}</p>
          <div className="pl-wf-agentsel-list" role="listbox" aria-label={tr('agents.templatePickerTitle')}>
            {tplPool.length ? tplPool.map((a: any) => (
              <button key={a.id} type="button" role="option" aria-selected={tplPicked === a.id} className={'pl-wf-agentsel-row' + (tplPicked === a.id ? ' on' : '')}
                onClick={() => setTplPicked(a.id)}>
                <Avatar agent={a} size={32} />
                <span className="who"><span className="n">{a.displayName || a.name || '?'}</span><span className="r">{a.name || ''}</span></span>
                <span className="tag">{tr('workflows.templateTag')}</span></button>))
              : <div className="empty"><strong>{tr('agents.templateEmpty')}</strong></div>}</div>
        </div>
        <div className="pl-modal-actions">
          <button className="pl-button" disabled={busy} onClick={() => setTplOpen(false)}>{tr('common.cancel')}</button>
          <button className="pl-button primary" disabled={busy || !tplAgent} onClick={async () => { if (!tplAgent) return; setTplOpen(false); await copyAgent?.(tplAgent); }}>{tr('agents.templateUse')}</button>
        </div></div></Modal> : null}{chatDrawer}</div>);
}
