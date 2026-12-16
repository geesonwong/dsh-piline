import React, { useState, useEffect, useCallback } from 'react';
import { tr, useLang } from '../../i18n';
import { queryAction } from '../../store/api';
import { latestWorkspaceSessionId } from '../../store/piline-store';
import { usePanel, useAsyncAction } from '../../store/panel-context';
import { FilterBar, SectionHead } from '../../components/FormKit';
import { renderMarkdown } from '../../lib/text-utils';
import { normalizeSkillSources, filterSkillEntriesBySource, searchSkillEntries, sortSkillEntries, skillRefsExceptOwners, countSkillSources, resolveSkillsStats } from '../../../shared/owned-skills';
import type { UiRow } from '../../lib/types';

const SOURCE_LABELS: Record<string, string> = { all: 'common.all', A: 'skills.typeSystem', B: 'skills.typeWorkspace', C: 'skills.typeNode', D: 'skills.typeAgent' };

export function SkillsPage(props: UiRow) {
  const panel = usePanel();
  const scope = props.scope ?? panel?.scope ?? 'workspace';
  const sessionId = props.sessionId !== undefined ? props.sessionId : (scope === 'workspace' ? panel?.sessionId : undefined);
  useLang();
  const [data, setData] = useState<any>(null), { error, setError, busy: loading, run } = useAsyncAction(true);
  const [query, setQuery] = useState(''), [source, setSource] = useState('all'), [sortMode, setSortMode] = useState('name'), [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [preview, setPreview] = useState<any>(null), [previewState, setPreviewState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle'), [fallback, setFallback] = useState(false);

  const loadStats = useCallback(async () => {
    const r: any = await run(async () => {
      const res: UiRow = await resolveSkillsStats({
        scope, sessionId, boundSessionId: scope === 'workspace' ? sessionId : latestWorkspaceSessionId(),
        workspaceStats: sid => queryAction('workspace', 'skills.stats', {}, sid),
        globalStats: async () => { const res: UiRow = await queryAction('global', 'skills.stats', {}); if (!res.ok) throw new Error(res.error || 'skills.stats failed'); return res.data; },
      });
      if (!res.ok) throw new Error(res.error || 'skills.stats failed');
      return res;
    }, () => { setData(null); setFallback(false); });
    if (r) { setData(r.data); setFallback(r.workspaceFallback); }
  }, [scope, sessionId]);
  useEffect(() => { loadStats(); }, [loadStats]);

  const ws = data?.workspace, entries = scope === 'workspace' ? [...(data?.system || []), ...(ws?.skills || [])] : [...(data?.system || []), ...(data?.globalOwned || [])];
  const counts = countSkillSources(entries, scope), sourceKeys = scope === 'workspace' ? ['all', 'A', 'B', 'C', 'D'] : ['all', 'A', 'C', 'D'];
  const sourceSegments = sourceKeys.map(key => ({ key, label: tr(SOURCE_LABELS[key]), count: counts[key] || 0 }));
  const filtered = sortSkillEntries(filterSkillEntriesBySource(searchSkillEntries(entries, query), source), sortMode);
  const sourceBadge = (s: string) => tr(SOURCE_LABELS[s] || 'skills.typeAgent'), scopeLabel = (v: string) => tr(v === 'global' ? 'skills.scopeGlobal' : 'skills.scopeWorkspace');
  const whoLabel = (o: UiRow) => o?.kind === 'agent' ? `Agent ${o.displayName || o.name}` : tr('skills.refNode', { graph: o?.graphName, node: o?.nodeName || o?.nodeKey || '' });
  const selected = selectedKey ? filtered.find((s: UiRow) => `${scope}:${s.name}` === selectedKey) || null : null;
  const previewKey = selected ? JSON.stringify([scope, selected.name, selected.sources, selected.owners?.[0] || null]) : '';

  useEffect(() => {
    if (!selected) { setPreview(null); setPreviewState('idle'); return; }
    let alive = true; setPreview(null); setPreviewState('loading');
    const reqSource = selected.sources?.[0] || 'A', firstOwner = (reqSource === 'C' || reqSource === 'D') ? (selected.owners?.[0] || null) : null;
    const payload = { name: selected.name, source: reqSource, ...(firstOwner ? { owner: { kind: firstOwner.kind, name: firstOwner.name, graphName: firstOwner.graphName, nodeKey: firstOwner.nodeKey } } : {}) };
    queryAction(scope === 'workspace' ? 'workspace' : 'global', 'skill.read', payload, sessionId)
      .then((r: UiRow) => { if (!alive) return; if (!r || r.ok === false) throw new Error(r?.error || 'skill.read failed'); setPreview(r.data || null); setPreviewState('ok'); })
      .catch(() => { if (!alive) return; setPreview(null); setPreviewState('error'); });
    return () => { alive = false; };
  }, [previewKey]);

  const toggleSelect = (k: string) => setSelectedKey(prev => prev === k ? null : k);
  const emptyKey = filtered.length || !entries.length ? (scope === 'workspace' ? 'skills.emptyWorkspace' : 'skills.emptySystem') : (query.trim() ? 'skills.emptySearch' : 'skills.emptyFiltered');
  const fromLines = (s: UiRow) => {
    const lines: string[] = [], sources = normalizeSkillSources(s.sources);
    if (sources.includes('A')) lines.push(tr('skills.fromSystemPath', { path: s.path || '' }));
    if (sources.includes('B')) lines.push(tr('skills.fromProjectPath', { path: s.path || `${ws?.dir || ''}/${s.name}` }));
    for (const o of (s.owners || [])) lines.push(whoLabel(o));
    if (s.missing) lines.push(tr('skills.missingPath', { path: s.path || '' }));
    if (s.shadowed) lines.push(tr(s.shadowed === 'by-workspace' ? 'skills.shadowedByWorkspace' : 'skills.shadowedBySystem'));
    return lines;
  };
  const skSec = (label: string, body: React.ReactNode) => <div className="pl-sk-sec"><div className="pl-sk-sec-label">{label}</div>{body}</div>;
  const renderPreview = () => {
    if (!selected) return <div className="pl-wf-preview-card pl-sk-preview"><div className="pl-sk-preview-body"><div className="pl-wf-empty pl-wf-preview-empty"><strong>{tr('skills.previewEmpty')}</strong></div></div></div>;
    const refs = skillRefsExceptOwners(selected.refs || [], selected.owners || []), sources = normalizeSkillSources(selected.sources), lines = fromLines(selected);
    const skillMd = preview?.files ? String(preview.files['SKILL.md'] || '') : '', fileNames = preview?.files ? Object.keys(preview.files) : [], binaries = Array.isArray(preview?.binaries) ? preview.binaries : [];
    const filesBody = previewState === 'error' ? <span className="pl-skills-note warn">{tr('skills.previewError')}</span> : (<>
      {fileNames.length ? <ul className="pl-sk-files">{fileNames.map(f => <li key={f}>{f}</li>)}</ul> : <span className="pl-muted">{tr('skills.noneValue')}</span>}
      {binaries.length ? <div className="pl-skills-note">{tr('skills.binariesNote', { names: binaries.join('、') })}</div> : null}
      {previewState === 'loading' ? <div className="pl-muted" style={{ padding: '8px 0' }}>{tr('common.loading')}</div> : null}
      {previewState === 'ok' && skillMd ? <div className="pl-md pl-ws-preview-md pl-sk-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(skillMd) }} /> : null}</>);
    return (<div className="pl-wf-preview-card pl-sk-preview"><div className="pl-sk-preview-body">
      <div className="pl-sk-subject"><span className="t">{selected.name}</span><span className="badges">{sources.map(s => <span key={s} className="pl-badge">{sourceBadge(s)}</span>)}</span></div>
      <p className="pl-sk-desc">{selected.description || tr('skills.noneValue')}</p>
      {skSec(tr('skills.fromTitle'), lines.length ? <ul className="pl-sk-from-list">{lines.map((t, i) => <li key={`f-${i}`}>{t}</li>)}</ul> : <span className="pl-muted">{tr('skills.noneValue')}</span>)}
      {skSec(tr('skills.refsTitle'), refs.length ? <ul className="pl-sk-refs">{refs.map((r: UiRow, i: number) => <li key={`r-${i}`}>{`${scopeLabel(r.scope)} · ${whoLabel(r)}`}</li>)}</ul> : <span className="pl-muted">{tr('skills.refsOnlyNone')}</span>)}
      {skSec(tr('skills.filesTitle'), filesBody)}</div></div>);
  };

  return (<div className="pl-agent-page pl-skills-page">
    <FilterBar className="pl-agent-toolbar" search={query} onSearchChange={setQuery} searchType="text" searchClassName="pl-agent-search"
      searchPlaceholder={tr('skills.searchPlaceholder')} searchAriaLabel={tr('skills.searchPlaceholder')} segments={sourceSegments} activeSegment={source} onSegmentChange={setSource} segmentAriaLabel={tr('skills.sourceFilterLabel')}
      right={<div className="pl-seg" role="group" aria-label={tr('skills.sortLabel')}>{([['name', 'skills.sortName'], ['refs', 'skills.sortRefs']] as const).map(([k, i18n]) => <button key={k} type="button" className={sortMode === k ? 'on' : ''} aria-pressed={sortMode === k} onClick={() => setSortMode(k)}>{tr(i18n)}</button>)}</div>}
      countText={<span className="pl-agent-count">{tr('skills.count', { n: filtered.length })}</span>}><button className="pl-button" disabled={loading} onClick={loadStats}>{tr('common.refresh')}</button></FilterBar>
    {scope === 'workspace' && ws && !ws.projectRootFound ? <div className="pl-skills-note warn">{tr('skills.wsRootHint', { path: ws.projectRoot })}</div> : null}
    {error ? <div className="pl-skills-note warn">{tr('skills.loadError', { error })}</div> : null}
    {!error && !loading && scope === 'global' && !latestWorkspaceSessionId() ? <div className="pl-skills-note">{tr('skills.workspaceUnavailable')}</div> : null}
    {!error && !loading && fallback ? <div className="pl-skills-note">{tr('skills.workspaceRefsFallback')}</div> : null}
    <div className="pl-wfws-body"><div className="pl-wf-libcol"><section className="pl-agent-section"><SectionHead title={tr('skills.pageTitle')} count={filtered.length} />
      {filtered.length ? <div className="pl-skill-grid" role="list">{filtered.map((s: UiRow) => {
        const key = `${scope}:${s.name}`, on = selectedKey === key, owners = s.owners || [], sources = normalizeSkillSources(s.sources);
        const fromText = owners.length ? (owners.length > 1 ? tr('skills.fromMore', { who: whoLabel(owners[0]), n: owners.length }) : tr('skills.fromOwner', { who: whoLabel(owners[0]) })) : sources.includes('A') ? tr('skills.fromSystem') : (sources.includes('B') ? tr('skills.fromProject') : null);
        return (<div key={key} className={on ? 'pl-skill-card on' : 'pl-skill-card'} role="listitem" aria-selected={on} tabIndex={0} title={s.description || ''} onClick={() => toggleSelect(key)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSelect(key); } }}>
          <div className="head"><span className="name">{s.name}</span><span className="badges">{sources.map(x => <span key={x} className="pl-badge">{sourceBadge(x)}</span>)}{s.missing ? <span key="missing" className="pl-badge both">{tr('skills.statusMissing')}</span> : null}{s.shadowed ? <span key="shadow" className="pl-badge">{tr('skills.shadowedTag')}</span> : null}</span></div>
          <div className="desc">{s.description || tr('skills.noneValue')}</div>{fromText ? <div className="foot pl-skill-from">{fromText}</div> : null}</div>);
      })}</div> : <div className="pl-empty" style={{ padding: '18px 0' }}>{loading ? tr('common.loading') : tr(emptyKey, emptyKey === 'skills.emptySearch' ? { q: query.trim() } : undefined)}</div>}
    </section></div>
      <div className="pl-wf-maincol"><div className="pl-agent-section-head"><h3>{tr('skills.previewTitle')}</h3></div>{renderPreview()}</div></div></div>);
}
