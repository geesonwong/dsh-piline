// v0.5 调整 9 守卫：任务页不再渲染 Agent 树；负责人列点击打开负责人会话且不冒泡；详情抽屉无遮罩并用 useOutsideClose 点外关闭。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const here = new URL('../..', import.meta.url).pathname;
const tasksView = readFileSync(`${here}src/client/features/tasks/TasksView.tsx`, 'utf8');
const workspace = readFileSync(`${here}src/client/features/shells/WorkspacePanel.tsx`, 'utf8');
const drawer = readFileSync(`${here}src/client/features/tasks/TaskDetailDrawer.tsx`, 'utf8');
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const primitivesCss = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');
const prefs = readFileSync(`${here}src/client/store/prefs.tsx`, 'utf8');
const cssFiles = ['tasks.css', 'primitives.css', 'workflow.css', 'agents-skills.css', 'settings-gate.css', 'tokens.css'];

test('task page no longer mounts AgentTree or the Solo entry', () => {
  assert.equal(existsSync(`${here}src/client/features/agents/AgentTree.tsx`), false, 'AgentTree.tsx is deleted');
  assert.equal(existsSync(`${here}src/client/features/agents/treeFilter.ts`), false, 'treeFilter.ts is deleted');
  for (const banned of ['AgentTree', 'agentTree', 'pl-tree', 'treeW', 'treeFilter', 'loadTreeUi', 'saveTreeUi']) {
    assert.ok(!tasksView.includes(banned), `TasksView must not reference ${banned}`);
  }
  assert.ok(!workspace.includes('treeW'), 'WorkspacePanel must not pass tree width props');
  assert.ok(!prefs.includes('piline.agentTree.ui') && !prefs.includes('loadTreeUi') && !prefs.includes('saveTreeUi'), 'tree UI prefs are removed');
  for (const file of cssFiles) {
    const css = readFileSync(`${here}src/client/styles/${file}`, 'utf8');
    assert.ok(!css.includes('pl-tree'), `${file} has no tree-only selectors`);
  }
});

test('owner column opens the owner runtime session on click without bubbling; missing session only shows a toast', () => {
  const start = tasksView.indexOf('const ownerCell');
  const end = tasksView.indexOf('const expBtn', start);
  assert.ok(start >= 0 && end > start, 'ownerCell block exists');
  const block = tasksView.slice(start, end);
  assert.ok(block.includes('ownerSessionIdOf(t, state.instances)'), 'owner session comes from task row / instances');
  assert.ok(block.includes('e.stopPropagation()'), 'owner click stops row/detail activation');
  assert.ok(block.includes('openAgentSession(ctx, sid)'), 'owner click opens the runtime session');
  assert.ok(block.includes('setToast?.({ text: missing })'), 'missing session gives a hint');
  assert.ok(block.includes('aria-disabled'), 'missing session is marked disabled');
  assert.ok(tasksView.includes('if (id === \'owner\') return ownerCell(t, lead, 22)'), 'table owner column uses ownerCell');
  assert.ok(tasksView.includes('ownerCell(t, lead, 18)'), 'card owner metadata uses ownerCell');
});

test('task detail drawer has no translucent backdrop, closes on outside click via useOutsideClose, and keeps other modals unaffected', () => {
  assert.match(drawer, /useOutsideClose\(panelRef, closeStable, \{ active: !editOpen \}\)/, 'drawer uses the shared useOutsideClose hook');
  assert.ok(!/className="pl-drawer"[^>]*onClick=\{closeStable\}/.test(drawer), 'drawer wrapper no longer handles clicks via backdrop');
  const m = /\.pl-drawer\{([^}]*)\}/.exec(tasksCss);
  assert.ok(m, '.pl-drawer rule exists');
  assert.ok(!/background\s*:/.test(m[1]), '.pl-drawer has no translucent background');
  assert.match(m[1], /pointer-events:\s*none/, '.pl-drawer wrapper does not intercept outside clicks');
  assert.match(tasksCss, /\.pl-drawer-panel\{[^}]*pointer-events:auto/, 'drawer panel itself remains interactive');
  assert.match(primitivesCss, /\.pl-modal\{[^}]*background:/, 'shared modal mask is untouched');
});
