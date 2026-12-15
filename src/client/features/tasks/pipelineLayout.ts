/* 任务页「流水线视图」的纯逻辑（无 React / DOM / i18n 依赖，便于单测）：
   ① 环节列顺序：按依赖边拓扑排序，环或不入度的残余节点退回 x 坐标 / 节点序号；
   ② 可选环节：存在一条绕过它的上游→下游边（1→2→(3)→4，2 直连 4）；
   ③ 任务落列：未开始→首列，进行中 / 暂停中→当前环节列，已完成→末列，已终止→终止时所在环节列；
   ④ 列内排序：需要关注 > 进行中 > 其它 > 最近更新。
   经 scripts/build.mjs 单独产出到 lib/client/features/tasks/pipelineLayout.js，供 tests/unit 引用。 */

export interface PipelineNodeInput { key?: any; name?: any; nodeRole?: any; x?: any; y?: any; templateKey?: any; id?: any }
export interface PipelineEdgeInput { fromKey?: any; toKey?: any; fromId?: any; toId?: any; kind?: any }
export interface PipelineColumn { key: string; name: string; optional: boolean; rework: boolean; index: number }
export type PipelineRank = { attention: boolean; active: boolean; updatedAt: number; order: number }

export const PIPELINE_OTHER = '__other__';
export const UNGROUPED = 'ungrouped';
const str = (v: any): string => String(v ?? '');
const num = (v: any): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const ts = (v: any): number => { const n = Date.parse(str(v)); return Number.isFinite(n) ? n : 0; };
const isOpen = (t: any): boolean => { const s = str(t?.status); return s !== 'done' && s !== 'completed' && s !== 'terminated'; };

/** 任务节点对齐列用的模板键：任务节点带 templateKey（= 工作流版本节点 key），回退到 key / id。 */
export const nodeKeyOf = (n: any): string => str(n?.templateKey || n?.key || n?.id);
const isMarker = (n: any): boolean => n?.nodeRole === 'start' || n?.nodeRole === 'end';

/** 列顺序的兜底比较：编辑器 x 坐标 → y 坐标 → 原始序号。稳定、不丢节点。 */
export function fallbackNodes(nodes: PipelineNodeInput[]): PipelineNodeInput[] {
  return nodes.map((n, i) => ({ n, i })).sort((a, b) => (num(a.n.x) - num(b.n.x)) || (num(a.n.y) - num(b.n.y)) || (a.i - b.i)).map(x => x.n);
}

/**
 * 拓扑排序环节列。只用 flow 边（rework 边是回边，计入必成环）。
 * 「返工环节」= 没有任何 flow 入边、只被 rework 边指向的环节（如 发布工作流的 G3 失败裁决 / R5 快速修复）：
 * 它们不在主干上，先从主干排序里摘掉（连同其出边，否则 R5→R2 这类回流边会让主干成环），排完主干后按其返工来源在主干中的位次追加在末尾。
 * 入度为 0 的候选按兜底比较取最前一个（保证稳定）；有环时，排不进去的残余节点按兜底顺序追加在末尾，不丢节点。
 * 返回 { columns, cyclic }，cyclic 表示发生过回退。
 */
export function orderColumns(nodes: PipelineNodeInput[], edges: PipelineEdgeInput[]): { columns: PipelineColumn[]; cyclic: boolean } {
  const list = (Array.isArray(nodes) ? nodes : []).map((n, i) => ({ n, i }));
  const byKey = new Map<string, { n: PipelineNodeInput; i: number }>();
  for (const item of list) { const k = nodeKeyOf(item.n); if (k && !byKey.has(k)) byKey.set(k, item); }
  const order = [...byKey.values()];
  const succ = new Map<string, Set<string>>(), indeg = new Map<string, number>();
  for (const k of byKey.keys()) { succ.set(k, new Set()); indeg.set(k, 0); }
  const reworkOnly = new Set<string>();
  for (const e of Array.isArray(edges) ? edges : []) {
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (!byKey.has(a) || !byKey.has(b) || a === b) continue;
    if (e?.kind === 'rework') reworkOnly.add(b);
  }
  const flowIn = new Set<string>();
  for (const e of Array.isArray(edges) ? edges : []) {
    if (e?.kind === 'rework') continue;
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (!byKey.has(a) || !byKey.has(b) || a === b) continue;
    flowIn.add(b);
  }
  for (const k of [...reworkOnly]) if (flowIn.has(k)) reworkOnly.delete(k);
  /* 入口不算返工环节：没有 flow 入边的节点里，有开始标记的以开始标记为入口；
     没有标记的，兜底序最前的是入口——「b→a 为 flow、a→b 为 rework」这种主干自带的打回回环，b 仍是入口而非返工支线。
     有标记时不能只看坐标：竖向排版的草稿里所有业务环节 x 相同，G3 这类返工环节会排在起点前面。 */
  const noFlowIn = fallbackNodes(order.map(x => x.n)).filter(x => !flowIn.has(nodeKeyOf(x)));
  const entryKey = noFlowIn.length ? nodeKeyOf(noFlowIn.find(x => x.nodeRole === 'start') || noFlowIn[0]) : undefined;
  if (entryKey) reworkOnly.delete(entryKey);
  const reworkSrc = new Map<string, string>();
  for (const e of Array.isArray(edges) ? edges : []) {
    if (e?.kind !== 'rework') continue;
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (reworkOnly.has(b) && byKey.has(a) && !reworkSrc.has(b)) reworkSrc.set(b, a);
  }
  for (const e of Array.isArray(edges) ? edges : []) {
    if (e?.kind === 'rework') continue;
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (!byKey.has(a) || !byKey.has(b) || a === b || reworkOnly.has(a) || reworkOnly.has(b)) continue;
    if (!succ.get(a)!.has(b)) { succ.get(a)!.add(b); indeg.set(b, (indeg.get(b) || 0) + 1); }
  }
  /* 候选池的排序：按节点在兜底序里的位次取最前，保证与编辑器布局一致且稳定。 */
  const fbIdx = new Map(fallbackNodes(order.map(x => x.n)).map((n, i) => [nodeKeyOf(n), i] as const));
  const less = (a: string, b: string) => (fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0)
  const ready: string[] = [];
  for (const k of byKey.keys()) if (!indeg.get(k) && !reworkOnly.has(k)) ready.push(k);
  ready.sort(less);
  const out: string[] = [];
  while (ready.length) {
    const k = ready.shift()!; out.push(k);
    for (const s of succ.get(k)!) { const d = (indeg.get(s) || 1) - 1; indeg.set(s, d); if (!d) { ready.push(s); ready.sort(less); } }
  }
  let cyclic = false;
  const mainCount = byKey.size - reworkOnly.size;
  if (out.length < mainCount) {
    cyclic = true;
    const rest = fallbackNodes(order.filter(x => !out.includes(nodeKeyOf(x.n)) && !reworkOnly.has(nodeKeyOf(x.n))).map(x => x.n)).map(nodeKeyOf);
    out.push(...rest);
  }
  const posOf = (k: string) => { const i = out.indexOf(k); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  const tail = fallbackNodes([...reworkOnly].map(k => byKey.get(k)!.n)).map(nodeKeyOf)
    .sort((a, b) => (posOf(reworkSrc.get(a) || '') - posOf(reworkSrc.get(b) || '')) || ((fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0)));
  out.push(...tail);
  return { columns: out.map((key, index) => { const n = byKey.get(key)!.n; return { key, name: str(n.name) || key, optional: false, rework: reworkOnly.has(key), index }; }), cyclic };
}

/**
 * 可选环节判定：对节点 b，若存在上游 u（u→b）与下游 w（b→w）之间的一条直连边 u→w，则 b 可被绕过。
 * rework 边不算（w→u 的回边会把 b 误判成可选）。
 */
export function optionalKeys(nodes: PipelineNodeInput[], edges: PipelineEdgeInput[]): Set<string> {
  const keys = new Set((Array.isArray(nodes) ? nodes : []).map(nodeKeyOf).filter(Boolean));
  const flow = (Array.isArray(edges) ? edges : []).filter(e => e?.kind !== 'rework').map(e => [str(e?.fromKey), str(e?.toKey)] as const);
  const has = new Set(flow.map(([a, b]) => a + '\u0000' + b));
  const preds = new Map<string, Set<string>>(), succs = new Map<string, Set<string>>();
  for (const [a, b] of flow) {
    if (!keys.has(a) || !keys.has(b) || a === b) continue;
    if (!preds.has(b)) preds.set(b, new Set()); preds.get(b)!.add(a);
    if (!succs.has(a)) succs.set(a, new Set()); succs.get(a)!.add(b);
  }
  const out = new Set<string>();
  for (const b of keys) for (const u of preds.get(b) || []) for (const w of succs.get(b) || []) if (has.has(u + '\u0000' + w)) { out.add(b); break; }
  return out;
}

/**
 * 列模板：以「已发布最新版本」的环节为准。
 *  - 工作流当前版本就是已发布版本 → 直接用其节点与边（source: 'graph'）；
 *  - 当前版本是比已发布版本更新的草稿 → 客户端状态里没有已发布版本的节点，退而由绑定该已发布版本的任务
 *    （节点 templateKey + 任务边）重建（source: 'tasks'）；
 *  - 两者都没有（例如工作流已归档）→ 用该工作流全部任务重建（source: 'tasks'）；仍无节点 → columns 为空（source: 'none'）。
 */
export function columnTemplate(graph: any, tasks: any[]): { columns: PipelineColumn[]; source: 'graph' | 'tasks' | 'none'; cyclic: boolean } {
  let nodes: PipelineNodeInput[] = Array.isArray(graph?.nodes) ? graph.nodes : [], edges: PipelineEdgeInput[] = Array.isArray(graph?.edges) ? graph.edges : [], source: 'graph' | 'tasks' | 'none' = 'graph';
  const pubVid = str(graph?.publishedVersionId), latestIsPublished = !graph || !pubVid || graph.versionStatus === 'published' || str(graph?.versionId) === pubVid;
  if (!latestIsPublished || !nodes.length) {
    const list = (Array.isArray(tasks) ? tasks : []).filter(t => !pubVid || str(t?.graphVersionId) === pubVid);
    const rebuilt = rebuildFromTasks(pubVid ? list : (Array.isArray(tasks) ? tasks : []));
    if (rebuilt.nodes.length) { nodes = rebuilt.nodes; edges = rebuilt.edges; source = 'tasks'; }
    else if (!nodes.length) source = 'none';
  }
  const { columns, cyclic } = orderColumns(nodes, edges);
  const opt = optionalKeys(nodes, edges);
  return { columns: columns.map(c => ({ ...c, optional: opt.has(c.key) })), source, cyclic };
}

/** 由任务的节点（templateKey）与任务边（节点 id → templateKey）重建版本节点与边。同名 key 取首次出现的节点。 */
function rebuildFromTasks(tasks: any[]): { nodes: PipelineNodeInput[]; edges: PipelineEdgeInput[] } {
  const seen = new Set<string>(), nodes: PipelineNodeInput[] = [], edges: PipelineEdgeInput[] = [], edgeSeen = new Set<string>();
  for (const t of tasks) {
    const ns: any[] = Array.isArray(t?.nodes) ? t.nodes : [];
    const idToKey = new Map<string, string>();
    for (const n of ns) {
      const k = nodeKeyOf(n); if (!k) continue;
      if (n?.id != null) idToKey.set(str(n.id), k);
      if (!seen.has(k)) { seen.add(k); nodes.push({ key: k, name: n?.name, nodeRole: n?.nodeRole, x: n?.x, y: n?.y }); }
    }
    for (const e of Array.isArray(t?.edges) ? t.edges : []) {
      const a = idToKey.get(str(e?.fromId)) || str(e?.fromKey), b = idToKey.get(str(e?.toId)) || str(e?.toKey), sig = a + '\u0000' + b + '\u0000' + str(e?.kind);
      if (!a || !b || edgeSeen.has(sig)) continue;
      edgeSeen.add(sig); edges.push({ fromKey: a, toKey: b, kind: e?.kind });
    }
  }
  return { nodes, edges };
}

/**
 * 任务「当前环节」的模板键，口径与 lib/format.tsx 的 taskCurrentNode 一致（running → blocked → 待领取且未完成），
 * 只看业务环节；额外为已终止 / 无当前环节的任务兜底：业务环节之外看开始 / 结束标记，再看第一个未完成环节、最后一个已完成环节。
 * 返回 null 表示任务还没有任何可定位的环节（例如节点为空）。
 */
export function currentKeyOf(task: any): string | null {
  const ns: any[] = Array.isArray(task?.nodes) ? task.nodes : [];
  const normal = ns.filter(n => n?.nodeRole === 'normal'), notDone = (n: any) => n?.status !== 'done' && n?.status !== 'completed' && n?.status !== 'terminated';
  const cur = normal.find(n => n?.status === 'running') || normal.find(n => n?.status === 'blocked') || normal.find(n => notDone(n) && n?.isReady);
  if (cur) return nodeKeyOf(cur);
  if (str(task?.status) !== 'terminated') {
    /* 进行中 / 暂停中但业务环节都没有活动：开始标记活动 → 首列；结束标记活动或已有环节完成 → 末列。 */
    const start = ns.find(n => n?.nodeRole === 'start'), end = ns.find(n => n?.nodeRole === 'end'), act = (n: any) => n?.status === 'running' || n?.status === 'blocked';
    if (start && act(start)) return nodeKeyOf(start);
    if (end && act(end)) return nodeKeyOf(end);
    return null;
  }
  /* 已终止：终止时所在环节 = 第一个未完成的业务环节；全部完成则取最后一个已完成环节。 */
  const next = normal.find(notDone); if (next) return nodeKeyOf(next);
  const done = [...normal].reverse().find(n => !notDone(n)); if (done) return nodeKeyOf(done);
  return null;
}

/**
 * 任务落列：返回列 key；'' 表示该任务的环节对不上列模板（由调用方放进「其他」列）。
 *  - 未开始（todo / not_started）→ 首列；已完成（done / completed）→ 末列；
 *  - 进行中 / 暂停中 → 当前环节列，定位不到时按进度落首列或末列；
 *  - 已终止 → 终止时所在环节列。
 */
export function taskColumnKey(task: any, columns: PipelineColumn[]): string {
  if (!columns.length) return '';
  const first = columns[0].key, last = columns[columns.length - 1].key, s = str(task?.status);
  if (s === 'todo' || s === 'not_started') return first;
  if (s === 'done' || s === 'completed') return last;
  const key = currentKeyOf(task);
  if (s === 'terminated') return key && columns.some(c => c.key === key) ? key : '';
  if (key) {
    if (columns.some(c => c.key === key)) return key;
    /* 当前落在开始 / 结束标记而列模板里没有它们（例如模板由不含标记的任务重建）→ 折到首列 / 末列。 */
    const role = ((Array.isArray(task?.nodes) ? task.nodes : []) as any[]).find(n => nodeKeyOf(n) === key)?.nodeRole;
    return role === 'start' ? first : role === 'end' ? last : '';
  }
  const ns: any[] = Array.isArray(task?.nodes) ? task.nodes : [];
  const hasDone = ns.some(n => n?.status === 'done' || n?.status === 'completed');
  return hasDone ? last : first;
}

export interface PipelinePlaced { columnKey: string; rank: PipelineRank }
/** 批量落列：返回 Map<taskId, { columnKey（对不上时为 PIPELINE_OTHER）, rank }>。 */
export function placeTasks(tasks: any[], columns: PipelineColumn[]): Map<string, PipelinePlaced> {
  const out = new Map<string, PipelinePlaced>();
  (Array.isArray(tasks) ? tasks : []).forEach((t, order) => {
    if (!t?.id) return;
    const k = taskColumnKey(t, columns);
    const s = str(t?.status);
    out.set(str(t.id), { columnKey: k || PIPELINE_OTHER, rank: { attention: Array.isArray(t?.attention) && t.attention.length > 0, active: s === 'running' || s === 'paused', updatedAt: ts(t?.updatedAt), order } });
  });
  return out;
}

/** 列内排序：需要关注 > 进行中 / 暂停中 > 其它 > 最近更新时间（新在前）> 原顺序。 */
export function compareByRank(a: PipelineRank, b: PipelineRank): number {
  return Number(b.attention) - Number(a.attention) || Number(b.active) - Number(a.active) || b.updatedAt - a.updatedAt || a.order - b.order;
}

export interface PipelineWorkflowOption { id: string; name: string; taskCount: number; openCount: number; latest: number }
/** 流水线可选的工作流：只列有任务的（未关联工作流的不算），按未结束任务数 → 任务数 → 最近更新排序。 */
export function pipelineWorkflows(tasks: any[], graphs: any[]): PipelineWorkflowOption[] {
  const nameOf = new Map<string, string>((Array.isArray(graphs) ? graphs : []).map((g: any) => [str(g?.id), str(g?.name)]));
  const map = new Map<string, PipelineWorkflowOption>();
  for (const t of Array.isArray(tasks) ? tasks : []) {
    const id = str(t?.graphId); if (!id || id === UNGROUPED) continue;
    if (!map.has(id)) map.set(id, { id, name: str(t?.graphName) || nameOf.get(id) || id, taskCount: 0, openCount: 0, latest: 0 });
    const o = map.get(id)!; o.taskCount++; if (isOpen(t)) o.openCount++; o.latest = Math.max(o.latest, ts(t?.updatedAt));
  }
  return [...map.values()].sort((a, b) => b.openCount - a.openCount || b.taskCount - a.taskCount || b.latest - a.latest || a.id.localeCompare(b.id));
}

/** 选中哪个工作流：持久化的选择仍可选则沿用，否则默认未结束任务最多的那个（列表已按此排序，取首个）。 */
export function pickWorkflow(options: PipelineWorkflowOption[], preferred: any): string {
  const p = str(preferred);
  if (p && options.some(o => o.id === p)) return p;
  return options.length ? options[0].id : '';
}

/** ⑤ 槽标题负责人：一个任务的负责人 Agent id = l1AgentId，退回第一个带负责人的业务环节的 assigneeAgentId（与列表行 leadOf 同一口径）；都没有返回 ''。 */
export function leadIdOf(t: any): string {
  const l1 = str(t?.l1AgentId);
  if (l1) return l1;
  const n = (Array.isArray(t?.nodes) ? t.nodes : []).find((x: any) => x?.nodeRole === 'normal' && str(x?.assigneeAgentId));
  return str(n?.assigneeAgentId);
}

/** 一列任务的负责人 id（去重、按列内出现先后）：长度 0 = 空列或都没负责人（不显示）；1 = 显示那一个；>1 = 头像堆叠。 */
export function columnLeadIds(list: readonly any[]): string[] {
  const out: string[] = [];
  for (const t of list) { const id = leadIdOf(t); if (id && !out.includes(id)) out.push(id); }
  return out;
}
