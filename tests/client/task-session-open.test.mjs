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
const nodeTrackLib = read('src/client/lib/node-track.ts');
const dockTsx = read('src/client/features/gate/InboxDock.tsx');
const decisionTsx = read('src/client/features/gate/DecisionPanel.tsx');
const libTs = read('src/client/lib/inbox-dock.ts');
const buildMjs = read('scripts/build.mjs');
const cssFiles = ['tasks.css', 'primitives.css', 'workflow.css', 'agents-skills.css', 'settings-gate.css', 'tokens.css'];


test('T025 M3：任务行负责人按钮改为打开会话浮层（不直接开会话、不触发行选中）；直接开会话移到浮层条目', () => {
  const start = tasksView.indexOf('const ownerCell');
  const end = tasksView.indexOf('const idBtn', start);
  assert.ok(start >= 0 && end > start, 'ownerCell block exists');
  const block = tasksView.slice(start, end);
  assert.ok(block.includes('ownerSessionIdOf(t, state.instances)'), 'owner session comes from task row / instances');
  assert.ok(block.includes('e.stopPropagation()'), 'owner click stops row/detail activation');
  assert.equal(block.includes('openAgentSessionWithToast'), false, 'owner button no longer opens the session directly (T025 M3: popover instead)');
  assert.ok(block.includes('data-testid="tasks-owner-button"'), 'owner button anchor');
  assert.ok(block.includes('onMouseEnter={sid ? ownerEnter(t) : undefined}'), 'hover opens the popover (about 1s)');
  assert.ok(block.includes('if (sid) ownerClick(t)(e)'), 'click toggles the popover');
  assert.equal(/openAgentSession\(ctx, sid\)/.test(tasksView), false, 'TasksView must not call openAgentSession directly (failure was silent)');
  assert.ok(tasksView.includes("from '../../bridge/resource'"), 'bridge helper import kept for other callers');
  assert.ok(tasksView.includes('if (ownerPop) return;'), 'row activation is suppressed while the popover is open (C-13 assertion 3)');
  assert.ok(tasksView.includes('<OwnerPopover task={ownerPop.t}'), 'popover rendered from TasksView');
});

test('openAgentSessionWithToast: missing session / missing bridge / open failure all toast, success is silent, copy is injectable', async () => {
  const { openAgentSessionWithToast } = await loadResourceModule();
  const toasts = [];
  const push = (t) => toasts.push(t);
  const next = () => toasts.pop();
  const calls = [];
  assert.equal(openAgentSessionWithToast(null, null, push), false, 'no session returns false'); assert.deepEqual(next(), { text: 'tasks.ownerNoSession' }, 'no session uses the ownerNoSession copy');
  assert.equal(openAgentSessionWithToast({}, '   ', push), false, 'blank session id counts as missing'); assert.deepEqual(next(), { text: 'tasks.ownerNoSession' });
  assert.equal(openAgentSessionWithToast({}, 's1', push), false, 'missing host bridge (uiWorkspace) returns false'); assert.deepEqual(next(), { text: 'tasks.file.openFailed', kind: 'warn' }, 'missing bridge gives the open-failed toast');
  const throwing = { get: (name) => name === 'uiWorkspace' ? { openSession: () => { throw new Error('boom'); } } : null };
  assert.equal(openAgentSessionWithToast(throwing, 's1', push), false, 'openSession throwing returns false'); assert.deepEqual(next(), { text: 'tasks.file.openFailed', kind: 'warn' }, 'open failure gives the open-failed toast');
  const okCtx = { get: (name) => name === 'uiWorkspace' ? { openSession: (sid) => calls.push(sid) } : null };
  assert.equal(openAgentSessionWithToast(okCtx, 's2', push), true, 'successful open returns true'); assert.equal(toasts.length, 0, 'successful open does not toast');
  assert.deepEqual(calls, ['s2'], 'session id is forwarded to uiWorkspace.openSession'); assert.equal(openAgentSessionWithToast({}, null, push, { noSession: 'tasks.track.noSession' }), false, 'custom no-session copy (NodeTrack reuse)');
  assert.deepEqual(next(), { text: 'tasks.track.noSession' }); assert.equal(openAgentSessionWithToast({}, 's3', push, { failed: 'custom.failed' }), false, 'custom failure copy');
  assert.deepEqual(next(), { text: 'custom.failed', kind: 'warn' }); assert.equal(openAgentSessionWithToast(null, null, null), false, 'missing setToast does not throw');
  assert.equal(openAgentSessionWithToast({}, 's4', null), false, 'missing setToast on failure does not throw');
});

test('调整 24 ① / T025 M1：环节会话 id 纯函数 trackSessionIdOf 保留在 lib（供侧栏环节卡与浮层复用）；卡带展开组件已退役，任务行不再渲染 NodeTrack', () => {
  has(nodeTrackLib, /export function trackSessionIdOf\(/, '纯函数'); has(nodeTrackLib, /if \(direct\) return direct;/, '正在执行的环节用 Host 给的 id');
  has(nodeTrackLib, /if \(!instId \|\| n\.startedAt == null \|\| !Array\.isArray\(instances\)\) return null;/, '没开工的环节没有会话'); has(nodeTrackLib, /if \(!inst \|\| String\(inst\.id \?\? ''\) !== instId\) continue;/, '按节点自己的实例取，不串到别的实例');
  assert.equal(tasksView.includes('NodeTrack'), false, '任务行不再渲染环节卡带（T025 M1）');
  assert.ok(tasksView.includes('ownerSessionIdOf(t, state.instances)'), '任务行负责人的会话仍来自实例水合');
});
