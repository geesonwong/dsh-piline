import React, { useState, useEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { relativeTime } from '../../lib/format';
import { loadTreeUi, saveTreeUi } from '../../store/prefs';
import { ChevronsIcon, FoldIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';
import { SESSION_STATUSES, SESSION_STATUS_LABEL, TREE_FILTER_STATES } from '../../../shared/status';
import { normalizeTreeSort, sortTreeRoots } from './treeSort';
import type { TreeSort } from './treeSort';

/* 树行文字用会话枚举：planned / running / idle / closed / failed（closed 显示「已完成」，failed 单列）；筛选条只留「全部 / 运行中」两键。 */
const TREE_STATE_LABEL: Record<string, string> = SESSION_STATUS_LABEL;
const treeStateOf = (t: any) => ((SESSION_STATUSES as readonly string[]).includes(t.state) ? t.state : (t.status === 'running' ? 'running' : 'idle'));
/* 偏好迁移：筛选只剩「全部 / 运行中」，旧偏好里存的其它筛选值（planned / idle / closed / done …）读入时一律归到「全部」；排序缺省「按最近活跃」。 */
const bootStatusF = (raw: unknown): string => (raw === 'running' ? 'running' : 'all');
/* 「按标题」按根行显示的文字排（任务编号 + 标题，如「011-待决策卡片样式预览」），编号按数值比较；没有显示名时退回任务标题。 */
const treeSortPick = (n: any) => ({ title: n.label || n.taskTitle, lastActive: n.lastActive });
const shortTaskLabel = (label: string, id: string) => { const m = String(label || '').match(/^\S+/); return m && /^[A-Za-z]+-?\d+$/.test(m[0]) ? m[0] : (String(label || id || '').trim().slice(0, 10) || tr('agents.tree.f.task')); };
const flatOf = (list: any[], acc: any[] = []) => { for (const n of list) { acc.push(n); flatOf(n.children || [], acc); } return acc; };
const prune = (node: any, pred: (n: any) => boolean): any => { const kids = (node.children || []).map((c: any) => prune(c, pred)).filter(Boolean); return pred(node) || kids.length ? { ...node, children: kids } : null; };

export function AgentTree({ treeData, agents, instances, onOpen, hideTitle }: any) {
  /* v0.4 M4：树直接读 agent_sessions 行——instances 以 sessionRowId（行 id）对齐取会话名。 */
  const instBySession = new Map<string, any>((instances || []).map((i: any) => [String(i.id), i]));
  const ui0 = useRef<any>(null); if (ui0.current === null) ui0.current = loadTreeUi();
  const [statusF, setStatusF] = useState(bootStatusF(ui0.current.status)), [taskF, setTaskF] = useState(String(ui0.current.task || 'all'));
  const [sort, setSort] = useState<TreeSort>(() => normalizeTreeSort(ui0.current.sort));
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(Array.isArray(ui0.current.collapsed) ? ui0.current.collapsed : [])), [pop, setPop] = useState<string | null>(null);
  const popTimer = useRef<any>(null), bootRef = useRef(false);
  useEffect(() => { saveTreeUi({ status: statusF, task: taskF, sort, collapsed: [...collapsed] }); }, [statusF, taskF, sort, collapsed]);
  useEffect(() => () => clearTimeout(popTimer.current), []);

  const nested = Array.isArray(treeData) ? treeData : [];
  /* v0.4 M4：根就是各任务的 L1 负责人会话（可能暂无 L2 子会话），不再过滤空子树的根。 */
  const roots = nested;
  const shown = flatOf(roots), counts: Record<string, number> = { all: shown.length, planned: 0, running: 0, idle: 0, closed: 0, failed: 0 }, tasks = new Map<string, string>();
  for (const n of shown) { const s = treeStateOf(n); if (s in counts) counts[s]++; if (n.taskId && !tasks.has(n.taskId)) tasks.set(n.taskId, `${n.taskDisplayId || ''} ${n.taskTitle || ''}`.trim()); }
  /* 只排根（任务的 L1 负责人会话），根内子节点顺序不变。 */
  let items = sortTreeRoots(roots, sort, treeSortPick);
  if (statusF !== 'all') items = items.map(n => prune(n, x => treeStateOf(x) === statusF)).filter(Boolean);
  if (taskF !== 'all' && tasks.has(taskF)) items = items.map(n => prune(n, x => x.taskId === taskF)).filter(Boolean);
  useEffect(() => { if (!bootRef.current && shown.length) { bootRef.current = true; if (!items.length) { setStatusF('all'); setTaskF('all'); } } }, [shown.length, items.length]);

  const toggle = (key: string) => setCollapsed(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
  const expandAll = () => setCollapsed(new Set()), collapseAll = () => setCollapsed(new Set(shown.filter(n => (n.children || []).length > 0).map(n => String(n.key || n.sessionId))));
  const renderRow = (t: any) => {
    const short = String(t.sessionId || '').replace(/^session-/, '').slice(0, 8), isRoot = !t.depth, kids = t.children || [], open = !collapsed.has(t.key);
    const name = t.label || t.name || short || t.key, when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : '';
    return (<div className="pl-tree-row" key={t.key} role="button" tabIndex={0} style={{ paddingLeft: (isRoot ? 2 : 2 + t.depth * 16) + 'px' }} aria-label={tr('agents.openChat', { name })}
      onClick={() => onOpen && t.sessionId && onOpen(t.sessionId)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen && t.sessionId && onOpen(t.sessionId); } }}
      onPointerEnter={() => { clearTimeout(popTimer.current); popTimer.current = setTimeout(() => setPop(t.key), 400); }} onPointerLeave={() => { clearTimeout(popTimer.current); setPop(null); }}>
      {kids.length ? <button className="pl-tree-fold" aria-expanded={open} aria-label={tr(open ? 'agents.tree.collapse' : 'agents.tree.expand')} onClick={e => { e.stopPropagation(); toggle(t.key); }} onKeyDown={e => e.stopPropagation()}><FoldIcon open={open} size={13} /></button> : <span className="pl-tree-fold ph" />}
      <Avatar agent={{ name, avatarSeed: t.avatarSeed || t.name || t.sessionId || t.key, avatarColor: t.avatarColor }} size={16} />
      <span className="n">{name}</span>
      {(() => { const sess = t.sessionRowId ? instBySession.get(String(t.sessionRowId)) : null; return sess?.sessionName ? <span className="pl-tree-sessn" title={sess.sessionName}>{sess.sessionName}</span> : null; })()}
      {t.tier && (t.tier === 'L1' || t.tier === 'L2') ? <span className={'pl-badge ' + (t.tier === 'L1' ? 'L1' : 'agent')}>{t.tier}</span> : null}
      <span className="s">{tr(TREE_STATE_LABEL[treeStateOf(t)])}</span>
      {pop === t.key ? <span className="pl-tree-pop" role="tooltip">
        <span className="k">{tr('agents.tree.popRole')}</span><span className="v">{t.agentRole || '—'}</span>
        <span className="k">{tr('agents.tree.popInstance')}</span><span className="v">{t.sessionRowId || t.sessionIdRef || '—'}</span>
        {t.depth === 0 ? <><span className="k">{tr('agents.tree.popTask')}</span><span className="v">{t.taskTitle || '—'}</span></> : null}
        {t.depth >= 1 ? <><span className="k">{tr('agents.tree.popNode')}</span><span className="v">{t.nodeName || '—'}</span></> : null}
        <span className="k">{tr('agents.tree.popLastActive')}</span><span className="v">{when || tr('agents.tree.noActivity')}</span></span> : null}</div>);
  };
  const renderTree = (node: any): React.ReactNode[] => [renderRow(node), ...(collapsed.has(node.key) ? [] : (node.children || [])).flatMap(renderTree)];

  return (<div className="pl-tree">
    {hideTitle ? null : <h4>{tr('agents.tree.title')}</h4>}
    <div className="pl-tree-filters">
      <div className="pl-seg pl-tree-sort" role="group" aria-label={tr('agents.tree.sort.label')}>
        {([['recent', 'agents.tree.sort.recent'], ['title', 'agents.tree.sort.title']] as ReadonlyArray<readonly [TreeSort, string]>).map(([k, label]) => <button key={k} className={sort === k ? 'on' : ''} aria-pressed={sort === k} title={tr(label)} onClick={() => setSort(k)}>{tr(label)}</button>)}</div>
      <div className="pl-seg pl-tree-seg" role="group" aria-label={tr('agents.tree.f.status')}>
        {([['all', 'agents.tree.f.all'], ...TREE_FILTER_STATES.map(s => [s, TREE_STATE_LABEL[s]] as const)] as ReadonlyArray<readonly [string, string]>).map(([k, label]) => <button key={k} className={statusF === k ? 'on' : ''} aria-pressed={statusF === k} title={tr(label)} onClick={() => setStatusF(k)}>{tr(label)}<span className="pl-tree-cnt">{counts[k]}</span></button>)}</div>
      {tasks.size ? <select className="pl-select pl-tree-task" value={taskF} aria-label={tr('agents.tree.f.task')} title={taskF === 'all' ? tr('agents.tree.f.task') : (tasks.get(taskF) || '')} onChange={e => setTaskF(e.target.value)}>
        <option value="all">{tr('agents.tree.f.task')}</option>{[...tasks].map(([id, label]) => <option key={id} value={id} title={label}>{shortTaskLabel(label, id)}</option>)}</select> : null}
      <div className="pl-tree-filters-r">
        <button className="pl-button pl-icon-btn" onClick={expandAll} title={tr('agents.tree.expandAll')} aria-label={tr('agents.tree.expandAll')}><ChevronsIcon up={false} size={13} /></button>
        <button className="pl-button pl-icon-btn" onClick={collapseAll} title={tr('agents.tree.collapseAll')} aria-label={tr('agents.tree.collapseAll')}><ChevronsIcon up={true} size={13} /></button></div></div>
    {!items.length ? <div className="pl-tree-empty">{shown.length ? <><strong>{tr('agents.tree.f.empty')}</strong><span>{`${tr('agents.tree.f.status')}：${statusF === 'all' ? tr('agents.tree.f.all') : tr(TREE_STATE_LABEL[statusF] || 'agents.tree.f.all')}`}</span></> : <><strong>{tr(nested.length ? 'agents.tree.noAgents' : 'empty.tree')}</strong><span>{tr('empty.treeHint')}</span></>}</div>
      : items.map(root => <div className="pl-tree-group" key={root.key}>{renderTree(root)}</div>)}</div>);
}
