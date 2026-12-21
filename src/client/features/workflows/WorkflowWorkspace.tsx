import React, { useState, useEffect, useRef, useMemo } from 'react';
import { tr } from '../../i18n';
import { agentById, isShared, instantiateSummary, pressable, wfMetaLine } from '../../lib/format';
import { call } from '../../store/api';
import { usePanel } from '../../store/panel-context';
import { adoptState, latestStateOf, latestWorkspaceSessionId } from '../../store/piline-store';
import { NodeKindIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';
import { TemplateModal } from '../../components/Modal';
import { EmptyState, FilterBar, SectionHead } from '../../components/FormKit';
import { toastError } from '../shells/PanelShell';
import { agentListOf, l1OwnerOf, resolveNodeAgent } from '../../lib/text-utils';
import { wfValidate } from './useWorkflowDraft';
import { WorkflowEditor } from './WorkflowEditor';
import type { UiRow } from '../../lib/types';

/** 工作流卡片（列表 / 模板选择 / 模板引入确认共用）。 */
function WorkflowCard({ g, scope, cls, attrs, badge, extra }: { g: UiRow; scope: string; cls: string; attrs: Record<string, any>; badge?: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className={cls} {...attrs}>
      <div className="row"><span className="name" title={g.name}>{g.name}</span>{badge}
        {attrs['data-gid'] && g.hasUnpublishedChanges ? <span className="pl-badge pl-wf-changed">{tr('workflows.badgeChanged')}</span> : null}</div>
      {g.description ? <div className="desc">{g.description}</div> : null}
      <div className="meta">{wfMetaLine(g, scope)}</div>
      {extra || null}
    </div>);
}
const templateBadge = <span className="pl-badge shared">{tr('workflows.templateTag')}</span>;

export function WorkflowWorkspace(props: UiRow) {
  const panel = usePanel(), { graphs, setDialog, selectedId, onSelect, copyToWorkspace, surface } = props;
  const scope = props.scope ?? panel?.scope ?? 'workspace', sessionId = props.sessionId ?? panel?.sessionId;
  const agents = agentListOf(props.agents ?? panel?.agents);
  const act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false, setToast = props.setToast ?? panel?.setToast, ctx = props.ctx ?? panel?.ctx;
  const isGlobal = scope === 'global', scopeKey = isGlobal ? 'globalDesign' : 'workspace';
  const inputRef = useRef<HTMLInputElement>(null), libColRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(''), [filter, setFilter] = useState('all'), [activeId, setActiveId] = useState<string | null>(selectedId || null);
  const [editorGraph, setEditorGraph] = useState<any>(null), [importing, setImporting] = useState(false), [tplOpen, setTplOpen] = useState(false), [tplPicked, setTplPicked] = useState<string | null>(null), [tplStep, setTplStep] = useState<'pick' | 'confirm'>('pick');

  useEffect(() => { if (selectedId && selectedId !== activeId) setActiveId(selectedId); }, [selectedId]);
  useEffect(() => {
    const col = libColRef.current; if (!col || !activeId) return;
    (Array.from(col.querySelectorAll('[data-gid]')).find((n: UiRow) => n.getAttribute('data-gid') === activeId) as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  const freshGraphs = () => latestStateOf(scopeKey)?.graphs || [], selectGraph = (id: string) => { setActiveId(id); onSelect?.(id); };
  const snapIds = () => new Set(freshGraphs().map((x: UiRow) => x.id));
  const pickFresh = (before: Set<any>) => { const f = freshGraphs().find((x: UiRow) => !before.has(x.id)); if (f) selectGraph(f.id); return f; };
  const sorted = useMemo(() => [...(graphs || [])].sort((a, b) => (b.updatedAt ? Date.parse(b.updatedAt) : 0) - (a.updatedAt ? Date.parse(a.updatedAt) : 0) || String(a.name || '').localeCompare(String(b.name || ''))), [graphs]);
  const q = query.trim().toLowerCase(), filtered = sorted.filter((g: UiRow) => (!q || `${g.name || ''} ${g.description || ''}`.toLowerCase().includes(q)) && (filter === 'changed' ? Boolean(g.hasUnpublishedChanges) : true));
  const own = filtered.filter((g: UiRow) => !isShared(g.id));
  const templates = useMemo(() => (graphs || []).filter((g: UiRow) => isShared(g.id)), [graphs]);
  /* 模板引入清单——hooks 必须位于任何提前 return 之前（hooks 顺序守卫）。 */
  const tplIntro = useMemo(() => {
    const g = templates.find((x: UiRow) => x.id === tplPicked);
    if (!g) return null;
    const sharedMap = new Map<string, any>((agents || []).filter((a: UiRow) => isShared(a.id)).map((a: UiRow) => [a.id as string, a]));
    const localSlugs = new Set((agents || []).filter((a: UiRow) => !isShared(a.id)).map((a: UiRow) => String(a.name || '')));
    const ids = new Set<string>([g.defaultL1AgentId, ...(g.nodes || []).map((n: UiRow) => n.agentId)].filter(Boolean));
    const missing: UiRow[] = [], reused: string[] = [], seen = new Set<string>();
    for (const id of ids) {
      const a = sharedMap.get(id);
      if (!a || a.kind === 'human' || seen.has(String(a.name || ''))) continue;
      seen.add(String(a.name || ''));
      if (!localSlugs.has(String(a.name || ''))) missing.push(a); else reused.push(a.displayName || a.name);
    }
    return { g, missing, reused };
  }, [tplPicked, templates, agents]);
  const pool = isGlobal ? filtered : own;
  const active = pool.find((g: UiRow) => g.id === activeId) || null, filtering = Boolean(q) || filter !== 'all', importClick = () => inputRef.current?.click();

  /* v0.6（Geeson 2026-12-18）：删除前先拿预览，把“会删掉什么”列清楚（工作流、环节、专属 Skill、已有任务是否受影响），确认才真删。 */
  const [delPreview, setDelPreview] = useState<UiRow | null>(null);
  const askRemoveGraph = async (g: UiRow) => {
    if (!g || isGlobal || isShared(g.id)) return;
    const pv: UiRow = await act('graph.archive', { graphId: g.id }, false);
    if (!pv.ok) { toastError(setToast, pv.error || pv.message || tr('toast.updated'), pv.code); return; }
    setDelPreview(pv.confirmationNeeded ? pv : { graphId: g.id, graphName: g.name, skillsToDelete: [], referencedTasks: Number(g.taskCount) || 0 });
  };
  const removeGraph = async (g: UiRow) => {
    if (!g || isGlobal || isShared(g.id)) return;
    setDelPreview(null);
    const ar: UiRow = await act('graph.archive', { graphId: g.id, confirm: true }, false);
    if (!ar.ok) { toastError(setToast, ar.error || ar.message || tr('toast.updated'), ar.code); return; }
    /* v0.6（Geeson 2026-12-18）：任务创建时已实例化工作流快照，删除工作流不影响已有任务，所以任何工作流都可以随时删除（软删除 + 移除配置文件）。 */
    if (activeId === g.id) setActiveId(null); setToast({ text: Number(g.taskCount) > 0 ? tr('workflows.archivedWithTasks', { n: g.taskCount }) : tr('toast.workflowArchived') });
  };
  const editGraph = async (g: UiRow) => {
    if (!g) return;
    if (!isGlobal && isShared(g.id)) return setToast({ text: tr('workflows.globalReadonlyAction'), kind: 'error' });
    let target = g;
    if (g.versionStatus === 'published') {
      if (!(await act('graph.newDraft', { graphId: g.id }, false)).ok) return;
      const fresh = freshGraphs().find((x: UiRow) => x.id === g.id);
      if (fresh) { target = fresh; setToast({ text: tr('toast.draftCreated', { n: fresh.version }) }); }
    }
    setEditorGraph(target);
  };
  const copyGraph = async (g: UiRow) => {
    const id = g.sourceId || String(g.id).replace(/^shared:graph:/, '');
    if (isGlobal) { if (copyToWorkspace) await copyToWorkspace('workflow.instantiate', { graphId: id }); return; }
    const before = snapIds(), r = await act('workflow.instantiate', { graphId: id }, false);
    if (r.ok) { pickFresh(before); setToast({ text: instantiateSummary(r.data?.result, tr) }); }
  };
  const createWorkflow = () => setDialog({
    heading: tr(isGlobal ? 'workflows.newShared' : 'workflows.new'), confirmText: tr('common.create'),
    fields: [{ key: 'name', label: tr('workflows.nameField'), type: 'text', required: true, placeholder: tr('workflows.namePlaceholder') }, { key: 'description', label: tr('workflows.descField'), type: 'textarea' }],
    onSubmit: async (v: UiRow) => {
      const before = snapIds(), r = await act('graph.create', { name: v.name, description: v.description }, false); if (!r.ok) return r;
      if (pickFresh(before)) setToast({ text: tr('toast.workflowCreated') }); setDialog(null); return { ok: true };
    },
  });
  const importFile = async (file: File | undefined) => {
    if (!file) return; setImporting(true); const before = snapIds();
    try {
      const env = await call(isGlobal ? '/api/piline/global/import' : '/api/piline/import', { method: 'POST', body: JSON.stringify({ workflow: JSON.parse(await file.text()), sessionId }) });
      await adoptState(scopeKey, env, sessionId); pickFresh(before); setToast({ text: tr(isGlobal ? 'toast.workflowImportedShared' : 'toast.workflowImported') });
    } catch (e: any) { toastError(setToast, e?.message || String(e), e?.code); } finally { setImporting(false); if (inputRef.current) inputRef.current.value = ''; }
  };
  const exportGraph = async (g: UiRow) => {
    try {
      const res = await call(isGlobal ? `/api/piline/global/export?graphId=${encodeURIComponent(g.id)}` : `/api/piline/export?graphId=${encodeURIComponent(g.id)}&sessionId=${encodeURIComponent(sessionId || '')}`);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' }));
      a.download = `${String(g.key || g.name || 'workflow')}.piline.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e: any) { toastError(setToast, e?.message || String(e), e?.code); }
  };
  if (editorGraph) return <div className="pl-wfws"><WorkflowEditor scope={scope} graph={editorGraph} agents={agents || []} act={act} setToast={setToast} ctx={ctx} sessionId={sessionId} surface={surface} onClose={() => setEditorGraph(null)} onPublished={(id: string) => { setEditorGraph(null); selectGraph(id); setToast({ text: tr('toast.published') }); }} /></div>;

  /* 工作区三入口固定顺序：空白创建 → 模板创建 → 导入。 */
  const createBtns = isGlobal
    ? <><button className="pl-button" disabled={importing} onClick={importClick}>{importing ? tr('workflows.importing') : tr('common.import')}</button><button className="pl-button primary" disabled={busy} onClick={createWorkflow}>{tr('workflows.newShared')}</button></>
    : <><button className="pl-button primary" disabled={busy} onClick={createWorkflow}>{tr('workflows.newBlank')}</button><button className="pl-button" disabled={busy} onClick={() => { setTplPicked(null); setTplStep('pick'); setTplOpen(true); }} aria-haspopup="dialog">{tr('workflows.newFromTemplate')}</button><button className="pl-button" disabled={importing} onClick={importClick}>{importing ? tr('workflows.importing') : tr('common.import')}</button></>;
  const groupEmpty = () => filtering ? <div className="pl-wf-group-empty">{tr('empty.workflowSearch')}</div>
    : <EmptyState className="pl-agent-empty" title={tr(isGlobal ? 'empty.workflows' : 'empty.workflowsOwn')}
      hint={<span>{tr(isGlobal ? 'empty.workflowsSwHint' : 'empty.workflowsWwHint')}</span>} actions={createBtns} />;
  const groups = isGlobal ? [{ key: 'global', title: tr('workflows.templateGroup'), list: filtered }] : [{ key: 'own', title: tr('workflows.groupOwn'), list: own }];
  const useTemplate = async (g: UiRow) => {
    const id = g.sourceId || String(g.id).replace(/^shared:graph:/, ''), before = snapIds();
    const r = await act('workflow.instantiate', { graphId: id }, false);
    if (!r.ok) return toastError(setToast, r.error, r.code);
    pickFresh(before); setToast({ text: instantiateSummary(r.data?.result, tr) }); setTplOpen(false);
  };
  const confirmTemplate = async () => { const g = tplIntro?.g; if (!g) return; setTplOpen(false); await useTemplate(g); };

  const renderPreview = () => {
    if (!active) return <EmptyState className="pl-wf-empty pl-wf-preview-empty" title={tr('empty.preview')} hint={<span>{tr('empty.previewHint')}</span>} />;
    const sharedRow = isShared(active.id), readOnly = !isGlobal && sharedRow, blocked = (Number(active.taskCount) || 0) > 0, hasWs = Boolean(latestWorkspaceSessionId());
    const checks = wfValidate({ nodes: active.nodes || [], edges: active.edges || [], defaultL1AgentId: active.defaultL1AgentId, defaultL1Name: active.defaultL1Name, sessions: active.sessions || [] }, agents || [], isGlobal ? 'global' : 'workspace');
    const l1Name = l1OwnerOf(active, agents || []).name, nodes = active.nodes || [], agentMap = agentById(agents || []);
    return (<div className="pl-wf-preview-card"><div className="pl-wf-preview-head"><div className="pl-wf-actions">
      {delPreview && delPreview.graphId === active.id ? <div className="pl-wf-del-preview" data-testid="pl-wf-del-preview"><div className="pl-dp-q">{tr('workflows.delPreviewTitle', { name: delPreview.graphName })}</div>
        <ul className="pl-wf-del-list"><li>{tr('workflows.delPreviewGraph')}</li>{(delPreview.skillsToDelete || []).length ? <li>{tr('workflows.delPreviewSkills', { list: (delPreview.skillsToDelete || []).join('、') })}</li> : null}<li>{Number(delPreview.referencedTasks) > 0 ? tr('workflows.delPreviewTasks', { n: delPreview.referencedTasks }) : tr('workflows.delPreviewNoTasks')}</li></ul>
        <div className="pl-drawer-upgrade-actions"><button className="pl-button danger" disabled={busy} onClick={() => removeGraph(active)}>{tr('workflows.delPreviewConfirm')}</button><button className="pl-button" disabled={busy} onClick={() => setDelPreview(null)}>{tr('common.cancel')}</button></div></div> : null}
      {readOnly ? <button className="pl-button primary" disabled={busy} onClick={() => copyGraph(active)}>{tr('workflows.copyToWorkspace')}</button>
        : <button className="pl-button primary" disabled={busy} onClick={() => editGraph(active)}>{tr(active.versionStatus === 'published' ? 'workflows.editNewDraft' : 'common.edit')}</button>}
      {isGlobal && !sharedRow ? <button className="pl-button" disabled={busy || !hasWs} title={tr(hasWs ? 'workflows.copyToWorkspace' : 'workflows.templateNeedWorkspace')} onClick={() => copyGraph(active)}>{tr('workflows.copyToWorkspace')}</button> : null}
      <button className="pl-button" disabled={busy} onClick={() => exportGraph(active)}>{tr('common.export')}</button>
      {!isGlobal && !sharedRow ? <button className="pl-button danger" disabled={busy} title={tr('workflows.archiveHint')} onClick={() => askRemoveGraph(active)}>{tr('workflows.archive')}</button> : null}</div></div>
      <div className="pl-wf-meta"><span className="pill">{tr('workflows.defaultL1Line', { name: l1Name || tr('common.unset') })}</span></div>
      {readOnly ? <div className="pl-wf-notice">{tr('workflows.readonlyBanner')}</div> : null}
      {nodes.length ? <div className="pl-wf-nodes" role="list">{nodes.map((n: UiRow, i: number) => {
        const marker = n.nodeRole === 'start' || n.nodeRole === 'end', title = n.name || (marker ? tr(n.nodeRole === 'start' ? 'canvas.startLabel' : 'canvas.endLabel') : tr('workflows.editor.unnamedNode'));
        if (marker) return <div className="pl-wf-node" key={n.key}><span className="idx">{String(i + 1)}</span><div className="n" title={title}>{title}</div><span className="st">{tr(n.nodeRole === 'start' ? 'workflows.preview.startRow' : 'workflows.preview.endRow')}</span></div>;
        const human = n.kind === 'human', resolved = resolveNodeAgent(n, active, agentMap, active.sessions), status = resolved.name || tr(human ? 'workflows.editor.humanGate' : 'common.unassigned');
        return <div className="pl-wf-node" key={n.key}><span className="idx">{String(i + 1)}</span><div className="n" title={title}>{title}</div><NodeKindIcon kind={human ? 'human' : 'agent'} /><span className="st" title={status}>{status}</span></div>;
      })}</div> : <div className="pl-wf-empty"><strong>{tr('workflows.editor.emptyNodes')}</strong></div>}
      {active.versionStatus !== 'published' && checks.errors.length === 0 ? <div className="pl-wf-valid"><div className="row ok">{tr('workflows.publishable')}</div></div>
        : checks.errors.length ? <div className="pl-wf-valid"><div className="row bad">{tr('workflows.fixCount', { n: checks.errors.length, first: checks.errors[0] })}</div>{!readOnly ? <button className="pl-mini" style={{ alignSelf: 'flex-start', marginTop: 2 }} onClick={() => editGraph(active)}>{tr('workflows.fixInEditor')}</button> : null}</div> : null}</div>);
  };
  const verBadge = (g: UiRow) => (g.publishedVersion ?? g.version) != null ? <span className="pl-wf-ver pl-wf-card-ver">{`v${g.publishedVersion ?? g.version}`}</span> : null;

  return (<div className="pl-wfws">
    <FilterBar className="pl-wfws-bar" search={query} onSearchChange={setQuery} searchType="text" searchClassName="pl-wf-search" searchPlaceholder={tr('workflows.searchPlaceholder')} searchAriaLabel={tr('workflows.searchPlaceholder')} segmentAriaLabel={tr('workflows.filterAria')} activeSegment={filter} onSegmentChange={setFilter} segments={[{ key: 'all', label: tr('common.all') }, { key: 'changed', label: tr('workflows.filterChanged') }]}>
      {createBtns}
      <input ref={inputRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={e => importFile(e.target.files?.[0])} /></FilterBar>
    <div className="pl-wfws-body"><div className="pl-wf-libcol" ref={libColRef}>
      {isGlobal ? <div className="pl-wf-notice">{tr('workflows.templateNote')}</div> : null}
      {filtering && !pool.length ? <EmptyState className="pl-wf-empty" title={tr('empty.workflowSearch')} hint={<span>{tr('empty.workflowSearchHint')}</span>} actions={<button className="pl-button" onClick={() => { setQuery(''); setFilter('all'); }}>{tr('workflows.clearSearch')}</button>} />
        : groups.map(gr => (<section className="pl-agent-section" key={gr.key}><SectionHead title={gr.title} count={gr.list.length} />
          {gr.list.length ? <div className="pl-wf-grid">{gr.list.map((g: UiRow) => {
            const globalCard = isGlobal || isShared(g.id);
            return <WorkflowCard key={g.id} g={g} scope={scope} cls={'pl-wf-card' + (globalCard ? ' shared' : '') + (activeId === g.id ? ' on' : '')}
              attrs={{ 'data-gid': g.id, ...pressable(() => selectGraph(g.id), { 'aria-pressed': activeId === g.id, 'aria-label': g.name, onDoubleClick: () => editGraph(g) }) }}
              badge={<>{g.publishedVersion != null ? <span className="pl-wf-ver pl-wf-card-ver">{`v${g.publishedVersion}`}</span> : <span className="pl-badge pl-wf-unpub">{tr('workflows.badgeUnpublished')}</span>}{globalCard ? templateBadge : null}</>} />;
          })}</div> : groupEmpty()}</section>))}</div>
      <div className="pl-wf-maincol"><SectionHead title={tr('workflows.previewTitle')} /><div className="pl-wf-maincol-scroll">{renderPreview()}</div></div>
      {tplOpen && !isGlobal ? (
        <TemplateModal onClose={() => setTplOpen(false)} label={tr('workflows.templatePickerTitle')}
          desc={tplStep === 'pick' ? tr('workflows.templatePickerDesc') : undefined}
          footer={tplStep === 'pick' ? (
            <>
              <button className="pl-button" disabled={busy} onClick={() => setTplOpen(false)}>{tr('common.cancel')}</button>
              <button className="pl-button primary" disabled={busy || !tplPicked} onClick={() => setTplStep('confirm')}>{tr('workflows.templateUse')}</button>
            </>) : (
            <>
              <button className="pl-button" disabled={busy} onClick={() => setTplStep('pick')}>{tr('workflows.templateBack')}</button>
              <button className="pl-button primary" disabled={busy} onClick={confirmTemplate}>{tr('workflows.templateConfirm')}</button>
            </>)}>
          {tplStep === 'pick' ? (templates.length ? (
            <div className="pl-wf-grid">{templates.map((g: UiRow) => (
              <WorkflowCard key={g.id} g={g} scope={scope} cls={'pl-wf-card' + (tplPicked === g.id ? ' on' : '')}
                attrs={{ 'data-tpl': g.id, ...pressable(() => setTplPicked(g.id), { 'aria-pressed': tplPicked === g.id, 'aria-label': g.name }) }}
                badge={<>{verBadge(g)}{templateBadge}</>}
                extra={<div className="pl-wf-meta" style={{ marginTop: 4 }}><span className="pill">{tr('workflows.nodeCount', { n: (g.nodes || []).length })}</span>
                  <span className="pill">{tr('workflows.reworkCount', { n: (g.edges || []).filter((e: UiRow) => e.kind === 'rework').length })}</span></div>} />))}</div>
          ) : <div className="pl-wf-empty"><strong>{tr('workflows.templateEmpty')}</strong></div>) : tplIntro ? (
            <>
              <div className="pl-ws-subhead" style={{ marginBottom: 0 }}><h3 style={{ margin: 0 }}>{tr('workflows.templateIntroTitle')}</h3></div>
              <div className="pl-card">
                <div className="pl-ws-subhead" style={{ marginBottom: 4 }}><h4 style={{ margin: 0 }}>{tr('workflows.templateIntroSectionWorkflow')}</h4><span className="pl-badge shared">1</span></div>
                <WorkflowCard g={tplIntro.g} scope={scope} cls="pl-wf-card" attrs={{ 'data-tpl-intro': 'workflow' }} badge={<>{verBadge(tplIntro.g)}{templateBadge}</>} />
              </div>
              <div className="pl-card">
                <div className="pl-ws-subhead" style={{ marginBottom: 4 }}><h4 style={{ margin: 0 }}>{tr('workflows.templateIntroSectionAgents')}</h4>
                  {tplIntro.missing.length ? <span className="pl-badge shared">{tplIntro.missing.length}</span> : null}</div>
                {tplIntro.missing.length ? (
                  <div className="pl-wf-agentsel-list" role="list">
                    {tplIntro.missing.map((a: UiRow) => (
                      <div key={a.id} className="pl-wf-agentsel-row" data-tpl-intro="agent"><Avatar agent={a} size={32} /><span className="who"><span className="n">{a.displayName || a.name || '?'}</span><span className="r">{a.name}</span></span>
                        <span className="tag">{tr('workflows.templateWillCreate')}</span></div>))}
                  </div>) : <div className="pl-agent-note">{tr('workflows.templateIntroNoAgents')}</div>}
                {tplIntro.reused.length ? <div className="pl-agent-note" style={{ marginTop: 6 }}>{tr('workflows.templateReused', { names: tplIntro.reused.join('、') })}</div> : null}
              </div>
            </>) : null}
        </TemplateModal>) : null}
    </div></div>);
}
