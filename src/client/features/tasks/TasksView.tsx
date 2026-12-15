import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { statusText, statusBadge, priorityBadge, relativeTime, timeTitle, owner, pressable, taskNormalNodes, taskHumanBlocked, taskAnyBlocked, taskCurrentNode, taskSegments, taskRank, taskCountText, groupAggregate, taskMatches, nodeDisplayStatus, nodeStatusText, taskStatusExtra } from '../../lib/format';
import { loadWtPrefs, saveWtPrefs } from '../../store/prefs';
import { appendToComposer } from '../../bridge/composer';
import { openAgentSession } from '../../bridge/resource';
import { StatusIcon, FoldIcon, NodeKindIcon, ChevronsIcon } from '../../components/Icons';
import { Avatar, TaskProgress } from '../../components/Avatar';
import { EscapeCatch } from '../../components/Modal';
import { TASK_COLUMN_LABELS, ColumnPicker } from '../../components/ColumnOrderEditor';
import { TaskCanvas } from '../../components/FlowCanvasCore';
import { copyToast } from '../shells/PanelShell';
import { DecisionInbox } from '../gate/DecisionInbox';
import { PipelineView } from './PipelineView';
import { TASK_COLUMN_IDS } from '../../../shared/contracts';
import { TASK_STATUS_FILTERS, ATTENTION_FLAGS, ATTENTION_LABEL, TASK_UI_STATUS, statusTone } from '../../../shared/status';
import { priorityColorKey, bulkExpandState, collapseToTasksState } from '../../../shared/task-view';
import { taskBreakpoint, metaJoin } from '../../../shared/ui-format';

const FILTERS = TASK_STATUS_FILTERS;
const ts = (v: any) => Number(new Date(v || 0)), isMarker = (n: any) => n.nodeRole === 'start' || n.nodeRole === 'end';
const nodeNo = (n: any, i: number) => (n.nodeRole === 'start' ? 'S' : n.nodeRole === 'end' ? 'E' : (n.displayId || String(i + 1)));
const nodeOwnerOf = (agents: Map<string, any>, n: any) => (n.assigneeAgentId ? agents.get(n.assigneeAgentId) : null) || (n.assigneeName ? { name: n.assigneeName, displayName: n.assigneeName } : null);
const nameOf = (a: any) => a.displayName || a.name, DASH = <span className="pl-muted">—</span>;
const TimeCell = ({ at }: any) => <span className="pl-time" title={timeTitle(at)}>{relativeTime(at) || '—'}</span>;
const StatusCell = ({ row, size }: any) => {
  const st = row.displayStatus || row.status, extra = row.displayStatus ? '' : taskStatusExtra(row);
  return <span className={'pl-tt-status ' + statusTone(st)}><StatusIcon status={st} size={size} /><span className="txt">{row.displayStatus ? nodeStatusText(st) : statusText(st)}{extra ? <span className="pl-status-extra">{' · ' + extra}</span> : null}</span></span>;
};
const EmptyBox = ({ title, hint, children }: any) => <div className="pl-empty"><strong>{title}</strong>{hint}{children}</div>;

function buildGroups(visible: any[]) {
  const map = new Map<string, { gid: string; name: string; tasks: any[]; latest: any }>();
  for (const t of visible) {
    const gid = t.graphId || 'ungrouped';
    if (!map.has(gid)) map.set(gid, { gid, name: t.graphName || tr('tasks.detail.noWorkflow'), tasks: [], latest: t.updatedAt });
    const g = map.get(gid)!; g.tasks.push(t); if (ts(t.updatedAt) > ts(g.latest)) g.latest = t.updatedAt;
  }
  const groups = Array.from(map.values());
  groups.forEach(g => g.tasks.sort((a, b) => (taskRank(a) - taskRank(b)) || ts(b.updatedAt) - ts(a.updatedAt)));
  const blocked = (g: any) => (g.tasks.some((t: any) => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0);
  return groups.sort((a, b) => blocked(b) - blocked(a) || ts(b.latest) - ts(a.latest));
}

export function TasksView(props: any) {
  const { state, agents, busy, openTask, createTask, setCanvasTaskId, canvasTask, act, ctx, setToast, sessionId } = props;
  const wsId = String(state.workspace?.id || state.workspace?.path || 'default'), bootRef = useRef<any>(null);
  if (bootRef.current === null) bootRef.current = loadWtPrefs(wsId);
  const boot = bootRef.current, bootSet = (v: any) => new Set(Array.isArray(v) ? v : []);
  const [filter, setFilter] = useState<string>(() => (TASK_STATUS_FILTERS.some(([k]) => k === boot.filter) ? boot.filter : 'all'));
  const [attFilters, setAttFilters] = useState<string[]>(() => (Array.isArray(boot.attention) ? boot.attention.filter((k: any) => (ATTENTION_FLAGS as readonly string[]).includes(k)) : []));
  const [zen, setZen] = useState<boolean>(() => boot.zen === true), [query, setQuery] = useState<string>(() => (typeof boot.query === 'string' ? boot.query : ''));
  const [colOpen, setColOpen] = useState(false), [pendingCols, setPendingCols] = useState<string[] | null>(null);
  /* 流水线视图：视图模式与所选工作流按工作区持久化（view 缺省 list）。 */
  const [view, setView] = useState<string>(() => (boot.view === 'pipeline' ? 'pipeline' : 'list')), [pipeGraph, setPipeGraph] = useState<string>(() => (typeof boot.pipelineGraph === 'string' ? boot.pipelineGraph : ''));
  const [openedWfs, setOpenedWfs] = useState<Set<string>>(() => bootSet(boot.opened)), [closedWfs, setClosedWfs] = useState<Set<string>>(() => bootSet(boot.closed));
  const [openNodes, setOpenNodes] = useState<Set<string>>(() => bootSet(boot.tasks)), [mainW, setMainW] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null), rowRefs = useRef<Map<string, HTMLElement>>(new Map()), copyTimerRef = useRef<any>(null);
  const rawCols = Array.isArray(state.taskColumns) ? state.taskColumns.filter((id: any) => (TASK_COLUMN_IDS as readonly string[]).includes(id)) : [];
  const serverColumns: string[] = rawCols.length ? rawCols : [...TASK_COLUMN_IDS], columns = pendingCols || serverColumns;
  useEffect(() => { setPendingCols(null); }, [serverColumns.join(',')]);
  const applyColumns = async (next: string[]) => { setPendingCols(next); const r = await act('task.columns.set', { columns: next }, false); if (!r.ok) setPendingCols(null); return r.ok; };
  useEffect(() => { saveWtPrefs(wsId, { filter, attention: attFilters, zen, query, view, pipelineGraph: pipeGraph, opened: [...openedWfs], closed: [...closedWfs], tasks: [...openNodes] }); }, [wsId, filter, attFilters, zen, query, view, pipeGraph, openedWfs, closedWfs, openNodes]);
  useEffect(() => () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); }, []);
  useLayoutEffect(() => {
    const el = mainRef.current; if (!el) return;
    const apply = () => setMainW(el.clientWidth || 0); apply();
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', apply); return () => window.removeEventListener('resize', apply); }
    const ro = new ResizeObserver(apply); ro.observe(el); return () => ro.disconnect();
  }, [canvasTask]);

  const bp = taskBreakpoint(mainW);
  if (canvasTask) return <div ref={mainRef} className={'pl-tv ' + bp}><TaskCanvas task={canvasTask} agents={agents} onClose={() => setCanvasTaskId(null)} backLabel={tr('nav.backTasks')} /></div>;

  const tasks = state.tasks || [], q = query.trim().toLowerCase(), tableWide = mainW >= 720;
  const activeAtt = new Set(attFilters);
  /* v0.4.0 M3：状态组（全部/进行中/暂停中/已完成/已终止）+ 关注标记可多选叠加（标记之间取并集，再与状态组取交集）。 */
  const visible = tasks.filter((t: any) => {
    if (filter !== 'all' && t.status !== (TASK_UI_STATUS as Record<string, string>)[filter]) return false;
    if (activeAtt.size && !((t.attention || []) as string[]).some((k: string) => activeAtt.has(k))) return false;
    return taskMatches(t, q);
  });
  const toggleAtt = (k: string) => setAttFilters((p: string[]) => (p.includes(k) ? p.filter(x => x !== k) : [...p, k]));
  const groups = buildGroups(visible);
  const wfOpen = (grp: any) => (closedWfs.has(grp.gid) ? false : openedWfs.has(grp.gid) ? true : grp.tasks.some((t: any) => t.status !== 'done' && t.status !== 'terminated'));
  const toggleWf = (gid: string) => {
    const open = wfOpen(groups.find(x => x.gid === gid) || { gid, tasks: [] }), flip = (p: Set<string>, add: boolean) => { const n = new Set(p); add ? n.add(gid) : n.delete(gid); return n; };
    setOpenedWfs(p => flip(p, !open)); setClosedWfs(p => flip(p, open));
  };
  const setRowRef = (id: string) => (el: HTMLElement | null) => { if (el) rowRefs.current.set(id, el); else rowRefs.current.delete(id); };
  const scrollToTask = (t: any) => t && requestAnimationFrame(() => requestAnimationFrame(() => { try { rowRefs.current.get(t.id)?.scrollIntoView?.({ block: 'nearest' }); } catch {} }));
  const isHuman = (t: any) => taskHumanBlocked(t).length > 0, isAny = (t: any) => taskAnyBlocked(t);
  const applyBulk = (st: any) => { setOpenedWfs(new Set(st.openedGroups)); setClosedWfs(new Set(st.closedGroups)); setOpenNodes(new Set(st.openNodes)); };
  const toggleTaskNodes = (t: any, e?: React.MouseEvent) => { if (e) e.stopPropagation(); setOpenNodes(p => { const n = new Set(p); n.has(t.id) ? n.delete(t.id) : n.add(t.id); return n; }); };
  const copyTaskId = (t: any) => { const id = String(t.displayId || ''); return copyToast(id, setToast, tr('toast.taskIdCopied', { id }), tr('toast.taskIdCopyFailed')); };
  const scheduleCopyId = (t: any, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); if (copyTimerRef.current) clearTimeout(copyTimerRef.current); copyTimerRef.current = setTimeout(() => { copyTimerRef.current = null; copyTaskId(t); }, 250); };
  const insertTaskRef = (t: any, e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault(); if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
    const r: any = appendToComposer(ctx, sessionId, `${t.displayId} ${t.title}`);
    setToast?.(r.ok ? { text: tr('toast.taskIdInserted', { id: t.displayId }) } : { text: tr(r.reason === 'no-session' ? 'tasks.insertNoSession' : 'toast.taskIdInsertFailed'), kind: 'error' });
  };
  const onRowActivate = (t: any, hasNodes: boolean) => (e: React.MouseEvent) => {
    if (hasNodes && !(e.target as HTMLElement | null)?.closest?.('.pl-tt-title,.pl-tc-title,.pl-tt-exp,.pl-id-copy,.pl-tsub-agent')) toggleTaskNodes(t, e);
  };

  const leadOf = (t: any) => agents.get(t.l1AgentId) || agents.get(taskNormalNodes(t).find((n: any) => n.assigneeAgentId)?.assigneeAgentId);
  const idBtn = (t: any) => <button type="button" className="pl-id pl-id-copy" title={tr('tasks.copyIdTitle')} aria-label={tr('tasks.copyIdAria', { id: t.displayId })} onClick={e => scheduleCopyId(t, e)} onDoubleClick={e => insertTaskRef(t, e)}>{t.displayId}</button>;
  const expBtn = (t: any, open: boolean, hasNodes: boolean, cls = 'pl-tt-exp') => {
    const aria = tr(open ? 'tasks.rowCollapseAria' : 'tasks.rowExpandAria', { id: t.displayId });
    return <button className={cls} aria-expanded={open} disabled={!hasNodes} aria-label={aria} title={aria} onClick={e => toggleTaskNodes(t, e)}><FoldIcon open={open} size={14} /></button>;
  };

  const taskCell = (id: string, t: any, cur: any, lead: any) => {
    if (id === 'id') return idBtn(t);
    if (id === 'title') return <button className="pl-tt-title" onClick={() => openTask(t)} title={t.title}>{t.title}</button>;
    if (id === 'priority') { const k = priorityColorKey(t.priority), pri = priorityBadge(t.priority); return k && pri ? <span className={'pl-pri ' + k}>{pri}</span> : DASH; }
    if (id === 'module') return (t.module && <span className="pl-module" title={t.module}>{t.module}</span>) || DASH;
    if (id === 'stage') return (cur && <span className={'pl-tt-cur ' + statusTone(nodeDisplayStatus(cur))} title={cur.name}>{cur.name}</span>) || DASH;
    if (id === 'owner') return (lead && owner(lead, null, 22)) || DASH;
    if (id === 'progress') return <TaskProgress task={t} />;
    if (id === 'updated') return <TimeCell at={t.updatedAt} />;
    if (id === 'status') return <StatusCell row={t} size={16} />;
    return null;
  };
  const nodeTableCell = (id: string, n: any, i: number) => {
    if (id === 'id') return <span className="pl-tsub-no">{nodeNo(n, i)}</span>;
    if (id === 'title') return <span className="pl-tsub-name" title={n.name}>{n.name}{isMarker(n) ? null : <NodeKindIcon kind={n.kind} size={10} />}</span>;
    if (id === 'owner') {
      const who = nodeOwnerOf(agents, n); if (!who) return DASH;
      const sid = n.assigneeRuntimeSessionId || '', label = nameOf(who);
      return <button className="pl-tsub-agent" type="button" disabled={!sid} title={tr(sid ? 'tasks.detail.openSession' : 'tasks.nodeNoSession')} aria-label={sid ? tr('tasks.openNodeSession', { name: label }) : tr('tasks.nodeNoSession')} onClick={e => { e.stopPropagation(); openAgentSession(ctx, sid); }}><Avatar agent={who} size={22} /><span className="nm2">{label}</span></button>;
    }
    if (id === 'status') return <StatusCell row={n} size={13} />;
    if (id === 'updated') return <TimeCell at={n.updatedAt} />;
    return null;
  };

  const groupHeadProps = (grp: any, cls: string) => ({ className: cls, ...(pressable(() => toggleWf(grp.gid), { 'aria-expanded': wfOpen(grp), 'aria-label': tr(wfOpen(grp) ? 'tasks.collapseGroup' : 'tasks.expandGroup', { name: grp.name }) }) as any) });
  const groupHeadInner = (grp: any) => { const agg = groupAggregate(grp.tasks); return <><span className="pl-chev-btn" aria-hidden="true"><FoldIcon open={wfOpen(grp)} size={13} /></span><span className="pl-wf-name">{grp.name}</span><span className="pl-count">{taskCountText(grp.tasks.length)}</span>{agg ? <span className="pl-agg">{agg}</span> : null}</>; };

  const zenRows = tasks.map((t: any) => ({ t, nodes: (t.nodes || []).filter((n: any) => n.nodeRole === 'normal' && (n.status === 'blocked' || n.status === 'running')) })).filter((x: any) => x.nodes.length).sort((a: any, b: any) => ts(b.t.updatedAt) - ts(a.t.updatedAt));
  const emptyAction = (label: string, primary: boolean, onClick: () => void) => <div style={{ marginTop: 10 }}><button className={'pl-button' + (primary ? ' primary' : '')} onClick={onClick}>{tr(label)}</button></div>;
  const cell = (id: string, node: React.ReactNode) => <td key={id} className={'pl-ttc-' + id}>{node}</td>;

  return (<div ref={mainRef} className={'pl-tv ' + bp}>
    <DecisionInbox state={state} act={act} busy={busy} openTask={openTask} />
    <div className="pl-task-toolbar">
      <div className="pl-seg" role="group">{FILTERS.map(([key, label]) => <button key={key} className={filter === key && !zen ? 'on' : ''} disabled={zen} aria-pressed={filter === key && !zen} onClick={() => setFilter(key)}>{tr(label)}</button>)}</div>
      <div className="pl-seg pl-attn-seg" role="group" aria-label={tr('tasks.attention.label')}>{ATTENTION_FLAGS.map(k => <button key={k} className={attFilters.includes(k) && !zen ? 'on' : ''} disabled={zen} aria-pressed={attFilters.includes(k) && !zen} title={tr(ATTENTION_LABEL[k])} onClick={() => toggleAtt(k)}>{tr(ATTENTION_LABEL[k])}</button>)}</div>
      <span className="pl-spacer" />
      <button className={'pl-zen' + (zen ? ' on' : '')} aria-pressed={zen} onClick={() => setZen(v => !v)} title={tr('tasks.zenHintTitle')}><span className="lbl">{tr('tasks.zen')}</span></button>
      <button className="pl-button pl-icon-btn" disabled={zen} title={tr('common.expandAll')} aria-label={tr('common.expandAll')} onClick={() => applyBulk(bulkExpandState(groups.flatMap(g => g.tasks), groups.map(g => g.gid)))}><ChevronsIcon up={false} /></button>
      <button className="pl-button pl-icon-btn" disabled={zen} title={tr('tasks.collapseToTasks')} aria-label={tr('tasks.collapseToTasks')} onClick={() => applyBulk(collapseToTasksState(groups.map(g => g.gid)))}><ChevronsIcon up={true} /></button>
      {tableWide ? <div className="pl-addwrap"><button className="pl-button pl-coltoggle" aria-haspopup="dialog" aria-expanded={colOpen} title={tr('tasks.colButton')} disabled={busy} onClick={() => setColOpen(v => !v)}>{tr('tasks.colButton')}</button>{colOpen ? <ColumnPicker columns={columns} onApply={applyColumns} onClose={() => setColOpen(false)} /> : null}</div> : null}
      <button className="pl-button primary" disabled={busy} onClick={createTask}>{tr('tasks.newTask')}</button>
      <div className="pl-seg" role="group" aria-label={tr('pipeline.viewLabel')}><button className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>{tr('pipeline.viewList')}</button><button className={view === 'pipeline' ? 'on' : ''} aria-pressed={view === 'pipeline'} onClick={() => setView('pipeline')}>{tr('pipeline.viewPipeline')}</button></div></div>
    {colOpen ? <EscapeCatch onEscape={() => setColOpen(false)} /> : null}
    {!zen ? <div className="pl-task-searchrow"><input className="pl-input pl-task-search" type="search" value={query} disabled={zen} placeholder={tr('tasks.searchPlaceholder')} aria-label={tr('tasks.searchPlaceholder')} onChange={e => setQuery(e.target.value)} /></div> : null}
    {zen ? (<><div className="pl-zen-note">{tr('tasks.zenHint')}</div>
      {zenRows.length ? zenRows.map(({ t, nodes }: any) => (<div className="pl-zen-task" key={t.id}>
        <button className="pl-zen-task-head" onClick={() => openTask(t)} title={t.title}><span className="pl-id">{t.displayId}</span><span className="t">{t.title}</span><span className="wf">{t.graphName || ''}</span></button>
        {nodes.map((n: any) => { const a = agents.get(n.assigneeAgentId), st = nodeDisplayStatus(n); return <div className="pl-zen-node" key={n.id}><StatusIcon status={st} size={14} /><span className="nm" title={n.name}>{n.name}</span><span className={'st ' + statusTone(st)}>{nodeStatusText(st)}</span>{a ? owner(a, null) : <span className="pl-muted">{tr('canvas.unassigned')}</span>}<TimeCell at={n.updatedAt} /></div>; })}</div>
      )) : (<EmptyBox title={tr('tasks.zenEmpty')} hint={tr('tasks.zenHint')}><div className="pl-empty-actions"><button className="pl-button" onClick={() => { setZen(false); setFilter('all'); }}>{tr('tasks.zenShowAll')}</button><button className="pl-button" onClick={() => setZen(false)}>{tr('tasks.zenExit')}</button></div></EmptyBox>)}</>
    ) : view === 'pipeline' ? <PipelineView tasks={visible} graphs={state.graphs || []} agents={agents} preferredId={pipeGraph} onSelect={setPipeGraph} openTask={openTask} copyId={copyTaskId} />
    : !tasks.length ? <EmptyBox title={tr('empty.tasksAll')} hint={tr('empty.tasksAllHint')}>{emptyAction('tasks.newTask', true, createTask)}</EmptyBox>
    : !visible.length ? <EmptyBox title={tr('tasks.emptyFilter')} hint={tr('tasks.emptyFilterHint')}>{emptyAction('tasks.clearFilter', false, () => { setFilter('all'); setAttFilters([]); setQuery(''); })}</EmptyBox>
    : tableWide ? (<div className="pl-card"><table className="pl-ttable"><colgroup><col className="pl-ttc-exp" />{columns.map(id => <col key={id} className={'pl-ttc-' + id} />)}</colgroup>
      <thead><tr><th className="pl-ttc-exp" aria-hidden="true" />{columns.map(id => <th key={id} className={'pl-ttc-' + id} scope="col">{tr((TASK_COLUMN_LABELS as Record<string, string>)[id])}</th>)}</tr></thead><tbody>
      {groups.map(grp => (<React.Fragment key={'g-' + grp.gid}><tr className="pl-wf"><td colSpan={columns.length + 1}><div {...groupHeadProps(grp, 'pl-flex')}>{groupHeadInner(grp)}</div></td></tr>
        {wfOpen(grp) ? grp.tasks.map(t => {
          const cur = taskCurrentNode(t), lead = leadOf(t), open = openNodes.has(t.id), hasNodes = (t.nodes || []).length > 0;
          return <React.Fragment key={t.id}><tr className="pl-task-row" ref={setRowRef(t.id)} onClick={onRowActivate(t, hasNodes)}><td className="pl-ttc-exp">{expBtn(t, open, hasNodes)}</td>{columns.map(id => cell(id, taskCell(id, t, cur, lead)))}</tr>
            {open && hasNodes ? (t.nodes || []).map((n: any, i: number) => { const st = nodeDisplayStatus(n); return <tr key={n.id || i} className={'pl-tsub-row' + (st === 'running' || st === 'blocked' || st === 'awaiting' ? ' on' : '') + (st === 'completed' || st === 'unexecuted' ? ' dim' : '')}><td className="pl-ttc-exp" />{columns.map(id => cell(id, nodeTableCell(id, n, i)))}</tr>; }) : null}</React.Fragment>;
        }) : null}</React.Fragment>))}</tbody></table></div>
    ) : groups.map(grp => (<div className="pl-task-group" key={grp.gid}><div {...groupHeadProps(grp, 'pl-group-head')}>{groupHeadInner(grp)}</div>
      {wfOpen(grp) ? grp.tasks.map(t => {
        const cur = taskCurrentNode(t), lead = leadOf(t), open = openNodes.has(t.id), nodes = t.nodes || [], hasNodes = nodes.length > 0, st = taskSegments(t);
        return <div className="pl-task-card" key={t.id} ref={setRowRef(t.id)} onClick={onRowActivate(t, hasNodes)}>{expBtn(t, open, hasNodes, 'pl-tt-exp pl-tc-exp')}
          <button className="pl-tc-title" onClick={() => openTask(t)} title={t.title}>{t.title}</button><div className="pl-tc-top">{statusBadge(t.status)}{taskStatusExtra(t) ? <span className="pl-status-extra">{taskStatusExtra(t)}</span> : null}<TimeCell at={t.updatedAt} /></div>
          <div className="pl-tc-meta" title={metaJoin([cur ? cur.name : '', lead ? nameOf(lead) : ''])}>{idBtn(t)}{cur ? <><span className="sep">·</span><span className="cur" title={cur.name}>{cur.name}</span></> : null}{lead ? <><span className="sep">·</span>{owner(lead, null, 18)}</> : null}</div><span className="pl-tc-prog">{`${st.done}/${st.total}`}</span>
          {open && hasNodes ? <div className="pl-tc-subs">{nodes.map((n: any, i: number) => {
            const who = nodeOwnerOf(agents, n), label = who ? nameOf(who) : '', st = nodeDisplayStatus(n);
            return <div key={n.id || i} className={'pl-subrow compact' + (st === 'completed' || st === 'unexecuted' ? ' dim' : '')}>
              <span className="no">{nodeNo(n, i)}</span><span className="nm" title={n.name}>{n.name}</span><span className="kind">{isMarker(n) ? null : <NodeKindIcon kind={n.kind} size={12} iconOnly />}</span>
              {who ? <span className="who" title={label}><Avatar agent={who} size={18} /><span className="nm2">{label}</span></span> : <span className="who" />}
              <span className={'stt ' + statusTone(st)}><StatusIcon status={st} size={12} /></span><TimeCell at={n.updatedAt} /></div>; })}</div> : null}</div>; }) : null}</div>))}</div>); }
