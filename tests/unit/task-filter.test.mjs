/* 任务页筛选规则（状态多选 + 聚焦档位，代码内沿用 zen 命名；两个控件联动）与偏好迁移的纯函数守卫。规则真身在 src/shared/task-filter.ts。 */
/* 联动模型（2026-12-15 Geeson 拍板）：
   - 关 = 下拉全勾，或下拉被手动改成任意非「待办三件套」的组合；
   - 待办 ≡ 下拉恰好等于 {未开始, 进行中, 暂停中}（点按钮进档时下拉同步成这 3 个；手动改成别的组合自动回关）；
   - 待推进 = 只看带任一关注标记的任务，下拉保持原勾选但被锁定，回关后恢复可改。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../../lib/client/lib/task-logic.js';
import { TASK_STATUSES, taskStatusOf } from '../../lib/shared/status.js';

const task = (status, attention = []) => ({ status, attention });
const T = { ns: task('todo'), run: task('running'), paused: task('paused'), done: task('done'), term: task('terminated') };
const ALL = [...TASK_STATUSES], TODO = ['not_started', 'running', 'paused'];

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

test('focus todo and focus: filtering by mode does not depend on the stored status selection', () => {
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

test('focus cycles off -> todo -> focus -> off', () => {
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

test('select all: checks every status; already-all is a no-op so the dropdown can never end up empty', () => {
  for (const set of [[], ['running'], ['completed', 'not_started'], TODO, ['paused', 'terminated', 'running', 'completed', 'not_started']]) {
    assert.deepEqual(f.toggleAllStatuses(set), ALL, `select all from ${JSON.stringify(set)} -> all five in enum order`);
  }
  assert.deepEqual(f.toggleAllStatuses(ALL), ALL, 'select all while everything is checked returns the same set');
  assert.notEqual(f.toggleAllStatuses(ALL), ALL, 'select all always returns a new array, never the stored one');
  const last = f.toggleStatus(['running', 'paused'], 'paused');
  assert.deepEqual(f.toggleAllStatuses([last[0]]), ALL, 'after unchecking down to one, select all restores everything');
});

test('focus linkage rule 1+2: the todo mode is exactly the todo status set; any other manual combination is off', () => {
  assert.ok(f.isTodoStatusSet(TODO) && f.isTodoStatusSet(['paused', 'not_started', 'running']), 'order does not matter');
  for (const set of [ALL, ['not_started'], ['running', 'paused'], ['not_started', 'running', 'completed'], ['completed', 'terminated'], ['not_started', 'running', 'paused', 'completed', 'terminated']]) {
    assert.ok(!f.isTodoStatusSet(set), `${JSON.stringify(set)} is not the todo set`);
  }
  /* 关 = 全勾，或手动改成任意非三件套组合。 */
  for (const set of [ALL, ['running'], ['completed', 'terminated'], ['not_started', 'completed']]) assert.equal(f.zenAfterStatusChange('off', set), 'off', `manually picking ${JSON.stringify(set)} stays off`);
  for (const set of [ALL, ['running'], ['not_started', 'running', 'completed']]) assert.equal(f.zenAfterStatusChange('todo', set), 'off', `manually picking ${JSON.stringify(set)} while in todo drops back to off`);
  /* 手动恰好勾成三件套 → 进待办（从关或从待办改回来都是待办）。 */
  assert.equal(f.zenAfterStatusChange('off', TODO), 'todo');
  assert.equal(f.zenAfterStatusChange('todo', TODO), 'todo');
  /* 全部取消到空不可能发生（toggleStatus 至少留一个）；万一传入空集按「别的组合」回关。 */
  assert.equal(f.zenAfterStatusChange('todo', []), 'off');
  /* 两个控件同义：待办档位的可见任务 ≡ 下拉为三件套且档位为关时的可见任务。 */
  for (const t of [T.ns, T.run, T.paused, T.done, T.term]) assert.equal(f.matchesTaskFilter(t, TODO, 'todo'), f.matchesTaskFilter(t, TODO, 'off'), `${t.status} is shown the same way by todo mode and by the equivalent dropdown`);
});

test('focus linkage rule 3: the button syncs the dropdown when entering todo and keeps it while entering / leaving follow-up', () => {
  const off = { statusSet: ['running', 'completed'], zenMode: 'off' }, kept = ['running', 'completed'];
  const todo = f.nextFilterOnZenClick(off);
  assert.deepEqual(todo, { statusSet: TODO, zenMode: 'todo' }, 'off -> todo: the dropdown becomes exactly the three todo statuses');
  const focus = f.nextFilterOnZenClick(todo);
  assert.deepEqual(focus, { statusSet: TODO, zenMode: 'focus' }, 'todo -> focus: the dropdown selection is kept, only the mode changes');
  assert.deepEqual(f.nextFilterOnZenClick(focus), { statusSet: TODO, zenMode: 'off' }, 'focus -> off: the dropdown is handed back unchanged and editable');
  /* 待推进档里下拉被锁：即使有人往规则里塞一个新勾选，档位也不退。 */
  for (const set of [ALL, TODO, ['running']]) assert.equal(f.zenAfterStatusChange('focus', set), 'focus', `status change to ${JSON.stringify(set)} cannot leave focus by itself`);
  /* 锁定期间下拉原勾选对过滤不起作用（只看关注标记），回关后立即生效。 */
  const flaggedDone = task('done', ['ask_pending']), unflaggedRunning = task('running');
  assert.ok(f.matchesTaskFilter(flaggedDone, kept, 'focus') && !f.matchesTaskFilter(unflaggedRunning, kept, 'focus'), 'follow-up filters by attention flags only');
  assert.ok(f.matchesTaskFilter(unflaggedRunning, kept, 'off') && !f.matchesTaskFilter(task('not_started'), kept, 'off'), 'back in off, the kept selection applies again');
  /* 从非三件套的勾选出发走 todo→focus→off：下拉原勾选全程不变。 */
  const fromFocus = f.nextFilterOnZenClick({ statusSet: kept, zenMode: 'focus' }), fromTodo = f.nextFilterOnZenClick({ statusSet: kept, zenMode: 'todo' });
  assert.deepEqual(fromFocus, { statusSet: kept, zenMode: 'off' }, 'focus -> off keeps a non-todo selection');
  assert.deepEqual(fromTodo, { statusSet: kept, zenMode: 'focus' }, 'todo -> focus keeps whatever the dropdown holds');
  assert.deepEqual(f.nextFilterOnZenClick(fromTodo), { statusSet: kept, zenMode: 'off' });
  /* 循环一周回到出发点。 */
  const round = f.nextFilterOnZenClick(f.nextFilterOnZenClick(f.nextFilterOnZenClick(off)));
  assert.deepEqual(round, { statusSet: TODO, zenMode: 'off' }, 'three clicks end in off with the todo selection still checked');
  assert.deepEqual(off, { statusSet: kept, zenMode: 'off' }, 'the input state object is not mutated');
});

test('prefs migration unchanged + reconcile: contradictory stored combos are normalised, consistent ones untouched', () => {
  /* 旧偏好迁移不变（readTaskFilterPrefs 原样保留）。 */
  assert.deepEqual(f.readTaskFilterPrefs({ zen: true }), { statusSet: ALL, zenMode: 'todo' }, 'legacy zen:true still reads as todo with the old all-selection');
  assert.deepEqual(f.readTaskFilterPrefs({ filter: 'paused', zen: true }), { statusSet: ['paused'], zenMode: 'todo' }, 'legacy filter + zen still migrate as before');
  assert.deepEqual(f.readTaskFilterPrefs({ statusSet: ['running'], zenMode: 'focus' }), { statusSet: ['running'], zenMode: 'focus' }, 'new fields win as before');
  /* 读入后的自洽归一（reconcileTaskFilter）。 */
  assert.deepEqual(f.reconcileTaskFilter({ statusSet: ALL, zenMode: 'todo' }), { statusSet: TODO, zenMode: 'todo' }, 'old independent todo mode: dropdown becomes the three todo statuses');
  assert.deepEqual(f.reconcileTaskFilter({ statusSet: ['paused'], zenMode: 'todo' }), { statusSet: TODO, zenMode: 'todo' }, 'todo mode wins over a stale dropdown selection');
  assert.deepEqual(f.reconcileTaskFilter({ statusSet: TODO, zenMode: 'off' }), { statusSet: TODO, zenMode: 'todo' }, 'a dropdown that is exactly the todo set means todo');
  assert.deepEqual(f.reconcileTaskFilter({ statusSet: ALL, zenMode: 'off' }), { statusSet: ALL, zenMode: 'off' });
  assert.deepEqual(f.reconcileTaskFilter({ statusSet: ['running'], zenMode: 'off' }), { statusSet: ['running'], zenMode: 'off' });
  assert.deepEqual(f.reconcileTaskFilter({ statusSet: ['completed'], zenMode: 'focus' }), { statusSet: ['completed'], zenMode: 'focus' }, 'follow-up keeps the stored dropdown selection');
  /* 归一结果满足联动不变量：非待推进时 档位 ≡ zenAfterStatusChange 的推导。 */
  for (const st of [f.reconcileTaskFilter(f.readTaskFilterPrefs({ zen: true })), f.reconcileTaskFilter(f.readTaskFilterPrefs({})), f.reconcileTaskFilter(f.readTaskFilterPrefs({ statusSet: ['not_started', 'running', 'paused'] }))]) {
    assert.equal(st.zenMode, f.zenAfterStatusChange('off', st.statusSet), JSON.stringify(st));
  }
  /* 清除筛选：下拉、聚焦、搜索一起复位（resetTaskFilter 给出下拉全勾 + 关）。 */
  assert.deepEqual(f.resetTaskFilter(), { statusSet: ALL, zenMode: 'off' });
  assert.equal(f.zenAfterStatusChange('focus', f.resetTaskFilter().statusSet), 'focus', 'clearing must set the mode explicitly (the dropdown rule alone cannot leave follow-up)');
});
