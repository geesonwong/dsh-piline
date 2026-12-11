import React, { useState, useEffect, useRef, useMemo } from 'react';
import { tr } from '../i18n';
import { priorityBadge, statusText, relativeTime, timeTitle, pressable, agentById } from '../lib/format';
import { wfSizeOf, wfLayout, wfHasPos, wfRows, wfReworkBulge } from '../../shared/wf-coords';
import { fitCenter } from '../../shared/canvas-fit';
import { StatusIcon, NodeKindIcon } from './Icons';
import { Avatar } from './Avatar';

type Pt = { key: string; x: number; y: number; role: string };
const sizeOf = (role: any) => (role === 'start' || role === 'end') ? { w: 44, h: 44 } : { w: 120, h: 68 };

/** 缺坐标节点的纵向兜底布局。 */
export function layoutNodes(nodes: any[]): Pt[] {
  let cursor = 20;
  return (nodes || []).map(n => {
    const key = n.id || n.key, role = n.nodeRole || n.role || 'normal';
    const nx = Number(n.x), ny = Number(n.y);
    if (Number.isFinite(nx) && Number.isFinite(ny) && !(nx === 0 && ny === 0)) return { key, x: nx, y: ny, role };
    const p: Pt = { key, x: 40, y: cursor, role };
    cursor += sizeOf(role).h + 26;
    return p;
  });
}

/** 连线路径：flow 走中轴直线/竖直线；rework 向外凸出（bulge 按跨度分档，多条不叠带）。 */
export function edgePath(a: any, b: any, kind: string, vertical: boolean, bulge?: number) {
  const sa = sizeOf(a.role), sb = sizeOf(b.role);
  if (vertical) {
    if (kind === 'rework') {
      const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2;
      const mid = Math.max(x1, x2) + (bulge || 46);
      return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, labelX: mid + 2, labelY: (y1 + y2) / 2 };
    }
    return { d: `M${a.x + sa.w / 2},${a.y + sa.h} L${b.x + sb.w / 2},${b.y}`, labelX: 0, labelY: 0 };
  }
  if (kind === 'rework') {
    const x1 = a.x + sa.w / 2, y1 = a.y + sa.h, x2 = b.x + sb.w / 2, y2 = b.y + sb.h, mid = y1 + 52;
    return { d: `M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`, labelX: (x1 + x2) / 2, labelY: mid };
  }
  return { d: `M${a.x + sa.w},${a.y + sa.h / 2} L${b.x},${b.y + sb.h / 2}`, labelX: 0, labelY: 0 };
}

export function canvasSize(_nodes: any[], layout: Pt[]) {
  let w = 320, h = 220;
  for (const p of layout) { const s = sizeOf(p.role); w = Math.max(w, p.x + s.w + 40); h = Math.max(h, p.y + s.h + 30); }
  return { w, h };
}

/** 只读任务流程画布：任务实例状态着色、节点点击、类型徽标、返工边标注。 */
export function TaskFlowCanvas({ nodes, edges, agents, instance, editable, selectedKey, onSelect, layoutOverride }: {
  nodes: any[]; edges: any[]; agents: any; instance?: boolean; editable?: boolean;
  selectedKey?: string | null; onSelect?: (key: string | null) => void; layoutOverride?: Pt[] | null;
}) {
  const layout = useMemo(() => layoutOverride || layoutNodes(nodes), [nodes, layoutOverride]);
  const size = useMemo(() => canvasSize(nodes, layout), [nodes, layout]);
  const pos = useMemo(() => new Map(layout.map(p => [p.key, p])), [layout]);
  const agentMap = useMemo(() => (agents instanceof Map ? agents : agentById(agents || [])), [agents]);
  const rows = useMemo(() => wfRows(nodes.map(n => ({ ...n, key: n.id || n.key })),
    (edges || []).map(e => ({ fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey, kind: e.kind || 'flow' }))), [nodes, edges]);
  const keyOf = (n: any) => n.id || n.key;
  const wires: React.ReactNode[] = [], labels: React.ReactNode[] = [];
  (edges || []).forEach((e, i) => {
    const a = pos.get(e.fromId || e.fromKey), b = pos.get(e.toId || e.toKey);
    if (!a || !b) return;
    const kind = e.kind || 'flow';
    const p = edgePath(a, b, kind, true, kind === 'rework' ? wfReworkBulge(rows, edges, e.fromId || e.fromKey, e.toId || e.toKey) : 0);
    wires.push(<path key={'e' + i} className={'pl-gedge' + (kind === 'rework' ? ' loop' : '')}
      markerEnd={kind === 'rework' ? 'url(#pl-arrow-loop)' : 'url(#pl-arrow)'} d={p.d} />);
    const label = e.label || (kind === 'rework' && e.maxIterations ? tr('canvas.reworkTag', { n: e.maxIterations }) : '');
    if (label) labels.push(<text key={'l' + i} className="pl-glabel" x={p.labelX} y={p.labelY + 12} textAnchor="middle">{label}</text>);
  });
  const cards = (nodes || []).map((n, i) => {
    const key = keyOf(n);
    const p = pos.get(key) || { x: 40 + i * 150, y: 80, role: n.nodeRole || 'normal' };
    const sel = selectedKey === key ? ' sel' : '';
    const press = pressable((e: any) => { e.stopPropagation(); onSelect?.(key); }) as any;
    if (n.nodeRole === 'start' || n.nodeRole === 'end' || n.kind === 'marker') {
      return (
        <div key={key} className={'pl-gnode marker ' + (n.nodeRole === 'start' ? 'start' : 'end') + (instance && n.status === 'done' ? ' is-done' : '') + sel}
          style={{ left: p.x, top: p.y }} {...press}>
          <div className="marker-icon">{n.nodeRole === 'start' ? '▶' : '■'}</div>
          <div className="marker-label">{n.name || tr(n.nodeRole === 'start' ? 'canvas.startLabel' : 'canvas.endLabel')}</div>
          {instance ? <span className="gstatus"><StatusIcon status={n.status} size={13} /></span> : null}
        </div>
      );
    }
    const statusCls = instance ? (n.status === 'done' ? 'is-done' : n.status === 'running' ? 'is-run' : n.status === 'blocked' ? 'is-block' : '') : '';
    const agent = agentMap.get(n.assigneeAgentId || n.agentId);
    return (
      <div key={key} className={'pl-gnode ' + statusCls + sel} style={{ left: p.x, top: p.y }} {...press}>
        {instance ? <span className="gstatus"><StatusIcon status={n.status} size={16} /></span> : null}
        <div className="gname">{n.displayId ? `${n.displayId} ` : ''}{n.name}{n.nodeRole === 'normal' ? <NodeKindIcon kind={n.kind} size={10} /> : null}</div>
        <div className="gagent">{agent
          ? [<Avatar agent={agent} key="a" />, <span key="n">{agent.displayName || agent.name}</span>]
          : <span>{instance ? tr('canvas.unassigned') : tr(n.assigneeKind === 'l1_owner' ? 'canvas.l1Owner' : 'canvas.noAgent')}</span>}</div>
        {editable ? <div className="gprompt" title={n.prompt || undefined}>{n.prompt || tr('canvas.noPrompt')}</div> : null}
        {editable ? <div className="gxy">{`x ${Math.round(p.x)} · y ${Math.round(p.y)}`}</div> : null}
      </div>
    );
  });
  return (
    <div className="pl-canvas-wrap" onClick={() => onSelect?.(null)} role="application" aria-label={tr(instance ? 'canvas.instanceTitle' : 'canvas.defTitle')}>
      <div className="pl-canvas" style={{ width: size.w, height: size.h }}>
        <svg className="pl-edges" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <marker id="pl-arrow" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={6} markerHeight={6} orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--dsw-alias-label-secondary)" /></marker>
            <marker id="pl-arrow-loop" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={6} markerHeight={6} orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--dsw-alias-state-warn-primary)" /></marker>
          </defs>
          {wires}{labels}
        </svg>
        {cards}
      </div>
    </div>
  );
}
/** 兼容旧名。 */
export const Canvas = TaskFlowCanvas;

/** 五态图例。 */
export function CanvasLegend() {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: 'var(--pl-font-xs)', flexWrap: 'wrap' }}>
      {['todo', 'running', 'done', 'blocked', 'terminated'].map(s => (
        <span key={s} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><StatusIcon status={s} size={14} />{statusText(s)}</span>
      ))}
    </div>
  );
}

/** 画布自适应：contain＝等比装进容器并居中；width＝只按宽度收敛、允许纵向滚动（窄高容器不被压到不可读）。 */
export function FitToBox({ children, mode = 'contain' }) {
  const boxRef = useRef<HTMLDivElement | null>(null);  const [fit, setFit] = useState({ scale: 1, dx: 0, dy: 0 });
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const inner = box.firstElementChild as any;
      if (!inner) return;
      const cw = inner.scrollWidth || inner.offsetWidth || 1, ch = inner.scrollHeight || inner.offsetHeight || 1;
      const aw = box.clientWidth, ah = box.clientHeight;
      if (!aw || !ah) return;
    setFit(mode === 'width' ? { scale: Math.min(1, aw / Math.max(1, cw)), dx: 0, dy: 0 } : fitCenter(aw, ah, cw, ch));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    if (box.firstElementChild) ro.observe(box.firstElementChild);
    return () => ro.disconnect();
  }, [children, mode]);
  if (mode === 'width') {
    return <div className="pl-fit pl-fit-scroll" ref={boxRef}><div className="pl-fit-natural" style={{ transform: `scale(${fit.scale})` }}>{children}</div></div>;
  }
  return <div className="pl-fit" ref={boxRef}><div className="pl-fit-inner" style={{ transform: `translate(-50%, -50%) scale(${fit.scale})` }}>{children}</div></div>;
}

/** 节点状态分段进度条（实例横幅用）。 */
function NodeBars({ nodes }: { nodes: any[] }) {
  const normal = (nodes || []).filter(n => n.nodeRole === 'normal');
  const color = (n: any) => n.status === 'done' ? 'var(--dsw-alias-state-success-primary)' : n.status === 'running' ? 'var(--dsw-alias-brand-primary)'
    : n.status === 'blocked' ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-border-l1)';
  return (
    <span className="pl-prog" style={{ display: 'inline-flex', gap: 3, alignItems: 'center', marginLeft: 2, flex: 'none' }}>
      {normal.map(n => <i key={n.id} style={{ display: 'block', width: 9, height: 4, borderRadius: 3, background: color(n) }} />)}
      <span style={{ color: 'var(--dsw-alias-label-secondary)', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 'var(--pl-font-micro)', marginLeft: 3 }}>
        {`${normal.filter(n => n.status === 'done').length}/${normal.length}`}</span>
    </span>
  );
}

/** 任务实例画布横幅：任务页「工作流视图」打开的内容。 */
export function TaskCanvas({ task, agents, onClose, backLabel }: { task: any; agents: any; onClose: () => void; backLabel?: string }) {
  return (
    <>
      <div className="pl-instance-band">
        <span className="pl-id">{task.displayId}</span><strong>{task.title}</strong>
        <span className={'pl-pstatus ' + (task.status || '')}><StatusIcon status={task.status} size={16} />{statusText(task.status)}</span>
        <NodeBars nodes={task.nodes} />
        {task.priority != null && priorityBadge(task.priority) ? <span className={'pl-pri p' + task.priority}>P{task.priority}</span> : null}
        {task.cycle ? <span className="pl-cycle">{task.cycle}</span> : null}
        <span className="pl-time" title={timeTitle(task.updatedAt)}>{tr('common.updatedAge', { age: relativeTime(task.updatedAt) || '—' })}</span>
        <span className="pl-spacer" />
        <button type="button" className="pl-mini" onClick={onClose}>{backLabel || tr('common.closeCanvas')}</button>
      </div>
      <div className="pl-canvas-wrap" style={{ marginBottom: 12 }}>
        <TaskFlowCanvas nodes={task.nodes || []} edges={task.edges || []} agents={agents} instance />
        <div className="pl-canvas-foot"><CanvasLegend /><span>{tr('canvas.instanceHint')}</span></div>
      </div>
      <div className="pl-snap-note">{tr('canvas.instanceSnapshot')}</div>
    </>
  );
}

/* ---------- 工作流编辑器几何（大卡 240×108） ---------- */

/** 新增普通节点的居中横坐标。 */
export const wfAxisX = (nodes: any[], edges: any[]) => Math.round((wfLayout(nodes, edges).width - wfSizeOf('normal').w) / 2);

/** 有手动坐标按坐标渲染，无坐标用分层布局补位。 */
export function wfPlace(nodes: any[], edges: any[]) {
  const { pos } = wfLayout(nodes, edges);
  return nodes.map(n => wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...(pos.get(n.key) || { x: 40, y: 40 }) });
}

/** 大卡画布连线：flow 竖向贝塞尔；rework 向右按跨度分档凸出。 */
export function wfEdgePath(a: any, b: any, kind: string, bulge?: number) {
  const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
  if (kind === 'rework') {
    const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2, mid = Math.max(x1, x2) + (bulge || 44);
    return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, lx: mid - 8, ly: (y1 + y2) / 2 - 6 };
  }
  const x1 = a.x + sa.w / 2, y1 = a.y + sa.h, x2 = b.x + sb.w / 2, y2 = b.y, my = (y1 + y2) / 2;
  return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, lx: (x1 + x2) / 2, ly: my };
}
