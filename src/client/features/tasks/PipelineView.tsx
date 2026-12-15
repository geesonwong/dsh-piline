import React, { useMemo, useState } from 'react';
import { tr } from '../../i18n';
import { statusText, taskStatusExtra, pressable } from '../../lib/format';
import { pluralText } from '../../../shared/ui-format';
import { StatusIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';
import { ATTENTION_LABEL, statusTone, taskStatusOf } from '../../../shared/status';
import { columnTemplate, placeTasks, compareByRank, pipelineWorkflows, pickWorkflow, PIPELINE_OTHER } from './pipelineLayout';

/* 任务页看板视图（代码内沿用 pipeline 命名）：只负责渲染；列顺序 / 可选环节 / 任务落列 / 列内排序全在 pipelineLayout.ts。
   tasks 必须是 TasksView 里已经按工具栏筛选过的同一批任务（与列表模式同源），这里不另做筛选。 */
export function PipelineView(props: any) {
  const { tasks, graphs, agents, preferredId, onSelect, openTask, copyId } = props;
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
    /* 空列的列头是开关：折叠窄槽点一下展开（露出「暂无任务」占位），展开后再点折叠回去；有任务的列头不可点。 */
    const head = empty
      ? <button type="button" className="pl-pipe-col-head" aria-expanded={!folded} title={folded ? `${name} · ${tr('pipeline.emptyColumn')}` : nameTitle} onClick={() => toggleEmpty(key)}>{headInner}</button>
      : <div className="pl-pipe-col-head">{headInner}</div>;
    return (<div key={key} className={'pl-pipe-col' + (optional ? ' optional' : '') + (on ? ' active' : '') + (folded ? ' folded' : '')} data-col={key}>
      {head}
      <div className="pl-pipe-body">{list.length ? list.map((t: any) => {
        const st = taskStatusOf(t), flags: string[] = Array.isArray(t.attention) ? t.attention : [], lead = leadOf(t);
        return (<div key={t.id} className={'pl-pipe-card st-' + statusTone(st) + (flags.length ? ' att' : '')} {...pressable(() => openTask(t), { 'aria-label': t.title })} title={t.title}>
          <span className="pl-pipe-title">{t.title}</span>
          <div className="pl-pipe-row"><span className={'pl-tt-status ' + statusTone(st)}><StatusIcon status={st} size={14} /><span className="txt">{statusText(st)}{taskStatusExtra(t) ? <span className="pl-status-extra">{' · ' + taskStatusExtra(t)}</span> : null}</span></span>
            {flags.length ? <span className="pl-pipe-att" title={tr('pipeline.attentionTitle', { n: flags.length }) + ' · ' + flags.map((k: string) => tr(ATTENTION_LABEL[k as keyof typeof ATTENTION_LABEL] || k)).join(' · ')}>{flags.length}</span> : null}</div>
          <div className="pl-pipe-row"><button type="button" className="pl-id pl-id-copy pl-pipe-id" title={tr('tasks.copyIdTitle')} aria-label={tr('tasks.copyIdAria', { id: t.displayId })} onClick={e => { e.stopPropagation(); if (copyId) copyId(t); }}>{t.displayId}</button>
            {lead ? <span className="pl-pipe-owner"><Avatar agent={lead} size={16} /></span> : null}</div>
        </div>);
      }) : <div className="pl-pipe-ph">{tr('pipeline.emptyColumn')}</div>}</div>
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
