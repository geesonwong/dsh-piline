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


test('owner column opens the owner runtime session on click without bubbling through the shared toast helper', () => {
  const start = tasksView.indexOf('const ownerCell');
  const end = tasksView.indexOf('const expBtn', start);
  assert.ok(start >= 0 && end > start, 'ownerCell block exists');
  const block = tasksView.slice(start, end);
  assert.ok(block.includes('ownerSessionIdOf(t, state.instances)'), 'owner session comes from task row / instances'); assert.ok(block.includes('e.stopPropagation()'), 'owner click stops row/detail activation');
  assert.ok(block.includes("const missing = tr('tasks.ownerNoSession')"), 'missing-session copy keeps tasks.ownerNoSession');
  assert.ok(block.includes('openAgentSessionWithToast(ctx, sid, setToast, { noSession: missing })'), 'owner click opens the session through the shared helper (missing + failure both toast)');
  assert.equal(/openAgentSession\(ctx, sid\)/.test(tasksView), false, 'owner click must not call openAgentSession directly (failure was silent)'); assert.ok(tasksView.includes("from '../../bridge/resource'") && tasksView.includes('openAgentSessionWithToast'), 'helper imported from bridge/resource');
  assert.ok(block.includes('aria-disabled'), 'missing session is marked disabled'); assert.ok(tasksView.includes("if (id === 'owner') return ownerCell(t, lead, 22)"), 'table owner column uses ownerCell');
  assert.ok(tasksView.includes('ownerCell(t, lead, 18)'), 'card owner metadata uses ownerCell'); assert.ok(resource.includes('export function openAgentSessionWithToast('), 'shared helper lives in bridge/resource');
  assert.equal(/export function openAgentSessionWithToast[\s\S]{0,600}openAgentSession\(ctx, sid\)/.test(resource), true, 'helper delegates to openAgentSession');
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

test('调整 24 ①：环节卡片可打开的会话 id 来自纯函数 trackSessionIdOf；已完成环节退回实例上的会话；宿主桥缺失或打开失败出提示', () => {
  has(nodeTrackLib, /export function trackSessionIdOf\(/, '纯函数'); has(nodeTrackLib, /if \(direct\) return direct;/, '正在执行的环节用 Host 给的 id');
  has(nodeTrackLib, /if \(!instId \|\| n\.startedAt == null \|\| !Array\.isArray\(instances\)\) return null;/, '没开工的环节没有会话'); has(nodeTrackLib, /if \(!inst \|\| String\(inst\.id \?\? ''\) !== instId\) continue;/, '按节点自己的实例取，不串到别的实例');
  has(tasksView, /<NodeTrack task=\{t\} agents=\{agents\} ctx=\{ctx\} openTask=\{openTask\} setToast=\{setToast\} instances=\{state\.instances\} \/><\/td>/, '列表视图传 instances');
  has(tasksView, /<NodeTrack task=\{t\} agents=\{agents\} ctx=\{ctx\} openTask=\{openTask\} setToast=\{setToast\} instances=\{state\.instances\} \/><\/div>/, '卡片视图传 instances'); has(nodeTrackTsx, /instances\?: unknown;/, 'NodeTrack 接 instances');
  has(nodeTrackTsx, /const sid = trackSessionIdOf\(/, 'sid 来自纯函数'); assert.equal(/assigneeRuntimeSessionId \|\| ''/.test(nodeTrackTsx), false, '不得再只认 Host 的运行时会话 id');
  has(nodeTrackTsx, /<button type="button" className=\{'pl-track-person' \+ \(sid \? '' : ' no-session'\)\}/, '有会话 id 即渲染可点击按钮'); has(nodeTrackTsx, /if \(!ctx \|\| !openAgentSession\(ctx, sid\)\) setToast\?\.\(\{ text: tr\('tasks\.file\.openFailed'\), kind: 'warn' \}\)/, '宿主桥缺失或打开失败给可见提示');
  assert.equal(/if \(ctx\) openAgentSession\(ctx, sid\);/.test(nodeTrackTsx), false, '旧的静默写法须删除'); has(nodeTrackTsx, /if \(!sid\) \{ setToast\?\.\(\{ text: tr\('tasks\.track\.noSession'\) \}\); return; \}/, '确实没有会话时提示而不是静默');
});
