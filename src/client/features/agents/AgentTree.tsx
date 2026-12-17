import React, { useState, useEffect, useRef } from 'react';
import { tr, errText } from '../../i18n';
import { useOutsideClose } from '../../store/piline-store';
import { relativeTime } from '../../lib/format';
import { loadTreeUi, saveTreeUi } from '../../store/prefs';
import { postAction } from '../../store/api';
import { useAsyncAction } from '../../store/panel-context';
import { ArchiveIcon, ChevronsIcon, FunnelIcon, SortIcon, StatusIcon, UnarchiveIcon } from '../../components/Icons';
import { EscapeCatch } from '../../components/Modal';
import { Avatar } from '../../components/Avatar';
import { SESSION_STATUSES, SESSION_STATUS_LABEL } from '../../../shared/status';
import { chatTreeRoots, childCountOf, hasArchivedRows, isArchived, nodeNamesOf, nodeNamesText, normalizeTreeSort, readTreePrefs, scopedTreeGroups, soloAgentGroups, sortTreeRoots, TREE_SORTS, treeRowSubline, visibleTreeRoots } from './treeFilter';
import type { TaskScopeGroup, TreeSort, TreeTab, TreeTabPrefs } from './treeFilter';
import type { UiRow } from '../../lib/types';

/* 筛选 / 排序下拉按钮（2026-12-15 Geeson 定稿）：筛选条只留纯图标按钮，点击开合面板；外部 pointerdown 关、Esc 关；不挂遮罩（R7）。
   选中即关面板；按钮只显示图标，当前项在面板里高亮打 ✓，名称走 aria-label / title。宿主 React 类型里没有 useId，用模块级计数生成面板 id（aria-controls 用）。 */
let menuSeq = 0;
function TreeMenu({ label, icon, value, items, onPick, checkItems }: { label: string; icon: React.ReactNode; value: string; items: { key: string; text: string }[]; onPick: (key: string) => void; checkItems?: { text: string; checked: boolean; onToggle: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [panelId] = useState(() => 'pl-tree-menu-' + ++menuSeq);
  useOutsideClose(wrapRef, () => setOpen(false), { active: open, event: 'pointerdown', capture: true });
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
/* 树行文字用会话枚举：planned / running / idle / closed / failed（closed 显示「已完成」，failed 单列）。 */
const TREE_STATE_LABEL: Record<string, string> = SESSION_STATUS_LABEL;
/* 排序面板两项；「按标题」按根行显示的文字排（任务编号 + 标题），编号按数值比较；没有显示名时退回任务标题。 */
const SORT_LABEL: Record<TreeSort, string> = { recent: 'agents.tree.sort.recent', title: 'agents.tree.sort.title' };
const treeStateOf = (t: UiRow) => ((SESSION_STATUSES as readonly string[]).includes(t.state) ? t.state : (t.status === 'running' ? 'running' : 'idle'));
const treeSortPick = (n: UiRow) => ({ title: n.label || n.taskTitle, lastActive: n.lastActive });

export function AgentTree({ treeData, agents, instances, tasks, chats, scope, onOpen, hideTitle, sessionId, setToast }: UiRow) {
  void agents; /* 客户端守卫（agent-tree-sidebar）锁定此解构签名；任务状态改由 tasks 清单取（2026-12-15 定稿）。 */
  /* v0.4 M4：树直接读 agent_sessions 行——instances 以 sessionRowId（行 id）对齐取会话名。 */
  const instBySession = new Map<string, any>((instances || []).map((i: UiRow) => [String(i.id), i]));
  const ui0 = useRef<any>(null); if (ui0.current === null) ui0.current = loadTreeUi();
  /* 两个标签页：默认「任务会话」，记住上次停留的标签页（非法值回默认）；两页偏好各自记忆，旧单一值整体归任务会话页。 */
  const [tab, setTab] = useState<TreeTab>(() => readTreePrefs(ui0.current).tab);
  const [tabPrefs, setTabPrefs] = useState<Record<TreeTab, TreeTabPrefs>>(() => { const p = readTreePrefs(ui0.current); return { tasks: p.tasks, solo: p.solo }; });
  const tasksPrefs = tabPrefs.tasks, soloPrefs = tabPrefs.solo;
  const collapsedSet = new Set(tabPrefs[tab].collapsed);
  const [pop, setPop] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const { error: actionError, setError: setActionError, run } = useAsyncAction();
  const popTimer = useRef<any>(null);
  useEffect(() => { saveTreeUi({ tab, tasks: tabPrefs.tasks, solo: tabPrefs.solo }); }, [tab, tabPrefs]);
  useEffect(() => () => clearTimeout(popTimer.current), []);
  const patchTab = (patch: Partial<TreeTabPrefs>) => setTabPrefs(prev => ({ ...prev, [tab]: { ...prev[tab], ...patch } }));
  const toggle = (key: string) => setTabPrefs(prev => {
    const p = prev[tab], next = new Set(p.collapsed); next.has(key) ? next.delete(key) : next.add(key);
    return { ...prev, [tab]: { ...p, collapsed: [...next] } };
  });

  const nested = Array.isArray(treeData) ? treeData : [];
  /* 生效范围：所属任务在 state.tasks 里（已归档任务的会话不漏进来）且任务未收口；勾选后才加上已收口任务的会话。
     任务会话标签页的常态由任务列表 scope 驱动；未传 scope 时退回旧口径（兼容别处单独使用 AgentTree）。 */
  const taskById = new Map<string, any>((Array.isArray(tasks) ? tasks : []).map((t: UiRow) => [String(t?.id), t]));
  const scopeGroups: TaskScopeGroup[] | null = Array.isArray(scope) ? scope as TaskScopeGroup[] : null;
  const taskGroups = scopeGroups ? scopedTreeGroups(nested, scopeGroups, { showArchived: tasksPrefs.showArchived }) : [];
  const visibleTaskGroups = taskGroups.filter(g => g.roots.length > 0);
  const fallbackRoots = scopeGroups ? [] : sortTreeRoots(visibleTreeRoots(nested, { showClosed: tasksPrefs.showClosed, showArchived: tasksPrefs.showArchived, taskById }), tasksPrefs.sort, treeSortPick);
  const taskRootCount = scopeGroups ? visibleTaskGroups.reduce((n, g) => n + g.roots.length, 0) : fallbackRoots.length;
  const hiddenByArchiveTasks = !tasksPrefs.showArchived && (scopeGroups
    ? scopedTreeGroups(nested, scopeGroups, { showArchived: true }).reduce((n, g) => n + g.roots.length, 0) > 0 && taskRootCount === 0
    : hasArchivedRows(nested));
  /* v29 直接对话（Solo）：不进任务树数据，由 state.agentChats 补成独立根行；v0.5 M4 按 Agent 分组，不受任务列表筛选影响。 */
  const allChatRoots = chatTreeRoots(chats, SESSION_STATUSES);
  const soloGroups = soloAgentGroups(chats, SESSION_STATUSES, { showClosed: soloPrefs.showClosed, showArchived: soloPrefs.showArchived, sort: soloPrefs.sort });
  const soloCount = soloGroups.reduce((n, g) => n + childCountOf(g), 0);
  const hiddenChatsByArchive = !soloPrefs.showArchived && hasArchivedRows(allChatRoots);

  /* v30 归档 / 取消归档：调 Host 写动作（agent.session.archive / unarchive），成功后 postAction 把返回的完整 state 合并进缓存，树自动刷新。
     行号取 sessionRowId（agent_sessions.id）；失败在行内与 toast 提示，不留假成功。 */
  const toggleArchived = async (t: UiRow) => {
    const id = String(t.sessionRowId || '');
    if (!id || pendingId) return;
    setPendingId(id);
    const r = await run(() => postAction('workspace', isArchived(t) ? 'agent.session.unarchive' : 'agent.session.archive', { id }, sessionId));
    setPendingId(null);
    if (r && !r.ok) { const msg = errText(r.error, r.code); setActionError(msg); if (typeof setToast === 'function') setToast({ text: msg, kind: 'error' }); }
  };

  const shownRoots: UiRow[] = tab === 'tasks' ? (scopeGroups ? visibleTaskGroups.flatMap(g => g.roots as UiRow[]) : fallbackRoots as UiRow[]) : soloGroups as UiRow[];
  /* 全部折叠：所有带子节点的行（按当前标签页显示的树）一起收起；不提供「全部展开」。 */
  const collapseAll = () => {
    const keys = shownRoots.flatMap(n => ((n.children || []).length ? [String(n.key || n.sessionId)] : []));
    setTabPrefs(prev => ({ ...prev, [tab]: { ...prev[tab], collapsed: keys } }));
  };
  const renderRow = (t: UiRow) => {
    const short = String(t.sessionId || '').replace(/^session-/, '').slice(0, 8), kids = t.children || [], hasKids = kids.length > 0, open = !collapsedSet.has(String(t.key));
    const name = t.label || t.name || short || t.key, when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : '';
    const state = treeStateOf(t), stateWord = tr(TREE_STATE_LABEL[state]);
    const sess = t.sessionRowId ? instBySession.get(String(t.sessionRowId)) : null;
    const archived = isArchived(t), canArchive = Boolean(t.sessionRowId) && ['L1', 'L2', 'solo'].includes(String(t.role || (t.chat ? 'solo' : '')));
    const isGroup = Boolean(t.soloGroup), subline = treeRowSubline(t, when, tr);
    const avatarAgent = { name, avatarSeed: t.avatarSeed || t.name || t.sessionId || t.key, avatarColor: t.avatarColor };
    const toggleLabel = `${tr(open ? 'agents.tree.collapse' : 'agents.tree.expand')} ${name}`;
    const openRow = () => { if (isGroup) { toggle(String(t.key)); return; } if (onOpen && t.sessionId) onOpen(t.sessionId); };
    return (<div className="pl-tree-item" key={t.key}>
    <div className={'pl-tree-row' + (archived ? ' is-archived' : '') + (isGroup ? ' is-agent-group' : '')} role="button" tabIndex={0}
      {...(isGroup ? { 'aria-expanded': open } : {})} aria-label={isGroup ? toggleLabel : tr('agents.openChat', { name })}
      onClick={openRow} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openRow(); } }}
      onPointerEnter={() => { if (isGroup) return; clearTimeout(popTimer.current); popTimer.current = setTimeout(() => setPop(t.key), 400); }}
      onPointerLeave={() => { if (isGroup) return; clearTimeout(popTimer.current); setPop(null); }}>
      {hasKids ? (
        <button type="button" className="pl-tree-avatar-btn" aria-expanded={open} aria-label={toggleLabel} title={toggleLabel} onClick={e => { e.stopPropagation(); toggle(String(t.key)); }} onKeyDown={e => e.stopPropagation()}>
          <Avatar agent={avatarAgent} size={28} />
          <span className={'pl-tree-badge' + (open ? ' open' : '')} role="img" aria-label={open ? tr('agents.tree.badgeExpanded') : tr('agents.tree.badgeCount', { n: kids.length })}>
            {open ? <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg> : kids.length}
          </span>
        </button>
      ) : (
        <button type="button" className="pl-tree-avatar-btn" aria-label={tr('agents.openChat', { name })} title={tr('agents.openChat', { name })} onClick={e => { e.stopPropagation(); openRow(); }} onKeyDown={e => e.stopPropagation()}>
          <Avatar agent={avatarAgent} size={28} />
        </button>
      )}
      <div className="pl-tree-main">
        <div className="pl-tree-line1"><span className="n" title={name}>{name}</span>{sess?.sessionName ? <span className="pl-tree-sessn" title={sess.sessionName}>{sess.sessionName}</span> : null}</div>
        <div className="pl-tree-line2" title={subline}>{subline || '—'}</div>
      </div>
      {!isGroup ? (
        <div className="pl-tree-right">
          {canArchive ? <button type="button" className="pl-tree-arch" disabled={pendingId === String(t.sessionRowId)}
            aria-label={tr(archived ? 'agents.tree.unarchive' : 'agents.tree.archive')} title={tr(archived ? 'agents.tree.unarchive' : 'agents.tree.archive')}
            onClick={e => { e.stopPropagation(); void toggleArchived(t); }} onKeyDown={e => e.stopPropagation()}>{archived ? <UnarchiveIcon /> : <ArchiveIcon />}</button> : null}
          <div className="pl-tree-state" title={stateWord}><StatusIcon status={state} size={22} label={stateWord} /><span className="pl-tree-state-txt">{stateWord}</span></div>
        </div>
      ) : null}
    </div>
    {pop === t.key && !isGroup ? <span className="pl-tree-pop" role="tooltip">
        {archived ? <span className="pl-tree-pop-archived">{tr('agents.tree.archivedBadge')}</span> : null}
        <span className="k">{tr('agents.tree.f.status')}</span><span className="v">{stateWord}</span>
        {t.chat ? <><span className="k">{tr('agents.tree.popKind')}</span><span className="v">{tr('agents.tree.chatTag')}</span>
          <span className="k">{tr('agents.tree.popSession')}</span><span className="v">{name}</span>
          <span className="k">{tr('agents.tree.popAgent')}</span><span className="v">{t.agentName || '—'}</span></> : <>
          <span className="k">{tr('agents.tree.popRole')}</span><span className="v">{t.agentRole || '—'}</span>
          <span className="k">{tr('agents.tree.popInstance')}</span><span className="v">{t.sessionRowId || t.sessionIdRef || '—'}</span>
          {t.depth === 0 ? <><span className="k">{tr('agents.tree.popTask')}</span><span className="v">{t.taskTitle || '—'}</span></> : null}
          {t.depth >= 1 ? <><span className="k">{tr('agents.tree.popNode')}</span><span className="v">{nodeNamesText(nodeNamesOf(t), tr) || '—'}</span></> : null}</>}
        <span className="k">{tr('agents.tree.popLastActive')}</span><span className="v">{when || tr('agents.tree.noActivity')}</span></span> : null}</div>);
  };
  const renderTree = (node: UiRow): React.ReactNode[] => [renderRow(node), ...(collapsedSet.has(String(node.key)) ? [] : [<div className="pl-tree-kids" key={node.key + '-kids'}>{(node.children || []).flatMap(renderTree)}</div>])];
  const emptyBox = (titleKey: string, hintKey?: string) => <div className="pl-tree-empty"><strong>{tr(titleKey)}</strong>{hintKey ? <span>{tr(hintKey)}</span> : null}</div>;
  const renderRoots = (roots: UiRow[]) => roots.map(root => <div className="pl-tree-group" key={root.key}>{renderTree(root)}</div>);
  const renderSoloGroup = (group: UiRow) => (
    <div className="pl-tree-solo-group" key={group.key}>
      {renderRow(group)}
      <div className="pl-tree-wf-sep" role="separator" />
      {collapsedSet.has(String(group.key)) ? null : <div className="pl-tree-kids">{(group.children || []).flatMap(renderTree)}</div>}
    </div>
  );
  const tasksBody = () => {
    if (scopeGroups) {
      if (!scopeGroups.length) return emptyBox('agents.tree.scopeEmpty');
      if (!visibleTaskGroups.length) return hiddenByArchiveTasks ? emptyBox('agents.tree.archivedEmpty', 'agents.tree.archivedEmptyHint') : emptyBox('agents.tree.scopeEmpty');
      return visibleTaskGroups.map(g => (
        <div className="pl-tree-wf-group" key={g.graphId || g.graphName}>
          <div className="pl-tree-wf-head"><strong title={g.graphName}>{g.graphName}</strong><span className="pl-tree-wf-count">{tr('agents.tree.groupTasks', { n: g.taskCount })}</span></div>
          <div className="pl-tree-wf-sep" role="separator" />
          {renderRoots(g.roots as UiRow[])}
        </div>
      ));
    }
    if (!fallbackRoots.length) return hiddenByArchiveTasks ? emptyBox('agents.tree.archivedEmpty', 'agents.tree.archivedEmptyHint')
      : nested.length ? emptyBox('agents.tree.f.empty', 'agents.tree.f.emptyHint') : emptyBox('empty.tree', 'empty.treeHint');
    return renderRoots(fallbackRoots as UiRow[]);
  };
  const soloBody = () => {
    if (!soloGroups.length) {
      if (!allChatRoots.length) return emptyBox('empty.tree', 'empty.treeHint');
      if (hiddenChatsByArchive) return emptyBox('agents.tree.archivedEmpty', 'agents.tree.archivedEmptyHint');
      return emptyBox('agents.tree.f.empty', 'agents.tree.f.emptyHint');
    }
    return soloGroups.map(renderSoloGroup);
  };
  const filterBar = tab === 'tasks' ? (<>
      <TreeMenu label={tr('agents.tree.f.btn')} icon={<FunnelIcon />} value="" onPick={() => {}} items={[]}
        checkItems={[{ text: tr('agents.tree.f.showArchived'), checked: tasksPrefs.showArchived, onToggle: () => patchTab({ showArchived: !tasksPrefs.showArchived }) }]} />
      <button type="button" className="pl-button pl-icon-btn" title={tr('common.collapseAll')} aria-label={tr('common.collapseAll')} onClick={collapseAll}><ChevronsIcon up={true} size={13} /></button>
    </>) : (<>
      <TreeMenu label={tr('agents.tree.sort.btn')} icon={<SortIcon />} value={soloPrefs.sort} onPick={(k: string) => patchTab({ sort: normalizeTreeSort(k) })}
        items={TREE_SORTS.map(k => ({ key: k, text: tr(SORT_LABEL[k]) }))} />
      <TreeMenu label={tr('agents.tree.f.btn')} icon={<FunnelIcon />} value="" onPick={() => {}} items={[]}
        checkItems={[{ text: tr('agents.tree.f.showClosed'), checked: soloPrefs.showClosed, onToggle: () => patchTab({ showClosed: !soloPrefs.showClosed }) },
          { text: tr('agents.tree.f.showArchived'), checked: soloPrefs.showArchived, onToggle: () => patchTab({ showArchived: !soloPrefs.showArchived }) }]} />
      <button type="button" className="pl-button pl-icon-btn" title={tr('common.collapseAll')} aria-label={tr('common.collapseAll')} onClick={collapseAll}><ChevronsIcon up={true} size={13} /></button>
    </>);

  return (<div className="pl-tree">
    {hideTitle ? null : <h4>{tr('agents.tree.title')}</h4>}
    <div className="pl-tree-tabs" role="tablist" aria-label={tr('agents.tree.title')}>
      <button type="button" role="tab" aria-selected={tab === 'tasks'} className={'pl-tree-tab' + (tab === 'tasks' ? ' on' : '')} onClick={() => setTab('tasks')}>
        <span>{tr('agents.tree.tab.tasks')}</span><span className="pl-tree-tab-count">{taskRootCount}</span>
      </button>
      <button type="button" role="tab" aria-selected={tab === 'solo'} className={'pl-tree-tab' + (tab === 'solo' ? ' on' : '')} onClick={() => setTab('solo')}>
        <span>{tr('agents.tree.tab.solo')}</span><span className="pl-tree-tab-count">{soloCount}</span>
      </button>
    </div>
    <div className="pl-tree-filters">{filterBar}</div>
    {actionError ? <div className="pl-error pl-tree-error" role="alert">{actionError}</div> : null}
    {tab === 'tasks' ? tasksBody() : soloBody()}
  </div>);
}
