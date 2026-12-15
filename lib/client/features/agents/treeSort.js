const TREE_SORTS = ["recent", "title"];
const normalizeTreeSort = (v) => v === "title" ? "title" : "recent";
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const collate = new Intl.Collator("zh-Hans-CN", { numeric: true, sensitivity: "base" });
function sortTreeRoots(roots, sort, pick) {
  const list = roots.map((node, i) => ({ node, i }));
  if (sort === "title") {
    list.sort((a, b) => {
      const ta = String(pick(a.node).title ?? "").trim(), tb = String(pick(b.node).title ?? "").trim();
      if (!ta || !tb) return ta === tb ? a.i - b.i : ta ? -1 : 1;
      return collate.compare(ta, tb) || a.i - b.i;
    });
  } else {
    list.sort((a, b) => {
      const la = num(pick(a.node).lastActive), lb = num(pick(b.node).lastActive);
      if (!la || !lb) return la === lb ? a.i - b.i : la ? -1 : 1;
      return lb - la || a.i - b.i;
    });
  }
  return list.map((x) => x.node);
}
export {
  TREE_SORTS,
  normalizeTreeSort,
  sortTreeRoots
};
