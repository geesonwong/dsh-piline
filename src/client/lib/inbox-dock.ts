/* T025 M4/M5：待决策区的纯逻辑（零依赖）——分类映射、计数、任务编号与筛选叠加。停靠栏外壳（高度钳制、偏好读写与展开/高度记忆）已随 C-15 去壳一并退役；卡片形状只认三个字段（kind / taskId / taskLabel），不 import React 与卡片组件，Host 与单测都能直接用。 */

/** 三个类别就是卡片已有的三个 kind：受阻 = 执行者做不下去；等待 = 等人裁决的人工环节；询问 = Agent 提的一组问题。 */
export type InboxCategory = 'blocked' | 'heavy' | 'light';
export type InboxKindFilter = 'all' | InboxCategory;
export const INBOX_CATEGORIES: readonly InboxCategory[] = ['blocked', 'heavy', 'light'];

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
