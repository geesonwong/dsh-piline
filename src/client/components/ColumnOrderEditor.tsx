import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { tr } from '../i18n';
import { TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS } from '../../shared/contracts';
import type { TaskColumnId } from '../../shared/contracts';

export const TASK_COLUMN_LABELS: Record<TaskColumnId, string> = {
  id: 'tasks.colId', title: 'tasks.colName', priority: 'tasks.colPriority', module: 'tasks.colModule',
  stage: 'tasks.colCurrent', owner: 'tasks.headOwner', progress: 'tasks.colProgress', updated: 'tasks.colUpdated', status: 'tasks.headStatus',
};

type Apply = (next: string[]) => Promise<boolean> | boolean;
const asColumn = (id: string): TaskColumnId => (TASK_COLUMN_IDS as readonly string[]).includes(id) ? (id as TaskColumnId) : 'title';

export function ColumnOrderList({ columns, onApply, variant = 'inline' }: { columns: string[]; onApply: Apply; variant?: 'inline' | 'popover' }) {
  const [order, setOrder] = useState<TaskColumnId[]>(() => columns.map(asColumn));
  const [dragId, setDragId] = useState<TaskColumnId | null>(null), [overId, setOverId] = useState<TaskColumnId | null>(null), [error, setError] = useState(false);
  useEffect(() => { setOrder(columns.map(asColumn)); }, [columns.join(',')]);
  const commit = async (next: TaskColumnId[]) => { setOrder(next); setError(!(await onApply(next))); };
  const toggle = (id: TaskColumnId) => {
    const has = order.includes(id);
    if (has && TASK_REQUIRED_COLUMNS.includes(id)) return;
    commit(has ? order.filter(x => x !== id) : [...order, id]);
  };
  const moved = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
    const next = order.slice(); next.splice(to, 0, ...next.splice(from, 1)); return next;
  };
  const drop = (id: TaskColumnId) => {
    if (dragId === null) return;
    const next = moved(order.indexOf(dragId), order.indexOf(id));
    setDragId(null); setOverId(null); if (next) commit(next);
  };
  const inline = variant === 'inline', prefix = inline ? 'pl-ws-col-' : 'pl-col-';
  const rows = [...order, ...TASK_COLUMN_IDS.filter(id => !order.includes(id))];
  const items = rows.map(id => {
    const shown = order.includes(id), required = TASK_REQUIRED_COLUMNS.includes(id), label = tr(TASK_COLUMN_LABELS[id]);
    return (
      <div key={id} role={inline ? 'listitem' : undefined} draggable={shown}
        className={(inline ? 'pl-ws-colitem' : 'pl-colpop-row') + (overId === id ? ' over' : '') + (dragId === id ? ' dragging' : '')}
        onDragStart={e => { if (!shown) return; setDragId(id); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }}
        onDragOver={e => { if (!shown || dragId === null) return; e.preventDefault(); if (overId !== id) setOverId(id); }}
        onDragLeave={() => setOverId(v => (v === id ? null : v))}
        onDrop={e => { if (!shown) return; e.preventDefault(); drop(id); }}
        onDragEnd={() => { setDragId(null); setOverId(null); }}>
        <input type="checkbox" id={prefix + id} checked={shown} disabled={required} onChange={() => toggle(id)} />
        <label htmlFor={prefix + id} title={required ? tr('tasks.colRequired') : ''}>{label}</label>
        {inline && required ? <span className="req">{tr('ws.colRequiredTag')}</span> : null}
        <button type="button" className="pl-colpop-grip" aria-label={tr('tasks.colGripAria', { name: label })} title={tr('tasks.colDragHint')} tabIndex={shown ? 0 : -1}
          onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const next = moved(order.indexOf(id), order.indexOf(id) + (e.key === 'ArrowUp' ? -1 : 1)); if (next) commit(next); } }}>⠿</button>
      </div>
    );
  });
  const err = error ? <div className="pl-colpop-err">{tr('tasks.colSaveFailed')}</div> : null;
  if (!inline) return <>{items}{err}</>;
  return <div className="pl-ws-colwrap"><div className="pl-ws-collist" role="list" aria-label={tr('ws.columnsTitle')}>{items}</div>{err}</div>;
}

export function InlineColumnList({ columns, onApply }: { columns: string[]; onApply: Apply }) { return <ColumnOrderList columns={columns} onApply={onApply} variant="inline" />; }

export function ColumnPicker({ columns, onApply, onClose }: { columns: string[]; onApply: Apply; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement | null>(null), [offset, setOffset] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = boxRef.current, wrap = box?.parentElement, root = box?.closest('.pl-root');
    if (!box || !wrap || !root) return;
    const w = box.getBoundingClientRect().width || 252, wrapR = wrap.getBoundingClientRect(), rootR = root.getBoundingClientRect();
    setOffset(Math.max(8, Math.min(wrapR.right - w - rootR.left, rootR.width - w - 8)) - (wrapR.left - rootR.left));
  }, []);
  useEffect(() => {
    const onDown = (e: PointerEvent) => { const t = e.target as Element | null; if (boxRef.current && !boxRef.current.contains(t as Node) && !t?.closest('.pl-coltoggle')) onClose(); };
    document.addEventListener('pointerdown', onDown, true); return () => document.removeEventListener('pointerdown', onDown, true);
  }, [onClose]);
  return (
    <div className="pl-colpop" ref={boxRef} role="dialog" aria-label={tr('tasks.colDialogTitle')} style={offset === null ? { visibility: 'hidden', right: 0 } : { left: `${offset}px` }}>
      <div className="pl-colpop-head"><span>{tr('tasks.colDialogTitle')}</span><span className="pl-spacer" /><span>{tr('tasks.colDragHint')}</span></div>
      <ColumnOrderList columns={columns} onApply={onApply} variant="popover" />
    </div>
  );
}
