// v0.5 调整 37（轮 24 收尾，轮 38 更新）：奔跑 1 秒与终态 0.2 秒出场缓动无过冲、任务编号徽标、序号块绝对定位。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../..', import.meta.url).pathname;
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const tokensCss = readFileSync(`${here}src/client/styles/tokens.css`, 'utf8');
const primitivesCss = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');
const nodeTrackTsx = readFileSync(`${here}src/client/features/tasks/NodeTrack.tsx`, 'utf8');

test('调整 37/38 (a)：奔跑 1 秒与终态 0.2 秒出场缓动无过冲，到位后才摘出场类、不触发第二次位置过渡', () => {
  const ease = /--pl-runner-enter-ease:cubic-bezier\(([^)]*)\)/.exec(tokensCss)?.[1];
  assert.ok(ease, '存在 --pl-runner-enter-ease 令牌');
  const ys = ease.split(',').map(Number).filter((_, i) => i % 2 === 1);
  assert.ok(ys.every((y) => y >= 0 && y <= 1), `控制点 y 不超出 0..1（无过冲）：${ys.join(', ')}`);
  const termEase = /--pl-runner-terminal-enter-ease:(linear\([^)]*\))/.exec(tokensCss)?.[1];
  assert.ok(termEase, '存在 --pl-runner-terminal-enter-ease 令牌（linear() 分段缓动）');
  const stops = termEase.slice('linear('.length, -1).split(',').map((s) => {
    const [p, t] = s.trim().split(/\s+/);
    return { p: Number(p), t: t ? Number(t.replace('%', '')) / 100 : null };
  });
  assert.equal(stops[0].p, 0, 'linear() 起点 0');
  assert.equal(stops[stops.length - 1].p, 1, 'linear() 终点 1');
  assert.equal(stops[1].t, 0.6, '前 60% 时间为匀速段');
  assert.ok(Math.abs(stops[1].p / stops[1].t - 1.25) < 0.01, '匀速段归一化速度 1.25（覆盖 75% 距离）');
  const slopes = [];
  let prevT = 0;
  for (let i = 1; i < stops.length; i++) {
    const dt = (stops[i].t ?? 1) - prevT;
    slopes.push((stops[i].p - stops[i - 1].p) / dt);
    prevT = stops[i].t ?? 1;
  }
  assert.ok(slopes[0] > 0 && slopes.every((s, i) => i === 0 || s <= slopes[i - 1] + 1e-9), `终态速度单调不增（匀速后减速到 0）：${slopes.map((s) => s.toFixed(4)).join(', ')}`);
  assert.ok(slopes[slopes.length - 1] < 0.05, `末段速度趋近 0：${slopes[slopes.length - 1]}`);
  assert.match(tasksCss, /\.pl-track-runner\.is-entering\{transition:transform var\(--pl-runner-enter-dur\) var\(--pl-runner-enter-ease\)\}/, '出场过渡走无过冲缓动');
  assert.match(tasksCss, /\.pl-track-runner\.is-entering-terminal\{transition:transform var\(--pl-runner-terminal-enter-dur\) var\(--pl-runner-terminal-enter-ease\)\}/, '终态出场走 0.2 秒快速过渡');
  assert.match(tasksCss, /\.pl-track-runner\.is-enter-start\{transition:none\}/, '起点阶段关闭常规过渡，避免布局重算把起点滑走');
  assert.match(tokensCss, /--pl-runner-enter-dur:1000ms/, '出场时长 1 秒');
  assert.match(tokensCss, /--pl-runner-terminal-enter-dur:200ms/, '终态出场时长 0.2 秒');
  assert.match(tokensCss, /--pl-runner-terminal-enter-offset:200px/, '终态起点在目标左侧 200px');
  assert.match(nodeTrackTsx, /const RUNNER_TERMINAL_ENTER_MS = 200;/, '终态兜底定时 200ms 与令牌同步');
  assert.match(nodeTrackTsx, /const RUNNER_TERMINAL_ENTER_OFFSET = 200;/, '终态起点偏移 200px 与令牌同步');
  assert.match(nodeTrackTsx, /el\?\.addEventListener\('transitionend', onEnd\)/, '等出场过渡结束再摘类');
  assert.match(nodeTrackTsx, /if \(ev\.propertyName === 'transform'\) settle\(\)/, '只认 transform 的过渡结束');
  assert.match(nodeTrackTsx, /className=\{'pl-track-runner' \+ \(enterPhase === 0 \? ' is-enter-start' : enterPhase === 1 \? \(terminalState \? ' is-entering-terminal' : ' is-entering'\) : ''\)\}/, '起点挂 is-enter-start，出场阶段挂角色类：奔跑 is-entering，终态 is-entering-terminal');
  assert.match(nodeTrackTsx, /setEnterPhase\(2\);/, '到位后摘类（enterPhase 2）');
  assert.match(nodeTrackTsx, /enterPhase === 0 && !prefersReducedMotion\(\) \? \(terminalState \? runnerPos - RUNNER_TERMINAL_ENTER_OFFSET : 0\) : runnerPos/, '奔跑首帧在最左端 0，终态首帧在目标左侧 200px，减少动态直接到位');
  assert.match(nodeTrackTsx, /if \(prefersReducedMotion\(\)\) \{ setEnterPhase\(2\); return; \}/, '减少动态直接到位');
  assert.match(nodeTrackTsx, /if \(anchor == null\) \{ setEnterPhase\(0\); return; \}\s*if \(enterPhase !== 0\) return;\s*if \(prefersReducedMotion\(\)\) \{ setEnterPhase\(2\); return; \}/, '调整 38：终态不跳过入场，只有锚点为空才复位、减少动态才直接到位');
  assert.match(nodeTrackTsx, /const timer = setTimeout\(settle, \(terminalState \? RUNNER_TERMINAL_ENTER_MS : RUNNER_ENTER_MS\) \+ 80\);/, '终态兜底定时 200ms、奔跑 1000ms');
});

test('调整 37 (b)：任务编号 .pl-id 透明底 + 边框，尺寸/字号/圆角/边框全部走 --pl-badge-* 令牌', () => {
  const id = /\.pl-root \.pl-id,\.pl-overlay-host \.pl-id\{([^}]*)\}/.exec(primitivesCss)?.[1];
  assert.ok(id, '.pl-id 规则存在');
  assert.match(id, /background:transparent/, '透明底');
  assert.match(id, /border:var\(--pl-badge-border\) solid currentColor/, '1px 边框，颜色 = 字色');
  assert.match(id, /color:var\(--dsw-alias-label-primary\)/, '字色随主题取 label-primary');
  assert.match(id, /height:var\(--pl-badge-h\)/, '高度走共用令牌');
  assert.match(id, /font-size:var\(--pl-badge-fs\)/, '字号走共用令牌');
  assert.match(id, /border-radius:var\(--pl-badge-radius\)/, '圆角走共用令牌');
  assert.match(id, /padding:0 var\(--pl-badge-pad-x\)/, '左右内边距走共用令牌');
  assert.match(tasksCss, /\.pl-pipe-id\{[^}]*height:var\(--pl-badge-h\)/, '流水线编号高度同令牌');
});

test('调整 37/38 (c)：序号块绝对定位钉在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌；左栏不再作定位基准', () => {
  const seq = /(?:^|\n)\.pl-track-seq-ava\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const left = /(?:^|\n)\.pl-track-left\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\)/, '调整 38：序号块相对卡片 padding box 左上定位，左距计入色带与边框');
  assert.match(seq, /width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 26：宽高 = 20px 徽标令牌');
  assert.ok(!/top:50%|translate:0 -50%|height:100%/.test(seq), '不再用 50% 居中或撑满左栏高度');
  assert.ok(!/position:relative/.test(left), '调整 26：左栏不再作为绝对定位基准');
  assert.match(left, /flex:0 0 var\(--pl-track-left-w\)/, '调整 26：保留左栏占位');
  assert.match(tasksCss, /\.pl-track-cell:not\(:hover\):not\(:focus-within\):not\(\.is-active\) \.pl-track-left\{flex-basis:var\(--pl-track-seq-size\)\}/, '调整 26：默认态左栏占位 = 序号块宽度');
});
