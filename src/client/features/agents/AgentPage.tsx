import React, { useState, useEffect } from 'react';
import { tr } from '../../i18n';
import { isShared, modelsOf, usageOf } from '../../lib/format';
import { fetchCatalog } from '../../store/api';
import { EmptyState, FilterBar, SectionHead } from '../../components/FormPrimitives';
import { AgentCard } from './AgentCard';
import { AgentProfile } from './AgentProfile';

export function AgentPage({ scope, agents, graphs, act, busy, copyAgent, sessionId }: any) {const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<{ agent: any; isNew: boolean; initialKind: string } | null>(null); const [catalog, setCatalog] = useState<{ providers: any[]; skills: any[] }>({ providers: [], skills: [] });
  useEffect(() => { let alive = true; fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {}); return () => { alive = false; }; }, [sessionId]);

  const all = Array.isArray(agents) ? agents : []; const local = scope === 'global' ? [] : all.filter((a: any) => !isShared(a.id)); const global = all.filter((a: any) => scope === 'global' || isShared(a.id));
  const needle = query.trim().toLowerCase(); const match = (a: any) => !needle || [a.displayName, a.name, a.role, ...modelsOf(a), ...(a.skills || [])].join(' ').toLowerCase().includes(needle);
  const sortList = (list: any[]) => [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || String(a.displayName || a.name || '').localeCompare(String(b.displayName || b.name || '')));
  const localList = sortList(local.filter(match)), globalList = sortList(global.filter(match)); const open = (agent: any, isNew = false, initialKind = 'agent') => setDetail({ agent, isNew, initialKind });
  const onCopy = (agent: any) => copyAgent?.(agent);

  if (detail) {
    return <div className="pl-agent-page"><div className="pl-agent-body"><AgentProfile agent={detail.agent} isNew={detail.isNew} initialKind={detail.initialKind} scope={scope} graphs={graphs} act={act} busy={busy} catalog={catalog} sessionId={sessionId} onClose={() => setDetail(null)} onCopy={onCopy} /></div></div>;
  }

  const total = local.length + global.length; const groups = scope === 'global' ? [{ key: 'global', title: tr('workflows.templateGroup'), list: globalList }]
    : [{ key: 'local', title: tr('workflows.groupOwn'), list: localList }, { key: 'global', title: tr('workflows.srcGlobal'), list: globalList }];
  const grid = (list: any[]) => <div className="pl-agent-grid">{list.map((a: any) => <AgentCard key={a.id} agent={a} scope={scope} usage={usageOf(a.id, graphs).length} busy={busy} catalog={catalog} onOpen={() => open(a)} onCopy={onCopy} />)}</div>;
  const createBtns = (<>
      <button className="pl-button primary" disabled={busy} onClick={() => open(null, true, 'agent')}>{tr(scope === 'global' ? 'agents.newShared' : 'agents.newAgent')}</button>
      <button className="pl-button" disabled={busy} onClick={() => open(null, true, 'human')}>{tr('agents.newHuman')}</button>
    </>);

  const groupBody = (g: { key: string; list: any[] }) => {
    if (!g.list.length) return <EmptyState className="pl-agent-empty" title={tr(g.key === 'local' ? 'empty.agentsOwn' : (scope === 'global' ? 'empty.agentsShared' : 'empty.agentsGlobal'))} hint={<span>{tr(g.key === 'local' ? 'empty.agentsOwnHint' : (scope === 'global' ? 'empty.agentsSharedHint' : 'empty.agentsGlobalHint'))}</span>} actions={g.key === 'local' || scope === 'global' ? createBtns : null} />;
    const ai = g.list.filter((a: any) => a.kind !== 'human'), humans = g.list.filter((a: any) => a.kind === 'human');
    if (!humans.length) return grid(ai);
    if (!ai.length) return grid(humans);
    return <>{grid(ai)}<div className="pl-agent-human-sep" role="presentation" />{grid(humans)}</>; };

  return (<div className="pl-agent-page">
      {scope === 'global' ? <div className="pl-skills-note">{tr('workflows.templateNote')}</div> : null}
      <FilterBar className="pl-agent-toolbar" search={query} onSearchChange={setQuery} searchType="text" searchClassName="pl-agent-search" searchPlaceholder={tr('workflows.palette.searchPlaceholder')} searchAriaLabel={tr('workflows.palette.searchPlaceholder')} countText={<span className="pl-agent-count">{tr('agents.count', { n: total })}</span>}>
        {createBtns}
      </FilterBar>
      <div className="pl-agent-body">
        {groups.map(g => <section className="pl-agent-section" key={g.key}><SectionHead title={g.title} count={g.list.length} />{groupBody(g)}</section>)}
      </div>
    </div>); }
