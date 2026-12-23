// T025 M1 守卫：任务行不再展开环节卡带；选中行底边出细跑道与小人（不占行、不增行）；行锚点齐备。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, exists, tasksCss, has } from './helpers/task-page-fixture.mjs';
const tasksView = read('src/client/features/tasks/TasksView.tsx');
const rowTrackTsx = read('src/client/features/tasks/RowTrack.tsx');
const rowTrackLib = read('src/client/lib/row-track.ts');

test('T025 M1：任务行不再渲染环节卡带（NodeTrack / 展开行已退役）', () => {
  assert.equal(tasksView.includes('NodeTrack'), false, 'TasksView 不再引用 NodeTrack');
  assert.equal(/pl-track-row|pl-tc-track|node-track-card/.test(tasksView), false, '展开卡带相关的行 / 容器不再出现（lib/node-track 纯函数导入除外）');
  assert.equal(exists('src/client/features/tasks/NodeTrack.tsx'), false, 'NodeTrack.tsx 已删除');
  assert.equal(exists('src/client/features/tasks/useTrackRunner.ts'), false, 'useTrackRunner.ts 已删除');
});

test('T025 M1：任务行带选中与环节锚点（aria-selected / data-node-count / data-current-index）', () => {
  has(tasksView, /data-testid="tasks-task-row" data-task-id=\{String\(t\.id\)\} aria-selected=\{open \|\| undefined\}/, '行选中态锚点');
  has(tasksView, /data-node-count=\{String\(cells\.length\)\}/, '环节数锚点');
  has(tasksView, /data-current-index=\{curIndex\}/, '当前环节序号锚点（无当前环节为空串）');
  has(tasksView, /className="pl-task-row" key=\{t\.id\}/, '宽表任务行');
  has(tasksView, /className="pl-task-card" key=\{t\.id\}/, '卡片视图任务卡');
});

test('T025 M1：选中行渲染 tasks-row-track / tasks-row-runner；runner 带 data-node-index 与 data-pose', () => {
  has(tasksView, /ci === 0 && open && cells\.length \? <div className="pl-rowtrack-td"><RowTrack taskStatus=\{tStatus\} cells=\{cells\} \/><\/div> : null/, '宽表：跑道作为第一格内的绝对定位 div（包含块为 position:relative 的 tr，不占表格列，C-25）');
  has(tasksView, /\{open && cells\.length \? <RowTrack taskStatus=\{tStatus\} cells=\{cells\} \/> : null\}/, '卡片视图：跑道渲染在卡片内');
  has(rowTrackTsx, /data-testid="tasks-row-track"/, '跑道锚点');
  has(rowTrackTsx, /className="pl-rowtrack-band" aria-hidden="true" \/>/, '跑道是一条渐变带（S4 反馈：撤掉分段色块）');
  assert.equal(/pl-rowtrack-seg/.test(rowTrackTsx), false, '跑道上不再有独立分段元素（C-3 断言 4）');
  has(rowTrackTsx, /const grassPct = fullGrass \? 100 : left;/, '分界点＝小人占比；完成/终止/到终点整条绿');
  has(rowTrackTsx, /'--pl-rowtrack-grass-end': `\$\{grassEnd\}%`, '--pl-rowtrack-sand-start': `\$\{sandStart\}%`/, '渐变止点经 CSS 变量下发');
  has(rowTrackTsx, /data-testid="tasks-row-runner"/, '小人锚点');
  has(rowTrackTsx, /data-node-index=\{anchor\.mode === 'cell' \? String\(anchor\.cellIndex \+ 1\) : anchor\.mode === 'end' \? String\(cells\.length\) : ''\}/, '小人所在环节序号');
  has(rowTrackTsx, /data-pose=\{pose\}/, '小人姿势');
  has(rowTrackLib, /export function rowRunnerPose\(/, '姿势纯函数');
  has(rowTrackLib, /export function rowRunnerLeftPct\(/, '水平占比纯函数');
});

test('T025 M1：跑道样式不占行高、左右内缩不外溢；行高与选中无关', () => {
  has(tasksCss, /\.pl-task-row\{position:relative\}/, '行作为跑道包含块');
  has(tasksCss, /\.pl-task-row td > \.pl-rowtrack-td\{position:absolute;left:0;right:0;bottom:0;height:0;/, '跑道载体 div 绝对定位，高度 0 不占行、不作为表格列（C-25）');
  assert.equal(/<td className="pl-rowtrack-td"/.test(tasksView), false, '跑道不得作为 td 参与表格列布局（C-25 断言 2）');
  has(tasksCss, /\.pl-rowtrack\{position:absolute;left:14px;right:14px;bottom:0;height:2px;/, '细跑道贴行底边、左右内缩；厚度 2px（S4 反馈 2：更薄，上限 3px）');
});

test('T025 M1：行首不再有三角展开控件；标题 / 编号 / 负责人 / 进度按钮不触发起跑', () => {
  assert.equal(tasksView.includes('pl-tt-exp'), false, '卡片行首三角展开控件已移除');
  has(tasksView, /\.pl-tt-title,\.pl-tc-title,\.pl-id-copy,\.pl-progress-btn/, '行内控件豁免起跑');
  has(tasksView, /data-testid="tasks-progress-button"/, '进度入口锚点');
  has(tasksView, /e\.stopPropagation\(\); saveDrawerTab\('d'\); openTask\(t, 'd'\)/, '进度入口不触发行选中（T025 M2：带期望页签打开抽屉）');
});

test('T025 C-22：退役锚点 node-track-card 不在产物 lib/client.js 中', () => {
  const lib = read('lib/client.js');
  assert.equal(lib.includes('node-track-card'), false, '产物不再包含环节卡带卡片锚点');
  assert.equal(lib.includes('--pl-track-arm-ms') || lib.includes('--pl-track-disarm-ms'), false, '卡带节奏令牌不再出现在产物');
});

test('T025 S4 反馈（跑道渐变）：.pl-rowtrack-band 为 linear-gradient 绿→黄，分界点走 --pl-rowtrack-grass-end/sand-start；厚度 2px', () => {
  const band = /(?:^|\n)\.pl-rowtrack-band\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(band, /linear-gradient\(90deg,var\(--pl-track-success\) 0%,var\(--pl-track-success\) var\(--pl-rowtrack-grass-end,0%\),var\(--pl-track-warn\) var\(--pl-rowtrack-sand-start,100%\),var\(--pl-track-warn\) 100%\)/, '一条连续渐变带：左绿右黄，止点由变量给出');
  has(band, /height:2px/, '厚度 2px');
  assert.equal(/pl-rowtrack-seg/.test(tasksCss), false, '分段元素样式不再存在');
});
