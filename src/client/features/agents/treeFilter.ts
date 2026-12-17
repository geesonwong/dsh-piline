// Agent 树的默认收口规则与筛选（纯逻辑、零依赖；AgentTree 与单测共用）。
import { isClosedTaskStatus, taskStatusOf } from '../../../shared/status.js';

/** 任意输入 → 合法勾选态；只有字面 true 算勾选（旧偏好没有这个字段 → false）。 */
export const normalizeTreeShowClosed = (v: unknown): boolean => v === true;
/** v30：树偏好 showArchived（旧偏好没有这个字段 → false）。 */
export const normalizeTreeShowArchived = (v: unknown): boolean => v === true;

/** v30 会话归档判定：Host 读侧带出的 archivedAt 非空即已归档（null / undefined = 未归档）。
 *  归档只是显示标记，不是状态——不读 status，不改 status。 */

export const isArchived = (node: any): boolean => node?.archivedAt != null;

/** 归档行剪枝（未勾选「显示已归档」时）：只隐藏已归档行；父行被隐藏时其子树随父行一起不显示。
 *  L1 根归档 → 整棵子树默认不显示；L2 子归档 → 只剪掉该子行（及其下级），父/兄弟不受影响。
 *  返回新数组/新节点（不改原树）；勾选 showArchived 时原样返回所有行，由各归档标记自行决定（此时全部可见）。 */

export function pruneArchivedRows<T>(nodes: readonly T[], showArchived: boolean): T[] {
  if (!Array.isArray(nodes)) return []; if (showArchived) return [...nodes];
  const out: T[] = [];
  for (const node of nodes) {
    if (isArchived(node)) continue; const kids = (node as any)?.children;
    if (Array.isArray(kids) && kids.length) {
      const kept = pruneArchivedRows(kids, false);
      if (kept.length !== kids.length || kept.some((k, i) => k !== kids[i])) { out.push({ ...(node as any), children: kept } as T); continue; }
    }
    out.push(node);
  }
  return out;
}

/** 树里是否存在任何归档行（含子行）；v30 空态文案用来区分「真的没有会话」与「只有已归档会话被收起」。 */
export const hasArchivedRows = (nodes: readonly any[]): boolean =>
  (Array.isArray(nodes) ? nodes : []).some((n: any) => isArchived(n) || (Array.isArray(n?.children) && hasArchivedRows(n.children)));

/** 根（任务的 L1 会话）所属任务是否已收口：优先用 state.tasks 里的任务状态（经 taskStatusOf，兼容旧 UI 名），
 *  任务表里没有时退回 Host 树数据自带的 taskClosed 标记。 */

export function rootTaskClosed(root: any, taskById: Map<string, any> | null | undefined): boolean {
  const t = taskById?.get(String(root?.taskId ?? '')); if (t) return isClosedTaskStatus(taskStatusOf(t));
  return root?.taskClosed === true;
}

/** 根是否在当前生效范围内：
 *  - 给了任务表时，所属任务不在表里的根一律隐藏（已归档任务的会话不随树数据漏进来）；
 *  - 已收口（已完成 / 已终止）任务的根默认隐藏，勾选「显示已完成任务的会话」后才显示；
 *  - 未收口（未开始 / 进行中 / 暂停中）任务的根始终显示。返回新数组，原数组不改。 */

export function visibleTreeRoots<T>(roots: readonly T[], opts: { showClosed: boolean; showArchived?: boolean; taskById?: Map<string, any> | null }): T[] {
  const byId = opts.taskById ?? null, showArchived = opts.showArchived === true;
  const kept = roots.filter((root: any) => {
    if (!showArchived && isArchived(root)) return false; if (byId && !byId.has(String(root?.taskId ?? ''))) return false;
    return !!opts.showClosed || !rootTaskClosed(root, byId); });
  return pruneArchivedRows(kept, showArchived);
}

/** 筛选项与根的匹配：「全部」不过滤；「已完成」= 会话 closed 或 failed（failed 的行仍显示「失败」词）；其余按会话状态相等。 */
export function matchesTreeState(state: unknown, filter: string): boolean {
  if (filter === 'all') return true; if (filter === 'closed') return state === 'closed' || state === 'failed';
  return String(state ?? '') === filter;
}

/** 一批根内所有行（含子会话）按会话状态计数；只给五个会话枚举建键。
 *  v30：计数随 showArchived 口径——默认不计被归档隐藏的行，勾选「显示已归档」后才计入。 */

export function countTreeStates(nodes: readonly any[], opts: { showArchived?: boolean } = {}): Record<string, number> {
  const counts: Record<string, number> = { planned: 0, running: 0, idle: 0, closed: 0, failed: 0 };
  const showArchived = opts.showArchived === true;
  for (const n of nodes) { if (!showArchived && isArchived(n)) continue; const s = String(n?.state ?? ''); if (s in counts) counts[s]++; }
  return counts;
}

/** 按会话状态剪枝一棵子树：命中或子树里有命中的行才保留（保留行的子节点只留命中的那一支）；都不命中返回 null。 */
export function pruneTree(node: any, pred: (n: any) => boolean): any {
  const kids = (node?.children || []).map((c: any) => pruneTree(c, pred)).filter(Boolean);
  return pred(node) || kids.length ? { ...node, children: kids } : null;
}

/* ===== 直接对话（solo）根行 =====
   直接对话会话没有任务，按设计不进任务树数据（agentTree），由前端按 state.agentChats 补成与任务根并列的独立根行。
   行名＝Agent 显示名；同一 Agent 的多次对话各占一行，靠行内的相对时间与状态区分。label 同时供「按标题」排序用。 */

export function chatTreeRoots(chats: readonly any[], statuses: readonly string[]): any[] {
  return (Array.isArray(chats) ? chats : []).filter((c: any) => c && c.sessionId).map((c: any) => {
    const name = String(c.agentName || c.displayName || c.sessionId), state = statuses.includes(String(c.status)) ? String(c.status) : 'idle';
    return {
      key: `chat-${String(c.id)}`, chat: true, sessionId: String(c.sessionId), sessionRowId: String(c.id), role: 'solo',
      name, label: name, agentRef: c.agentRef || null, agentName: name, avatarSeed: c.avatarSeed || name, avatarColor: c.avatarColor || null,
      state, status: state, lastActive: Number(c.lastActiveAt || c.spawnedAt || 0) || null, archivedAt: c.archivedAt ?? null,
      taskId: null, taskTitle: null, taskClosed: false, agentRole: null, children: [] as any[], depth: 0,
    }; });
}

/** 直接对话根的生效范围：closed / failed 算「已完成」，未勾「显示已完成任务的会话」时一并收起；
 *  v30：已归档的 solo 根在未勾「显示已归档」时隐藏。 */

export const visibleChatRoots = <T>(roots: readonly T[], opts: { showClosed: boolean; showArchived?: boolean }): T[] =>
  roots.filter((r: any) => (opts.showArchived === true || !isArchived(r)) && (!!opts.showClosed || !(r?.state === 'closed' || r?.state === 'failed')));

/* ===== 树标签页、任务列表范围联动与手风琴偏好 ===== */
export const TREE_TABS = ['tasks', 'solo'] as const;

export type TreeTab = (typeof TREE_TABS)[number];

/** 任意输入 → 合法标签页；缺省与非法值都回「任务会话」。 */
export const normalizeTreeTab = (v: unknown): TreeTab => (v === 'solo' ? 'solo' : 'tasks');

/** 从树偏好读取上次停留的标签页（非法值回默认）。 */
export const readTreeTab = (prefs: unknown): TreeTab =>
  normalizeTreeTab(prefs && typeof prefs === 'object' ? (prefs as Record<string, unknown>).tab : undefined);

/** 任务列表手风琴偏好：旧字段 tasks 是数组，取第一个作为当前展开的任务 id；其余情况视为全部折叠。 */
export const readOpenTaskId = (prefs: unknown): string | null => {
  const raw = prefs && typeof prefs === 'object' ? (prefs as Record<string, unknown>).tasks : undefined;
  if (!Array.isArray(raw)) return null;
  const first = raw[0];
  return typeof first === 'string' && first ? first : null;
};

/** 点击任务行：当前已展开它则折叠（允许全部折叠），否则只展开它。 */
export const toggleOpenTaskId = (current: string | null, id: unknown): string | null => {
  const key = String(id ?? '');
  return !key ? current : current === key ? null : key;
};

/** 任务列表上报给 Agent 树的可见范围（顺序即列表分组与组内任务顺序）。 */
export interface TaskScopeGroup { graphId: string; graphName: string; taskIds: string[] }

export interface ScopedTreeGroup<T> { graphId: string; graphName: string; taskIds: string[]; taskCount: number; roots: T[] }

/** 按 scope 过滤并分组任务根：只保留 scope 里任务的根，组的顺序与组内根的顺序完全跟随 scope；
 *  仍受「显示已归档」约束（未勾选时隐藏归档根并剪掉归档子行，勾选时全部保留）。
 *  scope 中重复的任务 id 只取一次；没有对应任务根的组返回空的 roots（由调用方决定是否显示标题）。 */
export function scopedTreeGroups<T extends { taskId?: unknown; archivedAt?: unknown }>(
  roots: readonly T[], scope: readonly TaskScopeGroup[], opts: { showArchived?: boolean } = {},
): ScopedTreeGroup<T>[] {
  const byTask = new Map<string, T[]>();
  for (const r of Array.isArray(roots) ? roots : []) {
    const id = String(r?.taskId ?? '');
    if (!id) continue;
    const list = byTask.get(id); if (list) list.push(r); else byTask.set(id, [r]);
  }
  const showArchived = opts.showArchived === true, seen = new Set<string>();
  const groups: ScopedTreeGroup<T>[] = [];
  for (const g of Array.isArray(scope) ? scope : []) {
    const ids: string[] = [];
    for (const raw of Array.isArray(g?.taskIds) ? g.taskIds : []) {
      const id = String(raw); if (!id || seen.has(id)) continue;
      seen.add(id); ids.push(id);
    }
    const picked: T[] = [];
    for (const id of ids) for (const r of byTask.get(id) || []) picked.push(r);
    groups.push({
      graphId: String(g?.graphId ?? ''), graphName: String(g?.graphName ?? ''),
      taskIds: ids, taskCount: ids.length, roots: pruneArchivedRows(picked, showArchived),
    });
  }
  return groups;
}

/** 任务会话标签页数量：当前 scope 范围内且满足「显示已归档」约束的任务根数。 */
export const countTaskTabRoots = <T extends { taskId?: unknown; archivedAt?: unknown }>(
  roots: readonly T[], scope: readonly TaskScopeGroup[], opts: { showArchived?: boolean } = {},
): number => scopedTreeGroups(roots, scope, opts).reduce((n, g) => n + g.roots.length, 0);

/** Solo 标签页数量：满足「显示已归档」与「显示已结束的对话」约束的对话根数。 */
export const countSoloTabRoots = (chatRoots: readonly unknown[], opts: { showClosed: boolean; showArchived?: boolean }): number =>
  visibleChatRoots(chatRoots, opts).length;

/* ===== Root sorting (formerly treeSort.ts) ===== */
export const TREE_SORTS = ['recent', 'title'] as const;

export type TreeSort = (typeof TREE_SORTS)[number];
/** 任意输入 → 合法排序；缺省与非法值都回「按最近活跃」。 */
export const normalizeTreeSort = (v: unknown): TreeSort => (v === 'title' ? 'title' : 'recent');

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
// 固定用中文排序规则（拼音），不随运行机器的语言设置变化；中文标题按拼音排在拉丁字母开头的标题之前。
const collate = new Intl.Collator('zh-Hans-CN', { numeric: true, sensitivity: 'base' });

/** 返回新数组，原数组不改；两种排序里「没有该信息」的根都排在最后，信息相同的根保持原有先后。 */
export function sortTreeRoots<T>(roots: readonly T[], sort: TreeSort, pick: (root: T) => { title?: unknown; lastActive?: unknown }): T[] {
  const list = roots.map((node, i) => ({ node, i }));
  if (sort === 'title') {
    list.sort((a, b) => {
      const ta = String(pick(a.node).title ?? '').trim(), tb = String(pick(b.node).title ?? '').trim();
      if (!ta || !tb) return ta === tb ? a.i - b.i : ta ? -1 : 1;   // 没有任务标题的排最后
      return collate.compare(ta, tb) || a.i - b.i; });
  } else {
    list.sort((a, b) => {
      const la = num(pick(a.node).lastActive), lb = num(pick(b.node).lastActive);
      if (!la || !lb) return la === lb ? a.i - b.i : la ? -1 : 1;   // 没有活跃时间的排最后
      return lb - la || a.i - b.i; });
  }
  return list.map(x => x.node);
}

/* ===== v0.5 里程碑 4：按页偏好、Solo 按 Agent 分组、双行条目的第二行文案 ===== */

/** 一个标签页各自记住的偏好：显示已归档、显示已结束的对话、折叠集合、排序。 */
export interface TreeTabPrefs {
  showArchived: boolean;
  showClosed: boolean;
  collapsed: string[];
  sort: TreeSort;
}

export interface TreeUiPrefs {
  tab: TreeTab;
  tasks: TreeTabPrefs;
  solo: TreeTabPrefs;
}

export const DEFAULT_TREE_TAB_PREFS: TreeTabPrefs = { showArchived: false, showClosed: false, collapsed: [], sort: 'recent' };

export const normalizeTreeCollapsed = (v: unknown): string[] => {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>(), out: string[] = [];
  for (const raw of v) { if (typeof raw !== 'string' || !raw || seen.has(raw)) continue; seen.add(raw); out.push(raw); }
  return out;
};

const readTabSection = (raw: unknown): TreeTabPrefs | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  return {
    showArchived: normalizeTreeShowArchived(o.showArchived), showClosed: normalizeTreeShowClosed(o.showClosed),
    collapsed: normalizeTreeCollapsed(o.collapsed), sort: normalizeTreeSort(o.sort),
  };
};

/** 读取某一页的偏好：新格式读页内对象；「任务会话」回退旧单一值（整体迁移）；「Solo」未写过时用默认值。 */
export function readTreeTabPrefs(prefs: unknown, tab: TreeTab): TreeTabPrefs {
  const root = prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? prefs as Record<string, unknown> : {};
  const scoped = readTabSection(root[tab]);
  if (scoped) return scoped;
  if (tab === 'tasks') { const legacy = readTabSection(root); if (legacy) return legacy; }
  return { ...DEFAULT_TREE_TAB_PREFS, collapsed: [] };
}

/** 读取整棵树界面偏好：标签页 + 两页各自的偏好。 */
export function readTreePrefs(prefs: unknown): TreeUiPrefs {
  return { tab: readTreeTab(prefs), tasks: readTreeTabPrefs(prefs, 'tasks'), solo: readTreeTabPrefs(prefs, 'solo') };
}

/** 第二行文案用的翻译函数签名（Unit 测试可传假翻译器，保持 treeFilter 零依赖）。 */
export type TreeTextFn = (key: string, vars?: Record<string, string | number>) => string;

/** 直接下级数量（头像角标与 Agent 父行「n 个对话」同口径）。 */
export const childCountOf = (row: unknown): number => {
  const kids = (row as { children?: unknown } | null | undefined)?.children;
  return Array.isArray(kids) ? kids.length : 0;
};

/** 会话负责的环节名列表：优先 nodeNames，旧数据退回单个 nodeName。 */
export const nodeNamesOf = (row: unknown): string[] => {
  const r = row as { nodeNames?: unknown; nodeName?: unknown } | null | undefined;
  const raw = Array.isArray(r?.nodeNames) ? r.nodeNames : (r?.nodeName ? [r.nodeName] : []);
  return raw.map(x => String(x ?? '').trim()).filter(Boolean);
};

/** 环节名拼接：1 个原样；2 个用顿号连接；超过 2 个写成「a、b 等 n 个」。 */
export function nodeNamesText(names: readonly string[], t: TreeTextFn): string {
  const clean = names.map(x => String(x ?? '').trim()).filter(Boolean);
  if (!clean.length) return '';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return t('agents.tree.nodePair', { a: clean[0], b: clean[1] });
  return t('agents.tree.moreNodes', { a: clean[0], b: clean[1], n: clean.length });
}

/** 双行条目第二行：负责人 = 编号 · 标题 · 时间；执行者 = 环节名 · 时间；Solo 子行 = 对话 · 时间；Agent 父行 = n 个对话。 */
export function treeRowSubline(row: unknown, when: string, t: TreeTextFn): string {
  const r = row as Record<string, unknown> | null | undefined;
  if (!r) return '';
  if (r.soloGroup) return t('agents.tree.chatCount', { n: childCountOf(r) });
  const time = when || t('agents.tree.noActivity');
  if (r.chat) return `${t('agents.tree.chatTag')} · ${time}`;
  const parts: string[] = [];
  if (Number(r.depth || 0) === 0) {
    if (r.taskDisplayId) parts.push(String(r.taskDisplayId));
    if (r.taskTitle) parts.push(String(r.taskTitle));
  } else {
    const names = nodeNamesOf(r);
    if (names.length) parts.push(nodeNamesText(names, t));
  }
  parts.push(time);
  return parts.join(' · ');
}

/** Solo 按 Agent 分组：先按当前页筛选，再把同一 Agent 的对话挂到父行下；父行与子行都按当前排序规则排。 */
export function soloAgentGroups(chats: readonly any[], statuses: readonly string[], opts: { showClosed?: boolean; showArchived?: boolean; sort?: TreeSort } = {}): any[] {
  const sort = opts.sort || 'recent';
  const visible = visibleChatRoots(chatTreeRoots(chats, statuses), { showClosed: opts.showClosed === true, showArchived: opts.showArchived === true });
  const buckets = new Map<string, { key: string; name: string; ref: string | null; seed: unknown; color: unknown; chats: any[]; last: number }>();
  for (const chat of visible) {
    const ref = String(chat?.agentRef || ''); const name = String(chat?.agentName || chat?.name || '');
    const gk = ref || name || String(chat?.key || 'agent');
    let g = buckets.get(gk);
    if (!g) { g = { key: `agent-${gk}`, name, ref: ref || null, seed: chat?.avatarSeed, color: chat?.avatarColor, chats: [], last: 0 }; buckets.set(gk, g); }
    if (!g.seed && chat?.avatarSeed) g.seed = chat.avatarSeed;
    if (!g.color && chat?.avatarColor) g.color = chat.avatarColor;
    g.chats.push(chat); g.last = Math.max(g.last, Number(chat?.lastActive) || 0);
  }
  const groups = [...buckets.values()].map(g => {
    const children = sortTreeRoots(g.chats, sort, c => ({ title: c.label || c.name || c.agentName, lastActive: c.lastActive })).map(c => ({ ...c, depth: 1 }));
    return {
      key: g.key, soloGroup: true, agentGroup: true, chat: false, agentRef: g.ref, ref: g.ref,
      name: g.name, label: g.name, agentName: g.name, avatarSeed: g.seed || g.name, avatarColor: g.color || null,
      state: null, status: null, lastActive: g.last || null, archivedAt: null,
      taskId: null, taskTitle: null, taskClosed: false, agentRole: null,
      children, depth: 0,
    };
  });
  return sortTreeRoots(groups, sort, g => ({ title: g.label || g.name, lastActive: g.lastActive }));
}
