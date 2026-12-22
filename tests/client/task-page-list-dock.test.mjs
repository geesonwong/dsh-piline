// 任务页 · 列表、抽屉、停靠栏与表格（调整 9 / 23 / 24 / 最终 a,b / 轮 26①）。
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
test('task detail drawer has no translucent backdrop, closes on outside click via useOutsideClose, and keeps other modals unaffected', () => {
  assert.match(drawer, /useOutsideClose\(panelRef, closeStable, \{ active: !editOpen, ignore: t => ignoreClose\(t\) \}\)/, 'drawer uses the shared useOutsideClose hook');
  assert.match(drawer, /ignoreClose = \(t: EventTarget \| null\): boolean =>/, 'S4 退回 §四-2：侧栏点外关闭经 ignoreClose 显式分域'); assert.match(drawer, /\.pl-overlay-host, \.pl-ov-scope, \.pl-modal/, 'S4 第 2 轮退回 §五-2：插件页内浮层（含 .pl-modal-dp）算内部不收侧栏'); assert.equal((drawer.match(/addEventListener\('pointerdown'/g) || []).length, 0, 'R16：抽屉不自写 pointerdown 监听'); assert.equal((drawer.match(/addEventListener\('mousedown'/g) || []).length, 0, 'R16：抽屉不自写 mousedown 监听'); assert.ok(!/addEventListener\([^)]*\)\s*=>\s*[^\n]*contains/.test(drawer), 'R16：contains 只出现在 useOutsideClose 的 ignore 回调里，不自写监听'); assert.ok(!/className="pl-drawer"[^>]*onClick=\{closeStable\}/.test(drawer), 'drawer wrapper no longer handles clicks via backdrop');
  const m = /\.pl-drawer\{([^}]*)\}/.exec(tasksCss);
  assert.ok(m, '.pl-drawer rule exists'); assert.ok(!/background\s*:/.test(m[1]), '.pl-drawer has no translucent background');
  assert.match(m[1], /pointer-events:\s*none/, '.pl-drawer wrapper does not intercept outside clicks'); assert.match(tasksCss, /\.pl-drawer-panel\{[^}]*pointer-events:auto/, 'drawer panel itself remains interactive');
  assert.match(primitivesCss, /\.pl-modal\{[^}]*background:/, 'shared modal mask is untouched');
});
// ---- 调整 23：待决策停靠栏 ----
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
test('调整 23 ②b：StatusFilterMenu 独立成文件且 TasksView 导入它；TaskWorkspace 仍留在 TasksView（重构 B）', () => {
  const menu = read('src/client/features/tasks/StatusFilterMenu.tsx');
  has(menu, /export function StatusFilterMenu\(/, '菜单组件独立导出'); has(menu, /const OPEN_DELAY = 120, CLOSE_DELAY = 260;/, '悬停延迟不变');
  has(menu, /useOutsideClose\(wrapRef, \(\) => setOpen\(false\), \{ active: open, event: 'pointerdown', capture: true \}\)/, '点外关闭不变'); has(menu, /\{open \? <EscapeCatch onEscape=\{\(\) => setOpen\(false\)\} \/> : null\}/, 'EscapeCatch 不变');
  has(menu, /aria-haspopup="true" aria-expanded=\{open\} aria-controls=\{panelId\}/, 'aria 不变'); has(tasksView, /import \{ StatusFilterMenu \} from '\.\/StatusFilterMenu';/, 'TasksView 导入独立菜单');
  assert.equal(/export function StatusFilterMenu/.test(tasksView), false, 'TasksView 不再定义菜单'); has(tasksView, /export function TaskWorkspace\(/, 'TaskWorkspace 留在 TasksView');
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
test('调整 23 ⑥：分类映射写在纯函数里并进了构建清单；⑦ 字典 zh/en 成对、键数与 meta.totals 一致（相对断言）', () => {
  has(libTs, /export function inboxCategoryOf\(kind: unknown\): InboxCategory \| null/, '分类纯函数'); has(libTs, /export const INBOX_CATEGORIES: readonly InboxCategory\[\] = \['blocked', 'heavy', 'light'\];/, '受阻 / 等待 / 询问三类别');
  has(buildMjs, /'src\/client\/lib\/inbox-dock\.ts'/, '纯函数进构建清单'); assert.equal(/from '\.\.\/i18n'|from 'react'/.test(libTs), false, '纯函数零依赖');
  const keys = ['inbox.dock.empty', 'inbox.dock.all', 'inbox.dock.resize', 'inbox.dock.filterLabel', 'inbox.dock.taskLabel', 'inbox.dock.tasksAll', 'inbox.dock.none'];
  for (const k of keys) { assert.ok(dict.zh[k], `zh 缺 ${k}`); assert.ok(dict.en[k], `en 缺 ${k}`); has(dockTsx, new RegExp(k.replace('.', '\\.') + "'"), `组件用到 ${k}`); }
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'totals 与实测键数不符'); assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'totals 与实测键数不符');
  assert.equal(/待决策|受阻|等待|询问/.test(dockTsx.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), false, '组件里不写中文文案'); assert.equal(exists('src/client/styles/inbox.css'), false, '不得新增 CSS 文件');
});
// ---- 调整 24：环节卡片会话 + 底栏交互 ----
test('调整 24 ①：环节卡片可打开的会话 id 来自纯函数 trackSessionIdOf；已完成环节退回实例上的会话；宿主桥缺失或打开失败出提示', () => {
  has(nodeTrackLib, /export function trackSessionIdOf\(/, '纯函数'); has(nodeTrackLib, /if \(direct\) return direct;/, '正在执行的环节用 Host 给的 id');
  has(nodeTrackLib, /if \(!instId \|\| n\.startedAt == null \|\| !Array\.isArray\(instances\)\) return null;/, '没开工的环节没有会话'); has(nodeTrackLib, /if \(!inst \|\| String\(inst\.id \?\? ''\) !== instId\) continue;/, '按节点自己的实例取，不串到别的实例');
  has(tasksView, /<NodeTrack task=\{t\} agents=\{agents\} ctx=\{ctx\} openTask=\{openTask\} setToast=\{setToast\} instances=\{state\.instances\} \/><\/td>/, '列表视图传 instances');
  has(tasksView, /<NodeTrack task=\{t\} agents=\{agents\} ctx=\{ctx\} openTask=\{openTask\} setToast=\{setToast\} instances=\{state\.instances\} \/><\/div>/, '卡片视图传 instances'); has(nodeTrackTsx, /instances\?: unknown;/, 'NodeTrack 接 instances');
  has(nodeTrackTsx, /const sid = trackSessionIdOf\(/, 'sid 来自纯函数'); assert.equal(/assigneeRuntimeSessionId \|\| ''/.test(nodeTrackTsx), false, '不得再只认 Host 的运行时会话 id');
  has(nodeTrackTsx, /<button type="button" className=\{'pl-track-person' \+ \(sid \? '' : ' no-session'\)\}/, '有会话 id 即渲染可点击按钮'); has(nodeTrackTsx, /if \(!ctx \|\| !openAgentSession\(ctx, sid\)\) setToast\?\.\(\{ text: tr\('tasks\.file\.openFailed'\), kind: 'warn' \}\)/, '宿主桥缺失或打开失败给可见提示');
  assert.equal(/if \(ctx\) openAgentSession\(ctx, sid\);/.test(nodeTrackTsx), false, '旧的静默写法须删除'); has(nodeTrackTsx, /if \(!sid\) \{ setToast\?\.\(\{ text: tr\('tasks\.track\.noSession'\) \}\); return; \}/, '确实没有会话时提示而不是静默');
});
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
test('最终 (a)：状态筛选菜单——.pl-status-opt 基础规则是横向一行（display:flex）且带悬停底色', () => {
  const base = rule('pl-status-opt');
  has(base, /display:flex/, '基础规则 display:flex（每项横向一行）'); has(base, /align-items:center/, '一行内垂直居中');
  has(base, /white-space:nowrap/, '不换行'); has(base, /font-size:var\(--pl-font-sm\)/, '字号走令牌');
  has(tasksCss, /(?:^|\n)\.pl-status-opt:hover\{[^}]*background:var\(--dsw-alias-bg-layer-2\)\}/, '悬停底色');
});
test('最终 (b)：底栏拖拽方向——把手在顶边，向上拖（clientY 变小）变高，向下拖变矮，并钳制', () => {
  has(dockTsx, /const startY = e\.clientY, startH = height;/, '起点'); has(dockTsx, /clampInboxDockHeight\(startH - \(ev\.clientY - startY\), panelHeight\)/, '高度 = 起点 − 位移');
  assert.equal(/startH \+ \(ev\.clientY - startY\)/.test(dockTsx), false, '不得是向下拖变高的旧写法'); has(tasksCss, /\.pl-inbox-grip\{[^}]*top:-\d+px/, '把手在上边缘');
  has(tasksCss, /\.pl-inbox-grip\{[^}]*cursor:row-resize/, '上下调尺寸光标');
});
// ---- 轮 26 ①：表格外层不裁切 + 底部留白 ----
test('轮 26 ①：任务表格外层放开裁切，表格后是同高留白元素（滚动容器内真实内容）', () => {
  assert.match(tasksView, /className="pl-card pl-ttable-card"/, '表格外层带 pl-ttable-card'); assert.match(tasksCss, /\.pl-card\.pl-ttable-card\{overflow:visible\}/, '表格外层不再 overflow:hidden');
  assert.match(tasksCss, /\.pl-ttable-reserve\{flex:0 0 auto;height:var\(--pl-track-bottom-reserve\);pointer-events:none\}/, '表格后留白 = 底部预留令牌'); assert.match(tasksView, /<div className="pl-ttable-reserve" aria-hidden="true" \/>/, '留白元素渲染在表格后');
  assert.match(tasksCss, /\.pl-task-group\{padding-bottom:var\(--pl-track-bottom-reserve\)/, '卡片视图分组仍留出底部空间'); assert.ok(!/\.pl-tv\{padding-bottom:var\(--pl-track-bottom-reserve\)\}/.test(tasksCss), '受约束的 .pl-tv 不再用 padding 充当滚动留白');
});
