// 任务页 · 环节卡（跑道卡片）守卫。用例按被测行为分主题存放于 task-track-*.test.mjs，
// 共享夹具在 tests/client/helpers/task-page-fixture.mjs（原 task-page-card-layout / task-page-card-state 拆分）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  read, readSrcTsTree, tasksCss, tokensCss, primitivesCss, dict, rule, hoverRule, has, num,
} from './helpers/task-page-fixture.mjs';
import { friendlyTime } from '../../src/client/lib/text-utils.ts';
import { TRACK_CELL_MIN_WIDTH, TRACK_TILT_RISE, runnerX, trackCardLayout, trackDuration, trackTiltDeg } from '../../lib/client/lib/node-track.js';
const nodeTrackTsx = read('src/client/features/tasks/NodeTrack.tsx');
const nodeTrackLib = read('src/client/lib/node-track.ts');
const runnerHook = read('src/client/features/tasks/useTrackRunner.ts');
const store = read('src/client/store/piline-store.tsx');
const decisionTsx = read('src/client/features/gate/DecisionPanel.tsx');
const statusTs = read('src/shared/status.ts');
const repo = read('src/host/repo/execution-repo.ts');
const formatTsx = read('src/client/lib/format.tsx');
const hover = hoverRule();
const theme = (name) => {
  const m = new RegExp(`\\[data-pl-theme="${name}"\\]\\{([^}]*)\\}`).exec(tokensCss);
  assert.ok(m, `${name} theme block exists`);
  return m[1];
};
const NOW = new Date(2026, 11, 18, 12, 0, 0).getTime();
const at = (d, h, mi, mo = 12, y = 2026) => new Date(y, mo - 1, d, h, mi).getTime();
const cardCss = tasksCss.slice(tasksCss.indexOf('.pl-track-cell{'), tasksCss.indexOf('.pl-track-runway{'));
const hoverOn = /\.pl-track-cell\.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
const TINT = 'background:color-mix(in srgb,var(--pl-track-tone) var(--pl-track-tint),var(--dsw-alias-bg-layer-1))';
const cellStart = nodeTrackTsx.indexOf("className={'pl-track-cell ' + trackToneClass");
const cell = nodeTrackTsx.slice(cellStart, nodeTrackTsx.indexOf('</div>\n              );', cellStart));

test('调整 17 ②：默认规则不带 rotate(var(--pl-track-tilt))；悬停/聚焦/激活才倾斜；过渡与减少动态', () => {
  const base = rule('pl-track-cell');
  assert.match(base, /transform:rotate\(0deg\)/, '默认摆正'); assert.doesNotMatch(base, /rotate\(var\(--pl-track-tilt\)\)/, '默认不倾斜');
  assert.doesNotMatch(base, /translateY\([^)]*\)(?![^}]*var)/, '默认没有整体下沉量'); assert.match(hover, /transform:rotate\(0deg\)/, '调整 26：悬停/聚焦/激活摆正');
  assert.match(base, /transition:[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：展开与位置变化同一时长令牌过渡');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态不过渡、不播动效');
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/, '角度仍来自 trackCardLayout'); assert.match(nodeTrackTsx, /zIndex: front \? layout\.topZ : box\.z/, '悬停/聚焦卡片带到前台');
});

test('调整 19 ①/22：默认正面、展示状态倾斜，绕左侧中点；同一时长令牌过渡；减少动态下不过渡也不播摆动动效', () => {
  assert.equal(/--pl-track-lift\s*:/.test(tokensCss), false, '调整 22：整体下沉量已删除（调整 31 的 --pl-track-lift-y 是上浮量，不是下沉）'); assert.match(rule('pl-track-cell'), /transform-origin:0 50%/, '绕左侧中点旋转（左侧不动）');
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)/, '默认摆正'); assert.equal(rule('pl-track-cell').includes('transform-origin:0 50%'), true, '绕左侧中点倾斜（调整 22）');
  assert.match(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮'); assert.match(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '调整 26：进入展示状态播掀卡动效');
  const base = rule('pl-track-cell');
  assert.match(base, /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态不过渡、不播动效');
});

test('调整 19 ④：最小宽度 170px、倾斜高低差 5px（令牌与常量同步）', () => {
  assert.match(tokensCss, /--pl-track-cell-min:170px/, '令牌 170px'); assert.equal(TRACK_CELL_MIN_WIDTH, 170);
  assert.equal(TRACK_TILT_RISE, 5);
  for (const width of [170, 190, 340, 900]) {
    assert.ok(Math.abs(width * Math.tan((trackTiltDeg(width) * Math.PI) / 180) - 5) < 1e-9, `${width}px 卡高低差 5px`);
  }
});

test('调整 19 ⑤：起点线 = 第一张卡片水平中心，终点线 = 最后一张卡片水平中心', () => {
  const boxes = [{ left: 20, width: 80 }, { left: 110, width: 200 }, { left: 320, width: 80 }];
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, boxes), 60); assert.equal(runnerX({ mode: 'end', cellIndex: 3, cellId: null, running: false }, boxes), 360);
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, [{ left: 0, width: 300 }]), 150); assert.ok(!nodeTrackLib.includes('edgeGap'), '不再按整行两端留边');
});
// ================= 调整 20 =================

test('调整 25 ④：展开动画从 32 长到完整高度，高度/内边距/圆角同一时长令牌；内容随高度裁切；减少动态不过渡', () => {
  const t = rule('pl-track-cell').match(/transition:([^}]*)/)?.[1] || '';
  has(t, /height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度过渡走卡片专用时长 750ms'); has(t, /padding var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '内边距同步过渡');
  has(t, /border-radius var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '圆角同步过渡'); assert.match(hover, /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '调整 26：展示状态完整内边距');
  assert.match(rule('pl-track-cell'), /;overflow:hidden;box-shadow/, '内容随高度裁切（不闪现）');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,[^}]*\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态：高度切换不过渡、不播掀卡');
});

test('调整 16(c)/19：倾斜角由卡片宽度纯函数算出，左右两端高低差恒为 5px', () => {
  const d200 = trackTiltDeg(200), d400 = trackTiltDeg(400);
  assert.ok(Math.abs(d200 - 1.4321) < 0.001, `200px 约 1.43°，实际 ${d200}`); assert.ok(Math.abs(d400 - 0.7162) < 0.001, `400px 约 0.72°，实际 ${d400}`);
  const layout = trackCardLayout(900, 4, 200);
  for (const box of layout.boxes) {
    assert.equal(typeof box.tiltDeg, 'number', '每张卡输出 tiltDeg'); assert.ok(Math.abs(box.width * Math.tan(box.tiltDeg * Math.PI / 180) - TRACK_TILT_RISE) < 1e-9, `${box.width}px 卡高低差恒为 5`);
  }
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/); assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点');
  assert.match(hoverOn, /transform:rotate\(0deg\)/, '调整 26：展示状态摆正'); assert.match(tasksCss, /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*transform:rotate\(0deg\)/, '调整 26：悬停/聚焦/激活摆正');
  assert.match(rule('pl-track-cell'), /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '调整 29：减少动态下卡片与徽标不过渡、不播动效');
  assert.ok(!tokensCss.includes('--pl-track-tilt:5deg'), '旧固定 5deg 令牌已删除');
});

test('调整 22 ⑥/27：切换动效 = 掀卡——两态摆正、原点在左；展示状态摆正并播 pl-track-flip（下沉放大 + rotateX），离开播 pl-track-flip-back；参数走令牌', () => {
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点，无下沉量'); assert.ok(!/--pl-track-lift\s*:/.test(rule('pl-track-cell')), '无整体下沉量');
  assert.match(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮');
  assert.match(tasksCss, /@keyframes pl-track-flip\{0%\{transform:rotate\(0deg\) translateY\(0\) scale\(1\)[^}]*\}var\(--pl-track-flip-dip-at,45%\)\{[^}]*translateY\(calc\(var\(--pl-track-lift-y\) \* 0\.5\)\) scale\(var\(--pl-track-flip-scale\)\)[^}]*\}100%\{transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\) scale\(1\)[^}]*\}\}/, '调整 31：进入 keyframes——原位 → 中段倾斜并上浮一半 → 摆正上浮到位');
  assert.match(tasksCss, /@keyframes pl-track-flip-back\{/, '离开有盖回去的动画');
  for (const t of ['--pl-track-flip-dur', '--pl-track-flip-back-dur', '--pl-track-flip-dip', '--pl-track-flip-scale', '--pl-track-flip-rx', '--pl-track-flip-ease', '--pl-track-perspective']) assert.ok(tokensCss.includes(t), `令牌 ${t}`);
  assert.ok(!/pl-track-swing/.test(tasksCss) && !tokensCss.includes('--pl-track-swing-dur'), '旧的摆动动画已并入掀卡');
});
// ================= 调整 26 =================

test('调整 26 ③ 掀卡动效（27：两态摆正）：透视令牌、进入/离开两条 keyframes、层级等离开动画结束再回落、常量与令牌同值、减少动态不播', () => {
  has(rule('pl-track-cells'), /perspective:var\(--pl-track-perspective\)/, '父容器透视'); has(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左');
  has(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示摆正并上浮'); has(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '进入动画');
  has(tasksCss, /\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:pl-track-flip-back var\(--pl-track-flip-back-dur\) var\(--pl-track-flip-ease\) both\}/, '离开动画（约 2/3 时长）');
  has(tasksCss, /@keyframes pl-track-flip\{0%\{transform:rotate\(0deg\) translateY\(0\) scale\(1\)[^}]*\}var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(var\(--pl-track-tilt\)\) rotateY\(var\(--pl-track-flip-ry\)\) rotateX\(var\(--pl-track-flip-rx\)\) translateY\(calc\(var\(--pl-track-lift-y\) \* 0\.5\)\) scale\(var\(--pl-track-flip-scale\)\)[^}]*\}100%\{transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\) scale\(1\)[^}]*\}\}/, '调整 31：进入 keyframes 原位 → 中段倾斜上浮一半 → 摆正上浮到位');
  has(tasksCss, /@keyframes pl-track-flip\{[^@]*box-shadow:var\(--pl-track-card-shadow-rest\)\}[^@]*box-shadow:var\(--pl-track-card-shadow-hover\)/, '阴影由浅到深'); has(tasksCss, /@keyframes pl-track-flip-back\{0%\{transform:rotate\(0deg\)[^@]*100%\{transform:rotate\(0deg\)/, '离开反向盖回去');
  for (const t of ['--pl-track-perspective', '--pl-track-flip-dur', '--pl-track-flip-back-dur', '--pl-track-flip-dip-at', '--pl-track-flip-dip', '--pl-track-flip-scale', '--pl-track-flip-rx', '--pl-track-flip-ease']) assert.match(tokensCss, new RegExp(t + ':'), `令牌 ${t}`);
  const dur = Number(/--pl-track-flip-dur:(\d+)ms/.exec(tokensCss)?.[1]), back = Number(/--pl-track-flip-back-dur:(\d+)ms/.exec(tokensCss)?.[1]);
  assert.equal(dur, 750, '调整 34：进入 750ms'); assert.equal(back, 300, '调整 31/34：离开 300ms');
  const ms = Number(/TRACK_FLIP_BACK_MS = (\d+);/.exec(nodeTrackLib)?.[1]);
  assert.equal(ms, back, 'node-track.ts 的 fallback 离开时长与令牌同值'); has(runnerHook, /'--pl-track-flip-back-dur'/, '运行时从 CSS 令牌读取离开时长');
  has(nodeTrackTsx, /setTimeout\(\(\) => \{ setLeavingId\(null\); leaveTimer\.current = null; \}, viewport\.flipBackMs\)/, '层级等定时器（= 令牌离开动画时长）结束才回落'); has(nodeTrackTsx, /if \(leaveTimer\.current\) \{ clearTimeout\(leaveTimer\.current\); leaveTimer\.current = null; \}/, '重新进入先取消上一次定时器');
  has(nodeTrackTsx, /const front = full \|\| leavingId === c\.id;/, '离开动画期间保持最前'); has(nodeTrackTsx, /zIndex: front \? layout\.topZ : box\.z/, '层级计算');
  has(nodeTrackTsx, /\(full \? ' is-active' : ''\) \+ \(front && !full \? ' is-leaving' : ''\)/, '两个状态类'); has(nodeTrackTsx, /useEffect\(\(\) => \(\) => \{ if \(leaveTimer\.current\) clearTimeout\(leaveTimer\.current\); \}, \[\]\);/, '卸载清理定时器');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,[^}]*\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态：不播掀卡');
  assert.equal(/pl-track-swing/.test(tasksCss) || tokensCss.includes('--pl-track-swing'), false, '旧摆动动画已并入掀卡');
});
// ================= 最终 (c) =================

test('最终 (c)：卡片两个静止态都摆正；掀卡进入 / 离开两条 keyframes 的起终点都是 rotate(0deg)，倾斜只在中途', () => {
  const base = rule('pl-track-cell');
  has(base, /transform:rotate\(0deg\)/, '默认摆正'); has(base, /transform-origin:0 50%/, '原点在左侧中点');
  has(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮');
  for (const name of ['pl-track-flip', 'pl-track-flip-back']) {
    const kf = new RegExp('@keyframes ' + name + '\\{([\\s\\S]*?)\\}\\}').exec(tasksCss)?.[1] || '';
    assert.ok(kf, `缺少 @keyframes ${name}`); has(kf, /^0%\{transform:rotate\(0deg\)/, `${name} 起点摆正`);
    has(kf, /100%\{transform:rotate\(0deg\)/, `${name} 终点摆正`);
  }
  const flip = /@keyframes pl-track-flip\{([\s\S]*?)\}\}/.exec(tasksCss)?.[1] || '';
  has(flip, /var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(var\(--pl-track-tilt\)\)/, '进入中段带倾斜');
  const back = /@keyframes pl-track-flip-back\{([\s\S]*?)\}\}/.exec(tasksCss)?.[1] || '';
  has(back, /var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(calc\(var\(--pl-track-tilt\) \* -1\)\)/, '离开中段反向倾斜'); has(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\)/, '进入动画挂在 .is-active');
  has(tasksCss, /\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:pl-track-flip-back var\(--pl-track-flip-back-dur\)/, '离开动画挂在 .is-leaving');
});
// ================= 轮 26 ②③ =================
