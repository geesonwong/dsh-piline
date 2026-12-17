/* Agent 树根节点排序的纯逻辑守卫（src/client/features/agents/treeSort.ts → lib/client/features/agents/treeSort.js）。
   只排根（各任务的 L1 负责人会话）：按标题（根所属任务标题，无标题排最后）/ 按最近活跃（lastActive 降序，无活跃时间排最后）；信息相同保持原序，原数组不改。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TREE_SORTS, normalizeTreeSort, sortTreeRoots } from '../../lib/client/features/agents/treeFilter.js';

const pick = n => ({ title: n.taskTitle, lastActive: n.lastActive });
test('按标题：AgentTree 的取值口径是根行显示名（编号 + 标题）优先于任务标题，编号按数值比较', () => {
  const pickLikeTree = n => ({ title: n.label || n.taskTitle, lastActive: n.lastActive });
  const roots = [{ label: '011-待决策卡片样式预览', taskTitle: '待决策卡片样式预览' }, { label: '002-v0.4', taskTitle: 'v0.4' }, { label: '001-v0.4', taskTitle: 'v0.4' }, { taskTitle: '只有任务标题' }];
  assert.deepEqual(sortTreeRoots(roots, 'title', pickLikeTree).map(r => r.label || r.taskTitle), ['001-v0.4', '002-v0.4', '011-待决策卡片样式预览', '只有任务标题']);
});
const root = (id, taskTitle, lastActive) => ({ key: id, taskTitle, lastActive, children: [{ key: id + '-a' }, { key: id + '-b' }] });

test('tree sort: two modes, default is by recent, junk falls back to by recent', () => {
  assert.deepEqual([...TREE_SORTS], ['recent', 'title']);
  assert.equal(normalizeTreeSort('title'), 'title');
  assert.equal(normalizeTreeSort('recent'), 'recent');
  for (const v of [undefined, null, '', 'bogus', 0, true, {}]) assert.equal(normalizeTreeSort(v), 'recent', `junk ${String(v)} falls back to recent`);
});

test('tree sort by recent: lastActive descending, roots without activity go last, ties keep the original order', () => {
  const roots = [root('a', 'A', 100), root('b', 'B', 300), root('c', 'C', null), root('d', 'D', 200), root('e', 'E', undefined), root('f', 'F', 300)];
  assert.deepEqual(sortTreeRoots(roots, 'recent', pick).map(n => n.key), ['b', 'f', 'd', 'a', 'c', 'e'], 'b/f tie keeps a-then-b input order; c/e without lastActive go last in input order');
  assert.deepEqual(roots.map(n => n.key), ['a', 'b', 'c', 'd', 'e', 'f'], 'the input array is not mutated');
  assert.deepEqual(sortTreeRoots(roots, 'title', pick)[0].children.map(n => n.key), ['a-a', 'a-b'], 'children are not reordered');
  assert.deepEqual(sortTreeRoots([], 'recent', pick), []);
  const bad = sortTreeRoots([{ lastActive: 'abc' }, { lastActive: '500' }], 'recent', pick);
  assert.deepEqual(bad.map(n => n.lastActive), ['500', 'abc'], 'numeric strings are compared, non-numeric counts as no activity');
});

test('tree sort by title: task title order, roots without a title go last, ties keep the original order', () => {
  const roots = [root('a', '收尾', 1), root('b', null, 2), root('c', '立项', 3), root('d', '  ', 4), root('e', 'Draft', 5), root('f', '立项', 6)];
  assert.deepEqual(sortTreeRoots(roots, 'title', pick).map(n => n.key), ['c', 'f', 'a', 'e', 'b', 'd'], 'Chinese titles in pinyin order before Latin titles (c/f tie keeps input order), blank / missing titles go last in input order');
  const nums = [root('x', 'T10 改造', 1), root('y', 'T2 改造', 2), root('z', 'T1 改造', 3)];
  assert.deepEqual(sortTreeRoots(nums, 'title', pick).map(n => n.key), ['z', 'y', 'x'], 'title numbers compare numerically (T1 < T2 < T10)');
  assert.deepEqual(roots.map(n => n.key), ['a', 'b', 'c', 'd', 'e', 'f'], 'the input array is not mutated');
});

/* v29 直接对话根行与任务根排在一起：
   「按标题」用直接对话的显示名（label）参与同一套拼音排序（它没有任务编号也没有任务标题）；
   「按最近活跃」用其最后活跃时间；信息相同的行保持输入顺序（稳定），两类根的相对位置由取值决定而不靠固定分组。 */
test('tree sort mixed roots: direct-chat rows sort by display name under "by title" and by lastActive under "by recent", stably', () => {
  const chatRow = (id, name, lastActive) => ({ key: 'chat-' + id, chat: true, label: name, taskTitle: null, lastActive, children: [] });
  const mixed = [root('t1', '立项改造', 300), chatRow('a', 'Mike', 500), root('t2', '收尾', 100), chatRow('b', 'Tom', 200), chatRow('c', 'Mike', 400)];
  const keys = list => list.map(n => n.key), pickLikeTree = n => ({ title: n.label || n.taskTitle, lastActive: n.lastActive });   // 与 AgentTree 的 treeSortPick 同口径
  assert.deepEqual(keys(sortTreeRoots(mixed, 'title', pickLikeTree)), ['t1', 't2', 'chat-a', 'chat-c', 'chat-b'], 'pinyin: Chinese task titles first, then chat rows by display name; equal names keep input order');
  assert.deepEqual(keys(sortTreeRoots(mixed, 'recent', pickLikeTree)), ['chat-a', 'chat-c', 't1', 'chat-b', 't2'], 'lastActive descending regardless of row type');
  assert.deepEqual(keys(mixed), ['t1', 'chat-a', 't2', 'chat-b', 'chat-c'], 'the input array is not mutated');
  const noActivity = [...mixed, { key: 'chat-d', chat: true, label: 'Zoe', taskTitle: null, lastActive: null, children: [] }];
  assert.equal(keys(sortTreeRoots(noActivity, 'recent', pickLikeTree)).at(-1), 'chat-d', 'a chat row without lastActive also goes last');
});
