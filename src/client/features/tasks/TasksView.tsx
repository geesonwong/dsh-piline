import React, { useState, useEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { statusBadge, owner, pressable, TimeCell, StatusCell, PriorityCell, taskNormalNodes, taskCurrentNode, taskSegments, taskCountText, groupAggregate, taskMatches, nodeDisplayStatus, taskStatusExtra } from '../../lib/format';
import { loadWtPrefs, saveWtPrefs, saveDrawerTab } from '../../store/prefs';
import { appendToComposer } from '../../bridge/resource';
import { FoldIcon, ChevronsIcon } from '../../components/Icons';
import { EscapeCatch } from '../../components/Modal';
import { TASK_COLUMN_LABELS, ColumnPicker } from '../../components/ColumnOrderEditor';
import { useResize } from '../../store/piline-store';
import { usePanel } from '../../store/panel-context';
import { TaskCanvas } from '../../components/FlowCanvasCore';
import { copyToast } from '../shells/PanelShell';
import { InboxDock } from '../gate/InboxDock';
import { PipelineView } from './PipelineView';
import { StatusFilterMenu } from './StatusFilterMenu';
import { TaskFilterMenu } from './StatusFilterMenu';
import { TaskGroupMenu } from './StatusFilterMenu';
import { TASK_COLUMN_IDS } from '../../../shared/contracts';
import { isClosedTaskStatus, taskStatusOf, statusTone } from '../../../shared/status';
import type { TaskStatus } from '../../../shared/status';
import { buildTaskGroups, matchesTaskFilter, ownerSessionIdOf, readOpenTaskId, readTaskFilterPrefs, resetTaskFilter, toggleOpenTaskId, readTaskListFilterPrefs, resetTaskListFilter, isTaskListFilterActive, matchesTaskListFilter, taskFilterOptions, readTaskGroupPrefs } from '../../lib/task-logic';
import { taskBreakpoint, metaJoin } from '../../lib/text-utils';
import type { UiRow } from '../../lib/types';
import type { TaskGroupMode, TaskGroupDir } from '../../lib/task-logic';
import { runnerAnchor, trackCells } from '../../lib/node-track';
import { RowTrack, TrackProgress } from './RowTrack';
import { OwnerPopover } from './OwnerPopover';

const nameOf = (a: UiRow) => a.displayName || a.name, DASH = <span className="pl-muted">—</span>;
const EmptyBox = ({ title, hint, children }: UiRow) => <div className="pl-empty"><strong>{title}</strong>{hint}{children}</div>;

export function TasksView(props: UiRow) {
  const panel = usePanel();
  const state = props.state ?? panel?.state, agents = props.agents ?? panel?.agents ?? new Map();
  const busy = props.busy ?? panel?.busy ?? false, act = props.act ?? panel?.act, ctx = props.ctx ?? panel?.ctx;
  const setToast = props.setToast ?? panel?.setToast, sessionId = props.sessionId ?? panel?.sessionId;
  const { openTask, createTask, setCanvasTaskId, canvasTask } = props;
  const wsId = String(state.workspace?.id || state.workspace?.path || 'default'), bootRef = useRef<any>(null);
  if (bootRef.current === null) bootRef.current = loadWtPrefs(wsId);
  const boot = bootRef.current, bootSet = (v: UiRow) => new Set(Array.isArray(v) ? v : []);
  /* 筛选状态：状态多选 statusSet（规则在 client/lib/task-logic）；旧的 filter / attention / zen 只在读入时迁移。 */
  const [statusSet, setStatusSet] = useState<TaskStatus[]>(() => readTaskFilterPrefs(boot).statusSet);
  const [query, setQuery] = useState<string>(() => (typeof boot.query === 'string' ? boot.query : ''));
  /* 分组模式与组间方向（T020）：按工作区持久化；没写过 = 按工作流、正序（与改动前一致）。 */
  const [groupMode, setGroupMode] = useState<TaskGroupMode>(() => readTaskGroupPrefs(boot).mode), [groupDir, setGroupDir] = useState<TaskGroupDir>(() => readTaskGroupPrefs(boot).dir);
  /* 版本 / 模块 / 优先级多选（T020）：与状态筛选、搜索词叠加取交集；空数组＝不限制。 */
  const [cycleSel, setCycleSel] = useState<string[]>(() => readTaskListFilterPrefs(boot).cycle), [moduleSel, setModuleSel] = useState<string[]>(() => readTaskListFilterPrefs(boot).module), [prioritySel, setPrioritySel] = useState<string[]>(() => readTaskListFilterPrefs(boot).priority);
  const [colOpen, setColOpen] = useState(false), [pendingCols, setPendingCols] = useState<string[] | null>(null);
  /* 看板视图（代码内沿用 pipeline 命名）：视图模式与所选工作流按工作区持久化（view 缺省 list）。 */
  const [view, setView] = useState<string>(() => (boot.view === 'pipeline' ? 'pipeline' : 'list')), [pipeGraph, setPipeGraph] = useState<string>(() => (typeof boot.pipelineGraph === 'string' ? boot.pipelineGraph : ''));
  const [openedWfs, setOpenedWfs] = useState<Set<string>>(() => bootSet(boot.opened)), [closedWfs, setClosedWfs] = useState<Set<string>>(() => bootSet(boot.closed));
  /* T025 M1：行选中（不再展开环节卡带）；同一时间只选中一个任务，旧偏好 tasks 数组取第一个作为当前选中项，允许全部收起。 */
  const [openTaskId, setOpenTaskId] = useState<string | null>(() => readOpenTaskId(boot)), [mainW, setMainW] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null), rowRefs = useRef<Map<string, HTMLElement>>(new Map()), copyTimerRef = useRef<any>(null);
  const rawCols = Array.isArray(state.taskColumns) ? state.taskColumns.filter((id: any) => (TASK_COLUMN_IDS as readonly string[]).includes(id)) : [];
  const serverColumns: string[] = rawCols.length ? rawCols : [...TASK_COLUMN_IDS], columns = pendingCols || serverColumns;
  useEffect(() => { setPendingCols(null); }, [serverColumns.join(',')]);
  const applyColumns = async (next: string[]) => { setPendingCols(next); const r = await act('task.columns.set', { columns: next }, false); if (!r.ok) setPendingCols(null); return r.ok; };
  useEffect(() => { saveWtPrefs(wsId, { statusSet, query, cycle: cycleSel, module: moduleSel, priority: prioritySel, groupMode, groupDir, view, pipelineGraph: pipeGraph, opened: [...openedWfs], closed: [...closedWfs], tasks: openTaskId ? [openTaskId] : [] }); }, [wsId, statusSet, query, cycleSel, moduleSel, prioritySel, groupMode, groupDir, openTaskId, view, pipeGraph, openedWfs, closedWfs]);  useEffect(() => () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); }, []);
  useResize(mainRef, () => setMainW(mainRef.current?.clientWidth || 0), [canvasTask]);

  const tasks = state.tasks || [], q = query.trim().toLowerCase(), tableWide = mainW >= 720;
  /* 筛选先于分组：状态、版本、模块、优先级四项多选取交集（task-logic），再与搜索词取交集。 */
  const listFilter = { statusSet, cycle: cycleSel, module: moduleSel, priority: prioritySel };
  const visible = tasks.filter((t: UiRow) => matchesTaskListFilter(t, listFilter) && taskMatches(t, q));
  const clearAllFilters = () => { const f = resetTaskListFilter(); setStatusSet(f.statusSet); setCycleSel(f.cycle); setModuleSel(f.module); setPrioritySel(f.priority); setQuery(''); };
  const groups = buildTaskGroups(visible, { noWorkflow: tr('tasks.detail.noWorkflow'), unfilled: tr('tasks.filter.unfilled') }, { mode: groupMode, dir: groupDir });
  const filterKey = q + '|' + [...statusSet].sort().join(',') + '|' + [...cycleSel].sort().join(',') + '|' + [...moduleSel].sort().join(',') + '|' + [...prioritySel].sort().join(',');
  useEffect(() => { setClosedWfs(new Set()); }, [filterKey]);

 /* T025 M3：负责人会话浮层——悬停约 1 秒或点击出现；Esc / 点外关闭在 OwnerPopover 内处理。
    浮层打开期间行空白点击只关浮层不选中（C-13 断言 3），关闭后的下一次点击恢复行选中。 */
 const [ownerPop, setOwnerPop] = useState<{ t: UiRow; x: number; y: number } | null>(null);
 const ownerTimer = useRef<ReturnType<typeof setTimeout> | null>(null), ownerCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
 useEffect(() => () => { if (ownerTimer.current) clearTimeout(ownerTimer.current); if (ownerCloseTimer.current) clearTimeout(ownerCloseTimer.current); }, []);
 const ownerAnchor = (el: HTMLElement): { x: number; y: number } => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom + 4 }; };
 const ownerEnter = (t: UiRow) => (e: React.MouseEvent) => {
   if (ownerCloseTimer.current) { clearTimeout(ownerCloseTimer.current); ownerCloseTimer.current = null; }
   if (ownerTimer.current) clearTimeout(ownerTimer.current);
   const el = e.currentTarget as HTMLElement;
   ownerTimer.current = setTimeout(() => { ownerTimer.current = null; setOwnerPop({ t, ...ownerAnchor(el) }); }, 1000);
 };
 const ownerLeave = () => {
   if (ownerTimer.current) { clearTimeout(ownerTimer.current); ownerTimer.current = null; }
   if (ownerPop) ownerCloseTimer.current = setTimeout(() => { ownerCloseTimer.current = null; setOwnerPop(null); }, 200);
 };
 const ownerClick = (t: UiRow) => (e: React.MouseEvent) => {
   e.stopPropagation();
   if (ownerTimer.current) { clearTimeout(ownerTimer.current); ownerTimer.current = null; }
   if (ownerCloseTimer.current) { clearTimeout(ownerCloseTimer.current); ownerCloseTimer.current = null; }
   const el = e.currentTarget as HTMLElement;
   setOwnerPop(p => (p && p.t.id === t.id ? null : { t, ...ownerAnchor(el) }));
 };

  const bp = taskBreakpoint(mainW);
  if (canvasTask) return <div ref={mainRef} className={'pl-tv ' + bp}><TaskCanvas task={canvasTask} agents={agents} onClose={() => setCanvasTaskId(null)} backLabel={tr('nav.backTasks')} /></div>;
  /* 筛选或搜索生效时组一律展开：命中筛选的任务不能因为组被折叠而看不见（T020）。 */
  const filtering = isTaskListFilterActive(listFilter) || q.length > 0;
  /* C-42：筛选/搜索生效时组默认展开但允许手动折叠；条件变化后清空手动折叠集合回到默认展开。未筛选时沿用 T020 逻辑。 */
  const wfOpen = (grp: UiRow) => (filtering ? !closedWfs.has(grp.gid) && grp.tasks.length > 0 : closedWfs.has(grp.gid) ? false : openedWfs.has(grp.gid) ? true : grp.tasks.some((t: UiRow) => !isClosedTaskStatus(taskStatusOf(t))));
  const toggleWf = (gid: string) => {
    const open = wfOpen(groups.find(x => x.gid === gid) || { gid, tasks: [] }), flip = (p: Set<string>, add: boolean) => { const n = new Set(p); add ? n.add(gid) : n.delete(gid); return n; };
    setOpenedWfs(p => flip(p, !open)); setClosedWfs(p => flip(p, open));
  };
  const setRowRef = (id: string) => (el: HTMLElement | null) => { if (el) rowRefs.current.set(id, el); else rowRefs.current.delete(id); };
  const collapseAll = () => { setOpenTaskId(null); setOpenedWfs(new Set()); setClosedWfs(new Set(groups.map(g => g.gid))); };
  const toggleTaskOpen = (t: UiRow, e?: React.MouseEvent) => { if (e) e.stopPropagation(); setOpenTaskId(p => toggleOpenTaskId(p, t.id)); };
  const copyTaskId = (t: UiRow) => { const id = String(t.displayId || ''); return copyToast(id, setToast, tr('toast.taskIdCopied', { id }), tr('toast.taskIdCopyFailed')); };
  const scheduleCopyId = (t: UiRow, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); if (copyTimerRef.current) clearTimeout(copyTimerRef.current); copyTimerRef.current = setTimeout(() => { copyTimerRef.current = null; copyTaskId(t); }, 250); };
  const insertTaskRef = (t: UiRow, e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault(); if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
    const r: UiRow = appendToComposer(ctx, sessionId, `${t.displayId} ${t.title}`);
    setToast?.(r.ok ? { text: tr('toast.taskIdInserted', { id: t.displayId }) } : { text: tr(r.reason === 'no-session' ? 'tasks.insertNoSession' : 'toast.taskIdInsertFailed'), kind: 'error' });
  };
  const onRowActivate = (t: UiRow) => (e: React.MouseEvent) => {
    if (ownerPop) return;
    if (!(e.target as HTMLElement | null)?.closest?.('.pl-tt-title,.pl-tc-title,.pl-id-copy,.pl-progress-btn')) toggleTaskOpen(t, e);
  };
  /* 行锚点读数：当前环节序号（1 起）；起点/终点（未开工 / 已完成）为空串。 */

  const taskCurrentIndex = (tStatus: string, cells: ReturnType<typeof trackCells>): string => {
    const a = runnerAnchor(tStatus, cells);
    return a ? (a.mode === 'cell' ? String(a.cellIndex + 1) : a.mode === 'end' ? String(cells.length) : '') : '';
  };

  const leadOf = (t: UiRow) => agents.get(t.l1AgentId) || agents.get(taskNormalNodes(t).find((n: UiRow) => n.assigneeAgentId)?.assigneeAgentId);
  const ownerCell = (t: UiRow, lead: UiRow | undefined, size: number) => {
    if (!lead) return DASH;
    const sid = ownerSessionIdOf(t, state.instances);
    const missing = tr('tasks.ownerNoSession');
    return <button type="button" className={'pl-owner-btn' + (sid ? '' : ' no-session')}
      data-testid="tasks-owner-button"
      title={sid ? tr('tasks.detail.openSession') : missing}
      aria-label={sid ? tr('tasks.openNodeSession', { name: nameOf(lead) }) : missing}
      aria-disabled={!sid || undefined}
      onMouseEnter={sid ? ownerEnter(t) : undefined}
      onMouseLeave={sid ? ownerLeave : undefined}
      onClick={e => {
        e.stopPropagation();
        if (sid) ownerClick(t)(e);
      }}>{owner(lead, null, size)}</button>;
  };
  const idBtn = (t: UiRow) => <button type="button" className="pl-id pl-id-copy" title={tr('tasks.copyIdTitle')} aria-label={tr('tasks.copyIdAria', { id: t.displayId })} onClick={e => scheduleCopyId(t, e)} onDoubleClick={e => insertTaskRef(t, e)}>{t.displayId}</button>;
  const taskCell = (id: string, t: UiRow, cur: UiRow, lead: UiRow) => {
    if (id === 'id') return idBtn(t);
    if (id === 'title') return <button className="pl-tt-title" onClick={() => openTask(t)} title={t.title}>{t.title}</button>;
    if (id === 'priority') return PriorityCell({ priority: t.priority }) || DASH;
    if (id === 'module') return (t.module && <span className="pl-module" title={t.module}>{t.module}</span>) || DASH;
    if (id === 'stage') return (cur && <span className={'pl-tt-cur ' + statusTone(nodeDisplayStatus(cur))} title={cur.name}>{cur.name}</span>) || DASH;
    if (id === 'owner') return ownerCell(t, lead, 22);
    if (id === 'progress') return <button type="button" className="pl-progress-btn" data-testid="tasks-progress-button" title={tr('tasks.progressOpen')} aria-label={tr('tasks.progressOpen')} onClick={e => { e.stopPropagation(); saveDrawerTab('d'); openTask(t, 'd'); }}><TrackProgress task={t} /></button>;
    if (id === 'updated') return <TimeCell at={t.updatedAt} />;
    if (id === 'status') return <StatusCell row={t} size={16} />;
    return null;
  };
  const groupHeadProps = (grp: UiRow, cls: string, index: number) => ({ className: cls, 'data-testid': 'tasks-group-head', 'data-group-key': String(grp.key ?? grp.gid), 'data-group-index': index, ...(pressable(() => toggleWf(grp.gid), { 'aria-expanded': wfOpen(grp), 'aria-label': tr(wfOpen(grp) ? 'tasks.collapseGroup' : 'tasks.expandGroup', { name: grp.name }) }) as any) });
  const groupHeadInner = (grp: UiRow) => { const agg = groupAggregate(grp.tasks); return <><span className="pl-chev-btn" aria-hidden="true"><FoldIcon open={wfOpen(grp)} size={13} /></span><span className="pl-wf-name">{grp.name}</span><span className="pl-count">{taskCountText(grp.tasks.length)}</span>{agg ? <span className="pl-agg">{agg}</span> : null}</>; };

  const emptyAction = (label: string, primary: boolean, onClick: () => void, testId?: string) => <div style={{ marginTop: 10 }}><button className={'pl-button' + (primary ? ' primary' : '')} data-testid={testId} onClick={onClick}>{tr(label)}</button></div>;
  /* T022 M3：宽表去掉行首三角列；每格带 tasks-task-cell 锚点（验收契约 §0）。 */
  const cell = (id: string, node: React.ReactNode) => <td key={id} className={'pl-ttc-' + id} data-testid="tasks-task-cell">{node}</td>;

  /* 列表 / 看板切换：放在 spacer 之后、全部展开按钮左侧（筛选区不再有分段控件）。 */
  const viewSeg = <div className="pl-seg" role="group" aria-label={tr('pipeline.viewLabel')}><button data-testid="tasks-view-list" className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>{tr('pipeline.viewList')}</button><button data-testid="tasks-view-board" className={view === 'pipeline' ? 'on' : ''} aria-pressed={view === 'pipeline'} onClick={() => setView('pipeline')}>{tr('pipeline.viewPipeline')}</button></div>;
  return (<div ref={mainRef} className={'pl-tv ' + bp + (view === 'pipeline' ? ' pl-tv-pipe' : '')}>
    <div className="pl-task-toolbar">
      <StatusFilterMenu statusSet={statusSet} onChange={setStatusSet} />
      <TaskFilterMenu field="cycle" values={cycleSel} options={taskFilterOptions(tasks, 'cycle')} onChange={setCycleSel} />
      <TaskFilterMenu field="module" values={moduleSel} options={taskFilterOptions(tasks, 'module')} onChange={setModuleSel} />
      <TaskFilterMenu field="priority" values={prioritySel} options={taskFilterOptions(tasks, 'priority')} onChange={setPrioritySel} />
      <span className="pl-spacer" />
      {view === 'list' ? <TaskGroupMenu mode={groupMode} dir={groupDir} onMode={setGroupMode} onDir={setGroupDir} /> : null}
      {viewSeg}
      <button className="pl-button pl-icon-btn" title={tr('common.collapseAll')} aria-label={tr('common.collapseAll')} onClick={collapseAll}><ChevronsIcon up={true} /></button>
      {tableWide ? <div className="pl-addwrap"><button className="pl-button pl-coltoggle" aria-haspopup="dialog" aria-expanded={colOpen} title={tr('tasks.colButton')} disabled={busy} onClick={() => setColOpen(v => !v)}>{tr('tasks.colButton')}</button>{colOpen ? <ColumnPicker columns={columns} onApply={applyColumns} onClose={() => setColOpen(false)} /> : null}</div> : null}
      <button className="pl-button primary" disabled={busy} onClick={createTask}>{tr('tasks.newTask')}</button></div>
    {colOpen ? <EscapeCatch onEscape={() => setColOpen(false)} /> : null}
    <div className="pl-task-searchrow"><input className="pl-input pl-task-search" type="search" value={query} placeholder={tr('tasks.searchPlaceholder')} aria-label={tr('tasks.searchPlaceholder')} onChange={e => setQuery(e.target.value)} /></div>
    {!tasks.length ? <EmptyBox title={tr('empty.tasksAll')} hint={tr('empty.tasksAllHint')}>{emptyAction('tasks.newTask', true, createTask)}</EmptyBox>
    : view === 'pipeline' ? <PipelineView tasks={visible} graphs={state.graphs || []} agents={agents} preferredId={pipeGraph} onSelect={setPipeGraph} openTask={openTask} copyId={copyTaskId} />
    : !visible.length ? <EmptyBox title={tr('tasks.emptyFilter')} hint={tr('tasks.emptyFilterHint')}>{emptyAction('tasks.clearFilter', false, clearAllFilters, 'tasks-empty-clear')}</EmptyBox>    : tableWide ? (<><div className="pl-card pl-ttable-card"><table className="pl-ttable"><colgroup>{columns.map(id => <col key={id} className={'pl-ttc-' + id} />)}</colgroup>
      <thead><tr>{columns.map(id => <th key={id} className={'pl-ttc-' + id} scope="col">{tr((TASK_COLUMN_LABELS as Record<string, string>)[id])}</th>)}</tr></thead><tbody>
      {groups.map((grp, gi) => (<React.Fragment key={'g-' + grp.gid}>{groupMode === 'none' ? null : <tr className="pl-wf"><td colSpan={columns.length}><div {...groupHeadProps(grp, 'pl-flex', gi)}>{groupHeadInner(grp)}</div></td></tr>}
      {wfOpen(grp) ? grp.tasks.map(t => {
          const cur = taskCurrentNode(t), lead = leadOf(t), open = openTaskId === String(t.id);
          const cells = trackCells(t, nodeDisplayStatus), tStatus = taskStatusOf(t);
          const curIndex = taskCurrentIndex(tStatus, cells);
          return <tr className="pl-task-row" key={t.id} data-testid="tasks-task-row" data-task-id={String(t.id)} aria-selected={open || undefined} data-node-count={String(cells.length)} data-current-index={curIndex} ref={setRowRef(t.id)} onClick={onRowActivate(t)}>{columns.map((id, ci) => cell(id, <>{taskCell(id, t, cur, lead)}{ci === 0 && open && cells.length ? <div className="pl-rowtrack-td"><RowTrack taskStatus={tStatus} cells={cells} /></div> : null}</>))}</tr>;
        }) : null}</React.Fragment>))}</tbody></table></div><div className="pl-ttable-reserve" aria-hidden="true" /></>
    ) : groups.map((grp, gi) => (<div className="pl-task-group" key={grp.gid}>{groupMode === 'none' ? null : <div {...groupHeadProps(grp, 'pl-group-head', gi)}>{groupHeadInner(grp)}</div>}
      {wfOpen(grp) ? grp.tasks.map(t => {
        const cur = taskCurrentNode(t), lead = leadOf(t), open = openTaskId === String(t.id), st = taskSegments(t);
        const cells = trackCells(t, nodeDisplayStatus), tStatus = taskStatusOf(t);
        return <div className="pl-task-card" key={t.id} ref={setRowRef(t.id)} data-testid="tasks-task-row" data-task-id={String(t.id)} aria-selected={open || undefined} data-node-count={String(cells.length)} data-current-index={taskCurrentIndex(tStatus, cells)} onClick={onRowActivate(t)}>
          <button className="pl-tc-title" onClick={() => openTask(t)} title={t.title}>{t.title}</button><div className="pl-tc-top">{statusBadge(t.status)}{taskStatusExtra(t) ? <span className="pl-status-extra">{taskStatusExtra(t)}</span> : null}<TimeCell at={t.updatedAt} /></div>
          <div className="pl-tc-meta" title={metaJoin([cur ? cur.name : '', lead ? nameOf(lead) : ''])}>{idBtn(t)}{cur ? <><span className="sep">·</span><span className="cur" title={cur.name}>{cur.name}</span></> : null}{lead ? <><span className="sep">·</span>{ownerCell(t, lead, 18)}</> : null}</div><span className="pl-tc-prog">{`${st.done}/${st.total}`}</span>
          {open && cells.length ? <RowTrack taskStatus={tStatus} cells={cells} /> : null}</div>; }) : null}</div>))}{ownerPop ? <OwnerPopover task={ownerPop.t} x={ownerPop.x} y={ownerPop.y} agents={agents} instances={state.instances} ctx={ctx} setToast={setToast} onClose={() => setOwnerPop(null)} /> : null}</div>); }

/* ===== 任务工作区：上下两块——任务看板占剩余高度并可滚动；待决策停靠栏固定在页面底部（调整 23；Agent 树与 Solo 入口已取消） ===== */
export function TaskWorkspace(props: UiRow) {
  const panel = usePanel(), p: UiRow = panel ? { ...props, state: props.state ?? panel.state, agents: props.agents ?? panel.agents, act: props.act ?? panel.act, busy: props.busy ?? panel.busy, ctx: props.ctx ?? panel.ctx, setToast: props.setToast ?? panel.setToast, sessionId: props.sessionId ?? panel.sessionId } : props;
  const [avail, setAvail] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useResize(rootRef, () => {
    const el = rootRef.current; if (!el) return;
    const root = el.closest?.('.pl-root') || null;
    const rr = (root || el).getBoundingClientRect();
    let padB = 0;
    try { padB = parseFloat(getComputedStyle(root || el).paddingBottom || '0') || 0; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    setAvail(Math.max(320, Math.round(rr.bottom - padB - el.getBoundingClientRect().top)));
  }, [], el => [el, el.closest?.('.pl-root')]);

  return (<div className="pl-task-layout" ref={rootRef} style={avail ? { height: `${avail}px` } : undefined}>
    <div className="pl-task-main"><TasksView {...p} /></div>
    <InboxDock state={p.state} panelHeight={avail} />
  </div>);
}
