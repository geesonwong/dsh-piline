// T025 M2 守卫：抽屉「节点流程」页改纵向环节卡（无画布），点「进度」直达并更新页签记忆。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, has } from './helpers/task-page-fixture.mjs';
const drawer = read('src/client/features/tasks/TaskDetailDrawer.tsx');
const tasksView = read('src/client/features/tasks/TasksView.tsx');
const workspacePanel = read('src/client/features/shells/WorkspacePanel.tsx');

test('T025 M2：抽屉页签带 tasks-drawer-tab / data-key 锚点', () => {
  has(drawer, /data-testid="tasks-drawer-tab" data-key=\{key\}/, '每个页签的锚点与 data-key');
  assert.equal(drawer.includes("'pl-dyn-tab'"), false, '旧 pl-dyn-tab 锚点已由 tasks-drawer-tab 取代');
});

test('T025 S4 反馈 3：节点流程页签 = 纵向时间线（状态轨道列 + 三行主体，无画布，无 ↓ 字符）', () => {
  has(drawer, /data-testid="tasks-flow-list"/, '列表容器锚点');
  has(drawer, /data-testid="tasks-flow-card" data-index=\{String\(i \+ 1\)\} data-kind=\{kind\} aria-current=\{cur \? 'step' : undefined\}/, '卡片锚点：序号、步态与当前环节标记');
  has(drawer, /<div className="pl-flow-rail">[\s\S]*?<span className="pl-flow-dot" aria-hidden="true"><span className="pl-flow-dot-in" \/><\/span>/, '左侧状态轨道列：状态点');
  has(drawer, /className=\{'pl-flow-arrow' \+ \(kind === 'done' \? ' is-done' : ''\)\} data-testid="tasks-flow-arrow" aria-hidden="true" \/>/, '竖线连接段挂在 tasks-flow-arrow 锚点上');
  assert.equal(drawer.includes('↓'), false, '不再使用 ↓ 箭头字符（C-11 断言 9）');
  has(drawer, /<div className="pl-flow-head">\s*<span className="pl-flow-name"[^>]*>[\s\S]*?<span className="pl-flow-pill"><span className="pl-flow-dot-in" aria-hidden="true" \/>\{statusWord\}<\/span>/, '第 1 行：环节名（左）+ 状态药丸「圆点＋文字」（右）');
  has(drawer, /className="pl-flow-meta"[\s\S]*?className=\{'pl-flow-owner' \+ \(sid \? '' : ' is-static'\)\}[\s\S]*?<Avatar agent=\{ownerAgent as unknown as UiRow\} size=\{18\} \/>/, '第 2 行：负责人 18px 头像可开会话');
  has(drawer, /<span className="pl-flow-sep" aria-hidden="true">·<\/span>/, '第 2 行以「 · 」分隔');
  has(drawer, /\{promptText \? <div className="pl-flow-desc" title=\{promptText\}>\{promptText\}<\/div> : null\}/, '第 3 行：说明两行截断全文在 title');
  assert.equal(drawer.includes('renderMarkdown(prompt)'), false, '不铺整段提示词 Markdown');
  assert.equal(drawer.includes('pl-track-tag'), false, '不再出现带边框的时间/耗时小方块（C-11 断言 9）');
  assert.equal(drawer.includes('pl-track-last'), false, '不再出现右对齐独立时间列');
  assert.equal(drawer.includes('FitToBox') || drawer.includes('CanvasEdgeLayer'), false, '无画布');
});

test('T025 S4 反馈 3：时间线样式——状态点实/空心区分、当前步浅底加强调条、高度上限、对齐', () => {
  const tasksCss = read('src/client/styles/tasks.css');
  const card = /(?:^|\n)\.pl-flow-card\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(card, /grid-template-columns:28px minmax\(0,1fr\)/, '左侧 28px 轨道列 + 主体');
  has(card, /background:transparent/, '非当前步无底色');
  assert.equal(/border:(?!0)/.test(card) && !card.includes('border:0'), false, '非当前步无边框');
  has(tasksCss, /\.pl-flow-card\.is-cur\{background:color-mix\(in srgb,var\(--pl-track-warn\) 10%/, '当前步运行态浅底');
  has(tasksCss, /\.pl-flow-card\.is-cur\{[^}]*box-shadow:inset 2px 0 0 var\(--pl-track-warn\)/, '当前步左侧 2px 强调条');
  has(tasksCss, /\.pl-flow-card\.is-done \.pl-flow-dot\{border-color:var\(--pl-track-success\);background:var\(--pl-track-success\)\}/, '已完成：实心绿点');
  has(tasksCss, /\.pl-flow-card\.is-cur \.pl-flow-dot\{border-color:var\(--pl-track-warn\);background:var\(--pl-track-warn\);box-shadow:0 0 0 3px/, '进行中：实心黄点带浅光环');
  has(tasksCss, /\.pl-flow-dot\{[^}]*border:2px solid var\(--dsw-alias-border-l2\);background:var\(--dsw-alias-bg-layer-1\)\}/, '未开始：空心灰点（状态不只靠颜色）');
  has(tasksCss, /\.pl-flow-arrow\{position:absolute;left:50%;top:16px;bottom:-6px;width:2px/, '竖线连接段 2px');
  const desc = /(?:^|\n)\.pl-flow-desc\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(desc, /-webkit-line-clamp:2/, '说明至多两行');
  has(tasksCss, /\.pl-flow-name\{[^}]*font-size:var\(--pl-font-md\);font-weight:600/, '环节名 md/600');
  has(tasksCss, /\.pl-flow-pill\{[^}]*height:18px[^}]*font-size:var\(--pl-font-xs\)/, '状态药丸 xs');
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(card), false, '时间线样式不硬编码色值');
});

test('T025 S4 反馈 1（C-26）：进度格回基线外观——无外框无底色无按钮内边距，仍是可点入口', () => {
  const tasksCss = read('src/client/styles/tasks.css');
  const rule = /(?:^|\n)\.pl-root \.pl-progress-btn\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(rule, /border:0/, 'border 0（与基线计算样式 border-width:0 相等）');
  has(rule, /background:transparent/, '底色透明');
  has(rule, /padding:0/, '无按钮内边距');
  has(rule, /cursor:pointer/, '仍可点击');
  has(tasksView, /className="pl-progress-btn" data-testid="tasks-progress-button"/, '进度入口锚点保留');
  has(tasksView, /saveDrawerTab\('d'\); openTask\(t, 'd'\)/, '点击直达节点流程（C-9 不回退）');
});

test('T025 M2（D-S2-1）：点「进度」= 切「节点流程」页签并更新页签记忆', () => {
  has(tasksView, /saveDrawerTab\('d'\); openTask\(t, 'd'\)/, '进度入口写页签记忆并带期望页签打开抽屉');
  has(workspacePanel, /openTask=\{\(t: UiRow, tab\?: string\) => \{ setDetail\(t\); setDetailTab\(typeof tab === 'string' && tab \? tab : null\); \}\}/, 'WorkspacePanel 接收期望页签');
  has(workspacePanel, /openTab=\{detailTab\} instances=\{state\.instances\}/, '抽屉收到期望页签与实例（环节会话 id 来源）');
  has(drawer, /useEffect\(\(\) => \{ if \(typeof openTab === 'string' && openTab\) \{ setTab\(openTab\); saveDrawerTab\(openTab\); \} \}, \[openTab\]\)/, 'openTab 变化时切换页签并写记忆；不变时不覆盖手动切换');
});
