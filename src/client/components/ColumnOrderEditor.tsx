import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { tr } from '../i18n';
import { TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS } from '../../shared/contracts';
import type { TaskColumnId } from '../../shared/contracts';

const TASK_COLUMNS = TASK_COLUMN_IDS;
const TASK_COLUMNS_REQUIRED = TASK_REQUIRED_COLUMNS;

export const TASK_COLUMN_LABELS: Record<TaskColumnId, string> = {
  id: 'tasks.colId', title: 'tasks.colName', priority: 'tasks.colPriority', module: 'tasks.colModule',
  stage: 'tasks.colCurrent', owner: 'tasks.headOwner', progress: 'tasks.colProgress',
  updated: 'tasks.colUpdated', status: 'tasks.headStatus',
};

type Apply = (next: string[]) => Promise<boolean> | boolean;
const asColumn = (id: string): TaskColumnId => (TASK_COLUMNS as readonly string[]).includes(id) ? (id as TaskColumnId) : 'title';

/** 任务表列配置核心：显隐勾选 + 拖拽排序 + 方向键重排 + 必显列锁定；inline＝设置页内联，popover＝工具条浮层。 */
export function ColumnOrderList({ columns, onApply, variant = 'inline' }: { columns: string[]; onApply: Apply; variant?: 'inline' | 'popover' }) {
  const [order, setOrder] = useState<TaskColumnId[]>(() => columns.map(asColumn));
  const [dragId, setDragId] = useState<TaskColumnId | null>(null);
  const [overId, setOverId] = useState<TaskColumnId | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { setOrder(columns.map(asColumn)); }, [columns.join(',')]);
  const commit = async (next: TaskColumnId[]) => { setOrder(next); setError(!(await onApply(next))); };
  const toggle = (id: TaskColumnId) => {
    const has = order.includes(id);
    if (has && TASK_COLUMNS_REQUIRED.includes(id)) return;
    commit(has ? order.filter(x => x !== id) : [...order, id]);
  };
  const moved = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
    const next = order.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  };
  const drop = (id: TaskColumnId) => {
    if (dragId === null) return;
    const next = moved(order.indexOf(dragId), order.indexOf(id));
    setDragId(null); setOverId(null);
    if (next) commit(next);
  };
  const inline = variant === 'inline';
  const prefix = inline ? 'pl-ws-col-' : 'pl-col-';
  // 已显示列按当前顺序在前（可拖），被隐藏列按契约顺序在后（勾选后可拖）。
  const rows = [...order, ...TASK_COLUMNS.filter(id => !order.includes(id))];
  const items = rows.map(id => {
    const shown = order.includes(id);
    const required = TASK_COLUMNS_REQUIRED.includes(id);
    const label = tr(TASK_COLUMN_LABELS[id]);
    // 必显列：勾选框禁用且常勾（源码守卫锁定 disabled: required 这一写法）。
    const checkboxProps = { type: 'checkbox', id: prefix + id, checked: shown, disabled: required, onChange: () => toggle(id) };
    return (
      <div key={id} role={inline ? 'listitem' : undefined}
        className={(inline ? 'pl-ws-colitem' : 'pl-colpop-row') + (overId === id ? ' over' : '') + (dragId === id ? ' dragging' : '')}
        draggable={shown}
        onDragStart={e => { if (!shown) return; setDragId(id); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch {} }}
        onDragOver={e => { if (!shown || dragId === null) return; e.preventDefault(); if (overId !== id) setOverId(id); }}
        onDragLeave={() => setOverId(v => (v === id ? null : v))}
        onDrop={e => { if (!shown) return; e.preventDefault(); drop(id); }}
        onDragEnd={() => { setDragId(null); setOverId(null); }}>
        <input {...checkboxProps} />
        <label htmlFor={prefix + id} title={required ? tr('tasks.colRequired') : ''}>{label}</label>
        {inline && required ? <span className="req">{tr('ws.colRequiredTag')}</span> : null}
        <button type="button" className="pl-colpop-grip" aria-label={tr('tasks.colGripAria', { name: label })} title={tr('tasks.colDragHint')}
          tabIndex={shown ? 0 : -1} onKeyDown={e => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const next = moved(order.indexOf(id), order.indexOf(id) + (e.key === 'ArrowUp' ? -1 : 1)); if (next) commit(next); }
          }}>⠿</button>
      </div>
    );
  });
  const err = error ? <div className="pl-colpop-err">{tr('tasks.colSaveFailed')}</div> : null;
  if (!inline) return <>{items}{err}</>;
  return (
    <div className="pl-ws-colwrap">
      <div className="pl-ws-collist" role="list" aria-label={tr('ws.columnsTitle')}>{items}</div>
      {err}
    </div>
  );
}

/** 设置页内联列配置入口：委托给唯一的 ColumnOrderList 核心（inline 形态）。 */
export function InlineColumnList({ columns, onApply }: { columns: string[]; onApply: Apply }) {
  return <ColumnOrderList columns={columns} onApply={onApply} variant="inline" />;
}

/** 列配置浮层外壳：夹取到 .pl-root 可视范围内，点击外部关闭。 */
export function ColumnPicker({ columns, onApply, onClose }: { columns: string[]; onApply: Apply; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = boxRef.current, wrap = box?.parentElement, root = box?.closest('.pl-root');
    if (!box || !wrap || !root) return;
    const w = box.getBoundingClientRect().width || 252;
    const wrapR = wrap.getBoundingClientRect(), rootR = root.getBoundingClientRect();
    // 以 root 左缘为基准夹取，再换成相对 wrapper 的 absolute left。
    setOffset(Math.max(8, Math.min(wrapR.right - w - rootR.left, rootR.width - w - 8)) - (wrapR.left - rootR.left));
  }, []);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (boxRef.current && !boxRef.current.contains(t as Node) && !t?.closest('.pl-coltoggle')) onClose();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [onClose]);
  return (
    <div className="pl-colpop" ref={boxRef} role="dialog" aria-label={tr('tasks.colDialogTitle')}
      style={offset === null ? { visibility: 'hidden', right: 0 } : { left: `${offset}px` }}>
      <div className="pl-colpop-head">
        <span>{tr('tasks.colDialogTitle')}</span><span className="pl-spacer" /><span>{tr('tasks.colDragHint')}</span>
      </div>
      <ColumnOrderList columns={columns} onApply={onApply} variant="popover" />
    </div>
  );
}
