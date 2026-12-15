/* 任务页筛选规则（状态多选 + ZEN 档位）与偏好迁移的纯函数守卫。规则真身在 src/shared/task-filter.ts。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../../lib/shared/task-filter.js';
import { TASK_STATUSES, taskStatusOf } from '../../lib/shared/status.js';

const task = (status, attention = []) => ({ status, attention });
const T = { ns: task('todo'), run: task('running'), paused: task('paused'), done: task('done'), term: task('terminated') };
const ALL = [...TASK_STATUSES];

test('status multi-select: checked statuses pass, unchecked are hidden; full selection filters nothing', () => {
  for (const st of TASK_STATUSES) {
    const t = task(st);
    assert.ok(f.matchesTaskFilter(t, ALL, 'off'), `${st} passes when everything is checked`);
    assert.ok(f.matchesTaskFilter(t, [st], 'off'), `${st} passes when only it is checked`);
    assert.ok(!f.matchesTaskFilter(t, ALL.filter(x => x !== st), 'off'), `${st} is hidden when unchecked`);
  }
  assert.ok(f.matchesTaskFilter(T.ns, ['not_started', 'completed'], 'off') && f.matchesTaskFilter(T.done, ['not_started', 'completed'], 'off'));
  assert.ok(!f.matchesTaskFilter(T.run, ['not_started', 'completed'], 'off'));
  assert.ok(f.isAllStatuses(ALL) && !f.isAllStatuses(['running']));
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

test('ZEN todo and focus override the status multi-select', () => {
  for (const set of [ALL, ['completed'], ['terminated', 'completed'], ['running']]) {
    for (const t of [T.ns, T.run, T.paused]) assert.ok(f.matchesTaskFilter(t, set, 'todo'), `todo keeps ${t.status} regardless of statusSet ${set}`);
    for (const t of [T.done, T.term]) assert.ok(!f.matchesTaskFilter(t, set, 'todo'), `todo drops ${t.status} regardless of statusSet ${set}`);
  }
  const flagged = [task('done', ['ask_pending']), task('todo', ['owner_unavailable']), task('running', ['awaiting_confirm', 'rework_limit'])];
  const unflagged = [T.ns, T.run, T.paused, T.done, T.term, task('done', []), { status: 'running' }, { status: 'running', attention: 'ask_pending' }];
  for (const set of [ALL, ['not_started']]) {
    for (const t of flagged) assert.ok(f.matchesTaskFilter(t, set, 'focus'), `focus keeps flagged ${t.status} regardless of statusSet ${set}`);
    for (const t of unflagged) assert.ok(!f.matchesTaskFilter(t, set, 'focus'), `focus hides unflagged ${t.status}`);
  }
  assert.ok(!f.matchesTaskFilter(task('done', ['made_up']), ALL, 'focus'), 'unknown attention flags do not count');
});

test('ZEN cycles off -> todo -> focus -> off', () => {
  assert.equal(f.nextZenMode('off'), 'todo');
  assert.equal(f.nextZenMode('todo'), 'focus');
  assert.equal(f.nextZenMode('focus'), 'off');
  assert.deepEqual(f.resetTaskFilter(), { statusSet: ALL, zenMode: 'off' });
});

test('prefs migration: legacy filter / zen are read, new fields win, junk falls back to all + off', () => {
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'running' }), { statusSet: ['running'], zenMode: 'off' }, "legacy filter:'running'");
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'all' }), { statusSet: ALL, zenMode: 'off' });
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'pending' }), { statusSet: ALL, zenMode: 'off' }, 'unknown legacy filter falls back to all');
  assert.deepEqual(f.readTaskFilterPrefs({ zen: true }), { statusSet: ALL, zenMode: 'todo' }, 'legacy zen:true -> todo');
  assert.deepEqual(f.readTaskFilterPrefs({ zen: false }), { statusSet: ALL, zenMode: 'off' });
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'paused', zen: true, attention: ['ask_pending'] }), { statusSet: ['paused'], zenMode: 'todo' }, 'legacy attention list is dropped');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['completed', 'terminated'], zenMode: 'focus' }), { statusSet: ['completed', 'terminated'], zenMode: 'focus' });
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['completed'], zenMode: 'focus', filter: 'running', zen: true }), { statusSet: ['completed'], zenMode: 'focus' }, 'new fields take precedence over legacy');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: [], zenMode: 'bogus' }), { statusSet: ALL, zenMode: 'off' }, 'empty set / bogus mode fall back');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['nope', 'running'] }), { statusSet: ['running'], zenMode: 'off' }, 'unknown statuses are dropped');
  assert.deepEqual(f.readTaskFilterPrefs(null), { statusSet: ALL, zenMode: 'off' });
  assert.deepEqual(f.readTaskFilterPrefs(undefined), { statusSet: ALL, zenMode: 'off' });
});

test('filter accepts both Host legacy view names and enum values', () => {
  assert.equal(taskStatusOf({ status: 'todo' }), 'not_started');
  assert.equal(taskStatusOf({ status: 'done' }), 'completed');
  assert.ok(f.matchesTaskFilter({ status: 'not_started' }, ['not_started'], 'off') && f.matchesTaskFilter({ status: 'todo' }, ['not_started'], 'off'));
  assert.ok(f.matchesTaskFilter({ status: 'completed' }, [], 'focus') === false);
  assert.deepEqual(f.normalizeStatusSet(['terminated', 'bogus']), ['terminated']);
  assert.deepEqual(f.normalizeStatusSet('nope'), ALL);
});
