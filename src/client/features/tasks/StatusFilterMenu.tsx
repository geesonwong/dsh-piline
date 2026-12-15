import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { EscapeCatch } from '../../components/Modal';
import { StatusIcon, WsChevron } from '../../components/Icons';
import { TASK_STATUSES, TASK_STATUS_LABEL } from '../../../shared/status';
import type { TaskStatus } from '../../../shared/status';
import { isAllStatuses, toggleAllStatuses, toggleStatus } from '../../../shared/task-filter';

/* locked（聚焦 · 待推进档）：面板照常打开，勾选如实显示但全部 disabled，底部给一行说明。 */
/* 悬停打开 / 移出延迟关闭；点击切换；点击外部或 Esc 关闭。面板是真实内容，不挂任何遮罩（R7）。 */
const OPEN_DELAY = 120, CLOSE_DELAY = 260;
/* 宿主 React 类型里没有 useId，用模块级计数生成面板 id（aria-controls 用）。 */
let panelSeq = 0;

export function StatusFilterMenu({ statusSet, onChange, locked = false }: { statusSet: TaskStatus[]; onChange: (next: TaskStatus[]) => void; locked?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null), timer = useRef<any>(null);
  const [panelId] = useState(() => 'pl-status-pop-' + ++panelSeq);
  const all = isAllStatuses(statusSet);
  const cancel = () => { clearTimeout(timer.current); timer.current = null; };
  const schedule = (next: boolean, ms: number) => { cancel(); timer.current = setTimeout(() => { timer.current = null; setOpen(next); }, ms); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open]);
  return (
    <div className="pl-status-filter" ref={wrapRef} onPointerEnter={() => schedule(true, OPEN_DELAY)} onPointerLeave={() => schedule(false, CLOSE_DELAY)}>
      <button type="button" className={'pl-button pl-status-btn' + (all ? '' : ' on')} aria-haspopup="true" aria-expanded={open} aria-controls={panelId} aria-disabled={locked || undefined}
        title={tr('tasks.filter.statusTitle')} onClick={() => { cancel(); setOpen(v => !v); }}>
        <span className="lbl">{all ? tr('tasks.filter.status') : tr('tasks.filter.statusN', { n: statusSet.length })}</span><WsChevron open={open} />
      </button>
      {open ? (
        <div className={'pl-status-pop' + (locked ? ' locked' : '')} id={panelId} role="group" aria-label={tr('tasks.filter.status')}>
          {/* 「全选」：未全勾时点一下回到 5 个全勾；已全勾时置灰不可点（不允许把状态全部取消）。 */}
          <label className={'pl-status-opt pl-status-all' + (all ? ' on' : '')}>
            <input type="checkbox" checked={all} disabled={locked || all} onChange={() => onChange(toggleAllStatuses(statusSet))} />
            <span className="txt">{tr('tasks.filter.selectAll')}</span>
          </label>
          <div className="pl-status-sep" role="separator" />
          {TASK_STATUSES.map(s => {
            const on = statusSet.includes(s), last = on && statusSet.length === 1;
            return (
              <label key={s} className={'pl-status-opt' + (on ? ' on' : '')} title={!locked && last ? tr('tasks.filter.keepOne') : undefined}>
                <input type="checkbox" checked={on} disabled={locked || last} onChange={() => onChange(toggleStatus(statusSet, s))} />
                <StatusIcon status={s} size={13} />
                <span className="txt">{tr(TASK_STATUS_LABEL[s])}</span>
              </label>
            );
          })}
          {locked ? <div className="pl-status-lock">{tr('tasks.filter.lockedHint')}</div> : null}
        </div>
      ) : null}
      {open ? <EscapeCatch onEscape={() => setOpen(false)} /> : null}
    </div>
  );
}
