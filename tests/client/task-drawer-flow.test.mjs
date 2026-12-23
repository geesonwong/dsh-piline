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

test('T025 S4 反馈（方案 A，Geeson 12:39 选定）：节点流程页签 = 卡片流 + 52px 左栏头像 + 虚线两栏字段（C-11 断言 7/9/12）', () => {
  has(drawer, /data-testid="tasks-flow-list"/, '列表容器锚点');
  has(drawer, /data-testid="tasks-flow-card" data-index=\{String\(i \+ 1\)\} data-kind=\{kind\} aria-current=\{cur \? 'step' : undefined\}/, '卡片锚点');
  has(drawer, /<div className="pl-flow-rail">\s*<span className="pl-flow-dot" aria-hidden="true"><span className="pl-flow-dot-in" \/><\/span>\s*<\/div>\s*\{i < list\.length - 1 \? <span className=\{'pl-flow-arrow'/, '轨道槽只放圆点，竖线挂卡片');
  assert.equal(drawer.includes('↓'), false, '不用 ↓ 字符');
  has(drawer, /<Avatar agent=\{ownerAgent as unknown as UiRow\} size=\{52\} \/>/, '左栏 52px 圆头像（方案 A）');
  has(drawer, /<div className="pl-flow-name" title=\{String\(n\.name \|\| ''\)\}><span className="pl-flow-seq">\{String\(n\.displayId \|\| i \+ 1\)\}<\/span>\{String\(n\.name \|\| ''\)\}<\/div>/, '第一行序号＋环节名');
  has(drawer, /className=\{'pl-flow-owner' \+ \(sid \? '' : ' is-static'\)\}[\s\S]*?openSession\(sid\)/, '负责人名（可开会话）在名字下方');
  has(drawer, /<span className="pl-flow-pill"><span className="pl-flow-dot-in" aria-hidden="true" \/>\{statusWord\}<\/span>/, '状态药丸右对齐同行');
  has(drawer, /<div className="pl-flow-fields">[\s\S]*?pl-flow-field[\s\S]*?pl-flow-row-k">\{tr\('tasks\.flow\.duration'\)\}<\/span><span className="pl-flow-row-v">\{durText\}/, '虚线分隔后两栏字段：标签左值右');
  has(drawer, /\{timing\.startedAt != null \? <div className="pl-flow-field">[\s\S]*?\{friendlyTimeText\(timing\.startedAt\)\}/, '开始时间走中文相对时间');
  has(drawer, /\{promptText \? <div className="pl-flow-desc" title=\{promptText\}>/, '说明全文在 title');
  assert.equal(drawer.includes('renderMarkdown(prompt)'), false, '不铺整段提示词');
  assert.equal(drawer.includes('trackDuration('), false, '时长不再走 trackDuration（h/m 缩写）');
  assert.equal(drawer.includes('timeLabel('), false, '时点不再走 timeLabel（12-11 日期混排）');
  has(drawer, /flowDurationZh\(ms, tr/, '时长走卡片专用中文格式化');
});

test('T025 S4 方案 A 样式：卡片 14px 圆角/14×16 内边距/12 间距；虚线分隔；悬停浮起 translateY(-3px)+投影 0.22s；减少动态无过渡', () => {
  const tasksCss = read('src/client/styles/tasks.css');
  has(tasksCss, /\.pl-flow-list\{[^}]*gap:12px/, '卡间距 12');
  const box = /(?:^|\n)\.pl-flow-box\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(box, /padding:14px 16px;border:1px solid/, '内边距 14×16 + 1px 边框'); has(box, /border-radius:14px/, '圆角 14'); has(box, /background:var\(--dsw-alias-bg-layer-1\)/, '带底色');
  has(box, /transition:transform \.22s cubic-bezier\(\.2,\.8,\.2,1\),box-shadow \.22s/, '过渡约 0.22s');
  has(tasksCss, /\.pl-flow-card:hover \.pl-flow-box\{transform:translateY\(-3px\);box-shadow:0 12px 28px color-mix\(in srgb,var\(--dsw-alias-label-primary\) 14%,transparent\)/, '悬停浮起 3px + 柔和投影（令牌化）');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-flow-box\{transition:none\}\.pl-flow-card:hover \.pl-flow-box\{transform:none\}\}/, '减少动态下无过渡无位移');
  has(tasksCss, /\.pl-flow-ava\{[^}]*width:52px;height:52px;border-radius:50%/, '52px 圆头像');
  has(tasksCss, /\.pl-flow-name\{[^}]*font-size:var\(--pl-flow-name-fs\);font-weight:600/, '环节名走专用令牌 /600');
  assert.match(read('src/client/styles/tokens.css'), /--pl-flow-name-fs:15px/, '令牌值 15px（原型）');
  const fields = /(?:^|\n)\.pl-flow-fields\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(fields, /grid-template-columns:1fr 1fr/, '两栏'); has(fields, /border-top:1px dashed/, '虚线分隔');
  has(tasksCss, /\.pl-flow-field\{display:flex;justify-content:space-between/, '标签左值右');
  const desc = /(?:^|\n)\.pl-flow-desc\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(desc, /-webkit-line-clamp:3/, '说明至多 3 行');
  // T025 跟进 1（判据对象修正，非放宽）：强调条从外层 .pl-flow-card 改判到卡片盒 .pl-flow-box（落在卡片范围内、随悬停位移）；
  // 并反向断言外层网格不再带 box-shadow（否则条落在轨道槽左缘、与圆点错位且伸出卡片）。
  const cur = /(?:^|\n)\.pl-flow-card\.is-cur \.pl-flow-box\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(cur, /box-shadow:inset 3px 0 0 var\(--pl-track-warn\)/, '当前卡强调条 inset 挂在卡片盒上（不占位、不超出卡片边界）');
  const curOuter = /(?:^|\n)\.pl-flow-card\.is-cur\{([^}]*)\}/.exec(tasksCss)?.[1];
  assert.equal(curOuter == null ? '' : curOuter, '', '外层 .pl-flow-card.is-cur 不再自带强调条（条不落在轨道槽、不与圆点错位）');
  has(tasksCss, /\.pl-flow-card\.is-cur:hover \.pl-flow-box\{box-shadow:inset 3px 0 0 var\(--pl-track-warn\),0 12px 28px color-mix\(in srgb,var\(--dsw-alias-label-primary\) 14%,transparent\)\}/, '当前卡悬停时强调条与悬停阴影并存');
  const arrow = /(?:^|\n)\.pl-flow-arrow\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  // T025 跟进 1（判据随圆点对齐更新，非放宽）：圆点 margin-top 22→24（中心对齐环节名首行），竖线 top = 24 + 14 = 38、bottom = -(12 + 24) = -36，两端仍顶到圆点外沿。
  has(arrow, /left:14px;top:38px;width:2px;margin-left:-1px;bottom:-36px/, '竖线与圆点同心（卡片无 padding，轨道槽 28 居中 → 14）；top 到圆点底 38、bottom 跨到下一点外沿 -36');
  const dot = /(?:^|\n)\.pl-flow-dot\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(dot, /display:grid;place-items:center/, '圆点是居中盒：内圈空心点居中（原行内盒 width/height 不生效，渲染成竖条）');
  has(dot, /margin-top:24px/, '圆点中心 31 = 环节名首行文字中心');
  has(tasksCss, /(?:^|\n)\.pl-flow-dot-in\{display:block;flex:none;width:6px;height:6px;border-radius:50%;background:currentColor\}/, '内圈点为 6×6 块级圆');
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(box + cur), false, '不硬编码色值');
});

test('T025 C-30：决策弹框选项字母四边等距——36px 格子内水平+垂直居中', () => {
  const sg = read('src/client/styles/settings-gate.css');
  const l = /(?:^|\n)\.pl-dp-letter\{([^}]*)\}/.exec(sg)?.[1] || '';
  has(l, /display:flex;align-items:center;justify-content:center/, '格子用 flex 居中（水平+垂直）');
  has(l, /width:36px/, '格子宽 36 不变（所有选项左缘对齐）'); has(l, /text-align:center/, '文本居中兜底');
  assert.equal(/text-align:left/.test(l), false, '不再靠左');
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
