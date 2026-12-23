// T025 跟进守卫：Geeson 2026-12-23 目视反馈的六处界面修复（节点流程轨道、完成插旗出界、入场奔跑、待决策卡悬停、动态气泡边距、编号列左边距）。
// 只锁结构与令牌成对；数值验收（像素读数）在页面自测完成，这里守的是「改回去就红」。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, tasksCss, tokensCss, rule, has } from './helpers/task-page-fixture.mjs';
const rowTrackTsx = read('src/client/features/tasks/RowTrack.tsx');
const rowTrackLib = read('src/client/lib/row-track.ts');
const runnerClip = read('src/client/features/tasks/RunnerClip.tsx');

test('跟进 2：完成插旗（pose=win）小盒子右缘从「终点线＋半宽」收到「终点线内缩」，旗子任意帧落在行内；跑道终点分界（100%）不变', () => {
  has(tasksCss, /\.pl-rowtrack-runner\[data-pose="win"\]\{margin-left:calc\(var\(--pl-runner-w\) \/ -1 - var\(--pl-rowtrack-win-inset\)\)\}/, 'win 姿势：右缘 = 终点线内缩 --pl-rowtrack-win-inset');
  has(tasksCss, /\.pl-rowtrack-runner\{[^}]*margin-left:calc\(var\(--pl-runner-w\) \/ -2\)/, '其余姿势仍以中心对齐定位点');
  has(rowTrackTsx, /style=\{\{ left: `\$\{left\}%` \}\}/, '定位点仍按占比下发（终点仍为 100%）');
  assert.match(tokensCss, /--pl-rowtrack-win-inset:6px/, '内缩量在令牌层');
});

test('跟进 3：入场奔跑——小人从行左缘跑到目标位置 800ms（600–1000ms），奔跑片段到位后切回姿势稳态；减少动态直接到位', () => {
  const runMs = /--pl-rowtrack-run-dur:(\d+)ms/.exec(tokensCss)?.[1];
  assert.ok(runMs != null && Number(runMs) >= 600 && Number(runMs) <= 1000, `入场时长令牌在 600–1000ms（实测 ${runMs}）`);
  const fallback = /export const ROWTRACK_RUN_MS = (\d+);/.exec(rowTrackLib)?.[1];
  assert.equal(Number(fallback), Number(runMs), 'ROWTRACK_RUN_MS 与 --pl-rowtrack-run-dur 成对');
  assert.match(tokensCss, /--pl-rowtrack-run-start:52px/, '起跑点令牌存在（残影左缘恰在行左缘）');
  has(tasksCss, /@keyframes pl-rowtrack-run-in\{from\{left:var\(--pl-rowtrack-run-start\)\}\}/, '入场只写 from，终点取元素自身 left');
  has(tasksCss, /\.pl-rowtrack \.pl-rowtrack-runner\{animation:pl-rowtrack-runner-in var\(--pl-rowtrack-dur\) var\(--pl-rowtrack-ease\) both,pl-rowtrack-run-in var\(--pl-rowtrack-run-dur\) var\(--pl-rowtrack-ease\) both\}/, '小人入场 = 淡入 + 奔跑到位两条动画');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-rowtrack,\.pl-rowtrack \.pl-rowtrack-runner\{animation:none\}\}/, '减少动态下无动画（直接到位）');
  has(rowTrackTsx, /const reduceMotion = useReducedMotion\(\);\s*const \[entering, setEntering\] = useState\(\(\) => !reduceMotion\);/, '减少动态下不进入入场态');
  has(rowTrackTsx, /setTimeout\(\(\) => setEntering\(false\), ROWTRACK_RUN_MS\)/, '到点切回姿势稳态');
  has(rowTrackTsx, /\{entering \? <RunnerClip move="run" status="running" loop=\{null\} \/> : <RunnerClip move="run" status=\{runnerClipStatusFor\(taskStatus\)\} loop=\{rowTrackLoop\(pose\)\} \/>\}/, '入场期间奔跑片段，到位后运行/打坐/插旗');
  // 挂载即带稳态循环时首个 layout effect 必须落到目标层（原 identity 初值取首帧 identity → early return，减少动态下永远显示奔跑第 0 帧）。
  has(runnerClip, /const identityRef = useRef\(''\);/, '层身份初值为空串：首个 effect 直接替换到目标层');
});

test('跟进 4：待决策卡悬停上浮 translateY(-2px) + 明显投影，过渡 200ms（150–250ms），减少动态无过渡；容器留出上浮余量', () => {
  has(tasksCss, /\.pl-inbox-cards \.pl-inbox-card\{transition:transform var\(--pl-dur-2\) var\(--pl-rowtrack-ease\),box-shadow var\(--pl-dur-2\) var\(--pl-rowtrack-ease\),/, '位移与投影过渡走 --pl-dur-2');
  assert.match(tokensCss, /--pl-dur-2:200ms/, '200ms 在 150–250ms 内');
  has(tasksCss, /\.pl-inbox-cards \.pl-inbox-card:hover\{transform:translateY\(-2px\);box-shadow:0 0 0 1px color-mix\(in srgb,var\(--pl-inbox-accent\) 30%,transparent\),var\(--pl-inbox-lift-shadow\)\}/, '悬停上浮 2px + 投影');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-inbox-cards \.pl-inbox-card\{transition:none\}\}/, '减少动态下无过渡');
  assert.match(tokensCss, /--pl-inbox-lift-shadow:/, '投影值在令牌层');
  has(tasksCss, /\.pl-inbox-cards\{padding-top:var\(--pl-space-1\);padding-bottom:calc\(var\(--pl-space-1\) \+ 2px\)\}/, '容器上下留出上浮余量');
  has(tasksCss, /\.pl-inbox-strip\{padding-top:var\(--pl-space-1\)\}/, '外层上内边距同步减 4（卡片位置不变）');
});

test('跟进 5：动态页签气泡——普通气泡右边距 28px、左对齐方式不变；预警气泡通栏、左右边距相等（各 14px）；滚动条槽两侧对称', () => {
  const msg = rule('pl-tl-msg');
  has(msg, /padding-left:6px;padding-right:calc\(var\(--pl-space-4\) \+ var\(--pl-space-3\)\)/, '普通气泡：左 6px 不变，右 16+12=28px');
  assert.match(tokensCss, /--pl-space-4:16px/, 'space-4 = 16'); assert.match(tokensCss, /--pl-space-3:12px/, 'space-3 = 12');
  has(tasksCss, /\.pl-tl-msg\[data-kind="warn"\]\{grid-template-areas:"meta meta" "talka talka" "talkmain talkmain";padding-left:var\(--pl-space-3\);padding-right:var\(--pl-space-3\)\}/, '预警：主体通栏、左右各 14px');
  has(tasksCss, /\.pl-tl-msg\.noside\[data-kind="warn"\]\{grid-template-areas:"meta" "talkmain";grid-template-columns:minmax\(0,1fr\)\}/, '无头像预警保持单栏');
  has(tasksCss, /\.pl-tl-msg\[data-kind="warn"\] > \.pl-tl-meta\{padding-left:0\}/, '预警 B 行随主体通栏');
  has(tasksCss, /\.pl-tl-scroll\{[^}]*scrollbar-gutter:stable both-edges/, '滚动条槽两侧对称');
  const scroll = rule('pl-tl-scroll');
  assert.equal(/margin:0 -14px/.test(scroll), true, '滚动容器仍铺满页签（内边距由消息给）');
});

test('跟进 6：编号列行左缘到编号按钮 12px，表头「编号」同起点；列宽吃掉按钮宽度；任务名列吃剩余宽度', () => {
  has(tasksCss, /\.pl-ttable col\.pl-ttc-id\{width:60px\}/, '编号列 60px（原 47px 裁掉按钮右侧）');
  has(tasksCss, /\.pl-ttable th\.pl-ttc-id,\.pl-ttable td\.pl-ttc-id\{text-align:left;padding-left:var\(--pl-space-3\);padding-right:6px\}/, '表头与单元格左对齐、左内边距 12px');
  assert.match(tokensCss, /--pl-space-3:12px/, 'space-3 = 12px');
  has(tasksCss, /\.pl-ttable\{width:100%;min-width:0;border-collapse:separate;border-spacing:0;table-layout:fixed\}/, '表宽 100% + fixed 布局：列宽总和恒等于表宽');
  assert.equal(/col\.pl-ttc-title\{width/.test(tasksCss), false, '任务名列不设宽（吃剩余）');
});
