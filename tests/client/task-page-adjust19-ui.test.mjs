/* 调整 19：① 切换动效（调整 22 起改为绕左侧摆动，不再整体下沉）；② 状态底色（所有卡片极浅、运行状态更明显、
   进行中用亮橙）；③ 默认状态头像位显示序号、展示状态切换为头像，右栏无序号；④ 最小宽度 170px、倾斜高低差 5px；
   ⑤ 小人起终点在首末卡片水平中心（纯函数单测见 tests/unit/node-track.test.mjs）。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRACK_CELL_MIN_WIDTH, TRACK_TILT_RISE, runnerX, trackTiltDeg } from '../../lib/client/lib/node-track.js';

const here = new URL('../../', import.meta.url);
const tasksCss = readFileSync(new URL('src/client/styles/tasks.css', here), 'utf8');
const tokensCss = readFileSync(new URL('src/client/styles/tokens.css', here), 'utf8');
const nodeTrackTsx = readFileSync(new URL('src/client/features/tasks/NodeTrack.tsx', here), 'utf8');
const nodeTrackLib = readFileSync(new URL('src/client/lib/node-track.ts', here), 'utf8');

const rule = (name) => new RegExp('(?:^|\n)\\.' + name + '\\{([^}]*)\\}').exec(tasksCss)?.[1] || '';
const hoverRule = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
const theme = (name) => {
  const m = new RegExp(`\\[data-pl-theme="${name}"\\]\\{([^}]*)\\}`).exec(tokensCss);
  assert.ok(m, `${name} theme block exists`);
  return m[1];
};
const TINT = 'background:color-mix(in srgb,var(--pl-track-tone) var(--pl-track-tint),var(--dsw-alias-bg-layer-1))';
const TINT_LIVE = 'background:color-mix(in srgb,var(--pl-track-tone) var(--pl-track-tint-live),var(--dsw-alias-bg-layer-1))';

test('调整 19 ①/22：默认正面、展示状态倾斜，绕左侧中点；同一时长令牌过渡；减少动态下不过渡也不播摆动动效', () => {
  assert.equal(/--pl-track-lift\s*:/.test(tokensCss), false, '调整 22：整体下沉量已删除（调整 31 的 --pl-track-lift-y 是上浮量，不是下沉）');
  assert.match(rule('pl-track-cell'), /transform-origin:0 50%/, '绕左侧中点旋转（左侧不动）');
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)/, '默认摆正');
  assert.equal(rule('pl-track-cell').includes('transform-origin:0 50%'), true, '绕左侧中点倾斜（调整 22）');
  assert.match(hoverRule, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮');
  assert.match(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '调整 26：进入展示状态播掀卡动效');
  const base = rule('pl-track-cell');
  assert.match(base, /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态不过渡、不播动效');
});

test('调整 19 ②：所有卡片带极浅的自身状态色底（比例按主题），运行状态更明显，进行中用亮橙', () => {
  const light = theme('light'), dark = theme('dark');
  assert.match(light, /--pl-track-tint:6%; --pl-track-tint-live:16%/, '浅色：6% / 16%');
  assert.match(dark, /--pl-track-tint:10%; --pl-track-tint-live:18%/, '深色：10% / 18%');
  for (const t of [light, dark]) assert.match(t, /--pl-track-running:color-mix\(in srgb,var\(--dsw-alias-state-warn-primary\) \d+%,#fff\)/, '进行中底色 = warn 橙提亮一档');
  assert.ok(rule('pl-track-cell').includes(TINT), '默认底色 = 状态色 × 主题比例，混卡片底');
  assert.ok(rule('pl-track-cell').includes('color:var(--dsw-alias-label-secondary);'), '非活跃文字仍为次级色');
  assert.ok(rule('pl-track-cell').includes('border:1px solid var(--dsw-alias-border-l1)'), '非活跃仍是普通边框');
  assert.ok(rule('pl-track-cell').match(/;background:var\(--dsw-alias-bg-layer-1\)/) === null, '默认底色不冲成普通底');
  assert.ok(rule('pl-track-cell').match(/--pl-track-tint-live/) === null, '默认状态不用运行状态的比例');
  assert.ok(/\.pl-track-cell\.is-live\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)/.test(tasksCss), '运行状态底色 = 自身状态色 × 更高比例');
  assert.equal(rule('pl-track-cell').match(/background:[^;]*/g)?.length, 1, '基础规则只有一条底色声明');
  assert.ok(/\.pl-track-cell\.is-live\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)[^}]*border-color:var\(--pl-track-tone\)/.test(tasksCss), 'is-live：运行状态底色 + 状态色边框');
  assert.ok(/\.pl-track-cell\.is-running\{background:color-mix\(in srgb,var\(--pl-track-running\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)\}/.test(tasksCss), 'is-running：亮橙底');
  assert.ok(!/background/.test(hoverRule), '展示状态不改底色');
  assert.ok(!tokensCss.includes('--pl-track-card-muted-bg') && !tasksCss.includes('--pl-track-card-muted-bg'), '旧的「非活跃冲浅灰底」令牌已删除');
  assert.match(nodeTrackLib, /live \? ' is-live' : ''\}\$\{running \? ' is-running' : ''\}/, 'is-running 由 trackToneClass 统一给出');
});

test('调整 19 ③/26：默认状态左栏是序号块（20px，块内垂直居中），展示状态交叉淡入换成 Agent 头像；名称前没有序号前缀', () => {
  assert.match(nodeTrackTsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>\s*\{person\}\s*<\/div>/, '序号块与头像叠在左栏同一位置');
  assert.ok(!/pl-track-head">\s*\{full \? <span className="pl-track-seq"/.test(nodeTrackTsx), '展示状态不出现数字序号');
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 26：序号块宽高 = --pl-badge-h');
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\)/, '调整 38：序号块绝对定位在卡片 padding box 左上，左距让开色带与边框');
  assert.ok(!/position:relative/.test(rule('pl-track-left')), '调整 26：左栏不作绝对定位基准，仅保留 flex 占位');
  assert.match(seq, /opacity:1;transform:scale\(1\)/, '默认状态序号可见');
  assert.match(tasksCss, /\.pl-track-cell:hover \.pl-track-seq-ava,\.pl-track-cell:focus-within \.pl-track-seq-ava,\.pl-track-cell\.is-active \.pl-track-seq-ava\{opacity:0;transform:scale\(\.8\)\}/, '展示状态序号淡出');
  const ava = rule('pl-track-ava');
  assert.match(ava, /opacity:0;transform:scale\(\.8\)/, '默认状态头像隐藏（默认不显示头像）');
  assert.match(tasksCss, /\.pl-track-cell:hover \.pl-track-ava,\.pl-track-cell:focus-within \.pl-track-ava,\.pl-track-cell\.is-active \.pl-track-ava\{opacity:1;transform:scale\(1\)\}/, '展示状态头像淡入');
  assert.match(nodeTrackTsx, /<Avatar agent=\{who\} size=\{40\} \/>/, '调整 40：头像放大到 40px，展示态名字已移到右栏第二行');
  assert.match(tasksCss, /\.pl-track-cell:not\(:hover\):not\(:focus-within\):not\(\.is-active\) \.pl-track-left\{flex-basis:var\(--pl-track-seq-size\)\}/, '默认状态左栏 = 序号块宽度');
  assert.ok(/\.pl-track-cell:hover \.pl-track-person\.no-session \.pl-track-ava,[^{]*\{opacity:\.55\}/.test(tasksCss), '未派生会话：头像半透明（提示仍走 title）');
  assert.match(nodeTrackTsx, /'pl-track-person' \+ \(sid \? '' : ' no-session'\)/, '未派生会话仍带 no-session');
});
test('调整 19 ④：最小宽度 170px、倾斜高低差 5px（令牌与常量同步）', () => {
  assert.match(tokensCss, /--pl-track-cell-min:170px/, '令牌 170px');
  assert.equal(TRACK_CELL_MIN_WIDTH, 170);
  assert.equal(TRACK_TILT_RISE, 5);
  for (const width of [170, 190, 340, 900]) {
    assert.ok(Math.abs(width * Math.tan((trackTiltDeg(width) * Math.PI) / 180) - 5) < 1e-9, `${width}px 卡高低差 5px`);
  }
});

test('调整 19 ⑤：起点线 = 第一张卡片水平中心，终点线 = 最后一张卡片水平中心', () => {
  const boxes = [{ left: 20, width: 80 }, { left: 110, width: 200 }, { left: 320, width: 80 }];
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, boxes), 60);
  assert.equal(runnerX({ mode: 'end', cellIndex: 3, cellId: null, running: false }, boxes), 360);
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, [{ left: 0, width: 300 }]), 150);
  assert.ok(!nodeTrackLib.includes('edgeGap'), '不再按整行两端留边');
});
