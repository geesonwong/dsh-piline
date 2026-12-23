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

test('T025 S4 反馈（第三次）：节点流程页签 = 纵向卡片流 + 状态轨道（C-11 断言 7/9）', () => {
  has(drawer, /data-testid="tasks-flow-list"/, '列表容器锚点');
  has(drawer, /data-testid="tasks-flow-card" data-index=\{String\(i \+ 1\)\} data-kind=\{kind\} aria-current=\{cur \? 'step' : undefined\}/, '卡片锚点：序号、步态与当前环节标记');
  has(drawer, /<div className="pl-flow-rail">\s*<span className="pl-flow-dot" aria-hidden="true"><span className="pl-flow-dot-in" \/><\/span>\s*<\/div>\s*\{i < list\.length - 1 \? <span className=\{'pl-flow-arrow' \+ \(kind === 'done' \? ' is-done' : ''\)\} data-testid="tasks-flow-arrow" aria-hidden="true" \/> : null\}/, '轨道：rail 只放状态点；竖线连接段直接挂卡片（跨过卡间距），tasks-flow-arrow 锚点落竖线上');
  assert.equal(drawer.includes('↓'), false, '不使用 ↓ 字符');
  has(drawer, /<Avatar agent=\{ownerAgent as unknown as UiRow\} size=\{36\} \/>/, '头像 36px（≥36）');
  has(drawer, /className="pl-flow-owner-row"[\s\S]*?className=\{'pl-flow-owner' \+ \(sid \? '' : ' is-static'\)\}[\s\S]*?openSession\(sid\)/, '负责人一行（头像＋名字，可开会话）');
  has(drawer, /\{durText \? <div className="pl-flow-row"><span className="pl-flow-row-k">\{tr\('tasks\.flow\.duration'\)\}<\/span><span className="pl-flow-row-v">\{durText\}<\/span><\/div> : null\}/, '耗时独立一行（标签＋值，缺失不占位）');
  has(drawer, /\{timing\.startedAt != null \? <div className="pl-flow-row"><span className="pl-flow-row-k">\{tr\('tasks\.flow\.started'\)\}<\/span>/, '开始时间独立一行');
  has(drawer, /\{timing\.completedAt != null \? <div className="pl-flow-row"><span className="pl-flow-row-k">\{tr\('tasks\.flow\.completed'\)\}<\/span>/, '完成时间独立一行');
  has(drawer, /\{promptText \? <div className="pl-flow-desc" title=\{promptText\}>\{promptText\}<\/div> : null\}/, '说明全文在 title');
  assert.equal(drawer.includes('renderMarkdown(prompt)'), false, '不铺整段提示词');
  assert.equal(drawer.includes('pl-track-tag'), false, '无带框小方块');
  assert.equal(drawer.includes('pl-flow-sep'), false, '不再用「 · 」挤在一行');
  assert.equal(drawer.includes('FitToBox') || drawer.includes('CanvasEdgeLayer'), false, '无画布');
});

test('T025 S4 反馈（第三次）：卡片样式——边框底色圆角、间距、内层强调条不占位、竖线连续、说明 3 行', () => {
  const tasksCss = read('src/client/styles/tasks.css');
  const list = /(?:^|\n)\.pl-flow-list\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(list, /gap:12px/, '卡间距 12px（10–14px）');
  const card = /(?:^|\n)\.pl-flow-card\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(card, /border:1px solid/, '带边框'); has(card, /border-radius:var\(--pl-radius-3\)/, '圆角走令牌');
  has(card, /background:var\(--dsw-alias-bg-layer-1\)/, '带底色');
  has(card, /grid-template-columns:28px minmax\(0,1fr\)/, '轨道槽 28px 固定，不随强调条偏移');
  const cur = /(?:^|\n)\.pl-flow-card\.is-cur\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(cur, /box-shadow:inset 3px 0 0 var\(--pl-track-warn\)/, '当前环节强调条用 inset box-shadow（不占位）');
  assert.equal(/border-left|padding-left|margin-left|translateX/.test(cur), false, '强调条不得使轨道或内容横向偏移');
  const arrow = /(?:^|\n)\.pl-flow-arrow\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(arrow, /left:22px;top:29px;width:2px;margin-left:-1px;bottom:-28px/, '竖线：挂在卡片上、与圆点同心 x、跨出卡外到下一点顶部（两端间隙 ≤1px）');
  has(tasksCss, /\.pl-flow-card:last-child \.pl-flow-arrow\{display:none\}/, '末卡无竖线');
  const desc = /(?:^|\n)\.pl-flow-desc\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(desc, /-webkit-line-clamp:3/, '说明至多 3 行');
  has(tasksCss, /\.pl-flow-row\{display:flex;align-items:baseline;gap:8px/, '字段行：标签＋值');
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(card + cur), false, '不硬编码色值');
});

test('T025 C-27：跑道与小人入场过渡 250ms（150–400ms），减少动态下为 none', () => {
  const tasksCss = read('src/client/styles/tasks.css');
  has(tasksCss, /\.pl-rowtrack\{animation:pl-rowtrack-in var\(--pl-rowtrack-dur\) var\(--pl-rowtrack-ease\) both\}/, '跑道入场动画走令牌');
  has(tasksCss, /\.pl-rowtrack \.pl-rowtrack-runner\{animation:pl-rowtrack-runner-in var\(--pl-rowtrack-dur\)/, '小人入场动画走令牌');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-rowtrack,\.pl-rowtrack \.pl-rowtrack-runner\{animation:none\}\}/, '减少动态下无过渡');
  const tokens = read('src/client/styles/tokens.css');
  assert.match(tokens, /--pl-rowtrack-dur:250ms/, '时长 250ms 在 150–400ms 内');
  has(tasksCss, /@keyframes pl-rowtrack-in\{from\{opacity:0;transform:translateY\(3px\)\}to\{opacity:1;transform:translateY\(0\)\}\}/, '跑道：淡入 + 轻微上移');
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

test('T025 C-29：节点流程页签内容区可滚动——.pl-flow-list 自己是滚动容器，不改 .pl-pane-fill', () => {
  const tasksCss = read('src/client/styles/tasks.css');
  const list = /(?:^|\n)\.pl-flow-list\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(list, /flex:1 1 auto;min-height:0;overflow-y:auto/, '列表区 flex 填充 + min-height 0 + overflow-y auto（自身可滚）');
  has(list, /overscroll-behavior:contain/, '滚动链不外溢到整页');
  const fill = /(?:^|\n)\.pl-pane-fill\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(fill, /overflow:hidden/, '.pl-pane-fill 保持 overflow:hidden（其他页签滚动行为不变，不给整页解锁）');
});
