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

test('T025 M2：节点流程页 = 纵向环节卡，无画布与流程图', () => {
  has(drawer, /data-testid="tasks-flow-list"/, '列表容器锚点');
  has(drawer, /data-testid="tasks-flow-card" data-index=\{String\(i \+ 1\)\} aria-current=\{cur \? 'step' : undefined\}/, '卡片锚点：序号与当前环节标记');
  has(drawer, /data-testid="tasks-flow-arrow" aria-hidden="true"/, '卡间箭头锚点');
  assert.equal(drawer.includes('FitToBox'), false, '画布容器已退役');
  assert.equal(drawer.includes('CanvasEdgeLayer') || drawer.includes('CanvasNodeFrame') || drawer.includes('CanvasArrows'), false, '画布连线/节点框组件不再引用');
  assert.equal(drawer.includes('wfLayout') || drawer.includes('wfReworkBulge'), false, '画布排布算法不再引用');
  assert.equal(drawer.includes('drawer-flow-node'), false, '旧画布节点锚点不再出现');
});

test('T025 M2 / S4 返工 2：环节卡＝基线悬停展开态原样（结构、信息项、两行截断、高度令牌）', () => {
  // 基线展开态结构：左栏序号块+头像、右栏名字/负责人/状态/完成时间、追加区耗时+开始时间、至多两行说明
  has(drawer, /className=\{'pl-flow-card ' \+ trackToneClass\(disp\)/, '卡片沿用基线 trackToneClass 色档');
  has(drawer, /<span className="pl-track-seq-ava" aria-hidden="true">/, '序号块（基线结构）');
  has(drawer, /<div className="pl-track-left">[\s\S]*?{person}[\s\S]*?<div className="pl-track-right">/, '左栏头像 + 右栏（基线结构）');
  has(drawer, /<div className="pl-track-head"><span className="pl-track-name" title=\{String\(n\.name \|\| ''\)\}>/, '环节名');
  has(drawer, /className="pl-track-owner"[\s\S]*?openSession\(sid\)/, '负责人可开会话');
  has(drawer, /<span className="pl-track-status"><span className="pl-track-dot"[^>]*\/><span className="pl-track-status-txt">\{statusWord\}<\/span><\/span>/, '状态标签（基线结构）');
  has(drawer, /\{timing\.completedAt != null \? <span className="pl-track-last"><TimeCell at=\{timing\.completedAt\} \/><\/span> : null\}/, '已完成卡显示完成时间');
  has(drawer, /\{timing\.startedAt != null \? \(\s*<div className="pl-track-extra">\s*\{durText \? <span className="pl-track-tag">\{durText\}<\/span> : null\}\s*<span className="pl-track-tag">\{tr\('tasks\.track\.started', \{ t: timeLabel\(timing\.startedAt\) \}\)\}<\/span>/, '已开工卡显示耗时+开始时间（基线追加区结构）');
  has(drawer, /\{promptText \? <div className="pl-track-desc" title=\{promptText\}>\{promptText\}<\/div> : null\}/, '环节说明全文在 title，正文按基线卡片口径');
  assert.equal(drawer.includes('renderMarkdown(prompt)'), false, '不再把整段提示词 Markdown 铺出来（C-11 断言 4）');
  const tasksCss = read('src/client/styles/tasks.css');
  const desc = /(?:^|\n)\.pl-track-desc\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(desc, /-webkit-line-clamp:2/, '说明至多两行（C-11 断言 7）');
  const card = /(?:^|\n)\.pl-flow-card\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(card, /height:var\(--pl-track-card-h-expanded\)/, '卡高走基线令牌 --pl-track-card-h-expanded');
  has(card, /--pl-track-name-fs:var\(--pl-font-lg\);--pl-track-name-fw:700/, '展开态标题 lg/700（基线展开态）');
  has(card, /box-shadow:var\(--pl-track-card-shadow-hover\)/, '展开态阴影令牌');
  const tokens = read('src/client/styles/tokens.css');
  assert.match(tokens, /--pl-track-card-h-expanded:117px/, '基线令牌值 117px 原样');
});

test('T025 M2（D-S2-1）：点「进度」= 切「节点流程」页签并更新页签记忆', () => {
  has(tasksView, /saveDrawerTab\('d'\); openTask\(t, 'd'\)/, '进度入口写页签记忆并带期望页签打开抽屉');
  has(workspacePanel, /openTask=\{\(t: UiRow, tab\?: string\) => \{ setDetail\(t\); setDetailTab\(typeof tab === 'string' && tab \? tab : null\); \}\}/, 'WorkspacePanel 接收期望页签');
  has(workspacePanel, /openTab=\{detailTab\} instances=\{state\.instances\}/, '抽屉收到期望页签与实例（环节会话 id 来源）');
  has(drawer, /useEffect\(\(\) => \{ if \(typeof openTab === 'string' && openTab\) \{ setTab\(openTab\); saveDrawerTab\(openTab\); \} \}, \[openTab\]\)/, 'openTab 变化时切换页签并写记忆；不变时不覆盖手动切换');
});
