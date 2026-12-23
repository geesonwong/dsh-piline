// 任务列表分组与排序纯逻辑守卫（原 TasksView.buildGroups 下沉到 client/lib/task-logic）：
// 按 graphId 分组（缺省 ungrouped）；组内 rank 升序 + updatedAt 倒序；组间受阻优先 + 最新更新倒序。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTaskGroups, taskAnyBlocked, taskHumanBlocked, taskRank, compareCycleKeys, sortGroupKeys, orderGroupKeys } from '../../lib/client/lib/task-logic.js';

const blockedHuman = [{ status: 'blocked', blockedReason: 'human' }];
const blockedPlain = [{ status: 'blocked', blockedReason: 'agent' }];
const task = (id, opts = {}) => ({
  id,
  status: opts.status ?? 'running',
  updatedAt: opts.updatedAt ?? '2026-01-01T00:00:00Z',
  graphId: opts.graphId,
  graphName: opts.graphName,
  cycle: opts.cycle, module: opts.module, priority: opts.priority,
  nodes: opts.nodes ?? [],
});

test('taskRank: human-blocked < any-blocked < running < not_started < rest; legacy status names map through taskStatusOf', () => {
  assert.equal(taskRank(task('h', { nodes: blockedHuman })), 0);
  assert.equal(taskRank(task('b', { nodes: blockedPlain })), 1);
  assert.equal(taskRank(task('r', { status: 'running' })), 2);
  assert.equal(taskRank(task('n', { status: 'not_started' })), 3);
  assert.equal(taskRank(task('t', { status: 'todo' })), 3, 'legacy todo is not_started');
  assert.equal(taskRank(task('p', { status: 'paused' })), 4);
  assert.equal(taskRank(task('c', { status: 'completed' })), 4);
  assert.equal(taskRank(task('d', { status: 'done' })), 4, 'legacy done is completed');
  assert.equal(taskHumanBlocked(task('h', { nodes: blockedHuman })).length, 1);
  assert.equal(taskHumanBlocked(task('b', { nodes: blockedPlain })).length, 0);
  assert.equal(taskAnyBlocked(task('b', { nodes: blockedPlain })), true);
  assert.equal(taskAnyBlocked(task('r')), false);
});

test('grouping: by graphId with ungrouped fallback; missing graphName uses the injected label', () => {
  const visible = [
    task('a', { graphId: 'g1', graphName: 'Flow A', updatedAt: '2026-01-01T01:00:00Z' }),
    task('b', { graphId: 'g1', graphName: 'Flow A', updatedAt: '2026-01-01T03:00:00Z' }),
    task('c', { graphId: 'g2', graphName: '', updatedAt: '2026-01-01T02:00:00Z' }),
    task('d', { updatedAt: '2026-01-01T04:00:00Z' }),
  ];
  const groups = buildTaskGroups(visible, { noWorkflow: '未关联工作流' });
  const byGid = new Map(groups.map((g) => [g.gid, g]));
  assert.deepEqual([...byGid.keys()].sort(), ['g1', 'g2', 'ungrouped']);
  assert.equal(byGid.get('g1').name, 'Flow A');
  assert.deepEqual(byGid.get('g1').tasks.map((t) => t.id), ['b', 'a'], 'same rank -> updatedAt desc');
  assert.equal(byGid.get('g1').latest, '2026-01-01T03:00:00Z', 'latest keeps the task raw updatedAt value');
  assert.equal(byGid.get('g2').name, '未关联工作流', 'blank graphName falls back to the label');
  assert.equal(byGid.get('ungrouped').name, '未关联工作流', 'missing graphId lands in ungrouped');
  assert.deepEqual(byGid.get('ungrouped').tasks.map((t) => t.id), ['d']);
});

test('in-group order: rank ascending, then updatedAt descending within the same rank', () => {
  const same = { graphId: 'g1', graphName: 'Flow A' };
  const visible = [
    task('human', { ...same, updatedAt: '2026-01-01T01:00:00Z', nodes: blockedHuman }),
    task('blocked', { ...same, updatedAt: '2026-01-01T02:00:00Z', nodes: blockedPlain }),
    task('running', { ...same, updatedAt: '2026-01-01T03:00:00Z', status: 'running' }),
    task('notStarted', { ...same, updatedAt: '2026-01-01T04:00:00Z', status: 'not_started' }),
    task('legacyTodo', { ...same, updatedAt: '2026-01-01T07:00:00Z', status: 'todo' }),
    task('paused', { ...same, updatedAt: '2026-01-01T05:00:00Z', status: 'paused' }),
    task('completed', { ...same, updatedAt: '2026-01-01T06:00:00Z', status: 'completed' }),
    task('legacyDone', { ...same, updatedAt: '2026-01-01T08:00:00Z', status: 'done' }),
  ];
  const [group] = buildTaskGroups(visible, { noWorkflow: 'x' });
  assert.deepEqual(group.tasks.map((t) => t.id), [
    'human', 'blocked', 'running', 'legacyTodo', 'notStarted', 'legacyDone', 'completed', 'paused',
  ]);
});

test('between-group order: blocked groups first, then latest updatedAt descending', () => {
  const visible = [
    task('g1-task', { graphId: 'g1', graphName: 'G1', updatedAt: '2026-01-01T05:00:00Z', status: 'running' }),
    task('g2-task', { graphId: 'g2', graphName: 'G2', updatedAt: '2026-01-01T01:00:00Z', nodes: blockedPlain }),
    task('g3-task', { graphId: 'g3', graphName: 'G3', updatedAt: '2026-01-01T04:00:00Z', nodes: blockedHuman }),
    task('g4-task', { graphId: 'g4', graphName: 'G4', updatedAt: '2026-01-01T03:00:00Z', nodes: blockedPlain }),
  ];
  const groups = buildTaskGroups(visible, { noWorkflow: 'x' });
  assert.deepEqual(groups.map((g) => g.gid), ['g3', 'g4', 'g2', 'g1'], 'blocked groups sorted by latest desc, then unblocked by latest desc');
});

test('grouping does not mutate the input task list', () => {
  const visible = [
    task('a', { graphId: 'g1', updatedAt: '2026-01-01T01:00:00Z', status: 'completed' }),
    task('b', { graphId: 'g1', updatedAt: '2026-01-01T02:00:00Z', status: 'running' }),
  ];
  const before = visible.map((t) => t.id);
  const [group] = buildTaskGroups(visible);
  assert.deepEqual(visible.map((t) => t.id), before, 'input array order is untouched');
  assert.deepEqual(group.tasks.map((t) => t.id).sort(), ['a', 'b'], 'all tasks stay in the group');
});

/* ===== T020：五种分组模式与组间方向 ===== */
const NONE = '__none__';
const keys = (list, mode, dir = 'asc', extra = {}) => buildTaskGroups(list, { noWorkflow: 'WF?', unfilled: '未填写' }, { mode, dir, ...extra }).map(g => [g.key, g.tasks.map(t => t.id)]);

test('T020 default call is unchanged: no opts = workflow ascending', () => {
  const list = [task('a', { graphId: 'g1', updatedAt: '2026-01-01T01:00:00Z' }), task('b', { graphId: 'g2', updatedAt: '2026-01-01T02:00:00Z' }), task('c')];
  assert.deepEqual(keys(list), buildTaskGroups(list, { noWorkflow: 'WF?' }).map(g => [g.key, g.tasks.map(t => t.id)]));
  assert.deepEqual(buildTaskGroups(list, { noWorkflow: 'WF?' }, { mode: 'workflow', dir: 'asc' }), buildTaskGroups(list, { noWorkflow: 'WF?' }));
});

test('T020 module grouping: name order, unfilled group last, every task in exactly one group, in-group order kept', () => {
  const list = [task('a', { module: '任务页', updatedAt: '2026-01-01T03:00:00Z' }), task('b', { module: '设置' }), task('c'), task('d', { module: '任务页', updatedAt: '2026-01-01T05:00:00Z', status: 'completed' }), task('e', { module: '任务页', nodes: blockedHuman, updatedAt: '2026-01-01T01:00:00Z' })];
  const asc = keys(list, 'module'), flat = asc.flatMap(([, ids]) => ids).sort();
  assert.deepEqual(flat, ['a', 'b', 'c', 'd', 'e'], 'each task appears exactly once');
  assert.equal(asc.at(-1)[0], NONE, 'unfilled is last');
  assert.deepEqual(asc.slice(0, -1).map(([k]) => k), ['任务页', '设置'].sort(), 'non-empty modules in name order (code points)');
  assert.deepEqual(asc[0][1] && buildTaskGroups(list, {}, { mode: 'module' }).find(g => g.key === '任务页').tasks.map(t => t.id), ['e', 'a', 'd'], 'inside a group: rank then updatedAt desc');
  assert.equal(buildTaskGroups(list, { unfilled: '未填写' }, { mode: 'module' }).at(-1).name, '未填写');
  const desc = keys(list, 'module', 'desc');
  assert.deepEqual(desc, [...asc.slice(0, -1).reverse(), asc.at(-1)], 'desc reverses groups but keeps unfilled last');
  assert.deepEqual(desc.map(([, ids]) => ids), [...asc.slice(0, -1).reverse(), asc.at(-1)].map(([, ids]) => ids), 'in-group order identical in desc');
});

test('T020 cycle grouping: newer first, suffixed after its main version, unparsable after parsable, unfilled last, no merging of spellings', () => {
  const list = ['v0.4.0', 'v0.4.0-preview', '0.7', 'v0.7', 'v0.3', 'v0.4.0-verify', 'next', undefined].map((c, i) => task('t' + i, { cycle: c }));
  const got = keys(list, 'cycle').map(([k]) => k);
  assert.deepEqual(got, ['v0.7', '0.7', 'v0.4.0', 'v0.4.0-verify', 'v0.4.0-preview', 'v0.3', 'next', NONE] /* 无后缀者在同数字段之上；同一主版本的多个后缀之间按后缀文字降序 */);
  assert.equal(compareCycleKeys('v0.4.0-preview', 'v0.4.0') > 0, true, 'suffixed spelling sorts below its main version (C-6③)');
  assert.equal(compareCycleKeys('v0.4.0-verify', 'v0.4') > 0, true, 'v0.4 counts as 0.4.0 without suffix, so it is above the suffixed spellings');
  assert.equal(compareCycleKeys('0.7', 'v0.4.0') < 0, true, '0.7 is on top');
  assert.equal(compareCycleKeys('v0.4', 'v0.4.0') > 0, true, 'same numbers, both without suffix: raw text descending');
  assert.equal(compareCycleKeys('v0.7', '0.7'), -1, 'same numbers after dropping v: raw text descending');
  assert.equal(compareCycleKeys('next', 'v0.3') > 0, true, 'unparsable after parsable');
  assert.equal(compareCycleKeys('next', NONE) < 0, true, 'unparsable before unfilled');
  assert.deepEqual(sortGroupKeys(['b', '0.7', NONE, 'a'], 'cycle'), ['0.7', 'b', 'a', NONE]);
  assert.deepEqual(keys(list, 'cycle', 'desc').map(([k]) => k), [...got.slice(0, -1).reverse(), NONE]);
});

test('T020 priority grouping: P0 → P4, no unfilled group when every task has a priority', () => {
  const list = [task('a', { priority: 2 }), task('b', { priority: 0 }), task('c', { priority: 4 }), task('d', { priority: 1 }), task('e', { priority: 3 })];
  assert.deepEqual(keys(list, 'priority').map(([k, ids]) => [k, ...ids]), [['0', 'b'], ['1', 'd'], ['2', 'a'], ['3', 'e'], ['4', 'c']]);
  assert.deepEqual(buildTaskGroups(list, {}, { mode: 'priority' }).map(g => g.name), ['P0', 'P1', 'P2', 'P3', 'P4']);
  const withNone = [task('x'), task('y', { priority: 1 })];
  assert.deepEqual(keys(withNone, 'priority').map(([k]) => k), ['1', NONE]);
  assert.deepEqual(keys(withNone, 'priority', 'desc').map(([k]) => k), ['1', NONE], 'unfilled stays last under desc');
});

test('T020 workflow desc is the exact reverse of asc; none mode is one flat group, desc reverses the whole list', () => {
  const list = [
    task('g1-task', { graphId: 'g1', graphName: 'G1', updatedAt: '2026-01-01T05:00:00Z', status: 'running' }),
    task('g2-task', { graphId: 'g2', graphName: 'G2', updatedAt: '2026-01-01T01:00:00Z', nodes: blockedPlain }),
    task('g3-task', { graphId: 'g3', graphName: 'G3', updatedAt: '2026-01-01T04:00:00Z', nodes: blockedHuman }),
  ];
  const asc = keys(list, 'workflow'), desc = keys(list, 'workflow', 'desc');
  assert.deepEqual(desc, [...asc].reverse());
  const flat = buildTaskGroups(list, {}, { mode: 'none' });
  assert.equal(flat.length, 1); assert.equal(flat[0].key, ''); assert.equal(flat[0].name, '');
  assert.deepEqual(flat[0].tasks.map(t => t.id), ['g3-task', 'g2-task', 'g1-task'], 'flat order = rank then updatedAt desc');
  assert.deepEqual(buildTaskGroups(list, {}, { mode: 'none', dir: 'desc' })[0].tasks.map(t => t.id), ['g1-task', 'g2-task', 'g3-task']);
  assert.deepEqual(orderGroupKeys(['a', NONE, 'b'], 'none', 'desc'), []);
  assert.deepEqual(orderGroupKeys(['g1', 'g2'], 'workflow', 'desc'), ['g2', 'g1']);
});

test('T020 filtering happens before grouping: no empty groups are ever produced', () => {
  const list = [task('a', { module: 'X' }), task('b', { module: 'Y' })];
  for (const mode of ['workflow', 'cycle', 'module', 'priority']) {
    const groups = buildTaskGroups(list, {}, { mode });
    assert.ok(groups.every(g => g.tasks.length > 0), mode + ' has no empty group');
  }
  assert.deepEqual(buildTaskGroups([], {}, { mode: 'module' }), []);
});
