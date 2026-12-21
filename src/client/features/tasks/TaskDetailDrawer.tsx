import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { tr, eventCodeLabel } from '../../i18n';
import { statusCell, priorityBadge, friendlyTimeCell, friendlyTimeText, timeTitle, formatBytes, owner, agentById, taskHumanBlocked, taskSegments, nodeDisplayStatus, nodeStatusText, taskStatusExtra } from '../../lib/format';
import { queryAction } from '../../store/api';
import { useStoreTick, useOutsideClose, WS_TREE_CACHE } from '../../store/piline-store';
import { usePanel } from '../../store/panel-context';
import { PL_DRAWER_W, loadDrawerWidth, saveDrawerWidth, loadDrawerTab, saveDrawerTab, loadWsSort, saveWsSort } from '../../store/prefs';
import { decisionBus } from '../../store/decision-bus';
import { openAgentSession, openWorkspaceResource, insertPathReference } from '../../bridge/resource';
import { scopeRectOf } from '../../bridge/overlay';
import { StatusIcon, FolderGlyph, WsChevron, Svg, S } from '../../components/Icons';
import { TaskProgress } from '../../components/Avatar';
import { ConfirmButton, FOCUSABLE, useDialogFocus, useScopeRect, scopedStyle } from '../../components/Modal';
import { FitToBox, CanvasLegend, CanvasArrows, CanvasEdgeLayer, CanvasNodeFrame } from '../../components/FlowCanvasCore';
import type { CanvasWire } from '../../components/FlowCanvasCore';
import { NodeKindIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';
import { renderMarkdown } from '../../lib/text-utils';
import { wfLayout, wfRows, wfReworkBulge, wfEdgePath, wfSizeOf } from '../../lib/canvas-math';
import { isClosedTaskStatus, taskStatusOf } from '../../../shared/status';
import { isNoteKeyValid } from '../../../shared/note-key';
import { copyToast } from '../shells/PanelShell';
import { fileIconSvg } from '../../file-icons';
import type { UiRow } from '../../lib/types';

const DYN_PAGE = 20, TAB_KEYS = ['b', 'c', 'd'] as const;
const TABS = [['b', 'tasks.detail.tabBasic'], ['c', 'tasks.detail.tabWorkspace'], ['d', 'tasks.detail.tabFlow']] as const;
const normalizeNote = (raw: UiRow): Record<string, string> => (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
const smallMuted = (text: string, Tag: 'div' | 'span' = 'span') => <Tag className="pl-muted" style={{ fontSize: 'var(--pl-font-sm)' }}>{text}</Tag>;
/* v0.7.0 T018：头部四枚图标按钮共用一套线框图标——同 viewBox（Svg 基座默认 14）、同描边宽度；悬停提示走 .pl-drawer-acts 的 CSS 伪元素（文字取 aria-label）。 */
const ACT_STROKE = 1.4;
const IcoUpgrade = () => <Svg strokeWidth={ACT_STROKE}>{S('M7 11V3.6')}{S('M3.8 6.8 7 3.6l3.2 3.2')}{S('M2.8 12h8.4')}</Svg>;
const IcoEdit = () => <Svg strokeWidth={ACT_STROKE}>{S('M2.5 11.5l.6-2.7 6.5-6.5a1.1 1.1 0 0 1 1.6 0l.5.5a1.1 1.1 0 0 1 0 1.6l-6.5 6.5z')}{S('M8.9 3l2.1 2.1')}</Svg>;
const IcoSession = () => <Svg strokeWidth={ACT_STROKE}>{S('M2.3 3.5h9.4v5.8H7.5L4.7 11.5V9.3H2.3z')}</Svg>;
const IcoTerminate = () => <Svg strokeWidth={ACT_STROKE}><rect x={3.7} y={3.7} width={6.6} height={6.6} rx={1.2} /></Svg>;

function buildDynamics(task: UiRow) {
  const rows: Array<{ id: string; at: string | number | null; text: string; code?: string | null }> = [];
  const push = (pre: string, rawId: string | number | null | undefined, at: string | number | null, text: string, code: string | null = null) => rows.push({ id: pre + (rawId || rows.length), at, text, code });
  (Array.isArray(task.notices) ? task.notices : []).forEach((no: UiRow) => push('n', no.id, no.createdAt, (no.level === 'warn' ? '⚠ ' : '') + (no.summary || '') + (no.body ? ` · ${no.body}` : '')));
  (Array.isArray(task.consults) ? task.consults : []).forEach((c: UiRow) => push('c', c.id, c.createdAt,
    tr('consult.askLine', { from: c.fromNodeName ? `${c.fromName || ''} (${c.fromNodeName})` : (c.fromName || ''), to: c.targetNodeName || '', q: c.question || '' })
      + (c.status === 'replied' ? tr('consult.replied') + (c.reply ? tr('consult.replyPrefix') + c.reply : '') : tr(c.status === 'unroutable' ? 'consult.unroutable' : 'consult.pending'))));
  (Array.isArray(task.events) ? task.events : []).forEach((ev: UiRow) => {
    const lab = eventCodeLabel(ev.type), evText = ev.note || (lab.known ? lab.label : '');
    push('e', ev.id, ev.createdAt || ev.at, evText + (ev.actorKind === 'human' ? ' · ' + tr('tasks.detail.actorHuman') : ''), !ev.note && !evText && ev.type ? String(ev.type) : null);
  });
  return rows.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

export function TaskDetailDrawer(props: UiRow) {
  const panel = usePanel(), { task, close, onClose, onEdit, runTask, leaderSessionId, tick, editOpen, workspacePath } = props;
  const agents = props.agents ?? panel?.agents ?? new Map(), act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false;
  const ctx = props.ctx ?? panel?.ctx, setToast = props.setToast ?? panel?.setToast, sessionId = props.sessionId ?? panel?.sessionId;
  const storeTick = useStoreTick(), liveTick = tick ?? storeTick;
  const [fresh, setFresh] = useState(false), [termUnsupported, setTermUnsupported] = useState(false), [drawerW, setDrawerW] = useState<number>(loadDrawerWidth);
  const [dragW, setDragW] = useState<number | null>(null), [tab, setTab] = useState<string>(loadDrawerTab);
  const [descOpen, setDescOpen] = useState(false), [dynLimit, setDynLimit] = useState(DYN_PAGE);
  const serverNote = normalizeNote(task.note), serverNoteSig = JSON.stringify(serverNote);
  const [note, setNote] = useState<Record<string, string>>(serverNote), [noteEdit, setNoteEdit] = useState<{ key: string; value: string; isNew: boolean; error: string | null } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null), boxRef = useRef<HTMLDivElement>(null), dragCleanupRef = useRef<(() => void) | null>(null), seenTick = useRef(liveTick), closeRef = useRef(onClose || close);
  closeRef.current = onClose || close;
  const closeStable = useCallback(() => closeRef.current?.(), []), rect = useScopeRect(boxRef, scopeRectOf, '.pl-root');
  useDialogFocus(panelRef, closeStable, !editOpen);
  useEffect(() => { setDynLimit(DYN_PAGE); setNoteEdit(null); }, [task.id]);
  useEffect(() => { setNote(serverNote); }, [task.id, serverNoteSig]);
  useEffect(() => () => { dragCleanupRef.current?.(); }, []);
  useEffect(() => { if (rect && panelRef.current) try { ((panelRef.current.querySelector(FOCUSABLE) as HTMLElement | null) || panelRef.current).focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }, [rect]);
  useEffect(() => { if (liveTick === seenTick.current) return; seenTick.current = liveTick; setFresh(true); const t = setTimeout(() => setFresh(false), 2000); return () => clearTimeout(t); }, [liveTick]);
  useOutsideClose(panelRef, closeStable, { active: !editOpen });
  const terminate = async () => { const r = await act('task.terminate', { taskId: task.id }); if (r.ok) { closeStable(); return; } if (/Unknown action/i.test(r.error || '')) setTermUnsupported(true); };
  const nodes = task.nodes || [];

  const agentsById = agents instanceof Map ? agents : agentById(agents || []);
  const normal = nodes.filter((n: UiRow) => n.nodeRole === 'normal'), st = taskSegments(task), pri = priorityBadge(task.priority), leadAgent = agentsById.get(task.l1AgentId);
  const humanBlocked = taskHumanBlocked(task), runningNode = normal.find((n: UiRow) => n.status === 'running');
  const readyNode = normal.find((n: UiRow) => n.status !== 'done' && n.status !== 'terminated' && n.isReady), finished = isClosedTaskStatus(taskStatusOf(task));
  const liveW = dragW || drawerW, panelW = rect ? (rect.width < PL_DRAWER_W.def ? rect.width : Math.min(liveW, rect.width)) : liveW;

  const primary = humanBlocked[0]
    ? { label: tr('common.confirmAction'), title: tr('tasks.detail.humanConfirm', { name: humanBlocked[0].name }), run: () => decisionBus.open({ kind: 'gate', taskId: task.id, nodeId: humanBlocked[0].id }) }
    : taskStatusOf(task) === 'not_started' ? { label: tr('tasks.actionStart'), run: () => runTask(task.id, ctx, sessionId, task) }
    : task.status === 'running' && (runningNode || readyNode) ? { label: tr('tasks.actionComplete'), run: () => act('task.complete', { taskId: task.id, nodeId: (runningNode || readyNode).id }) } : null;

  const applyNoteResult = (r: UiRow) => {
    if (r.ok) { if (r.data?.note && typeof r.data.note === 'object') setNote(r.data.note); setNoteEdit(null); return; }
    if (noteEdit) setNoteEdit({ ...noteEdit, error: r.error || tr('toast.updateFailed') });
  };
  const saveNote = async () => {
    if (!noteEdit) return; const k = String(noteEdit.key || '').trim();
    if (!isNoteKeyValid(k)) { setNoteEdit({ ...noteEdit, error: tr('tasks.note.keyInvalid') }); return; }
    applyNoteResult(await act('task.note.set', { taskId: task.id, patch: { [k]: String(noteEdit.value ?? '') } }));
  };
  /* v0.6（Geeson D1-A/D2-A/D3-A）：工作流出新版本后，任务可手动升级——先看差异清单，确认才执行；只替换未开始的环节。 */
  const [upgrade, setUpgrade] = useState<UiRow | null>(null), [upgrading, setUpgrading] = useState(false);
  const upgradable = !['completed', 'terminated'].includes(String(task.status || '')) && !!task.latestVersionId && task.latestVersionId !== task.graphVersionId;
  const openUpgrade = async () => { const r = await act('task.upgrade', { taskId: task.id }); if (r.confirmationNeeded) setUpgrade(r); else if (!r.ok) setToast({ text: String(r.error || r.message || tr('toast.updated')), kind: 'error' }); };
  const confirmUpgrade = async () => { if (!upgrade) return; setUpgrading(true); try { const r = await act('task.upgrade', { taskId: task.id, confirm: true }); setUpgrade(null); if (r.ok) setToast({ text: tr('toast.taskUpgraded', { n: upgrade.toVersion }) }); else setToast({ text: String(r.error || r.message || tr('toast.updated')), kind: 'error' }); } finally { setUpgrading(false); } };
  const upgradeList = (label: string, names: string[]) => names.length ? <div className="pl-dp-sec">{tr(label)}<span className="pl-chip">{names.length}</span></div> : null;
  const deleteNoteKey = async (k: string) => applyNoteResult(await act('task.note.set', { taskId: task.id, patch: { [k]: null } }));
  const selectTab = (key: string) => { setTab(key); saveDrawerTab(key); };
  const onTabsKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); selectTab(TAB_KEYS[(TAB_KEYS.indexOf(tab as any) + (e.key === 'ArrowRight' ? 1 : TAB_KEYS.length - 1)) % TAB_KEYS.length]);
    requestAnimationFrame(() => { try { (panelRef.current?.querySelector('[role="tab"][aria-selected="true"]') as HTMLElement | null)?.focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } });
  };
  const startDrag = (e: React.PointerEvent) => {
    if (!rect || rect.width < PL_DRAWER_W.def) return;
    e.preventDefault(); e.stopPropagation(); dragCleanupRef.current?.();
    const startX = e.clientX, startW = panelW; let latestW: number | null = null;
    const move = (ev: PointerEvent) => { latestW = Math.max(PL_DRAWER_W.min, Math.min(Math.min(PL_DRAWER_W.max, rect.width), startW + (startX - ev.clientX))); setDragW(latestW); };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      dragCleanupRef.current = null; if (latestW != null) { setDrawerW(latestW); saveDrawerWidth(latestW); } setDragW(null);
    };
    dragCleanupRef.current = up; window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };

  const dynamics = useMemo(() => buildDynamics(task), [task.notices, task.consults, task.events]);
  const focusNode = runningNode || humanBlocked[0] || normal.find((n: UiRow) => n.status === 'blocked') || readyNode || normal[normal.length - 1] || null;
  const summaryText = finished
    ? tr(taskStatusOf(task) === 'completed' ? 'tasks.detail.summaryDone' : 'tasks.detail.summaryTerminated', { done: st.done, total: st.total })
    : focusNode ? tr('tasks.detail.summaryNode', { status: nodeStatusText(nodeDisplayStatus(focusNode)), name: `${focusNode.displayId || ''} ${focusNode.name || ''}`.trim() }) : tr('tasks.detail.noEvents');
  /* v0.6 运行诊断：只列有引擎自动动作或失败的环节（催办 / 崩溃后恢复 / 派生会话失败 / 投递死信），读数来自 Host 的只读聚合。 */
  const diagRows = useMemo<Array<{ nodeId: string; nodeName: string; lines: string[] }>>(() => {
    const nodeName = new Map<string, string>((Array.isArray(task.nodes) ? task.nodes : []).map((n: UiRow) => [String(n.id), String(n.name || n.displayId || '')]));
    return (Array.isArray(task.diagnostics) ? task.diagnostics : []).filter((d: UiRow) => d && (d.nudges || d.reactivates || d.spawnFailures || d.deadLetters)).map((d: UiRow) => {
      const lines: string[] = [];
      if (d.nudges) lines.push(tr('tasks.diag.nudges', { n: d.nudges }));
      if (d.reactivates) lines.push(tr('tasks.diag.reactivates', { n: d.reactivates }));
      if (d.spawnFailures) lines.push(tr('tasks.diag.spawnFailures', { n: d.spawnFailures, msg: d.lastSpawnError || '' }));
      if (d.deadLetters) lines.push(tr('tasks.diag.deadLetters', { n: d.deadLetters, msg: d.lastDeadError || '' }));
      return { nodeId: String(d.nodeId), nodeName: nodeName.get(String(d.nodeId)) || String(d.displayId || d.nodeId), lines };
    });
  }, [task.diagnostics, task.nodes]);
  const dynItems = dynamics.slice(0, dynLimit), desc = String(task.description || '');
  const descLong = desc.length > 320 || desc.split('\n').length > 8, currentLabel = focusNode ? String(focusNode.name || '') : '', emptyVal = <span className="pl-muted">{tr('tasks.emptyValue')}</span>;
  const attrs: Array<[string, React.ReactNode]> = [
    [tr('tasks.detail.moduleLabel'), task.module ? <span className="pl-module">{task.module}</span> : emptyVal],
    [tr('tasks.priorityField'), pri ? <span className={'pl-pri p' + task.priority}>{pri}</span> : emptyVal],
    [tr('tasks.detail.cycleLabel'), task.cycle ? <span className="pl-cycle">{task.cycle}</span> : emptyVal],
    [tr('tasks.detail.createdAtLabel'), task.createdAt ? friendlyTimeCell(task.createdAt) : emptyVal],
    [tr('tasks.colUpdated'), friendlyTimeCell(task.updatedAt)],
    [tr('tasks.colProgress'), <span className="pl-a-link" title={tr('tasks.detail.tabFlow')} onClick={() => selectTab('d')}><TaskProgress task={task} /></span>],
  ];

  return (<div ref={boxRef} className="pl-drawer" style={scopedStyle(rect)}>
    <div className="pl-drawer-panel" ref={panelRef} style={{ width: `${panelW}px` }} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={tr('tasks.detail.title', { id: task.displayId })}>
      {rect && rect.width >= PL_DRAWER_W.def ? <div className="pl-drawer-grip" onPointerDown={startDrag} title={tr('tasks.detail.resizeHint')} role="separator" aria-orientation="vertical" /> : null}
      {fresh ? <div className="pl-drawer-fresh" role="status">{tr('tasks.detail.fresh')}</div> : null}
      <div className="pl-drawer-a"><button className="pl-drawer-close pl-iconbtn" onClick={closeStable} aria-label={tr('common.close')} title={tr('common.close')}>✕</button>
        <div className="pl-a-kicker"><span className="pl-id">{task.displayId}</span>{task.graphName ? <span className="gk" style={{ fontSize: 'var(--pl-font-sm)' }}>{'· ' + task.graphName + (task.graphVersion ? ` v${task.graphVersion}` : '')}</span> : null}
          <span className="pl-spacer" />{statusCell(task.status)}{taskStatusExtra(task) ? <span className="pl-status-extra">{taskStatusExtra(task)}</span> : null}
          <div className="pl-drawer-acts">
            {upgradable ? <button type="button" className="pl-iconbtn has-upgrade" data-testid="drawer-btn-upgrade" disabled={busy} aria-label={tr('tasks.upgrade.available', { n: task.latestVersion })} onClick={openUpgrade}><IcoUpgrade /><span className="pl-dot" aria-hidden="true" /></button> : null}
            <button type="button" className="pl-iconbtn" data-testid="drawer-btn-edit" aria-label={tr('common.edit')} onClick={() => onEdit(task)}><IcoEdit /></button>
            {leaderSessionId ? <button type="button" className="pl-iconbtn" data-testid="drawer-btn-open-session" aria-label={tr('tasks.detail.openSession')} onClick={() => openAgentSession(ctx, leaderSessionId)}><IcoSession /></button> : null}
            <ConfirmButton type="button" className="pl-iconbtn danger" armedClassName=" armed" data-testid="drawer-btn-terminate" nativeTitle={false} icon={<IcoTerminate />} label={tr('tasks.detail.abort')} confirmLabel={tr('tasks.detail.abortTitle')} disabled={finished || busy || termUnsupported} resetMs={2500}
              title={tr(termUnsupported ? 'tasks.detail.terminateUnsupported' : 'tasks.detail.abortDanger')} armedTitle={tr('tasks.detail.abortTitle')} onConfirm={terminate} />
          </div></div>
        <h2 className="pl-a-title">{task.title}</h2>
        <div className="pl-a-meta"><span className="pl-a-owner">{(leadAgent || task.ownerName) ? owner(leadAgent || { name: task.ownerName, displayName: task.ownerName }, null) : <span className="pl-muted">{tr('common.unassigned')}</span>}</span>
          <span className="pl-a-sep" aria-hidden="true">·</span><span className="pl-a-node" title={currentLabel}>{`${tr('tasks.colCurrent')} · ${currentLabel || tr('tasks.emptyValue')}`}</span>
          {primary ? <button className="pl-button primary" disabled={busy} title={primary.title} onClick={primary.run}>{primary.label}</button> : null}</div></div>
      {upgrade ? <div className="pl-drawer-upgrade" data-testid="pl-upgrade-preview"><div className="pl-dp-q">{tr('tasks.upgrade.title', { n: upgrade.toVersion })}</div><div className="pl-dp-note">{tr('tasks.upgrade.hint')}</div>
        {upgradeList('tasks.upgrade.added', upgrade.added || [])}{upgradeList('tasks.upgrade.replaced', upgrade.replaced || [])}{upgradeList('tasks.upgrade.deleted', upgrade.deleted || [])}{upgradeList('tasks.upgrade.kept', upgrade.kept || [])}
        {(upgrade.added || []).concat(upgrade.replaced || [], upgrade.deleted || []).length ? null : <div className="pl-dp-note">{tr('tasks.upgrade.nothing')}</div>}
        <div className="pl-drawer-upgrade-actions"><button className="pl-button primary" disabled={upgrading} onClick={confirmUpgrade}>{tr('tasks.upgrade.confirm')}</button><button className="pl-button" disabled={upgrading} onClick={() => setUpgrade(null)}>{tr('common.cancel')}</button></div></div> : null}
      <div className="pl-drawer-tabs" role="tablist" aria-label={tr('tasks.detail.tabsLabel')} onKeyDown={onTabsKey}>
        {TABS.map(([key, lbl]) => <button key={key} role="tab" type="button" className={'pl-tab' + (tab === key ? ' on' : '')} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} aria-controls={'pl-pane-' + key} id={'pl-tab-' + key} onClick={() => selectTab(key)}>{tr(lbl)}</button>)}</div>
      <div className="pl-drawer-panes">
        <div className="pl-pane" role="tabpanel" id="pl-pane-b" aria-labelledby="pl-tab-b" hidden={tab !== 'b'}>
          <div className="pl-gsec" data-testid="drawer-sec-description">{tr('tasks.detail.groupDescription')}</div>
          {desc ? <div className={'pl-md pl-desc' + (descLong && !descOpen ? ' clamp' : '')} data-testid="drawer-desc" dangerouslySetInnerHTML={{ __html: renderMarkdown(desc) }} /> : <div className="pl-md pl-desc" data-testid="drawer-desc"><span className="pl-muted">{tr('tasks.detail.descEmpty')}</span></div>}
          {descLong ? <button className="pl-desc-toggle" onClick={() => setDescOpen(v => !v)}>{tr(descOpen ? 'tasks.detail.descLess' : 'tasks.detail.descMore')}</button> : null}
          <div className="pl-gsec" data-testid="drawer-sec-attrs">{tr('tasks.detail.groupBasic')}</div>
          <div className="pl-attrs">{attrs.map(([k, v]) => <div className="pl-attr" key={k}><span className="k">{k}</span><span className="v">{v}</span></div>)}</div>
          <div className="pl-gsec" data-testid="drawer-sec-notes">{tr('tasks.detail.groupNote')}</div>
          {Object.keys(note).length ? <div className="pl-note">{Object.entries(note).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => (
            <div className="pl-note-item" key={k}><div className="pl-note-head"><span className="pl-note-key" title={k}>{k}</span><span className="pl-note-acts">
              <button className="pl-note-act" onClick={() => setNoteEdit({ key: k, value: String(v), isNew: false, error: null })}>{tr('common.edit')}</button>
              <button className="pl-note-act" title={tr('common.delete')} onClick={() => deleteNoteKey(k)}>{tr('common.delete')}</button></span></div>
              <div className="pl-md pl-note-val" data-testid="drawer-note-value" dangerouslySetInnerHTML={{ __html: renderMarkdown(v) }} /></div>))}</div> : smallMuted(tr('tasks.note.empty'), 'div')}
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button className="pl-mini" onClick={() => setNoteEdit({ key: '', value: '', isNew: true, error: null })}>{tr('tasks.note.add')}</button>
            {noteEdit ? <span className="pl-muted" style={{ fontSize: 'var(--pl-font-xs)', alignSelf: 'center' }}>{tr('tasks.note.hint')}</span> : null}</div>
          {noteEdit ? <div className="pl-note-edit" style={{ marginTop: 8 }}>
            <input value={noteEdit.key} placeholder={tr('tasks.note.keyPlaceholder')} disabled={!noteEdit.isNew} onChange={e => setNoteEdit({ ...noteEdit, key: e.target.value })} />
            <textarea rows={3} value={noteEdit.value} placeholder={tr('tasks.note.valuePlaceholder')} onChange={e => setNoteEdit({ ...noteEdit, value: e.target.value })} />
            {noteEdit.error ? <div className="pl-ws-banner" role="alert">{noteEdit.error}</div> : null}
            <div style={{ display: 'flex', gap: 8 }}><button className="pl-button primary" onClick={saveNote}>{tr('common.save')}</button><button className="pl-button" onClick={() => setNoteEdit(null)}>{tr('common.cancel')}</button></div></div> : null}
          {diagRows.length ? <div className="pl-diag" data-testid="pl-diag"><div className="pl-gsec">{tr('tasks.diag.title')}</div>
            {diagRows.map((r) => <div className="pl-dyn-row" key={r.nodeId} title={r.lines.join(' · ')}><StatusIcon status="running" size={13} /><span className="pl-dyn-ev"><strong>{r.nodeName}</strong>{r.lines.map((l, i) => <span key={i} className="pl-chip">{l}</span>)}</span></div>)}
          </div> : null}
          <div className="pl-gsec" data-testid="drawer-sec-activity">{tr('tasks.detail.dynamicLabel')}</div>
          <div className="pl-dyn">{dynItems.length ? dynItems.map((row, i) => <div className="pl-dyn-row" key={row.id || i} title={row.text}><span className="pl-tl-dot" aria-hidden="true" />{row.code ? <code className="pl-dyn-code">{row.code}</code> : <span className="pl-dyn-ev">{row.text}</span>}{friendlyTimeCell(row.at)}</div>)
            : <div className="pl-dyn-row"><StatusIcon status={focusNode ? nodeDisplayStatus(focusNode) : 'todo'} size={13} /><span className="pl-dyn-ev">{summaryText}</span><span className="pl-derived">{tr('tasks.detail.eventDerived')}</span></div>}</div>
          {dynamics.length > dynLimit ? <button className="pl-desc-toggle" onClick={() => setDynLimit(v => v + DYN_PAGE)}>{tr('tasks.detail.dynMore')}</button> : null}</div>
        <div className="pl-pane pl-pane-fill" role="tabpanel" id="pl-pane-c" aria-labelledby="pl-tab-c" hidden={tab !== 'c'}><WorkspaceFiles task={task} setToast={setToast} sessionId={sessionId} ctx={ctx} workspacePath={workspacePath} /></div>
        <div className="pl-pane pl-pane-fill" role="tabpanel" id="pl-pane-d" aria-labelledby="pl-tab-d" hidden={tab !== 'd'}>{nodes.length ? <div className="pl-drawer-flow"><FitToBox mode="width"><DrawerFlow nodes={nodes} edges={task.edges || []} agents={agentsById} /></FitToBox><div className="pl-canvas-foot"><CanvasLegend /><span>{tr('canvas.instanceHint')}</span></div></div> : smallMuted(tr('tasks.detail.noNodes'))}</div>
      </div></div></div>);
}

/* v0.7.0 T018：「节点流程」页改用工作流页的同一套自动排法——canvas-math 的 wfLayout（单列、按环节顺序）、wfEdgePath ＋ wfReworkBulge
   （返工线从右侧绕出），节点格子与画布尺寸算法都取工作流页的值（wfSizeOf、右边距 34、下边距 30、最小 340×240）。
   不再用「同级节点横排」的 taskFlowLayout，也不保留手工拖动位置（需求文档执行口径）。卡片内容沿用原任务画布：环节名、Agent、状态图标。 */
function DrawerFlow({ nodes, edges, agents }: { nodes: UiRow[]; edges: UiRow[]; agents: UiRow }) {
  const keyed = useMemo(() => (nodes || []).map((n: UiRow) => ({ ...n, key: n.id || n.key })), [nodes]);
  const wired = useMemo(() => (edges || []).map((e: UiRow) => ({ ...e, fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey, kind: e.kind || 'flow' })), [edges]);
  const { placed, size } = useMemo(() => {
    const { pos } = wfLayout(keyed, wired);
    const placed: UiRow[] = keyed.map((n: UiRow) => { const p: { x: number; y: number } = pos.get(n.key) || { x: 40, y: 40 }; return { ...n, x: p.x, y: p.y }; });
    let w = 340, h = 240; for (const n of placed) { const s = wfSizeOf(n.nodeRole); w = Math.max(w, n.x + s.w + 34); h = Math.max(h, n.y + s.h + 30); }
    return { placed, size: { w, h } };
  }, [keyed, wired]);
  const rowOf = useMemo(() => wfRows(placed, wired), [placed, wired]), byKey = useMemo(() => new Map(placed.map((n: UiRow) => [n.key, n])), [placed]);
  const wires: CanvasWire[] = [];
  wired.forEach((e: UiRow, i: number) => {
    const a = byKey.get(e.fromKey), b = byKey.get(e.toKey); if (!a || !b) return;
    const kind = e.kind || 'flow', g = wfEdgePath(a, b, kind, kind === 'rework' ? wfReworkBulge(rowOf, wired, e.fromKey, e.toKey) : 0);
    const label = e.label || (kind === 'rework' && e.maxIterations ? tr('canvas.reworkTag', { n: e.maxIterations }) : '');
    wires.push({ key: 'e' + i, d: g.d, className: 'pl-gedge' + (kind === 'rework' ? ' loop' : ''), markerEnd: kind === 'rework' ? 'url(#pl-arrow-loop)' : 'url(#pl-arrow)',
      ...(label ? { label, labelClass: 'pl-glabel', labelX: g.lx, labelY: g.ly } : {}) });
  });
  return (<div className="pl-canvas-wrap" role="application" aria-label={tr('canvas.instanceTitle')}>
    <div className="pl-canvas" style={{ width: size.w, height: size.h }}>
      <svg className="pl-edges" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
        <CanvasArrows arrow="pl-arrow" loop="pl-arrow-loop" width={6} /><CanvasEdgeLayer wires={wires} />
      </svg>
      {placed.map((n: UiRow) => {
        const st = nodeDisplayStatus(n), done = st === 'done' || st === 'completed', attrs = { 'data-testid': 'drawer-flow-node' };
        if (n.nodeRole === 'start' || n.nodeRole === 'end' || n.kind === 'marker') return (
          <CanvasNodeFrame key={n.key} className={'pl-gnode marker ' + (n.nodeRole === 'start' ? 'start' : 'end') + (done ? ' is-done' : '')} style={{ left: n.x, top: n.y }} attrs={attrs}>
            <div className="marker-icon">{n.nodeRole === 'start' ? '▶' : '■'}</div>
            <div className="marker-label">{n.name || tr(n.nodeRole === 'start' ? 'canvas.startLabel' : 'canvas.endLabel')}</div>
            <span className="gstatus"><StatusIcon status={st} size={13} /></span></CanvasNodeFrame>);
        const statusCls = done ? 'is-done' : st === 'running' ? 'is-run' : (st === 'blocked' || st === 'awaiting') ? 'is-block' : '', agent = agents.get(n.assigneeAgentId || n.agentId);
        return (<CanvasNodeFrame key={n.key} className={'pl-gnode ' + statusCls} style={{ left: n.x, top: n.y }} attrs={attrs}>
          <span className="gstatus"><StatusIcon status={st} size={16} /></span>
          <div className="gname">{n.displayId ? `${n.displayId} ` : ''}{n.name}{n.nodeRole === 'normal' ? <NodeKindIcon kind={n.kind} size={10} /> : null}</div>
          <div className="gagent">{agent ? [<Avatar agent={agent} key="a" />, <span key="n">{agent.displayName || agent.name}</span>] : <span>{tr('canvas.unassigned')}</span>}</div>
        </CanvasNodeFrame>);
      })}
    </div></div>);
}

/* ===== 工作空间文件浏览器（原 WorkspaceFiles.tsx） ===== */
type SortKey = 'name' | 'size' | 'time';
const HEAD_COLS: Array<[SortKey, string, string, string]> = [
  ['name', '', 'tasks.detail.sortByName', 'tasks.detail.sortName'], ['size', 'pl-ws-hsize', 'tasks.file.sizeCol', 'tasks.file.sizeCol'], ['time', 'pl-ws-htime', 'tasks.detail.sortByTime', 'tasks.file.timeCol'],
];
const topDirs = (d: UiRow) => new Set<string>((Array.isArray(d?.entries) ? d.entries : []).filter((e: UiRow) => e.kind === 'dir').map((e: UiRow) => String(e.name)));
const wsRel = (base: string, abs: string) => (base && abs.startsWith(base + '/') ? abs.slice(base.length + 1) : abs);
const dirSize = (e: UiRow) => (e.kind === 'dir' ? (e.children?.length || 0) : (Number(e.size) || 0));

export function WorkspaceFiles({ task, setToast, sessionId, ctx, workspacePath }: UiRow) {
  const [data, setData] = useState<any>(() => WS_TREE_CACHE.get(task.id) || null);
  const [loading, setLoading] = useState(false), [error, setError] = useState<string | null>(null), [sortBy, setSortBy] = useState<SortKey>(loadWsSort);
  const [selected, setSelected] = useState<string | null>(null), [menu, setMenu] = useState<any>(null), [expanded, setExpanded] = useState<Set<string>>(() => topDirs(data));
  const seqRef = useRef(0), autoTaskRef = useRef<string | null>(data ? task.id : null);

  const load = async (force: boolean) => {
    if (!force && WS_TREE_CACHE.has(task.id)) { setData(WS_TREE_CACHE.get(task.id)); return; }
    const seq = ++seqRef.current; setLoading(true); setError(null);
    const r: UiRow = await queryAction('workspace', 'task.dir', { taskId: task.id }, sessionId);
    if (seq !== seqRef.current) return;
    setLoading(false);
    if (!r.ok) { setError(r.error); return; }
    const next = r.data || null; if (next) WS_TREE_CACHE.set(task.id, next); setData(next);
  };
  useEffect(() => {
    setData(WS_TREE_CACHE.get(task.id) || null); setError(null); setSelected(null); setMenu(null); autoTaskRef.current = null;
    load(false); return () => { seqRef.current += 1; };
  }, [task.id]);
  useEffect(() => { if (!data || autoTaskRef.current === task.id) return; autoTaskRef.current = task.id; setExpanded(topDirs(data)); }, [data, task.id]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null), onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    for (const ev of ['click', 'resize']) window.addEventListener(ev, close); window.addEventListener('keydown', onKey);
    return () => { for (const ev of ['click', 'resize']) window.removeEventListener(ev, close); window.removeEventListener('keydown', onKey); };
  }, [menu]);

  const toggle = (rel: string) => setExpanded(p => { const n = new Set(p); n.has(rel) ? n.delete(rel) : n.add(rel); return n; });
  const setSort = (v: SortKey) => { setSortBy(v); saveWsSort(v); };
  const base = String(workspacePath || '').replace(/\/+$/, ''), absRoot = String(task.tempDir || data?.root || ''), relRoot = wsRel(base, absRoot);

  const copyText = (text: string) => copyToast(text, setToast, tr('toast.taskPathCopied'), tr('toast.taskPathCopyFailed'));
  const addToInput = (info: { rel: string; abs: string; label: string; kind: string }) => {
    const r: UiRow = insertPathReference(ctx, sessionId, info);
    setToast?.(r.ok ? { text: tr('toast.pathAddedToInput') } : { text: tr(r.reason === 'no-session' ? 'toast.pathNoSession' : 'toast.pathAddFailed'), kind: 'error' });
  };
  const openWithSystem = async (abs: string) => {
    const r: UiRow = await queryAction('workspace', 'file.open', { taskId: task.id, path: abs, mode: 'system' }, sessionId);
    if (setToast && !r.ok) setToast({ text: tr('tasks.file.openFailed'), kind: 'error' });
  };
  const openAuto = async (abs: string) => { if (!openWorkspaceResource(ctx, abs)) await openWithSystem(abs); };
  const openMenu = (e: React.MouseEvent, info: UiRow) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX + 2, y: e.clientY + 2, ...info }); };

  const entries = Array.isArray(data?.entries) ? data.entries : [], reason = typeof data?.reason === 'string' ? data.reason : '';
  const sortEntries = (list: UiRow[]) => [...(list || [])].sort((a, b) => {
    if ((a.kind === 'dir') !== (b.kind === 'dir')) return a.kind === 'dir' ? -1 : 1;
    if (sortBy === 'size') { const diff = dirSize(b) - dirSize(a); if (diff) return diff; }
    else if (sortBy === 'time') { const t = String(b.mtime || '').localeCompare(String(a.mtime || '')); if (t) return t; }
    return String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
  });

  const rows: React.ReactNode[] = [];
  const walk = (list: UiRow[], depth: number, prefix: string, parentAbs: string) => sortEntries(list).forEach(entry => {
    const rel = prefix ? `${prefix}/${entry.name}` : String(entry.name), abs = `${parentAbs || absRoot}/${entry.name}`;
    const isDir = entry.kind === 'dir', open = isDir && expanded.has(rel), kids = isDir && Array.isArray(entry.children) ? entry.children : [];
    const info = { rel: wsRel(base, abs), abs, label: String(entry.name), kind: entry.kind };
    const size = isDir ? (kids.length ? tr(kids.length === 1 ? 'tasks.detail.dirCountOne' : 'tasks.detail.dirCount', kids.length === 1 ? undefined : { n: kids.length }) : '') : formatBytes(entry.size);
    rows.push(<div key={rel} className={'pl-ws-row' + (isDir ? ' dir' : '') + (selected === rel ? ' sel' : '')} style={{ paddingLeft: `${8 + depth * 14}px` }} title={rel}
      onClick={() => (isDir ? toggle(rel) : setSelected(rel))} onDoubleClick={e => { e.preventDefault(); openAuto(abs); }} onContextMenu={e => openMenu(e, info)}>
      <span className="pl-ws-chev" aria-hidden="true">{isDir ? <WsChevron open={open} /> : null}</span>
      {isDir ? <span className="pl-ws-ico folder"><FolderGlyph open={open} /></span> : <span className="pl-ws-ico file" aria-hidden="true" dangerouslySetInnerHTML={{ __html: fileIconSvg(entry.name, entry.kind) }} />}
      <span className="pl-ws-name">{entry.name}</span><span className="pl-ws-size">{size}</span><span className="pl-ws-time" title={timeTitle(entry.mtime)}>{friendlyTimeText(entry.mtime)}</span></div>);
    if (open) walk(kids, depth + 1, rel, abs);
  });
  walk(entries, 0, '', absRoot);

  const stateMsg = loading ? tr('tasks.detail.filesLoading') : error || reason || (!entries.length ? tr('tasks.detail.filesEmpty') : '');
  const menuActions: Array<[string, () => void]> = menu ? [
    ['tasks.file.openDsh', () => openAuto(menu.abs)], ['tasks.file.openFinder', () => openWithSystem(menu.abs)],
    ['tasks.detail.copyRelPath', () => copyText(menu.rel)], ['tasks.detail.copyAbsPath', () => copyText(menu.abs)],
    ['tasks.detail.addToInput', () => addToInput({ rel: menu.rel, abs: menu.abs, label: menu.label, kind: menu.kind })],
  ] : [];
  return (<div className="pl-ws"><div className="pl-ws-pathrow">
    <code className="pl-ws-path" title={absRoot || ''} onContextMenu={e => openMenu(e, { rel: relRoot, abs: absRoot, label: String(relRoot || '').split('/').pop() || '', kind: 'dir' })}>{relRoot || tr('tasks.emptyValue')}</code>
    <button className="pl-iconbtn" type="button" onClick={() => load(true)} title={tr('tasks.detail.filesRefresh')} aria-label={tr('tasks.detail.filesRefresh')}>⟳</button></div>
    {stateMsg ? <div className="pl-ws-state">{stateMsg}</div> : <div className="pl-ws-tree" aria-label={tr('tasks.detail.workspaceLabel')}><div className="pl-ws-head">
      {HEAD_COLS.map(([k, cls, tip, lbl]) => <button key={k} type="button" className={[cls, sortBy === k && 'on'].filter(Boolean).join(' ')} title={tr(tip)} onClick={() => setSort(k)}>{tr(lbl)}</button>)}
    </div>{data?.truncated ? <div className="pl-ws-banner">{tr('tasks.detail.filesTruncated')}</div> : null}{rows}</div>}
    {menu ? <div className="pl-ctxmenu" style={{ left: Math.min(menu.x, Math.max(8, (window.innerWidth || 1200) - 190)), top: menu.y }} role="menu" onClick={e => e.stopPropagation()}>
      {menuActions.map(([k, fn]) => <button key={k} role="menuitem" onClick={() => { fn(); setMenu(null); }}>{tr(k)}</button>)}</div> : null}</div>);
}
