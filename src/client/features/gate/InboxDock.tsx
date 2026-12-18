/* 调整 23：待决策停靠栏——固定在任务页底部。折叠成一条细栏（各类数量），点开为可拖动调高度的竖向卡片列表。
   外壳交互（折叠、拖动调尺寸、键盘微调、记住状态）取自原右侧 Agent 树面板（Git 9809fac）的宽度拖动实现，把「调宽度」改成「调高度」；
   卡片本体不重做，直接复用 DecisionPanel 的 InboxCard。 */
import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { useResize, useStoreSync } from '../../store/piline-store';
import { FoldIcon } from '../../components/Icons';
import type { UiRow } from '../../lib/types';
import { decisionCards, InboxCard } from './DecisionPanel';
import { INBOX_CATEGORIES, INBOX_DOCK, inboxBarParts, inboxCategoryOf, inboxCounts, inboxDockStore, inboxFilterCards, inboxTasks, clampInboxDockHeight } from '../../lib/inbox-dock';
import type { InboxCategory, InboxKindFilter } from '../../lib/inbox-dock';

const CATEGORY_LABEL: Record<InboxCategory, string> = { blocked: 'inbox.kindBlocked', heavy: 'inbox.kindHeavy', light: 'inbox.kindLight' };
const KIND_FILTERS: readonly InboxKindFilter[] = ['all', ...INBOX_CATEGORIES];

export function InboxDock({ state, panelHeight }: { state: UiRow; panelHeight: number | null }) {
  useStoreSync(inboxDockStore);
  const prefs = inboxDockStore.prefs;
  const cards = decisionCards(state);
  const total = cards.length, counts = inboxCounts(cards);
  const [wide, setWide] = useState(true), [resizing, setResizing] = useState(false);
  const rootRef = useRef<HTMLElement>(null), cleanupRef = useRef<(() => void) | null>(null);
  useResize(rootRef, () => { const el = rootRef.current; if (el) setWide(el.clientWidth >= INBOX_DOCK.narrowBelow); }, []);
  useEffect(() => () => { cleanupRef.current?.(); }, []);

  const expanded = prefs.open && total > 0;
  const height = clampInboxDockHeight(prefs.height, panelHeight), maxH = panelHeight != null && panelHeight > 0 ? Math.max(INBOX_DOCK.minHeight, Math.round(panelHeight * INBOX_DOCK.maxHeightRatio)) : INBOX_DOCK.minHeight;
  const label = (c: InboxCategory) => tr(CATEGORY_LABEL[c]);
  const parts = inboxBarParts(counts, label);

  /* 第二、三行筛选：类型 → 当前类型下的任务编号；选中的任务在当前类型里没有卡时退回「全部任务」，不给出空列表。 */
  const byKind = prefs.kind === 'all' ? cards : cards.filter((c) => inboxCategoryOf(c.kind) === prefs.kind);
  const tasks = inboxTasks(byKind);
  const taskId = prefs.taskId && tasks.some((t) => t.id === prefs.taskId) ? prefs.taskId : null;
  const shown = inboxFilterCards(cards, prefs.kind, taskId);

  const setOpen = (open: boolean) => { if (open && !total) return; inboxDockStore.set({ open }); };
  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault(); try { e.currentTarget.focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } cleanupRef.current?.();
    const startY = e.clientY, startH = height;
    /* 把手在底栏顶边：向上拖（clientY 变小）底栏变高，向下拖变矮。 */
    const onMove = (ev: PointerEvent) => inboxDockStore.set({ height: clampInboxDockHeight(startH - (ev.clientY - startY), panelHeight) });
    const finish = () => { cleanupRef.current = null; listen(false); document.body.style.userSelect = ''; document.body.style.cursor = ''; setResizing(false); };
    const listen = (on: boolean) => { for (const ev of ['pointermove', 'pointerup', 'pointercancel'] as const) (on ? document.addEventListener : document.removeEventListener).call(document, ev, (ev === 'pointermove' ? onMove : finish) as EventListener); };
    cleanupRef.current = finish; document.body.style.userSelect = 'none'; document.body.style.cursor = 'row-resize'; setResizing(true); listen(true);
  };
  const onGripKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault(); inboxDockStore.set({ height: clampInboxDockHeight(height + (e.key === 'ArrowUp' ? INBOX_DOCK.keyStep : -INBOX_DOCK.keyStep), panelHeight) });
  };

  const cls = 'pl-inbox-dock' + (expanded ? ' open' : '') + (wide ? '' : ' narrow') + (resizing ? ' resizing' : '');
  if (!expanded) return (<section className={cls} ref={rootRef} style={{ height: `${INBOX_DOCK.barHeight}px` }} aria-label={tr('inbox.title')}>
    {/* 调整 24：整条细栏都是一个按钮，点任意位置展开；没有卡片时禁用（折叠态没有把手）。 */}
    <button type="button" className="pl-inbox-bar" onClick={() => setOpen(true)} aria-expanded={false} disabled={!total} title={total ? tr('inbox.expand') : undefined}>
      <span className="pl-inbox-bar-title">{tr('inbox.title')}</span>
      {total ? <span className="pl-inbox-bar-parts">{parts.map((p) => <span className="pl-inbox-bar-part" key={p}>{p}</span>)}</span> : <span className="pl-inbox-bar-empty">{tr('inbox.dock.empty')}</span>}
      <span className="pl-spacer" /><span className="pl-chev-btn" aria-hidden="true"><FoldIcon open={false} size={13} /></span>
    </button>
  </section>);

  return (<section className={cls} ref={rootRef} style={{ height: `${height}px` }} aria-label={tr('inbox.title')}>
    <div className={'pl-inbox-grip' + (resizing ? ' on' : '')} role="separator" aria-orientation="horizontal" tabIndex={0} onPointerDown={startResize} onKeyDown={onGripKey}
      aria-label={tr('inbox.dock.resize')} aria-valuenow={height} aria-valuemin={INBOX_DOCK.minHeight} aria-valuemax={maxH} title={tr('inbox.dock.resize')} />
    {/* 调整 24：头部栏整条可点（空白处点一下收起）；里面的「收起」按钮自己处理并阻止冒泡，不会既折叠又触发按钮。键盘：头部是 role=button，Enter / 空格收起。 */}
    <div className="pl-inbox-bar" role="button" tabIndex={0} aria-expanded title={tr('inbox.collapse')}
      onClick={e => { if (e.target !== e.currentTarget && (e.target as HTMLElement).closest?.('button')) return; setOpen(false); }}
      onKeyDown={e => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(false); } }}>
      <span className="pl-inbox-bar-title">{tr('inbox.title')}</span><span className="pl-inbox-bar-count">{total}</span>
      <span className="pl-spacer" />
      <button type="button" className="pl-inbox-collapse" onClick={e => { e.stopPropagation(); setOpen(false); }} title={tr('inbox.collapse')}><FoldIcon open size={13} />{tr('inbox.collapse')}</button>
    </div>
    {/* 调整 24：两组筛选并成一行——左半是类型（全部 + 三类），分隔线，右半是任务编号；放不下时在这一行内自然换行（不横向滚动，避免把按钮藏到看不见的地方）。 */}
    <div className="pl-inbox-filters" role="group" aria-label={tr('inbox.dock.filterLabel')}>
      {KIND_FILTERS.map((k) => { const on = prefs.kind === k, n = k === 'all' ? total : counts[k]; return (
        <button type="button" key={k} className={'pl-inbox-chip' + (on ? ' on' : '')} data-kind={k} aria-pressed={on} onClick={() => inboxDockStore.set({ kind: k })}>{k === 'all' ? tr('inbox.dock.all') : label(k)} {n}</button>); })}
      <span className="pl-inbox-sep" role="separator" aria-label={tr('inbox.dock.taskLabel')} />
      <button type="button" className={'pl-inbox-chip' + (taskId === null ? ' on' : '')} aria-pressed={taskId === null} onClick={() => inboxDockStore.set({ taskId: null })}>{tr('inbox.dock.tasksAll')}</button>
      {tasks.map((t) => { const on = taskId === t.id, name = t.label.split(' ')[0] || t.id; return (
        <button type="button" key={t.id} className={'pl-inbox-chip' + (on ? ' on' : '')} data-task-id={t.id} aria-pressed={on} title={t.label} onClick={() => inboxDockStore.set({ taskId: on ? null : t.id })}>{name}</button>); })}
    </div>
    <div className="pl-inbox-dock-cards">
      {shown.map((c) => <InboxCard key={c.key} card={c} />)}
      {shown.length ? null : <div className="pl-inbox-dock-none">{tr('inbox.dock.none')}</div>}
    </div>
  </section>);
}
