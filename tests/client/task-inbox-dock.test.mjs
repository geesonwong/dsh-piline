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


test('调整 23 ①：置顶的待决策区整体移除——TasksView 不再渲染 DecisionInbox，DecisionPanel 不再导出它，旧折叠键与旧样式类删除', () => {
  assert.equal(/DecisionInbox/.test(tasksView), false); assert.equal(/DecisionInbox/.test(decisionTsx), false);
  assert.equal(/piline\.inbox\.collapsed/.test(decisionTsx), false);
  for (const cls of ['pl-inbox-head', 'pl-inbox-sum', 'pl-inbox-hint', 'pl-inbox-cards']) assert.equal(rule(cls), '', `旧样式 .${cls} 仍在`);
  assert.equal(/(?:^|\n)\.pl-inbox[,{]/.test(tasksCss), false, '旧置顶容器 .pl-inbox 仍在');
  for (const p of ['src/client/features/tasks/TasksView.tsx', 'src/client/features/gate/DecisionPanel.tsx', 'src/client/features/gate/InboxDock.tsx']) assert.equal(/piline\.inbox\.collapsed/.test(read(p)), false);
});

test('调整 23 ②：任务页上下两块——TaskWorkspace 先看板后停靠栏，看板占剩余高度', () => {
  has(tasksView, /import \{ InboxDock \} from '\.\.\/gate\/InboxDock';/, 'InboxDock 引入');
  const layout = /<div className="pl-task-layout"[^>]*>\s*<div className="pl-task-main"><TasksView \{\.\.\.p\} \/><\/div>\s*<InboxDock state=\{p\.state\} panelHeight=\{avail\} \/>\s*<\/div>/.exec(tasksView);
  assert.ok(layout, 'TaskWorkspace 须为：pl-task-main（TasksView）在前，InboxDock 紧随其后');
  const layoutRule = /(?:^|\n)\.pl-task-layout\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(layoutRule, /flex-direction:column/, '任务页纵向排布');
  const main = rule('pl-task-main');
  has(main, /flex:1/, '看板占剩余高度'); has(main, /overflow:auto/, '看板可滚动');
  const dock = rule('pl-inbox-dock');
  has(dock, /flex:0 0 auto/, '停靠栏不伸缩'); has(dock, /max-height:60%/, '停靠栏不超过面板 60%');
});

test('调整 23 ③（24 改为 36px）：折叠细栏——高度走令牌；标题 + 各类数量（为 0 不显示）；全部为 0 显示「暂无待决策」且按钮禁用', () => {
  has(tokensCss, /--pl-inbox-bar-h:36px/, '细栏高度令牌'); assert.equal(rule('pl-inbox-bar').match(/height:var\(--pl-inbox-bar-h\)/)?.[0], 'height:var(--pl-inbox-bar-h)');
  assert.equal(rule('pl-inbox-bar').match(/font:[^;]*12px/)?.[0], undefined, '细栏不得硬编码字号'); has(dockTsx, /INBOX_DOCK\.barHeight/, '组件用常量给细栏高度');
  has(dockTsx, /className="pl-inbox-bar" onClick=\{\(\) => setOpen\(true\)\} aria-expanded=\{false\} disabled=\{!total\}/, '细栏是展开按钮，无卡时禁用'); has(dockTsx, /inboxBarParts\(counts, label\)/, '数量片段来自纯函数');
  has(dockTsx, /parts\.map\(\(p\) => <span className="pl-inbox-bar-part" key=\{p\}>\{p\}<\/span>\)/, '每个类别一个片段'); has(dockTsx, /<span className="pl-inbox-bar-empty">\{tr\('inbox\.dock\.empty'\)\}<\/span>/, '无卡显示暂无待决策');
  assert.equal(dict.zh['inbox.dock.empty'], '暂无待决策'); assert.equal(dict.en['inbox.dock.empty'], 'Nothing pending'); has(tasksCss, /\.pl-inbox-bar:not\(:disabled\) \.pl-inbox-bar-title::after,\.pl-inbox-bar-part\+\.pl-inbox-bar-part::before\{content:"·"/, '标题后与片段间由样式加分隔点');
  has(dockTsx, /const expanded = prefs\.open && total > 0;/, '无卡不展开'); has(dockTsx, /\{shown\.length \? null : <div className="pl-inbox-dock-none">\{tr\('inbox\.dock\.none'\)\}<\/div>\}/, '筛选为空须有占位文案，不留空白');
});

test('调整 23 ④：展开态结构——拖动把手、标题与收起按钮、类型筛选四个（单选）、任务编号筛选（最前「全部任务」、单选）、卡片竖向滚动并复用 InboxCard', () => {
  has(decisionTsx, /export function InboxCard\(/, '卡片组件导出复用'); has(dockTsx, /import \{ decisionCards, InboxCard \} from '\.\/DecisionPanel';/, '复用卡片与唯一的卡片组装函数');
  has(dockTsx, /<InboxCard key=\{c\.key\} card=\{c\} \/>/, '卡片本体不重做'); has(dockTsx, /className=\{'pl-inbox-grip' \+ \(resizing \? ' on' : ''\)\} role="separator" aria-orientation="horizontal" tabIndex=\{0\} onPointerDown=\{startResize\} onKeyDown=\{onGripKey\}/, '上边缘拖动把手（可键盘操作）');
  has(dockTsx, /className="pl-inbox-collapse" onClick=\{e => \{ e\.stopPropagation\(\); setOpen\(false\); \}\}[^>]*><FoldIcon open size=\{13\} \/>\{tr\('inbox\.collapse'\)\}/, '收起按钮');
  has(dockTsx, /const KIND_FILTERS: readonly InboxKindFilter\[\] = \['all', \.\.\.INBOX_CATEGORIES\];/, '类型筛选 = 全部 + 三类'); has(dockTsx, /className=\{'pl-inbox-chip' \+ \(on \? ' on' : ''\)\} data-kind=\{k\} aria-pressed=\{on\} onClick=\{\(\) => inboxDockStore\.set\(\{ kind: k \}\)\}/, '类型筛选单选按钮');
  has(dockTsx, /\{k === 'all' \? tr\('inbox\.dock\.all'\) : label\(k\)\} \{n\}/, '类型按钮各带数量'); has(dockTsx, /const tasks = inboxTasks\(byKind\);/, '任务编号来自类型筛选后的卡片');
  has(dockTsx, /aria-pressed=\{taskId === null\} onClick=\{\(\) => inboxDockStore\.set\(\{ taskId: null \}\)\}>\{tr\('inbox\.dock\.tasksAll'\)\}/, '最前是全部任务'); has(dockTsx, /className=\{'pl-inbox-chip' \+ \(on \? ' on' : ''\)\} data-task-id=\{t\.id\} aria-pressed=\{on\}/, '任务编号单选按钮');
  has(dockTsx, /const shown = inboxFilterCards\(cards, prefs\.kind, taskId\);/, '筛选叠加走纯函数');
  const cards = rule('pl-inbox-dock-cards');
  has(cards, /flex-wrap:wrap/, '卡片流式换行'); has(cards, /overflow:auto/, '主体可滚动'); has(cards, /flex:1 1 auto/, '主体吃剩余高度'); has(cards, /justify-content:flex-start/, '卡片左对齐');
  has(tasksCss, /\.pl-inbox-dock \.pl-inbox-card\{flex:1 1 var\(--pl-inbox-card-min\);width:auto;min-width:var\(--pl-inbox-card-min\);max-width:var\(--pl-inbox-card-max\)\}/, '卡片在最小最大宽度之间拉伸'); assert.equal(rule('pl-inbox-filters,') + rule('pl-inbox-tasks'), '', '不再固定占两行');
  const filterRows = rule('pl-inbox-filters');
  has(filterRows, /flex-wrap:wrap/, '筛选行放不下时在行内换行'); has(filterRows, /flex:0 0 auto/, '筛选行不被压缩'); has(filterRows, /justify-content:flex-start/, '筛选左对齐'); assert.equal(rule('pl-inbox-chip').match(/font-size:[^;]+/)?.[0], 'font-size:var(--pl-font-xs)');
});

test('调整 23 ⑤：外壳交互复用原 Agent 树面板实现（9809fac）改调高度——钳制、指针拖动、键盘微调、记状态；红线 R16 与 R7', () => {
  has(libTs, /barHeight: 36, minHeight: 280, defaultHeight: 372, maxHeightRatio: 0\.6, keyStep: 16/, '关键数值集中为常量'); has(libTs, /export function clampInboxDockHeight\(/, '高度钳制是纯函数');
  has(libTs, /'piline\.inboxDock\.ui\.v1'/, '偏好键另起'); has(libTs, /export const inboxDockStore/, '偏好内存正本');
  has(dockTsx, /useStoreSync\(inboxDockStore\)/, '外部 store 订阅只用 useStoreSync'); has(dockTsx, /useResize\(rootRef,/, '尺寸监听只用 useResize');
  assert.equal(/addEventListener\('resize'|new ResizeObserver|\.listeners\.add\(/.test(dockTsx), false, '不得另写尺寸监听或手工订阅'); assert.equal(/useOutsideClose|overlays|createPortal|pl-overlay/.test(dockTsx), false, '停靠栏不新建浮层（点卡片仍走 DecisionPanel 既有弹框）');
  has(dockTsx, /const startY = e\.clientY, startH = height;/, '拖动起点'); has(dockTsx, /inboxDockStore\.set\(\{ height: clampInboxDockHeight\(startH - \(ev\.clientY - startY\), panelHeight\) \}\)/, '把手在顶边：向上拖变高、向下拖变矮并钳制');
  has(dockTsx, /for \(const ev of \['pointermove', 'pointerup', 'pointercancel'\] as const\)/, '拖动监听三种事件'); has(dockTsx, /document\.body\.style\.cursor = 'row-resize'/, '拖动时光标为上下调尺寸');
  has(dockTsx, /cleanupRef\.current = finish;/, '卸载时清理'); has(dockTsx, /e\.key !== 'ArrowUp' && e\.key !== 'ArrowDown'/, '键盘上下微调');
  has(dockTsx, /aria-valuenow=\{height\} aria-valuemin=\{INBOX_DOCK\.minHeight\} aria-valuemax=\{maxH\}/, '把手暴露当前与上下限'); has(dockTsx, /const height = clampInboxDockHeight\(prefs\.height, panelHeight\)/, '渲染时按面板高度重新钳制');
  const grip = rule('pl-inbox-grip');
  has(grip, /cursor:row-resize/, '把手光标'); has(grip, /touch-action:none/, '触屏可拖'); has(tokensCss, /--pl-inbox-dock-min-h:280px/, '最小高度令牌（至少露出两张卡）');
  const openRule = /(?:^|\n)\.pl-inbox-dock\.open\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(openRule, /min-height:min\(var\(--pl-inbox-dock-min-h\),100%\)/, '展开态最小高度走令牌且不超过面板'); has(rule('pl-inbox-dock'), /margin-top:var\(--pl-space-2\)/, '与看板的间距走令牌');
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(rule('pl-inbox-dock') + rule('pl-inbox-bar') + rule('pl-inbox-chip') + rule('pl-inbox-chip.on') + rule('pl-inbox-grip') + rule('pl-inbox-collapse')), false, '停靠栏样式不得硬编码色值');
});

test('调整 23 ⑥：分类映射写在纯函数里并进了构建清单；⑦ 字典 zh/en 成对（相对断言）', () => {
  has(libTs, /export function inboxCategoryOf\(kind: unknown\): InboxCategory \| null/, '分类纯函数'); has(libTs, /export const INBOX_CATEGORIES: readonly InboxCategory\[\] = \['blocked', 'heavy', 'light'\];/, '受阻 / 等待 / 询问三类别');
  has(buildMjs, /'src\/client\/lib\/inbox-dock\.ts'/, '纯函数进构建清单'); assert.equal(/from '\.\.\/i18n'|from 'react'/.test(libTs), false, '纯函数零依赖');
  const keys = ['inbox.dock.empty', 'inbox.dock.all', 'inbox.dock.resize', 'inbox.dock.filterLabel', 'inbox.dock.taskLabel', 'inbox.dock.tasksAll', 'inbox.dock.none'];
  for (const k of keys) { assert.ok(dict.zh[k], `zh 缺 ${k}`); assert.ok(dict.en[k], `en 缺 ${k}`); has(dockTsx, new RegExp(k.replace('.', '\\.') + "'"), `组件用到 ${k}`); }
  assert.equal(/待决策|受阻|等待|询问/.test(dockTsx.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), false, '组件里不写中文文案'); assert.equal(exists('src/client/styles/inbox.css'), false, '不得新增 CSS 文件');
});
// ---- 调整 24：环节卡片会话 + 底栏交互 ----

test('调整 24 ②：细栏加粗到 36px（两主题同值），内容垂直居中', () => {
  assert.equal(/--pl-inbox-bar-h:36px/.test(tokensCss), true); assert.equal(/--pl-inbox-bar-h:28px/.test(tokensCss), false);
  const bar = rule('pl-inbox-bar');
  has(bar, /align-items:center/, '垂直居中'); has(bar, /height:var\(--pl-inbox-bar-h\)/, '高度走令牌');
});

test('调整 24 ③：整条底栏可点——折叠态整条是按钮；展开态头部 role=button、空白处收起、按钮不冒泡、Enter/空格；减少动态不过渡', () => {
  has(dockTsx, /<button type="button" className="pl-inbox-bar" onClick=\{\(\) => setOpen\(true\)\} aria-expanded=\{false\} disabled=\{!total\}/, '折叠态整条是展开按钮');
  const collapsedBranch = dockTsx.slice(dockTsx.indexOf('if (!expanded) return'), dockTsx.indexOf('return (<section className={cls} ref={rootRef} style={{ height: `${height}px` }}'));
  assert.ok(collapsedBranch.length > 0 && !/pl-inbox-grip/.test(collapsedBranch), '折叠态没有把手（整条都可点）'); has(dockTsx, /<div className="pl-inbox-bar" role="button" tabIndex=\{0\} aria-expanded title=\{tr\('inbox\.collapse'\)\}/, '头部栏键盘可达');
  has(dockTsx, /onClick=\{e => \{ if \(e\.target !== e\.currentTarget && \(e\.target as HTMLElement\)\.closest\?\.\('button'\)\) return; setOpen\(false\); \}\}/, '头部空白处收起；来自按钮的点击不处理');
  has(dockTsx, /onKeyDown=\{e => \{ if \(e\.target !== e\.currentTarget\) return; if \(e\.key === 'Enter' \|\| e\.key === ' '\) \{ e\.preventDefault\(\); setOpen\(false\); \} \}\}/, 'Enter / 空格收起；按钮上的按键不重复处理');
  has(dockTsx, /className="pl-inbox-collapse" onClick=\{e => \{ e\.stopPropagation\(\); setOpen\(false\); \}\}/, '收起按钮阻止冒泡'); has(tasksCss, /div\.pl-inbox-bar\[role="button"\]\{cursor:pointer;transition:background var\(--pl-dur-1\)\}/, '头部有悬停反馈，时长走令牌');
  has(tasksCss, /div\.pl-inbox-bar:focus-visible\{outline:2px solid/, '头部键盘焦点可见'); has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{button\.pl-inbox-bar,div\.pl-inbox-bar\[role="button"\]\{transition:none\}\}/, '减少动态效果下不过渡');
});

test('调整 24 ④：两组筛选同一行——类型、分隔、任务编号在同一个容器里，左对齐，放不下时行内换行', () => {
  const open = dockTsx.slice(dockTsx.indexOf('className="pl-inbox-filters"'), dockTsx.indexOf('className="pl-inbox-dock-cards"'));
  assert.ok(open.length > 0); has(open, /KIND_FILTERS\.map\(/, '类型筛选');
  has(open, /<span className="pl-inbox-sep" role="separator"/, '中间有分隔'); has(open, /tr\('inbox\.dock\.tasksAll'\)/, '任务编号');
  has(open, /tasks\.map\(\(t\) =>/, '任务编号按钮'); assert.equal(/pl-inbox-tasks/.test(dockTsx), false, '不再有单独的任务编号行');
  const r = rule('pl-inbox-filters');
  has(r, /justify-content:flex-start/, '左对齐'); has(r, /flex-wrap:wrap/, '行内自然换行'); assert.equal(/overflow-x:auto|overflow-x:scroll/.test(r), false, '不横向滚动');
  const sep = rule('pl-inbox-sep'); has(sep, /width:1px;height:16px/, '分隔是竖线');
});

test('调整 24 ⑤：卡片左对齐流式排列——最小/最大宽度令牌，flex:1 1 min + max-width；窄视图最小宽度占满整行', () => {
  assert.equal(/--pl-inbox-card-min:280px; --pl-inbox-card-max:360px/.test(tokensCss), true);
  const card = /\.pl-inbox-dock \.pl-inbox-card\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(card, /flex:1 1 var\(--pl-inbox-card-min\)/, '以最小宽度为基准拉伸'); has(card, /min-width:var\(--pl-inbox-card-min\)/, '最小宽度'); has(card, /max-width:var\(--pl-inbox-card-max\)/, '最大宽度'); assert.equal(/width:100%;max-width:none/.test(card), false, '不再一行一张');
  const cards = rule('pl-inbox-dock-cards');
  has(cards, /flex-direction:row|flex-wrap:wrap/, '流式换行'); has(cards, /align-content:flex-start/, '多行靠上'); has(cards, /justify-content:flex-start/, '左对齐');
  const narrow = rule('pl-inbox-dock.narrow');
  has(narrow, /--pl-inbox-card-min:100%;--pl-inbox-card-max:100%/, '窄视图卡片占满整行'); has(read('src/client/lib/inbox-dock.ts'), /barHeight: 36, minHeight: 280, defaultHeight: 372, maxHeightRatio: 0\.6/, '关键数值');
});
// ---- 最终 a/b：状态筛选菜单与底栏拖拽方向 ----

test('最终 (b)：底栏拖拽方向——把手在顶边，向上拖（clientY 变小）变高，向下拖变矮，并钳制', () => {
  has(dockTsx, /const startY = e\.clientY, startH = height;/, '起点'); has(dockTsx, /clampInboxDockHeight\(startH - \(ev\.clientY - startY\), panelHeight\)/, '高度 = 起点 − 位移');
  assert.equal(/startH \+ \(ev\.clientY - startY\)/.test(dockTsx), false, '不得是向下拖变高的旧写法'); has(tasksCss, /\.pl-inbox-grip\{[^}]*top:-\d+px/, '把手在上边缘');
  has(tasksCss, /\.pl-inbox-grip\{[^}]*cursor:row-resize/, '上下调尺寸光标');
});
// ---- 轮 26 ①：表格外层不裁切 + 底部留白 ----
