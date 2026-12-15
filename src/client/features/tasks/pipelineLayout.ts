/* 任务页「流水线视图」纯逻辑：列拓扑顺序 / 可选环节 / 任务落列 / 列内排序。
   经 scripts/build.mjs 单独产出到 lib/client/features/tasks/pipelineLayout.js，供 tests/unit 引用。 */
type Row = Record<string, any>;
interface PipelineColumn { key: string; name: string; optional: boolean; rework: boolean; index: number }
type PipelineRank = { attention: boolean; active: boolean; updatedAt: number; order: number };

export const PIPELINE_OTHER = '__other__';
const UNGROUPED = 'ungrouped';
const str = (v: any): string => String(v ?? '');
const num = (v: any): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const ts = (v: any): number => { const n = Date.parse(str(v)); return Number.isFinite(n) ? n : 0; };
const isOpen = (t: Row): boolean => { const s = str(t?.status); return s !== 'done' && s !== 'completed' && s !== 'terminated'; };
/** 任务节点对齐列用的模板键：templateKey（= 工作流版本节点 key），回退到 key / id。 */
const nodeKeyOf = (n: Row): string => str(n?.templateKey || n?.key || n?.id);
/** 列顺序的兜底比较：编辑器 x → y → 原始序号（稳定、不丢节点）。 */
function fallbackNodes(nodes: Row[]): Row[] {
  return nodes.map((n, i) => ({ n, i })).sort((a, b) => (num(a.n.x) - num(b.n.x)) || (num(a.n.y) - num(b.n.y)) || (a.i - b.i)).map(x => x.n);
}
const arr = (v: unknown): Row[] => Array.isArray(v) ? v : [];

/**
 * 拓扑排序环节列（只用 flow 边）。「返工环节」= 无 flow 入边、只被 rework 边指向的环节，摘出主干后按返工来源追加在末尾；
 * 入度 0 候选按兜底序取最前；有环时残余节点按兜底序追加。返回 { columns, cyclic }。
 */
export function orderColumns(nodes: Row[], edges: Row[]): { columns: PipelineColumn[]; cyclic: boolean } {
  const list = arr(nodes).map((n, i) => ({ n, i }));
  const byKey = new Map<string, { n: Row; i: number }>();
  for (const item of list) { const k = nodeKeyOf(item.n); if (k && !byKey.has(k)) byKey.set(k, item); }
  const order = [...byKey.values()];
  const allEdges = arr(edges).map(e => ({ a: str(e?.fromKey), b: str(e?.toKey), kind: str(e?.kind) || 'flow' })).filter(e => byKey.has(e.a) && byKey.has(e.b) && e.a !== e.b);
  const flowIn = new Set(allEdges.filter(e => e.kind !== 'rework').map(e => e.b));
  const reworkOnly = new Set(allEdges.filter(e => e.kind === 'rework' && !flowIn.has(e.b)).map(e => e.b));
  const fb = fallbackNodes(order.map(x => x.n)), fbIdx = new Map(fb.map((n, i) => [nodeKeyOf(n), i] as const));
  /* 入口不算返工环节：无 flow 入边的节点里，以开始标记为入口；没有标记的取兜底序最前。 */
  const noFlowIn = fb.filter(x => !flowIn.has(nodeKeyOf(x)));
  const entryKey = noFlowIn.length ? nodeKeyOf(noFlowIn.find(x => x.nodeRole === 'start') || noFlowIn[0]) : undefined;
  if (entryKey) reworkOnly.delete(entryKey);
  const reworkSrc = new Map<string, string>();
  for (const e of allEdges) if (e.kind === 'rework' && reworkOnly.has(e.b) && !reworkSrc.has(e.b)) reworkSrc.set(e.b, e.a);
  const succ = new Map<string, Set<string>>(), indeg = new Map<string, number>();
  for (const k of byKey.keys()) { succ.set(k, new Set()); indeg.set(k, 0); }
  for (const e of allEdges) {
    if (e.kind === 'rework' || reworkOnly.has(e.a) || reworkOnly.has(e.b) || succ.get(e.a)!.has(e.b)) continue;
    succ.get(e.a)!.add(e.b); indeg.set(e.b, (indeg.get(e.b) || 0) + 1);
  }
  const less = (a: string, b: string) => (fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0);
  const ready = [...byKey.keys()].filter(k => !indeg.get(k) && !reworkOnly.has(k)).sort(less);
  const out: string[] = [];
  while (ready.length) {
    const k = ready.shift()!; out.push(k);
    for (const s of succ.get(k)!) { const d = (indeg.get(s) || 1) - 1; indeg.set(s, d); if (!d) { ready.push(s); ready.sort(less); } }
  }
  let cyclic = false;
  if (out.length < byKey.size - reworkOnly.size) {
    cyclic = true;
    out.push(...fallbackNodes(order.filter(x => !out.includes(nodeKeyOf(x.n)) && !reworkOnly.has(nodeKeyOf(x.n))).map(x => x.n)).map(nodeKeyOf));
  }
  const posOf = (k: string) => { const i = out.indexOf(k); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  out.push(...[...reworkOnly].sort((a, b) => (posOf(reworkSrc.get(a) || '') - posOf(reworkSrc.get(b) || '')) || ((fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0))));
  return { columns: out.map((key, index) => { const n = byKey.get(key)!.n; return { key, name: str(n.name) || key, optional: false, rework: reworkOnly.has(key), index }; }), cyclic };
}

/** 可选环节：存在上游 u→b 与下游 b→w 的直连边 u→w（rework 边不算）。 */
export function optionalKeys(nodes: Row[], edges: Row[]): Set<string> {
  const keys = new Set(arr(nodes).map(nodeKeyOf).filter(Boolean));
  const flow = arr(edges).filter(e => e?.kind !== 'rework').map(e => [str(e?.fromKey), str(e?.toKey)] as const);
  const has = new Set(flow.map(([a, b]) => a + '\u0000' + b)), preds = new Map<string, Set<string>>(), succs = new Map<string, Set<string>>();
  for (const [a, b] of flow) {
    if (!keys.has(a) || !keys.has(b) || a === b) continue;
    if (!preds.has(b)) preds.set(b, new Set()); preds.get(b)!.add(a);
    if (!succs.has(a)) succs.set(a, new Set()); succs.get(a)!.add(b);
  }
  const out = new Set<string>();
  for (const b of keys) for (const u of preds.get(b) || []) for (const w of succs.get(b) || []) if (has.has(u + '\u0000' + w)) { out.add(b); break; }
  return out;
}

/** 列模板：优先用已发布最新版本的节点与边；否则由绑定该版本的任务重建；仍无节点则空。 */
export function columnTemplate(graph: Row, tasks: Row[]): { columns: PipelineColumn[]; source: 'graph' | 'tasks' | 'none'; cyclic: boolean } {
  let nodes: Row[] = arr(graph?.nodes), edges: Row[] = arr(graph?.edges), source: 'graph' | 'tasks' | 'none' = 'graph';
  const pubVid = str(graph?.publishedVersionId), latestIsPublished = !graph || !pubVid || graph.versionStatus === 'published' || str(graph?.versionId) === pubVid;
  if (!latestIsPublished || !nodes.length) {
    const list = arr(tasks).filter(t => !pubVid || str(t?.graphVersionId) === pubVid);
    const rebuilt = rebuildFromTasks(pubVid ? list : arr(tasks));
    if (rebuilt.nodes.length) { nodes = rebuilt.nodes; edges = rebuilt.edges; source = 'tasks'; }
    else if (!nodes.length) source = 'none';
  }
  const { columns, cyclic } = orderColumns(nodes, edges);
  const opt = optionalKeys(nodes, edges);
  return { columns: columns.map(c => ({ ...c, optional: opt.has(c.key) })), source, cyclic };
}

/** 由任务的节点（templateKey）与任务边（节点 id → templateKey）重建版本节点与边。 */
function rebuildFromTasks(tasks: Row[]): { nodes: Row[]; edges: Row[] } {
  const seen = new Set<string>(), nodes: Row[] = [], edges: Row[] = [], edgeSeen = new Set<string>();
  for (const t of tasks) {
    const idToKey = new Map<string, string>();
    for (const n of arr(t?.nodes)) {
      const k = nodeKeyOf(n); if (!k) continue;
      if (n?.id != null) idToKey.set(str(n.id), k);
      if (!seen.has(k)) { seen.add(k); nodes.push({ key: k, name: n?.name, nodeRole: n?.nodeRole, x: n?.x, y: n?.y }); }
    }
    for (const e of arr(t?.edges)) {
      const a = idToKey.get(str(e?.fromId)) || str(e?.fromKey), b = idToKey.get(str(e?.toId)) || str(e?.toKey), sig = a + '\u0000' + b + '\u0000' + str(e?.kind);
      if (!a || !b || edgeSeen.has(sig)) continue;
      edgeSeen.add(sig); edges.push({ fromKey: a, toKey: b, kind: e?.kind });
    }
  }
  return { nodes, edges };
}

/** 任务「当前环节」的模板键（running → blocked → 待领取且未完成），口径与 format.tsx 的 taskCurrentNode 一致。 */
export function currentKeyOf(task: Row): string | null {
  const ns = arr(task?.nodes), normal = ns.filter(n => n?.nodeRole === 'normal');
  const notDone = (n: Row) => n?.status !== 'done' && n?.status !== 'completed' && n?.status !== 'terminated';
  const cur = normal.find(n => n?.status === 'running') || normal.find(n => n?.status === 'blocked') || normal.find(n => notDone(n) && n?.isReady);
  if (cur) return nodeKeyOf(cur);
  if (str(task?.status) !== 'terminated') {
    const act = (n: Row) => n?.status === 'running' || n?.status === 'blocked';
    const start = ns.find(n => n?.nodeRole === 'start'), end = ns.find(n => n?.nodeRole === 'end');
    if (start && act(start)) return nodeKeyOf(start);
    if (end && act(end)) return nodeKeyOf(end);
    return null;
  }
  const next = normal.find(notDone); if (next) return nodeKeyOf(next);
  const done = [...normal].reverse().find(n => !notDone(n)); return done ? nodeKeyOf(done) : null;
}

/** 任务落列：未开始→首列，已完成→末列，进行中/暂停→当前环节列，已终止→终止时所在环节列。'' 表示对不上模板（归「其他」）。 */
export function taskColumnKey(task: Row, columns: PipelineColumn[]): string {
  if (!columns.length) return '';
  const first = columns[0].key, last = columns[columns.length - 1].key, s = str(task?.status);
  if (s === 'todo' || s === 'not_started') return first;
  if (s === 'done' || s === 'completed') return last;
  const key = currentKeyOf(task);
  if (s === 'terminated') return key && columns.some(c => c.key === key) ? key : '';
  if (key) {
    if (columns.some(c => c.key === key)) return key;
    const role = arr(task?.nodes).find(n => nodeKeyOf(n) === key)?.nodeRole;
    return role === 'start' ? first : role === 'end' ? last : '';
  }
  return arr(task?.nodes).some(n => n?.status === 'done' || n?.status === 'completed') ? last : first;
}

interface PipelinePlaced { columnKey: string; rank: PipelineRank }
/** 批量落列：Map<taskId, { columnKey（对不上时为 PIPELINE_OTHER）, rank }>。 */
export function placeTasks(tasks: Row[], columns: PipelineColumn[]): Map<string, PipelinePlaced> {
  const out = new Map<string, PipelinePlaced>();
  arr(tasks).forEach((t, order) => {
    if (!t?.id) return;
    const s = str(t?.status);
    out.set(str(t.id), { columnKey: taskColumnKey(t, columns) || PIPELINE_OTHER, rank: { attention: Array.isArray(t?.attention) && t.attention.length > 0, active: s === 'running' || s === 'paused', updatedAt: ts(t?.updatedAt), order } });
  });
  return out;
}

/** 列内排序：需要关注 > 进行中/暂停中 > 其它 > 最近更新时间（新在前）> 原顺序。 */
export function compareByRank(a: PipelineRank, b: PipelineRank): number {
  return Number(b.attention) - Number(a.attention) || Number(b.active) - Number(a.active) || b.updatedAt - a.updatedAt || a.order - b.order;
}

interface PipelineWorkflowOption { id: string; name: string; taskCount: number; openCount: number; latest: number }
/** 流水线可选的工作流：只列有任务的，按未结束任务数 → 任务数 → 最近更新排序。 */
export function pipelineWorkflows(tasks: Row[], graphs: Row[]): PipelineWorkflowOption[] {
  const nameOf = new Map<string, string>(arr(graphs).map(g => [str(g?.id), str(g?.name)]));
  const map = new Map<string, PipelineWorkflowOption>();
  for (const t of arr(tasks)) {
    const id = str(t?.graphId); if (!id || id === UNGROUPED) continue;
    if (!map.has(id)) map.set(id, { id, name: str(t?.graphName) || nameOf.get(id) || id, taskCount: 0, openCount: 0, latest: 0 });
    const o = map.get(id)!; o.taskCount++; if (isOpen(t)) o.openCount++; o.latest = Math.max(o.latest, ts(t?.updatedAt));
  }
  return [...map.values()].sort((a, b) => b.openCount - a.openCount || b.taskCount - a.taskCount || b.latest - a.latest || a.id.localeCompare(b.id));
}

/** 选中哪个工作流：持久化选择仍可选则沿用，否则默认首个（未结束任务最多的）。 */
export function pickWorkflow(options: PipelineWorkflowOption[], preferred: any): string {
  const p = str(preferred);
  return p && options.some(o => o.id === p) ? p : (options.length ? options[0].id : '');
}

/** 槽标题负责人：l1AgentId，退回第一个带负责人的业务环节的 assigneeAgentId。 */
export function leadIdOf(t: Row): string {
  const l1 = str(t?.l1AgentId);
  if (l1) return l1;
  return str(arr(t?.nodes).find(x => x?.nodeRole === 'normal' && str(x?.assigneeAgentId))?.assigneeAgentId);
}

/** 一列任务的负责人 id（去重、按列内出现先后）。 */
export function columnLeadIds(list: readonly Row[]): string[] {
  const out: string[] = [];
  for (const t of list) { const id = leadIdOf(t); if (id && !out.includes(id)) out.push(id); }
  return out;
}
