/* 调整 22：① 耗时只看显示状态（原始状态词完成是 done）并带「耗时」前缀；② 跑道紧贴卡片上沿；③ 序号块去边框、灰字浅灰底；
   ④ 没有开始时间第三行不渲染；⑤ 说明行距 14px；⑥ 切换动效改为绕左侧摆动（左侧不动，右侧先下沉再回落），不再整体下沉。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../../', import.meta.url);
const tasksCss = readFileSync(new URL('src/client/styles/tasks.css', here), 'utf8');
const tokensCss = readFileSync(new URL('src/client/styles/tokens.css', here), 'utf8');
const nodeTrackTsx = readFileSync(new URL('src/client/features/tasks/NodeTrack.tsx', here), 'utf8');
const decisionTsx = readFileSync(new URL('src/client/features/gate/DecisionPanel.tsx', here), 'utf8');
const dict = JSON.parse(readFileSync(new URL('docs/i18n-dictionary-v1.json', here), 'utf8'));
const rule = (name) => new RegExp('(?:^|\n)\\.' + name + '\\{([^}]*)\\}').exec(tasksCss)?.[1] || '';
const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
const theme = (name) => new RegExp(`\\[data-pl-theme="${name}"\\]\\{([^}]*)\\}`).exec(tokensCss)?.[1] || '';

test('调整 22 ①：耗时是否完成只看显示状态；全仓不再直接比节点的原始状态词 completed', () => {
  assert.match(nodeTrackTsx, /trackNodeTiming\(c\.node as \{[^\n]*\}, now\)/, '时间量交给纯函数');
  assert.ok(!/c\.node\.status \|\| ''\) === 'completed'/.test(nodeTrackTsx), '不再比原始状态词 completed');
  assert.match(nodeTrackTsx, /return tr\('tasks\.track\.duration', \{ d: text \}\);/, '耗时带前缀');
  assert.deepEqual([dict.zh['tasks.track.duration'], dict.en['tasks.track.duration']], ['耗时 {d}', 'Duration {d}']);
  assert.match(decisionTsx, /const open = \(t: UiRow\) => !t\?\.archivedAt && !isClosedTaskStatus\(taskStatusOf\(t\)\)/, '待决策卡片：已完成任务不再出卡（旧 UI 名 done 经 taskStatusOf 归一）');
  assert.ok(!/t\?\.status !== 'completed'/.test(decisionTsx), '不再直接比任务视图的 completed');
});

test('调整 22 ②：跑道底边与卡片上沿重合（距离 0）', () => {
  const rw = rule('pl-track-runway');
  const top = Number(/top:(-?\d+)px/.exec(rw)?.[1]), h = Number(/height:(\d+)px/.exec(rw)?.[1]);
  assert.equal(top + h, 0, `跑道 top ${top}px + 高 ${h}px = 0，底边贴卡片上沿`);
  assert.equal(top, -5);
});

test('调整 22 ③/26：序号块 = 浅灰底、无边框、次级灰字（不用专用令牌）', () => {
  const seq = rule('pl-track-seq-ava');
  assert.doesNotMatch(seq, /border:(?!0)/, '没有边框');
  assert.match(seq, /background:var\(--dsw-alias-border-l2\)/, '浅灰底');
  assert.match(seq, /color:var\(--dsw-alias-label-secondary\)/, '次级文字灰');
  assert.ok(!tokensCss.includes('--pl-track-seq-bg') && !tokensCss.includes('--pl-track-seq-fg'), '专用令牌不恢复');
});
test('调整 22 ④：没有开始时间 → 第三行整行不渲染，「未开始」键已删', () => {
  assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '展示状态且有开始时间才渲染第三行（调整 25）');
  assert.match(nodeTrackTsx, /const startedText = startedAt != null \? tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : ''/, '没有「未开始」文案');
  assert.equal(dict.zh['tasks.track.notStarted'], undefined);
  assert.equal(dict.en['tasks.track.notStarted'], undefined);
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
});

test('调整 22 ⑤：说明行距 12 → 14px，展开高度随之 105 → 109px', () => {
  assert.match(rule('pl-track-desc'), /line-height:14px/);
  assert.match(tasksCss, /\.pl-track-cell:hover \.pl-track-desc,\.pl-track-cell:focus-within \.pl-track-desc,\.pl-track-cell\.is-active \.pl-track-desc\{max-height:28px;margin-top:1px\}/, '两行 = 28px');
  assert.match(tokensCss, /--pl-track-card-h-expanded:109px/);
});

test('调整 22 ⑥/27：切换动效 = 掀卡——两态摆正、原点在左；展示状态摆正并播 pl-track-flip（下沉放大 + rotateX），离开播 pl-track-flip-back；参数走令牌', () => {
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点，无下沉量');
  assert.ok(!rule('pl-track-cell').includes('--pl-track-lift'), '无整体下沉量');
  const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(hover, /transform:rotate\(0deg\)/, '展示状态摆正');
  assert.match(tasksCss, /@keyframes pl-track-flip\{0%\{transform:rotate\(0deg\)[^}]*\}var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(var\(--pl-track-tilt\)\) rotateY\(var\(--pl-track-flip-ry\)\) rotateX\(var\(--pl-track-flip-rx\)\) translateY\(var\(--pl-track-flip-dip\)\) scale\(var\(--pl-track-flip-scale\)\)/, '中途下沉、放大、带透视角');
  assert.match(tasksCss, /@keyframes pl-track-flip-back\{/, '离开有盖回去的动画');
  for (const t of ['--pl-track-flip-dur', '--pl-track-flip-back-dur', '--pl-track-flip-dip', '--pl-track-flip-scale', '--pl-track-flip-rx', '--pl-track-flip-ease', '--pl-track-perspective']) assert.ok(tokensCss.includes(t), `令牌 ${t}`);
  assert.ok(!/pl-track-swing/.test(tasksCss) && !tokensCss.includes('--pl-track-swing-dur'), '旧的摆动动画已并入掀卡');
});
