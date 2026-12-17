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

test('调整 22 ③：序号块去边框、灰字、浅灰底', () => {
  const seq = rule('pl-track-seq-ava');
  assert.ok(!/border:/.test(seq), '没有边框');
  assert.match(seq, /border-radius:9px;background:var\(--pl-track-seq-bg\)/, '浅灰底、同圆角');
  assert.match(theme('light'), /--pl-track-seq-fg:var\(--dsw-alias-label-secondary\)/, '浅色：次级文字灰');
  assert.match(theme('dark'), /--pl-track-seq-fg:var\(--dsw-alias-label-primary\)/, '深色：主文字色（可读）');
  assert.match(theme('light'), /--pl-track-seq-bg:var\(--dsw-alias-border-l2\)/, '底色保持浅灰别名');
});

test('调整 22 ④：没有开始时间 → 第三行整行不渲染，「未开始」键已删', () => {
  assert.match(nodeTrackTsx, /\{startedAt != null \? \(\s*<div className="pl-track-extra">/, '有开始时间才渲染第三行');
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

test('调整 22 ⑥：切换动效 = 绕左侧中点，右侧先沉到峰值角再回落；无整体下沉；参数走令牌', () => {
  const base = rule('pl-track-cell');
  assert.match(base, /transform:rotate\(0deg\);transform-origin:0 50%/, '默认正面、绕左侧中点');
  assert.ok(!/translateY/.test(base) && !/translateY/.test(hover), '不再整体位移');
  assert.equal(tokensCss.includes('--pl-track-lift'), false, '下沉量令牌已删除');
  assert.match(rule('pl-track-cells'), /height:var\(--pl-track-card-h\)/, '行高 = 默认状态卡片底边');
  assert.match(hover, /transform:rotate\(var\(--pl-track-tilt\)\);animation:pl-track-swing var\(--pl-track-swing-dur\) var\(--pl-track-swing-ease\) both/, '展示状态：目标角 + 一次性摆动');
  assert.match(tasksCss, /@keyframes pl-track-swing\{0%\{transform:rotate\(0deg\)\}var\(--pl-track-swing-dip-at,40%\)\{transform:rotate\(var\(--pl-track-dip\)\)\}100%\{transform:rotate\(var\(--pl-track-tilt\)\)\}\}/, '0 → 峰值角 → 目标角');
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`, '--pl-track-dip': `\$\{box\.dipDeg\}deg`/, '目标角与峰值角都由布局函数给');
  assert.match(tokensCss, /--pl-track-swing-dur:360ms; --pl-track-swing-dip-at:40%; --pl-track-swing-ease:cubic-bezier\(\.2,\.7,\.3,1\)/, '时长、峰值时刻、节奏写成令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{[^\n]*\.pl-track-cell\{animation:none\}\}/, '减少动态下直接切换');
});
