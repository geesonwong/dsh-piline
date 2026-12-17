/* 调整 20：卡片五处修正——① 开始时间走友好时间，落到绝对时间档只显示日期；② 默认状态序号块（头像同尺寸同圆角、
   2px 深灰边框 + 深灰底 + 白字）；③ 末张卡片右缘 = 容器宽；④ 追加区对齐卡片左内边距、先耗时（复合单位）后开始时间；
   ⑤ 上下间距（上边距减半、行高把下沉量与展开增量算进去）。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { friendlyTime } from '../../src/client/lib/text-utils.ts';
import { trackCardLayout, trackDuration } from '../../lib/client/lib/node-track.js';

const here = new URL('../../', import.meta.url);
const tasksCss = readFileSync(new URL('src/client/styles/tasks.css', here), 'utf8');
const tokensCss = readFileSync(new URL('src/client/styles/tokens.css', here), 'utf8');
const nodeTrackTsx = readFileSync(new URL('src/client/features/tasks/NodeTrack.tsx', here), 'utf8');
const formatTsx = readFileSync(new URL('src/client/lib/format.tsx', here), 'utf8');
const dict = JSON.parse(readFileSync(new URL('docs/i18n-dictionary-v1.json', here), 'utf8'));
const rule = (name) => new RegExp('(?:^|\n)\\.' + name + '\\{([^}]*)\\}').exec(tasksCss)?.[1] || '';
const theme = (name) => new RegExp(`\\[data-pl-theme="${name}"\\]\\{([^}]*)\\}`).exec(tokensCss)?.[1] || '';
const NOW = new Date(2026, 11, 18, 12, 0, 0).getTime();
const at = (d, h, mi, mo = 12, y = 2026) => new Date(y, mo - 1, d, h, mi).getTime();

test('调整 20 ①：友好时间落到「绝对时间」档时正文只显示日期，带时分的仍留在悬浮提示里', () => {
  const f = friendlyTime(at(1, 9, 5), NOW);
  assert.equal(f.kind, 'absolute');
  assert.equal(f.date, '12-01', 'date 只带日期');
  assert.equal(f.absolute, '12-01 09:05', 'absolute 仍带时分（提示用）');
  assert.equal(friendlyTime(at(31, 23, 59, 12, 2025), NOW).date, '2025-12-31', '跨年带年份');
  assert.equal(friendlyTime(Number.NaN, NOW).date, '—');
  assert.match(formatTsx, /tr\(TIME_KEYS\[f\.kind\] \|\| TIME_KEYS\.absolute, \{ t: f\.date \}\)/, 'timeLabel/relativeTime/ageText 的正文用 f.date');
  assert.match(formatTsx, /title: friendlyTime\(toMs\(value\)\)\.absolute/, 'friendlyTimeCell 的 title 仍带时分');
  assert.match(nodeTrackTsx, /tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\)/, '卡片开始时间走友好时间');
  assert.ok(!nodeTrackTsx.includes('absoluteTime('), '卡片不再用绝对时间');
});

test('调整 20 ②：默认状态序号块 = 头像同尺寸同圆角，2px 深灰边框 + 深灰底 + 白字', () => {
  assert.match(theme('light'), /--pl-track-seq-bg:#4a4a4a; --pl-track-seq-fg:#fff/, '浅色主题深灰/白字');
  assert.match(theme('dark'), /--pl-track-seq-bg:#5c5c5c; --pl-track-seq-fg:#fff/, '深色主题稍亮的深灰/白字');
  const seq = rule('pl-track-seq-ava');
  const ava = rule('pl-track-ava');
  assert.match(seq, /box-sizing:border-box;width:var\(--pl-track-avatar\);height:var\(--pl-track-avatar\)/, '外框与头像同尺寸（含边框）');
  const radius = /border-radius:([^;]+)/.exec(ava)?.[1];
  assert.ok(radius && seq.includes(`border-radius:${radius}`), `圆角与头像一致（${radius}）`);
  assert.match(seq, /border:2px solid var\(--pl-track-seq-bg\);border-radius:[^;]+;background:var\(--pl-track-seq-bg\)/, '2px 同色边框 + 深灰底');
  assert.match(seq, /color:var\(--pl-track-seq-fg\)/, '白字');
  assert.match(seq, /font-size:var\(--pl-font-lg\);font-weight:700/, '数字放大、字号用令牌');
  assert.match(seq, /opacity:1;transform:scale\(1\)/, '默认状态可见');
});

test('调整 20 ③：末张卡片右缘 = 容器宽（宽容器、窄容器、单卡都成立）', () => {
  for (const [w, n] of [[900, 4], [600, 4], [1000, 7], [600, 2], [320, 1], [740, 4]]) {
    const out = trackCardLayout(w, n);
    const last = out.boxes[out.boxes.length - 1];
    assert.ok(Math.abs(last.left + last.width - w) < 1e-9, `${w}px × ${n}：末张右缘 ${last.left + last.width}`);
    for (let i = 0; i < out.boxes.length - 1; i++) assert.ok(out.boxes[i].left + out.boxes[i].width - out.boxes[i + 1].left >= 20 - 1e-9, `${w}px × ${n}：相邻仍叠压`);
  }
  assert.match(/\.pl-track-cells\{[^}]*\}/.exec(tasksCss)?.[0] || '', /width:100%/, '卡片定位基准盒填满行内容');
  assert.match(nodeTrackTsx, /const width = el\.clientWidth;/, '量的是 .pl-track-cells 的 clientWidth（与定位同一盒）');
});

test('调整 20 ④：追加区对齐卡片左内边距；先耗时（复合单位）后开始时间；i18n 成对', () => {
  assert.match(rule('pl-track-extra'), /position:absolute;left:var\(--pl-track-pad\);right:8px/, '绝对定位到卡片左内边距');
  assert.match(rule('pl-track-cell'), /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '与卡片 padding 同一个令牌');
  assert.match(nodeTrackTsx, /className="pl-track-extra">\s*\{durText[^\n]*\n\s*\{startedAt[^\n]*startedText/, '先耗时、后开始时间');
  assert.match(nodeTrackTsx, /<\/div>\s*\{\/\* 调整 20[^*]*\*\/\}\s*<div className="pl-track-extra">/, '追加区是卡片的直接子元素（不在右栏里）');
  assert.match(nodeTrackTsx, /return d\.minor \? `\$\{major\} \$\{tr\(DURATION_LABEL\[d\.minor\.unit\], \{ n: d\.minor\.n \}\)\}` : major;/, '主量 + 次量拼出耗时');
  const u = (unit, n) => ({ unit, n });
  assert.deepEqual(trackDuration(23 * 3_600_000 + 21 * 60_000), { major: u('hour', 23), minor: u('min', 21) });
  assert.deepEqual(trackDuration(37_000), { major: u('sec', 37), minor: null });
  for (const key of ['tasks.track.durDay', 'tasks.track.durHour', 'tasks.track.durMin', 'tasks.track.durSec']) {
    assert.equal(typeof dict.zh[key], 'string', `zh ${key}`);
    assert.equal(typeof dict.en[key], 'string', `en ${key}`);
  }
  assert.deepEqual([dict.zh['tasks.track.durDay'], dict.zh['tasks.track.durHour'], dict.zh['tasks.track.durMin'], dict.zh['tasks.track.durSec']], ['{n}d', '{n}h', '{n}m', '{n}s']);
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length);
  for (const gone of ['tasks.track.durationSec', 'tasks.track.durationMin', 'tasks.track.durationHour', 'tasks.track.durationDay', 'tasks.track.elapsedSec', 'tasks.track.elapsedMin', 'tasks.track.elapsedHour', 'tasks.track.elapsedDay']) {
    assert.equal(dict.zh[gone], undefined, `${gone} 已删除`);
  }
});

test('调整 20 ⑤：上边距减半；行高 = 卡片高度 + 下沉量 + 展开增量；下方不再用负边距盖下一行', () => {
  assert.match(rule('pl-track-inner'), /padding:12px 0 0/, '上边距 24px → 12px');
  assert.match(rule('pl-tc-track'), /margin:1\.333px -12px 0;padding:4px 0 0/, '下外边距 -5px → 0，下内边距 2.667px → 0');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:1\.333px -8px 0;padding:2\.667px 0 0\}/, '窄视图同样归零');
  const num = (re) => Number(re.exec(tokensCss)?.[1]);
  const h = num(/--pl-track-card-h:(\d+)px/), lift = num(/--pl-track-lift:(\d+)px/), grow = num(/--pl-track-card-grow:(\d+)px/), hx = num(/--pl-track-card-h-expanded:(\d+)px/);
  assert.equal(grow, hx - h, 'grow 令牌 = 展开高度 − 默认高度');
  assert.match(rule('pl-track-cells'), new RegExp(`height:calc\\(var\\(--pl-track-card-h\\) \\+ var\\(--pl-track-lift\\) \\+ var\\(--pl-track-card-grow\\)\\)`), `行高 = ${h} + ${lift} + ${grow} = ${h + lift + grow}px`);
});
