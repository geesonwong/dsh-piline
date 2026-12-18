/* 任务页改造收尾（调整轮 1–16 最终口径）。只写真正的不变量：
   (a) 状态筛选菜单的基础规则（调整 9 删树时曾误删导致菜单错乱）；
   (b) 底栏拖拽把手在顶边，向上拖变高；
   (c) 卡片两个静止态都摆正，掀卡的两条 keyframes 起终点都是 rotate(0deg)。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, here), 'utf8');
const css = read('src/client/styles/tasks.css');
const dockTsx = read('src/client/features/gate/InboxDock.tsx');
const rule = (name) => new RegExp('(?:^|\\n)\\.' + name + '\\{([^}]*)\\}').exec(css)?.[1] || '';
const has = (s, re, what) => assert.ok(re.test(s), `缺少：${what}`);

test('最终 (a)：状态筛选菜单——.pl-status-opt 基础规则是横向一行（display:flex）且带悬停底色', () => {
  const base = rule('pl-status-opt');
  has(base, /display:flex/, '基础规则 display:flex（每项横向一行）');
  has(base, /align-items:center/, '一行内垂直居中');
  has(base, /white-space:nowrap/, '不换行');
  has(base, /font-size:var\(--pl-font-sm\)/, '字号走令牌');
  has(css, /(?:^|\n)\.pl-status-opt:hover\{[^}]*background:var\(--dsw-alias-bg-layer-2\)\}/, '悬停底色');
});

test('最终 (b)：底栏拖拽方向——把手在顶边，向上拖（clientY 变小）变高，向下拖变矮，并钳制', () => {
  has(dockTsx, /const startY = e\.clientY, startH = height;/, '起点');
  has(dockTsx, /clampInboxDockHeight\(startH - \(ev\.clientY - startY\), panelHeight\)/, '高度 = 起点 − 位移');
  assert.equal(/startH \+ \(ev\.clientY - startY\)/.test(dockTsx), false, '不得是向下拖变高的旧写法');
  has(css, /\.pl-inbox-grip\{[^}]*top:-\d+px/, '把手在上边缘');
  has(css, /\.pl-inbox-grip\{[^}]*cursor:row-resize/, '上下调尺寸光标');
});

test('最终 (c)：卡片两个静止态都摆正；掀卡进入 / 离开两条 keyframes 的起终点都是 rotate(0deg)，倾斜只在中途', () => {
  const base = rule('pl-track-cell');
  has(base, /transform:rotate\(0deg\)/, '默认摆正');
  has(base, /transform-origin:0 50%/, '原点在左侧中点');
  const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(css)?.[1] || '';
  has(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮');
  for (const name of ['pl-track-flip', 'pl-track-flip-back']) {
    const kf = new RegExp('@keyframes ' + name + '\\{([\\s\\S]*?)\\}\\}').exec(css)?.[1] || '';
    assert.ok(kf, `缺少 @keyframes ${name}`);
    has(kf, /^0%\{transform:rotate\(0deg\)/, `${name} 起点摆正`);
    has(kf, /100%\{transform:rotate\(0deg\)/, `${name} 终点摆正`);
  }
  const flip = /@keyframes pl-track-flip\{([\s\S]*?)\}\}/.exec(css)?.[1] || '';
  has(flip, /var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(var\(--pl-track-tilt\)\)/, '进入中段带倾斜');
  const back = /@keyframes pl-track-flip-back\{([\s\S]*?)\}\}/.exec(css)?.[1] || '';
  has(back, /var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(calc\(var\(--pl-track-tilt\) \* -1\)\)/, '离开中段反向倾斜');
  has(css, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\)/, '进入动画挂在 .is-active');
  has(css, /\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:pl-track-flip-back var\(--pl-track-flip-back-dur\)/, '离开动画挂在 .is-leaving');
});
