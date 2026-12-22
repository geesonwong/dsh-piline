/* 任务页筛选规则（状态多选 + 「未完成」快捷项 + 单状态聚焦）与偏好迁移的纯函数守卫。
   规则真身在 src/client/lib/task-logic.ts（零依赖、可单测）。
   - 未完成 = 未开始 + 进行中 + 暂停中（INCOMPLETE_STATUSES）；「未完成」「全选」在选中集合正好等于它时置灰。
   - 聚焦：未开始 / 进行中两项后面的聚焦按钮只保留该状态；已只选中该状态时再点恢复全选。
   - 旧偏好中的 zenMode / zen 只在读入时迁移为状态集合，不再有聚焦档位。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../../lib/client/lib/task-logic.js';
import { TASK_STATUSES, taskStatusOf } from '../../lib/shared/status.js';

const task = (status, attention = []) => ({ status, attention });
const T = { ns: task('todo'), run: task('running'), paused: task('paused'), done: task('done'), term: task('terminated') };
const ALL = [...TASK_STATUSES], INCOMPLETE = ['not_started', 'running', 'paused'];

test('status multi-select: checked statuses pass, unchecked are hidden; full selection filters nothing', () => {
  for (const st of TASK_STATUSES) {
    const t = task(st);
    assert.ok(f.matchesTaskFilter(t, ALL), `${st} passes when everything is checked`);
    assert.ok(f.matchesTaskFilter(t, [st]), `${st} passes when only it is checked`);
    assert.ok(!f.matchesTaskFilter(t, ALL.filter(x => x !== st)), `${st} is hidden when unchecked`);
  }
  assert.ok(f.matchesTaskFilter(T.ns, ['not_started', 'completed']) && f.matchesTaskFilter(T.done, ['not_started', 'completed']));
  assert.ok(!f.matchesTaskFilter(T.run, ['not_started', 'completed']));
  assert.ok(f.isAllStatuses(ALL) && !f.isAllStatuses(['running']));
  assert.equal(f.matchesTaskFilter.length, 2, 'matchesTaskFilter takes exactly (task, statusSet)');
  assert.ok(!f.matchesTaskFilter(task('done', ['ask_pending']), ['not_started']), 'attention flags no longer bypass the status selection');
});

test('status multi-select: the last checked status cannot be unchecked', () => {
  assert.deepEqual(f.toggleStatus(['running'], 'running'), ['running'], 'unchecking the only checked box is a no-op');
  assert.deepEqual(f.toggleStatus(['running', 'paused'], 'running'), ['paused']);
  assert.deepEqual(f.toggleStatus(ALL, 'completed'), ['not_started', 'running', 'paused', 'terminated'], 'order follows the enum');
  assert.deepEqual(f.toggleStatus(ALL, 'terminated'), ['not_started', 'running', 'paused', 'completed']);
  assert.deepEqual(f.toggleStatus(['running', 'paused'], 'terminated'), ['running', 'paused', 'terminated'], 'checking an unchecked box adds it in enum order');
  assert.deepEqual(f.toggleStatus(f.toggleStatus(ALL, 'terminated'), 'terminated'), ALL, 'uncheck then re-check is a round trip');
  assert.deepEqual(f.toggleStatus(['paused'], 'not_started'), ['not_started', 'paused'], 'adding keeps the enum order, not the click order');
});

test('incomplete quick filter: exactly not_started + running + paused, order independent', () => {
  assert.deepEqual([...f.INCOMPLETE_STATUSES], INCOMPLETE);
  assert.ok(f.isIncompleteStatusSet(INCOMPLETE));
  assert.ok(f.isIncompleteStatusSet(['paused', 'not_started', 'running']), 'order does not matter');
  for (const set of [ALL, ['not_started'], ['running', 'paused'], ['not_started', 'running', 'completed'], ['completed', 'terminated'], []]) {
    assert.ok(!f.isIncompleteStatusSet(set), `${JSON.stringify(set)} is not the incomplete set`);
  }
  /* 「全选」与「未完成」是两组不同的集合：互不误判。 */
  assert.ok(f.isAllStatuses(ALL) && !f.isIncompleteStatusSet(ALL));
  assert.ok(!f.isAllStatuses(INCOMPLETE) && f.isIncompleteStatusSet(INCOMPLETE));
  /* 可筛选性：未完成三件套留下未开始/进行中/暂停中，隐藏已完成/已终止。 */
  for (const t of [T.ns, T.run, T.paused]) assert.ok(f.matchesTaskFilter(t, [...f.INCOMPLETE_STATUSES]), `${t.status} shown`);
  for (const t of [T.done, T.term]) assert.ok(!f.matchesTaskFilter(t, [...f.INCOMPLETE_STATUSES]), `${t.status} hidden`);
});

test('focus only status: keeps just that status; clicking again when already focused restores all', () => {
  assert.deepEqual(f.focusOnlyStatus(ALL, 'not_started'), ['not_started']);
  assert.deepEqual(f.focusOnlyStatus(['not_started', 'running', 'paused'], 'running'), ['running']);
  assert.deepEqual(f.focusOnlyStatus(['completed', 'running'], 'running'), ['running'], 'drops every other checked status');
  assert.deepEqual(f.focusOnlyStatus(['not_started'], 'running'), ['running'], 'switch focus from one status to another');
  assert.deepEqual(f.focusOnlyStatus(['not_started'], 'not_started'), ALL, 'already focused -> restore all statuses');
  assert.deepEqual(f.focusOnlyStatus(['running'], 'running'), ALL, 'already focused -> restore all statuses');
  const stored = ['running'];
  f.focusOnlyStatus(stored, 'running');
  assert.deepEqual(stored, ['running'], 'input array is not mutated');
});

test('resetTaskFilter restores every status', () => {
  assert.deepEqual(f.resetTaskFilter(), { statusSet: ALL });
  assert.notEqual(f.resetTaskFilter().statusSet, ALL, 'returns a fresh array');
});

test('prefs migration: legacy filter / zen are read, new fields win, junk falls back to all', () => {
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'running' }), { statusSet: ['running'] }, "legacy filter:'running'");
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'all' }), { statusSet: ALL });
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'pending' }), { statusSet: ALL }, 'unknown legacy filter falls back to all');
  assert.deepEqual(f.readTaskFilterPrefs({ zen: true }), { statusSet: INCOMPLETE }, 'legacy zen:true -> incomplete trio');
  assert.deepEqual(f.readTaskFilterPrefs({ zenMode: 'todo' }), { statusSet: INCOMPLETE }, "legacy zenMode:'todo' -> incomplete trio");
  assert.deepEqual(f.readTaskFilterPrefs({ zenMode: 'focus' }), { statusSet: ALL }, "legacy zenMode:'focus' -> all statuses");
  assert.deepEqual(f.readTaskFilterPrefs({ zen: false }), { statusSet: ALL });
  assert.deepEqual(f.readTaskFilterPrefs({ zenMode: 'bogus' }), { statusSet: ALL }, 'bogus legacy mode falls back to all');
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'paused', zen: true, attention: ['ask_pending'] }), { statusSet: INCOMPLETE }, 'legacy filter/attention are overridden by zen:true');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['completed', 'terminated'], zenMode: 'focus' }), { statusSet: ['completed', 'terminated'] }, 'statusSet array wins over zenMode focus');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['completed'], zenMode: 'focus', filter: 'running', zen: true }), { statusSet: ['completed'] }, 'statusSet array wins over all legacy fields');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['completed'], zenMode: 'todo' }), { statusSet: ['completed'] }, 'statusSet array wins over zenMode todo');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: [], zenMode: 'bogus' }), { statusSet: ALL }, 'empty set falls back to all');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['nope', 'running'] }), { statusSet: ['running'] }, 'unknown statuses are dropped');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['nope'] }), { statusSet: ALL }, 'all unknown statuses fall back to all');
  assert.deepEqual(f.readTaskFilterPrefs(null), { statusSet: ALL });
  assert.deepEqual(f.readTaskFilterPrefs(undefined), { statusSet: ALL });
  for (const prefs of [{ statusSet: ['running'] }, { zen: true }, { zenMode: 'focus' }, null]) {
    assert.ok(!('zenMode' in f.readTaskFilterPrefs(prefs)), `readTaskFilterPrefs result must not carry zenMode (${JSON.stringify(prefs)})`);
  }
});

test('filter accepts both Host legacy view names and enum values', () => {
  assert.equal(taskStatusOf({ status: 'todo' }), 'not_started');
  assert.equal(taskStatusOf({ status: 'done' }), 'completed');
  assert.ok(f.matchesTaskFilter({ status: 'not_started' }, ['not_started']) && f.matchesTaskFilter({ status: 'todo' }, ['not_started']));
  assert.ok(f.matchesTaskFilter({ status: 'completed' }, []) === false);
  assert.deepEqual(f.normalizeStatusSet(['terminated', 'bogus']), ['terminated']);
  assert.deepEqual(f.normalizeStatusSet('nope'), ALL);
});

test('select all: checks every status; already-all is a no-op so the dropdown can never end up empty', () => {
  for (const set of [[], ['running'], ['completed', 'not_started'], INCOMPLETE, ['paused', 'terminated', 'running', 'completed', 'not_started']]) {
    assert.deepEqual(f.toggleAllStatuses(set), ALL, `select all from ${JSON.stringify(set)} -> all five in enum order`);
  }
  assert.deepEqual(f.toggleAllStatuses(ALL), ALL, 'select all while everything is checked returns the same set');
  assert.notEqual(f.toggleAllStatuses(ALL), ALL, 'select all always returns a new array, never the stored one');
  const last = f.toggleStatus(['running', 'paused'], 'paused');
  assert.deepEqual(f.toggleAllStatuses([last[0]]), ALL, 'after unchecking down to one, select all restores everything');
});

test('removed zen/focus exports are gone', () => {
  for (const name of ['ZEN_MODES', 'ZEN_MODE_LABEL', 'ZEN_TODO_STATUSES', 'isZenMode', 'isTodoStatusSet', 'nextZenMode', 'nextFilterOnZenClick', 'zenAfterStatusChange', 'reconcileTaskFilter', 'hasAttention']) {
    assert.ok(!(name in f), `${name} export must be removed from task-logic`);
  }
});

/* ===== T020：版本 / 模块 / 优先级多选筛选与状态筛选叠加 ===== */
const NONE = f.FILTER_NONE;
const t20 = (id, o = {}) => ({ id, status: o.status ?? 'running', cycle: o.cycle, module: o.module, priority: o.priority, updatedAt: o.updatedAt ?? '2026-01-01T00:00:00Z' });

test('T020 taskFilterValue: blank cycle / module and unparsable priority map to __none__', () => {
  assert.equal(f.taskFilterValue(t20('a'), 'cycle'), NONE);
  assert.equal(f.taskFilterValue(t20('a', { cycle: '  ' }), 'cycle'), NONE);
  assert.equal(f.taskFilterValue(t20('a', { cycle: ' v0.4.0 ' }), 'cycle'), 'v0.4.0', 'trimmed, leading v kept as written');
  assert.equal(f.taskFilterValue(t20('a'), 'module'), NONE);
  assert.equal(f.taskFilterValue(t20('a', { module: '任务页' }), 'module'), '任务页');
  assert.equal(f.taskFilterValue(t20('a'), 'priority'), NONE);
  assert.equal(f.taskFilterValue(t20('a', { priority: '2' }), 'priority'), '2');
  assert.equal(f.taskFilterValue(t20('a', { priority: 0 }), 'priority'), '0');
  assert.equal(f.taskFilterValue(t20('a', { priority: 9 }), 'priority'), NONE, 'out of range is unparsable');
  assert.equal(f.taskFilterValue(null, 'cycle'), NONE);
});

test('T020 matchesTaskListFilter: nothing selected = no restriction; selections intersect', () => {
  const all = f.resetTaskListFilter();
  assert.deepEqual(all, { statusSet: ALL, cycle: [], module: [], priority: [] });
  const tasks = [t20('a', { cycle: '0.7', module: 'X', priority: 1 }), t20('b', { cycle: 'v0.4.0', priority: 3 }), t20('c', { module: 'Y', status: 'completed' })];
  assert.ok(tasks.every(t => f.matchesTaskListFilter(t, all)), 'no selection keeps every task');
  assert.deepEqual(tasks.filter(t => f.matchesTaskListFilter(t, { ...all, cycle: ['0.7'] })).map(t => t.id), ['a'], 'exact spelling: v0.7 is not folded into 0.7');
  assert.deepEqual(tasks.filter(t => f.matchesTaskListFilter(t, { ...all, module: [NONE] })).map(t => t.id), ['b'], 'empty module is selected through __none__');
  assert.deepEqual(tasks.filter(t => f.matchesTaskListFilter(t, { ...all, priority: ['1', '3'] })).map(t => t.id), ['a', 'b']);
  assert.deepEqual(tasks.filter(t => f.matchesTaskListFilter(t, { ...all, cycle: ['0.7', 'v0.4.0'], priority: ['3'] })).map(t => t.id), ['b'], 'cycle AND priority');
  assert.deepEqual(tasks.filter(t => f.matchesTaskListFilter(t, { ...all, statusSet: ['completed'], module: ['Y'] })).map(t => t.id), ['c'], 'status AND module');
  assert.equal(f.matchesTaskListFilter(t20('a', { priority: 1 }), { ...all, priority: [NONE] }), false, 'a real priority never matches __none__');
});

test('T020 toggling every value back on equals selecting nothing', () => {
  const a = t20('a', { cycle: '0.7' }), b = t20('b', { cycle: 'v0.4' }), c = t20('c');
  const allValues = [NONE, '0.7', 'v0.4'];
  assert.ok([a, b, c].every(t => f.matchesTaskListFilter(t, { ...f.resetTaskListFilter(), cycle: allValues })), 'all selected = unrestricted');
  assert.deepEqual(f.toggleListValue([], 'x'), ['x']); assert.deepEqual(f.toggleListValue(['x'], 'x'), []); assert.deepEqual(f.toggleListValue(['x'], 'y'), ['x', 'y']);
  assert.equal(f.isTaskListFilterActive(f.resetTaskListFilter()), false);
  assert.equal(f.isTaskListFilterActive({ ...f.resetTaskListFilter(), priority: ['0'] }), true);
  assert.equal(f.isTaskListFilterActive({ ...f.resetTaskListFilter(), statusSet: ['running'] }), true);
});

test('T020 readTaskListFilterPrefs: new fields default empty, junk is dropped, status logic untouched', () => {
  assert.deepEqual(f.readTaskListFilterPrefs(undefined), { statusSet: ALL, cycle: [], module: [], priority: [] });
  assert.deepEqual(f.readTaskListFilterPrefs({ filter: 'running' }), { statusSet: ['running'], cycle: [], module: [], priority: [] });
  assert.deepEqual(f.readTaskListFilterPrefs({ cycle: ['0.7', 0.7, '', '0.7'], module: 'nope', priority: [null, '2'] }), { statusSet: ALL, cycle: ['0.7'], module: [], priority: ['2'] });
});

test('T020 taskFilterOptions: counts per value in group order with __none__ last', () => {
  const tasks = [t20('a', { cycle: 'v0.3.0' }), t20('b', { cycle: '0.7' }), t20('c', { cycle: '0.7' }), t20('d'), t20('e', { priority: 4 }), t20('f', { priority: 0 })];
  assert.deepEqual(f.taskFilterOptions(tasks, 'cycle'), [{ value: '0.7', count: 2 }, { value: 'v0.3.0', count: 1 }, { value: NONE, count: 3 }]);
  assert.deepEqual(f.taskFilterOptions(tasks, 'module'), [{ value: NONE, count: 6 }]);
  assert.deepEqual(f.taskFilterOptions(tasks, 'priority'), [{ value: '0', count: 1 }, { value: '4', count: 1 }, { value: NONE, count: 4 }]);
  assert.deepEqual(f.taskFilterOptions([], 'cycle'), []);
});
