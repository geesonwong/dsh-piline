/* 调整 25：默认状态减半（65 → 32px）、只留头像与环节名、紧凑如进度条；展示状态内容不变，序号改为名称前的小号前缀。
   「不渲染」= 默认状态 DOM 里不存在（不是 display:none）。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, here), 'utf8');
const tsx = read('src/client/features/tasks/NodeTrack.tsx');
const css = read('src/client/styles/tasks.css');
const tokens = read('src/client/styles/tokens.css');
const rule = (name) => new RegExp('\\.' + name + '\\{([^}]*)\\}').exec(css)?.[1] || '';
const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(css)?.[1] || '';
const has = (s, re, what) => assert.ok(re.test(s), `缺少：${what}`);
/* 卡片 JSX：从 cell 的开标签到它的闭合，逐段取「直接子元素」的渲染条件 */
const cellStart = tsx.indexOf('className={\'pl-track-cell \' + trackToneClass');
const cell = tsx.slice(cellStart, tsx.indexOf('</div>\n              );', cellStart));

test('调整 25 ①：默认状态 DOM 里没有状态行 / 结束时间 / 耗时 / 开始时间 / 说明 / 序号大字块——它们都以 full 为渲染条件', () => {
  has(tsx, /const full = activeId === c\.id;/, '展示状态变量 full');
  has(cell, /\{full \? \(\s*<div className="pl-track-sub">[\s\S]*?pl-track-status[\s\S]*?pl-track-last[\s\S]*?<TimeCell at=\{completedAt\} \/>[\s\S]*?\) : null\}/, '状态行（含结束时间）只在展示状态进 DOM');
  has(cell, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '耗时 / 开始时间只在展示状态进 DOM');
  has(cell, /\{full && promptText \? <div className="pl-track-desc"/, '说明只在展示状态进 DOM');
  assert.match(tsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>/, '调整 26：默认状态左边是序号块');
  assert.equal(/className="pl-track-sub">/.test(cell.replace(/\{full \? \(\s*<div className="pl-track-sub">/, '')), false, '状态行没有不带条件的第二处渲染');
  assert.equal((tsx.match(/\{full \? <span className="nm2">\{label\}<\/span> : null\}/g) || []).length, 2, '头像下的名字（真人 / Agent 两处）只在展示状态');
  assert.equal(/<span className="nm2">\{label\}<\/span>\s*<\/span>/.test(tsx), false, '没有不带条件的名字');
  /* 默认状态只有两样：头像 + 环节名 */
  has(cell, /<div className="pl-track-left">/, '左栏');
  has(cell, /<span className="pl-track-name" title=\{String\(c\.node\.name \|\| ''\)\}>\{String\(c\.node\.name \|\| ''\)\}<\/span>/, '环节名，title 放全名');
});

test('调整 25 ②：默认高度约 32px（65 减半取整）；展开高度保持 109px 不裁切；头像默认 22px', () => {
  assert.equal(/--pl-track-card-h:(\d+)px/.exec(tokens)?.[1], '32');
  assert.equal(/--pl-track-card-h-expanded:(\d+)px/.exec(tokens)?.[1], '117', '调整 38：展开高度 117px');
  assert.match(tokens, /--pl-track-seq-size:var\(--pl-badge-h\)/, '调整 34：序号块尺寸引用共用徽标令牌（20px）');
  assert.match(rule('pl-track-cells'), /height:var\(--pl-track-card-h\)/, '容器高度随卡片高度');
  assert.match(rule('pl-track-cell'), /height:var\(--pl-track-card-h\)/);
  assert.match(hover, /height:var\(--pl-track-card-h-expanded\)/);
  assert.match(/\.pl-track-ava\{display:flex;[^}]*\}/.exec(css)?.[0] || '', /opacity:0;transform:scale\(\.8\)/, '调整 26：默认状态不显示头像（透明）');
});

test('调整 25 ③：紧凑排布——缝令牌 2px；默认近直角、展示恢复圆角；名字超出省略号', () => {
  assert.match(tokens, /--pl-track-gap:2px/);
  assert.match(rule('pl-track-inner'), /padding:var\(--pl-track-gap\) 0 0/, '卡片与跑道的距离 = 缝');
  assert.match(rule('pl-track-cell'), /border-radius:2px/, '默认近直角');
  assert.match(hover, /border-radius:var\(--pl-radius-3\)/, '展示恢复圆角');
  assert.match(rule('pl-track-name'), /overflow:hidden;text-overflow:ellipsis;white-space:nowrap/, '名字省略号截断');
  assert.match(rule('pl-track-cell'), /;overflow:hidden;box-shadow/, '默认裁切，卡片内容不溢出进度条');
  /* 宽度、层级、倾斜与摆动保持 */
  assert.match(tokens, /--pl-track-cell-min:170px; --pl-track-cell-overlap:20px/);
  has(tsx, /zIndex: front \? layout\.topZ : box\.z/, '悬停置顶（离开动画期间保持）');
  has(hover, /transform:rotate\(0deg\)/, '展示状态摆正');
});

test('调整 25 ④：展开动画从 32 长到完整高度，高度/内边距/圆角同一时长令牌；内容随高度裁切；减少动态不过渡', () => {
  const t = rule('pl-track-cell').match(/transition:([^}]*)/)?.[1] || '';
  has(t, /height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度过渡走卡片专用时长 750ms');
  has(t, /padding var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '内边距同步过渡');
  has(t, /border-radius var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '圆角同步过渡');
  assert.match(hover, /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '调整 26：展示状态完整内边距');
  assert.match(rule('pl-track-cell'), /;overflow:hidden;box-shadow/, '内容随高度裁切（不闪现）');
  has(css, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,[^}]*\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态：高度切换不过渡、不播掀卡');
});

test('调整 25 ⑤/26：展示状态不出现数字序号，序号块只在左栏并与头像交叉淡入', () => {
  const tasksCss25Seq = () => rule('pl-track-seq-ava');
  has(cell, /className="pl-track-head">\s*<span className="pl-track-name"/, '展示状态名称前没有序号前缀（调整 26）');
  assert.match(tasksCss25Seq(), /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：序号块绝对定位钉在卡片 padding box 左上，左距让开 3px 色带与 1px 边框，视觉三距一致');
  assert.match(css, /\.pl-track-cell:hover \.pl-track-seq-ava,[^{]*\{opacity:0;transform:scale\(\.8\)\}/, '展示状态序号淡出');
});
