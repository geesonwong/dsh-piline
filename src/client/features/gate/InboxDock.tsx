/* T025 M4（C-15～C-19）：待决策区去壳——不再有折叠细栏、拖高度把手与展开/高度记忆；
   有卡时渲染「一行横向卡片 + 一行居中筛选按钮」，无卡时整块不渲染（任务列表占满）。
   卡片本体仍复用 DecisionPanel 的 InboxCard（四行信息内容不变，只改类型标签与时间的排布）；
   筛选状态为页内临时状态，不再持久化（停靠栏偏好键归 C-21 清理）。 */
import React, { useState } from 'react';
import { tr } from '../../i18n';
import type { UiRow } from '../../lib/types';
import { decisionCards, InboxCard } from './DecisionPanel';
import { INBOX_CATEGORIES, inboxCategoryOf, inboxTasks, inboxFilterCards } from '../../lib/inbox-dock';
import type { InboxCategory, InboxKindFilter } from '../../lib/inbox-dock';

const CATEGORY_LABEL: Record<InboxCategory, string> = { blocked: 'inbox.kindBlocked', heavy: 'inbox.kindHeavy', light: 'inbox.kindLight' };
const KIND_FILTERS: readonly InboxKindFilter[] = ['all', ...INBOX_CATEGORIES];
const tsOf = (v: unknown): number => Number(v) || 0;

export function InboxDock({ state }: { state: UiRow; panelHeight?: number | null }) {
  const cards = decisionCards(state);
  const total = cards.length, counts = { blocked: 0, heavy: 0, light: 0 } as Record<InboxCategory, number>;
  for (const c of cards) { const k = inboxCategoryOf(c.kind); if (k) counts[k] += 1; }
  const [kind, setKind] = useState<InboxKindFilter>('all'), [taskId, setTaskId] = useState<string | null>(null);
  /* 第二行筛选：类型 → 当前类型下的任务编号；选中的任务在当前类型里没有卡时退回「全部任务」。 */
  const byKind = kind === 'all' ? cards : cards.filter((c) => inboxCategoryOf(c.kind) === kind);
  const tasks = inboxTasks(byKind);
  const taskIdOn = taskId && tasks.some((t) => t.id === taskId) ? taskId : null;
  const shown = inboxFilterCards(cards, kind, taskIdOn);
  /* C-15 断言 2：卡片最新在前（全局按时间倒序，不按类型分组）。 */
  const sorted = [...shown].sort((a, b) => tsOf(b.at) - tsOf(a.at));
  const label = (c: InboxCategory) => tr(CATEGORY_LABEL[c]);
  /* C-18：无卡整块不渲染，不留收起壳。 */
  if (!total) return null;
  return (<section className="pl-inbox-strip" aria-label={tr('inbox.title')}>
    <div className="pl-inbox-cards" data-testid="inbox-row">
      {sorted.map((c) => <InboxCard key={c.key} card={c} />)}
    </div>
    <div className="pl-inbox-filters2" data-testid="inbox-filters" role="group" aria-label={tr('inbox.dock.filterLabel')}>
      {KIND_FILTERS.map((k) => { const on = kind === k, n = k === 'all' ? total : counts[k]; return (
        <button type="button" key={k} className={'pl-inbox-chip' + (on ? ' on' : '')} data-testid="inbox-filter" data-group="type" data-value={k} aria-pressed={on} onClick={() => setKind(k)}>{k === 'all' ? tr('inbox.dock.all') : label(k)} {n}</button>); })}
      <span className="pl-inbox-sep" role="separator" aria-label={tr('inbox.dock.taskLabel')} />
      <button type="button" className={'pl-inbox-chip' + (taskIdOn === null ? ' on' : '')} data-testid="inbox-filter" data-group="task" data-value="all" aria-pressed={taskIdOn === null} onClick={() => setTaskId(null)}>{tr('inbox.dock.tasksAll')}</button>
      {tasks.map((t) => { const on = taskIdOn === t.id, name = t.label.split(' ')[0] || t.id; return (
        <button type="button" key={t.id} className={'pl-inbox-chip' + (on ? ' on' : '')} data-testid="inbox-filter" data-group="task" data-value={t.id} aria-pressed={on} title={t.label} onClick={() => setTaskId(on ? null : t.id)}>{name}</button>); })}
    </div>
  </section>);
}
