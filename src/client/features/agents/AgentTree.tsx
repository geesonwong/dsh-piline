import React, { useState, useEffect, useRef } from 'react';
import { tr, errText } from '../../i18n';
import { relativeTime } from '../../lib/format';
import { loadTreeUi, saveTreeUi } from '../../store/prefs';
import { postAction } from '../../store/api';
import { ArchiveIcon, ChevronsIcon, DotIcon, FoldIcon, FunnelIcon, SortIcon, StatusIcon, UnarchiveIcon } from '../../components/Icons';
import { EscapeCatch } from '../../components/Modal';
import { Avatar } from '../../components/Avatar';
import { SESSION_STATUSES, SESSION_STATUS_LABEL, TREE_FILTER_STATES } from '../../../shared/status';
import { TREE_SORTS, normalizeTreeSort, sortTreeRoots } from './treeSort';
import type { TreeSort } from './treeSort';
import { chatTreeRoots, countTreeStates, hasArchivedRows, isArchived, matchesTreeState, normalizeTreeShowArchived, normalizeTreeShowClosed, pruneTree, visibleChatRoots, visibleTreeRoots } from './treeFilter';

/* 筛选 / 排序下拉按钮（2026-12-15 Geeson 定稿）：筛选条只留两个纯图标按钮（先筛选、后排序），点击开合面板；外部 pointerdown 关、Esc 关；不挂遮罩（R7）。
   选中即关面板；按钮只显示图标，当前项在面板里高亮打 ✓，名称走 aria-label / title。宿主 React 类型里没有 useId，用模块级计数生成面板 id（aria-controls 用）。 */
let menuSeq = 0;
function TreeMenu({ label, icon, value, items, onPick, checkItems }: { label: string; icon: React.ReactNode; value: string; items: { key: string; text: string }[]; onPick: (key: string) => void; checkItems?: { text: string; checked: boolean; onToggle: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [panelId] = useState(() => 'pl-tree-menu-' + ++menuSeq);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open]);
  return (<div className="pl-tree-dd" ref={wrapRef}>
    <button type="button" className={'pl-button pl-icon-btn pl-tree-dd-btn' + (open ? ' open' : '')} aria-haspopup="true" aria-expanded={open} aria-controls={panelId} aria-label={label} title={label} onClick={() => setOpen(v => !v)}>{icon}</button>
    {open ? <div className="pl-tree-dd-pop" id={panelId} role="listbox" aria-label={label}>
      {items.map(it => <button key={it.key} type="button" role="option" aria-selected={it.key === value} className={'pl-tree-dd-opt' + (it.key === value ? ' on' : '')} onClick={() => { onPick(it.key); setOpen(false); }}><span className="txt">{it.text}</span><span className="chk" /></button>)}
      {(checkItems || []).map(c => <button key={c.text} type="button" role="checkbox" aria-checked={c.checked} className={'pl-tree-dd-opt pl-tree-dd-check' + (c.checked ? ' on' : '')} onClick={() => c.onToggle()}><span className="txt">{c.text}</span><span className="chk" /></button>)}
    </div> : null}
    {open ? <EscapeCatch onEscape={() => setOpen(false)} /> : null}
  </div>);
}

/* 行里不再渲染 L1 / L2 层级徽标（2026-12-15）；层级与角色只在悬停卡片里看。 */
/* 树行文字用会话枚举：planned / running / idle / closed / failed（closed 显示「已完成」，failed 单列）；筛选条三项「全部 / 运行中 / 已完成」+ 一个勾选项。 */
const TREE_STATE_LABEL: Record<string, string> = SESSION_STATUS_LABEL;
/* 排序面板两项；筛选面板三项（全部 / 运行中 / 已完成），顺序即面板顺序；「已完成」筛选项的键 = 会话枚举 closed（含 failed）。 */
const SORT_LABEL: Record<TreeSort, string> = { recent: 'agents.tree.sort.recent', title: 'agents.tree.sort.title' };
const FILTER_KEYS = ['all', ...TREE_FILTER_STATES] as const;
const FILTER_LABEL: Record<string, string> = { all: 'agents.tree.f.all', ...Object.fromEntries(TREE_FILTER_STATES.map(s => [s, TREE_STATE_LABEL[s]])) };
const treeStateOf = (t: any) => ((SESSION_STATUSES as readonly string[]).includes(t.state) ? t.state : (t.status === 'running' ? 'running' : 'idle'));
/* 偏好迁移：旧偏好里存的其它筛选值（planned / idle / done …）读入时归到「全部」；排序缺省「按最近活跃」。 */
const bootStatusF = (raw: unknown): string => (raw === 'running' || raw === 'closed' ? raw : 'all');
/* 「按标题」按根行显示的文字排（任务编号 + 标题，如「011-待决策卡片样式预览」），编号按数值比较；没有显示名时退回任务标题。 */
const treeSortPick = (n: any) => ({ title: n.label || n.taskTitle, lastActive: n.lastActive });
const flatOf = (list: any[], acc: any[] = []) => { for (const n of list) { acc.push(n); flatOf(n.children || [], acc); } return acc; };

export function AgentTree({ treeData, agents, instances, tasks, chats, onOpen, hideTitle, sessionId, setToast }: any) {
  void agents; /* 客户端守卫（agent-tree-sidebar）锁定此解构签名；任务状态改由 tasks 清单取（2026-12-15 定稿）。 */
  /* v0.4 M4：树直接读 agent_sessions 行——instances 以 sessionRowId（行 id）对齐取会话名。 */
  const instBySession = new Map<string, any>((instances || []).map((i: any) => [String(i.id), i]));
  const ui0 = useRef<any>(null); if (ui0.current === null) ui0.current = loadTreeUi();
  /* 旧偏好里的 task 字段（任务下拉）已废弃：读入时直接忽略，不再写回。 */
  const [statusF, setStatusF] = useState(bootStatusF(ui0.current.status));
  /* 勾选项「显示已完成任务的会话」：默认不勾；已收口（已完成 / 已终止）任务的会话默认不显示。 */
  const [showClosed, setShowClosed] = useState(() => normalizeTreeShowClosed(ui0.current.showClosed));
  /* v30 勾选项「显示已归档」：默认不勾（旧偏好没有该字段 → false），记入树偏好 showArchived。 */
  const [showArchived, setShowArchived] = useState(() => normalizeTreeShowArchived(ui0.current.showArchived));
  const [sort, setSort] = useState<TreeSort>(() => normalizeTreeSort(ui0.current.sort));
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(Array.isArray(ui0.current.collapsed) ? ui0.current.collapsed : [])), [pop, setPop] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null), [actionError, setActionError] = useState<string | null>(null);
  const popTimer = useRef<any>(null), bootRef = useRef(false);
  useEffect(() => { saveTreeUi({ status: statusF, sort, collapsed: [...collapsed], showClosed, showArchived }); }, [statusF, sort, collapsed, showClosed, showArchived]);
  useEffect(() => () => clearTimeout(popTimer.current), []);

  const nested = Array.isArray(treeData) ? treeData : [];
  /* v0.4 M4：根就是各任务的 L1 负责人会话（可能暂无 L2 子会话），不再过滤空子树的根。 */
  /* 生效范围：所属任务在 state.tasks 里（已归档任务的会话不漏进来）且任务未收口；勾选后才加上已收口任务的会话。 */
  const taskById = new Map<string, any>((Array.isArray(tasks) ? tasks : []).map((t: any) => [String(t?.id), t]));
  /* v30 会话归档只是显示标记：archived 且未勾 showArchived → 不显示（含 L1 根整棵子树与归档的 L2 子行）；L1 根归档隐藏整棵子树。 */
  const scoped = visibleTreeRoots(nested, { showClosed, showArchived, taskById });
  /* v29 直接对话：solo 会话按设计不进任务树数据（agentTree），这里按 state.agentChats 补成与任务根并列的独立根行。
     两类根吃同一套筛选与排序：直接对话的「已完成」= 会话 closed / failed，未勾「显示已完成」时一并收起；v30 同步按 showArchived 收起已归档对话。 */
  const allChatRoots = chatTreeRoots(chats, SESSION_STATUSES);
  const chatScoped = visibleChatRoots(allChatRoots, { showClosed, showArchived });
  /* 计数按当前生效范围算（含子会话）：「全部」= 范围内行数，「已完成」= closed + failed；v30 不含被归档隐藏的行（除非勾了显示已归档）。 */
  const shown = flatOf([...scoped, ...chatScoped]), stateCounts = countTreeStates(shown, { showArchived });
  const counts: Record<string, number> = { ...stateCounts, all: shown.length, closed: stateCounts.closed + stateCounts.failed };
  const hiddenByArchive = !showArchived && (hasArchivedRows(nested) || hasArchivedRows(allChatRoots));
  /* 只排根（任务的 L1 负责人会话 ＋ 直接对话会话），根内子节点顺序不变；筛选按会话状态剪枝。
     「按标题」时直接对话按其显示名参与同一套拼音排序（它有 label、没有任务编号）；「按最近活跃」按其最后活跃时间。 */
  let items = sortTreeRoots([...scoped, ...chatScoped], sort, treeSortPick);
  if (statusF !== 'all') items = items.map(n => pruneTree(n, x => matchesTreeState(treeStateOf(x), statusF))).filter(Boolean);
  useEffect(() => { if (!bootRef.current && shown.length) { bootRef.current = true; if (!items.length) setStatusF('all'); } }, [shown.length, items.length]);

  /* v30 归档 / 取消归档：调 Host 写动作（agent.session.archive / unarchive），成功后 postAction 把返回的完整 state 合并进缓存，树自动刷新。
     行号取 sessionRowId（agent_sessions.id）；失败在行内与 toast 提示，不留假成功。 */
  const toggleArchived = async (t: any) => {
    const id = String(t.sessionRowId || '');
    if (!id || pendingId) return;
    setPendingId(id); setActionError(null);
    const r = await postAction('workspace', isArchived(t) ? 'agent.session.unarchive' : 'agent.session.archive', { id }, sessionId);
    setPendingId(null);
    if (!r.ok) { const msg = errText(r.error, r.code); setActionError(msg); if (typeof setToast === 'function') setToast({ text: msg, kind: 'error' }); }
  };

  /* 全部折叠：所有带子节点的行（按当前显示的树）一起收起；不提供「全部展开」。 */
  const collapseAll = () => setCollapsed(new Set(items.flatMap(n => (n.children || []).length ? [String(n.key || n.sessionId)] : [])));
  const toggle = (key: string) => setCollapsed(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
  const renderRow = (t: any) => {
    const short = String(t.sessionId || '').replace(/^session-/, '').slice(0, 8), isRoot = !t.depth, kids = t.children || [], open = !collapsed.has(t.key);
    const name = t.label || t.name || short || t.key, when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : '';
    const state = treeStateOf(t), stateWord = tr(TREE_STATE_LABEL[state]);
    const sess = t.sessionRowId ? instBySession.get(String(t.sessionRowId)) : null;
    const archived = isArchived(t), canArchive = Boolean(t.sessionRowId) && ['L1', 'L2', 'solo'].includes(String(t.role || (t.chat ? 'solo' : '')));
    return (<div className="pl-tree-item" key={t.key}>
    <div className={'pl-tree-row' + (archived ? ' is-archived' : '')} role="button" tabIndex={0} style={{ paddingLeft: (isRoot ? 2 : 2 + t.depth * 16) + 'px' }} aria-label={tr('agents.openChat', { name })}
      onClick={() => onOpen && t.sessionId && onOpen(t.sessionId)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen && t.sessionId && onOpen(t.sessionId); } }}
      onPointerEnter={() => { clearTimeout(popTimer.current); popTimer.current = setTimeout(() => setPop(t.key), 400); }} onPointerLeave={() => { clearTimeout(popTimer.current); setPop(null); }}>
      <span className="pl-tree-sym">{t.chat ? <DotIcon size={6} className="pl-tree-dot" /> : kids.length ?
        <button type="button" className="pl-tree-fold" aria-expanded={open} aria-label={tr(open ? 'agents.tree.collapse' : 'agents.tree.expand')} onClick={e => { e.stopPropagation(); toggle(t.key); }} onKeyDown={e => e.stopPropagation()}><FoldIcon open={open} size={13} /></button>
        : isRoot ? <span className="pl-tree-fold leaf" aria-hidden="true"><FoldIcon size={13} /></span> : null}</span>
      <Avatar agent={{ name, avatarSeed: t.avatarSeed || t.name || t.sessionId || t.key, avatarColor: t.avatarColor }} size={16} />
      <span className="n" title={name}>{name}</span>
      {sess?.sessionName ? <span className="pl-tree-sessn" title={sess.sessionName}>{sess.sessionName}</span> : null}
      <span className="s" title={stateWord}><StatusIcon status={state} size={14} label={stateWord} /></span>
      {canArchive ? <button type="button" className="pl-tree-arch" disabled={pendingId === String(t.sessionRowId)}
        aria-label={tr(archived ? 'agents.tree.unarchive' : 'agents.tree.archive')} title={tr(archived ? 'agents.tree.unarchive' : 'agents.tree.archive')}
        onClick={e => { e.stopPropagation(); void toggleArchived(t); }} onKeyDown={e => e.stopPropagation()}>{archived ? <UnarchiveIcon /> : <ArchiveIcon />}</button> : null}
    </div>
    {pop === t.key ? <span className="pl-tree-pop" role="tooltip">
        {archived ? <span className="pl-tree-pop-archived">{tr('agents.tree.archivedBadge')}</span> : null}
        <span className="k">{tr('agents.tree.f.status')}</span><span className="v">{stateWord}</span>
        {t.chat ? <><span className="k">{tr('agents.tree.popKind')}</span><span className="v">{tr('agents.tree.chatTag')}</span>
          <span className="k">{tr('agents.tree.popSession')}</span><span className="v">{name}</span>
          <span className="k">{tr('agents.tree.popAgent')}</span><span className="v">{t.agentName || '—'}</span></> : <>
          <span className="k">{tr('agents.tree.popRole')}</span><span className="v">{t.agentRole || '—'}</span>
          <span className="k">{tr('agents.tree.popInstance')}</span><span className="v">{t.sessionRowId || t.sessionIdRef || '—'}</span>
          {t.depth === 0 ? <><span className="k">{tr('agents.tree.popTask')}</span><span className="v">{t.taskTitle || '—'}</span></> : null}
          {t.depth >= 1 ? <><span className="k">{tr('agents.tree.popNode')}</span><span className="v">{t.nodeName || '—'}</span></> : null}</>}
        <span className="k">{tr('agents.tree.popLastActive')}</span><span className="v">{when || tr('agents.tree.noActivity')}</span></span> : null}</div>);
  };
  const renderTree = (node: any): React.ReactNode[] => [renderRow(node), ...(collapsed.has(node.key) ? [] : (node.children || [])).flatMap(renderTree)];

  return (<div className="pl-tree">
    {hideTitle ? null : <h4>{tr('agents.tree.title')}</h4>}
    <div className="pl-tree-filters">
      <TreeMenu label={`${tr('agents.tree.f.btn')} · ${tr(FILTER_LABEL[statusF])} (${counts[statusF] || 0})`} icon={<FunnelIcon />} value={statusF} onPick={setStatusF}
        items={FILTER_KEYS.map(k => ({ key: k, text: `${tr(FILTER_LABEL[k])} (${counts[k] || 0})` }))}
        checkItems={[{ text: tr('agents.tree.f.showClosed'), checked: showClosed, onToggle: () => setShowClosed(v => !v) },
          { text: tr('agents.tree.f.showArchived'), checked: showArchived, onToggle: () => setShowArchived(v => !v) }]} />
      <TreeMenu label={tr('agents.tree.sort.btn')} icon={<SortIcon />} value={sort} onPick={(k: string) => setSort(normalizeTreeSort(k))}
        items={TREE_SORTS.map(k => ({ key: k, text: tr(SORT_LABEL[k]) }))} />
      <button type="button" className="pl-button pl-icon-btn" title={tr('common.collapseAll')} aria-label={tr('common.collapseAll')} onClick={collapseAll}><ChevronsIcon up={true} size={13} /></button></div>
    {actionError ? <div className="pl-error pl-tree-error" role="alert">{actionError}</div> : null}
    {!items.length ? <div className="pl-tree-empty">{shown.length ? <><strong>{tr('agents.tree.f.empty')}</strong><span>{`${tr('agents.tree.f.status')}：${statusF === 'all' ? tr('agents.tree.f.all') : tr(TREE_STATE_LABEL[statusF] || 'agents.tree.f.all')}`}</span></> : hiddenByArchive ? <><strong>{tr('agents.tree.archivedEmpty')}</strong><span>{tr('agents.tree.archivedEmptyHint')}</span></> : <><strong>{tr(nested.length || chatScoped.length ? 'agents.tree.noAgents' : 'empty.tree')}</strong><span>{tr('empty.treeHint')}</span></>}</div>
      : items.map(root => <div className="pl-tree-group" key={root.key}>{renderTree(root)}</div>)}</div>);
}
