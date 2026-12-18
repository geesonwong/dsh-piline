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

test('调整 20 ②/26（调整 34/36）：序号块——透明底、1px 边框与字色同取 label-primary、字号与优先级共用 --pl-badge-*；旧的 seq-bg/seq-fg 专用令牌不恢复', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /background:transparent/, '透明底（调整 34）');
  assert.match(seq, /color:var\(--dsw-alias-label-primary\)/, '字色随主题取 label-primary');
  assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '调整 34/35：1px 边框，颜色 = 字色');
  assert.match(seq, /font-size:var\(--pl-badge-fs\)/, '字号与优先级共用令牌');
  assert.match(seq, /border-radius:var\(--pl-badge-radius\)/, '圆角共用令牌');
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：绝对定位钉在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  assert.ok(!tokensCss.includes('--pl-track-seq-bg') && !tokensCss.includes('--pl-track-seq-fg'), '旧的专用令牌不恢复');
  assert.match(tokensCss, /--pl-track-gap:2px/, '调整 25：缝令牌 2px');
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
  assert.match(rule('pl-track-extra'), /flex:0 0 100%;display:flex;align-items:center;[^}]*line-height:17px/, '调整 29：追加行是文档流第三行，占满一行（左缘 = 卡片内边距）');
  /* 调整 25：完整内边距在展示状态规则里（追加区只在展示状态进 DOM） */
  const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(hover, /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '调整 26：展示状态左内边距 = 上内边距令牌');
  assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">\s*\{durText[^\n]*\n\s*<span className="pl-track-tag">\{startedText\}<\/span>/, '调整 22/25：展示状态且有开始时间才渲染第三行；先耗时、后开始时间');
  assert.match(nodeTrackTsx, /<\/div>\s*\{\/\* 调整 20[^*]*\*\/\}\s*\{full && startedAt != null \? \(/, '追加区是卡片的直接子元素（不在右栏里）');
  assert.match(nodeTrackTsx, /return tr\('tasks\.track\.duration', \{ d: text \}\);/, '调整 22：耗时带「耗时」前缀');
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

test('调整 20/21/22 ⑤：上边距；行高 = 卡片高度；下方不用负边距', () => {
  assert.match(rule('pl-track-inner'), /padding:var\(--pl-track-gap\) 0 0/, '调整 25：卡片顶部距上方跑道 = 缝令牌 2px');
  assert.match(rule('pl-tc-track'), /margin:0 -12px 0;padding:0/, '上下外边距与内边距归零');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:0 -8px 0;padding:0\}/, '窄视图同样归零');
  const num = (re) => Number(re.exec(tokensCss)?.[1]);
  const h = num(/--pl-track-card-h:(\d+)px/);
  assert.equal(tokensCss.includes('--pl-track-card-grow'), false, '调整 21：不再常驻预留展开增量');
  assert.equal(h, 32, '调整 25：默认状态卡片高度 65 → 32（减半取整）');
  assert.match(rule('pl-track-cells'), new RegExp(`height:var\\(--pl-track-card-h\\)`), `行高 = ${h}px（默认状态卡片底边，调整 22）`);
});
