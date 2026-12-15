import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { loadTreeUi, saveTreeUi } from '../../store/prefs';
import { openAgentSession } from '../../bridge/resource';
import { AgentTree } from '../agents/AgentTree';
import { TasksView } from './TasksView';

const clampTreeW = (w: number) => Math.max(240, Math.min(600, w));

export function TaskWorkspace(props: any) {
  const treeW = typeof props.treeW === 'number' ? props.treeW : 320, setTreeW = typeof props.setTreeW === 'function' ? props.setTreeW : () => {};
  const [railOpen, setRailOpen] = useState(() => loadTreeUi().open !== false);
  const [barWide, setBarWide] = useState(true), [avail, setAvail] = useState<number | null>(null), [treeResizing, setTreeResizing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null), cleanupRef = useRef<(() => void) | null>(null);
  const treeData = Array.isArray(props.state.agentTree) ? props.state.agentTree : (props.state.agentTree?.roots || props.state.agentTree?.flat || []);
  /* v29 直接对话：solo 会话不进任务树数据，按 state.agentChats 另补成树里的独立根行。 */
  const treeChats = Array.isArray(props.state.agentChats) ? props.state.agentChats : [];
  const wsName = String(props.state.workspace?.name || '').trim();

  useLayoutEffect(() => {
    const el = rootRef.current, root = el?.closest?.('.pl-root') || null;
    if (!el) return;
    const apply = () => {
      setBarWide((el.clientWidth || 0) >= 720);
      const rr = (root || el).getBoundingClientRect();
      let padB = 0; try { padB = parseFloat(getComputedStyle(root || el).paddingBottom || '0') || 0; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
      setAvail(Math.max(320, Math.round(rr.bottom - padB - el.getBoundingClientRect().top)));
    };
    apply();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    if (ro) { ro.observe(el); if (root) ro.observe(root); }
    window.addEventListener('resize', apply);
    return () => { ro?.disconnect(); window.removeEventListener('resize', apply); };
  }, []);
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
    <div className="pl-task-main"><TasksView {...props} barWide={barWide} /></div>
    {railOpen ? (<aside className="pl-tree-col" style={{ width: `${treeW}px` }}>
      <div className={'pl-tree-grip' + (treeResizing ? ' on' : '')} role="separator" aria-orientation="vertical" tabIndex={0} onPointerDown={startTreeResize} onKeyDown={onTreeKey}
        aria-label={tr('agents.tree.resize')} aria-valuenow={treeW} aria-valuemin={240} aria-valuemax={600} title={tr('agents.tree.resize')} />
      <div className="pl-tree-col-body">
        <div className="pl-tree-col-head"><strong title={tr('agents.tree.title')}>{wsName ? `${tr('agents.tree.title')} · ${wsName}` : tr('agents.tree.title')}</strong><span className="pl-spacer" />
          <button className="pl-mini pl-tree-collapse" onClick={() => setRail(false)} aria-expanded={true} aria-label={tr('agents.tree.collapse')} title={tr('agents.tree.collapse')}>»</button></div>
        {treeData.length || treeChats.length ? <AgentTree treeData={treeData} agents={props.state.agents || []} instances={props.state.instances || []} tasks={props.state.tasks || []} chats={treeChats} hideTitle sessionId={props.sessionId} setToast={props.setToast} onOpen={(sid: string) => openAgentSession(props.ctx, sid)} />
          : <div className="pl-tree"><div className="pl-tree-empty"><strong>{tr('empty.tree')}</strong><span>{tr('empty.treeHint')}</span></div></div>}</div></aside>
    ) : <button className="pl-tree-rail" onClick={() => setRail(true)} aria-label={tr('agents.tree.expand')} title={tr('agents.tree.expand')} aria-expanded={false}><span className="ic">«</span><span className="lbl">Agent</span></button>}</div>);
}
