import React, { useMemo, useState } from 'react';
import { tr } from '../../i18n';
import { pressable, nodeDisplayStatus, taskCurrentNode, owner } from '../../lib/format';
import { pluralText } from '../../../shared/ui-format';
import { Avatar, TaskProgress } from '../../components/Avatar';
import { PriorityCell, StatusCell, TimeCell } from '../../components/TaskCells';
import { ATTENTION_LABEL, statusTone, taskStatusOf } from '../../../shared/status';
import { TASK_COLUMN_IDS } from '../../../shared/contracts';
import { columnTemplate, placeTasks, compareByRank, pipelineWorkflows, pickWorkflow, PIPELINE_OTHER } from './pipelineLayout';

/* 任务页看板视图（代码内沿用 pipeline 命名）：只负责渲染；列顺序 / 可选环节 / 任务落列 / 列内排序全在 pipelineLayout.ts。
   tasks 必须是 TasksView 里已经按工具栏筛选过的同一批任务（与列表模式同源），这里不另做筛选。 */
/* 卡片字段跟随工具栏「显示」列设置（columns = TASK_COLUMN_IDS 的子集与顺序；空则全部字段）：没勾的字段不渲染，取值与列表行 taskCell 同源（TaskCells / TaskProgress / owner / taskCurrentNode）。 */
export function PipelineView(props: any) {
  const { tasks, graphs, agents, preferredId, onSelect, openTask, copyId } = props;
  const rawCols: string[] = Array.isArray(props.columns) ? props.columns.filter((id: any) => (TASK_COLUMN_IDS as readonly string[]).includes(id)) : [];
  const columns: string[] = rawCols.length ? rawCols : [...TASK_COLUMN_IDS];
  const options = useMemo(() => pipelineWorkflows(tasks, graphs), [tasks, graphs]);
  const selected = pickWorkflow(options, preferredId);
  const opt = options.find((o: any) => o.id === selected) || null;
  const graph = (Array.isArray(graphs) ? graphs : []).find((g: any) => String(g?.id) === selected) || null;
  const own = opt ? tasks.filter((t: any) => String(t?.graphId) === selected) : [];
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
  const rankOf = (t: any) => placed.get(String(t.id))?.rank || { attention: false, active: false, updatedAt: 0, order: 0 };
  for (const list of byCol.values()) list.sort((a: any, b: any) => compareByRank(rankOf(a), rankOf(b)));
  const active = new Set<string>();
  for (const [k, list] of byCol) if (list.some((t: any) => taskStatusOf(t) === 'running')) active.add(k);
  const leadOf = (t: any) => agents.get(t.l1AgentId) || agents.get((t.nodes || []).find((n: any) => n.nodeRole === 'normal' && n.assigneeAgentId)?.assigneeAgentId);
  const otherCount = (byCol.get(PIPELINE_OTHER) || []).length, ungrouped = tasks.length - options.reduce((n: number, o: any) => n + o.taskCount, 0);
  const column = (key: string, name: string, optional: boolean, isOther: boolean, rework = false) => {
    const list = byCol.get(key) || [], on = active.has(key), empty = !list.length, folded = empty && !openedEmpty.has(key), nameTitle = isOther ? tr('pipeline.otherTitle') : name;
    const headInner = <><span className="pl-pipe-col-name" title={nameTitle}>{name}</span>{optional ? <span className="pl-pipe-opt">{tr('pipeline.optional')}</span> : null}{rework ? <span className="pl-pipe-opt">{tr('pipeline.rework')}</span> : null}<span className="pl-pipe-count">{folded ? list.length : pluralText(list.length, tr('tasks.groupCountOne'), tr('tasks.groupCount'))}</span></>;
    /* 空列的列头是开关：折叠窄槽点一下展开（列头 + 空的透明列体，不渲染占位块），展开后再点折叠回去；有任务的列头不可点。 */
    const head = empty
      ? <button type="button" className="pl-pipe-col-head" aria-expanded={!folded} title={folded ? `${name} · ${tr('pipeline.emptyColumn')}` : `${name} · ${tr('pipeline.emptyColumn')}`} onClick={() => toggleEmpty(key)}>{headInner}</button>
      : <div className="pl-pipe-col-head">{headInner}</div>;
    return (<div key={key} className={'pl-pipe-col' + (optional ? ' optional' : '') + (on ? ' active' : '') + (folded ? ' folded' : '')} data-col={key}>
      {head}
      <div className="pl-pipe-body">{list.length ? list.map((t: any) => {
        const st = taskStatusOf(t), flags: string[] = Array.isArray(t.attention) ? t.attention : [], lead = leadOf(t), cur = taskCurrentNode(t);
        /* 紧凑卡片：按列设置顺序把勾选字段分到三行——
           第一行（chips）：编号 / 优先级 / 状态 / 模块 / 环节胶囊，负责人靠右；第二行：标题（未勾则不渲染，标题仍经 aria-label / title 暴露）；
           第三行（foot，仅当勾了进度或更新时间）：细进度条 + 更新时间。没值的字段（无优先级 / 模块 / 环节 / 负责人）不占位。 */
        const chips: React.ReactNode[] = [], foot: React.ReactNode[] = [];
        for (const id of columns) {
          if (id === 'id') chips.push(<button key="id" type="button" className="pl-id pl-id-copy pl-pipe-id" title={tr('tasks.copyIdTitle')} aria-label={tr('tasks.copyIdAria', { id: t.displayId })} onClick={e => { e.stopPropagation(); if (copyId) copyId(t); }}>{t.displayId}</button>);
          else if (id === 'priority') { const pri = PriorityCell({ priority: t.priority }); if (pri) chips.push(pri); }
          else if (id === 'status') chips.push(<StatusCell key="status" row={t} size={13} />);
          else if (id === 'module') { if (t.module) chips.push(<span key="module" className="pl-pipe-chip" title={t.module}>{t.module}</span>); }
          else if (id === 'stage') { if (cur) chips.push(<span key="stage" className={'pl-pipe-chip pl-tt-cur ' + statusTone(nodeDisplayStatus(cur))} title={cur.name}>{cur.name}</span>); }
          else if (id === 'owner') { if (lead) chips.push(<span key="owner" className="pl-pipe-owner">{owner(lead, null, 14)}</span>); }
          else if (id === 'progress') foot.push(<TaskProgress key="progress" task={t} />);
          else if (id === 'updated') foot.push(<TimeCell key="updated" at={t.updatedAt} />);
        }
        const attTitle = tr('pipeline.attentionTitle', { n: flags.length }) + ' · ' + flags.map((k: string) => tr(ATTENTION_LABEL[k as keyof typeof ATTENTION_LABEL] || k)).join(' · ');
        return (<div key={t.id} className={'pl-pipe-card st-' + statusTone(st) + (flags.length ? ' att' : '')} {...pressable(() => openTask(t), { 'aria-label': t.title })} title={t.title}>
          {chips.length ? <div className="pl-pipe-row">{chips}{flags.length ? <span className="pl-pipe-att" title={attTitle}>{flags.length}</span> : null}</div> : null}
          {columns.includes('title') ? <span className="pl-pipe-title">{t.title}</span> : null}
          {foot.length ? <div className="pl-pipe-foot">{foot}</div> : null}
        </div>);
      }) : null}</div>
    </div>);
  };
  return (<div className="pl-pipe">
    <div className="pl-pipe-bar">
      <select className="pl-select" aria-label={tr('pipeline.workflowLabel')} value={selected} disabled={!options.length} onChange={e => onSelect?.(e.target.value)}>
        {!options.length ? <option value="">{tr('pipeline.workflowNone')}</option> : null}
        {options.map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {ungrouped > 0 ? <span className="pl-pipe-hint">{tr('pipeline.ungrouped', { n: ungrouped })}</span> : null}
    </div>
    {!opt ? <div className="pl-empty"><strong>{tr('pipeline.workflowNone')}</strong>{tr('pipeline.workflowNoneHint')}</div>
      : !cols.length || !own.length ? <div className="pl-empty"><strong>{opt.name}</strong>{tr('pipeline.workflowEmpty')}</div>
      : <div className="pl-pipe-board" role="list">
        {cols.map((c: any) => column(c.key, c.name, c.optional, false, c.rework))}
        {otherCount ? column(PIPELINE_OTHER, tr('pipeline.other'), false, true) : null}
      </div>}
  </div>);
}
