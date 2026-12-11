import React, { useState, useEffect, useRef, useMemo } from 'react';
import { tr } from '../../i18n';
import { agentById } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { NodeKindIcon } from '../../components/Icons';
import { wfPlace, wfEdgePath } from '../../components/FlowCanvasCore';
import { wfSizeOf, wfRows, wfReworkBulge } from '../../../shared/wf-coords';
import { l1OwnerOf } from '../../../shared/l1-owner';

const EDGE = 24;
const ArrowMarker = ({ id, color }: { id: string; color: string }) => <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={color} /></marker>;

export function WorkflowCanvas({ nodes, edges, agents, defaultL1, selected, onSelect, editable, onMoveStart, onMove, onConnect, onAvatarPick }: any) {
  const agentMap = useMemo(() => agents instanceof Map ? agents : agentById(agents || []), [agents]); const l1 = useMemo(() => l1OwnerOf(defaultL1, agents || []), [defaultL1, agents]);
  const display = useMemo(() => wfPlace(nodes || [], edges || []), [nodes, edges]); const { size, span, pos } = useMemo(() => {let w = 340, h = 240, minX = 0, minY = 0;
    for (const n of display) { const s = wfSizeOf(n.nodeRole); w = Math.max(w, n.x + s.w + 34); h = Math.max(h, n.y + s.h + 30); minX = Math.min(minX, n.x); minY = Math.min(minY, n.y); }
    return { size: { w, h }, span: { minX, minY, w: w - minX, h: h - minY }, pos: new Map<string, any>(display.map((n: any) => [n.key, n])) }; }, [display]);
  const rowOf = useMemo(() => wfRows(display, edges || []), [display, edges]); const wrapRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLDivElement>(null), movedRef = useRef(false);
  const ptrRef = useRef<{ x: number; y: number } | null>(null), rafRef = useRef(0), dragMoveRef = useRef<(() => void) | null>(null);
  const [scale, setScale] = useState(1), [link, setLink] = useState<{ fromKey: string; x: number; y: number } | null>(null);
  const selNode = selected?.kind === 'node' ? selected.key : null, selEdge = selected?.kind === 'edge' ? selected.index : null;
  const fit = () => { const el = wrapRef.current; if (!el) return; const s = Math.min(1, (el.clientHeight - 20) / size.h, (el.clientWidth - 28) / size.w); setScale(Number.isFinite(s) && s > 0 ? Math.max(0.35, s) : 1); };
  const rectOf = () => canvasRef.current?.getBoundingClientRect?.() || null; const scrollAt = () => ({ l: wrapRef.current?.scrollLeft || 0, t: wrapRef.current?.scrollTop || 0 });
  const toCanvas = (pt: any, origin: DOMRect | null, sc: { l: number; t: number }) => {if (!origin) return { x: 0, y: 0 }; const k = scale > 0 ? scale : 1, sl = scrollAt();
    const cx = pt == null ? 0 : (typeof pt.clientX === 'number' ? pt.clientX : pt.x), cy = pt == null ? 0 : (typeof pt.clientY === 'number' ? pt.clientY : pt.y);
    return { x: (cx - origin.left + (sl.l - sc.l)) / k, y: (cy - origin.top + (sl.t - sc.t)) / k }; };
  const nodeAt = (p: { x: number; y: number }, skip: string) => {
    for (let i = display.length - 1; i >= 0; i--) { const n = display[i], s = wfSizeOf(n.nodeRole); if (n.key !== skip && p.x >= n.x && p.x <= n.x + s.w && p.y >= n.y && p.y <= n.y + s.h) return n; }
    return null; };
  const tickScroll = () => {rafRef.current = 0; const wrap = wrapRef.current, p = ptrRef.current; if (!wrap || !p) return;
    const r = wrap.getBoundingClientRect(), spd = (d: number) => Math.min(16, Math.max(2, Math.ceil((EDGE - d) / 2)));
    const dx = p.x < r.left + EDGE ? -spd(p.x - r.left) : (p.x > r.right - EDGE ? spd(r.right - p.x) : 0); const dy = p.y < r.top + EDGE ? -spd(p.y - r.top) : (p.y > r.bottom - EDGE ? spd(r.bottom - p.y) : 0);
    if (!dx && !dy) return;
    const bL = wrap.scrollLeft, bT = wrap.scrollTop; wrap.scrollLeft += dx; wrap.scrollTop += dy; dragMoveRef.current?.();
    if (wrap.scrollLeft !== bL || wrap.scrollTop !== bT) rafRef.current = requestAnimationFrame(tickScroll); };
  const startScroll = (x: number, y: number) => { ptrRef.current = { x, y }; if (!rafRef.current) rafRef.current = requestAnimationFrame(tickScroll); };
  const stopScroll = () => { ptrRef.current = null; dragMoveRef.current = null; if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; } };
  useEffect(() => () => stopScroll(), []);
  const startDrag = (e: React.MouseEvent, apply: () => void, onUp?: (ev: MouseEvent) => void) => {dragMoveRef.current = apply; startScroll(e.clientX, e.clientY);
    const move = (ev: MouseEvent) => { startScroll(ev.clientX, ev.clientY); apply(); };
    const detach = () => { stopScroll(); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); window.removeEventListener('blur', detach); };
    const up = (ev: MouseEvent) => { detach(); onUp?.(ev); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up); window.addEventListener('blur', detach); };
  const down = (e: React.MouseEvent, n: any) => {if (!editable) return;
    e.stopPropagation(); e.preventDefault(); onMoveStart?.(n.key); movedRef.current = false;
    const origin = rectOf(), sc = scrollAt(), start = toCanvas(e, origin, sc), ox = start.x - Number(n.x), oy = start.y - Number(n.y);
    startDrag(e, () => {if (!ptrRef.current) return;
      const p = toCanvas(ptrRef.current, origin, sc); if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
      if (Math.abs(p.x - start.x) + Math.abs(p.y - start.y) > 2) movedRef.current = true; onMove?.(n.key, { x: Math.round(p.x - ox), y: Math.round(p.y - oy) }); }); };
  const anchorDown = (e: React.MouseEvent, n: any) => {if (!editable) return;
    e.stopPropagation(); e.preventDefault();
    const fromKey = n.key, origin = rectOf(), sc = scrollAt(), start = toCanvas(e, origin, sc); setLink({ fromKey, x: start.x, y: start.y });
    startDrag(e, () => { if (!ptrRef.current) return; const p = toCanvas(ptrRef.current, origin, sc); setLink(l => l ? { ...l, x: p.x, y: p.y } : l); },
      ev => { setLink(null); const target = nodeAt(toCanvas(ev, origin, sc), fromKey); if (target) onConnect?.(fromKey, target.key); }); };

  const selectNode = (e: React.MouseEvent, key: string) => { e.stopPropagation(); if (movedRef.current) { movedRef.current = false; return; } onSelect?.({ kind: 'node', key }); }; const linkPath = useMemo(() => {
    const a = link && pos.get(link.fromKey); if (!a || !link) return null; const s = wfSizeOf(a.nodeRole), x1 = a.x + s.w / 2, y1 = a.y + s.h, my = (y1 + link.y) / 2;
    return `M${x1},${y1} C${x1},${my} ${link.x},${my} ${link.x},${link.y}`; }, [link, pos]);

  return (<div className={'pl-wfc-wrap' + (editable ? '' : ' readonly')} ref={wrapRef} onClick={() => onSelect?.(null)} role="application" aria-label={tr(editable ? 'workflows.editor.canvasTitle' : 'workflows.editor.previewCanvasTitle')}>
      <div className="pl-wfc-inner" style={{ width: Math.round(span.w * scale), height: Math.round(span.h * scale) }}>
        <div className="pl-wfc" style={{ width: span.w, height: span.h, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <div className="pl-wfc-frame" ref={canvasRef} style={{ position: 'absolute', left: -span.minX, top: -span.minY, width: size.w, height: size.h }}>
            <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
              <defs><ArrowMarker id="pl-wf-arrow" color="var(--dsw-alias-label-secondary)" /><ArrowMarker id="pl-wf-arrow-rework" color="var(--dsw-alias-state-warn-primary)" /></defs>
              {(edges || []).map((e: any, i: number) => {const a = pos.get(e.fromKey), b = pos.get(e.toKey); if (!a || !b) return null;
                const kind = e.kind || 'flow', g = wfEdgePath(a, b, kind, kind === 'rework' ? wfReworkBulge(rowOf, edges, e.fromKey, e.toKey) : 0);
                const label = e.label || (kind === 'rework' && e.maxIterations ? tr('canvas.reworkTag', { n: e.maxIterations }) : '');
                return (<React.Fragment key={'e' + i}>
                    <path className={'wire' + (kind === 'rework' ? ' rework' : '') + (selEdge === i ? ' sel' : '')} d={g.d} markerEnd={kind === 'rework' ? 'url(#pl-wf-arrow-rework)' : 'url(#pl-wf-arrow)'} />
                    <path className="hit" d={g.d} onClick={ev => { ev.stopPropagation(); onSelect?.({ kind: 'edge', index: i }); }} />
                    {label ? <text className={'elabel' + (kind === 'rework' ? ' rework' : '')} x={g.lx} y={g.ly} textAnchor="middle">{label}</text> : null}
                  </React.Fragment>); })}
              {linkPath ? <path className="wire sel" d={linkPath} markerEnd="url(#pl-wf-arrow)" /> : null}
            </svg>
            {display.map((n: any) => {const marker = n.nodeRole === 'start' || n.nodeRole === 'end', sel = selNode === n.key, btnProps = editable ? { role: 'button', tabIndex: 0 } : {};
              if (marker) return (<div key={n.key} className={'pl-wfc-node pl-wfc-marker' + (n.nodeRole === 'end' ? ' end' : '') + (sel ? ' sel' : '')} style={{ left: n.x, top: n.y, width: 46, height: 46 }} onClick={e => selectNode(e, n.key)} onMouseDown={e => down(e, n)} {...btnProps}>
                  <span className="ic">{n.nodeRole === 'start' ? '▶' : '■'}</span>
                  <span className="lb">{n.name || tr(n.nodeRole === 'start' ? 'canvas.startLabel' : 'canvas.endLabel')}</span>
                  {editable && n.nodeRole === 'start' ? <span className="pl-wfc-anchor" title={tr('workflows.editor.dragToConnect')} onMouseDown={e => anchorDown(e, n)} /> : null}
                </div>);
              const l1Node = n.assigneeKind === 'l1_owner'; const agent = l1Node ? (l1.agent || null) : agentMap.get(n.agentId);
              const who = l1Node ? (agent ? (agent.displayName || agent.name) : (l1.name || tr('workflows.editor.currentL1'))) : (agent ? (agent.displayName || agent.name) : (n.agentName || tr('common.unassigned')));
              return (<div key={n.key} className={'pl-wfc-node' + (sel ? ' sel' : '')} style={{ left: n.x, top: n.y }} onClick={e => selectNode(e, n.key)} onMouseDown={e => down(e, n)} {...btnProps}>
                  <div className={'pl-wfc-card' + (n.kind === 'human' ? ' human' : n.kind === 'collab' ? ' collab' : '')}>
                    <div className="wfc-who">
                      {agent ? <span className="pl-wfc-ava" title={editable ? tr('workflows.inspector.assignField') : undefined} onDoubleClick={editable && onAvatarPick ? ev => { ev.stopPropagation(); ev.preventDefault(); onAvatarPick(n.key); } : undefined}><Avatar agent={agent} size={32} /></span>
                        : <span className="pl-avatar pl-avatar-fallback" style={{ width: 32, height: 32, minWidth: 32, borderRadius: 9 }}>{l1Node ? 'L1' : '?'}</span>}
                      <span className="w" title={who}>{who}</span>
                    </div>
                    <div className="n">{n.name || tr('workflows.editor.unnamedNode')}</div>
                    <div className="badges"><NodeKindIcon kind={n.kind} size={10} />{l1Node ? <span className="l1">{tr('canvas.l1Badge')}</span> : null}</div>
                    <div className={'p' + (n.kind !== 'human' && !String(n.prompt || '').trim() ? ' miss' : '')}>{String(n.prompt || '').trim() || tr(n.kind === 'human' ? 'workflows.editor.humanGate' : 'canvas.noPrompt')}</div>
                  </div>
                  {editable && n.nodeRole !== 'end' ? <span className="pl-wfc-anchor" title={tr('workflows.editor.dragToConnect')} onMouseDown={e => anchorDown(e, n)} /> : null}
                </div>); })}
          </div>
        </div>
      </div>
      <div className="pl-wfc-foot" style={{ padding: '6px 2px 0' }} onClick={e => e.stopPropagation()}>
        <button className="pl-mini" onClick={fit} title={tr('workflows.editor.fitAria')}>{tr('workflows.editor.fitWindow')}</button>
        <span>{tr(editable ? 'workflows.editor.editHint' : 'workflows.editor.previewHint')}</span>
        {editable ? <span className="pl-wf-foot-hint">{tr('workflows.editor.autoLayoutHint')}</span> : null}
      </div>
    </div>); }
