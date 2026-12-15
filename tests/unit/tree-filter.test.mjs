/* Agent 树默认收口规则与筛选的纯逻辑守卫（src/client/features/agents/treeFilter.ts → lib/client/features/agents/treeFilter.js）。
   ① 默认范围：所属任务未收口（未开始 / 进行中 / 暂停中）的根显示，已收口（已完成 / 已终止）的隐藏，勾选后显示；
      任务状态优先取任务表（经 taskStatusOf，兼容旧 UI 名 todo / done），表里没有时退回 Host 的 taskClosed；
      给了任务表时，所属任务不在表里的根（已归档）无论勾不勾都不显示。
   ② 筛选：All 不过滤；Completed = closed 或 failed；其余按会话状态相等。③ 计数只按五个会话枚举。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTreeShowClosed, rootTaskClosed, visibleTreeRoots, matchesTreeState, countTreeStates, pruneTree } from '../../lib/client/features/agents/treeFilter.js';

const root = (id, taskId, extra = {}) => ({ key: id, taskId, children: [], ...extra });
const T = (id, status) => ({ id, status });
const byId = (...tasks) => new Map(tasks.map(t => [String(t.id), t]));

test('normalizeTreeShowClosed: only literal true is checked (old prefs without the field default to unchecked)', () => {
  assert.equal(normalizeTreeShowClosed(true), true);
  for (const v of [undefined, null, false, 'true', '1', 1, {}, []]) assert.equal(normalizeTreeShowClosed(v), false, `${JSON.stringify(v)} → unchecked`);
});

test('default scope: open tasks (not_started / running / paused, also via legacy todo) are shown, closed ones hidden', () => {
  const tasks = byId(T('a', 'todo'), T('b', 'running'), T('c', 'paused'), T('d', 'done'), T('e', 'completed'), T('f', 'terminated'));
  const roots = [root('ra', 'a'), root('rb', 'b'), root('rc', 'c'), root('rd', 'd'), root('re', 'e'), root('rf', 'f')];
  assert.deepEqual(visibleTreeRoots(roots, { showClosed: false, taskById: tasks }).map(r => r.key), ['ra', 'rb', 'rc'], 'only sessions of open tasks by default');
  assert.deepEqual(visibleTreeRoots(roots, { showClosed: true, taskById: tasks }).map(r => r.key), ['ra', 'rb', 'rc', 'rd', 're', 'rf'], 'the checkbox brings completed / terminated task sessions back');
  assert.deepEqual(roots.map(r => r.key), ['ra', 'rb', 'rc', 'rd', 're', 'rf'], 'the input array is not mutated');
  assert.deepEqual(visibleTreeRoots([], { showClosed: false, taskById: tasks }), []);
});

test('task status source: the task list wins over the host flag; without a matching task the host taskClosed flag is used', () => {
  const tasks = byId(T('a', 'done'), T('b', 'running'));
  assert.equal(rootTaskClosed(root('ra', 'a', { taskClosed: false }), tasks), true, 'task list says completed → closed even if the host flag is stale');
  assert.equal(rootTaskClosed(root('rb', 'b', { taskClosed: true }), tasks), false, 'task list says running → open even if the host flag says closed');
  assert.equal(rootTaskClosed(root('rx', 'x', { taskClosed: true }), tasks), true, 'no matching task: host flag');
  assert.equal(rootTaskClosed(root('ry', 'y', { taskClosed: false }), tasks), false);
  assert.equal(rootTaskClosed(root('rz', 'z'), null), false, 'no task list and no flag → treated as open');
  assert.equal(rootTaskClosed(root('rz', 'z', { taskClosed: 'yes' }), null), false, 'only literal true counts');
  assert.deepEqual(visibleTreeRoots([root('r1', 'q', { taskClosed: true }), root('r2', 'w')], { showClosed: false }).map(r => r.key), ['r2'], 'without a task list the host flag alone drives the default scope');
});

test('archived tasks: a root whose task is not in the task list is never shown, with or without the checkbox', () => {
  const tasks = byId(T('a', 'running'), T('b', 'done'));
  const roots = [root('ra', 'a'), root('rb', 'b'), root('rx', 'archived'), root('ry', null)];
  assert.deepEqual(visibleTreeRoots(roots, { showClosed: false, taskById: tasks }).map(r => r.key), ['ra'], 'archived task sessions do not leak into the default view');
  assert.deepEqual(visibleTreeRoots(roots, { showClosed: true, taskById: tasks }).map(r => r.key), ['ra', 'rb'], 'nor into the show-closed view; a root without a task id is dropped too');
  const frozen = byId(T('a', 'done'));
  visibleTreeRoots([root('ra', 'a')], { showClosed: false, taskById: frozen });
  assert.equal(frozen.size, 1, 'the task list itself is never mutated');
});

test('filter matching: All passes everything, Completed = closed or failed, other filters compare the session state', () => {
  const states = ['planned', 'running', 'idle', 'closed', 'failed'];
  assert.deepEqual(states.filter(s => matchesTreeState(s, 'all')), states);
  assert.deepEqual(states.filter(s => matchesTreeState(s, 'closed')), ['closed', 'failed'], 'failed counts as Completed for filtering (its row still says Failed)');
  assert.deepEqual(states.filter(s => matchesTreeState(s, 'running')), ['running']);
  assert.equal(matchesTreeState('closed', 'idle'), false);
  assert.equal(matchesTreeState(undefined, 'running'), false);
  assert.equal(matchesTreeState(null, 'all'), true);
});

test('counts: only the five session enum keys, junk states ignored', () => {
  assert.deepEqual(countTreeStates([]), { planned: 0, running: 0, idle: 0, closed: 0, failed: 0 });
  assert.deepEqual(countTreeStates([{ state: 'running' }, { state: 'running' }, { state: 'closed' }, { state: 'failed' }, { state: 'idle' }, { state: 'done' }, { state: 'planned' }]),
    { planned: 1, running: 2, idle: 1, closed: 1, failed: 1 });
});

test('pruneTree: a root survives when it or a descendant matches; only matching branches are kept; a miss returns null', () => {
  const tree = { key: 'l1', state: 'idle', children: [{ key: 'a', state: 'running', children: [{ key: 'a1', state: 'idle' }] }, { key: 'b', state: 'idle', children: [] }] };
  const out = pruneTree(tree, n => matchesTreeState(n.state, 'running'));
  assert.deepEqual([out.key, ...out.children.map(c => c.key)], ['l1', 'a'], 'the root survives through its running child; the idle sibling is dropped');
  assert.deepEqual(out.children[0].children, [], 'the idle grandchild is dropped');
  assert.equal(tree.children.length, 2, 'the input tree is not mutated');
  assert.equal(pruneTree({ key: 'x', state: 'idle', children: [] }, n => n.state === 'running'), null);
  assert.equal(pruneTree({ key: 'x', state: 'running' }, n => n.state === 'running').children.length, 0, 'a matching node without children gets an empty children list');
});

/* ===== v29 直接对话（solo）根行：与任务根并列的独立根行，吃同一套筛选 / 收口规则 ===== */
import { SESSION_STATUSES } from '../../lib/shared/status.js';
import { chatTreeRoots, visibleChatRoots } from '../../lib/client/features/agents/treeFilter.js';

const chat = (id, extra = {}) => ({ id, sessionId: `s-${id}`, agentName: 'Tom', status: 'idle', lastActiveAt: 100, spawnedAt: 100, ...extra });

test('chat roots: every direct chat becomes an independent root row (no task), named after the Agent, state from the session enum', () => {
  const roots = chatTreeRoots([chat('a', { status: 'running', lastActiveAt: 9 }), chat('b', { status: 'bogus', lastActiveAt: 5 }), { id: 'no-session', status: 'idle' }, null], SESSION_STATUSES);
  assert.deepEqual(roots.map(r => r.key), ['chat-a', 'chat-b'], 'one row per chat that has a bound session; entries without a session are dropped');
  assert.deepEqual(roots.map(r => [r.sessionId, r.name, r.label, r.state, r.lastActive]), [['s-a', 'Tom', 'Tom', 'running', 9], ['s-b', 'Tom', 'Tom', 'idle', 5]]);
  assert.ok(roots.every(r => r.chat === true && r.taskId === null && r.taskTitle === null && r.children.length === 0 && r.depth === 0), 'direct chats have no task and no children');
  assert.equal(roots[0].avatarSeed, 'Tom', 'avatar comes from the Agent row (falling back to the name)');
  assert.deepEqual(chatTreeRoots(undefined, SESSION_STATUSES), []);
});

test('chat roots: closed / failed count as Completed — collapsed unless "show completed sessions" is on; other states always show', () => {
  const roots = chatTreeRoots([chat('a', { status: 'closed' }), chat('b', { status: 'failed' }), chat('c', { status: 'idle' }), chat('d', { status: 'running' })], SESSION_STATUSES);
  assert.deepEqual(visibleChatRoots(roots, { showClosed: false }).map(r => r.state), ['idle', 'running'], 'closed / failed direct chats are hidden by default');
  assert.deepEqual(visibleChatRoots(roots, { showClosed: true }).map(r => r.state), ['closed', 'failed', 'idle', 'running'], 'the checkbox brings them back');
  assert.deepEqual(roots.map(r => r.state), ['closed', 'failed', 'idle', 'running'], 'the input array is not mutated');
  assert.deepEqual(visibleChatRoots([], { showClosed: true }), []);
});
