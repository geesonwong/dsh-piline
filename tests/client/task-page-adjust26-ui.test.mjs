/* 调整 26：纠正轮 14 的两处误读——默认状态 = 序号块 + 环节名（三边等距、标题小一号、不显示头像），展示状态不出现数字序号；
   掀卡动效（进入下沉放大带透视、离开盖回去、层级等动画结束再回落、参数全走令牌）；末行展开滚动到可见。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, here), 'utf8');
const tsx = read('src/client/features/tasks/NodeTrack.tsx');
const lib = read('src/client/lib/node-track.ts');
const css = read('src/client/styles/tasks.css');
const tokens = read('src/client/styles/tokens.css');
const rule = (name) => new RegExp('\\.' + name + '\\{([^}]*)\\}').exec(css)?.[1] || '';
const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(css)?.[1] || '';
const has = (s, re, what) => assert.ok(re.test(s), `缺少：${what}`);

test('调整 26 ① 默认状态内容：左边序号块 + 环节名；头像默认透明；展示状态名称前无数字序号；状态行/时间/耗时/说明仍只在展示状态', () => {
  has(tsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>\s*\{person\}\s*<\/div>/, '序号块在左栏');
  has(tsx, /className="pl-track-head">\s*<span className="pl-track-name" title=/, '名称前没有序号前缀');
  assert.equal(/pl-track-seq" /.test(tsx), false, '没有名称前的序号 span');
  has(tsx, /\{full \? \(\s*<div className="pl-track-sub">/, '状态行只在展示状态');
  has(tsx, /\{full && startedAt != null \? \(/, '耗时/开始时间只在展示状态');
  has(tsx, /\{full && promptText \? <div className="pl-track-desc"/, '说明只在展示状态');
  has(tsx, /<div className="pl-track-sub">[\s\S]*?className="pl-track-owner"[\s\S]*?pl-track-status/, '调整 40：小名字在第二行状态标签左侧，只在展示状态');
  assert.equal(/className="nm2"/.test(tsx), false, '旧的头像下方小名字已移除');
  has(/(?:^|\n)\.pl-track-ava\{([^}]*)\}/.exec(css)?.[1] || '', /opacity:0;transform:scale\(\.8\)/, '默认不显示头像');
  has(css, /\.pl-track-cell:hover \.pl-track-seq-ava,\.pl-track-cell:focus-within \.pl-track-seq-ava,\.pl-track-cell\.is-active \.pl-track-seq-ava\{opacity:0;transform:scale\(\.8\)\}/, '展示状态序号淡出');
  has(css, /\.pl-track-cell:hover \.pl-track-ava,\.pl-track-cell:focus-within \.pl-track-ava,\.pl-track-cell\.is-active \.pl-track-ava\{opacity:1;transform:scale\(1\)\}/, '展示状态头像淡入');
  has(rule('pl-track-cell'), /--pl-track-name-fs:var\(--pl-font-sm\);--pl-track-name-fw:400/, '调整 38：默认标题 sm/400');
  has(hover, /--pl-track-name-fs:var\(--pl-font-lg\);--pl-track-name-fw:700/, '展示标题恢复 lg/700');
  assert.equal(/transition:[^}]*font-size/.test(rule('pl-track-cell')), false, '字号分状态切换，不做 font-size 过渡');
});

test('调整 26 ② 序号块等距：绝对定位钉在卡片 padding box 左上；默认高度 = 上下内边距 ×2 + 序号块 + 边框 ×2', () => {
  const pad = Number(/--pl-track-pad-compact:(\d+)px/.exec(tokens)?.[1]);
  const seq = Number(/--pl-badge-h:(\d+)px/.exec(tokens)?.[1]);
  const h = Number(/--pl-track-card-h:(\d+)px/.exec(tokens)?.[1]);
  assert.ok(pad >= 5 && pad <= 6, `三边内边距 ${pad}px`);
  has(rule('pl-track-cell'), /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\);/, '调整 26：上/下/左 = --pl-track-pad-compact（序号块三距一致）');
  assert.equal(pad * 2 + seq + 2, h, `默认高度 ${h} = ${pad}×2 + 序号块 ${seq} + 边框 2`);
  /* 调整 26：序号块脱离左栏 flex 对齐，绝对定位钉在卡片 padding box 左上；上/左/下三距都 = 1px 边框 + pad-compact */
  has(rule('pl-track-seq-ava'), /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：序号块绝对定位在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  assert.equal(/position:relative/.test(rule('pl-track-left')), false, '左栏不再作绝对定位基准');
  has(rule('pl-track-cell'), /align-items:center/, '默认垂直居中');
});

test('调整 26 ③ 掀卡动效（27：两态摆正）：透视令牌、进入/离开两条 keyframes、层级等离开动画结束再回落、常量与令牌同值、减少动态不播', () => {
  has(rule('pl-track-cells'), /perspective:var\(--pl-track-perspective\)/, '父容器透视');
  has(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左');
  has(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示摆正并上浮');
  has(css, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '进入动画');
  has(css, /\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:pl-track-flip-back var\(--pl-track-flip-back-dur\) var\(--pl-track-flip-ease\) both\}/, '离开动画（约 2/3 时长）');
  has(css, /@keyframes pl-track-flip\{0%\{transform:rotate\(0deg\) translateY\(0\) scale\(1\)[^}]*\}var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(var\(--pl-track-tilt\)\) rotateY\(var\(--pl-track-flip-ry\)\) rotateX\(var\(--pl-track-flip-rx\)\) translateY\(calc\(var\(--pl-track-lift-y\) \* 0\.5\)\) scale\(var\(--pl-track-flip-scale\)\)[^}]*\}100%\{transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\) scale\(1\)[^}]*\}\}/, '调整 31：进入 keyframes 原位 → 中段倾斜上浮一半 → 摆正上浮到位');
  has(css, /@keyframes pl-track-flip\{[^@]*box-shadow:var\(--pl-track-card-shadow-rest\)\}[^@]*box-shadow:var\(--pl-track-card-shadow-hover\)/, '阴影由浅到深');
  has(css, /@keyframes pl-track-flip-back\{0%\{transform:rotate\(0deg\)[^@]*100%\{transform:rotate\(0deg\)/, '离开反向盖回去');
  for (const t of ['--pl-track-perspective', '--pl-track-flip-dur', '--pl-track-flip-back-dur', '--pl-track-flip-dip-at', '--pl-track-flip-dip', '--pl-track-flip-scale', '--pl-track-flip-rx', '--pl-track-flip-ease']) assert.match(tokens, new RegExp(t + ':'), `令牌 ${t}`);
  const dur = Number(/--pl-track-flip-dur:(\d+)ms/.exec(tokens)?.[1]), back = Number(/--pl-track-flip-back-dur:(\d+)ms/.exec(tokens)?.[1]);
  assert.equal(dur, 750, '调整 34：进入 750ms');
  assert.equal(back, 300, '调整 31/34：离开 300ms');
  const ms = Number(/TRACK_FLIP_BACK_MS = (\d+);/.exec(lib)?.[1]);
  assert.equal(ms, back, '组件里的离开时长常量与令牌同值');
  has(tsx, /setTimeout\(\(\) => \{ setLeavingId\(null\); leaveTimer\.current = null; \}, TRACK_FLIP_BACK_MS\)/, '层级等定时器（= 离开动画时长）结束才回落');
  has(tsx, /if \(leaveTimer\.current\) \{ clearTimeout\(leaveTimer\.current\); leaveTimer\.current = null; \}/, '重新进入先取消上一次定时器');
  has(tsx, /const front = full \|\| leavingId === c\.id;/, '离开动画期间保持最前');
  has(tsx, /zIndex: front \? layout\.topZ : box\.z/, '层级计算');
  has(tsx, /\(full \? ' is-active' : ''\) \+ \(front && !full \? ' is-leaving' : ''\)/, '两个状态类');
  has(tsx, /useEffect\(\(\) => \(\) => \{ if \(leaveTimer\.current\) clearTimeout\(leaveTimer\.current\); \}, \[\]\);/, '卸载清理定时器');
  has(css, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,[^}]*\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态：不播掀卡');
  assert.equal(/pl-track-swing/.test(css) || tokens.includes('--pl-track-swing'), false, '旧摆动动画已并入掀卡');
});

test('调整 26 ④ 末行展开：进入展示状态把该行滚到完整可见，行上留出展开增量作滚动边距，减少动态时直接跳', () => {
  has(tsx, /row\.scrollIntoView\(\{ block: 'nearest', behavior: reduce \? 'auto' : 'smooth' \}\)/, '滚动到可见');
  has(tsx, /const row = el\.closest\('\.pl-track'\);/, '取所在任务行');
  has(tsx, /window\.matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/, '减少动态判断');
  has(tsx, /const raf = requestAnimationFrame\(/, '在下一帧调用');
  has(tsx, /return \(\) => cancelAnimationFrame\(raf\);/, '取消待执行的滚动');
  has(rule('pl-track-cell'), /scroll-margin-bottom:calc\(var\(--pl-track-card-h-expanded\) - var\(--pl-track-card-h\) - var\(--pl-track-gap\) - var\(--pl-track-lift-y\)\)/, '滚动边距 = 展开增量 + 上浮量');
  assert.equal(/new ResizeObserver|addEventListener\('resize'/.test(tsx), false, '不新增尺寸监听实现');
  assert.equal(/\.pl-track\{[^}]*overflow:\s*(hidden|auto|clip)/.test(css) || /\.pl-track-cells\{[^}]*overflow:\s*(hidden|auto|clip)/.test(css), false, '跑道容器本身不裁切展示卡片');
});
