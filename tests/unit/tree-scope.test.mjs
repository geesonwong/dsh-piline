/* Agent 树标签页、任务列表范围联动与手风琴偏好的纯逻辑守卫
   （src/client/features/agents/treeFilter.ts → lib/client/features/agents/treeFilter.js）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeTreeTab, readTreeTab, readOpenTaskId, toggleOpenTaskId,
  scopedTreeGroups, countTaskTabRoots, countSoloTabRoots,
} from '../../lib/client/features/agents/treeFilter.js';

const arch = (node, at = 1700000000001) => ({ ...node, archivedAt: at });

test('tree tab prefs: default tasks, solo remembered, junk falls back to tasks', () => {
  assert.equal(normalizeTreeTab('solo'), 'solo');
  assert.equal(normalizeTreeTab('tasks'), 'tasks');
  for (const v of [undefined, null, '', 'bogus', 0, 1, true, {}, []]) assert.equal(normalizeTreeTab(v), 'tasks', `${JSON.stringify(v)} → tasks`);
  assert.equal(readTreeTab({ tab: 'solo' }), 'solo');
  assert.equal(readTreeTab({ tab: 'tasks' }), 'tasks');
  assert.equal(readTreeTab({ tab: 'bogus' }), 'tasks');
  assert.equal(readTreeTab({}), 'tasks');
  assert.equal(readTreeTab(null), 'tasks');
  assert.equal(readTreeTab(undefined), 'tasks');
});

test('accordion prefs: legacy tasks array keeps its first entry as openTaskId, junk collapses all', () => {
  assert.equal(readOpenTaskId({ tasks: ['t-1', 't-2'] }), 't-1');
  assert.equal(readOpenTaskId({ tasks: ['t-1'] }), 't-1');
  assert.equal(readOpenTaskId({ tasks: [] }), null);
  assert.equal(readOpenTaskId({}), null);
  assert.equal(readOpenTaskId(null), null);
  assert.equal(readOpenTaskId(undefined), null);
  assert.equal(readOpenTaskId({ tasks: 't-1' }), null, 'only the legacy array form is read');
  assert.equal(readOpenTaskId({ tasks: [42] }), null);
  assert.equal(readOpenTaskId({ tasks: [''] }), null);
  assert.equal(readOpenTaskId({ tasks: ['', 't-2'] }), null, 'first entry decides');
});

test('accordion toggle: clicking another row opens it; clicking the open row folds everything', () => {
  assert.equal(toggleOpenTaskId(null, 'a'), 'a');
  assert.equal(toggleOpenTaskId('a', 'a'), null, 'same row folds (all collapsed allowed)');
  assert.equal(toggleOpenTaskId('a', 'b'), 'b', 'another row replaces the open one');
  assert.equal(toggleOpenTaskId(null, 123), '123', 'ids are normalised to strings');
  assert.equal(toggleOpenTaskId('a', ''), 'a', 'missing id keeps the current state');
});

test('scopedTreeGroups: roots follow scope group/task order, unknown tasks are dropped, duplicates deduped', () => {
  const roots = [
    { key: 'rB', taskId: 'b', children: [] },
    { key: 'rA1', taskId: 'a', children: [] },
    { key: 'rC', taskId: 'c', children: [] },
    { key: 'rX', taskId: 'x', children: [] },
    { key: 'rA2', taskId: 'a', children: [] },
  ];
  const scope = [
    { graphId: 'g1', graphName: '工作流一', taskIds: ['c', 'a'] },
    { graphId: 'g2', graphName: '工作流二', taskIds: ['b'] },
  ];
  const groups = scopedTreeGroups(roots, scope);
  assert.deepEqual(groups.map(g => [g.graphId, g.graphName, g.taskIds, g.taskCount, g.roots.map(r => r.key)]), [
    ['g1', '工作流一', ['c', 'a'], 2, ['rC', 'rA1', 'rA2']],
    ['g2', '工作流二', ['b'], 1, ['rB']],
  ], 'groups and roots follow scope order; two roots of the same task keep input order; x is not in scope');
  assert.deepEqual(roots.map(r => r.key), ['rB', 'rA1', 'rC', 'rX', 'rA2'], 'input roots are not reordered');
  const dedup = scopedTreeGroups(roots, [{ graphId: 'g', graphName: 'G', taskIds: ['a', 'a', 'b'] }, { graphId: 'g2', graphName: 'G2', taskIds: ['a'] }]);
  assert.deepEqual(dedup.map(g => [g.taskIds, g.roots.map(r => r.key)]), [[['a', 'b'], ['rA1', 'rA2', 'rB']], [[], []]], 'duplicate task ids are only taken once');
  assert.deepEqual(scopedTreeGroups([], scope), [
    { graphId: 'g1', graphName: '工作流一', taskIds: ['c', 'a'], taskCount: 2, roots: [] },
    { graphId: 'g2', graphName: '工作流二', taskIds: ['b'], taskCount: 1, roots: [] },
  ], 'empty root list keeps the scope groups with no roots');
  assert.deepEqual(scopedTreeGroups(roots, []), []);
});

test('scopedTreeGroups: scope roots still obey showArchived (archived roots hidden, archived children pruned, input intact)', () => {
  const roots = [
    arch({ key: 'rArch', taskId: 'a', children: [] }),
    { key: 'rA', taskId: 'a', archivedAt: null, children: [arch({ key: 'rC1', archivedAt: null, children: [] }, 5), { key: 'rC2', archivedAt: null, children: [] }] },
    { key: 'rB', taskId: 'b', archivedAt: null, children: [] },
  ];
  const scope = [{ graphId: 'g', graphName: 'G', taskIds: ['a', 'b'] }];
  const hidden = scopedTreeGroups(roots, scope, { showArchived: false });
  assert.deepEqual(hidden[0].roots.map(r => [r.key, (r.children || []).map(c => c.key)]), [['rA', ['rC2']], ['rB', []]], 'archived root hidden and archived L2 child pruned');
  const shown = scopedTreeGroups(roots, scope, { showArchived: true });
  assert.deepEqual(shown[0].roots.map(r => [r.key, (r.children || []).map(c => c.key)]), [['rArch', []], ['rA', ['rC1', 'rC2']], ['rB', []]], 'showArchived restores archived rows');
  assert.equal(roots[1].children.length, 2, 'input children are never mutated');
  assert.equal(roots[0].archivedAt, 1700000000001, 'input root is not mutated');
});

test('tab counts: task roots honour scope + showArchived; solo roots honour showClosed + showArchived', () => {
  const roots = [
    arch({ key: 'r1', taskId: 'a', children: [] }),
    { key: 'r2', taskId: 'a', children: [] },
    { key: 'r3', taskId: 'b', children: [] },
    { key: 'r4', taskId: 'x', children: [] },
  ];
  const scope = [{ graphId: 'g', graphName: 'G', taskIds: ['a', 'b'] }];
  assert.equal(countTaskTabRoots(roots, scope), 2, 'archived root hidden by default, only scoped tasks counted');
  assert.equal(countTaskTabRoots(roots, scope, { showArchived: true }), 3);
  assert.equal(countTaskTabRoots(roots, []), 0);

  const chats = [
    { key: 'c1', state: 'idle', archivedAt: null },
    { key: 'c2', state: 'closed', archivedAt: null },
    { key: 'c3', state: 'failed', archivedAt: null },
    { key: 'c4', state: 'running', archivedAt: 123 },
  ];
  assert.equal(countSoloTabRoots(chats, { showClosed: false, showArchived: false }), 1, 'ended chats and archived chats hidden by default');
  assert.equal(countSoloTabRoots(chats, { showClosed: true, showArchived: false }), 3);
  assert.equal(countSoloTabRoots(chats, { showClosed: false, showArchived: true }), 2);
  assert.equal(countSoloTabRoots(chats, { showClosed: true, showArchived: true }), 4);
});
