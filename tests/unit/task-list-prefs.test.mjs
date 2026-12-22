// 任务列表手风琴偏好、负责人会话解析与归档标记纯逻辑守卫（由原 tree-scope 中仍在使用的部分改写）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isArchived, ownerSessionIdOf, readOpenTaskId, toggleOpenTaskId, readTaskGroupPrefs, readTaskListFilterPrefs, TASK_GROUP_MODES } from '../../lib/client/lib/task-logic.js';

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

test('ownerSessionIdOf: task l1SessionId wins, otherwise the task owner / L1 instance session is used', () => {
  assert.equal(ownerSessionIdOf({ id: 't1', l1SessionId: 'sess-row' }, []), 'sess-row');
  assert.equal(ownerSessionIdOf({ id: 't1' }, [{ taskId: 't1', kind: 'L2', sessionId: 'sess-l2' }, { taskId: 't1', kind: 'L1', sessionId: 'sess-l1' }]), 'sess-l1');
  assert.equal(ownerSessionIdOf({ id: 't1' }, [{ taskId: 't1', kind: 'L2', sessionId: 'sess-l2' }, { taskId: 't1', isTaskOwner: 1, sessionId: 'sess-owner' }]), 'sess-owner');
  assert.equal(ownerSessionIdOf({ id: 't1' }, [{ taskId: 't2', kind: 'L1', sessionId: 'sess-other' }]), null, 'other task instances do not match');
  assert.equal(ownerSessionIdOf({ id: 't1' }, [{ taskId: 't1', kind: 'L1', sessionId: null }]), null, 'owner without a runtime session stays unclickable');
  assert.equal(ownerSessionIdOf({ id: 't1', l1SessionId: '  ' }, [{ taskId: 't1', kind: 'L1', sessionId: 'sess-l1' }]), 'sess-l1', 'blank task field falls back');
  assert.equal(ownerSessionIdOf(null, []), null);
  assert.equal(ownerSessionIdOf({ id: 't1' }, null), null);
});

test('isArchived: null / undefined archivedAt is not archived; any other value is an archive marker', () => {
  assert.equal(isArchived({ archivedAt: null }), false);
  assert.equal(isArchived({}), false);
  assert.equal(isArchived({ archivedAt: 1700000000000 }), true);
});

/* ===== T020：分组模式、方向与三列筛选按工作区偏好读写 ===== */
test('T020 group prefs: default workflow/asc for fresh or junk prefs; valid values are kept', () => {
  assert.deepEqual(readTaskGroupPrefs(undefined), { mode: 'workflow', dir: 'asc' });
  assert.deepEqual(readTaskGroupPrefs({}), { mode: 'workflow', dir: 'asc' });
  assert.deepEqual(readTaskGroupPrefs({ groupMode: 'bogus', groupDir: 'sideways' }), { mode: 'workflow', dir: 'asc' });
  assert.deepEqual(readTaskGroupPrefs({ groupMode: 'cycle' }), { mode: 'cycle', dir: 'asc' });
  assert.deepEqual(readTaskGroupPrefs({ groupMode: 'none', groupDir: 'desc' }), { mode: 'none', dir: 'desc' });
  for (const mode of TASK_GROUP_MODES) assert.equal(readTaskGroupPrefs({ groupMode: mode }).mode, mode);
  assert.deepEqual(readTaskGroupPrefs(null), { mode: 'workflow', dir: 'asc' }, 'default grouping = by workflow (same as before T020)');
});

test('T020 list filter prefs: old prefs without the new fields read as no restriction', () => {
  const base = { statusSet: ['running'], query: 'x', view: 'pipeline', opened: ['g1'], closed: [], tasks: [] };
  assert.deepEqual(readTaskListFilterPrefs(base), { statusSet: ['running'], cycle: [], module: [], priority: [] });
  assert.deepEqual(readTaskListFilterPrefs({ ...base, cycle: ['0.7'], module: ['任务页'], priority: ['1'] }), { statusSet: ['running'], cycle: ['0.7'], module: ['任务页'], priority: ['1'] });
});
