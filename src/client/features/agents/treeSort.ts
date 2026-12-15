// Agent 树根节点排序（纯逻辑、零依赖；AgentTree 与单测共用）。只排根（各任务的 L1 负责人会话），根内子节点顺序不动。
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
      return collate.compare(ta, tb) || a.i - b.i;
    });
  } else {
    list.sort((a, b) => {
      const la = num(pick(a.node).lastActive), lb = num(pick(b.node).lastActive);
      if (!la || !lb) return la === lb ? a.i - b.i : la ? -1 : 1;   // 没有活跃时间的排最后
      return lb - la || a.i - b.i;
    });
  }
  return list.map(x => x.node);
}
