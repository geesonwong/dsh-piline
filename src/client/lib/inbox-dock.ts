/* 调整 23：待决策停靠栏的纯逻辑（零依赖）——分类映射、计数与折叠细栏文案、筛选叠加、高度钳制、偏好读写。
   卡片形状只认三个字段（kind / taskId / taskLabel），不 import React 与卡片组件，Host 与单测都能直接用。 */

/** 三个类别就是卡片已有的三个 kind：受阻 = 执行者做不下去；等待 = 等人裁决的人工环节；询问 = Agent 提的一组问题。 */
export type InboxCategory = 'blocked' | 'heavy' | 'light';
export type InboxKindFilter = 'all' | InboxCategory;
export const INBOX_CATEGORIES: readonly InboxCategory[] = ['blocked', 'heavy', 'light'];

/** 关键数值（px）。细栏高度、展开后的最小 / 默认高度、最大高度占面板高度的比例、键盘调高度的步长、窄视图断点。 */
/* 调整 24：细栏加粗到 36；筛选并成一行后最小高度重算 = 细栏 36 + 筛选行 30 + 卡片区上下内边距 20 + 两张卡（约 93 一张 + 8 间距）= 280；默认约露三张卡 = 372。 */
export const INBOX_DOCK = { barHeight: 36, minHeight: 280, defaultHeight: 372, maxHeightRatio: 0.6, keyStep: 16, narrowBelow: 520 } as const;
export const INBOX_DOCK_STORAGE_KEY = 'piline.inboxDock.ui.v1';

export interface InboxCardLike { kind?: unknown; taskId?: unknown; taskLabel?: unknown }
export interface InboxDockPrefs { open: boolean; height: number; kind: InboxKindFilter; taskId: string | null }
export interface InboxStorageLike { getItem(key: string): string | null; setItem(key: string, value: string): unknown }

/** 卡片类型字段取值 → 类别；不是三个已知取值之一就归不了类，返回 null（调用方如实处理，不猜）。 */
export function inboxCategoryOf(kind: unknown): InboxCategory | null {
  const k = String(kind ?? '');
  return (INBOX_CATEGORIES as readonly string[]).includes(k) ? (k as InboxCategory) : null;
}

export function inboxCounts<T extends InboxCardLike>(cards: readonly T[]): Record<InboxCategory, number> {
  const out: Record<InboxCategory, number> = { blocked: 0, heavy: 0, light: 0 };
  for (const c of cards) { const cat = inboxCategoryOf(c?.kind); if (cat) out[cat] += 1; }
  return out;
}

/** 折叠细栏的文案片段：「受阻 2」「等待 1」「询问 3」；为 0 的类别不出现。类别顺序固定为受阻 → 等待 → 询问。 */
export function inboxBarParts(counts: Record<InboxCategory, number>, label: (c: InboxCategory) => string): string[] {
  return INBOX_CATEGORIES.filter((c) => counts[c] > 0).map((c) => `${label(c)} ${counts[c]}`);
}

const displayIdOf = (card: InboxCardLike): string => String(card?.taskLabel ?? '').split(' ')[0] || '';
/** 编号排序：先按显示编号（T2 排在 T10 前），没有编号或编号相同的再按任务 id，保证顺序稳定。 */
export function inboxCompareTasks(a: { id: string; label: string }, b: { id: string; label: string }): number {
  const la = displayIdOf({ taskLabel: a.label }), lb = displayIdOf({ taskLabel: b.label });
  const byId = la.localeCompare(lb, 'en', { numeric: true, sensitivity: 'base' });
  return byId || a.id.localeCompare(b.id);
}

/** 当前这批卡片涉及的任务：id 去重、按编号排序，并带上该任务在卡片上的标签（首词即显示编号）。 */
export function inboxTasks<T extends InboxCardLike>(cards: readonly T[]): Array<{ id: string; label: string }> {
  const seen = new Map<string, string>();
  for (const c of cards) {
    const id = String(c?.taskId ?? ''); if (!id) continue;
    const label = String(c?.taskLabel ?? '');
    if (!seen.has(id) || displayIdOf({ taskLabel: label }) && !displayIdOf({ taskLabel: seen.get(id) || '' })) seen.set(id, label);
  }
  return [...seen.entries()].map(([id, label]) => ({ id, label })).sort(inboxCompareTasks);
}

/** 筛选叠加：先按类型，再按任务编号；taskId 为 null 或不在结果里都视为「全部」。 */
export function inboxFilterCards<T extends InboxCardLike>(cards: readonly T[], kind: InboxKindFilter, taskId: string | null): readonly T[] {
  const byKind: readonly T[] = kind === 'all' ? cards : cards.filter((c) => inboxCategoryOf(c?.kind) === kind);
  if (!taskId) return byKind;
  const out = byKind.filter((c) => String(c?.taskId ?? '') === taskId);
  return out.length ? out : byKind;
}

export function inboxMaxHeight(panelHeight: number): number {
  return Math.max(INBOX_DOCK.minHeight, Math.round(panelHeight * INBOX_DOCK.maxHeightRatio));
}
/** 把想要的高度钳在 [最小, 最大] 之间；面板高度未知（null 或非正数）时只保底最小值。面板比最小高度还矮时以面板高度为上限。 */
export function clampInboxDockHeight(height: unknown, panelHeight: number | null | undefined): number {
  const h = Math.round(Number(height));
  const want = Number.isFinite(h) && h > 0 ? h : INBOX_DOCK.defaultHeight;
  const lo = INBOX_DOCK.minHeight;
  if (panelHeight == null || !(Number(panelHeight) > 0)) return Math.max(lo, want);
  const hi = Math.min(inboxMaxHeight(panelHeight), Math.round(panelHeight));
  return Math.max(Math.min(lo, hi), Math.min(hi, want));
}

const isKindFilter = (v: unknown): v is InboxKindFilter => v === 'all' || inboxCategoryOf(v) != null;

/** 偏好归一：任何字段缺失或非法都回到默认值，高度只做数值保底（真正的上下限要在知道面板高度后才能算）。 */
export function normalizeInboxDockPrefs(raw: unknown): InboxDockPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as UiRowLike;
  const h = Number(r.height);
  const taskId = typeof r.taskId === 'string' && r.taskId ? r.taskId : null;
  return { open: r.open === true, height: Number.isFinite(h) && h > 0 ? Math.round(h) : INBOX_DOCK.defaultHeight, kind: isKindFilter(r.kind) ? r.kind : 'all', taskId };
}
interface UiRowLike { [k: string]: unknown }

function storageOf(storage?: InboxStorageLike | null): InboxStorageLike | null {
  if (storage) return storage;
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
export function readInboxDockPrefs(storage?: InboxStorageLike | null): InboxDockPrefs {
  try { const raw = storageOf(storage)?.getItem(INBOX_DOCK_STORAGE_KEY); return normalizeInboxDockPrefs(raw ? JSON.parse(raw) : null); } catch { return normalizeInboxDockPrefs(null); }
}
export function writeInboxDockPrefs(prefs: InboxDockPrefs, storage?: InboxStorageLike | null): void {
  try { storageOf(storage)?.setItem(INBOX_DOCK_STORAGE_KEY, JSON.stringify(normalizeInboxDockPrefs(prefs))); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
}

/** 偏好的内存正本：切换任务页再回来、以及拖动过程中，各处读同一份；组件经 useStoreSync 订阅。 */
export const inboxDockStore: { prefs: InboxDockPrefs; listeners: Set<() => void>; set(patch: Partial<InboxDockPrefs>, storage?: InboxStorageLike | null): void } = {
  prefs: readInboxDockPrefs(), listeners: new Set(),
  set(patch, storage) { this.prefs = normalizeInboxDockPrefs({ ...this.prefs, ...patch }); writeInboxDockPrefs(this.prefs, storage); for (const l of this.listeners) l(); },
};
