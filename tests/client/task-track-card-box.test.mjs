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

test('调整 16/20：两行定版——名称、状态标签+直接时间；悬停只追加耗时/开始，不改前两行布局', () => {
  const right = rule('pl-track-right');
  assert.match(right, /gap:2px/, '右栏两行间距 2px'); assert.match(right, /overflow:visible/, '悬停追加内容不被右栏裁切');
  assert.match(tasksCss, /\.pl-track-head\{[^}]*height:24px/, '调整 21：标题行高 24px'); assert.match(tasksCss, /\.pl-track-sub\{[^}]*height:17px/, '状态/时间行高 17px');
  assert.match(tasksCss, /\.pl-track-status\{[^}]*color:var\(--pl-track-tone\)/, '状态标签与文字走状态色'); assert.match(tasksCss, /\.pl-track-dot\{[^}]*background:var\(--pl-track-tone\)/, '状态点走状态色');
  assert.match(tasksCss, /\.pl-track-cell::before\{[^}]*background:var\(--pl-track-tone\)/, '色带走完整状态色（非活跃不去色）'); assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '调整 29：追加行只在展示状态进 DOM（默认不渲染，不靠 max-height 收起）');
  assert.match(tasksCss, /\.pl-track-extra\{flex:0 0 100%;display:flex;align-items:center;[^}]*line-height:17px/, '调整 29：追加行是文档流里占满一行的第三行，行高 17px'); assert.ok(!/\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*padding-right/.test(tasksCss), '悬停不改变右内边距（前两行不被挤压）');
  assert.ok(!/\.pl-track-cell.is-hot \.pl-track-(head|sub)/.test(tasksCss), '首两行不因悬停改排版'); assert.match(nodeTrackTsx, /className="pl-track-head">\s*<span className="pl-track-name"/, '调整 26：名称前没有序号（展示状态不出现数字序号）');
  assert.match(nodeTrackTsx, /className="pl-track-head"[\s\S]*?pl-track-name[\s\S]*?<\/div>\s*\{full \? \(\s*<div className="pl-track-sub">/, '调整 25：第二行只在展示状态进 DOM');
  assert.match(nodeTrackTsx, /className="pl-track-sub"[\s\S]*?pl-track-status[\s\S]*?pl-track-dot[\s\S]*?pl-track-status-txt[\s\S]*?\{statusWord\}[\s\S]*?pl-track-last[\s\S]*?<TimeCell/, '第二行是状态标签 + 结束时间');
  assert.match(nodeTrackTsx, /className="pl-track-extra">\s*\{durText[^\n]*\n\s*<span className="pl-track-tag">\{startedText\}<\/span>/, '调整 20：追加行先耗时、后开始时间');
  assert.match(tasksCss, /\.pl-track-cell\{[^}]*flex-wrap:wrap;gap:1px var\(--pl-track-col-gap\)/, '调整 29/37：卡片可折行，折行行距 1px、列间距走令牌——第三行与说明落在左右两栏之下、左缘 = 卡片内边距');
  assert.ok(!nodeTrackTsx.includes('pl-track-role') && !nodeTrackTsx.includes('pl-track-sess') && !nodeTrackTsx.includes('pl-track-pill'), '角色/会话标记/药丸删除');
  assert.ok(!/className="pl-track-head"[\s\S]*?<div className="pl-track-extra">[\s\S]*?pl-track-desc/.test(nodeTrackTsx.slice(nodeTrackTsx.indexOf('pl-track-head'), nodeTrackTsx.indexOf('pl-track-extra'))), '前两行里没有说明（调整 21：说明只在展示状态的第四、五行）');
  assert.ok(!tokensCss.includes('--pl-track-tilt:5deg'), '不再固定 5deg 倾斜角'); assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/, '每张卡的角度来自 trackCardLayout 输出');
  assert.match(tasksCss, /\.pl-track-cell\{[^}]*transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点');
  assert.match(tasksCss, /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 26/31：悬停/聚焦/激活摆正并上浮');
  assert.match(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '调整 26：掀卡动效');
  assert.match(tasksCss, /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌过渡');
  assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '调整 38：头像 28px 后首行 43px，展开高度 117px（43 + 第三行 + 两行说明 + 内边距与边框）'); assert.match(tokensCss, /--pl-track-card-shadow-rest:0 1px 2px/, '两套主题都有默认轻阴影令牌');
  assert.match(tokensCss, /--pl-track-card-shadow-hover:0 12px 28px/, '两套主题都有悬停阴影令牌');
});

test('调整 13：环节卡片行左右 padding 归零，卡片行填满 100%', () => {
  const inner = rule('pl-track-inner');
  assert.match(inner, /padding:var\(--pl-track-gap\) 0 0/, '.pl-track-inner 左右 padding 0；调整 25：卡片顶部距上方跑道 = 缝令牌 2px'); assert.match(inner, /width:100%/, '.pl-track-inner 填满行宽');
  const cells = rule('pl-track-cells');
  assert.match(cells, /width:100%/, '.pl-track-cells 填满行宽'); assert.ok(!/(^|;)padding(?:-inline)?\s*:/.test(cells), '.pl-track-cells 不设 padding');
  const tc = rule('pl-tc-track');
  assert.match(tc, /padding:0/, '.pl-tc-track 左右 padding 0（调整 21：上下也 0）'); assert.match(tc, /margin:0 -12px 0/, '.pl-tc-track 负左右边距仍用来抵消任务卡 padding；上下外边距 0（调整 21）');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:0 -8px 0;padding:0\}/, '窄卡片视图同样左右 padding 0、上下归零');
  const scroll = rule('pl-track-scroll');
  assert.ok(!/padding/.test(scroll), '.pl-track-scroll 不设 padding');
  const track = rule('pl-track');
  assert.ok(!/padding/.test(track), '.pl-track 不设 padding');
  const td = /\.pl-ttable tr\.pl-track-row > td\.pl-track-td\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(td, /padding:0/, '表格视图环节行 td padding 0');
});

test('调整 13：卡片宽度基础值之外每张再加 --pl-track-cell-overlap=20px，左边缘不变，永远叠压', () => {
  assert.match(tokensCss, /--pl-track-cell-overlap:20px/, '重叠量令牌存在'); assert.match(nodeTrackLib, /export const TRACK_CELL_OVERLAP = 20/);
  const layoutBody = nodeTrackLib.match(/function trackCardLayout[\s\S]*?\n\}/)?.[0] || '';
  assert.match(layoutBody, /box\(i === n - 1 \? each : each \+ extra,/, '宽容器下除末张外卡片宽度加上 overlap extra（调整 20：末张右缘 = 容器宽）'); assert.match(layoutBody, /box\(i === n - 1 \? min : min \+ extra,/, '窄容器同样只有非末张加 overlap extra');
  assert.match(runnerHook, /--pl-track-cell-overlap/, '运行时从 CSS 令牌读取重叠量'); assert.match(runnerHook, /getComputedStyle\(el\)/, '从 .pl-track-cells 的 computed style 读取令牌');
  assert.match(runnerHook, /TRACK_CELL_OVERLAP/, '组件有缺省重叠 fallback 常量（令牌缺失时）'); assert.match(nodeTrackTsx, /trackCardLayout\(viewport\.width, cells\.length, viewport\.min, viewport\.overlap\)/, '布局函数收到显式 overlap');
});

test('调整 13：卡片行与任务行间距按 2/3 收，小人向上溢出且层级高于任务行', () => {
  const inner = rule('pl-track-inner');
  assert.match(inner, /padding:var\(--pl-track-gap\) 0 0/, '36px → 24px（2/3）→ 12px（调整 20）→ 3px（调整 21）→ 2px 缝令牌（调整 25）');
  const tc = rule('pl-tc-track');
  assert.match(tc, /padding:0/, '上间距改由 .pl-track-inner 的 2px 缝承担；下内边距 0'); assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{[^}]*padding:0\}/, '窄卡片上下内边距归零');
  const scroll = rule('pl-track-scroll');
  assert.match(scroll, /overflow:visible/, '卡片行容器允许向上溢出，不再 overflow-y:hidden 裁切');
  const innerRule = rule('pl-track-inner');
  assert.match(innerRule, /overflow:visible/, '内层容器允许溢出');
  const cells = rule('pl-track-cells');
  assert.match(cells, /overflow:visible/, '卡片行容器允许溢出');
  const track = rule('pl-track');
  assert.match(track, /overflow:visible/); assert.match(track, /position:relative[^}]*z-index:2/, '跑道容器层级高于任务行');
  const td = /\.pl-ttable tr\.pl-track-row > td\.pl-track-td\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(td, /position:relative[^}]*z-index:2/, '表格环节行 td 层级高于任务行');
  const tcRule = rule('pl-tc-track');
  assert.match(tcRule, /position:relative[^}]*z-index:2/, '窄卡片环节行层级更高'); assert.match(tasksCss, /\.pl-track-runner\{[^}]*z-index:32/, '小人层级保持最高');
});
// ================= 调整 17 ①②③ =================

test('调整 17 ①：卡片不再为遮挡预留空白，trackCardCover 连同导出一起删除', () => {
  assert.equal(tasksCss.includes('--pl-track-cover'), false, '样式里没有 --pl-track-cover'); assert.equal(nodeTrackTsx.includes('--pl-track-cover'), false, '组件不再设置 --pl-track-cover');
  assert.equal(nodeTrackTsx.includes('trackCardCover'), false, '组件不再调用 trackCardCover'); assert.equal(nodeTrackLib.includes('trackCardCover'), false, '纯函数已删除');
  assert.match(rule('pl-track-cell'), /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\);/, '调整 26：默认状态上/下/左同一个令牌'); assert.match(hover, /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '展示状态右内边距是固定 8px');
  assert.doesNotMatch(rule('pl-track-cell'), /padding-right:(var|calc)/, '没有为遮挡预留的右内边距');
});

test('调整 20 ③：末张卡片右缘 = 容器宽（宽容器、窄容器、单卡都成立）', () => {
  for (const [w, n] of [[900, 4], [600, 4], [1000, 7], [600, 2], [320, 1], [740, 4]]) {
    const out = trackCardLayout(w, n);
    const last = out.boxes[out.boxes.length - 1];
    assert.ok(Math.abs(last.left + last.width - w) < 1e-9, `${w}px × ${n}：末张右缘 ${last.left + last.width}`);
    for (let i = 0; i < out.boxes.length - 1; i++) assert.ok(out.boxes[i].left + out.boxes[i].width - out.boxes[i + 1].left >= 20 - 1e-9, `${w}px × ${n}：相邻仍叠压`);
  }
  assert.match(/\.pl-track-cells\{[^}]*\}/.exec(tasksCss)?.[0] || '', /width:100%/, '卡片定位基准盒填满行内容'); assert.match(runnerHook, /width: el\.clientWidth,/, '量的是 .pl-track-cells 的 clientWidth（与定位同一盒）');
});

test('调整 20/21/22 ⑤：上边距；行高 = 卡片高度；下方不用负边距', () => {
  assert.match(rule('pl-track-inner'), /padding:var\(--pl-track-gap\) 0 0/, '调整 25：卡片顶部距上方跑道 = 缝令牌 2px'); assert.match(rule('pl-tc-track'), /margin:0 -12px 0;padding:0/, '上下外边距与内边距归零');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:0 -8px 0;padding:0\}/, '窄视图同样归零');
  const h = num(/--pl-track-card-h:(\d+)px/);
  assert.equal(tokensCss.includes('--pl-track-card-grow'), false, '调整 21：不再常驻预留展开增量'); assert.equal(h, 32, '调整 25：默认状态卡片高度 65 → 32（减半取整）');
  assert.match(rule('pl-track-cells'), new RegExp(`height:var\\(--pl-track-card-h\\)`), `行高 = ${h}px（默认状态卡片底边，调整 22）`);
});
// ================= 调整 25 =================

test('调整 25 ①：默认状态 DOM 里没有状态行 / 结束时间 / 耗时 / 开始时间 / 说明 / 序号大字块——它们都以 full 为渲染条件', () => {
  has(nodeTrackTsx, /const full = activeId === c\.id;/, '展示状态变量 full'); has(cell, /\{full \? \(\s*<div className="pl-track-sub">[\s\S]*?pl-track-status[\s\S]*?pl-track-last[\s\S]*?<TimeCell at=\{completedAt\} \/>[\s\S]*?\) : null\}/, '状态行（含结束时间）只在展示状态进 DOM');
  has(cell, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '耗时 / 开始时间只在展示状态进 DOM'); has(cell, /\{full && promptText \? <div className="pl-track-desc"/, '说明只在展示状态进 DOM');
  assert.match(nodeTrackTsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>/, '调整 26：默认状态左边是序号块'); assert.equal(/className="pl-track-sub">/.test(cell.replace(/\{full \? \(\s*<div className="pl-track-sub">/, '')), false, '状态行没有不带条件的第二处渲染');
  assert.equal((nodeTrackTsx.match(/className="pl-track-owner"/g) || []).length, 2, '第二行 Agent 名字（按钮 / span 两处）只在展示状态'); assert.equal(/className="nm2"/.test(nodeTrackTsx), false, '旧的头像下方名字已移除');
  has(cell, /<div className="pl-track-left">/, '左栏'); has(cell, /<span className="pl-track-name" title=\{String\(c\.node\.name \|\| ''\)\}>\{String\(c\.node\.name \|\| ''\)\}<\/span>/, '环节名，title 放全名');
});

test('调整 25 ②：默认高度约 32px（65 减半取整）；展开高度保持 109px 不裁切；头像默认 22px', () => {
  assert.equal(/--pl-track-card-h:(\d+)px/.exec(tokensCss)?.[1], '32'); assert.equal(/--pl-track-card-h-expanded:(\d+)px/.exec(tokensCss)?.[1], '117', '调整 38：展开高度 117px');
  assert.match(tokensCss, /--pl-track-seq-size:var\(--pl-badge-h\)/, '调整 34：序号块尺寸引用共用徽标令牌（20px）'); assert.match(rule('pl-track-cells'), /height:var\(--pl-track-card-h\)/, '容器高度随卡片高度');
  assert.match(rule('pl-track-cell'), /height:var\(--pl-track-card-h\)/); assert.match(hover, /height:var\(--pl-track-card-h-expanded\)/);
  assert.match(/\.pl-track-ava\{display:flex;[^}]*\}/.exec(tasksCss)?.[0] || '', /opacity:0;transform:scale\(\.8\)/, '调整 26：默认状态不显示头像（透明）');
});

test('调整 25 ③：紧凑排布——缝令牌 2px；默认近直角、展示恢复圆角；名字超出省略号', () => {
  assert.match(tokensCss, /--pl-track-gap:2px/); assert.match(rule('pl-track-inner'), /padding:var\(--pl-track-gap\) 0 0/, '卡片与跑道的距离 = 缝');
  assert.match(rule('pl-track-cell'), /border-radius:2px/, '默认近直角'); assert.match(hover, /border-radius:var\(--pl-radius-3\)/, '展示恢复圆角');
  assert.match(rule('pl-track-name'), /overflow:hidden;text-overflow:ellipsis;white-space:nowrap/, '名字省略号截断'); assert.match(rule('pl-track-cell'), /;overflow:hidden;box-shadow/, '默认裁切，卡片内容不溢出进度条');
  assert.match(tokensCss, /--pl-track-cell-min:170px; --pl-track-cell-overlap:20px/); has(nodeTrackTsx, /zIndex: front \? layout\.topZ : box\.z/, '悬停置顶（离开动画期间保持）');
  has(hover, /transform:rotate\(0deg\)/, '展示状态摆正');
});

test('调整 16(b)/25：第一行在默认与展示状态下 DOM 相同（展示态多一个序号前缀）；第二行只在展示状态进 DOM；悬停不改首行内部布局', () => {
  const headStart = nodeTrackTsx.indexOf('<div className="pl-track-head">');
  const extraStart = nodeTrackTsx.indexOf('<div className="pl-track-extra">');
  assert.ok(headStart > 0 && extraStart > headStart);
  const firstTwo = nodeTrackTsx.slice(headStart, extraStart);
  assert.ok(!/activeId|hoveredId|focusedId|is-active|is-live/.test(firstTwo), '前两行不依赖悬停变量，只依赖 full（调整 25）'); assert.match(nodeTrackTsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>\s*\{person\}\s*<\/div>/, '调整 26：序号块在左栏，与头像叠在同一位置交叉淡入');
  assert.ok(!/pl-track-head">\s*\{full \? <span className="pl-track-seq"/.test(nodeTrackTsx), '调整 26：展示状态名称前没有序号前缀');
  assert.match(firstTwo, /pl-track-sub[\s\S]*?pl-track-status[\s\S]*?pl-track-dot[\s\S]*?pl-track-status-txt[\s\S]*?\{statusWord\}[\s\S]*?pl-track-last[\s\S]*?<TimeCell/, '第二行：状态标签+结束时间'); assert.ok(!/pl-track-role|pl-track-sess|pl-track-desc|pl-track-pill/.test(firstTwo), '角色/会话标记/说明/药丸不得出现在前两行');
  assert.ok(!/\.pl-track-cell(:hover|:focus-within|\.is-active)[^{]*\{[^}]*padding-right/.test(tasksCss), '悬停不得改变 padding-right 挤压前两行'); assert.ok(!/\.pl-track-cell(:hover|:focus-within|\.is-active)[^{]*\{[^}]*(height:var\(--pl-track-card-h-expanded\)[^}]*)?line-height/.test(tasksCss), '悬停不得改变行高');
  assert.ok(!/\.pl-track-cell.is-hot \.pl-track-(head|sub|name|status|last)/.test(tasksCss), '悬停不得改前两行内部布局'); assert.match(rule('pl-track-head'), /height:24px/, '调整 21：标题行高 24px');
  assert.match(rule('pl-track-sub'), /height:17px/); assert.ok(!nodeTrackTsx.includes('tasks.track.lastActive'), '最后活跃时间不再带前缀');
});

test('调整 21 A：五行内容——第二行结束时间、第三行耗时+开始（未开始）、第四五行说明两行截断且仅展示状态', () => {
  assert.match(nodeTrackTsx, /<span className="pl-track-status">[\s\S]*?<\/span>\s*\{completedAt != null \? <span className="pl-track-last"><TimeCell at=\{completedAt\} \/><\/span> : null\}/, '第二行：状态标签后是结束时间，未结束不显示'); assert.ok(!nodeTrackTsx.includes('assigneeLastActiveAt'), '不再使用最后活跃时间');
  assert.match(nodeTrackTsx, /const startedText = startedAt != null \? tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : ''/, '调整 22：没有开始时间不显示这一项'); assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '调整 22/25：展示状态且没有开始时间时第三行整行不渲染');
  assert.match(nodeTrackTsx, /\{full && promptText \? <div className="pl-track-desc" title=\{promptText\}>\{promptText\}<\/div> : null\}/, '说明为空或非展示状态整块不渲染，title 放全文'); assert.match(nodeTrackTsx, /const promptText = String\(c\.node\.prompt \|\| ''\)\.trim\(\)/, '说明取 node.prompt');
  const desc = rule('pl-track-desc');
  assert.match(desc, /display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2/, '两行截断'); assert.match(desc, /flex:0 0 100%/, '调整 29：文档流里占满一行，左缘 = 卡片内边距');
  assert.match(desc, /line-height:var\(--pl-track-desc-lh\)/, '调整 29：行高走令牌（1.5）'); assert.match(tokensCss, /--pl-track-desc-lh:1\.5/, '调整 29：说明行高 1.5');
  assert.match(desc, /font-size:var\(--pl-font-sm\)/, '调整 29：说明字号 sm'); assert.ok(!/max-height/.test(desc), '调整 29：不再用 max-height 收起');
  assert.match(rule('pl-track-extra'), /flex:0 0 100%/, '调整 29：追加行同为文档流一行');
  for (const k of ['tasks.track.duration']) assert.equal(typeof dict.zh[k], 'string') && assert.equal(typeof dict.en[k], 'string');
  assert.deepEqual([dict.zh['tasks.track.duration'], dict.en['tasks.track.duration']], ['耗时 {d}', 'Duration {d}']); assert.equal(dict.zh['tasks.track.notStarted'], undefined, '调整 22：「未开始」文案键已删除');
});

test('调整 21/40 B3：第一行加大一档，第一二行 ≈ 左栏头像；第三行在头像与第一二行之下；展开高度容纳五行', () => {
  const head = rule('pl-track-head'), name = rule('pl-track-name');
  assert.match(head, /height:24px/); assert.match(name, /font-size:var\(--pl-track-name-fs\);font-weight:var\(--pl-track-name-fw\)[^}]*line-height:24px/, '调整 38：第一行字号与字重分状态切换');
  assert.match(rule('pl-track-cell'), /--pl-track-name-fs:var\(--pl-font-sm\);--pl-track-name-fw:400/, '调整 38：默认 sm/400（改小、不加粗）'); assert.match(hoverOn, /--pl-track-name-fs:var\(--pl-font-lg\);--pl-track-name-fw:700/, '展示 lg/700');
  const pad = num(/--pl-track-pad:(\d+)px/), ava = num(/--pl-track-avatar:(\d+)px/), h = num(/--pl-track-card-h:(\d+)px/), hx = num(/--pl-track-card-h-expanded:(\d+)px/);
  const rows12 = 24 + 2 + 17, leftCol = ava;
  assert.ok(Math.abs(rows12 - leftCol) <= 3, `第一二行 ${rows12}px ≈ 左栏头像 ${leftCol}px（调整 40：名字移到第二行）`); assert.match(rule('pl-track-cell'), /flex-wrap:wrap;gap:1px var\(--pl-track-col-gap\)/, '调整 29/37：可折行，折行行距 1px');
  assert.match(rule('pl-track-extra'), /flex:0 0 100%/, '第三行占满一行'); assert.match(rule('pl-track-desc'), /flex:0 0 100%/, '说明占满一行');
  const firstH = Math.max(rows12, leftCol), extraH = 1 + 17, descH = 1 + 34.5, border = 2, bottom = pad + firstH + extraH + descH + 8 + border;
  assert.ok(hx >= bottom, `展开高度 ${hx}px ≥ 五行底 ${bottom}px`); assert.ok(hx - bottom <= 1, `五行底下只留 ${hx - bottom}px（向上取整到整数像素）`);
  assert.equal(h, 32, '调整 25：默认状态高度 65 → 32（减半取整），只容头像 22px + 上下边框'); assert.ok(h >= 22 + 2, `默认高度 ${h}px 容得下 22px 头像`);
});

test('调整 21 B2/22：卡片距上方跑道 3px，与下一条任务零距离，行高 = 卡片高度', () => {
  assert.match(rule('pl-track-inner'), /padding:var\(--pl-track-gap\) 0 0/, '调整 25：上 = 缝令牌 2px'); assert.match(rule('pl-tc-track'), /margin:0 -12px 0;padding:0;border-top:1px dashed/, '上下外边距/内边距 0，保留分隔线与负左右边距');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:0 -8px 0;padding:0\}/, '窄视图同样归零');
  const h = num(/--pl-track-card-h:(\d+)px/);
  assert.match(rule('pl-track-cells'), new RegExp(`height:var\\(--pl-track-card-h\\)`), `行高 = ${h}px`); assert.equal(tokensCss.includes('--pl-track-card-grow'), false, '展开增量不再计入行高');
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正，原点在左侧中点，无下沉量');
});

test('调整 22 ⑤：说明行距 12 → 14px，展开高度随之 105 → 109px', () => {
  assert.match(rule('pl-track-desc'), /line-height:var\(--pl-track-desc-lh\)/, '调整 29：行高走令牌'); assert.match(tokensCss, /--pl-track-desc-lh:1\.5/, '调整 29：说明行高 1.5');
  assert.match(rule('pl-track-desc'), /font-size:var\(--pl-font-sm\)/, '调整 29：字号 sm（11.5px）'); assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '调整 38：展开高度 117px');
});

test('调整 26 ① 默认状态内容：左边序号块 + 环节名；头像默认透明；展示状态名称前无数字序号；状态行/时间/耗时/说明仍只在展示状态', () => {
  has(nodeTrackTsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>\s*\{person\}\s*<\/div>/, '序号块在左栏'); has(nodeTrackTsx, /className="pl-track-head">\s*<span className="pl-track-name" title=/, '名称前没有序号前缀');
  assert.equal(/pl-track-seq" /.test(nodeTrackTsx), false, '没有名称前的序号 span'); has(nodeTrackTsx, /\{full \? \(\s*<div className="pl-track-sub">/, '状态行只在展示状态');
  has(nodeTrackTsx, /\{full && startedAt != null \? \(/, '耗时/开始时间只在展示状态'); has(nodeTrackTsx, /\{full && promptText \? <div className="pl-track-desc"/, '说明只在展示状态');
  has(nodeTrackTsx, /<div className="pl-track-sub">[\s\S]*?className="pl-track-owner"[\s\S]*?pl-track-status/, '调整 40：小名字在第二行状态标签左侧，只在展示状态'); assert.equal(/className="nm2"/.test(nodeTrackTsx), false, '旧的头像下方小名字已移除');
  has(/(?:^|\n)\.pl-track-ava\{([^}]*)\}/.exec(tasksCss)?.[1] || '', /opacity:0;transform:scale\(\.8\)/, '默认不显示头像');
  has(tasksCss, /\.pl-track-cell.is-hot \.pl-track-seq-ava,\.pl-track-cell:focus-within \.pl-track-seq-ava,\.pl-track-cell\.is-active \.pl-track-seq-ava\{opacity:0;transform:scale\(\.8\)\}/, '展示状态序号淡出');
  has(tasksCss, /\.pl-track-cell.is-hot \.pl-track-ava,\.pl-track-cell:focus-within \.pl-track-ava,\.pl-track-cell\.is-active \.pl-track-ava\{opacity:1;transform:scale\(1\)\}/, '展示状态头像淡入'); has(rule('pl-track-cell'), /--pl-track-name-fs:var\(--pl-font-sm\);--pl-track-name-fw:400/, '调整 38：默认标题 sm/400');
  has(hover, /--pl-track-name-fs:var\(--pl-font-lg\);--pl-track-name-fw:700/, '展示标题恢复 lg/700'); assert.equal(/transition:[^}]*font-size/.test(rule('pl-track-cell')), false, '字号分状态切换，不做 font-size 过渡');
});
