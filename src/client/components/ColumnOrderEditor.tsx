import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { tr } from '../i18n';
import { BoltIcon, ColumnsAllIcon, ColumnsMinIcon } from './Icons';
import { useOutsideClose } from '../store/piline-store';
import { TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS } from '../../shared/contracts';
import type { TaskColumnId } from '../../shared/contracts';

export const TASK_COLUMN_LABELS: Record<TaskColumnId, string> = {
  id: 'tasks.colId', title: 'tasks.colName', priority: 'tasks.colPriority', module: 'tasks.colModule',
  stage: 'tasks.colCurrent', owner: 'tasks.headOwner', progress: 'tasks.colProgress', updated: 'tasks.colUpdated', status: 'tasks.headStatus',
};

type Apply = (next: string[]) => Promise<boolean> | boolean;

/** 调整 30：「显示」菜单的三个快捷组——一键设成这组列（顺序按 TASK_COLUMN_IDS）。 */
export const COLUMN_QUICK_SETS: { key: string; label: string; columns: TaskColumnId[] }[] = [
  { key: 'all', label: 'tasks.colQuickAll', columns: [...TASK_COLUMN_IDS] },
  { key: 'fast', label: 'tasks.colQuickFast', columns: ['id', 'title', 'priority', 'owner', 'status'] },
  { key: 'min', label: 'tasks.colQuickMin', columns: ['id', 'title', 'status'] },
];
const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every(x => b.includes(x));
const asColumn = (id: string): TaskColumnId => (TASK_COLUMN_IDS as readonly string[]).includes(id) ? (id as TaskColumnId) : 'title';

export function ColumnOrderList({ columns, onApply, variant = 'inline' }: { columns: string[]; onApply: Apply; variant?: 'inline' | 'popover' }) {
  const [order, setOrder] = useState<TaskColumnId[]>(() => columns.map(asColumn));
  const [dragId, setDragId] = useState<TaskColumnId | null>(null), [overId, setOverId] = useState<TaskColumnId | null>(null), [error, setError] = useState(false);
  /* 调整 30：插入位置——overPos 记落点在目标项之前还是之后（按指针在目标项的上半 / 下半），第一项之前与最后一项之后也能落。 */
  const [overPos, setOverPos] = useState<'before' | 'after'>('before');
  useEffect(() => { setOrder(columns.map(asColumn)); }, [columns.join(',')]);
  const commit = async (next: TaskColumnId[]) => { setOrder(next); setError(!(await onApply(next))); };
  const toggle = (id: TaskColumnId) => {
    const has = order.includes(id); if (has && TASK_REQUIRED_COLUMNS.includes(id)) return;
    commit(has ? order.filter(x => x !== id) : [...order, id]); };
  const moved = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
    const next = order.slice(); next.splice(to, 0, ...next.splice(from, 1)); return next; };
  /* 调整 30：把 from 项移到「插入下标」insertAt（其余项保持相对顺序）。 */
  const moveTo = (from: number, insertAt: number) => {
    if (from < 0 || insertAt < 0) return null;
    const next = order.slice(); const [item] = next.splice(from, 1);
    next.splice(from < insertAt ? insertAt - 1 : insertAt, 0, item as TaskColumnId); return next; };
  const drop = (id: TaskColumnId) => {
    if (dragId === null) return;
    const from = order.indexOf(dragId), target = order.indexOf(id);
    setDragId(null); setOverId(null); const next = moveTo(from, overPos === 'before' ? target : target + 1); if (next) commit(next); };
  const inline = variant === 'inline', prefix = inline ? 'pl-ws-col-' : 'pl-col-';
  const rows = [...order, ...TASK_COLUMN_IDS.filter(id => !order.includes(id))];
  const items = rows.map(id => {
    const shown = order.includes(id), required = TASK_REQUIRED_COLUMNS.includes(id), label = tr(TASK_COLUMN_LABELS[id]);
    return (
      <div key={id} role={inline ? 'listitem' : undefined} draggable={shown}
        className={(inline ? 'pl-ws-colitem' : 'pl-colpop-row') + (overId === id ? ' over' : '') + (dragId === id ? ' dragging' : '') + (overId === id && dragId !== null && dragId !== id ? ' ins-' + overPos : '')}
        onDragStart={e => { if (!shown) return; setDragId(id); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }}
        onDragOver={e => { if (!shown || dragId === null) return; e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect(), pos = (e.clientY - r.top) < r.height / 2 ? 'before' : 'after';
          if (overId !== id) { setOverId(id); setOverPos(pos); } else if (overPos !== pos) setOverPos(pos); }}
        onDragLeave={() => setOverId(v => (v === id ? null : v))}
        onDrop={e => { if (!shown) return; e.preventDefault(); drop(id); }}
        onDragEnd={() => { setDragId(null); setOverId(null); }}>
        <input type="checkbox" id={prefix + id} checked={shown} disabled={required} onChange={() => toggle(id)} />
        <label htmlFor={prefix + id} title={required ? tr('tasks.colRequired') : ''}>{label}</label>
        {inline && required ? <span className="req">{tr('ws.colRequiredTag')}</span> : null}
        <button type="button" className="pl-colpop-grip" aria-label={tr('tasks.colGripAria', { name: label })} title={tr('tasks.colDragHint')} tabIndex={shown ? 0 : -1}
          onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const next = moved(order.indexOf(id), order.indexOf(id) + (e.key === 'ArrowUp' ? -1 : 1)); if (next) commit(next); } }}>⠿</button>
      </div>
    ); });
  const err = error ? <div className="pl-colpop-err">{tr('tasks.colSaveFailed')}</div> : null; if (!inline) return <>{items}{err}</>;
  return <div className="pl-ws-colwrap"><div className="pl-ws-collist" role="list" aria-label={tr('ws.columnsTitle')}>{items}</div>{err}</div>;
}

export function ColumnPicker({ columns, onApply, onClose }: { columns: string[]; onApply: Apply; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement | null>(null), [offset, setOffset] = useState<number | null>(null), [quickErr, setQuickErr] = useState(false);
  useLayoutEffect(() => {
    const box = boxRef.current, wrap = box?.parentElement, root = box?.closest('.pl-root'); if (!box || !wrap || !root) return;
    const w = box.getBoundingClientRect().width || 252, wrapR = wrap.getBoundingClientRect(), rootR = root.getBoundingClientRect();
    setOffset(Math.max(8, Math.min(wrapR.right - w - rootR.left, rootR.width - w - 8)) - (wrapR.left - rootR.left)); }, []);
  useOutsideClose(boxRef, onClose, { event: 'pointerdown', capture: true, ignore: t => Boolean(boxRef.current?.contains(t as Node) || (t as Element | null)?.closest?.('.pl-coltoggle')) });
  return (
    <div className="pl-colpop" ref={boxRef} role="dialog" aria-label={tr('tasks.colDialogTitle')} style={offset === null ? { visibility: 'hidden', right: 0 } : { left: `${offset}px` }}>
      <div className="pl-colpop-head"><span>{tr('tasks.colDialogTitle')}</span><span className="pl-spacer" /><span>{tr('tasks.colDragHint')}</span></div>
      <div className="pl-colquick" role="group" aria-label={tr('tasks.colQuickHint')}>
        {COLUMN_QUICK_SETS.map(set => { const on = sameSet(columns, set.columns); return (
          <button type="button" key={set.key} className={on ? 'on' : ''} aria-pressed={on} title={tr('tasks.colQuickHint')} onClick={() => { setQuickErr(false); void Promise.resolve(onApply(set.columns)).then(ok => { if (ok === false) setQuickErr(true); }); }}>
            {set.key === 'all' ? <ColumnsAllIcon /> : set.key === 'fast' ? <BoltIcon /> : <ColumnsMinIcon />}{tr(set.label)}
          </button>); })}
      </div>
      {quickErr ? <div className="pl-colpop-err">{tr('tasks.colSaveFailed')}</div> : null}
      <ColumnOrderList columns={columns} onApply={onApply} variant="popover" />
    </div>
  );
}
