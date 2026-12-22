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

test('调整 10/16：头像左上角、左右上边距同令牌；人工节点渲染真人头像与名字；右栏只两行', () => {
  const base = rule('pl-track-cell');
  assert.match(base, /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\);/, '调整 26：默认状态上/下/左都 = --pl-track-pad-compact（序号块到上、下、左边框距离一致），右 8px'); assert.match(base, /align-items:center/, '调整 25：头像与环节名同一行垂直居中');
  assert.match(tasksCss, /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '调整 26：展示状态上/左同一个 10px 令牌（头像距左/上边框一致），底 8px');
  const left = rule('pl-track-left');
  assert.match(left, /align-items:center/, '头像在左栏内居中'); assert.ok(!/padding-left\s*:/.test(left), '左栏不追加左边距');
  assert.match(tasksCss, /\.pl-track-person\{[^}]*align-items:center/); assert.match(tasksCss, /\.pl-track-ava\{[^}]*width:var\(--pl-track-avatar\)/, '头像尺寸走令牌');
  assert.match(tokensCss, /--pl-track-avatar:40px/, '调整 40：头像放大到 40px，占满展示态左栏'); assert.match(tokensCss, /--pl-track-left-w:40px/, '调整 40：展示态左栏宽 40px');
  assert.match(nodeTrackTsx, /<Avatar agent=\{humanOwner\} size=\{40\} \/>/, '人工节点用 Avatar 渲染真人头像'); assert.match(nodeTrackTsx, /<Avatar agent=\{who\} size=\{40\} \/>/, '普通节点用 Avatar 渲染 Agent 头像（默认隐藏，展示状态 40px）');
  assert.match(nodeTrackTsx, /const nodeAssignee = String\(c\.node\.assigneeName \|\| ''\)\.trim\(\)/, '人工节点读节点行 assigneeName'); assert.match(nodeTrackTsx, /avatarSeed: c\.node\.assigneeAvatarSeed as string \| undefined/, '人工节点读节点行头像种子');
  assert.match(nodeTrackTsx, /avatarColor: c\.node\.assigneeAvatarColor as string \| undefined/, '人工节点读节点行头像颜色'); assert.ok(!nodeTrackTsx.includes('KindHumanIco'), '人工节点不再用占位图标');
  assert.ok(!nodeTrackTsx.includes('tasks.track.humanSelf'), '人工节点不再写「由你处理」'); assert.ok(!nodeTrackTsx.includes('assigneeSessionName') && !nodeTrackTsx.includes('assigneeRuntimeName'), '卡片右栏不拼接实例名');
  assert.ok(!nodeTrackTsx.includes('assigneeRole'), '卡片不引用角色');
});

test('调整 19 ③/26：默认状态左栏是序号块（20px，块内垂直居中），展示状态交叉淡入换成 Agent 头像；名称前没有序号前缀', () => {
  assert.match(nodeTrackTsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>\s*\{person\}\s*<\/div>/, '序号块与头像叠在左栏同一位置'); assert.ok(!/pl-track-head">\s*\{full \? <span className="pl-track-seq"/.test(nodeTrackTsx), '展示状态不出现数字序号');
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 26：序号块宽高 = --pl-badge-h');
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\)/, '调整 38：序号块绝对定位在卡片 padding box 左上，左距让开色带与边框'); assert.ok(!/position:relative/.test(rule('pl-track-left')), '调整 26：左栏不作绝对定位基准，仅保留 flex 占位');
  assert.match(seq, /opacity:1;transform:scale\(1\)/, '默认状态序号可见'); assert.match(tasksCss, /\.pl-track-cell.is-hot \.pl-track-seq-ava,\.pl-track-cell:focus-within \.pl-track-seq-ava,\.pl-track-cell\.is-active \.pl-track-seq-ava\{opacity:0;transform:scale\(\.8\)\}/, '展示状态序号淡出');
  const ava = rule('pl-track-ava');
  assert.match(ava, /opacity:0;transform:scale\(\.8\)/, '默认状态头像隐藏（默认不显示头像）'); assert.match(tasksCss, /\.pl-track-cell.is-hot \.pl-track-ava,\.pl-track-cell:focus-within \.pl-track-ava,\.pl-track-cell\.is-active \.pl-track-ava\{opacity:1;transform:scale\(1\)\}/, '展示状态头像淡入');
  assert.match(nodeTrackTsx, /<Avatar agent=\{who\} size=\{40\} \/>/, '调整 40：头像放大到 40px，展示态名字已移到右栏第二行'); assert.match(tasksCss, /\.pl-track-cell:not\(:hover\):not\(:focus-within\):not\(\.is-active\) \.pl-track-left\{flex-basis:var\(--pl-track-seq-size\)\}/, '默认状态左栏 = 序号块宽度');
  assert.ok(/\.pl-track-cell.is-hot \.pl-track-person\.no-session \.pl-track-ava,[^{]*\{opacity:\.55\}/.test(tasksCss), '未派生会话：头像半透明（提示仍走 title）'); assert.match(nodeTrackTsx, /'pl-track-person' \+ \(sid \? '' : ' no-session'\)/, '未派生会话仍带 no-session');
});

test('调整 20 ②/26（调整 34/36）：序号块——透明底、1px 边框与字色同取 label-primary、字号与优先级共用 --pl-badge-*；旧的 seq-bg/seq-fg 专用令牌不恢复', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /background:transparent/, '透明底（调整 34）'); assert.match(seq, /color:var\(--dsw-alias-label-primary\)/, '字色随主题取 label-primary');
  assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '调整 34/35：1px 边框，颜色 = 字色'); assert.match(seq, /font-size:var\(--pl-badge-fs\)/, '字号与优先级共用令牌');
  assert.match(seq, /border-radius:var\(--pl-badge-radius\)/, '圆角共用令牌');
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：绝对定位钉在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  assert.ok(!tokensCss.includes('--pl-track-seq-bg') && !tokensCss.includes('--pl-track-seq-fg'), '旧的专用令牌不恢复'); assert.match(tokensCss, /--pl-track-gap:2px/, '调整 25：缝令牌 2px');
});

test('调整 25 ⑤/26：展示状态不出现数字序号，序号块只在左栏并与头像交叉淡入', () => {
  const tasksCss25Seq = () => rule('pl-track-seq-ava');
  has(cell, /className="pl-track-head">\s*<span className="pl-track-name"/, '展示状态名称前没有序号前缀（调整 26）');
  assert.match(tasksCss25Seq(), /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：序号块绝对定位钉在卡片 padding box 左上，左距让开 3px 色带与 1px 边框，视觉三距一致');
  assert.match(tasksCss, /\.pl-track-cell.is-hot \.pl-track-seq-ava,[^{]*\{opacity:0;transform:scale\(\.8\)\}/, '展示状态序号淡出');
});

test('调整 16(d)：人工节点渲染真人头像与名字，非活跃只变浅不去色', () => {
  assert.match(nodeTrackTsx, /<span className="pl-track-person is-human">\s*<span className="pl-track-ava"><Avatar agent=\{humanOwner\} size=\{40\} \/><\/span>\s*<\/span>/, '人工节点不是按钮，左栏只放真人头像');
  assert.match(nodeTrackTsx, /<div className="pl-track-sub">[\s\S]*?className="pl-track-owner"[\s\S]*?pl-track-status/, '调整 40：真人名字也在第二行、状态标签左侧'); assert.match(nodeTrackTsx, /const nodeAssignee = String\(c\.node\.assigneeName \|\| ''\)\.trim\(\)/, '名字取 assigneeName');
  assert.match(nodeTrackTsx, /avatarSeed: c\.node\.assigneeAvatarSeed/, '头像种子取 assigneeAvatarSeed'); assert.match(nodeTrackTsx, /avatarColor: c\.node\.assigneeAvatarColor/, '头像颜色取 assigneeAvatarColor');
  assert.ok(!nodeTrackTsx.includes('KindHumanIco') && !nodeTrackTsx.includes('humanSelf'), '人工节点无占位图标与旧文案');
  const base = rule('pl-track-cell');
  assert.match(base, /background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint\),var\(--dsw-alias-bg-layer-1\)\)/, '调整 19：非活跃底色是自身状态色的浅底，不冲灰'); assert.match(base, /color:var\(--dsw-alias-label-secondary\)/, '非活跃名字/说明用次级文字色');
  assert.match(rule('pl-track-status'), /color:var\(--pl-track-tone\)/, '状态标签文字用状态色'); assert.match(rule('pl-track-dot'), /background:var\(--pl-track-tone\)/, '状态点用状态色');
  assert.match(tasksCss, /\.pl-track-cell::before\{[^}]*background:var\(--pl-track-tone\)/, '色带用完整状态色'); assert.ok(!/color-mix\(in srgb,var\(--pl-track-tone\) 30%/.test(tasksCss), '色带不再淡化到 30%');
});

test('调整 21 B4/26（调整 34/36）：序号块透明底、1px 边框、字色随主题，字号加粗走令牌；减少动态下说明与切换都不过渡', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /background:transparent/, '调整 34：透明底'); assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '调整 34/35：1px 边框 = 字色');
  assert.match(seq, /font-size:var\(--pl-badge-fs\);font-weight:700/, '加粗，字号走共用令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态下不过渡、不播掀卡动效');
});
// ================= 调整 22 =================

test('调整 22 ③/26（调整 34/36）：序号块 = 透明底、1px 边框与字色同取 label-primary（不用专用令牌）', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '1px 边框，颜色 = 字色'); assert.match(seq, /background:transparent/, '透明底');
  assert.match(seq, /color:var\(--dsw-alias-label-primary\)/, '随主题取 label-primary'); assert.ok(!tokensCss.includes('--pl-track-seq-bg') && !tokensCss.includes('--pl-track-seq-fg'), '专用令牌不恢复');
});

test('调整 26 ② 序号块等距：绝对定位钉在卡片 padding box 左上；默认高度 = 上下内边距 ×2 + 序号块 + 边框 ×2', () => {
  const pad = Number(/--pl-track-pad-compact:(\d+)px/.exec(tokensCss)?.[1]);
  const seq = Number(/--pl-badge-h:(\d+)px/.exec(tokensCss)?.[1]);
  const h = Number(/--pl-track-card-h:(\d+)px/.exec(tokensCss)?.[1]);
  assert.ok(pad >= 5 && pad <= 6, `三边内边距 ${pad}px`); has(rule('pl-track-cell'), /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\);/, '调整 26：上/下/左 = --pl-track-pad-compact（序号块三距一致）');
  assert.equal(pad * 2 + seq + 2, h, `默认高度 ${h} = ${pad}×2 + 序号块 ${seq} + 边框 2`);
  has(rule('pl-track-seq-ava'), /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：序号块绝对定位在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  assert.equal(/position:relative/.test(rule('pl-track-left')), false, '左栏不再作绝对定位基准'); has(rule('pl-track-cell'), /align-items:center/, '默认垂直居中');
});

test('轮 26/38 ②③：默认态序号块绝对定位钉在卡片 padding box（左距让开色带与边框）；展示态左内边距 = 上内边距、左栏回内容高度且靠左上', () => {
  const base = rule('pl-track-cell');
  assert.match(base, /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\)/, '默认态上/下/左同一个令牌'); assert.match(base, /height:var\(--pl-track-card-h\)/, '默认高度 32px');
  assert.match(tasksCss, /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '展示态左 = 上 = --pl-track-pad');
  assert.match(tasksCss, /\.pl-track-cell.is-hot \.pl-track-left,\.pl-track-cell:focus-within \.pl-track-left,\.pl-track-cell\.is-active \.pl-track-left\{justify-content:flex-start;height:auto;align-self:flex-start\}/, '展示态左栏按内容高度排、靠左上');
  assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '展开高度 117px（首行 43px + 第三行 + 两行说明）');
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '序号块绝对定位钉在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  const left = rule('pl-track-left');
  assert.ok(!/position:relative/.test(left), '左栏去掉 position:relative，不再作绝对定位基准'); assert.match(left, /flex:0 0 var\(--pl-track-left-w\)/, '左栏保留 flex-basis 占位，标题仍从它右边开始');
  assert.match(tasksCss, /\.pl-track-cell:not\(:hover\):not\(:focus-within\):not\(\.is-active\) \.pl-track-left\{flex-basis:var\(--pl-track-seq-size\)\}/, '默认态左栏占位 20px');
});
// ================= 调整 37 (b)(c) =================

test('调整 37 (b)：任务编号 .pl-id 透明底 + 边框，尺寸/字号/圆角/边框全部走 --pl-badge-* 令牌', () => {
  const id = /\.pl-root \.pl-id,\.pl-overlay-host \.pl-id\{([^}]*)\}/.exec(primitivesCss)?.[1];
  assert.ok(id, '.pl-id 规则存在'); assert.match(id, /background:transparent/, '透明底');
  assert.match(id, /border:var\(--pl-badge-border\) solid currentColor/, '1px 边框，颜色 = 字色'); assert.match(id, /color:var\(--dsw-alias-label-primary\)/, '字色随主题取 label-primary');
  assert.match(id, /height:var\(--pl-badge-h\)/, '高度走共用令牌'); assert.match(id, /font-size:var\(--pl-badge-fs\)/, '字号走共用令牌');
  assert.match(id, /border-radius:var\(--pl-badge-radius\)/, '圆角走共用令牌'); assert.match(id, /padding:0 var\(--pl-badge-pad-x\)/, '左右内边距走共用令牌');
  assert.match(tasksCss, /\.pl-pipe-id\{[^}]*height:var\(--pl-badge-h\)/, '流水线编号高度同令牌');
});

test('调整 37/38 (c)：序号块绝对定位钉在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌；左栏不再作定位基准', () => {
  const seq = rule('pl-track-seq-ava');
  const left = rule('pl-track-left');
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\)/, '调整 38：序号块相对卡片 padding box 左上定位，左距计入色带与边框'); assert.match(seq, /width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 26：宽高 = 20px 徽标令牌');
  assert.ok(!/top:50%|translate:0 -50%|height:100%/.test(seq), '不再用 50% 居中或撑满左栏高度'); assert.ok(!/position:relative/.test(left), '调整 26：左栏不再作为绝对定位基准');
  assert.match(left, /flex:0 0 var\(--pl-track-left-w\)/, '调整 26：保留左栏占位'); assert.match(tasksCss, /\.pl-track-cell:not\(:hover\):not\(:focus-within\):not\(\.is-active\) \.pl-track-left\{flex-basis:var\(--pl-track-seq-size\)\}/, '调整 26：默认态左栏占位 = 序号块宽度');
});
