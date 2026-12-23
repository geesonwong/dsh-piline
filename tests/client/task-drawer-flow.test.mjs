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

test('T025 M2：环节卡信息齐全；时间量按 01 卡口径（未开工不显示）', () => {
  has(drawer, /\{timing\.startedAt != null \? <span className="pl-flow-time">\{tr\('tasks\.track\.started', \{ t: timeLabel\(timing\.startedAt\) \}\)\}<\/span> : null\}/, '已开工卡显示开始时间');
  has(drawer, /\{timing\.completedAt != null \? <span className="pl-flow-time">\{friendlyTimeCell\(timing\.completedAt\)\}<\/span> : null\}/, '已完成卡显示完成时间');
  has(drawer, /\{durText \? <span className="pl-flow-dur">\{tr\('tasks\.track\.duration', \{ d: durText \}\)\}<\/span> : null\}/, '已完成卡显示耗时');
  has(drawer, /renderMarkdown\(prompt\)/, '环节说明走 renderMarkdown 统一入口');
  has(drawer, /trackSessionIdOf\(n, instances\)/, '会话 id 来自纯函数 trackSessionIdOf');
  has(drawer, /isCurrentTrackStatus\(disp\)/, '当前环节判定与跑道共用同一张状态表');
});

test('T025 M2（D-S2-1）：点「进度」= 切「节点流程」页签并更新页签记忆', () => {
  has(tasksView, /saveDrawerTab\('d'\); openTask\(t, 'd'\)/, '进度入口写页签记忆并带期望页签打开抽屉');
  has(workspacePanel, /openTask=\{\(t: UiRow, tab\?: string\) => \{ setDetail\(t\); setDetailTab\(typeof tab === 'string' && tab \? tab : null\); \}\}/, 'WorkspacePanel 接收期望页签');
  has(workspacePanel, /openTab=\{detailTab\} instances=\{state\.instances\}/, '抽屉收到期望页签与实例（环节会话 id 来源）');
  has(drawer, /useEffect\(\(\) => \{ if \(typeof openTab === 'string' && openTab\) \{ setTab\(openTab\); saveDrawerTab\(openTab\); \} \}, \[openTab\]\)/, 'openTab 变化时切换页签并写记忆；不变时不覆盖手动切换');
});
