import React, { useState, useRef, useMemo } from 'react';
import { tr } from '../i18n';
import { priorityBadge, statusText, relativeTime, timeTitle, pressable, agentById, nodeDisplayStatus, taskStatusExtra } from '../lib/format';
import { wfRows, wfReworkBulge, fitCenter } from '../lib/canvas-math';
import { StatusIcon, NodeKindIcon } from './Icons';
import { Avatar } from './Avatar';
import { useResize } from '../store/piline-store';
import type { UiNode, UiRow, UiTask } from '../lib/types';

type Pt = { key: string; x: number; y: number; role: string };
const sizeOf = (role: any) => (role === 'start' || role === 'end') ? { w: 44, h: 44 } : { w: 120, h: 68 };

function layoutNodes(nodes: UiRow[]): Pt[] {
  let cursor = 20;
  return (nodes || []).map(n => {
    const key = n.id || n.key, role = n.nodeRole || n.role || 'normal', nx = Number(n.x), ny = Number(n.y);
    if (Number.isFinite(nx) && Number.isFinite(ny) && !(nx === 0 && ny === 0)) return { key, x: nx, y: ny, role };
    const p: Pt = { key, x: 40, y: cursor, role }; cursor += sizeOf(role).h + 26; return p; });
}

function edgePath(a: UiRow, b: UiRow, kind: string, bulge?: number) {
  const sa = sizeOf(a.role), sb = sizeOf(b.role);
  if (kind !== 'rework') return { d: `M${a.x + sa.w / 2},${a.y + sa.h} L${b.x + sb.w / 2},${b.y}`, labelX: 0, labelY: 0 };
  const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2, mid = Math.max(x1, x2) + (bulge || 46);
  return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, labelX: mid + 2, labelY: (y1 + y2) / 2 };
}

const canvasSize = (layout: Pt[]) => layout.reduce((a, p) => { const s = sizeOf(p.role); return { w: Math.max(a.w, p.x + s.w + 40), h: Math.max(a.h, p.y + s.h + 30) }; }, { w: 320, h: 220 });

/** 画布箭头 defs（任务画布与工作流画布共用）。 */
export function CanvasArrows({ arrow, loop, width = 6 }: { arrow: string; loop: string; width?: number }) {
  const marker = { viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: width, markerHeight: width, orient: 'auto-start-reverse' } as const;
  return (<defs>
    <marker id={arrow} {...marker}><path d="M 0 0 L 10 5 L 0 10 z" fill="var(--dsw-alias-label-secondary)" /></marker>
    <marker id={loop} {...marker}><path d="M 0 0 L 10 5 L 0 10 z" fill="var(--dsw-alias-state-warn-primary)" /></marker>
  </defs>);
}

export type CanvasWire = { key: string | number; d: string; className?: string; markerEnd?: string; hit?: (e: React.MouseEvent) => void; label?: string; labelClass?: string; labelX?: number; labelY?: number };
/** SVG 边与标签层：按统一 wire 数据渲染（可选 hit 热区与中点/端点标签）。 */
export function CanvasEdgeLayer({ wires }: { wires: CanvasWire[] }) {
  return (<>{wires.map(w => (
    <React.Fragment key={w.key}>
      <path className={w.className} d={w.d} markerEnd={w.markerEnd} />
      {w.hit ? <path className="hit" d={w.d} onClick={w.hit} /> : null}
      {w.label ? <text className={w.labelClass} x={w.labelX} y={w.labelY} textAnchor="middle">{w.label}</text> : null}
    </React.Fragment>))}</>);
}
/** 画布节点外壳（定位 + 交互属性透传）。 */
export function CanvasNodeFrame({ className, style, attrs, onClick, onMouseDown, children }: {
  className: string; style: React.CSSProperties; attrs?: Record<string, any>;
  onClick?: (e: React.MouseEvent) => void; onMouseDown?: (e: React.MouseEvent) => void; children?: React.ReactNode;
}) {
  return <div className={className} style={style} onClick={onClick} onMouseDown={onMouseDown} {...attrs}>{children}</div>;
}

export function TaskFlowCanvas({ nodes, edges, agents, instance, editable, selectedKey, onSelect, layoutOverride }: {
  nodes: UiNode[] | UiRow[]; edges: UiRow[]; agents: UiRow; instance?: boolean; editable?: boolean; selectedKey?: string | null; onSelect?: (key: string | null) => void; layoutOverride?: Pt[] | null;
}) {
  const layout = useMemo(() => layoutOverride || layoutNodes(nodes), [nodes, layoutOverride]);
  const size = useMemo(() => canvasSize(layout), [layout]), pos = useMemo(() => new Map(layout.map(p => [p.key, p])), [layout]);
  const agentMap = useMemo(() => (agents instanceof Map ? agents : agentById(agents || [])), [agents]);
  const rows = useMemo(() => wfRows(nodes.map(n => ({ ...n, key: n.id || n.key })), (edges || []).map(e => ({ fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey, kind: e.kind || 'flow' }))), [nodes, edges]);
  const wires: CanvasWire[] = [];
  (edges || []).forEach((e, i) => {
    const a = pos.get(e.fromId || e.fromKey), b = pos.get(e.toId || e.toKey); if (!a || !b) return;
    const kind = e.kind || 'flow', p = edgePath(a, b, kind, kind === 'rework' ? wfReworkBulge(rows, edges, e.fromId || e.fromKey, e.toId || e.toKey) : 0);
    const label = e.label || (kind === 'rework' && e.maxIterations ? tr('canvas.reworkTag', { n: e.maxIterations }) : '');
    wires.push({ key: 'e' + i, d: p.d, className: 'pl-gedge' + (kind === 'rework' ? ' loop' : ''), markerEnd: kind === 'rework' ? 'url(#pl-arrow-loop)' : 'url(#pl-arrow)',
      ...(label ? { label, labelClass: 'pl-glabel', labelX: p.labelX, labelY: p.labelY + 12 } : {}) }); });
  const cards = (nodes || []).map((n, i) => {
    const key = n.id || n.key, p = pos.get(key) || { x: 40 + i * 150, y: 80, role: n.nodeRole || 'normal' }, sel = selectedKey === key ? ' sel' : '';
    const press = pressable((e: UiRow) => { e.stopPropagation(); onSelect?.(key); }) as any;
    const st = instance ? nodeDisplayStatus(n) : n.status;
    if (n.nodeRole === 'start' || n.nodeRole === 'end' || n.kind === 'marker') {
      return (<CanvasNodeFrame key={key} className={'pl-gnode marker ' + (n.nodeRole === 'start' ? 'start' : 'end') + (instance && (st === 'done' || st === 'completed') ? ' is-done' : '') + sel} style={{ left: p.x, top: p.y }} attrs={press}>
        <div className="marker-icon">{n.nodeRole === 'start' ? '▶' : '■'}</div>
        <div className="marker-label">{n.name || tr(n.nodeRole === 'start' ? 'canvas.startLabel' : 'canvas.endLabel')}</div>
        {instance ? <span className="gstatus"><StatusIcon status={st} size={13} /></span> : null}</CanvasNodeFrame>);
    }
    const statusCls = instance ? ((st === 'done' || st === 'completed') ? 'is-done' : st === 'running' ? 'is-run' : (st === 'blocked' || st === 'awaiting') ? 'is-block' : '') : '';
    const agent = agentMap.get(n.assigneeAgentId || n.agentId);
    return (<CanvasNodeFrame key={key} className={'pl-gnode ' + statusCls + sel} style={{ left: p.x, top: p.y }} attrs={press}>
      {instance ? <span className="gstatus"><StatusIcon status={st} size={16} /></span> : null}
      <div className="gname">{n.displayId ? `${n.displayId} ` : ''}{n.name}{n.nodeRole === 'normal' ? <NodeKindIcon kind={n.kind} size={10} /> : null}</div>
      <div className="gagent">{agent ? [<Avatar agent={agent} key="a" />, <span key="n">{agent.displayName || agent.name}</span>]
        : <span>{instance ? tr('canvas.unassigned') : tr(n.assigneeKind === 'l1_owner' ? 'canvas.l1Owner' : 'canvas.noAgent')}</span>}</div>
      {editable ? <div className="gprompt" title={n.prompt || undefined}>{n.prompt || tr('canvas.noPrompt')}</div> : null}
      {editable ? <div className="gxy">{`x ${Math.round(p.x)} · y ${Math.round(p.y)}`}</div> : null}</CanvasNodeFrame>); });
  return (
    <div className="pl-canvas-wrap" onClick={() => onSelect?.(null)} role="application" aria-label={tr(instance ? 'canvas.instanceTitle' : 'canvas.defTitle')}>
      <div className="pl-canvas" style={{ width: size.w, height: size.h }}>
        <svg className="pl-edges" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
          <CanvasArrows arrow="pl-arrow" loop="pl-arrow-loop" width={6} /><CanvasEdgeLayer wires={wires} />
        </svg>{cards}
      </div>
    </div>);
}
/** 兼容旧名。 */
export const Canvas = TaskFlowCanvas;

export const CanvasLegend = () => (
  <div style={{ display: 'flex', gap: 12, alignItems: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: 'var(--pl-font-xs)', flexWrap: 'wrap' }}>
    {['todo', 'running', 'done', 'blocked', 'terminated'].map(s => <span key={s} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><StatusIcon status={s} size={14} />{statusText(s)}</span>)}
  </div>
);

export function FitToBox({ children, mode = 'contain' }: { children?: React.ReactNode; mode?: 'contain' | 'width' }) {
  const boxRef = useRef<HTMLDivElement | null>(null), [fit, setFit] = useState({ scale: 1, dx: 0, dy: 0 });
  const measure = () => {
    const box = boxRef.current; if (!box) return; const inner = box.firstElementChild as any; if (!inner) return;
    const cw = inner.scrollWidth || inner.offsetWidth || 1, ch = inner.scrollHeight || inner.offsetHeight || 1, aw = box.clientWidth, ah = box.clientHeight;
    if (!aw || !ah) return;
    setFit(mode === 'width' ? { scale: Math.min(1, aw / Math.max(1, cw)), dx: 0, dy: 0 } : fitCenter(aw, ah, cw, ch)); };
  useResize(boxRef, measure, [children, mode], box => [box, box.firstElementChild]);
  return mode === 'width'
    ? <div className="pl-fit pl-fit-scroll" ref={boxRef}><div className="pl-fit-natural" style={{ transform: `scale(${fit.scale})` }}>{children}</div></div>
    : <div className="pl-fit" ref={boxRef}><div className="pl-fit-inner" style={{ transform: `translate(-50%, -50%) scale(${fit.scale})` }}>{children}</div></div>;
}

function NodeBars({ nodes }: { nodes: UiNode[] | UiRow[] }) {
  const normal = (nodes || []).filter(n => n.nodeRole === 'normal');
  const color = (n: UiRow) => { const st = n.displayStatus || n.status; return st === 'done' || st === 'completed' ? 'var(--dsw-alias-state-success-primary)' : st === 'running' ? 'var(--dsw-alias-brand-primary)'
    : st === 'blocked' || st === 'awaiting' ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-border-l1)'; };
  return (<span className="pl-prog" style={{ display: 'inline-flex', gap: 3, alignItems: 'center', marginLeft: 2, flex: 'none' }}>
    {normal.map(n => <i key={n.id} style={{ display: 'block', width: 9, height: 4, borderRadius: 3, background: color(n) }} />)}
    <span style={{ color: 'var(--dsw-alias-label-secondary)', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 'var(--pl-font-micro)', marginLeft: 3 }}>{`${normal.filter(n => n.status === 'done').length}/${normal.length}`}</span>
  </span>);
}

export const TaskCanvas = ({ task, agents, onClose, backLabel }: { task: UiTask; agents: UiRow; onClose: () => void; backLabel?: string }) => (<>
  <div className="pl-instance-band">
    <span className="pl-id">{task.displayId}</span><strong>{task.title}</strong>
    <span className={'pl-pstatus ' + (task.status || '')}><StatusIcon status={task.status} size={16} />{statusText(task.status)}{taskStatusExtra(task) ? <span className="pl-status-extra">{taskStatusExtra(task)}</span> : null}</span>
    <NodeBars nodes={task.nodes || []} />
    {task.priority != null && priorityBadge(task.priority) ? <span className={'pl-pri p' + task.priority}>P{task.priority}</span> : null}
    {task.cycle ? <span className="pl-cycle">{task.cycle}</span> : null}
    <span className="pl-time" title={timeTitle(task.updatedAt)}>{tr('common.updatedAge', { age: relativeTime(task.updatedAt) || '—' })}</span>
    <span className="pl-spacer" /><button type="button" className="pl-mini" onClick={onClose}>{backLabel || tr('common.closeCanvas')}</button>
  </div>
  <div className="pl-canvas-wrap" style={{ marginBottom: 12 }}>
    <TaskFlowCanvas nodes={task.nodes || []} edges={task.edges || []} agents={agents} instance />
    <div className="pl-canvas-foot"><CanvasLegend /><span>{tr('canvas.instanceHint')}</span></div>
  </div>
  <div className="pl-snap-note">{tr('canvas.instanceSnapshot')}</div>
</>);

