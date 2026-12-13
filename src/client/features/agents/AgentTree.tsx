import React, { useState, useEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { relativeTime } from '../../lib/format';
import { loadTreeUi, saveTreeUi } from '../../store/prefs';
import { ChevronsIcon, FoldIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';

const TREE_STATES = ['running', 'idle', 'done', 'planned'];
const TREE_STATE_LABEL: Record<string, string> = { running: 'agents.tree.st.running', idle: 'agents.tree.st.idle', done: 'agents.tree.st.completed', planned: 'agents.tree.st.planned' };
const treeStateOf = (t: any) => TREE_STATES.includes(t.state) ? t.state : (t.status === 'running' ? 'running' : 'idle');
const shortTaskLabel = (label: string, id: string) => { const m = String(label || '').match(/^\S+/); return m && /^[A-Za-z]+-?\d+$/.test(m[0]) ? m[0] : (String(label || id || '').trim().slice(0, 10) || tr('agents.tree.f.task')); };
const flatOf = (list: any[], acc: any[] = []) => { for (const n of list) { acc.push(n); flatOf(n.children || [], acc); } return acc; };
const prune = (node: any, pred: (n: any) => boolean): any => { const kids = (node.children || []).map((c: any) => prune(c, pred)).filter(Boolean); return pred(node) || kids.length ? { ...node, children: kids } : null; };

export function AgentTree({ treeData, agents, instances, onOpen, hideTitle }: any) {
  /* v0.4 M5：实例 → 会话名映射（M2 已把 sessionKey/sessionName 带进实例视图），行内显示会话名 + L1/L2 徽标。 */
  const instBySession = new Map<string, any>((instances || []).filter((i: any) => i.sessionId).map((i: any) => [String(i.sessionId), i]));
  const ui0 = useRef<any>(null); if (ui0.current === null) ui0.current = loadTreeUi();
  const [statusF, setStatusF] = useState(String(ui0.current.status || 'all')), [taskF, setTaskF] = useState(String(ui0.current.task || 'all'));
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(Array.isArray(ui0.current.collapsed) ? ui0.current.collapsed : [])), [pop, setPop] = useState<string | null>(null);
  const popTimer = useRef<any>(null), bootRef = useRef(false);
  useEffect(() => { saveTreeUi({ status: statusF, task: taskF, collapsed: [...collapsed] }); }, [statusF, taskF, collapsed]);
  useEffect(() => () => clearTimeout(popTimer.current), []);

  const nested = Array.isArray(treeData) ? treeData : [];
  const roots = nested.filter(n => (n.children || []).length > 0);
  const shown = flatOf(roots), counts: Record<string, number> = { all: shown.length, running: 0, idle: 0, done: 0 }, tasks = new Map<string, string>();
  for (const n of shown) { const s = treeStateOf(n); if (s in counts) counts[s]++; if (n.taskId && !tasks.has(n.taskId)) tasks.set(n.taskId, `${n.taskDisplayId || ''} ${n.taskTitle || ''}`.trim()); }
  let items = roots;
  if (statusF !== 'all') items = items.map(n => prune(n, x => treeStateOf(x) === statusF)).filter(Boolean);
  if (taskF !== 'all' && tasks.has(taskF)) items = items.map(n => prune(n, x => x.taskId === taskF)).filter(Boolean);
  useEffect(() => { if (!bootRef.current && shown.length) { bootRef.current = true; if (!items.length) { setStatusF('all'); setTaskF('all'); } } }, [shown.length, items.length]);

  const toggle = (key: string) => setCollapsed(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
  const expandAll = () => setCollapsed(new Set()), collapseAll = () => setCollapsed(new Set(shown.filter(n => (n.children || []).length > 0).map(n => String(n.key || n.sessionId))));
  const renderRow = (t: any) => {
    const short = String(t.sessionId || '').replace(/^session-/, '').slice(0, 8), isRoot = !t.depth, kids = t.children || [], open = !collapsed.has(t.key);
    const name = t.label || t.name || (isRoot ? `${tr('agents.tree.mainSession')} ${short}` : short), when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : '';
    return (<div className="pl-tree-row" key={t.key} role="button" tabIndex={0} style={{ paddingLeft: (isRoot ? 2 : 2 + t.depth * 16) + 'px' }} aria-label={tr('agents.openChat', { name })}
      onClick={() => onOpen && t.sessionId && onOpen(t.sessionId)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen && t.sessionId && onOpen(t.sessionId); } }}
      onPointerEnter={() => { clearTimeout(popTimer.current); popTimer.current = setTimeout(() => setPop(t.key), 400); }} onPointerLeave={() => { clearTimeout(popTimer.current); setPop(null); }}>
      {kids.length ? <button className="pl-tree-fold" aria-expanded={open} aria-label={tr(open ? 'agents.tree.collapse' : 'agents.tree.expand')} onClick={e => { e.stopPropagation(); toggle(t.key); }} onKeyDown={e => e.stopPropagation()}><FoldIcon open={open} size={13} /></button> : <span className="pl-tree-fold ph" />}
      {isRoot ? <span className="pl-tree-pi" title="PiLine">P</span> : <Avatar agent={{ name, avatarSeed: t.avatarSeed || t.name || t.sessionId, avatarColor: t.avatarColor }} size={16} />}
      <span className="n">{name}</span>
      {(() => { const sess = t.sessionId ? instBySession.get(String(t.sessionId)) : null; return sess?.sessionName ? <span className="pl-tree-sessn" title={sess.sessionName}>{sess.sessionName}</span> : null; })()}
      {t.tier && (t.tier === 'L1' || t.tier === 'L2') ? <span className={'pl-badge ' + (t.tier === 'L1' ? 'L1' : 'agent')}>{t.tier}</span> : null}
      <span className="s">{tr(TREE_STATE_LABEL[treeStateOf(t)])}</span>
      {pop === t.key ? <span className="pl-tree-pop" role="tooltip">
        <span className="k">{tr('agents.tree.popRole')}</span><span className="v">{t.agentRole || '—'}</span>
        <span className="k">{tr('agents.tree.popInstance')}</span><span className="v">{t.instanceId || '—'}</span>
        {t.depth === 1 ? <><span className="k">{tr('agents.tree.popTask')}</span><span className="v">{t.taskTitle || '—'}</span></> : null}
        {t.depth >= 2 ? <><span className="k">{tr('agents.tree.popNode')}</span><span className="v">{t.nodeName || '—'}</span></> : null}
        <span className="k">{tr('agents.tree.popLastActive')}</span><span className="v">{when || tr('agents.tree.noActivity')}</span></span> : null}</div>);
  };
  const renderTree = (node: any): React.ReactNode[] => [renderRow(node), ...(collapsed.has(node.key) ? [] : (node.children || [])).flatMap(renderTree)];

  return (<div className="pl-tree">
    {hideTitle ? null : <h4>{tr('agents.tree.title')}</h4>}
    <div className="pl-tree-filters">
      <div className="pl-seg pl-tree-seg" role="group" aria-label={tr('agents.tree.f.status')}>
        {([['all', 'agents.tree.f.all'], ['running', 'agents.tree.st.running'], ['idle', 'agents.tree.st.idle'], ['done', 'agents.tree.st.completed']] as const).map(([k, label]) => <button key={k} className={statusF === k ? 'on' : ''} aria-pressed={statusF === k} title={tr(label)} onClick={() => setStatusF(k)}>{tr(label)}<span className="pl-tree-cnt">{counts[k]}</span></button>)}</div>
      {tasks.size ? <select className="pl-select pl-tree-task" value={taskF} aria-label={tr('agents.tree.f.task')} title={taskF === 'all' ? tr('agents.tree.f.task') : (tasks.get(taskF) || '')} onChange={e => setTaskF(e.target.value)}>
        <option value="all">{tr('agents.tree.f.task')}</option>{[...tasks].map(([id, label]) => <option key={id} value={id} title={label}>{shortTaskLabel(label, id)}</option>)}</select> : null}
      <div className="pl-tree-filters-r">
        <button className="pl-button pl-icon-btn" onClick={expandAll} title={tr('agents.tree.expandAll')} aria-label={tr('agents.tree.expandAll')}><ChevronsIcon up={false} size={13} /></button>
        <button className="pl-button pl-icon-btn" onClick={collapseAll} title={tr('agents.tree.collapseAll')} aria-label={tr('agents.tree.collapseAll')}><ChevronsIcon up={true} size={13} /></button></div></div>
    {!items.length ? <div className="pl-tree-empty">{shown.length ? <><strong>{tr('agents.tree.f.empty')}</strong><span>{`${tr('agents.tree.f.status')}：${statusF === 'all' ? tr('agents.tree.f.all') : tr(TREE_STATE_LABEL[statusF] || 'agents.tree.f.all')}`}</span></> : <><strong>{tr(nested.length ? 'agents.tree.noAgents' : 'empty.tree')}</strong><span>{tr('empty.treeHint')}</span></>}</div>
      : items.map(root => <div className="pl-tree-group" key={root.key}>{renderTree(root)}</div>)}</div>);
}
