import React, { useState, useEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { statusBadge, owner, pressable, TimeCell, StatusCell, PriorityCell, taskNormalNodes, taskHumanBlocked, taskAnyBlocked, taskCurrentNode, taskSegments, taskRank, taskCountText, groupAggregate, taskMatches, nodeDisplayStatus, taskStatusExtra } from '../../lib/format';
import { loadWtPrefs, saveWtPrefs, loadTreeUi, saveTreeUi } from '../../store/prefs';
import { appendToComposer } from '../../bridge/resource';
import { openAgentSession } from '../../bridge/resource';
import { StatusIcon, FoldIcon, NodeKindIcon, ChevronsIcon, WsChevron } from '../../components/Icons';
import { Avatar, TaskProgress } from '../../components/Avatar';
import { EscapeCatch } from '../../components/Modal';
import { TASK_COLUMN_LABELS, ColumnPicker } from '../../components/ColumnOrderEditor';
import { useResize, useOutsideClose } from '../../store/piline-store';
import { usePanel } from '../../store/panel-context';
import { AgentTree } from '../agents/AgentTree';
import { TaskCanvas } from '../../components/FlowCanvasCore';
import { copyToast } from '../shells/PanelShell';
import { DecisionInbox } from '../gate/DecisionPanel';
import { PipelineView } from './PipelineView';
import { TASK_COLUMN_IDS } from '../../../shared/contracts';
import { isClosedTaskStatus, taskStatusOf, statusTone, TASK_STATUSES, TASK_STATUS_LABEL } from '../../../shared/status';
import type { TaskStatus } from '../../../shared/status';
import { isAllStatuses, matchesTaskFilter, nextFilterOnZenClick, nextZenMode, readTaskFilterPrefs, reconcileTaskFilter, resetTaskFilter, toggleAllStatuses, toggleStatus, zenAfterStatusChange, ZEN_MODE_LABEL } from '../../lib/task-logic';
import type { ZenMode } from '../../lib/task-logic';
import { bulkExpandState, collapseToTasksState } from '../../lib/task-logic';
import { taskBreakpoint, metaJoin } from '../../lib/text-utils';
import type { UiRow } from '../../lib/types';

const ts = (v: any) => Number(new Date(v || 0)), isMarker = (n: any) => n.nodeRole === 'start' || n.nodeRole === 'end';
const nodeNo = (n: UiRow, i: number) => (n.nodeRole === 'start' ? 'S' : n.nodeRole === 'end' ? 'E' : (n.displayId || String(i + 1)));
const nodeOwnerOf = (agents: Map<string, any>, n: UiRow) => (n.assigneeAgentId ? agents.get(n.assigneeAgentId) : null) || (n.assigneeName ? { name: n.assigneeName, displayName: n.assigneeName } : null);
const nameOf = (a: UiRow) => a.displayName || a.name, DASH = <span className="pl-muted">—</span>;
const EmptyBox = ({ title, hint, children }: UiRow) => <div className="pl-empty"><strong>{title}</strong>{hint}{children}</div>;

function buildGroups(visible: UiRow[]) {
  const map = new Map<string, { gid: string; name: string; tasks: UiRow[]; latest: UiRow }>();
  for (const t of visible) {
    const gid = t.graphId || 'ungrouped';
    if (!map.has(gid)) map.set(gid, { gid, name: t.graphName || tr('tasks.detail.noWorkflow'), tasks: [], latest: t.updatedAt });
    const g = map.get(gid)!; g.tasks.push(t); if (ts(t.updatedAt) > ts(g.latest)) g.latest = t.updatedAt;
  }
  const groups = Array.from(map.values());
  groups.forEach(g => g.tasks.sort((a, b) => (taskRank(a) - taskRank(b)) || ts(b.updatedAt) - ts(a.updatedAt)));
  const blocked = (g: UiRow) => (g.tasks.some((t: UiRow) => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0);
  return groups.sort((a, b) => blocked(b) - blocked(a) || ts(b.latest) - ts(a.latest));
}

export function TasksView(props: UiRow) {
  const panel = usePanel();
  const state = props.state ?? panel?.state, agents = props.agents ?? panel?.agents ?? new Map();
  const busy = props.busy ?? panel?.busy ?? false, act = props.act ?? panel?.act, ctx = props.ctx ?? panel?.ctx;
  const setToast = props.setToast ?? panel?.setToast, sessionId = props.sessionId ?? panel?.sessionId;
  const { openTask, createTask, setCanvasTaskId, canvasTask } = props;
  const wsId = String(state.workspace?.id || state.workspace?.path || 'default'), bootRef = useRef<any>(null);
  if (bootRef.current === null) bootRef.current = loadWtPrefs(wsId);
  const boot = bootRef.current, bootSet = (v: UiRow) => new Set(Array.isArray(v) ? v : []);
  /* 筛选状态：状态多选 statusSet + 聚焦档位 zenMode（两者联动，规则在 shared/task-filter）；
     旧的 filter / attention / zen 只在读入时迁移（readTaskFilterPrefs）并自洽归一（reconcileTaskFilter），写回只写新字段。 */
  const [filter0] = useState(() => reconcileTaskFilter(readTaskFilterPrefs(boot)));
  const [statusSet, setStatusSetRaw] = useState<TaskStatus[]>(filter0.statusSet);
  const [zenMode, setZenMode] = useState<ZenMode>(filter0.zenMode), [query, setQuery] = useState<string>(() => (typeof boot.query === 'string' ? boot.query : ''));
  /* 手动改下拉：改成待办三件套 → 聚焦进「待办」，改成别的组合 → 聚焦回「关」。 */
  const setStatusSet = (next: TaskStatus[]) => { setStatusSetRaw(next); setZenMode(zenAfterStatusChange(zenMode, next)); };
  const [colOpen, setColOpen] = useState(false), [pendingCols, setPendingCols] = useState<string[] | null>(null);
  /* 看板视图（代码内沿用 pipeline 命名）：视图模式与所选工作流按工作区持久化（view 缺省 list）。 */
  const [view, setView] = useState<string>(() => (boot.view === 'pipeline' ? 'pipeline' : 'list')), [pipeGraph, setPipeGraph] = useState<string>(() => (typeof boot.pipelineGraph === 'string' ? boot.pipelineGraph : ''));
  const [openedWfs, setOpenedWfs] = useState<Set<string>>(() => bootSet(boot.opened)), [closedWfs, setClosedWfs] = useState<Set<string>>(() => bootSet(boot.closed));
  const [openNodes, setOpenNodes] = useState<Set<string>>(() => bootSet(boot.tasks)), [mainW, setMainW] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null), rowRefs = useRef<Map<string, HTMLElement>>(new Map()), copyTimerRef = useRef<any>(null);
  const rawCols = Array.isArray(state.taskColumns) ? state.taskColumns.filter((id: any) => (TASK_COLUMN_IDS as readonly string[]).includes(id)) : [];
  const serverColumns: string[] = rawCols.length ? rawCols : [...TASK_COLUMN_IDS], columns = pendingCols || serverColumns;
  useEffect(() => { setPendingCols(null); }, [serverColumns.join(',')]);
  const applyColumns = async (next: string[]) => { setPendingCols(next); const r = await act('task.columns.set', { columns: next }, false); if (!r.ok) setPendingCols(null); return r.ok; };
  useEffect(() => { saveWtPrefs(wsId, { statusSet, zenMode, query, view, pipelineGraph: pipeGraph, opened: [...openedWfs], closed: [...closedWfs], tasks: [...openNodes] }); }, [wsId, statusSet, zenMode, query, view, pipeGraph, openedWfs, closedWfs, openNodes]);  useEffect(() => () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); }, []);
  useResize(mainRef, () => setMainW(mainRef.current?.clientWidth || 0), [canvasTask]);

  const bp = taskBreakpoint(mainW);
  if (canvasTask) return <div ref={mainRef} className={'pl-tv ' + bp}><TaskCanvas task={canvasTask} agents={agents} onClose={() => setCanvasTaskId(null)} backLabel={tr('nav.backTasks')} /></div>;

  const tasks = state.tasks || [], q = query.trim().toLowerCase(), tableWide = mainW >= 720;
  /* 状态多选 × ZEN 档位的叠加规则在 shared/task-filter（matchesTaskFilter），再与搜索词取交集。 */
  const visible = tasks.filter((t: UiRow) => matchesTaskFilter(t, statusSet, zenMode) && taskMatches(t, q));
  const groups = buildGroups(visible);
  const wfOpen = (grp: UiRow) => (closedWfs.has(grp.gid) ? false : openedWfs.has(grp.gid) ? true : grp.tasks.some((t: UiRow) => !isClosedTaskStatus(taskStatusOf(t))));
  const toggleWf = (gid: string) => {
    const open = wfOpen(groups.find(x => x.gid === gid) || { gid, tasks: [] }), flip = (p: Set<string>, add: boolean) => { const n = new Set(p); add ? n.add(gid) : n.delete(gid); return n; };
    setOpenedWfs(p => flip(p, !open)); setClosedWfs(p => flip(p, open));
  };
  const setRowRef = (id: string) => (el: HTMLElement | null) => { if (el) rowRefs.current.set(id, el); else rowRefs.current.delete(id); };
  const applyBulk = (st: UiRow) => { setOpenedWfs(new Set(st.openedGroups)); setClosedWfs(new Set(st.closedGroups)); setOpenNodes(new Set(st.openNodes)); };
  const toggleTaskNodes = (t: UiRow, e?: React.MouseEvent) => { if (e) e.stopPropagation(); setOpenNodes(p => { const n = new Set(p); n.has(t.id) ? n.delete(t.id) : n.add(t.id); return n; }); };
  const copyTaskId = (t: UiRow) => { const id = String(t.displayId || ''); return copyToast(id, setToast, tr('toast.taskIdCopied', { id }), tr('toast.taskIdCopyFailed')); };
  const scheduleCopyId = (t: UiRow, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); if (copyTimerRef.current) clearTimeout(copyTimerRef.current); copyTimerRef.current = setTimeout(() => { copyTimerRef.current = null; copyTaskId(t); }, 250); };
  const insertTaskRef = (t: UiRow, e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault(); if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
    const r: UiRow = appendToComposer(ctx, sessionId, `${t.displayId} ${t.title}`);
    setToast?.(r.ok ? { text: tr('toast.taskIdInserted', { id: t.displayId }) } : { text: tr(r.reason === 'no-session' ? 'tasks.insertNoSession' : 'toast.taskIdInsertFailed'), kind: 'error' });
  };
  const onRowActivate = (t: UiRow, hasNodes: boolean) => (e: React.MouseEvent) => {
    if (hasNodes && !(e.target as HTMLElement | null)?.closest?.('.pl-tt-title,.pl-tc-title,.pl-tt-exp,.pl-id-copy,.pl-tsub-agent')) toggleTaskNodes(t, e);
  };

  const leadOf = (t: UiRow) => agents.get(t.l1AgentId) || agents.get(taskNormalNodes(t).find((n: UiRow) => n.assigneeAgentId)?.assigneeAgentId);
  const idBtn = (t: UiRow) => <button type="button" className="pl-id pl-id-copy" title={tr('tasks.copyIdTitle')} aria-label={tr('tasks.copyIdAria', { id: t.displayId })} onClick={e => scheduleCopyId(t, e)} onDoubleClick={e => insertTaskRef(t, e)}>{t.displayId}</button>;
  const expBtn = (t: UiRow, open: boolean, hasNodes: boolean, cls = 'pl-tt-exp') => {
    const aria = tr(open ? 'tasks.rowCollapseAria' : 'tasks.rowExpandAria', { id: t.displayId });
    return <button className={cls} aria-expanded={open} disabled={!hasNodes} aria-label={aria} title={aria} onClick={e => toggleTaskNodes(t, e)}><FoldIcon open={open} size={14} /></button>;
  };

  const nodeWho = (n: UiRow) => { const who = nodeOwnerOf(agents, n); return { who, label: who ? nameOf(who) : '' }; };
  const taskCell = (id: string, t: UiRow, cur: UiRow, lead: UiRow) => {
    if (id === 'id') return idBtn(t);
    if (id === 'title') return <button className="pl-tt-title" onClick={() => openTask(t)} title={t.title}>{t.title}</button>;
    if (id === 'priority') return PriorityCell({ priority: t.priority }) || DASH;
    if (id === 'module') return (t.module && <span className="pl-module" title={t.module}>{t.module}</span>) || DASH;
    if (id === 'stage') return (cur && <span className={'pl-tt-cur ' + statusTone(nodeDisplayStatus(cur))} title={cur.name}>{cur.name}</span>) || DASH;
    if (id === 'owner') return (lead && owner(lead, null, 22)) || DASH;
    if (id === 'progress') return <TaskProgress task={t} />;
    if (id === 'updated') return <TimeCell at={t.updatedAt} />;
    if (id === 'status') return <StatusCell row={t} size={16} />;
    return null;
  };
  const nodeTableCell = (id: string, n: UiRow, i: number) => {
    if (id === 'id') return <span className="pl-tsub-no">{nodeNo(n, i)}</span>;
    if (id === 'title') return <span className="pl-tsub-name" title={n.name}>{n.name}{isMarker(n) ? null : <NodeKindIcon kind={n.kind} size={10} />}</span>;
    if (id === 'owner') {
      const { who, label } = nodeWho(n); if (!who) return DASH;
      const sid = n.assigneeRuntimeSessionId || '';
      return <button className="pl-tsub-agent" type="button" disabled={!sid} title={tr(sid ? 'tasks.detail.openSession' : 'tasks.nodeNoSession')} aria-label={sid ? tr('tasks.openNodeSession', { name: label }) : tr('tasks.nodeNoSession')} onClick={e => { e.stopPropagation(); openAgentSession(ctx, sid); }}><Avatar agent={who} size={22} /><span className="nm2">{label}</span></button>;
    }
    if (id === 'status') return <StatusCell row={n} size={13} />;
    if (id === 'updated') return <TimeCell at={n.updatedAt} />;
    return null;
  };

  const groupHeadProps = (grp: UiRow, cls: string) => ({ className: cls, ...(pressable(() => toggleWf(grp.gid), { 'aria-expanded': wfOpen(grp), 'aria-label': tr(wfOpen(grp) ? 'tasks.collapseGroup' : 'tasks.expandGroup', { name: grp.name }) }) as any) });
  const groupHeadInner = (grp: UiRow) => { const agg = groupAggregate(grp.tasks); return <><span className="pl-chev-btn" aria-hidden="true"><FoldIcon open={wfOpen(grp)} size={13} /></span><span className="pl-wf-name">{grp.name}</span><span className="pl-count">{taskCountText(grp.tasks.length)}</span>{agg ? <span className="pl-agg">{agg}</span> : null}</>; };

  const emptyAction = (label: string, primary: boolean, onClick: () => void) => <div style={{ marginTop: 10 }}><button className={'pl-button' + (primary ? ' primary' : '')} onClick={onClick}>{tr(label)}</button></div>;
  const cell = (id: string, node: React.ReactNode) => <td key={id} className={'pl-ttc-' + id}>{node}</td>;

  /* 列表 / 看板切换：放在 spacer 之后、全部展开按钮左侧（筛选区不再有分段控件）。 */
  const viewSeg = <div className="pl-seg" role="group" aria-label={tr('pipeline.viewLabel')}><button className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>{tr('pipeline.viewList')}</button><button className={view === 'pipeline' ? 'on' : ''} aria-pressed={view === 'pipeline'} onClick={() => setView('pipeline')}>{tr('pipeline.viewPipeline')}</button></div>;
  return (<div ref={mainRef} className={'pl-tv ' + bp + (view === 'pipeline' ? ' pl-tv-pipe' : '')}>
    <DecisionInbox state={state} act={act} busy={busy} openTask={openTask} />
    <div className="pl-task-toolbar">
      <StatusFilterMenu statusSet={statusSet} onChange={setStatusSet} locked={zenMode === 'focus'} />
      <ZenButton mode={zenMode} onChange={() => { const n = nextFilterOnZenClick({ statusSet, zenMode }); setStatusSetRaw(n.statusSet); setZenMode(n.zenMode); }} />
      <span className="pl-spacer" />
      {viewSeg}
      <button className="pl-button pl-icon-btn" title={tr('common.expandAll')} aria-label={tr('common.expandAll')} onClick={() => applyBulk(bulkExpandState(groups.flatMap(g => g.tasks), groups.map(g => g.gid)))}><ChevronsIcon up={false} /></button>
      <button className="pl-button pl-icon-btn" title={tr('tasks.collapseToTasks')} aria-label={tr('tasks.collapseToTasks')} onClick={() => applyBulk(collapseToTasksState(groups.map(g => g.gid)))}><ChevronsIcon up={true} /></button>
      {tableWide ? <div className="pl-addwrap"><button className="pl-button pl-coltoggle" aria-haspopup="dialog" aria-expanded={colOpen} title={tr('tasks.colButton')} disabled={busy} onClick={() => setColOpen(v => !v)}>{tr('tasks.colButton')}</button>{colOpen ? <ColumnPicker columns={columns} onApply={applyColumns} onClose={() => setColOpen(false)} /> : null}</div> : null}
      <button className="pl-button primary" disabled={busy} onClick={createTask}>{tr('tasks.newTask')}</button></div>
    {colOpen ? <EscapeCatch onEscape={() => setColOpen(false)} /> : null}
    <div className="pl-task-searchrow"><input className="pl-input pl-task-search" type="search" value={query} placeholder={tr('tasks.searchPlaceholder')} aria-label={tr('tasks.searchPlaceholder')} onChange={e => setQuery(e.target.value)} /></div>
    {!tasks.length ? <EmptyBox title={tr('empty.tasksAll')} hint={tr('empty.tasksAllHint')}>{emptyAction('tasks.newTask', true, createTask)}</EmptyBox>
    : view === 'pipeline' ? <PipelineView tasks={visible} graphs={state.graphs || []} agents={agents} preferredId={pipeGraph} onSelect={setPipeGraph} openTask={openTask} copyId={copyTaskId} />
    : !visible.length ? <EmptyBox title={tr(zenMode === 'focus' ? 'tasks.emptyFocus' : 'tasks.emptyFilter')} hint={tr('tasks.emptyFilterHint')}>{emptyAction('tasks.clearFilter', false, () => { setStatusSet(resetTaskFilter().statusSet); setZenMode('off'); setQuery(''); })}</EmptyBox>    : tableWide ? (<div className="pl-card"><table className="pl-ttable"><colgroup><col className="pl-ttc-exp" />{columns.map(id => <col key={id} className={'pl-ttc-' + id} />)}</colgroup>
      <thead><tr><th className="pl-ttc-exp" aria-hidden="true" />{columns.map(id => <th key={id} className={'pl-ttc-' + id} scope="col">{tr((TASK_COLUMN_LABELS as Record<string, string>)[id])}</th>)}</tr></thead><tbody>
      {groups.map(grp => (<React.Fragment key={'g-' + grp.gid}><tr className="pl-wf"><td colSpan={columns.length + 1}><div {...groupHeadProps(grp, 'pl-flex')}>{groupHeadInner(grp)}</div></td></tr>
        {wfOpen(grp) ? grp.tasks.map(t => {
          const cur = taskCurrentNode(t), lead = leadOf(t), open = openNodes.has(t.id), hasNodes = (t.nodes || []).length > 0;
          return <React.Fragment key={t.id}><tr className="pl-task-row" ref={setRowRef(t.id)} onClick={onRowActivate(t, hasNodes)}><td className="pl-ttc-exp">{expBtn(t, open, hasNodes)}</td>{columns.map(id => cell(id, taskCell(id, t, cur, lead)))}</tr>
            {open && hasNodes ? (t.nodes || []).map((n: UiRow, i: number) => { const st = nodeDisplayStatus(n); return <tr key={n.id || i} className={'pl-tsub-row' + (st === 'running' || st === 'blocked' || st === 'awaiting' ? ' on' : '') + (st === 'completed' || st === 'unexecuted' ? ' dim' : '')}><td className="pl-ttc-exp" />{columns.map(id => cell(id, nodeTableCell(id, n, i)))}</tr>; }) : null}</React.Fragment>;
        }) : null}</React.Fragment>))}</tbody></table></div>
    ) : groups.map(grp => (<div className="pl-task-group" key={grp.gid}><div {...groupHeadProps(grp, 'pl-group-head')}>{groupHeadInner(grp)}</div>
      {wfOpen(grp) ? grp.tasks.map(t => {
        const cur = taskCurrentNode(t), lead = leadOf(t), open = openNodes.has(t.id), nodes = t.nodes || [], hasNodes = nodes.length > 0, st = taskSegments(t);
        return <div className="pl-task-card" key={t.id} ref={setRowRef(t.id)} onClick={onRowActivate(t, hasNodes)}>{expBtn(t, open, hasNodes, 'pl-tt-exp pl-tc-exp')}
          <button className="pl-tc-title" onClick={() => openTask(t)} title={t.title}>{t.title}</button><div className="pl-tc-top">{statusBadge(t.status)}{taskStatusExtra(t) ? <span className="pl-status-extra">{taskStatusExtra(t)}</span> : null}<TimeCell at={t.updatedAt} /></div>
          <div className="pl-tc-meta" title={metaJoin([cur ? cur.name : '', lead ? nameOf(lead) : ''])}>{idBtn(t)}{cur ? <><span className="sep">·</span><span className="cur" title={cur.name}>{cur.name}</span></> : null}{lead ? <><span className="sep">·</span>{owner(lead, null, 18)}</> : null}</div><span className="pl-tc-prog">{`${st.done}/${st.total}`}</span>
          {open && hasNodes ? <div className="pl-tc-subs">{nodes.map((n: UiRow, i: number) => {
            const { who, label } = nodeWho(n), st = nodeDisplayStatus(n);
            return <div key={n.id || i} className={'pl-subrow compact' + (st === 'completed' || st === 'unexecuted' ? ' dim' : '')}>
              <span className="no">{nodeNo(n, i)}</span><span className="nm" title={n.name}>{n.name}</span><span className="kind">{isMarker(n) ? null : <NodeKindIcon kind={n.kind} size={12} iconOnly />}</span>
              {who ? <span className="who" title={label}><Avatar agent={who} size={18} /><span className="nm2">{label}</span></span> : <span className="who" />}
              <span className={'stt ' + statusTone(st)}><StatusIcon status={st} size={12} /></span><TimeCell at={n.updatedAt} /></div>; })}</div> : null}</div>; }) : null}</div>))}</div>); }

/* ===== 任务状态多选与聚焦按钮（原 StatusFilterMenu.tsx / ZenButton.tsx） ===== */
const OPEN_DELAY = 120, CLOSE_DELAY = 260;
/* 宿主 React 类型里没有 useId，用模块级计数生成面板 id（aria-controls 用）。 */
let panelSeq = 0;

export function StatusFilterMenu({ statusSet, onChange, locked = false }: { statusSet: TaskStatus[]; onChange: (next: TaskStatus[]) => void; locked?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null), timer = useRef<any>(null), hoverOpened = useRef(false);
  const [panelId] = useState(() => 'pl-status-pop-' + ++panelSeq);
  const all = isAllStatuses(statusSet);
  const cancel = () => { clearTimeout(timer.current); timer.current = null; };
  const schedule = (next: boolean, ms: number) => { cancel(); timer.current = setTimeout(() => { timer.current = null; setOpen(was => { hoverOpened.current = next && !was; return next; }); }, ms); };
  /* 点击：面板是悬停打开的 → 这次只钉住（不关、清掉待执行的关闭）；否则切换。 */
  const onButtonClick = () => { cancel(); const pin = open && hoverOpened.current; hoverOpened.current = false; if (!pin) setOpen(v => !v); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useOutsideClose(wrapRef, () => setOpen(false), { active: open, event: 'pointerdown', capture: true });
  return (
    <div className="pl-status-filter" ref={wrapRef} onPointerEnter={() => schedule(true, OPEN_DELAY)} onPointerLeave={() => schedule(false, CLOSE_DELAY)}>
      <button type="button" className={'pl-button pl-status-btn' + (all ? '' : ' on')} aria-haspopup="true" aria-expanded={open} aria-controls={panelId} aria-disabled={locked || undefined}
        title={tr('tasks.filter.statusTitle')} onClick={onButtonClick}>
        <span className="lbl">{all ? tr('tasks.filter.status') : tr('tasks.filter.statusN', { n: statusSet.length })}</span><WsChevron open={open} />
      </button>
      {open ? (
        <div className={'pl-status-pop' + (locked ? ' locked' : '')} id={panelId} role="group" aria-label={tr('tasks.filter.status')}>
          {/* 「全选」：未全勾时点一下回到 5 个全勾；已全勾时置灰不可点（不允许把状态全部取消）。 */}
          <label className={'pl-status-opt pl-status-all' + (all ? ' on' : '')}>
            <input type="checkbox" checked={all} disabled={locked || all} onChange={() => onChange(toggleAllStatuses(statusSet))} />
            <span className="txt">{tr('tasks.filter.selectAll')}</span>
          </label>
          <div className="pl-status-sep" role="separator" />
          {TASK_STATUSES.map(s => {
            const on = statusSet.includes(s), last = on && statusSet.length === 1;
            return (
              <label key={s} className={'pl-status-opt' + (on ? ' on' : '')} title={!locked && last ? tr('tasks.filter.keepOne') : undefined}>
                <input type="checkbox" checked={on} disabled={locked || last} onChange={() => onChange(toggleStatus(statusSet, s))} />
                <StatusIcon status={s} size={13} />
                <span className="txt">{tr(TASK_STATUS_LABEL[s])}</span>
              </label>
            );
          })}
          {locked ? <div className="pl-status-lock">{tr('tasks.filter.lockedHint')}</div> : null}
        </div>
      ) : null}
      {open ? <EscapeCatch onEscape={() => setOpen(false)} /> : null}
    </div>
  );
}


/* 聚焦三态（代码内沿用 zen 命名）：off（不额外过滤）→ todo（待办：去掉已完成、已终止）→ focus（待推进：只看带关注标记的任务）。 */
export function ZenButton({ mode, onChange }: { mode: ZenMode; onChange: (next: ZenMode) => void }) {
  const on = mode !== 'off', modeText = on ? tr(ZEN_MODE_LABEL[mode]) : '';
  return (
    <button type="button" className={'pl-zen' + (on ? ' on ' + mode : '')} aria-pressed={on} aria-label={on ? `${tr('tasks.zen')} · ${modeText}` : tr('tasks.zen')}
      title={tr('tasks.zenHintTitle')} onClick={() => onChange(nextZenMode(mode))}>
      <span className="lbl">{tr('tasks.zen')}</span>{on ? <span className="mode">{' · ' + modeText}</span> : null}
    </button>
  );
}

/* ===== 任务工作区（左任务列表 + 右 Agent 树，原 TaskWorkspace.tsx） ===== */
const clampTreeW = (w: number) => Math.max(240, Math.min(600, w));

export function TaskWorkspace(props: UiRow) {
  const panel = usePanel(), p: UiRow = panel ? { ...props, state: props.state ?? panel.state, agents: props.agents ?? panel.agents, act: props.act ?? panel.act, busy: props.busy ?? panel.busy, ctx: props.ctx ?? panel.ctx, setToast: props.setToast ?? panel.setToast, sessionId: props.sessionId ?? panel.sessionId } : props;
  const treeW = typeof props.treeW === 'number' ? props.treeW : 320, setTreeW = typeof props.setTreeW === 'function' ? props.setTreeW : () => {};
  const [railOpen, setRailOpen] = useState(() => loadTreeUi().open !== false);
  const [barWide, setBarWide] = useState(true), [avail, setAvail] = useState<number | null>(null), [treeResizing, setTreeResizing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null), cleanupRef = useRef<(() => void) | null>(null);
  const treeData = Array.isArray(p.state.agentTree) ? p.state.agentTree : (p.state.agentTree?.roots || p.state.agentTree?.flat || []);
  /* v29 直接对话：solo 会话不进任务树数据，按 state.agentChats 另补成树里的独立根行。 */
  const treeChats = Array.isArray(p.state.agentChats) ? p.state.agentChats : [];
  const wsName = String(p.state.workspace?.name || '').trim();

  useResize(rootRef, () => {
    const el = rootRef.current; if (!el) return;
    const root = el.closest?.('.pl-root') || null;
    setBarWide((el.clientWidth || 0) >= 720);
    const rr = (root || el).getBoundingClientRect();
    let padB = 0;
    try { padB = parseFloat(getComputedStyle(root || el).paddingBottom || '0') || 0; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    setAvail(Math.max(320, Math.round(rr.bottom - padB - el.getBoundingClientRect().top)));
  }, [], el => [el, el.closest?.('.pl-root')]);
  useEffect(() => () => { cleanupRef.current?.(); }, []);

  const startTreeResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault(); try { e.currentTarget.focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } cleanupRef.current?.();
    const startX = e.clientX, startW = treeW, onMove = (ev: PointerEvent) => setTreeW(clampTreeW(startW + (startX - ev.clientX)));
    const listen = (on: boolean) => { for (const ev of ['pointermove', 'pointerup', 'pointercancel'] as const) (on ? document.addEventListener : document.removeEventListener).call(document, ev, (ev === 'pointermove' ? onMove : finish) as EventListener); };
    const finish = () => { cleanupRef.current = null; listen(false); document.body.style.userSelect = ''; document.body.style.cursor = ''; setTreeResizing(false); };
    cleanupRef.current = finish; document.body.style.userSelect = 'none'; document.body.style.cursor = 'col-resize'; setTreeResizing(true); listen(true);
  };
  const setRail = (open: boolean) => { saveTreeUi({ open }); setRailOpen(open); };
  const onTreeKey = (e: React.KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setTreeW(clampTreeW(treeW + (e.key === 'ArrowLeft' ? -16 : 16))); } };

  return (<div className="pl-task-layout" ref={rootRef} style={avail ? { height: `${avail}px` } : undefined}>
    <div className="pl-task-main"><TasksView {...p} barWide={barWide} /></div>
    {railOpen ? (<aside className="pl-tree-col" style={{ width: `${treeW}px` }}>
      <div className={'pl-tree-grip' + (treeResizing ? ' on' : '')} role="separator" aria-orientation="vertical" tabIndex={0} onPointerDown={startTreeResize} onKeyDown={onTreeKey}
        aria-label={tr('agents.tree.resize')} aria-valuenow={treeW} aria-valuemin={240} aria-valuemax={600} title={tr('agents.tree.resize')} />
      <div className="pl-tree-col-body">
        <div className="pl-tree-col-head"><strong title={tr('agents.tree.title')}>{wsName ? `${tr('agents.tree.title')} · ${wsName}` : tr('agents.tree.title')}</strong><span className="pl-spacer" />
          <button className="pl-mini pl-tree-collapse" onClick={() => setRail(false)} aria-expanded={true} aria-label={tr('agents.tree.collapse')} title={tr('agents.tree.collapse')}>»</button></div>
        {treeData.length || treeChats.length ? <AgentTree treeData={treeData} agents={p.state.agents || []} instances={p.state.instances || []} tasks={p.state.tasks || []} chats={treeChats} hideTitle sessionId={p.sessionId} setToast={p.setToast} onOpen={(sid: string) => openAgentSession(p.ctx, sid)} />
          : <div className="pl-tree"><div className="pl-tree-empty"><strong>{tr('empty.tree')}</strong><span>{tr('empty.treeHint')}</span></div></div>}</div></aside>
    ) : <button className="pl-tree-rail" onClick={() => setRail(true)} aria-label={tr('agents.tree.expand')} title={tr('agents.tree.expand')} aria-expanded={false}><span className="ic">«</span><span className="lbl">Agent</span></button>}</div>);
}
