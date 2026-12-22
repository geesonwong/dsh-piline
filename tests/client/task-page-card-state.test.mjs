// 任务页 · 卡片状态、动效与令牌（调整 14 / 21 / 22 / 26①②③ / 最终 c / 轮 26②③ / 37 b,c）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  read, readSrcTsTree, tasksCss, tokensCss, primitivesCss, dict, rule, hoverRule, has, num,
} from './helpers/task-page-fixture.mjs';
import { trackTiltDeg, trackCardLayout, TRACK_TILT_RISE } from '../../lib/client/lib/node-track.js';
const nodeTrackTsx = read('src/client/features/tasks/NodeTrack.tsx');
const runnerHook = read('src/client/features/tasks/useTrackRunner.ts');
const store = read('src/client/store/piline-store.tsx');
const nodeTrackLib = read('src/client/lib/node-track.ts');
const decisionTsx = read('src/client/features/gate/DecisionPanel.tsx');
const statusTs = read('src/shared/status.ts');
const hover = hoverRule();
const theme = (name) => new RegExp(`\\[data-pl-theme="${name}"\\]\\{([^}]*)\\}`).exec(tokensCss)?.[1] || '';
const cardCss = tasksCss.slice(tasksCss.indexOf('.pl-track-cell{'), tasksCss.indexOf('.pl-track-runway{'));
const hoverOn = /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
// ================= 调整 14 =================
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
test('调整 16(c)/19：倾斜角由卡片宽度纯函数算出，左右两端高低差恒为 5px', () => {
  const d200 = trackTiltDeg(200), d400 = trackTiltDeg(400);
  assert.ok(Math.abs(d200 - 1.4321) < 0.001, `200px 约 1.43°，实际 ${d200}`); assert.ok(Math.abs(d400 - 0.7162) < 0.001, `400px 约 0.72°，实际 ${d400}`);
  const layout = trackCardLayout(900, 4, 200);
  for (const box of layout.boxes) {
    assert.equal(typeof box.tiltDeg, 'number', '每张卡输出 tiltDeg'); assert.ok(Math.abs(box.width * Math.tan(box.tiltDeg * Math.PI / 180) - TRACK_TILT_RISE) < 1e-9, `${box.width}px 卡高低差恒为 5`);
  }
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/); assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点');
  assert.match(hoverOn, /transform:rotate\(0deg\)/, '调整 26：展示状态摆正'); assert.match(tasksCss, /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*transform:rotate\(0deg\)/, '调整 26：悬停/聚焦/激活摆正');
  assert.match(rule('pl-track-cell'), /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '调整 29：减少动态下卡片与徽标不过渡、不播动效');
  assert.ok(!tokensCss.includes('--pl-track-tilt:5deg'), '旧固定 5deg 令牌已删除');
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
test('调整 16(e)：仓库源码不再出现 assigneeRole / assigneeSessionStatus；运行时仍带会话 id 必要状态；会话 closed 显示已关闭', () => {
  const source = readSrcTsTree();
  assert.ok(!source.includes('assigneeRole'), 'src 不再出现 assigneeRole'); assert.ok(source.includes('assigneeSessionName') && source.includes('assigneeRuntimeName') && source.includes('assigneeSessionStatus'), '会话显示名、实例名、会话状态三个投影字段保留');
  const repo = read('src/host/repo/execution-repo.ts');
  assert.ok(repo.includes('n.prompt'), 'nodes.prompt 投影保留：决策弹框仍读它做验收兜底与核对行'); assert.match(statusTs, /closed: 'session\.status\.closed'/, 'closed 使用新键');
  assert.equal(statusTs.includes("closed: 'agents.tree.st.completed'"), false, 'closed 不复用完成键'); assert.equal(dict.zh['session.status.closed'], '已关闭');
  assert.equal(dict.en['session.status.closed'], 'Closed'); assert.equal(dict.zh['tasks.track.started'], '{t} 开始');
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'totals 与实测键数不符'); assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'totals 与实测键数不符');
});
test('调整 16/20：悬停追加耗时与开始时间（复合单位、友好时间），字典总数与历史键同步', () => {
  assert.match(nodeTrackTsx, /className="pl-track-extra">\s*\{durText[^\n]*\n\s*<span className="pl-track-tag">\{startedText\}<\/span>/, '调整 20：追加行先耗时、后开始时间');
  assert.match(nodeTrackTsx, /const startedText = startedAt != null \? tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : ''/, '调整 20/22：开始时间走友好时间，没有开始时间就没有文案'); assert.match(nodeTrackTsx, /const durText = durationText\(dur\);/, '调整 20：复合单位耗时');
  assert.equal(nodeTrackTsx.includes('ELAPSED_LABEL'), false, '旧的「已用/耗时」单单位词表删除'); assert.match(rule('pl-track-extra'), /flex:0 0 100%;display:flex;align-items:center;[^}]*line-height:17px/, '调整 29：追加行是文档流第三行，行高 17px（不再用 max-height 收起）');
  assert.ok(!/max-height/.test(rule('pl-track-extra')), '不再用 max-height 收起');
  for (const gone of ['tasks.track.humanSelf', 'tasks.track.sessionStatus', 'tasks.track.lastActive']) {
    assert.equal(dict.zh[gone], undefined); assert.equal(dict.en[gone], undefined);
  }
  assert.equal(tokensCss.includes('--pl-track-card-h-expanded:117px'), true, '调整 38：展开高度 117px'); assert.equal(tokensCss.includes('--pl-track-card-shadow:0 4px 14px'), false, '旧悬停阴影令牌删除');
});
// ================= 调整 21 =================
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
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length); assert.equal(dict.meta.totals.en, Object.keys(dict.en).length);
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
test('调整 21 B4/26（调整 34/36）：序号块透明底、1px 边框、字色随主题，字号加粗走令牌；减少动态下说明与切换都不过渡', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /background:transparent/, '调整 34：透明底'); assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '调整 34/35：1px 边框 = 字色');
  assert.match(seq, /font-size:var\(--pl-badge-fs\);font-weight:700/, '加粗，字号走共用令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态下不过渡、不播掀卡动效');
});
// ================= 调整 22 =================
test('调整 22 ①：耗时是否完成只看显示状态；全仓不再直接比节点的原始状态词 completed', () => {
  assert.match(nodeTrackTsx, /trackNodeTiming\(c\.node as \{[^\n]*\}, now\)/, '时间量交给纯函数'); assert.ok(!/c\.node\.status \|\| ''\) === 'completed'/.test(nodeTrackTsx), '不再比原始状态词 completed');
  assert.match(nodeTrackTsx, /return tr\('tasks\.track\.duration', \{ d: text \}\);/, '耗时带前缀'); assert.deepEqual([dict.zh['tasks.track.duration'], dict.en['tasks.track.duration']], ['耗时 {d}', 'Duration {d}']);
  assert.match(decisionTsx, /const open = \(t: UiRow\) => !t\?\.archivedAt && !isClosedTaskStatus\(taskStatusOf\(t\)\)/, '待决策卡片：已完成任务不再出卡（旧 UI 名 done 经 taskStatusOf 归一）'); assert.ok(!/t\?\.status !== 'completed'/.test(decisionTsx), '不再直接比任务视图的 completed');
});
test('调整 22 ②：跑道底边与卡片上沿重合（距离 0）', () => {
  const rw = rule('pl-track-runway');
  const top = Number(/top:(-?\d+)px/.exec(rw)?.[1]), h = Number(/height:(\d+)px/.exec(rw)?.[1]);
  assert.equal(top + h, 0, `跑道 top ${top}px + 高 ${h}px = 0，底边贴卡片上沿`); assert.equal(top, -5);
});
test('调整 22 ③/26（调整 34/36）：序号块 = 透明底、1px 边框与字色同取 label-primary（不用专用令牌）', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '1px 边框，颜色 = 字色'); assert.match(seq, /background:transparent/, '透明底');
  assert.match(seq, /color:var\(--dsw-alias-label-primary\)/, '随主题取 label-primary'); assert.ok(!tokensCss.includes('--pl-track-seq-bg') && !tokensCss.includes('--pl-track-seq-fg'), '专用令牌不恢复');
});
test('调整 22 ④：没有开始时间 → 第三行整行不渲染，「未开始」键已删', () => {
  assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '展示状态且有开始时间才渲染第三行（调整 25）'); assert.match(nodeTrackTsx, /const startedText = startedAt != null \? tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : ''/, '没有「未开始」文案');
  assert.equal(dict.zh['tasks.track.notStarted'], undefined); assert.equal(dict.en['tasks.track.notStarted'], undefined);
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
});
test('调整 22 ⑤：说明行距 12 → 14px，展开高度随之 105 → 109px', () => {
  assert.match(rule('pl-track-desc'), /line-height:var\(--pl-track-desc-lh\)/, '调整 29：行高走令牌'); assert.match(tokensCss, /--pl-track-desc-lh:1\.5/, '调整 29：说明行高 1.5');
  assert.match(rule('pl-track-desc'), /font-size:var\(--pl-font-sm\)/, '调整 29：字号 sm（11.5px）'); assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '调整 38：展开高度 117px');
});
test('调整 22 ⑥/27：切换动效 = 掀卡——两态摆正、原点在左；展示状态摆正并播 pl-track-flip（下沉放大 + rotateX），离开播 pl-track-flip-back；参数走令牌', () => {
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点，无下沉量'); assert.ok(!/--pl-track-lift\s*:/.test(rule('pl-track-cell')), '无整体下沉量');
  assert.match(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮');
  assert.match(tasksCss, /@keyframes pl-track-flip\{0%\{transform:rotate\(0deg\) translateY\(0\) scale\(1\)[^}]*\}var\(--pl-track-flip-dip-at,45%\)\{[^}]*translateY\(calc\(var\(--pl-track-lift-y\) \* 0\.5\)\) scale\(var\(--pl-track-flip-scale\)\)[^}]*\}100%\{transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\) scale\(1\)[^}]*\}\}/, '调整 31：进入 keyframes——原位 → 中段倾斜并上浮一半 → 摆正上浮到位');
  assert.match(tasksCss, /@keyframes pl-track-flip-back\{/, '离开有盖回去的动画');
  for (const t of ['--pl-track-flip-dur', '--pl-track-flip-back-dur', '--pl-track-flip-dip', '--pl-track-flip-scale', '--pl-track-flip-rx', '--pl-track-flip-ease', '--pl-track-perspective']) assert.ok(tokensCss.includes(t), `令牌 ${t}`);
  assert.ok(!/pl-track-swing/.test(tasksCss) && !tokensCss.includes('--pl-track-swing-dur'), '旧的摆动动画已并入掀卡');
});
// ================= 调整 26 =================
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
test('调整 26 ② 序号块等距：绝对定位钉在卡片 padding box 左上；默认高度 = 上下内边距 ×2 + 序号块 + 边框 ×2', () => {
  const pad = Number(/--pl-track-pad-compact:(\d+)px/.exec(tokensCss)?.[1]);
  const seq = Number(/--pl-badge-h:(\d+)px/.exec(tokensCss)?.[1]);
  const h = Number(/--pl-track-card-h:(\d+)px/.exec(tokensCss)?.[1]);
  assert.ok(pad >= 5 && pad <= 6, `三边内边距 ${pad}px`); has(rule('pl-track-cell'), /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\);/, '调整 26：上/下/左 = --pl-track-pad-compact（序号块三距一致）');
  assert.equal(pad * 2 + seq + 2, h, `默认高度 ${h} = ${pad}×2 + 序号块 ${seq} + 边框 2`);
  has(rule('pl-track-seq-ava'), /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：序号块绝对定位在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  assert.equal(/position:relative/.test(rule('pl-track-left')), false, '左栏不再作绝对定位基准'); has(rule('pl-track-cell'), /align-items:center/, '默认垂直居中');
});
test('调整 26 ③ 掀卡动效（27：两态摆正）：透视令牌、进入/离开两条 keyframes、层级等离开动画结束再回落、常量与令牌同值、减少动态不播', () => {
  has(rule('pl-track-cells'), /perspective:var\(--pl-track-perspective\)/, '父容器透视'); has(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左');
  has(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示摆正并上浮'); has(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '进入动画');
  has(tasksCss, /\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:pl-track-flip-back var\(--pl-track-flip-back-dur\) var\(--pl-track-flip-ease\) both\}/, '离开动画（约 2/3 时长）');
  has(tasksCss, /@keyframes pl-track-flip\{0%\{transform:rotate\(0deg\) translateY\(0\) scale\(1\)[^}]*\}var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(var\(--pl-track-tilt\)\) rotateY\(var\(--pl-track-flip-ry\)\) rotateX\(var\(--pl-track-flip-rx\)\) translateY\(calc\(var\(--pl-track-lift-y\) \* 0\.5\)\) scale\(var\(--pl-track-flip-scale\)\)[^}]*\}100%\{transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\) scale\(1\)[^}]*\}\}/, '调整 31：进入 keyframes 原位 → 中段倾斜上浮一半 → 摆正上浮到位');
  has(tasksCss, /@keyframes pl-track-flip\{[^@]*box-shadow:var\(--pl-track-card-shadow-rest\)\}[^@]*box-shadow:var\(--pl-track-card-shadow-hover\)/, '阴影由浅到深'); has(tasksCss, /@keyframes pl-track-flip-back\{0%\{transform:rotate\(0deg\)[^@]*100%\{transform:rotate\(0deg\)/, '离开反向盖回去');
  for (const t of ['--pl-track-perspective', '--pl-track-flip-dur', '--pl-track-flip-back-dur', '--pl-track-flip-dip-at', '--pl-track-flip-dip', '--pl-track-flip-scale', '--pl-track-flip-rx', '--pl-track-flip-ease']) assert.match(tokensCss, new RegExp(t + ':'), `令牌 ${t}`);
  const dur = Number(/--pl-track-flip-dur:(\d+)ms/.exec(tokensCss)?.[1]), back = Number(/--pl-track-flip-back-dur:(\d+)ms/.exec(tokensCss)?.[1]);
  assert.equal(dur, 750, '调整 34：进入 750ms'); assert.equal(back, 300, '调整 31/34：离开 300ms');
  const ms = Number(/TRACK_FLIP_BACK_MS = (\d+);/.exec(nodeTrackLib)?.[1]);
  assert.equal(ms, back, 'node-track.ts 的 fallback 离开时长与令牌同值'); has(runnerHook, /'--pl-track-flip-back-dur'/, '运行时从 CSS 令牌读取离开时长');
  has(nodeTrackTsx, /setTimeout\(\(\) => \{ setLeavingId\(null\); leaveTimer\.current = null; \}, viewport\.flipBackMs\)/, '层级等定时器（= 令牌离开动画时长）结束才回落'); has(nodeTrackTsx, /if \(leaveTimer\.current\) \{ clearTimeout\(leaveTimer\.current\); leaveTimer\.current = null; \}/, '重新进入先取消上一次定时器');
  has(nodeTrackTsx, /const front = full \|\| leavingId === c\.id;/, '离开动画期间保持最前'); has(nodeTrackTsx, /zIndex: front \? layout\.topZ : box\.z/, '层级计算');
  has(nodeTrackTsx, /\(full \? ' is-active' : ''\) \+ \(front && !full \? ' is-leaving' : ''\)/, '两个状态类'); has(nodeTrackTsx, /useEffect\(\(\) => \(\) => \{ if \(leaveTimer\.current\) clearTimeout\(leaveTimer\.current\); \}, \[\]\);/, '卸载清理定时器');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,[^}]*\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态：不播掀卡');
  assert.equal(/pl-track-swing/.test(tasksCss) || tokensCss.includes('--pl-track-swing'), false, '旧摆动动画已并入掀卡');
});
// ================= 最终 (c) =================
test('最终 (c)：卡片两个静止态都摆正；掀卡进入 / 离开两条 keyframes 的起终点都是 rotate(0deg)，倾斜只在中途', () => {
  const base = rule('pl-track-cell');
  has(base, /transform:rotate\(0deg\)/, '默认摆正'); has(base, /transform-origin:0 50%/, '原点在左侧中点');
  has(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮');
  for (const name of ['pl-track-flip', 'pl-track-flip-back']) {
    const kf = new RegExp('@keyframes ' + name + '\\{([\\s\\S]*?)\\}\\}').exec(tasksCss)?.[1] || '';
    assert.ok(kf, `缺少 @keyframes ${name}`); has(kf, /^0%\{transform:rotate\(0deg\)/, `${name} 起点摆正`);
    has(kf, /100%\{transform:rotate\(0deg\)/, `${name} 终点摆正`);
  }
  const flip = /@keyframes pl-track-flip\{([\s\S]*?)\}\}/.exec(tasksCss)?.[1] || '';
  has(flip, /var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(var\(--pl-track-tilt\)\)/, '进入中段带倾斜');
  const back = /@keyframes pl-track-flip-back\{([\s\S]*?)\}\}/.exec(tasksCss)?.[1] || '';
  has(back, /var\(--pl-track-flip-dip-at,45%\)\{transform:rotate\(calc\(var\(--pl-track-tilt\) \* -1\)\)/, '离开中段反向倾斜'); has(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\)/, '进入动画挂在 .is-active');
  has(tasksCss, /\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:pl-track-flip-back var\(--pl-track-flip-back-dur\)/, '离开动画挂在 .is-leaving');
});
// ================= 轮 26 ②③ =================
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

test('T022 M4 反向断言：tasks.css 无 .pl-track-cell:hover 直连，展示态走 .is-hot', () => {
  const css = read('src/client/styles/tasks.css');
  assert.equal((css.match(/\.pl-track-cell:hover/g) || []).length, 0, '不得再出现 .pl-track-cell:hover');
  assert.ok(css.includes('.pl-track-cell.is-hot'), '展示态选择器为 .is-hot');
});
