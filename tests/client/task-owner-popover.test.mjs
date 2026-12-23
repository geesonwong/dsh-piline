// T025 M3 守卫：负责人会话浮层（锚点 / 条目口径 / 关闭行为 / 不触发行选中）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, tasksCss, has, loadResourceModule } from './helpers/task-page-fixture.mjs';
const tasksView = read('src/client/features/tasks/TasksView.tsx');
const popover = read('src/client/features/tasks/OwnerPopover.tsx');
const taskLogic = read('src/client/lib/task-logic.ts');

test('T025 M3：浮层锚点齐备（tasks-owner-popover / tasks-owner-session + data-session-id）', () => {
  has(popover, /data-testid="tasks-owner-popover"/, '浮层容器锚点');
  has(popover, /data-testid="tasks-owner-session" data-session-id=\{e\.sessionId\}/, '会话条目锚点');
  has(popover, /<Avatar agent=\{e\.agent as UiRow\} size=\{18\} \/>/, '每条会话有头像元素');
  has(popover, /<span className="pl-owner-item-name">\{e\.label\}<\/span>/, '每条会话有会话名文字');
});

test('T025 M3：条目口径 = L1 会话 + 已开工环节会话，会话 id 与环节卡同源', () => {
  has(taskLogic, /export function ownerPopoverSessions\(task: unknown, agents: unknown, instances: unknown\): OwnerPopoverSession\[\]/, '条目纯函数');
  has(taskLogic, /const l1sid = ownerSessionIdOf\(task, instances\);/, 'L1 会话来自 ownerSessionIdOf');
  has(taskLogic, /if \(!n \|\| n\.nodeRole !== 'normal' \|\| n\.startedAt == null\) continue;/, '只取已开工环节');
  has(taskLogic, /trackSessionIdOf\(n as Parameters<typeof trackSessionIdOf>\[0\], instances\)/, '环节会话 id 与环节卡同源（不另写一套）');
});

test('T025 M3：浮层走 useOutsideClose（点外 + Esc + resize），fixed 定位夹取面板可视区；R7 无空遮罩', () => {
  has(popover, /useOutsideClose\(ref, onClose, \{ active: true, event: 'pointerdown', capture: true, escape: true, resize: true \}\)/, '关闭走共享 useOutsideClose（R16）');
  assert.ok(tasksCss.includes('.pl-owner-pop{position:fixed;'), 'fixed 定位在 tasks.css');
  assert.equal(popover.includes('100vw') || popover.includes('100vh'), false, '无全屏空遮罩（R7）');
  has(tasksCss, /\.pl-owner-pop\{position:fixed;z-index:60;/, '浮层样式走 tasks.css 令牌体系');
  has(popover, /el\.closest\('\.pl-root'\)/, '夹取到插件面板可视区（C-12 断言 2）');
});

test('T025 M3：悬停 1 秒出现、出现后常驻（离开不关）、点击切换；条目点击直达会话', async () => {
  has(tasksView, /setTimeout\(\(\) => \{ ownerTimer\.current = null; setOwnerPop\(\{ t, \.\.\.ownerAnchor\(el\) \}\); \}, 1000\)/, '悬停 1 秒出现（契约口径约 1 秒）');
  assert.equal(/ownerCloseTimer/.test(tasksView), false, '缺陷修复（Geeson 12:27）：浮层不再因鼠标离开关闭（C-12 断言 3 改口径）');
  has(tasksView, /const ownerLeave = \(\) => \{\s*if \(ownerTimer\.current\) \{ clearTimeout\(ownerTimer\.current\); ownerTimer\.current = null; \}/, '离开只清未触发的悬停计时器');
  has(tasksView, /setOwnerPop\(p => \(p && p\.t\.id === t\.id \? null : \{ t, \.\.\.ownerAnchor\(el\) \}\)\)/, '点击切换（开/关）');
  const { openAgentSessionWithToast } = await loadResourceModule();
  const calls = [], toasts = [];
  const ctx = { get: (name) => name === 'uiWorkspace' ? { openSession: (sid) => calls.push(sid) } : null };
  assert.equal(openAgentSessionWithToast(ctx, 's9', (t) => toasts.push(t)), true, '条目点击经共享 helper 直达会话');
  assert.deepEqual(calls, ['s9']);
});
