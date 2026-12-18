// 任务列表分组与排序纯逻辑守卫（原 TasksView.buildGroups 下沉到 client/lib/task-logic）：
// 按 graphId 分组（缺省 ungrouped）；组内 rank 升序 + updatedAt 倒序；组间受阻优先 + 最新更新倒序。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTaskGroups, taskAnyBlocked, taskHumanBlocked, taskRank } from '../../lib/client/lib/task-logic.js';

const blockedHuman = [{ status: 'blocked', blockedReason: 'human' }];
const blockedPlain = [{ status: 'blocked', blockedReason: 'agent' }];
const task = (id, opts = {}) => ({
  id,
  status: opts.status ?? 'running',
  updatedAt: opts.updatedAt ?? '2026-01-01T00:00:00Z',
  graphId: opts.graphId,
  graphName: opts.graphName,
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
