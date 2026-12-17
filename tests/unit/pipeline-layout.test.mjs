/* 任务页流水线视图的纯逻辑守卫（src/client/features/tasks/pipelineLayout.ts → lib/client/features/tasks/pipelineLayout.js）。
   覆盖：拓扑列顺序（含跳过型分支保持主干顺序）、回退（无边按 x / 序号；有环不丢节点）、可选环节判定（rework 回边不算）、
   列模板来源（已发布版本 / 草稿更新时由任务重建 / 都没有）、四种任务状态的落列、列内排序、工作流列表与默认选中。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderColumns, optionalKeys, columnTemplate, currentKeyOf, taskColumnKey, placeTasks, compareByRank, pipelineWorkflows, pickWorkflow, leadIdOf, columnLeadIds, PIPELINE_OTHER } from '../../lib/client/features/tasks/pipelineLayout.js';

const N = (key, x, extra = {}) => ({ key, name: 'n' + key, nodeRole: 'normal', x, ...extra });
const E = (fromKey, toKey, kind = 'flow') => ({ fromKey, toKey, kind });
const keys = cols => cols.map(c => c.key);
/* 1→2→(3)→4，2 可直连 4；节点故意乱序给入。 */
const SKIP_NODES = [N('4', 300), N('1', 0), N('3', 200), N('2', 100)];
const SKIP_EDGES = [E('1', '2'), E('2', '3'), E('3', '4'), E('2', '4')];

test('orderColumns: 按依赖拓扑排序，与给定顺序无关，跳过型分支仍保持主干顺序 1,2,3,4', () => {
  const r = orderColumns(SKIP_NODES, SKIP_EDGES);
  assert.deepEqual(keys(r.columns), ['1', '2', '3', '4']);
  assert.equal(r.cyclic, false);
  const reversed = orderColumns([...SKIP_NODES].reverse(), [...SKIP_EDGES].reverse());
  assert.deepEqual(keys(reversed.columns), ['1', '2', '3', '4'], 'order must be stable regardless of input order');
  assert.deepEqual(orderColumns(SKIP_NODES, SKIP_EDGES).columns, orderColumns(SKIP_NODES, SKIP_EDGES).columns);
});

test('orderColumns: 并行分支按编辑器 x 坐标稳定排；无边时退回 x 坐标 / 节点序号，不丢节点', () => {
  const nodes = [N('b', 0), { key: 'a', name: 'a', x: 400 }, { key: 'c', name: 'c' }, N('d', 400)];
  assert.deepEqual(keys(orderColumns(nodes, []).columns), ['b', 'c', 'a', 'd'], 'x asc (missing x = 0) then input order');
  assert.deepEqual(keys(orderColumns([N('z', 10), N('y', 10)], []).columns), ['z', 'y'], 'same x → input index');
});

test('orderColumns: 只被 rework 边指向的返工环节不排到主干前面，按返工来源追加在主干末尾并标 rework', () => {
  /* 发布工作流真实结构：主干 start→r1→g1→r2→g2→r3→r4→end；g3 / r5 只有 rework 入边，且 r5→r2 有 flow 回流边。 */
  const nodes = [N('g3', 1360), N('r5', 920), N('start', 40), N('r1', 260), N('g1', 480), N('r2', 700), N('g2', 920), N('r3', 1140), N('r4', 1360), N('end', 1580)];
  const edges = [E('g1', 'r2'), E('g2', 'r2', 'rework'), E('g2', 'r3'), E('g3', 'r1', 'rework'), E('g3', 'r3', 'rework'), E('g3', 'r5', 'rework'), E('r1', 'g1'), E('r2', 'g2'), E('r3', 'g3', 'rework'), E('r3', 'r4'), E('r3', 'r5', 'rework'), E('r4', 'end'), E('r5', 'r2'), E('start', 'r1')];
  const r = orderColumns(nodes, edges);
  assert.deepEqual(keys(r.columns), ['start', 'r1', 'g1', 'r2', 'g2', 'r3', 'r4', 'end', 'g3', 'r5'], 'main line first, rework-only nodes last ordered by their rework source');
  assert.equal(r.cyclic, false, 'the r5→r2 back flow edge must not make the main line cyclic');
  assert.deepEqual(r.columns.filter(c => c.rework).map(c => c.key), ['g3', 'r5'], 'only rework-only nodes carry the rework flag');
  assert.ok(r.columns.slice(0, 8).every(c => c.rework === false));
  /* 同一张图改成竖向排版（草稿常见：业务环节 x 全是 60，起点 / 终点 x=157）——入口仍按开始标记认，不能被坐标带偏。 */
  const xs = { start: 157, end: 157 };
  const vertical = nodes.map((n, i) => ({ key: n.key, name: n.name, nodeRole: n.key === 'start' ? 'start' : n.key === 'end' ? 'end' : 'normal', x: xs[n.key] ?? 60, y: 148 * (i + 1) }));
  assert.deepEqual(keys(orderColumns(vertical, edges).columns), ['start', 'r1', 'g1', 'r2', 'g2', 'r3', 'r4', 'end', 'g3', 'r5'], 'vertical draft layout keeps the rework columns at the tail');
});

test('orderColumns: 有环时排不进去的节点按兜底顺序追加，全部节点都在且 cyclic=true', () => {
  const nodes = [N('d', 900), N('a', 100), N('b', 200), N('c', 300)];
  const r = orderColumns(nodes, [E('a', 'b'), E('b', 'c'), E('c', 'a')]);
  assert.equal(r.cyclic, true);
  assert.deepEqual(keys(r.columns), ['d', 'a', 'b', 'c']);
  assert.equal(new Set(keys(r.columns)).size, 4);
  const mixed = orderColumns([N('s', 0), N('a', 100), N('b', 200), N('c', 300)], [E('s', 'a'), E('a', 'b'), E('b', 'a'), E('a', 'c')]);
  assert.equal(mixed.cyclic, true);
  assert.deepEqual(keys(mixed.columns), ['s', 'a', 'b', 'c'], 'root keeps first place, the nodes after the cycle follow in x order');
});

test('orderColumns: rework 边不参与排序；坏输入（空 / null / 边引用未知节点）不抛错', () => {
  assert.deepEqual(keys(orderColumns([N('a', 100), N('b', 0)], [E('b', 'a'), E('a', 'b', 'rework'), E('a', 'zzz'), E('zzz', 'b')]).columns), ['b', 'a']);
  assert.deepEqual(orderColumns([], []).columns, []);
  assert.equal(orderColumns(null, null).cyclic, false);
});

test('optionalKeys: 存在绕过它的上游→下游边才算可选；rework 回边不算；首尾环节不算', () => {
  assert.deepEqual([...optionalKeys(SKIP_NODES, SKIP_EDGES)], ['3']);
  assert.deepEqual([...optionalKeys(SKIP_NODES, SKIP_EDGES.slice(0, 3))], [], 'no bypass edge → nothing optional');
  /* u→b、b→w，再加 w→u 的 rework 回边：b 不应被误判成可选。 */
  const ns = [N('u', 0), N('b', 100), N('w', 200)];
  assert.deepEqual([...optionalKeys(ns, [E('u', 'b'), E('b', 'w'), E('w', 'u', 'rework')])], []);
  assert.deepEqual([...optionalKeys(ns, [E('u', 'b'), E('b', 'w'), E('u', 'w')])], ['b']);
  assert.deepEqual([...optionalKeys(SKIP_NODES, [E('1', '3')])], [], 'bypass must link the immediate upstream and downstream');
});

const T = (id, status, nodes, extra = {}) => ({ id, status, nodes, updatedAt: '2026-01-01T00:00:00Z', graphId: 'g1', graphName: 'WF', ...extra });
const node = (templateKey, status, extra = {}) => ({ id: 'x' + templateKey, templateKey, name: templateKey, nodeRole: 'normal', status, ...extra });
const COLS = orderColumns(SKIP_NODES, SKIP_EDGES).columns;

test('taskColumnKey: 未开始→首列，已完成→末列', () => {
  assert.equal(taskColumnKey(T('1', 'todo', [node('1', 'todo')]), COLS), '1');
  assert.equal(taskColumnKey(T('1', 'not_started', []), COLS), '1');
  assert.equal(taskColumnKey(T('2', 'done', [node('1', 'done')]), COLS), '4');
  assert.equal(taskColumnKey(T('2', 'completed', []), COLS), '4');
  assert.equal(taskColumnKey(T('3', 'todo', []), []), '', 'no columns → other');
});

test('taskColumnKey: 进行中 / 暂停中落在当前环节列（running → blocked → 待领取，与 taskCurrentNode 同口径）', () => {
  assert.equal(taskColumnKey(T('1', 'running', [node('1', 'done'), node('2', 'running'), node('3', 'todo', { isReady: 1 })]), COLS), '2');
  assert.equal(taskColumnKey(T('2', 'running', [node('1', 'done'), node('2', 'blocked'), node('3', 'running')]), COLS), '3', 'running wins over blocked');
  assert.equal(taskColumnKey(T('3', 'running', [node('1', 'done'), node('2', 'todo', { isReady: 1 })]), COLS), '2', 'ready and not done counts as current');
  assert.equal(taskColumnKey(T('4', 'paused', [node('1', 'done'), node('2', 'blocked')]), COLS), '2');
  assert.equal(currentKeyOf(T('4', 'paused', [node('1', 'done'), node('2', 'todo', { isReady: 1 })])), '2');
});

test('taskColumnKey: 定位不到当前环节时按进度落首 / 末列；开始 / 结束标记活动时落首 / 末列；对不上的节点返回空串', () => {
  const start = { id: 's', templateKey: 'start', nodeRole: 'start', status: 'running' }, end = { id: 'e', templateKey: 'end', nodeRole: 'end', status: 'blocked' };
  assert.equal(taskColumnKey(T('1', 'running', [start]), COLS), '1', 'start marker active, nothing done → first column');
  assert.equal(taskColumnKey(T('2', 'running', [node('1', 'done'), node('2', 'done'), end]), COLS), '4', 'end marker active → last column');
  assert.equal(taskColumnKey(T('3', 'running', [node('9', 'todo')]), COLS), '1', 'unknown node, nothing done → first column');
  assert.equal(taskColumnKey(T('5', 'running', [node('1', 'done'), node('9', 'todo')]), COLS), '4', 'unknown node but progressed → last column');
  assert.equal(taskColumnKey(T('6', 'running', [node('1', 'done'), node('9', 'running')]), COLS), '', 'current node not in template → other');
});

test('taskColumnKey: 已终止落在终止时所在环节列（第一个未完成环节；全部完成取最后已完成环节）', () => {
  assert.equal(taskColumnKey(T('1', 'terminated', [node('1', 'done'), node('2', 'done'), node('3', 'todo'), node('4', 'todo')]), COLS), '3');
  assert.equal(taskColumnKey(T('2', 'terminated', [node('1', 'done'), node('2', 'done'), node('3', 'done'), node('4', 'done')]), COLS), '4');
  assert.equal(taskColumnKey(T('3', 'terminated', [node('1', 'done'), node('9', 'todo')]), COLS), '', 'node not in template → other');
  assert.equal(currentKeyOf(T('4', 'terminated', [])), null);
});

test('placeTasks + compareByRank: 需要关注 > 进行中 > 其它 > 最近更新时间', () => {
  const tasks = [
    T('old-done', 'done', [], { updatedAt: '2026-01-01T00:00:00Z' }),
    T('new-done', 'done', [], { updatedAt: '2026-03-01T00:00:00Z' }),
    T('run', 'running', [node('1', 'running')]),
    T('att-todo', 'todo', [], { attention: ['ask_pending'] }),
    T('run-old', 'running', [node('1', 'running')], { updatedAt: '2026-05-01T00:00:00Z' }),
  ];
  const placed = placeTasks(tasks, COLS);
  assert.equal(placed.get('att-todo').columnKey, '1');
  assert.equal(placed.get('run').columnKey, '1');
  assert.equal(placed.get('run-old').columnKey, '1');
  assert.equal(placed.get('old-done').columnKey, '4');
  assert.equal(placed.get('new-done').columnKey, '4');
  const first = tasks.filter(t => placed.get(t.id).columnKey === '1').sort((a, b) => compareByRank(placed.get(a.id).rank, placed.get(b.id).rank)).map(t => t.id);
  assert.deepEqual(first, ['att-todo', 'run-old', 'run']);
  assert.equal(placed.get('att-todo').rank.attention, true);
  assert.equal(placeTasks([{ status: 'todo' }, { id: 'a', status: 'todo', nodes: [] }], []).get('a').columnKey, PIPELINE_OTHER, 'no columns → other column');
  assert.equal(placeTasks([], COLS).size, 0);
});

test('columnTemplate: 当前版本即已发布版本时直接用工作流节点与边', () => {
  const graph = { id: 'g1', versionId: 'v2', versionStatus: 'published', publishedVersionId: 'v2', nodes: [...SKIP_NODES, { key: 'start', name: '开始', nodeRole: 'start', x: -100 }], edges: SKIP_EDGES };
  const r = columnTemplate(graph, []);
  assert.equal(r.source, 'graph');
  assert.deepEqual(keys(r.columns), ['start', '1', '2', '3', '4']);
  assert.deepEqual(r.columns.filter(c => c.optional).map(c => c.key), ['3']);
  assert.equal(columnTemplate({ ...graph, versionStatus: 'draft', publishedVersionId: null }, []).source, 'graph', 'never-published graph falls back to its own nodes');
});

test('columnTemplate: 当前版本是比已发布更新的草稿时，由绑定已发布版本的任务重建；都没有则空', () => {
  const graph = { id: 'g1', versionId: 'v3', versionStatus: 'draft', publishedVersionId: 'v2', nodes: [N('new1', 0), N('new2', 100)], edges: [E('new1', 'new2')] };
  const pinned = T('1', 'running', [node('1', 'done'), node('2', 'running')], { graphVersionId: 'v2', edges: [{ fromId: 'x1', toId: 'x2' }] });
  const draftTask = T('2', 'todo', [node('new1', 'todo')], { graphVersionId: 'v3', edges: [] });
  const r = columnTemplate(graph, [draftTask, pinned]);
  assert.equal(r.source, 'tasks');
  assert.deepEqual(keys(r.columns), ['1', '2']);
  assert.equal(columnTemplate({ ...graph, nodes: [] }, []).source, 'none', 'nothing to rebuild from → none');
  assert.deepEqual(columnTemplate(null, []).columns, []);
  const archived = columnTemplate({ id: 'g1', nodes: [], publishedVersionId: 'v2' }, [pinned]);
  assert.equal(archived.source, 'tasks', 'graph without nodes rebuilds from all its tasks');
  assert.deepEqual(keys(archived.columns), ['1', '2']);
});

test('pipelineWorkflows + pickWorkflow: 只列有任务的工作流，按未结束任务数排序，持久化选择优先', () => {
  const graphs = [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }];
  const tasks = [
    { id: '1', graphId: 'a', status: 'done', updatedAt: '2026-01-01T00:00:00Z' },
    { id: '2', graphId: 'b', status: 'running', updatedAt: '2026-01-01T00:00:00Z' },
    { id: '3', graphId: 'b', status: 'todo', updatedAt: '2026-01-01T00:00:00Z' },
    { id: '4', graphId: 'ungrouped', status: 'todo' },
    { id: '5', graphId: '', status: 'todo' },
    { id: '6', graphId: 'c', graphName: 'Gamma', status: 'todo', updatedAt: '2026-02-01T00:00:00Z' },
  ];
  const opts = pipelineWorkflows(tasks, graphs);
  assert.deepEqual(opts.map(o => o.id), ['b', 'c', 'a']);
  assert.equal(opts[1].name, 'Gamma', 'task graphName wins over graph list name');
  assert.equal(opts[2].name, 'Alpha');
  assert.equal(opts[0].openCount, 2);
  assert.equal(opts[2].openCount, 0);
  assert.equal(pickWorkflow(opts, ''), 'b', 'default = most open tasks');
  assert.equal(pickWorkflow(opts, 'a'), 'a', 'persisted choice is kept while still available');
  assert.equal(pickWorkflow(opts, 'gone'), 'b', 'stale persisted choice falls back to default');
  assert.equal(pickWorkflow([], 'a'), '');
  assert.deepEqual(pipelineWorkflows(null, null), []);
});

/* 槽标题负责人（2026-12-15 定稿）。 */
test('leadIdOf: l1AgentId first, else the first business node with an assignee (start / end nodes and blank ids never count), else empty', () => {
  assert.equal(leadIdOf({ l1AgentId: 'neo', nodes: [{ nodeRole: 'normal', assigneeAgentId: 'larry' }] }), 'neo', 'l1AgentId wins');
  assert.equal(leadIdOf({ l1AgentId: '', nodes: [{ nodeRole: 'start' }, { nodeRole: 'normal' }, { nodeRole: 'normal', assigneeAgentId: 'larry' }, { nodeRole: 'normal', assigneeAgentId: 'tom' }] }), 'larry', 'first business node that has an assignee');
  assert.equal(leadIdOf({ nodes: [{ nodeRole: 'start', assigneeAgentId: 'x' }, { nodeRole: 'end', assigneeAgentId: 'y' }] }), '', 'marker nodes are skipped');
  for (const t of [{}, { nodes: null }, { nodes: 'bad' }, null, undefined]) assert.equal(leadIdOf(t), '', 'no owner for ' + JSON.stringify(t));
});
test('columnLeadIds: distinct owner ids in first-seen order; empty list or no owners is empty', () => {
  assert.deepEqual(columnLeadIds([]), []);
  assert.deepEqual(columnLeadIds([{ nodes: [] }, { l1AgentId: '' }]), []);
  assert.deepEqual(columnLeadIds([{ l1AgentId: 'neo' }, { nodes: [{ nodeRole: 'normal', assigneeAgentId: 'neo' }] }, { l1AgentId: 'larry' }, { l1AgentId: 'neo' }, {}]), ['neo', 'larry'], 'same L1 collapses to one; a different one follows; tasks without an owner add nothing');
  assert.deepEqual(columnLeadIds([{ l1AgentId: 'b' }, { l1AgentId: 'a' }]), ['b', 'a'], 'order of first appearance is kept');
});
