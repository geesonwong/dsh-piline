import React, { useState, useEffect, useRef, useMemo } from 'react';
import { tr, errText } from '../../i18n';
import { agentById, isShared, instantiateSummary, pressable, wfMetaLine } from '../../lib/format';
import { call } from '../../store/api';
import { adoptState, latestStateOf, latestWorkspaceSessionId } from '../../store/piline-store';
import { NodeKindIcon } from '../../components/Icons';
import { ConfirmButton } from '../../components/Modal';
import { EmptyState, FilterBar, SectionHead } from '../../components/FormPrimitives';
import { l1OwnerOf } from '../../../shared/l1-owner';
import { wfValidate } from './useWorkflowDraft';
import { WorkflowEditor } from './WorkflowEditor';

export function WorkflowWorkspace({scope, graphs, agents, sessionId, act, busy, setToast, setDialog, selectedId, onSelect, copyToWorkspace, ctx, surface, }: any) {
  const scopeKey = scope === 'global' ? 'globalDesign' : 'workspace'; const [query, setQuery] = useState(''), [filter, setFilter] = useState('all');
  const [activeId, setActiveId] = useState<string | null>(selectedId || null); const [editorGraph, setEditorGraph] = useState<any>(null), [importing, setImporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null), libColRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (selectedId && selectedId !== activeId) setActiveId(selectedId); }, [selectedId]); useEffect(() => {const col = libColRef.current; if (!col || !activeId) return;
    (Array.from(col.querySelectorAll('[data-gid]')).find((n: any) => n.getAttribute('data-gid') === activeId) as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' }); }, [activeId]);

  const freshGraphs = () => latestStateOf(scopeKey)?.graphs || []; const selectGraph = (id: string) => { setActiveId(id); onSelect?.(id); };
  const sorted = useMemo(() => [...(graphs || [])].sort((a, b) => (b.updatedAt ? Date.parse(b.updatedAt) : 0) - (a.updatedAt ? Date.parse(a.updatedAt) : 0) || String(a.name || '').localeCompare(String(b.name || ''))), [graphs]);
  const q = query.trim().toLowerCase();
  const filtered = sorted.filter((g: any) => (!q || `${g.name || ''} ${g.description || ''}`.toLowerCase().includes(q)) && (filter === 'published' ? g.versionStatus === 'published' : (filter === 'draft' ? g.versionStatus !== 'published' : true)));
  const own = filtered.filter((g: any) => !isShared(g.id)), shared = filtered.filter((g: any) => isShared(g.id));
  const active = filtered.find((g: any) => g.id === activeId) || null, filtering = Boolean(q) || filter !== 'all'; const importClick = () => inputRef.current?.click();

  const removeGraph = async (g: any) => {if (!g || scope !== 'workspace' || isShared(g.id)) return;
    if ((Number(g.taskCount) || 0) > 0) { setToast({ text: tr('workflows.archiveBlocked', { n: g.taskCount }), kind: 'error' }); return; }
    const r = await act('graph.archive', { graphId: g.id, confirm: true }, false); if (!r.ok) return;
    if (activeId === g.id) setActiveId(null); setToast({ text: tr('toast.workflowArchived') }); };

  const editGraph = async (g: any) => {if (!g) return;
    if (scope === 'workspace' && isShared(g.id)) { setToast({ text: tr('workflows.globalReadonlyAction'), kind: 'error' }); return; }
    let target = g;
    if (g.versionStatus === 'published') {const r = await act('graph.newDraft', { graphId: g.id }, false); if (!r.ok) return;
      const fresh = freshGraphs().find((x: any) => x.id === g.id);
      if (fresh) { target = fresh; setToast({ text: tr('toast.draftCreated', { n: fresh.version }) }); } }
    setEditorGraph(target); };

  const copyGraph = async (g: any) => {const id = g.sourceId || String(g.id).replace(/^shared:graph:/, '');
    if (scope === 'global') { if (copyToWorkspace) await copyToWorkspace('workflow.instantiate', { graphId: id }); return; }
    const before = new Set(freshGraphs().map((x: any) => x.id)); const r = await act('workflow.instantiate', { graphId: id }, false); if (!r.ok) return;
    const fresh = freshGraphs().find((x: any) => !before.has(x.id)); if (fresh) selectGraph(fresh.id); setToast({ text: instantiateSummary(r.data?.result, tr) }); };

  const createWorkflow = () => setDialog({heading: tr(scope === 'global' ? 'workflows.newShared' : 'workflows.new'), confirmText: tr('common.create'),
    fields: [{ key: 'name', label: tr('workflows.nameField'), type: 'text', required: true, placeholder: tr('workflows.namePlaceholder') }, { key: 'description', label: tr('workflows.descField'), type: 'textarea' }],
    onSubmit: async (values: any) => {const before = new Set(freshGraphs().map((g: any) => g.id));
      const r = await act('graph.create', { name: values.name, description: values.description }, false); if (!r.ok) return r; const fresh = freshGraphs().find((g: any) => !before.has(g.id));
      if (fresh) { selectGraph(fresh.id); setToast({ text: tr('toast.workflowCreated') }); }
      setDialog(null); return { ok: true }; }, });

  const importFile = async (file: File | undefined) => {if (!file) return;
    setImporting(true); const before = new Set(freshGraphs().map((g: any) => g.id));
    try {const env = await call(scope === 'global' ? '/api/piline/global/import' : '/api/piline/import', { method: 'POST', body: JSON.stringify({ workflow: JSON.parse(await file.text()), sessionId }) });
      await adoptState(scopeKey, env, sessionId);
      const fresh = freshGraphs().find((g: any) => !before.has(g.id)); if (fresh) selectGraph(fresh.id);
      setToast({ text: tr(scope === 'global' ? 'toast.workflowImportedShared' : 'toast.workflowImported') }); } catch (e: any) { setToast({ text: errText(e?.message || String(e), e?.code), kind: 'error' }); }
    finally { setImporting(false); if (inputRef.current) inputRef.current.value = ''; } };

  const exportGraph = async (g: any) => {try {
      const res = await call(scope === 'global' ? `/api/piline/global/export?graphId=${encodeURIComponent(g.id)}` : `/api/piline/export?graphId=${encodeURIComponent(g.id)}&sessionId=${encodeURIComponent(sessionId || '')}`);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' }));
      a.download = `${String(g.key || g.name || 'workflow')}.piline.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e: any) { setToast({ text: errText(e?.message || String(e), e?.code), kind: 'error' }); } };

  if (editorGraph) return <div className="pl-wfws"><WorkflowEditor scope={scope} graph={editorGraph} agents={agents || []} act={act} setToast={setToast} ctx={ctx} sessionId={sessionId} surface={surface} onClose={() => setEditorGraph(null)} onPublished={(id: string) => { setEditorGraph(null); selectGraph(id); setToast({ text: tr('toast.published') }); }} /></div>;

  const emptyActs = (label: string) => <><button className="pl-button primary" disabled={busy} onClick={createWorkflow}>{label}</button><button className="pl-button" disabled={importing} onClick={importClick}>{importing ? tr('workflows.importing') : tr('common.import')}</button></>;
  const groupEmpty = (key: string) => filtering ? <div className="pl-wf-group-empty">{tr('empty.workflowSearch')}</div>
    : key === 'own' ? <EmptyState className="pl-agent-empty" title={tr('empty.workflowsOwn')} hint={<span>{tr('empty.workflowsWwHint')}</span>} actions={emptyActs(tr('workflows.new'))} />
    : scope === 'global' ? <EmptyState className="pl-agent-empty" title={tr('empty.workflows')} hint={<span>{tr('empty.workflowsSwHint')}</span>} actions={emptyActs(tr('workflows.newShared'))} />
    : <EmptyState className="pl-agent-empty" title={tr('empty.workflowsGlobal')} hint={<span>{tr('empty.workflowsGlobalHint')}</span>} />;
  const groups = scope === 'global' ? [{ key: 'global', title: tr('workflows.templateGroup'), list: filtered }] : [{ key: 'own', title: tr('workflows.groupOwn'), list: own }, { key: 'global', title: tr('workflows.srcGlobal'), list: shared }];

  const renderPreview = () => {if (!active) return <EmptyState className="pl-wf-empty pl-wf-preview-empty" title={tr('empty.preview')} hint={<span>{tr('empty.previewHint')}</span>} />;
    const sharedRow = isShared(active.id), readOnly = scope === 'workspace' && sharedRow;
    const checks = wfValidate({ nodes: active.nodes || [], edges: active.edges || [], defaultL1AgentId: active.defaultL1AgentId, defaultL1Name: active.defaultL1Name }, agents || []);
    const l1Name = l1OwnerOf(active, agents || []).name, nodes = active.nodes || [], agentMap = agentById(agents || []); const blocked = (Number(active.taskCount) || 0) > 0, hasWs = Boolean(latestWorkspaceSessionId());
    return (<div className="pl-wf-preview-card">
        <div className="pl-wf-preview-head"><div className="pl-wf-actions">
          {readOnly ? <button className="pl-button primary" disabled={busy} onClick={() => copyGraph(active)}>{tr('workflows.copyToWorkspace')}</button>
            : <button className="pl-button primary" disabled={busy} onClick={() => editGraph(active)}>{tr(active.versionStatus === 'published' ? 'workflows.editNewDraft' : 'common.edit')}</button>}
          {scope === 'global' && !sharedRow ? <button className="pl-button" disabled={busy || !hasWs} title={tr(hasWs ? 'workflows.copyToWorkspace' : 'workflows.templateNeedWorkspace')} onClick={() => copyGraph(active)}>{tr('workflows.copyToWorkspace')}</button> : null}
          <button className="pl-button" disabled={busy} onClick={() => exportGraph(active)}>{tr('common.export')}</button>
          {scope === 'workspace' && !sharedRow ? <React.Fragment key={active.id}><ConfirmButton label={tr('workflows.archive')} confirmLabel={tr('workflows.archiveConfirm')} className="pl-button danger" armedClassName="" resetMs={2500} disabled={busy || blocked} title={blocked ? tr('workflows.archiveBlocked', { n: active.taskCount }) : tr('workflows.archiveHint')} onConfirm={() => removeGraph(active)} /></React.Fragment> : null}
        </div></div>
        <div className="pl-wf-meta"><span className="pill">{tr('workflows.defaultL1Line', { name: l1Name || tr('common.unset') })}</span></div>
        {readOnly ? <div className="pl-wf-notice">{tr('workflows.readonlyBanner')}</div> : null}
        {nodes.length ? <div className="pl-wf-nodes" role="list">{nodes.map((n: any, i: number) => {const marker = n.nodeRole === 'start' || n.nodeRole === 'end';
          const title = n.name || (marker ? tr(n.nodeRole === 'start' ? 'canvas.startLabel' : 'canvas.endLabel') : tr('workflows.editor.unnamedNode'));
          if (marker) return <div className="pl-wf-node" key={n.key}><span className="idx">{String(i + 1)}</span><div className="n" title={title}>{title}</div><span className="st">{tr(n.nodeRole === 'start' ? 'workflows.preview.startRow' : 'workflows.preview.endRow')}</span></div>;
          const human = n.kind === 'human', agent = n.agentId ? agentMap.get(n.agentId) : null;
          const who = n.assigneeKind === 'l1_owner' ? l1Name : (agent ? (agent.displayName || agent.name) : (human ? (n.agentName || '') : ''));
          const status = who || tr(human ? 'workflows.editor.humanGate' : 'common.unassigned');
          return <div className="pl-wf-node" key={n.key}><span className="idx">{String(i + 1)}</span><div className="n" title={title}>{title}</div><NodeKindIcon kind={human ? 'human' : 'agent'} /><span className="st" title={status}>{status}</span></div>;
        })}</div> : <div className="pl-wf-empty"><strong>{tr('workflows.editor.emptyNodes')}</strong></div>}
        {active.versionStatus !== 'published' && checks.errors.length === 0 ? <div className="pl-wf-valid"><div className="row ok">{tr('workflows.publishable')}</div></div>
          : checks.errors.length ? <div className="pl-wf-valid"><div className="row bad">{tr('workflows.fixCount', { n: checks.errors.length, first: checks.errors[0] })}</div>{!readOnly ? <button className="pl-mini" style={{ alignSelf: 'flex-start', marginTop: 2 }} onClick={() => editGraph(active)}>{tr('workflows.fixInEditor')}</button> : null}</div> : null}
      </div>); };

  return (<div className="pl-wfws">
      <FilterBar className="pl-wfws-bar" search={query} onSearchChange={setQuery} searchType="text" searchClassName="pl-wf-search" searchPlaceholder={tr('workflows.searchPlaceholder')} searchAriaLabel={tr('workflows.searchPlaceholder')} segmentAriaLabel={tr('workflows.filterAria')} activeSegment={filter} onSegmentChange={setFilter} segments={[{ key: 'all', label: tr('common.all') }, { key: 'draft', label: tr('workflows.filterDraft') }, { key: 'published', label: tr('workflows.filterPublished') }]}>
        <button className="pl-button" disabled={importing || busy} onClick={importClick}>{importing ? tr('workflows.importing') : tr('common.import')}</button>
        <button className="pl-button primary" disabled={busy} onClick={createWorkflow}>{tr(scope === 'global' ? 'workflows.newShared' : 'workflows.new')}</button>
        <input ref={inputRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={e => importFile(e.target.files?.[0])} />
      </FilterBar>
      <div className="pl-wfws-body">
        <div className="pl-wf-libcol" ref={libColRef}>
          {scope === 'global' ? <div className="pl-wf-notice">{tr('workflows.templateNote')}</div> : null}
          {scope === 'workspace' && !own.length && shared.length ? <div className="pl-wf-notice">{tr('workflows.globalReadonlyHint')}</div> : null}
          {filtering && !filtered.length ? (<EmptyState className="pl-wf-empty" title={tr('empty.workflowSearch')} hint={<span>{tr('empty.workflowSearchHint')}</span>} actions={<button className="pl-button" onClick={() => { setQuery(''); setFilter('all'); }}>{tr('workflows.clearSearch')}</button>} />
          ) : groups.map(gr => (<section className="pl-agent-section" key={gr.key}>
              <SectionHead title={gr.title} count={gr.list.length} />
              {gr.list.length ? (<div className="pl-wf-grid">
                  {gr.list.map((g: any) => {const globalCard = scope === 'global' || isShared(g.id);
                    return (<div key={g.id} className={'pl-wf-card' + (globalCard ? ' shared' : '') + (activeId === g.id ? ' on' : '')} data-gid={g.id} {...pressable(() => selectGraph(g.id), { 'aria-pressed': activeId === g.id, 'aria-label': g.name, onDoubleClick: () => { editGraph(g); } })}>
                        <div className="row"><span className="name" title={g.name}>{g.name}</span>{globalCard ? <span className="pl-badge shared">{tr('workflows.templateTag')}</span> : null}</div>
                        {g.description ? <div className="desc">{g.description}</div> : null}
                        <div className="meta">{wfMetaLine(g, scope)}</div>
                      </div>); })}
                </div>) : groupEmpty(gr.key)}
            </section>))}
        </div>
        <div className="pl-wf-maincol"><SectionHead title={tr('workflows.previewTitle')} /><div className="pl-wf-maincol-scroll">{renderPreview()}</div></div>
      </div>
    </div>); }
