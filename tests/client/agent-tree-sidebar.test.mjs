/* Agent 树侧栏与筛选条（2026-12-10 Geeson 定稿）：
   ① 不再有「固定」这个独立开关——只有展开／收起两态，选定即记进 localStorage；
   ② 筛选条单行：状态分段＋任务下拉靠左，展开／收起压成两个双箭头图标贴右；
   ③ 没派生子 Agent 的工作区不进空行，走空态提示，标题标出工作区名；
   ④ 筛选条只留「全部 / 运行中」两键，原筛选位置改成根节点排序（按标题 / 按最近活跃），选择记进树偏好。
   纯文件读取，只锁源码里的结构，不跑浏览器。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';
import * as status from '../../lib/shared/status.js';

const dictPath = new URL('../../docs/i18n-dictionary-v1.json', import.meta.url);
const src = readClientSource();
const dict = JSON.parse(readFileSync(dictPath, 'utf8'));

test('tree sidebar: no pin switch, one persisted open/closed state', () => {
  assert.ok(!src.includes('pl-tree-pin'), 'pin button styling must be gone');
  assert.ok(!src.includes('function PinIcon('), 'PinIcon must be gone');
  assert.ok(!src.includes('"agents.tree.pin"'), 'pin copy must be gone from the dictionary copy');
  /* 初始值：只有明确记过「收起」才收起来；点一下就存盘。 */
  assert.match(src, /useState\(\(\) => loadTreeUi\(\)\.open !== false\)/, 'open state defaults to expanded');
  /* v0.2 模块化：openTree/closeTree 合并为唯一的 setRail(open)——存盘与切态在同一步，展开与收起两个方向都经它。 */
  const layout = readClientFile('features/tasks/TaskWorkspace.tsx');
  assert.match(layout, /const setRail = \(open: boolean\) => \{ saveTreeUi\(\{ open \}\); setRailOpen\(open\); \};/, 'one setter persists before switching the rail');
  assert.match(layout, /className="pl-tree-rail" onClick=\{\(\) => setRail\(true\)\}[^\n]*aria-expanded=\{false\}/, 'expanding persists');
  assert.match(layout, /onClick=\{\(\) => setRail\(false\)\} aria-expanded=\{true\}/, 'collapsing persists');
});

test('filter bar: one row, status+task left, two chevron icons right', () => {
  const css = src.slice(src.indexOf('.pl-tree-filters{'), src.indexOf('.pl-tree-filters{') + 900);
  assert.match(css, /flex-wrap:nowrap/, 'filter bar must not wrap onto a second row');
  assert.match(css, /\.pl-tree-filters-r\{[^}]*margin-left:auto/, 'icon group hugs the right edge');
  const barAt = src.search(/className=["']pl-tree-filters["']|className:\s*['"]pl-tree-filters['"]/);
  assert.ok(barAt > 0, 'pl-tree-filters bar missing');
  const bar = src.slice(barAt, barAt + 1800);
  assert.ok(!bar.includes('pl-spacer'), 'no spacer-based two-row layout in the filter bar');
  assert.match(bar, /pl-tree-filters-r[\s\S]*ChevronsIcon(?:\s+up=\{false\}|, \{ up: false)/, 'expand-all is a chevron icon');
  assert.match(bar, /pl-tree-filters-r[\s\S]*ChevronsIcon(?:\s+up(?:=\{true\}|\s|\/>)|, \{ up: true)/, 'collapse-all is a chevron icon');
  assert.ok(!/pl-mini['"],\s*onClick:\s*expandAll/.test(src), 'expand-all must not stay a text button');
});

test('empty workspace: agentless roots are not listed, empty copy names the case', () => {
  /* v0.4 M4：树根 = 各任务的 L1 负责人会话，即使暂时没有 L2 子会话也必须显示。 */
  assert.match(src, /const roots = nested;/, 'roots are the task L1 sessions themselves');
  /* 状态筛选键 = 会话枚举顺序：计划中 / 运行中 / 空闲 / 已完成(closed) / 失败(failed)，failed 不并入已完成。 */
  assert.deepEqual([...status.TREE_FILTER_STATES], ['running'], 'the tree status filter is All + Running only');
  const tree = readClientFile('features/agents/AgentTree.tsx');
  assert.match(tree, /\[\['all', 'agents\.tree\.f\.all'\], \.\.\.TREE_FILTER_STATES\.map/, 'filter buttons are all + TREE_FILTER_STATES');
  assert.ok(!/done: 0|TREE_STATES|'idle', 'done'/.test(tree), "'done' is no longer a state or filter key in AgentTree");
  assert.match(tree, /const bootStatusF = \(raw: unknown\): string => \(raw === 'running' \? 'running' : 'all'\);/, "any other stored filter value (planned / idle / closed / legacy done) migrates to 'all' on read");
  assert.match(tree, /closed: 0, failed: 0/, 'closed and failed are counted separately');
  assert.match(src, /const instBySession = new Map<string, any>\(\(instances \|\| \[\]\)\.map\(\(i: any\) => \[String\(i\.id\), i\]\)\);/, 'instances align by session row id');
  assert.match(src, /t\.sessionRowId \|\| t\.sessionIdRef \|\| '—'/, 'popover shows the session row id');
  assert.match(src, /'agents\.tree\.noAgents'/, 'empty-tree copy uses its own key');
  assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, 'agents.tree.noAgents'), 'zh copy for noAgents');
  assert.ok(Object.prototype.hasOwnProperty.call(dict.en, 'agents.tree.noAgents'), 'en copy for noAgents');
  assert.match(src, /const wsName = String\(props\.state\.workspace\?\.name \|\| ''\)\.trim\(\);/, 'tree header knows the workspace name');
});
/* ④ 两态筛选 + 根节点排序（2026-12-15 Geeson 反馈）。排序逻辑的行为守卫在 tests/unit/tree-sort.test.mjs。 */
test('tree filter bar: sort control takes the old filter slot, two-state status filter follows, sort persists', () => {
  const tree = readClientFile('features/agents/AgentTree.tsx');
  const barLeft = sliceBetween(tree, '<div className="pl-tree-filters">', '<div className="pl-tree-filters-r">');
  const sortAt = barLeft.indexOf('className="pl-seg pl-tree-sort"'), statusAt = barLeft.indexOf('className="pl-seg pl-tree-seg"');
  assert.ok(sortAt >= 0 && statusAt > sortAt, 'order in the bar: sort control first, then the status filter');
  assert.match(barLeft, /\[\['recent', 'agents\.tree\.sort\.recent'\], \['title', 'agents\.tree\.sort\.title'\]\]/, 'sort control is a two-option segmented control');
  assert.equal((barLeft.match(/className="pl-seg /g) || []).length, 2, 'exactly two segmented controls in the bar (sort + status)');
  assert.ok(!/agents\.tree\.st\.(planned|idle|closed|failed)'/.test(tree), 'rows keep their status words; no filter button for other states');
  assert.match(tree, /useState<TreeSort>\(\(\) => normalizeTreeSort\(ui0\.current\.sort\)\)/, 'sort boots from the stored tree ui pref and is normalised');
  assert.match(tree, /saveTreeUi\(\{ status: statusF, task: taskF, sort, collapsed: \[\.\.\.collapsed\] \}\); \}, \[statusF, taskF, sort, collapsed\]\);/, 'sort is persisted with the tree ui prefs');
  assert.match(tree, /let items = sortTreeRoots\(roots, sort, treeSortPick\);/, 'only the roots are sorted');
  assert.match(tree, /const treeSortPick = \(n: any\) => \(\{ title: n\.label || n\.taskTitle, lastActive: n\.lastActive \}\);/, 'sort reads the root display name (task id + title), falling back to taskTitle, and lastActive');
  assert.match(src, /\.pl-tree-seg,\.pl-tree-sort\{flex:none;min-width:0;gap:0\}/, 'sort control shares the compact segmented styling');
  assert.equal(dict.zh['agents.tree.sort.title'], '按标题'); assert.equal(dict.en['agents.tree.sort.title'], 'By title');
  assert.equal(dict.zh['agents.tree.sort.recent'], '按最近活跃'); assert.equal(dict.en['agents.tree.sort.recent'], 'By recent');
  for (const key of ['agents.tree.sort.label', 'agents.tree.sort.title', 'agents.tree.sort.recent']) assert.ok(dict.en[key] && dict.zh[key], `${key} exists in zh and en`);
});
