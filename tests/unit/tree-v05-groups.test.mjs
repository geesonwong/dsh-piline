// v0.5 里程碑 4：双行条目、Solo 按 Agent 分组、按页偏好的纯逻辑守卫。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TREE_TAB_PREFS, childCountOf, nodeNamesOf, nodeNamesText, normalizeTreeCollapsed,
  readTreePrefs, readTreeTabPrefs, soloAgentGroups, treeRowSubline,
} from '../../lib/client/features/agents/treeFilter.js';

const t = (key, vars) => vars ? `${key}(${Object.values(vars).join(',')})` : key;

test('v0.5 树偏好：两页各自记忆；旧单一值整体归「任务会话」，Solo 回默认；tab 合法值沿用', () => {
  const legacy = { tab: 'solo', showArchived: true, showClosed: true, collapsed: ['r1', 'r1', 3, ''], sort: 'title', open: false };
  const got = readTreePrefs(legacy);
  assert.equal(got.tab, 'solo', 'last tab is not part of the per-page filters');
  assert.deepEqual(got.tasks, { showArchived: true, showClosed: true, collapsed: ['r1'], sort: 'title' });
  assert.deepEqual(got.solo, DEFAULT_TREE_TAB_PREFS, 'old single values do not leak into Solo');
  assert.deepEqual(readTreePrefs(legacy).tasks, readTreePrefs(legacy).tasks, 'reading is repeatable');
  /* 新格式两页互不影响 */
  const fresh = { tab: 'solo', tasks: { showArchived: true, showClosed: false, collapsed: ['t1'], sort: 'title' }, solo: { showArchived: false, showClosed: true, collapsed: ['agent-a'], sort: 'recent' } };
  assert.deepEqual(readTreePrefs(fresh), { tab: 'solo', tasks: { showArchived: true, showClosed: false, collapsed: ['t1'], sort: 'title' }, solo: { showArchived: false, showClosed: true, collapsed: ['agent-a'], sort: 'recent' } });
  /* 只剩旧任务列表的 tasks 数组：仍按旧单一值迁移任务页 */
  const accordion = { tasks: ['demo-task'], showArchived: false, showClosed: true, collapsed: ['a'], sort: 'recent' };
  assert.deepEqual(readTreeTabPrefs(accordion, 'tasks'), { showArchived: false, showClosed: true, collapsed: ['a'], sort: 'recent' });
  assert.deepEqual(readTreeTabPrefs(accordion, 'solo'), DEFAULT_TREE_TAB_PREFS);
  /* 垃圾输入逐项回落 */
  for (const bad of [null, undefined, 'x', 3, []]) {
    assert.deepEqual(readTreePrefs(bad), { tab: 'tasks', tasks: DEFAULT_TREE_TAB_PREFS, solo: DEFAULT_TREE_TAB_PREFS });
  }
  assert.deepEqual(normalizeTreeCollapsed(['a', null, 'a', 'b', 7]), ['a', 'b']);
  assert.deepEqual(normalizeTreeCollapsed('a'), []);
});

const chat = (id, opts = {}) => ({
  id, sessionId: `s-${id}`, agentId: opts.agentRef === undefined ? 'a' : opts.agentRef, agentRef: opts.agentRef === undefined ? 'a' : opts.agentRef,
  agentName: opts.agentName || 'Larry', displayName: opts.agentName || 'Larry', status: 'idle', lastActiveAt: 10, archivedAt: null, ...opts,
});

test('v0.5 Solo 按 Agent 分组：父子挂载正确、默认过滤沿用、两页独立排序、计数=可见子行数', () => {
  const chats = [
    chat('a1', { agentRef: 'a', agentName: 'Larry', lastActiveAt: 10, status: 'idle' }),
    chat('a2', { agentRef: 'a', agentName: 'Larry', lastActiveAt: 30, status: 'running' }),
    chat('b1', { agentRef: 'b', agentName: 'Alice', lastActiveAt: 50, status: 'idle' }),
    chat('b2', { agentRef: 'b', agentName: 'Alice', lastActiveAt: 60, status: 'idle', archivedAt: 1 }),
    chat('c1', { agentRef: 'c', agentName: 'Zoe', lastActiveAt: 20, status: 'closed' }),
    chat('d1', { agentRef: 'd', agentName: 'Bob', lastActiveAt: 40, status: 'failed' }),
  ];
  const before = JSON.stringify(chats);
  const base = soloAgentGroups(chats, ['planned', 'running', 'idle', 'closed', 'failed']);
  assert.deepEqual(base.map(g => [g.key, g.name, g.children.map(c => c.key)]), [['agent-b', 'Alice', ['chat-b1']], ['agent-a', 'Larry', ['chat-a2', 'chat-a1']]]);
  assert.ok(base.every(g => g.soloGroup && g.agentGroup && !g.chat && g.depth === 0 && g.state === null), 'parent rows are group-only rows, not chat rows');
  assert.ok(base.every(g => g.children.every(c => c.chat && c.role === 'solo' && c.depth === 1)), 'child rows are the original chat rows at depth 1');
  assert.deepEqual(base.map(g => g.children.length), [1, 2]);
  assert.deepEqual(base.map(childCountOf), [1, 2]);
  assert.equal(base.reduce((n, g) => n + childCountOf(g), 0), 3, 'tab count = visible chats in groups');
  assert.equal(JSON.stringify(chats), before, 'input chats are not mutated');
  /* 显示已结束 / 已归档：仍先过滤再分组，且组内排序保持 */
  const closed = soloAgentGroups(chats, ['planned', 'running', 'idle', 'closed', 'failed'], { showClosed: true });
  assert.deepEqual(closed.map(g => [g.name, g.children.map(c => c.key)]), [['Alice', ['chat-b1']], ['Bob', ['chat-d1']], ['Larry', ['chat-a2', 'chat-a1']], ['Zoe', ['chat-c1']]]);
  const archived = soloAgentGroups(chats, ['planned', 'running', 'idle', 'closed', 'failed'], { showClosed: true, showArchived: true });
  assert.deepEqual(archived.find(g => g.name === 'Alice').children.map(c => c.key), ['chat-b2', 'chat-b1']);
  /* 按标题：父行和子行都用标题排序；子行同名时保持原顺序 */
  const byTitle = soloAgentGroups(chats, ['planned', 'running', 'idle', 'closed', 'failed'], { showClosed: true, sort: 'title' });
  assert.deepEqual(byTitle.map(g => g.name), ['Alice', 'Bob', 'Larry', 'Zoe']);
  assert.deepEqual(byTitle.find(g => g.name === 'Larry').children.map(c => c.key), ['chat-a1', 'chat-a2']);
  /* 空/非法输入不炸 */
  assert.deepEqual(soloAgentGroups(undefined, []), []);
  assert.deepEqual(soloAgentGroups([{ id: 'no-session', status: 'idle' }], []), []);
});

test('v0.5 双行条目第二行：L1 编号·标题·时间、L2 环节名（1/2/>2/旧单字段）·时间、Solo 对话·时间、Agent 父行 n 个对话', () => {
  assert.equal(childCountOf(null), 0); assert.equal(childCountOf({ children: 'x' }), 0); assert.equal(childCountOf({ children: [1, 2] }), 2);
  assert.deepEqual(nodeNamesOf({ nodeNames: [' A ', '', 'B'], nodeName: 'old' }), ['A', 'B']);
  assert.deepEqual(nodeNamesOf({ nodeName: '旧环节' }), ['旧环节']);
  assert.deepEqual(nodeNamesOf({ nodeNames: [] }), []);
  assert.equal(nodeNamesText(['A'], t), 'A');
  assert.equal(nodeNamesText(['A', 'B'], t), 'agents.tree.nodePair(A,B)');
  assert.equal(nodeNamesText(['A', 'B', 'C'], t), 'agents.tree.moreNodes(A,B,3)');
  assert.equal(nodeNamesText([], t), '');
  const l1 = { depth: 0, taskDisplayId: 'T001', taskTitle: '任务页改造', chat: false };
  assert.equal(treeRowSubline(l1, '2 小时前', t), 'T001 · 任务页改造 · 2 小时前');
  assert.equal(treeRowSubline({ depth: 0, taskTitle: '无编号' }, '', t), '无编号 · agents.tree.noActivity');
  assert.equal(treeRowSubline({ depth: 1, nodeNames: ['环节甲'] }, '5 分钟前', t), '环节甲 · 5 分钟前');
  assert.equal(treeRowSubline({ depth: 1, nodeNames: ['环节甲', '环节乙'] }, '刚刚', t), 'agents.tree.nodePair(环节甲,环节乙) · 刚刚');
  assert.equal(treeRowSubline({ depth: 1, nodeNames: ['甲', '乙', '丙'] }, '刚刚', t), 'agents.tree.moreNodes(甲,乙,3) · 刚刚');
  assert.equal(treeRowSubline({ depth: 1, nodeName: '旧单字段' }, '刚刚', t), '旧单字段 · 刚刚');
  assert.equal(treeRowSubline({ chat: true }, '昨天', t), 'agents.tree.chatTag · 昨天');
  assert.equal(treeRowSubline({ chat: true }, '', t), 'agents.tree.chatTag · agents.tree.noActivity');
  assert.equal(treeRowSubline({ soloGroup: true, children: [{}, {}] }, '', t), 'agents.tree.chatCount(2)');
  assert.equal(treeRowSubline(null, 'x', t), '');
});
