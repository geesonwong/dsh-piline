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

/* ===== v30 会话归档（archivedAt 显示标记）：显隐规则、L1 子树与 L2 子行、showClosed 叠加、计数 ===== */
import { normalizeTreeShowArchived, isArchived, pruneArchivedRows, hasArchivedRows } from '../../lib/client/features/agents/treeFilter.js';

const arch = (node, at = 1700000000000) => ({ ...node, archivedAt: at });
const openTask = byId(T('a', 'running'), T('b', 'running'), T('c', 'running'));

test('v30 normalize/isArchived: showArchived only literal true; archivedAt null/undefined = not archived', () => {
  assert.equal(normalizeTreeShowArchived(true), true);
  for (const v of [undefined, null, false, 'true', '1', 1, {}, []]) assert.equal(normalizeTreeShowArchived(v), false, `${JSON.stringify(v)} → unchecked`);
  assert.equal(isArchived({ archivedAt: 1700000000000 }), true);
  assert.equal(isArchived({ archivedAt: 0 }), true, '0 is still a non-null timestamp marker (never produced by the host)');
  assert.equal(isArchived({ archivedAt: null }), false);
  assert.equal(isArchived({ archivedAt: undefined }), false);
  assert.equal(isArchived({}), false);
});

test('v30 tree roots: archived L1 root hides its whole subtree by default; showArchived restores it; archived L2 child hides only itself', () => {
  const tree = [
    arch({ key: 'l1a', taskId: 'a', children: [arch({ key: 'l2a1', children: [] }, 2), arch({ key: 'l2a2', children: [] }, 3)] }, 1),
    { key: 'l1b', taskId: 'b', archivedAt: null, children: [
      arch({ key: 'l2b1', children: [{ key: 'l3b1', archivedAt: null, children: [] }] }, 4),
      { key: 'l2b2', archivedAt: null, children: [] },
    ] },
    { key: 'l1c', taskId: 'c', archivedAt: null, children: [{ key: 'l2c1', archivedAt: null, children: [] }] },
  ];
  const keys = list => list.map(n => [n.key, ...(n.children || []).map(c => c.key)]);
  /* 默认未勾「显示已归档」：L1a 整棵消失；L1b 只隐藏归档的 L2b1（其子树随父行不显示），L2b2 保留；L1c 原样。 */
  assert.deepEqual(keys(visibleTreeRoots(tree, { showClosed: false, showArchived: false, taskById: openTask })), [['l1b', 'l2b2'], ['l1c', 'l2c1']]);
  /* 勾选后：L1a 整棵恢复（归档子行也恢复）；L1b 的 L2b1 及其下级恢复。 */
  assert.deepEqual(keys(visibleTreeRoots(tree, { showClosed: false, showArchived: true, taskById: openTask })), [
    ['l1a', 'l2a1', 'l2a2'], ['l1b', 'l2b1', 'l2b2'], ['l1c', 'l2c1'],
  ]);
  assert.deepEqual(tree[0].children.map(c => c.key), ['l2a1', 'l2a2'], 'input tree is not mutated');
  assert.deepEqual(tree[1].children.map(c => c.key), ['l2b1', 'l2b2'], 'input children array is not mutated');
  /* 未勾时返回的节点不改动原树引用：L1b 是带过滤后 children 的副本，L1c 原样可复用。 */
  const filtered = visibleTreeRoots(tree, { showClosed: false, showArchived: false, taskById: openTask });
  assert.notEqual(filtered[0], tree[1]); assert.deepEqual(filtered[1], tree[2]);
});

test('v30 tree roots: showArchived and showClosed stack — an archived row still obeys the closed-task rule; an archived closed task needs both boxes', () => {
  const tasks = byId(T('a', 'running'), T('d', 'done'));
  const roots = [
    arch({ key: 'rArchivedOpen', taskId: 'a', children: [] }, 11),
    arch({ key: 'rClosedArchived', taskId: 'd', children: [] }, 12),
    { key: 'rClosedOpen', taskId: 'd', children: [] }, { key: 'rOpen', taskId: 'a', children: [] },
  ];
  const got = (showClosed, showArchived) => visibleTreeRoots(roots, { showClosed, showArchived, taskById: tasks }).map(r => r.key);
  assert.deepEqual(got(false, false), ['rOpen']);
  assert.deepEqual(got(true, false), ['rClosedOpen', 'rOpen'], 'showClosed alone never brings back an archived row');
  assert.deepEqual(got(false, true), ['rArchivedOpen', 'rOpen'], 'showArchived alone never brings back a closed-task row');
  assert.deepEqual(got(true, true), ['rArchivedOpen', 'rClosedArchived', 'rClosedOpen', 'rOpen']);
  /* 缺省 showArchived 等价 false（旧调用点不传也不泄露归档行） */
  assert.deepEqual(visibleTreeRoots(roots, { showClosed: true, taskById: tasks }).map(r => r.key), ['rClosedOpen', 'rOpen']);
});

test('v30 solo chat roots: archivedAt / sessionRowId / role expose for the archive action; visibleChatRoots stacks showArchived with showClosed', () => {
  const roots = chatTreeRoots([
    chat('a', { status: 'idle', archivedAt: 1700000000001 }), chat('b', { status: 'closed', archivedAt: 1700000000002 }),
    chat('c', { status: 'running', archivedAt: null }), chat('d', { status: 'closed' }),
  ], SESSION_STATUSES);
  assert.deepEqual(roots.map(r => [r.key, r.sessionRowId, r.role, r.archivedAt]), [
    ['chat-a', 'a', 'solo', 1700000000001], ['chat-b', 'b', 'solo', 1700000000002], ['chat-c', 'c', 'solo', null], ['chat-d', 'd', 'solo', null],
  ]);
  const got = (showClosed, showArchived) => visibleChatRoots(roots, { showClosed, showArchived }).map(r => r.key);
  assert.deepEqual(got(false, false), ['chat-c'], 'archived solo roots and closed chats are hidden by default');
  assert.deepEqual(got(true, false), ['chat-c', 'chat-d'], 'showClosed alone never brings back archived chats');
  assert.deepEqual(got(false, true), ['chat-a', 'chat-c'], 'showArchived brings back archived chats but closed ones still obey showClosed');
  assert.deepEqual(got(true, true), ['chat-a', 'chat-b', 'chat-c', 'chat-d'], 'both boxes on restores everything');
  assert.deepEqual(visibleChatRoots(roots, { showClosed: true }).map(r => r.key), ['chat-c', 'chat-d'], 'showArchived defaults to false');
});

test('v30 counts: archived rows are excluded unless showArchived; All count across filtered rows matches', () => {
  const rows = [{ state: 'running', archivedAt: null }, { state: 'idle', archivedAt: 5 }, { state: 'closed', archivedAt: 6 }, { state: 'failed', archivedAt: null }, { state: 'planned', archivedAt: null }];
  assert.deepEqual(countTreeStates(rows), { planned: 1, running: 1, idle: 0, closed: 0, failed: 1 }, 'default excludes archived rows');
  assert.deepEqual(countTreeStates(rows, { showArchived: false }), { planned: 1, running: 1, idle: 0, closed: 0, failed: 1 });
  assert.deepEqual(countTreeStates(rows, { showArchived: true }), { planned: 1, running: 1, idle: 1, closed: 1, failed: 1 }, 'checked shows and counts archived rows');
  /* 和 AgentTree 同口径：先按 showArchived 过滤树，再对过滤后的行计数。 */
  const roots = [{ key: 'r1', state: 'idle', taskId: 'a', children: [{ key: 'c1', state: 'running', archivedAt: 9, children: [] }] }, { key: 'r2', state: 'idle', taskId: 'a', children: [] }];
  const visible = flat(visibleTreeRoots(roots, { showClosed: true, showArchived: false, taskById: byId(T('a', 'running')) }));
  assert.equal(visible.length, 2, 'archived child hidden → All = 2');
  assert.equal(countTreeStates(visible, { showArchived: false }).running, 0);
  const shownAgain = flat(visibleTreeRoots(roots, { showClosed: true, showArchived: true, taskById: byId(T('a', 'running')) }));
  assert.equal(shownAgain.length, 3, 'checked → archived child returns, All = 3');
  assert.equal(countTreeStates(shownAgain, { showArchived: true }).running, 1);
});

function flat(list, acc = []) { for (const n of list) { acc.push(n); flat(n.children || [], acc); } return acc; }

test('v30 pruneArchivedRows / hasArchivedRows: pure helper returns copies, never mutates; detects nested archived rows', () => {
  const tree = [{ key: 'a', archivedAt: null, children: [{ key: 'a1', archivedAt: 1, children: [] }, { key: 'a2', archivedAt: null, children: [] }] }];
  assert.deepEqual(pruneArchivedRows(tree, false).map(n => [n.key, ...n.children.map(c => c.key)]), [['a', 'a2']]);
  assert.equal(tree[0].children.length, 2, 'original tree unchanged');
  const all = pruneArchivedRows(tree, true);
  assert.equal(all.length, 1); assert.notEqual(all, tree, 'returns a fresh array even when showArchived');
  assert.equal(all[0].children.length, 2);
  assert.equal(hasArchivedRows(tree), true);
  assert.equal(hasArchivedRows([{ key: 'x', children: [{ key: 'y', archivedAt: 2, children: [] }] }]), true);
  assert.equal(hasArchivedRows([{ key: 'x', archivedAt: null, children: [{ key: 'y', archivedAt: null, children: [] }] }]), false);
  assert.equal(hasArchivedRows([]), false);
  assert.deepEqual(pruneArchivedRows(undefined, false), []);
});
