// 任务页 · 列表 / 抽屉 / 停靠栏守卫（原 task-page-list-dock.test.mjs 按主题拆分）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  read, exists, tasksCss, tokensCss, primitivesCss, dict, cssRule as rule, has, loadResourceModule,
} from './helpers/task-page-fixture.mjs';
const tasksView = read('src/client/features/tasks/TasksView.tsx');
const resource = read('src/client/bridge/resource.tsx');
const workspace = read('src/client/features/shells/WorkspacePanel.tsx');
const drawer = read('src/client/features/tasks/TaskDetailDrawer.tsx');
const prefs = read('src/client/store/prefs.tsx');
const nodeTrackTsx = read('src/client/features/tasks/NodeTrack.tsx');
const nodeTrackLib = read('src/client/lib/node-track.ts');
const dockTsx = read('src/client/features/gate/InboxDock.tsx');
const decisionTsx = read('src/client/features/gate/DecisionPanel.tsx');
const libTs = read('src/client/lib/inbox-dock.ts');
const buildMjs = read('scripts/build.mjs');
const cssFiles = ['tasks.css', 'primitives.css', 'workflow.css', 'agents-skills.css', 'settings-gate.css', 'tokens.css'];


test('task page no longer mounts AgentTree or the Solo entry', () => {
  assert.equal(exists('src/client/features/agents/AgentTree.tsx'), false, 'AgentTree.tsx is deleted'); assert.equal(exists('src/client/features/agents/treeFilter.ts'), false, 'treeFilter.ts is deleted');
  for (const banned of ['AgentTree', 'agentTree', 'pl-tree', 'treeW', 'treeFilter', 'loadTreeUi', 'saveTreeUi']) {
    assert.ok(!tasksView.includes(banned), `TasksView must not reference ${banned}`);
  }
  assert.ok(!workspace.includes('treeW'), 'WorkspacePanel must not pass tree width props'); assert.ok(!prefs.includes('piline.agentTree.ui') && !prefs.includes('loadTreeUi') && !prefs.includes('saveTreeUi'), 'tree UI prefs are removed');
  for (const file of cssFiles) {
    const css = read(`src/client/styles/${file}`);
    assert.ok(!css.includes('pl-tree'), `${file} has no tree-only selectors`);
  }
});

test('task detail drawer has no translucent backdrop, closes on outside click via useOutsideClose, and keeps other modals unaffected', () => {
  assert.match(drawer, /useOutsideClose\(panelRef, closeStable, \{ active: !editOpen, ignore: t => ignoreClose\(t\) \}\)/, 'drawer uses the shared useOutsideClose hook');
  assert.match(drawer, /ignoreClose = \(t: EventTarget \| null\): boolean =>/, 'S4 退回 §四-2：侧栏点外关闭经 ignoreClose 显式分域'); assert.match(drawer, /\.pl-overlay-host, \.pl-ov-scope, \.pl-modal/, 'S4 第 2 轮退回 §五-2：插件页内浮层（含 .pl-modal-dp）算内部不收侧栏'); assert.equal((drawer.match(/addEventListener\('pointerdown'/g) || []).length, 0, 'R16：抽屉不自写 pointerdown 监听'); assert.equal((drawer.match(/addEventListener\('mousedown'/g) || []).length, 0, 'R16：抽屉不自写 mousedown 监听'); assert.ok(!/addEventListener\([^)]*\)\s*=>\s*[^\n]*contains/.test(drawer), 'R16：contains 只出现在 useOutsideClose 的 ignore 回调里，不自写监听'); assert.ok(!/className="pl-drawer"[^>]*onClick=\{closeStable\}/.test(drawer), 'drawer wrapper no longer handles clicks via backdrop');
  const m = /\.pl-drawer\{([^}]*)\}/.exec(tasksCss);
  assert.ok(m, '.pl-drawer rule exists'); assert.ok(!/background\s*:/.test(m[1]), '.pl-drawer has no translucent background');
  assert.match(m[1], /pointer-events:\s*none/, '.pl-drawer wrapper does not intercept outside clicks'); assert.match(tasksCss, /\.pl-drawer-panel\{[^}]*pointer-events:auto/, 'drawer panel itself remains interactive');
  assert.match(primitivesCss, /\.pl-modal\{[^}]*background:/, 'shared modal mask is untouched');
});
// ---- 调整 23：待决策停靠栏 ----

test('调整 23 ②b：StatusFilterMenu 独立成文件且 TasksView 导入它；TaskWorkspace 仍留在 TasksView（重构 B）', () => {
  const menu = read('src/client/features/tasks/StatusFilterMenu.tsx');
  has(menu, /export function StatusFilterMenu\(/, '菜单组件独立导出'); has(menu, /const OPEN_DELAY = 120, CLOSE_DELAY = 260;/, '悬停延迟不变');
  has(menu, /useOutsideClose\(wrapRef, \(\) => setOpen\(false\), \{ active: open, event: 'pointerdown', capture: true \}\)/, '点外关闭不变'); has(menu, /\{open \? <EscapeCatch onEscape=\{\(\) => setOpen\(false\)\} \/> : null\}/, 'EscapeCatch 不变');
  has(menu, /aria-haspopup="true" aria-expanded=\{open\} aria-controls=\{panelId\}/, 'aria 不变'); has(tasksView, /import \{ StatusFilterMenu \} from '\.\/StatusFilterMenu';/, 'TasksView 导入独立菜单');
  assert.equal(/export function StatusFilterMenu/.test(tasksView), false, 'TasksView 不再定义菜单'); has(tasksView, /export function TaskWorkspace\(/, 'TaskWorkspace 留在 TasksView');
});

test('最终 (a)：状态筛选菜单——.pl-status-opt 基础规则是横向一行（display:flex）且带悬停底色', () => {
  const base = rule('pl-status-opt');
  has(base, /display:flex/, '基础规则 display:flex（每项横向一行）'); has(base, /align-items:center/, '一行内垂直居中');
  has(base, /white-space:nowrap/, '不换行'); has(base, /font-size:var\(--pl-font-sm\)/, '字号走令牌');
  has(tasksCss, /(?:^|\n)\.pl-status-opt:hover\{[^}]*background:var\(--dsw-alias-bg-layer-2\)\}/, '悬停底色');
});

test('轮 26 ①：任务表格外层放开裁切，表格后是同高留白元素（滚动容器内真实内容）', () => {
  assert.match(tasksView, /className="pl-card pl-ttable-card"/, '表格外层带 pl-ttable-card'); assert.match(tasksCss, /\.pl-card\.pl-ttable-card\{overflow:visible\}/, '表格外层不再 overflow:hidden');
  assert.match(tasksCss, /\.pl-ttable-reserve\{flex:0 0 auto;height:var\(--pl-track-bottom-reserve\);pointer-events:none\}/, '表格后留白 = 底部预留令牌'); assert.match(tasksView, /<div className="pl-ttable-reserve" aria-hidden="true" \/>/, '留白元素渲染在表格后');
  assert.match(tasksCss, /\.pl-task-group\{padding-bottom:var\(--pl-track-bottom-reserve\)/, '卡片视图分组仍留出底部空间'); assert.ok(!/\.pl-tv\{padding-bottom:var\(--pl-track-bottom-reserve\)\}/.test(tasksCss), '受约束的 .pl-tv 不再用 padding 充当滚动留白');
});
