// T025 M4 守卫：待决策区去壳——一行横向卡片 + 一行居中筛选，无卡不渲染（C-15～C-19）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  read, exists, tasksCss, tokensCss, dict, cssRule as rule, has, loadResourceModule,
} from './helpers/task-page-fixture.mjs';
const tasksView = read('src/client/features/tasks/TasksView.tsx');
const dockTsx = read('src/client/features/gate/InboxDock.tsx');
const decisionTsx = read('src/client/features/gate/DecisionPanel.tsx');
const libTs = read('src/client/lib/inbox-dock.ts');
const buildMjs = read('scripts/build.mjs');

test('T025 M4（C-15 断言 1）：停靠栏外壳整体移除——细栏、把手、键盘微调、展开/高度记忆不留', () => {
  for (const banned of ['pl-inbox-bar', 'pl-inbox-grip', 'pl-inbox-collapse', 'pl-inbox-dock-cards', 'startResize', 'onGripKey', 'useStoreSync', 'inboxDockStore', 'useResize', 'INBOX_DOCK.barHeight', 'INBOX_DOCK_STORAGE_KEY', 'FoldIcon', 'panelHeight)']) {
    assert.ok(!dockTsx.includes(banned), `InboxDock 不得再引用 ${banned}`);
  }
  assert.equal(dockTsx.includes('prefs.open'), false, '展开状态记忆不再使用');
  assert.equal(dockTsx.includes('prefs.height'), false, '高度偏好不再使用');
  assert.equal(exists('src/client/features/gate/InboxDock.tsx'), true);
});

test('T025 M4（C-18）：无卡时整块不渲染，不留收起壳', () => {
  has(dockTsx, /const \[kind, setKind\] = useState<InboxKindFilter>\('all'\)/, '筛选为页内状态');
  has(dockTsx, /if \(!total\) return null;/, '无卡整块 return null');
  assert.ok(dockTsx.indexOf('useState') < dockTsx.indexOf('if (!total) return null;'), 'hooks 在提前 return 之前（React #300）');
});

test('T025 M4（C-15）：一行横向卡片（inbox-row）+ 一行居中筛选（inbox-filters）', () => {
  has(dockTsx, /className="pl-inbox-cards" data-testid="inbox-row"/, '卡片行锚点');
  has(dockTsx, /className="pl-inbox-filters" data-testid="inbox-filters" role="group"/, '筛选行锚点');
  const cards = rule('pl-inbox-cards');
  has(cards, /display:flex/, '卡片一行排布'); has(cards, /overflow-x:auto/, '卡片行真横向滚动');
  assert.equal(cards.includes('flex-wrap'), false, '不换行（C-15 断言 4）');
  assert.ok(tasksCss.includes('max-width:min(320px,var(--pl-inbox-card-max))'), '单卡宽度 ≤320px（C-15 断言 3）');
  const filters = rule('pl-inbox-filters');
  has(filters, /justify-content:center/, '筛选按钮居中（C-15 断言 5）');
  assert.equal(/flex-wrap:wrap/.test(rule('pl-inbox-filters')) && /flex:0 0 auto/.test(rule('pl-inbox-filters')), false, '旧停靠栏筛选规则已删除，同名新规则不残留旧属性');
  has(rule('pl-task-main'), /flex:1/, '任务列表占满（随 InboxDock 为 null 自然回收）');
});

test('T025 M4：卡片锚点 data-kind / data-task-id / data-ts；最新在前；卡片本体复用 InboxCard', () => {
  has(decisionTsx, /data-testid="inbox-card" data-kind=\{card\.kind\} data-task-id=\{card\.taskId\} data-ts=\{String\(Number\(card\.at\) \|\| 0\)\}/, '卡片锚点 testid + 三属性（契约 §0.2 inbox-card）');
  has(dockTsx, /\[\.\.\.shown\]\.sort\(\(a, b\) => tsOf\(b\.at\) - tsOf\(a\.at\)\)/, '全局按时间倒序（最新在前，C-15 断言 2）');
  has(dockTsx, /<InboxCard key=\{c\.key\} card=\{c\} \/>/, '卡片本体复用，四行信息不重做');
  assert.equal(/pl-inbox-card-kind/.test(decisionTsx.split('pl-inbox-row top')[1]?.split('pl-inbox-row src')[0] || ''), true, '类型标签仍在首行');
});

test('T025 M4：筛选按钮锚点 data-group / data-value；类型 = 全部 + 三类，任务 = 全部任务 + 各任务', () => {
  has(dockTsx, /data-testid="inbox-filter" data-group="type" data-value=\{k\}/, '类型筛选按钮锚点');
  has(dockTsx, /data-testid="inbox-filter" data-group="task" data-value="all"/, '全部任务按钮锚点');
  has(dockTsx, /data-testid="inbox-filter" data-group="task" data-value=\{t\.id\}/, '任务筛选按钮锚点');
  has(dockTsx, /const KIND_FILTERS: readonly InboxKindFilter\[\] = \['all', \.\.\.INBOX_CATEGORIES\];/, '类型 = 全部 + 三类');
  has(dockTsx, /const tasks = inboxTasks\(byKind\);/, '任务编号来自类型筛选后的卡片');
  has(dockTsx, /const shown = inboxFilterCards\(cards, kind, taskIdOn\);/, '筛选叠加走纯函数');
  has(dockTsx, /<span className="pl-inbox-sep" role="separator"/, '类型与任务之间分隔线');
});

test('T025 M4（C-19 回归）：决策弹框与右上角入口未触碰；分类纯函数与构建清单保持', () => {
  has(decisionTsx, /export function InboxCard\(/, '卡片组件仍在 DecisionPanel');
  has(decisionTsx, /const onClick = \(\) => decisionBus\.open\(decisionCardToTarget\(card\)\);/, '点卡片仍走既有决策弹框');
  assert.equal(exists('src/client/features/gate/ChatInboxButton.tsx'), true, '右上角入口文件未被删除');
  has(libTs, /export function inboxCategoryOf\(kind: unknown\): InboxCategory \| null/, '分类纯函数');
  has(buildMjs, /'src\/client\/lib\/inbox-dock\.ts'/, '纯函数进构建清单');
  assert.equal(/from '\.\.\/i18n'|from 'react'/.test(libTs), false, '纯函数零依赖');
  for (const k of ['inbox.dock.all', 'inbox.dock.filterLabel', 'inbox.dock.taskLabel', 'inbox.dock.tasksAll']) {
    assert.ok(dict.zh[k] && dict.en[k], `字典 zh/en 成对：${k}`);
  }
});

test('T025 M4：旧停靠栏样式不再被引用（样式清理留 M5，但新结构样式进 tasks.css）', () => {
  has(tasksCss, /\.pl-inbox-strip\{display:flex;flex-direction:column/, '新容器样式');
  assert.ok(tokensCss.includes('--pl-inbox-card-max:360px'), '令牌基线不动（收窄归 T2 裁决）');
});
