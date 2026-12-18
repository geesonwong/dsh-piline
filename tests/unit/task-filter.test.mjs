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
