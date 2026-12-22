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

test('调整 10/16：卡片高度走令牌、无 opacity，活跃/非活跃只用淡底色与状态色区分', () => {
  const hm = /--pl-track-card-h:(\d+(?:\.\d+)?)px/.exec(tokensCss);
  assert.ok(hm, '卡片高度令牌存在'); assert.ok(Number(hm[1]) <= 84, `卡片高度必须 ≤84px，当前 ${hm[1]}px`);
  assert.match(tasksCss, /\.pl-track-cells\{[^}]*height:var\(--pl-track-card-h\)[;}]/, '调整 22：行高 = 卡片高度（默认状态卡片底边，无下沉量）'); assert.match(tasksCss, /\.pl-track-cell\{[^}]*line-height:1\.07/, '卡片行高压缩到 1.07');
  assert.ok(!tokensCss.includes('--pl-track-dim-opacity'), '不透明度令牌已删除'); assert.ok(!tasksCss.includes('--pl-track-dim-opacity'), 'CSS 不再引用不透明度令牌');
  const base = rule('pl-track-cell');
  assert.ok(!/(^|;)opacity\s*:/.test(base), '卡片基础规则不使用 opacity'); assert.match(base, /border:1px solid var\(--dsw-alias-border-l1\)/, '非活跃卡片用普通边框');
  assert.match(base, /background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint\),var\(--dsw-alias-bg-layer-1\)\)/, '调整 19：所有卡片底色 = 自身状态色按主题比例混卡片底'); assert.match(base, /color:var\(--dsw-alias-label-secondary\)/, '非活跃卡片说明文字用次级文字色');
  assert.match(base, /box-shadow:var\(--pl-track-card-shadow-rest\)/, '默认带轻阴影令牌');
  assert.match(tasksCss, /\.pl-track-cell\.is-live\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)[^}]*border-color:var\(--pl-track-tone\)[^}]*color:var\(--dsw-alias-label-primary\)/, '调整 19：运行状态卡片底色更明显（仍是自身状态色）、状态色边框与普通文字色');
  assert.match(tasksCss, /\.pl-track-cell\.is-running\{background:color-mix\(in srgb,var\(--pl-track-running\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)\}/, '调整 19：进行中用更亮的橙色底');
  assert.match(tasksCss, /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*border-color:var\(--pl-track-tone\)[^}]*color:var\(--dsw-alias-label-primary\)/, '悬停/聚焦/激活：状态色边框与普通文字色');
  assert.ok(!/\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*background/.test(tasksCss), '调整 19：展示状态不改底色（底色始终是自己的状态色）'); assert.ok(!tasksCss.includes('pl-track-ava.dim') && !tasksCss.includes('grayscale'), '头像不置灰');
  assert.ok(!nodeTrackTsx.includes("' dim'") && !nodeTrackTsx.includes('pl-track-ava-human'), '不再用占位头像或置灰类'); assert.ok(!nodeTrackLib.includes('trackFlora'), '旧花草纯逻辑已删除');
});

test('调整 10：花草移除，跑道为草地/沙土两段且颜色由主题别名派生', () => {
  assert.ok(!nodeTrackTsx.includes('GrassGlyph') && !nodeTrackTsx.includes('FlowerGlyph') && !nodeTrackTsx.includes('pl-flora')); assert.ok(!nodeTrackLib.includes('trackFlora'));
  assert.ok(!tasksCss.includes('pl-flora') && !tasksCss.includes('@keyframes pl-flora-grow')); assert.ok(!tokensCss.includes('--pl-flora') && !tokensCss.includes('--pl-runway-bg') && !tokensCss.includes('--pl-runway-dash'));
  assert.match(tokensCss, /--pl-runway-grass:color-mix\(in srgb,var\(--dsw-alias-state-success-primary\)/, '草地由成功色主题别名派生'); assert.match(tokensCss, /--pl-runway-sand:color-mix\(in srgb,var\(--dsw-alias-state-warn-primary\)/, '沙土由警示色主题别名派生');
  assert.match(tasksCss, /\.pl-track-runway\{[^}]*linear-gradient\(90deg,var\(--pl-runway-grass\)[^}]*var\(--pl-runway-sand\)/, '跑道分为草地与沙土两段'); assert.ok(!tasksCss.includes('.pl-track-runway::after'), '原虚线跑道纹理已移除');
  assert.match(tasksCss, /\.pl-track-runway\{[^}]*var\(--pl-runway-grass-end[^}]*var\(--pl-runway-sand-start/, '分界点由草地结束/沙土开始位置变量移动'); assert.match(nodeTrackTsx, /grassEnd = Math\.max\(0, grassPercent - soft\)/);
  assert.match(nodeTrackTsx, /sandStart = Math\.min\(100, grassPercent \+ soft\)/); assert.match(nodeTrackTsx, /trackGrassPercent\(viewport\.width, runnerPos, fullGrass\)/);
  assert.match(nodeTrackTsx, /fullGrass = taskStatus === 'completed' \|\| taskStatus === 'terminated' \|\| anchor\?\.mode === 'end'/, '完成或终止后整条草地');
});

test('调整 10：进度格无边框、统一灰底，亮灯为状态色实心+发光，skip 与普通未亮一致', () => {
  const pcell = rule('pl-track-pcell');
  assert.ok(!/(^|;)border\s*:/.test(pcell), '进度格无边框'); assert.match(pcell, /background:var\(--pl-track-pcell-off\)/, '未亮格统一灰色底');
  const lit = rule('pl-track-pcell.lit');
  assert.match(lit, /background:var\(--pl-track-tone\)/, '亮灯为状态色实心'); assert.match(lit, /box-shadow:0 0 4px color-mix\(in srgb,var\(--pl-track-tone\)/, '亮灯带状态色发光');
  assert.ok(!/border/.test(lit), '亮灯也不加边框'); assert.ok(!/\.pl-track-pcell\.tone-skip\{[^}]*(border|background|opacity)/.test(tasksCss), 'skip 不加纹理/差异，直接使用统一灰底');
  assert.ok(!tasksCss.includes('--pl-track-dim-opacity'), '暂停态不再使用 opacity'); assert.match(tasksCss, /\.pl-track-pcell\.is-dim\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) 45%,var\(--pl-track-pcell-off\)\)/, '暂停态用实色混合表示变暗');
  assert.ok(!/\.pl-track-pcell[^{]*\{[^}]*opacity\s*:/.test(tasksCss), '进度格不使用 opacity');
});

test('调整 17 ③：状态标签 = 圆点 + 文字两个元素，浅底用状态色混底色，非活跃不置灰', () => {
  const m = /<span className="pl-track-status">[\s\S]*?<\/span>\s*\{completedAt != null \? <span className="pl-track-last"><TimeCell at=\{completedAt\}/.exec(nodeTrackTsx);
  assert.ok(m, '标签容器后面紧跟结束时间（调整 21）');
  const label = m[0];
  assert.match(label, /<span className="pl-track-dot" aria-hidden="true" \/>/, '圆点'); assert.match(label, /<span className="pl-track-status-txt">\{statusWord\}<\/span>/, '文字不带括号');
  assert.doesNotMatch(label, /〔|〕|\(|\)/, '不再用括号围字');
  const status = rule('pl-track-status');
  assert.match(status, /background:color-mix\(in srgb,var\(--pl-track-tone\) 14%,var\(--dsw-alias-bg-layer-1\)\)/, '底色 = 状态色 14% 混底色'); assert.match(status, /border-radius:999px/, '标签是药丸形');
  assert.match(status, /color:var\(--pl-track-tone\)/, '文字走状态色'); assert.match(rule('pl-track-dot'), /background:var\(--pl-track-tone\)/, '圆点走完整状态色');
  assert.match(rule('pl-track-status-txt'), /color:var\(--pl-track-tone\)/, '状态文字走状态色'); assert.doesNotMatch(tasksCss, /\.pl-track-cell\.tone-\w+ \.pl-track-(status|dot)/, '非活跃卡片上标签不置灰');
});
// ================= 调整 19 =================

test('调整 19 ②：所有卡片带极浅的自身状态色底（比例按主题），运行状态更明显，进行中用亮橙', () => {
  const light = theme('light'), dark = theme('dark');
  assert.match(light, /--pl-track-tint:6%; --pl-track-tint-live:16%/, '浅色：6% / 16%'); assert.match(dark, /--pl-track-tint:10%; --pl-track-tint-live:18%/, '深色：10% / 18%');
  for (const t of [light, dark]) assert.match(t, /--pl-track-running:color-mix\(in srgb,var\(--dsw-alias-state-warn-primary\) \d+%,#fff\)/, '进行中底色 = warn 橙提亮一档');
  assert.ok(rule('pl-track-cell').includes(TINT), '默认底色 = 状态色 × 主题比例，混卡片底'); assert.ok(rule('pl-track-cell').includes('color:var(--dsw-alias-label-secondary);'), '非活跃文字仍为次级色');
  assert.ok(rule('pl-track-cell').includes('border:1px solid var(--dsw-alias-border-l1)'), '非活跃仍是普通边框'); assert.ok(rule('pl-track-cell').match(/;background:var\(--dsw-alias-bg-layer-1\)/) === null, '默认底色不冲成普通底');
  assert.ok(rule('pl-track-cell').match(/--pl-track-tint-live/) === null, '默认状态不用运行状态的比例'); assert.ok(/\.pl-track-cell\.is-live\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)/.test(tasksCss), '运行状态底色 = 自身状态色 × 更高比例');
  assert.equal(rule('pl-track-cell').match(/background:[^;]*/g)?.length, 1, '基础规则只有一条底色声明');
  assert.ok(/\.pl-track-cell\.is-live\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)[^}]*border-color:var\(--pl-track-tone\)/.test(tasksCss), 'is-live：运行状态底色 + 状态色边框');
  assert.ok(/\.pl-track-cell\.is-running\{background:color-mix\(in srgb,var\(--pl-track-running\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)\}/.test(tasksCss), 'is-running：亮橙底'); assert.ok(!/background/.test(hover), '展示状态不改底色');
  assert.ok(!tokensCss.includes('--pl-track-card-muted-bg') && !tasksCss.includes('--pl-track-card-muted-bg'), '旧的「非活跃冲浅灰底」令牌已删除'); assert.match(nodeTrackLib, /live \? ' is-live' : ''\}\$\{running \? ' is-running' : ''\}/, 'is-running 由 trackToneClass 统一给出');
});

test('T022 M4 反向断言：环节卡展示态选择器不再直连 :hover，改由 .is-hot（卡带 armed 状态类）驱动', () => {
  const css = read('src/client/styles/tasks.css');
  assert.equal((css.match(/\.pl-track-cell:hover/g) || []).length, 0, 'tasks.css 不得再出现 .pl-track-cell:hover 直连展示态');
  assert.ok(css.includes('.pl-track-cell.is-hot'), 'tasks.css 展示态选择器为 .pl-track-cell.is-hot');
  assert.ok(css.includes('.pl-track-cell.is-warm'), '默认态轻微高亮 .is-warm 存在');
  assert.match(read('src/client/features/tasks/useTrackRunner.ts'), /setArmed\(true\)/, 'useTrackRunner 含卡带 armed 计时状态'); assert.match(read('src/client/features/tasks/useTrackRunner.ts'), /--pl-track-arm-ms/, 'armed 计时走令牌');
});

test('调整 16(a)：卡片样式无 opacity、无 grayscale；两套主题各有默认/悬停阴影令牌', () => {
  assert.ok(cardCss.length > 0, 'card CSS block found');
  const cardCssNoSwitch = cardCss.replace(/\.pl-track-ava\{[^}]*\}/g, '').replace(/\.pl-track-seq-ava\{[^}]*\}/g, '').replace(/\.pl-track-cell.is-hot \.pl-track-(?:person\.no-session )?\w+[\s\S]*?\{[^}]*\}/g, '');
  assert.ok(!/\bopacity\s*:/.test(cardCssNoSwitch), '卡片本体样式不得出现 opacity（调整 19 的序号/头像切换除外）'); assert.ok(!/grayscale/.test(cardCss), '卡片样式不得出现 grayscale');
  assert.ok(!nodeTrackTsx.includes('pl-track-ava.dim') && !nodeTrackTsx.includes("' dim'"), '头像不再置灰');
  const light = /\[data-pl-theme="light"\]\{([^}]*)\}/.exec(tokensCss)?.[1] || '';
  const dark = /\[data-pl-theme="dark"\]\{([^}]*)\}/.exec(tokensCss)?.[1] || '';
  for (const block of [light, dark]) {
    assert.match(block, /--pl-track-card-shadow-rest:0 1px 2px/, '默认轻阴影令牌按主题定义'); assert.match(block, /--pl-track-card-shadow-hover:0 12px 28px/, '调整 31：悬停更明显阴影令牌按主题定义');
  }
  assert.match(rule('pl-track-cell'), /box-shadow:var\(--pl-track-card-shadow-rest\)/); assert.match(tasksCss, /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*box-shadow:var\(--pl-track-card-shadow-hover\)/, '悬停阴影更明显');
});

test('调整 22 ②：跑道底边与卡片上沿重合（距离 0）', () => {
  const rw = rule('pl-track-runway');
  const top = Number(/top:(-?\d+)px/.exec(rw)?.[1]), h = Number(/height:(\d+)px/.exec(rw)?.[1]);
  assert.equal(top + h, 0, `跑道 top ${top}px + 高 ${h}px = 0，底边贴卡片上沿`); assert.equal(top, -5);
});

test('T022 M4 反向断言：tasks.css 无 .pl-track-cell:hover 直连，展示态走 .is-hot', () => {
  const css = read('src/client/styles/tasks.css');
  assert.equal((css.match(/\.pl-track-cell:hover/g) || []).length, 0, '不得再出现 .pl-track-cell:hover');
  assert.ok(css.includes('.pl-track-cell.is-hot'), '展示态选择器为 .is-hot');
});
