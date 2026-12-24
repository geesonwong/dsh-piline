import React, { useMemo, useState } from 'react';
import { tr } from '../../i18n';
import { pressable, owner, PriorityCell, StatusCell, TimeCell } from '../../lib/format';
import { pluralText } from '../../lib/text-utils';
import { ownerSnapshotOf } from '../../lib/task-logic';
import { Avatar } from '../../components/Avatar';
import { ATTENTION_LABEL, statusTone, taskStatusOf } from '../../../shared/status';
import { columnTemplate, placeTasks, compareByRank, pipelineWorkflows, pickWorkflow, columnLeadIds, PIPELINE_OTHER } from './pipelineLayout';
import type { UiRow } from '../../lib/types';

/* 任务页看板视图（代码内沿用 pipeline 命名）：只负责渲染；列顺序 / 可选环节 / 任务落列 / 列内排序全在 pipelineLayout.ts。
   tasks 必须是 TasksView 里已经按工具栏筛选过的同一批任务（与列表模式同源），这里不另做筛选。 */
/* 卡片字段固定（2026-12-15 Geeson 定稿），不读工具栏「显示」列设置（列设置只管列表视图）：
   第一行 编号（可复制）+ 标题；第二行 版本 / 优先级 / 模块（没值不占位）；第三行 状态 + 关注标记数 + 右对齐的更新时间。
   不显示当前环节、进度条、负责人——负责人挪到环节列头（见 columnLeadIds）。取值与列表行同源（TaskCells / priorityBadge）。 */

export function PipelineView(props: UiRow) {
  const { tasks, graphs, agents, preferredId, onSelect, openTask, copyId } = props;
  const options = useMemo(() => pipelineWorkflows(tasks, graphs), [tasks, graphs]);
  const selected = pickWorkflow(options, preferredId);
  const opt = options.find((o: UiRow) => o.id === selected) || null;
  const graph = (Array.isArray(graphs) ? graphs : []).find((g: UiRow) => String(g?.id) === selected) || null;
  const own = opt ? tasks.filter((t: UiRow) => String(t?.graphId) === selected) : [];
  const template = useMemo(() => (opt ? columnTemplate(graph, own) : { columns: [], source: 'none', cyclic: false }), [graph, opt?.id, own]);
  const placed = useMemo(() => placeTasks(own, template.columns), [own, template]);
  const cols = template.columns;
  /* 空环节列默认折叠成窄槽；手动展开的列记在组件内 state（不持久化），切换工作流 / 筛选变化后仍保持展开。 */
  const [openedEmpty, setOpenedEmpty] = useState<Set<string>>(() => new Set());
  const toggleEmpty = (key: string) => setOpenedEmpty(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const byCol = new Map<string, any[]>();
  for (const t of own) {
    const k = placed.get(String(t.id))?.columnKey || PIPELINE_OTHER;
    if (!byCol.has(k)) byCol.set(k, []);
    byCol.get(k)!.push(t);
  }
  const rankOf = (t: UiRow) => placed.get(String(t.id))?.rank || { attention: false, active: false, updatedAt: 0, order: 0 };
  for (const list of byCol.values()) list.sort((a: UiRow, b: UiRow) => compareByRank(rankOf(a), rankOf(b)));
  const active = new Set<string>();
  for (const [k, list] of byCol) if (list.some((t: UiRow) => taskStatusOf(t) === 'running')) active.add(k);
  /* 列头负责人：同一 L1 → 头像 + 名字；多个 → 最多 3 个头像堆叠，title 列全部；空列 / 都没负责人 → 不显示。 */
  const headLeads = (list: UiRow[]) => {
    const ids = columnLeadIds(list);
    if (!ids.length) return null;
    /* 真 Agent 不在列表（如已软删）→ 用该列里同一负责人的任务快照（名字＋头像种子/底色），不拿 id 现算头像。 */
    const agOf = (id: string) => agents.get(id) || ownerSnapshotOf(list.find((t: UiRow) => t && t.l1AgentId === id));
    const names = ids.map((id: string) => { const a = agOf(id); return String(a?.displayName || a?.name || id); }).join(' · ');
    if (ids.length === 1) return <span className="pl-pipe-owner" title={names}>{owner(agOf(ids[0]), null, 14)}</span>;
    return <span className="pl-pipe-owner pl-pipe-owners" title={names}>{ids.slice(0, 3).map((id: string) => <Avatar key={id} agent={agOf(id)} size={14} />)}</span>;
  };
  const otherCount = (byCol.get(PIPELINE_OTHER) || []).length, ungrouped = tasks.length - options.reduce((n: number, o: UiRow) => n + o.taskCount, 0);
  const column = (key: string, name: string, optional: boolean, isOther: boolean, rework = false) => {
    const list = byCol.get(key) || [], on = active.has(key), empty = !list.length, folded = empty && !openedEmpty.has(key), nameTitle = isOther ? tr('pipeline.otherTitle') : name;
    const leads = headLeads(list);
    const headInner = <><span className="pl-pipe-col-name" title={nameTitle}>{name}</span>{!folded && leads ? leads : null}{optional ? <span className="pl-pipe-opt">{tr('pipeline.optional')}</span> : null}{rework ? <span className="pl-pipe-opt">{tr('pipeline.rework')}</span> : null}<span className="pl-pipe-count">{folded ? list.length : pluralText(list.length, tr('tasks.groupCountOne'), tr('tasks.groupCount'))}</span></>;
    /* 空列的列头是开关：折叠窄槽点一下展开（列头 + 空的透明列体，不渲染占位块），展开后再点折叠回去；有任务的列头不可点。 */
    const head = empty
      ? <button type="button" className="pl-pipe-col-head" aria-expanded={!folded} title={folded ? `${name} · ${tr('pipeline.emptyColumn')}` : `${name} · ${tr('pipeline.emptyColumn')}`} onClick={() => toggleEmpty(key)}>{headInner}</button>
      : <div className="pl-pipe-col-head">{headInner}</div>;
    return (<div key={key} className={'pl-pipe-col' + (optional ? ' optional' : '') + (on ? ' active' : '') + (folded ? ' folded' : '')} data-col={key}>
      {head}
      <div className="pl-pipe-body">{list.length ? list.map((t: UiRow) => {
        const st = taskStatusOf(t), flags: string[] = Array.isArray(t.attention) ? t.attention : [];
        /* 固定三行：第一行 编号 + 标题（单行截断，title 给全文）；第二行 版本 / 优先级 / 模块（都没值则整行不渲染）；第三行 状态 + 关注标记数 + 更新时间。 */
        const meta: React.ReactNode[] = [];
        if (t.cycle) meta.push(<span key="cycle" className="pl-pipe-chip" title={t.cycle}>{t.cycle}</span>);
        const pri = PriorityCell({ priority: t.priority }); if (pri) meta.push(pri);
        if (t.module) meta.push(<span key="module" className="pl-pipe-chip" title={t.module}>{t.module}</span>);
        const attTitle = tr('pipeline.attentionTitle', { n: flags.length }) + ' · ' + flags.map((k: string) => tr(ATTENTION_LABEL[k as keyof typeof ATTENTION_LABEL] || k)).join(' · ');
        return (<div key={t.id} className={'pl-pipe-card st-' + statusTone(st) + (flags.length ? ' att' : '')} data-testid="tasks-task-row" data-task-id={String(t.id)} {...pressable(() => openTask(t), { 'aria-label': t.title })} title={t.title}>
          <div className="pl-pipe-row head">
            <button type="button" className="pl-id pl-id-copy pl-pipe-id" title={tr('tasks.copyIdTitle')} aria-label={tr('tasks.copyIdAria', { id: t.displayId })} onClick={e => { e.stopPropagation(); if (copyId) copyId(t); }}>{t.displayId}</button>
            <span className="pl-pipe-title">{t.title}</span>
          </div>
          {meta.length ? <div className="pl-pipe-row meta">{meta}</div> : null}
          <div className="pl-pipe-foot"><StatusCell row={t} size={13} />{flags.length ? <span className="pl-pipe-att" title={attTitle}>{flags.length}</span> : null}<span className="pl-pipe-time"><TimeCell at={t.updatedAt} /></span></div>
        </div>);
      }) : null}</div>
    </div>);
  };
  return (<div className="pl-pipe">
    <div className="pl-pipe-bar">
      <select className="pl-select" aria-label={tr('pipeline.workflowLabel')} value={selected} disabled={!options.length} onChange={e => onSelect?.(e.target.value)}>
        {!options.length ? <option value="">{tr('pipeline.workflowNone')}</option> : null}
        {options.map((o: UiRow) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {ungrouped > 0 ? <span className="pl-pipe-hint">{tr('pipeline.ungrouped', { n: ungrouped })}</span> : null}
    </div>
    {!opt ? <div className="pl-empty"><strong>{tr('pipeline.workflowNone')}</strong>{tr('pipeline.workflowNoneHint')}</div>
      : !cols.length || !own.length ? <div className="pl-empty"><strong>{opt.name}</strong>{tr('pipeline.workflowEmpty')}</div>
      : <div className="pl-pipe-board" role="list">
        {cols.map((c: UiRow) => column(c.key, c.name, c.optional, false, c.rework))}
        {otherCount ? column(PIPELINE_OTHER, tr('pipeline.other'), false, true) : null}
      </div>}
  </div>);
}
