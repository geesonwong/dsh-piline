/* Agent 树侧栏与筛选条（2026-12-10 Geeson 定稿）：
   ① 不再有「固定」这个独立开关——只有展开／收起两态，选定即记进 localStorage；
   ② 筛选条单行：状态分段＋任务下拉靠左，展开／收起压成两个双箭头图标贴右；
   ③ 没派生子 Agent 的工作区不进空行，走空态提示，标题标出工作区名。
   纯文件读取，只锁源码里的结构，不跑浏览器。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const clientPath = new URL('../src/client/index.ts', import.meta.url);
const dictPath = new URL('../docs/i18n-dictionary-v1.json', import.meta.url);
const src = readFileSync(clientPath, 'utf8');
const dict = JSON.parse(readFileSync(dictPath, 'utf8'));

test('tree sidebar: no pin switch, one persisted open/closed state', () => {
  assert.ok(!src.includes('pl-tree-pin'), 'pin button styling must be gone');
  assert.ok(!src.includes('function PinIcon('), 'PinIcon must be gone');
  assert.ok(!src.includes('"agents.tree.pin"'), 'pin copy must be gone from the dictionary copy');
  /* 初始值：只有明确记过「收起」才收起来；点一下就存盘。 */
  assert.match(src, /useState\(\(\) => loadTreeUi\(\)\.open !== false\)/, 'open state defaults to expanded');
  assert.match(src, /const openTree = \(\) => \{ saveTreeUi\(\{ open: true \}\); setRailOpen\(true\); \}/, 'expanding persists');
  assert.match(src, /const closeTree = \(\) => \{ saveTreeUi\(\{ open: false \}\); setRailOpen\(false\); \}/, 'collapsing persists');
});

test('filter bar: one row, status+task left, two chevron icons right', () => {
  const css = src.slice(src.indexOf('.pl-tree-filters{'), src.indexOf('.pl-tree-filters{') + 900);
  assert.match(css, /flex-wrap:nowrap/, 'filter bar must not wrap onto a second row');
  assert.match(css, /\.pl-tree-filters-r\{[^}]*margin-left:auto/, 'icon group hugs the right edge');
  const bar = src.slice(src.indexOf("className: 'pl-tree-filters'"), src.indexOf("className: 'pl-tree-filters'") + 1800);
  assert.ok(!bar.includes("pl-spacer"), 'no spacer-based two-row layout in the filter bar');
  assert.match(bar, /pl-tree-filters-r[\s\S]*ChevronsIcon, \{ up: false/, 'expand-all is a chevron icon');
  assert.match(bar, /pl-tree-filters-r[\s\S]*ChevronsIcon, \{ up: true/, 'collapse-all is a chevron icon');
  assert.ok(!/pl-mini', onClick: expandAll/.test(src), 'expand-all must not stay a text button');
});

test('empty workspace: agentless roots are not listed, empty copy names the case', () => {
  assert.match(src, /const roots = nested\.filter\(n => \(n\.children \|\| \[\]\)\.length > 0\);/, 'roots without agents stay out of the tree');
  assert.match(src, /'agents\.tree\.noAgents'/, 'empty-tree copy uses its own key');
  assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, 'agents.tree.noAgents'), 'zh copy for noAgents');
  assert.ok(Object.prototype.hasOwnProperty.call(dict.en, 'agents.tree.noAgents'), 'en copy for noAgents');
  assert.match(src, /const wsName = String\(props\.state\.workspace\?\.name \|\| ''\)\.trim\(\);/, 'tree header knows the workspace name');
});