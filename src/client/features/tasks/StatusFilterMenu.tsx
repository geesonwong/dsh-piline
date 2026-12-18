import React, { useState, useEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { StatusIcon, WsChevron, FocusIcon } from '../../components/Icons';
import { EscapeCatch } from '../../components/Modal';
import { useOutsideClose } from '../../store/piline-store';
import { TASK_STATUSES, TASK_STATUS_LABEL } from '../../../shared/status';
import type { TaskStatus } from '../../../shared/status';
import { focusOnlyStatus, isAllStatuses, isIncompleteStatusSet, INCOMPLETE_STATUSES, toggleAllStatuses, toggleStatus } from '../../lib/task-logic';

/* ===== 任务状态多选（原 StatusFilterMenu.tsx） ===== */
const OPEN_DELAY = 120, CLOSE_DELAY = 260;
/* 宿主 React 类型里没有 useId，用模块级计数生成面板 id（aria-controls 用）。 */
let panelSeq = 0;

export function StatusFilterMenu({ statusSet, onChange }: { statusSet: TaskStatus[]; onChange: (next: TaskStatus[]) => void }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null), timer = useRef<any>(null), hoverOpened = useRef(false);
  const [panelId] = useState(() => 'pl-status-pop-' + ++panelSeq);
  const all = isAllStatuses(statusSet), incomplete = isIncompleteStatusSet(statusSet);
  const cancel = () => { clearTimeout(timer.current); timer.current = null; };
  const schedule = (next: boolean, ms: number) => { cancel(); timer.current = setTimeout(() => { timer.current = null; setOpen(was => { hoverOpened.current = next && !was; return next; }); }, ms); };
  /* 点击：面板是悬停打开的 → 这次只钉住（不关、清掉待执行的关闭）；否则切换。 */
  const onButtonClick = () => { cancel(); const pin = open && hoverOpened.current; hoverOpened.current = false; if (!pin) setOpen(v => !v); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useOutsideClose(wrapRef, () => setOpen(false), { active: open, event: 'pointerdown', capture: true });
  return (
    <div className="pl-status-filter" ref={wrapRef} onPointerEnter={() => schedule(true, OPEN_DELAY)} onPointerLeave={() => schedule(false, CLOSE_DELAY)}>
      <button type="button" className={'pl-button pl-status-btn' + (all ? '' : ' on')} aria-haspopup="true" aria-expanded={open} aria-controls={panelId}
        title={tr('tasks.filter.statusTitle')} onClick={onButtonClick}>
        <span className="lbl">{all ? tr('tasks.filter.status') : tr('tasks.filter.statusN', { n: statusSet.length })}</span><WsChevron open={open} />
      </button>
      {open ? (
        <div className="pl-status-pop" id={panelId} role="group" aria-label={tr('tasks.filter.status')}>
          {/* 「全选」：未全勾时点一下回到 5 个全勾；已全勾时置灰不可点（不允许把状态全部取消）。 */}
          <label className={'pl-status-opt pl-status-all' + (all ? ' on' : '')}>
            <input type="checkbox" checked={all} disabled={all} onChange={() => onChange(toggleAllStatuses(statusSet))} />
            <span className="txt">{tr('tasks.filter.selectAll')}</span>
          </label>
          {/* 「未完成」：未开始 + 进行中 + 暂停中；已正好是这组时置灰不可点。 */}
          <label className={'pl-status-opt pl-status-quick' + (incomplete ? ' on' : '')}>
            <input type="checkbox" checked={incomplete} disabled={incomplete} onChange={() => onChange([...INCOMPLETE_STATUSES])} />
            <span className="txt">{tr('tasks.filter.incomplete')}</span>
          </label>
          <div className="pl-status-sep" role="separator" />
          {TASK_STATUSES.map(s => {
            const on = statusSet.includes(s), last = on && statusSet.length === 1;
            const focusable = s === 'not_started' || s === 'running';
            const focused = last;
            const focusLabel = focused ? tr('tasks.filter.restoreAll') : tr('tasks.filter.focusOnly', { status: tr(TASK_STATUS_LABEL[s]) });
            return (
              <div key={s} className={'pl-status-opt pl-status-row' + (on ? ' on' : '')}>
                <label className="pl-status-check" title={last ? tr('tasks.filter.keepOne') : undefined}>
                  <input type="checkbox" checked={on} disabled={last} onChange={() => onChange(toggleStatus(statusSet, s))} />
                  <StatusIcon status={s} size={13} />
                  <span className="txt">{tr(TASK_STATUS_LABEL[s])}</span>
                </label>
                {focusable ? (
                  <button type="button" className={'pl-status-focus' + (focused ? ' on' : '')} title={focusLabel} aria-label={focusLabel} aria-pressed={focused}
                    onClick={() => onChange(focusOnlyStatus(statusSet, s))}><FocusIcon size={12} /></button>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {open ? <EscapeCatch onEscape={() => setOpen(false)} /> : null}
    </div>
  );
}
