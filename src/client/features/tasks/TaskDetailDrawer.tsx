import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { tr } from '../../i18n';
import { statusCell, priorityBadge, friendlyTimeCell, friendlyTimeText, timeLabel, timeTitle, formatBytes, owner, agentById, taskHumanBlocked, taskSegments, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskStatusExtra } from '../../lib/format';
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
import { isCurrentTrackStatus, trackNodeTiming, trackSessionIdOf } from '../../lib/node-track';
import { ownerSnapshotOf } from '../../lib/task-logic';
import { flowDurationZh } from '../../lib/row-track';
import { isClosedTaskStatus, taskStatusOf } from '../../../shared/status';
import { isNoteKeyValid } from '../../../shared/note-key';
import { copyToast } from '../shells/PanelShell';
import { fileIconSvg } from '../../file-icons';
import type { UiRow } from '../../lib/types';
import { Avatar } from '../../components/Avatar';
import { renderMarkdown } from '../../lib/text-utils';
import type { SetToast } from '../../lib/types';
import { TaskTimeline } from './TaskTimeline';

/* 页签顺序（T019 契约 §0）：基本信息｜动态｜工作空间｜节点流程。 */
const TAB_KEYS = ['b', 'e', 'c', 'd'] as const;
const TABS = [['b', 'tasks.detail.tabBasic'], ['e', 'tasks.detail.tabActivity'], ['c', 'tasks.detail.tabWorkspace'], ['d', 'tasks.detail.tabFlow']] as const;
const normalizeNote = (raw: UiRow): Record<string, string> => (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
const smallMuted = (text: string, Tag: 'div' | 'span' = 'span') => <Tag className="pl-muted" style={{ fontSize: 'var(--pl-font-sm)' }}>{text}</Tag>;
/* v0.7.0 T018：头部四枚图标按钮共用一套线框图标——同 viewBox（Svg 基座默认 14）、同描边宽度；悬停提示走 .pl-drawer-acts 的 CSS 伪元素（文字取 aria-label）。 */
const ACT_STROKE = 1.4;
const IcoUpgrade = () => <Svg strokeWidth={ACT_STROKE}>{S('M7 11V3.6')}{S('M3.8 6.8 7 3.6l3.2 3.2')}{S('M2.8 12h8.4')}</Svg>;
const IcoEdit = () => <Svg strokeWidth={ACT_STROKE}>{S('M2.5 11.5l.6-2.7 6.5-6.5a1.1 1.1 0 0 1 1.6 0l.5.5a1.1 1.1 0 0 1 0 1.6l-6.5 6.5z')}{S('M8.9 3l2.1 2.1')}</Svg>;
const IcoSession = () => <Svg strokeWidth={ACT_STROKE}>{S('M2.3 3.5h9.4v5.8H7.5L4.7 11.5V9.3H2.3z')}</Svg>;
const IcoTerminate = () => <Svg strokeWidth={ACT_STROKE}><rect x={3.7} y={3.7} width={6.6} height={6.6} rx={1.2} /></Svg>;

export function TaskDetailDrawer(props: UiRow) {
  const panel = usePanel(), { task, close, onClose, onEdit, runTask, leaderSessionId, tick, editOpen, workspacePath, openTab, instances } = props;
  const agents = props.agents ?? panel?.agents ?? new Map(), act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false;
  const ctx = props.ctx ?? panel?.ctx, setToast = props.setToast ?? panel?.setToast, sessionId = props.sessionId ?? panel?.sessionId;
  const storeTick = useStoreTick(), liveTick = tick ?? storeTick;
  const [fresh, setFresh] = useState(false), [termUnsupported, setTermUnsupported] = useState(false), [drawerW, setDrawerW] = useState<number>(loadDrawerWidth);
  const [dragW, setDragW] = useState<number | null>(null), [tab, setTab] = useState<string>(() => (typeof openTab === 'string' && openTab ? openTab : loadDrawerTab())), [menuOpen, setMenuOpen] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const serverNote = normalizeNote(task.note), serverNoteSig = JSON.stringify(serverNote);
  const [note, setNote] = useState<Record<string, string>>(serverNote), [noteEdit, setNoteEdit] = useState<{ key: string; value: string; isNew: boolean; error: string | null } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null), boxRef = useRef<HTMLDivElement>(null), dragCleanupRef = useRef<(() => void) | null>(null), seenTick = useRef(liveTick), closeRef = useRef(onClose || close);
  closeRef.current = onClose || close;
  const closeStable = useCallback(() => closeRef.current?.(), []), rect = useScopeRect(boxRef, scopeRectOf, '.pl-root');
  useDialogFocus(panelRef, closeStable, !editOpen);
  useEffect(() => { setNoteEdit(null); }, [task.id]);
  /* T025 M2（D-S2-1）：点「进度」等同手动切到「节点流程」页签并更新页签记忆；openTab 不变时不覆盖手动切换。 */
  useEffect(() => { if (typeof openTab === 'string' && openTab) { setTab(openTab); saveDrawerTab(openTab); } }, [openTab]);
  useEffect(() => { setNote(serverNote); }, [task.id, serverNoteSig]);
  useEffect(() => () => { dragCleanupRef.current?.(); }, []);
  useEffect(() => { if (rect && panelRef.current) try { ((panelRef.current.querySelector(FOCUSABLE) as HTMLElement | null) || panelRef.current).focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }, [rect]);
  useEffect(() => { if (liveTick === seenTick.current) return; seenTick.current = liveTick; setFresh(true); const t = setTimeout(() => setFresh(false), 2000); return () => clearTimeout(t); }, [liveTick]);
  /* T022 M4（TD-T018-03）：点外关闭限定在插件页作用域——.pl-root/.pl-overlay-host 之外（DSH 会话区、输入框、左栏）的点击不收侧栏。
     注意共用钩子在传 ignore 时不做 contains 判断（ST-07 语义），这里逐类显式忽略：
     ① DSH 区域（面板外）不收；② 侧栏内部不收；③ 插件页内的浮层（决策弹框 .pl-modal-dp、遮罩与 overlay 层）算「内部」不收——
     面板内弹框就挂在 .pl-root 子树下（S4 第 2 轮退回 §五-2），必须按浮层类名单独放行。 */
  const ignoreClose = (t: EventTarget | null): boolean => {
    const el = t as Element | null;
    if (!el?.closest?.('.pl-root, .pl-overlay-host')) return true;
    if (panelRef.current?.contains(el)) return true;
    return Boolean(el.closest?.('.pl-overlay-host, .pl-ov-scope, .pl-modal'));
  };
  useOutsideClose(panelRef, closeStable, { active: !editOpen, ignore: t => ignoreClose(t) });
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
  /* act() 返回 { ok, data }：升级预览（confirmationNeeded）与结果都在 data 里；原实现读 r.confirmationNeeded 恒为 undefined，
     也没关掉 act 的默认成功 toast，所以点升级按钮没有任何反应。预览/确认都传 doneMsg=false，提示由本处按结果给。 */
  const openUpgrade = async () => {
    const r = await act('task.upgrade', { taskId: task.id }, false);
    if (!r.ok) return;
    const d = r.data && typeof r.data === 'object' ? r.data : null;
    if (d && d.confirmationNeeded) setUpgrade(d);
  };
  const confirmUpgrade = async () => {
    if (!upgrade) return; setUpgrading(true);
    try {
      const r = await act('task.upgrade', { taskId: task.id, confirm: true }, false);
      setUpgrade(null);
      if (r.ok) setToast({ text: tr('toast.taskUpgraded', { n: upgrade.toVersion }) });
    } finally { setUpgrading(false); }
  };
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
  const desc = String(task.description || '');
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
    <div className="pl-drawer-panel" ref={panelRef} data-testid="tasks-drawer" style={{ width: `${panelW}px` }} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={tr('tasks.detail.title', { id: task.displayId })}>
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
        <div className="pl-a-meta"><span className="pl-a-owner">{(leadAgent || task.ownerName) ? owner(leadAgent || ownerSnapshotOf(task), null) : <span className="pl-muted">{tr('common.unassigned')}</span>}</span>
          <span className="pl-a-sep" aria-hidden="true">·</span><span className="pl-a-node" title={currentLabel}>{`${tr('tasks.colCurrent')} · ${currentLabel || tr('tasks.emptyValue')}`}</span>
          {primary ? <button className="pl-button primary" disabled={busy} title={primary.title} onClick={primary.run}>{primary.label}</button> : null}</div></div>
      {upgrade ? <div className="pl-drawer-upgrade" data-testid="pl-upgrade-preview"><div className="pl-dp-q">{tr('tasks.upgrade.title', { n: upgrade.toVersion })}</div><div className="pl-dp-note">{tr('tasks.upgrade.hint')}</div>
        {upgradeList('tasks.upgrade.added', upgrade.added || [])}{upgradeList('tasks.upgrade.replaced', upgrade.replaced || [])}{upgradeList('tasks.upgrade.deleted', upgrade.deleted || [])}{upgradeList('tasks.upgrade.kept', upgrade.kept || [])}
        {(upgrade.added || []).concat(upgrade.replaced || [], upgrade.deleted || []).length ? null : <div className="pl-dp-note">{tr('tasks.upgrade.nothing')}</div>}
        <div className="pl-drawer-upgrade-actions"><button className="pl-button primary" disabled={upgrading} onClick={confirmUpgrade}>{tr('tasks.upgrade.confirm')}</button><button className="pl-button" disabled={upgrading} onClick={() => setUpgrade(null)}>{tr('common.cancel')}</button></div></div> : null}
      <div className="pl-drawer-tabs" role="tablist" aria-label={tr('tasks.detail.tabsLabel')} onKeyDown={onTabsKey}>
        {TABS.map(([key, lbl]) => <button key={key} role="tab" type="button" className={'pl-tab' + (tab === key ? ' on' : '')} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} aria-controls={'pl-pane-' + key} id={'pl-tab-' + key} data-testid="tasks-drawer-tab" data-key={key} onClick={() => selectTab(key)}>{tr(lbl)}</button>)}</div>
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
        </div>
        <div className="pl-pane pl-pane-fill" role="tabpanel" id="pl-pane-e" aria-labelledby="pl-tab-e" hidden={tab !== 'e'} data-testid="pl-dyn-tabpane"><TaskTimeline key={task.id} taskId={String(task.id)} visible={tab === 'e'} liveTick={liveTick} sessionId={sessionId} /></div>
        <div className="pl-pane pl-pane-fill" role="tabpanel" id="pl-pane-c" aria-labelledby="pl-tab-c" hidden={tab !== 'c'}><WorkspaceFiles task={task} setToast={setToast} sessionId={sessionId} ctx={ctx} workspacePath={workspacePath} /></div>
        <div className="pl-pane pl-pane-fill" role="tabpanel" id="pl-pane-d" aria-labelledby="pl-tab-d" hidden={tab !== 'd'}>{nodes.length ? <DrawerFlow nodes={nodes} agents={agentsById} instances={instances} ctx={ctx} setToast={setToast} /> : smallMuted(tr('tasks.detail.noNodes'))}</div>
      </div></div></div>);
}

/* T025 S4 反馈 3（Geeson 授权重新设计）：「节点流程」页签 = 纵向时间线。
   左侧 28px 状态轨道（状态点 + 竖线连接段，tasks-flow-arrow 锚点落在竖线上），右侧主体三行：
   ① 环节名（md/600）+ 状态药丸「圆点＋文字」同一基线；② 负责人（18px 头像＋名字，可开会话）· 耗时 · 开始 · 完成（xs 次级文字，「 · 」分隔，缺失不占位）；③ 说明两行截断全文在 title。
   状态不只靠颜色：已完成实心绿、进行中实心黄带光环、未开始空心灰，并始终带文字。当前环节浅底 + 左侧强调条。返工边呈现归 T3。 */
const flowDurationText = (ms: number | null): string => flowDurationZh(ms, tr as (key: string, vars?: Record<string, unknown>) => string);
const agentName = (a: { displayName?: unknown; name?: unknown } | null | undefined): string => String(a?.displayName || a?.name || '');
type AgentLike = { name?: string; displayName?: string; avatarSeed?: string; avatarColor?: string; [key: string]: unknown };

/** 时间线步态：done（实心绿）/ cur（实心黄带光环，含进行中、受阻、等人）/ todo（空心灰）。 */
const flowStepKind = (status: string): 'done' | 'cur' | 'todo' => {
  if (status === 'completed') return 'done';
  if (isCurrentTrackStatus(status) || status === 'paused') return 'cur';
  return 'todo';
};

function DrawerFlow({ nodes, agents, instances, ctx, setToast }: { nodes: UiRow[]; agents: UiRow; instances?: unknown; ctx?: UiRow; setToast?: SetToast }) {
  const list = useMemo(() => {
    const normal = (nodes || []).filter((n: UiRow) => n.nodeRole === 'normal');
    return normal.map((n: UiRow, i: number) => ({ n, i })).sort((a, b) => {
      const na = Number(a.n.displayId), nb = Number(b.n.displayId);
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
      return a.i - b.i;
    }).map((x) => x.n);
  }, [nodes]);
  const agentsMap: Map<string, AgentLike> = agents instanceof Map ? (agents as unknown as Map<string, AgentLike>) : new Map();
  const openSession = (sid: string) => {
    if (!sid) { setToast?.({ text: tr('tasks.track.noSession') }); return; }
    if (!ctx || !openAgentSession(ctx, sid)) setToast?.({ text: tr('tasks.file.openFailed'), kind: 'warn' });
  };
  return (<div className="pl-flow-list" data-testid="tasks-flow-list">
    {list.map((n: UiRow, i: number) => {
      const disp = nodeDisplayStatus(n), cur = isCurrentTrackStatus(disp), kind = flowStepKind(disp);
      const timing = trackNodeTiming(n), durText = flowDurationText(timing.durationMs);
      const statusWord = nodeStatusText(disp);
      const who = nodeOwnerOf<AgentLike>(agentsMap, n as { assigneeAgentId?: unknown; assigneeName?: unknown });
      /* 头像以环节记录为准（assigneeAvatarSeed/Color 由任务节点直接带出）；再退回 Agent 列表里的对象。 */
      const nodeAvatar = (n.assigneeAvatarSeed || n.assigneeAvatarColor) ? { ...(who || {}), avatarSeed: n.assigneeAvatarSeed as string | undefined, avatarColor: n.assigneeAvatarColor as string | undefined } : who;
      const isHuman = String(n.kind || '') === 'human' || String(n.assigneeKind || '') === 'human';
      const nodeAssignee = String(n.assigneeName || '').trim();
      const label = isHuman ? (nodeAssignee || agentName(who)) : agentName(who);
      const sid = trackSessionIdOf(n, instances) || '';
      const promptText = String(n.prompt || '').trim();
      const ownerAgent: AgentLike | null = isHuman
        ? { name: nodeAssignee || label, displayName: nodeAssignee || label, avatarSeed: n.assigneeAvatarSeed as string | undefined, avatarColor: n.assigneeAvatarColor as string | undefined, kind: 'human' }
        : nodeAvatar;
      const cls = 'pl-flow-card' + (kind === 'done' ? ' is-done' : kind === 'cur' ? ' is-cur' : '') + (disp === 'blocked' ? ' is-blocked' : '') + (disp === 'awaiting' ? ' is-awating' : '');
      return (<React.Fragment key={String(n.id ?? i)}>
        <div className={cls} data-testid="tasks-flow-card" data-index={String(i + 1)} data-kind={kind} aria-current={cur ? 'step' : undefined}>
          <div className="pl-flow-rail">
            <span className="pl-flow-dot" aria-hidden="true"><span className="pl-flow-dot-in" /></span>
          </div>
          {i < list.length - 1 ? <span className={'pl-flow-arrow' + (kind === 'done' ? ' is-done' : '')} data-testid="tasks-flow-arrow" aria-hidden="true" /> : null}
          <div className="pl-flow-box">
            <div className="pl-flow-main">
              <div className="pl-flow-head">
                <span className="pl-flow-ava">{ownerAgent ? <Avatar agent={ownerAgent as unknown as UiRow} size={52} /> : <span className="pl-flow-ava pl-flow-ava-empty" aria-hidden="true">—</span>}</span>
                <div className="pl-flow-title">
                  <div className="pl-flow-name-wrap">
                    <div className="pl-flow-name" title={String(n.name || '')}><span className="pl-flow-seq">{String(n.displayId || i + 1)}</span>{String(n.name || '')}</div>
                    {label ? (
                      <button type="button" className={'pl-flow-owner' + (sid ? '' : ' is-static')}
                        title={sid ? tr('tasks.detail.openSession') : label}
                        aria-label={sid ? tr('tasks.openNodeSession', { name: label }) : label}
                        onClick={e => { e.stopPropagation(); if (sid) openSession(sid); }}>{label}</button>
                    ) : null}
                  </div>
                  <span className="pl-flow-pill"><span className="pl-flow-dot-in" aria-hidden="true" />{statusWord}</span>
                </div>
              </div>
              {(durText || timing.startedAt != null || timing.completedAt != null) ? (
                <div className="pl-flow-fields">
                  {durText ? <div className="pl-flow-field"><span className="pl-flow-row-k">{tr('tasks.flow.duration')}</span><span className="pl-flow-row-v">{durText}</span></div> : null}
                  {timing.startedAt != null ? <div className="pl-flow-field"><span className="pl-flow-row-k">{tr('tasks.flow.started')}</span><span className="pl-flow-row-v">{friendlyTimeText(timing.startedAt)}</span></div> : null}
                  {timing.completedAt != null ? <div className="pl-flow-field"><span className="pl-flow-row-k">{tr('tasks.flow.completed')}</span><span className="pl-flow-row-v">{friendlyTimeText(timing.completedAt)}</span></div> : null}
                </div>
              ) : null}
              {promptText ? <div className="pl-flow-desc" title={promptText}>{promptText}</div> : null}
            </div>
          </div>
        </div>
      </React.Fragment>);
    })}
  </div>);
}

/* ===== 工作空间文件浏览器（原 WorkspaceFiles.tsx） ===== */
type SortKey = 'name' | 'size' | 'time';
const HEAD_COLS: Array<[SortKey, string, string, string]> = [
  ['name', '', 'tasks.detail.sortByName', 'tasks.detail.sortName'], ['size', 'pl-ws-hsize', 'tasks.file.sizeCol', 'tasks.file.sizeCol'], ['time', 'pl-ws-htime', 'tasks.detail.sortByTime', 'tasks.file.timeCol'],
];
const topDirs = (d: WsTree | null) => new Set<string>((Array.isArray(d?.entries) ? d.entries : []).filter((e: WsEntry) => e.kind === 'dir').map((e: WsEntry) => String(e.name)));
const wsRel = (base: string, abs: string) => (base && abs.startsWith(base + '/') ? abs.slice(base.length + 1) : abs);
const dirSize = (e: UiRow) => (e.kind === 'dir' ? (e.children?.length || 0) : (Number(e.size) || 0));
/* T023 P4：WorkspaceFiles 的两处兜底 any 收成显式类型（服务端形状见 task.dir 的返回契约）。 */
type WsEntry = { name?: string; kind?: string; size?: number; mtime?: string; children?: WsEntry[] };
type WsTree = { root?: string; entries?: WsEntry[]; truncated?: boolean; reason?: string };
type WsMenu = { x: number; y: number; rel: string; abs: string; label: string; kind: string };

export function WorkspaceFiles({ task, setToast, sessionId, ctx, workspacePath }: UiRow) {
  const [data, setData] = useState<WsTree | null>(() => WS_TREE_CACHE.get(task.id) || null);
  const [loading, setLoading] = useState(false), [error, setError] = useState<string | null>(null), [sortBy, setSortBy] = useState<SortKey>(loadWsSort);
  const [selected, setSelected] = useState<string | null>(null), [menu, setMenu] = useState<WsMenu | null>(null), [expanded, setExpanded] = useState<Set<string>>(() => topDirs(data));
  const menuRef = useRef<HTMLDivElement | null>(null), seqRef = useRef(0), autoTaskRef = useRef<string | null>(data ? task.id : null);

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
  /* T023 P4（R16）：菜单的点外 / Escape / resize 关闭统一走 useOutsideClose，不再自挂 window 监听。
     指针事件必须是 click（右键打开菜单不能被自己的 mousedown 关掉）；菜单内点击由 menuRef.contains 挡住。 */
  const closeMenu = useCallback(() => setMenu(null), []);
  useOutsideClose(menuRef, closeMenu, { active: !!menu, event: 'click', escape: true, resize: true });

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
  const openMenu = (e: React.MouseEvent, info: Omit<WsMenu, 'x' | 'y'>) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX + 2, y: e.clientY + 2, ...info }); };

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
    const info = { rel: wsRel(base, abs), abs, label: String(entry.name), kind: String(entry.kind || '') };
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
    {menu ? <div ref={menuRef} className="pl-ctxmenu" style={{ left: Math.min(menu.x, Math.max(8, (window.innerWidth || 1200) - 190)), top: menu.y }} role="menu" onClick={e => e.stopPropagation()}>
      {menuActions.map(([k, fn]) => <button key={k} role="menuitem" onClick={() => { fn(); setMenu(null); }}>{tr(k)}</button>)}</div> : null}</div>);
}
