// v0.5 调整 37（轮 24 收尾）：出场缓动无过冲、任务编号徽标、序号块撑满左栏（三距 = 内边距）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../..', import.meta.url).pathname;
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const tokensCss = readFileSync(`${here}src/client/styles/tokens.css`, 'utf8');
const primitivesCss = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');
const nodeTrackTsx = readFileSync(`${here}src/client/features/tasks/NodeTrack.tsx`, 'utf8');

test('调整 37 (a)：小人出场缓动无过冲（控制点 y 在 0..1 内），到位后才摘出场类、不触发第二次位置过渡', () => {
  const ease = /--pl-runner-enter-ease:cubic-bezier\(([^)]*)\)/.exec(tokensCss)?.[1];
  assert.ok(ease, '存在 --pl-runner-enter-ease 令牌');
  const ys = ease.split(',').map(Number).filter((_, i) => i % 2 === 1);
  assert.ok(ys.every((y) => y >= 0 && y <= 1), `控制点 y 不超出 0..1（无过冲）：${ys.join(', ')}`);
  assert.match(tasksCss, /\.pl-track-runner\.is-entering\{transition:transform var\(--pl-runner-enter-dur\) var\(--pl-runner-enter-ease\)\}/, '出场过渡走无过冲缓动');
  assert.match(tokensCss, /--pl-runner-enter-dur:1000ms/, '出场时长 1 秒');
  assert.match(nodeTrackTsx, /el\?\.addEventListener\('transitionend', onEnd\)/, '等出场过渡结束再摘类');
  assert.match(nodeTrackTsx, /if \(ev\.propertyName === 'transform'\) settle\(\)/, '只认 transform 的过渡结束');
  assert.match(nodeTrackTsx, /className=\{'pl-track-runner' \+ \(enterPhase === 1 \? ' is-entering' : ''\)\}/, '角色类只在出场阶段挂');
  assert.match(nodeTrackTsx, /setEnterPhase\(2\);/, '到位后摘类（enterPhase 2）');
  assert.match(nodeTrackTsx, /enterPhase === 0 && !terminalState && !prefersReducedMotion\(\) \? 0 : runnerPos/, '终态与减少动态下首帧即锚点，不触发出场过渡');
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

test('调整 37 (c)：序号块 height:100% / top:0，左栏 height:100%（三距 = 内边距，零余量）', () => {
  const seq = /(?:^|\n)\.pl-track-seq-ava\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const left = /(?:^|\n)\.pl-track-left\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(seq, /height:100%/, '序号块高度撑满左栏');
  assert.match(seq, /width:var\(--pl-badge-h\)/, '宽度仍为 20px 令牌');
  assert.match(seq, /left:0;top:0;/, '贴左上角，不再 top:50% 居中');
  assert.ok(!/top:50%|translate:0 -50%/.test(seq), '不再用 50% + translate 居中');
  assert.match(left, /height:100%/, '左栏高度 = 卡片内容盒');
});
