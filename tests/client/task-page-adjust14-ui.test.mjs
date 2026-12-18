// v0.5 调整 16（取代调整 14 的样张 C 定版）：环节卡片两行定版、固定高低差 10px、只变浅不去色、人工节点真人头像。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { trackTiltDeg, trackCardLayout, TRACK_TILT_RISE } from '../../lib/client/lib/node-track.js';

const here = new URL('../..', import.meta.url).pathname;
const nodeTrackTsx = readFileSync(`${here}src/client/features/tasks/NodeTrack.tsx`, 'utf8');
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const tokensCss = readFileSync(`${here}src/client/styles/tokens.css`, 'utf8');
const statusTs = readFileSync(`${here}src/shared/status.ts`, 'utf8');
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

const cardCss = tasksCss.slice(tasksCss.indexOf('.pl-track-cell{'), tasksCss.indexOf('.pl-track-runway{'));
const rule = (name) => {
  const m = new RegExp(`\\.${name}\\{([^}]*)\\}`).exec(tasksCss);
  assert.ok(m, `.${name} rule exists`);
  return m[1];
};

test('调整 16(a)：卡片样式无 opacity、无 grayscale；两套主题各有默认/悬停阴影令牌', () => {
  assert.ok(cardCss.length > 0, 'card CSS block found');
  const cardCssNoSwitch = cardCss.replace(/\.pl-track-ava\{[^}]*\}/g, '').replace(/\.pl-track-seq-ava\{[^}]*\}/g, '').replace(/\.pl-track-cell:hover \.pl-track-(?:person\.no-session )?\w+[\s\S]*?\{[^}]*\}/g, '');
  assert.ok(!/\bopacity\s*:/.test(cardCssNoSwitch), '卡片本体样式不得出现 opacity（调整 19 的序号/头像切换除外）');
  assert.ok(!/grayscale/.test(cardCss), '卡片样式不得出现 grayscale');
  assert.ok(!nodeTrackTsx.includes('pl-track-ava.dim') && !nodeTrackTsx.includes("' dim'"), '头像不再置灰');
  const light = /\[data-pl-theme="light"\]\{([^}]*)\}/.exec(tokensCss)?.[1] || '';
  const dark = /\[data-pl-theme="dark"\]\{([^}]*)\}/.exec(tokensCss)?.[1] || '';
  for (const block of [light, dark]) {
    assert.match(block, /--pl-track-card-shadow-rest:0 1px 2px/, '默认轻阴影令牌按主题定义');
    assert.match(block, /--pl-track-card-shadow-hover:0 12px 28px/, '调整 31：悬停更明显阴影令牌按主题定义');
  }
  assert.match(rule('pl-track-cell'), /box-shadow:var\(--pl-track-card-shadow-rest\)/);
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*box-shadow:var\(--pl-track-card-shadow-hover\)/, '悬停阴影更明显');
});

test('调整 16(b)/25：第一行在默认与展示状态下 DOM 相同（展示态多一个序号前缀）；第二行只在展示状态进 DOM；悬停不改首行内部布局', () => {
  const headStart = nodeTrackTsx.indexOf('<div className="pl-track-head">');
  const extraStart = nodeTrackTsx.indexOf('<div className="pl-track-extra">');
  assert.ok(headStart > 0 && extraStart > headStart);
  const firstTwo = nodeTrackTsx.slice(headStart, extraStart);
  assert.ok(!/activeId|hoveredId|focusedId|is-active|is-live/.test(firstTwo), '前两行不依赖悬停变量，只依赖 full（调整 25）');
  assert.match(nodeTrackTsx, /<div className="pl-track-left">\s*<span className="pl-track-seq-ava" aria-hidden="true">\{c\.seq\}<\/span>\s*\{person\}\s*<\/div>/, '调整 26：序号块在左栏，与头像叠在同一位置交叉淡入');
  assert.ok(!/pl-track-head">\s*\{full \? <span className="pl-track-seq"/.test(nodeTrackTsx), '调整 26：展示状态名称前没有序号前缀');
  assert.match(firstTwo, /pl-track-sub[\s\S]*?pl-track-status[\s\S]*?pl-track-dot[\s\S]*?pl-track-status-txt[\s\S]*?\{statusWord\}[\s\S]*?pl-track-last[\s\S]*?<TimeCell/, '第二行：状态标签+结束时间');
  assert.ok(!/pl-track-role|pl-track-sess|pl-track-desc|pl-track-pill/.test(firstTwo), '角色/会话标记/说明/药丸不得出现在前两行');
  assert.ok(!/\.pl-track-cell(:hover|:focus-within|\.is-active)[^{]*\{[^}]*padding-right/.test(tasksCss), '悬停不得改变 padding-right 挤压前两行');
  assert.ok(!/\.pl-track-cell(:hover|:focus-within|\.is-active)[^{]*\{[^}]*(height:var\(--pl-track-card-h-expanded\)[^}]*)?line-height/.test(tasksCss), '悬停不得改变行高');
  assert.ok(!/\.pl-track-cell:hover \.pl-track-(head|sub|name|status|last)/.test(tasksCss), '悬停不得改前两行内部布局');
  assert.match(rule('pl-track-head'), /height:24px/, '调整 21：标题行高 24px');
  assert.match(rule('pl-track-sub'), /height:17px/);
  assert.ok(!nodeTrackTsx.includes('tasks.track.lastActive'), '最后活跃时间不再带前缀');
});

test('调整 16(c)/19：倾斜角由卡片宽度纯函数算出，左右两端高低差恒为 5px', () => {
  const d200 = trackTiltDeg(200), d400 = trackTiltDeg(400);
  const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.ok(Math.abs(d200 - 1.4321) < 0.001, `200px 约 1.43°，实际 ${d200}`);
  assert.ok(Math.abs(d400 - 0.7162) < 0.001, `400px 约 0.72°，实际 ${d400}`);
  const layout = trackCardLayout(900, 4, 200);
  for (const box of layout.boxes) {
    assert.equal(typeof box.tiltDeg, 'number', '每张卡输出 tiltDeg');
    assert.ok(Math.abs(box.width * Math.tan(box.tiltDeg * Math.PI / 180) - TRACK_TILT_RISE) < 1e-9, `${box.width}px 卡高低差恒为 5`);
  }
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/);
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点');
  assert.match(hover, /transform:rotate\(0deg\)/, '调整 26：展示状态摆正');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*transform:rotate\(0deg\)/, '调整 26：悬停/聚焦/激活摆正');
  assert.match(rule('pl-track-cell'), /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '调整 29：减少动态下卡片与徽标不过渡、不播动效');
  assert.ok(!tokensCss.includes('--pl-track-tilt:5deg'), '旧固定 5deg 令牌已删除');
});

test('调整 16(d)：人工节点渲染真人头像与名字，非活跃只变浅不去色', () => {
  assert.match(nodeTrackTsx, /<span className="pl-track-person is-human">\s*<span className="pl-track-ava"><Avatar agent=\{humanOwner\} size=\{40\} \/><\/span>\s*<\/span>/, '人工节点不是按钮，左栏只放真人头像');
  assert.match(nodeTrackTsx, /<div className="pl-track-sub">[\s\S]*?className="pl-track-owner"[\s\S]*?pl-track-status/, '调整 40：真人名字也在第二行、状态标签左侧');
  assert.match(nodeTrackTsx, /const nodeAssignee = String\(c\.node\.assigneeName \|\| ''\)\.trim\(\)/, '名字取 assigneeName');
  assert.match(nodeTrackTsx, /avatarSeed: c\.node\.assigneeAvatarSeed/, '头像种子取 assigneeAvatarSeed');
  assert.match(nodeTrackTsx, /avatarColor: c\.node\.assigneeAvatarColor/, '头像颜色取 assigneeAvatarColor');
  assert.ok(!nodeTrackTsx.includes('KindHumanIco') && !nodeTrackTsx.includes('humanSelf'), '人工节点无占位图标与旧文案');
  const base = rule('pl-track-cell');
  assert.match(base, /background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint\),var\(--dsw-alias-bg-layer-1\)\)/, '调整 19：非活跃底色是自身状态色的浅底，不冲灰');
  assert.match(base, /color:var\(--dsw-alias-label-secondary\)/, '非活跃名字/说明用次级文字色');
  assert.match(rule('pl-track-status'), /color:var\(--pl-track-tone\)/, '状态标签文字用状态色');
  assert.match(rule('pl-track-dot'), /background:var\(--pl-track-tone\)/, '状态点用状态色');
  assert.match(tasksCss, /\.pl-track-cell::before\{[^}]*background:var\(--pl-track-tone\)/, '色带用完整状态色');
  assert.ok(!/color-mix\(in srgb,var\(--pl-track-tone\) 30%/.test(tasksCss), '色带不再淡化到 30%');
});

test('调整 16(e)：仓库源码不再出现 assigneeRole / assigneeSessionStatus；运行时仍带会话 id 必要状态；会话 closed 显示已关闭', () => {
  const files = [];
  const walk = (dir) => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${ent.name}`;
      if (ent.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(ent.name)) files.push(p);
    }
  };
  walk(`${here}src`);
  const source = files.map(p => readFileSync(p, 'utf8')).join('\n');
  assert.ok(!source.includes('assigneeRole'), 'src 不再出现 assigneeRole');
  assert.ok(source.includes('assigneeSessionName') && source.includes('assigneeRuntimeName') && source.includes('assigneeSessionStatus'), '会话显示名、实例名、会话状态三个投影字段保留');
  const repo = readFileSync(`${here}src/host/repo/execution-repo.ts`, 'utf8');
  assert.ok(repo.includes('n.prompt'), 'nodes.prompt 投影保留：决策弹框仍读它做验收兜底与核对行');
  assert.match(statusTs, /closed: 'session\.status\.closed'/, 'closed 使用新键');
  assert.equal(statusTs.includes("closed: 'agents.tree.st.completed'"), false, 'closed 不复用完成键');
  assert.equal(dict.zh['session.status.closed'], '已关闭');
  assert.equal(dict.en['session.status.closed'], 'Closed');
  assert.equal(dict.zh['tasks.track.started'], '{t} 开始');
  assert.equal(dict.meta.totals.zh, 1007);
  assert.equal(dict.meta.totals.en, 1007);
});

test('调整 16/20：悬停追加耗时与开始时间（复合单位、友好时间），字典总数与历史键同步', () => {
  assert.match(nodeTrackTsx, /className="pl-track-extra">\s*\{durText[^\n]*\n\s*<span className="pl-track-tag">\{startedText\}<\/span>/, '调整 20：追加行先耗时、后开始时间');
  assert.match(nodeTrackTsx, /const startedText = startedAt != null \? tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : ''/, '调整 20/22：开始时间走友好时间，没有开始时间就没有文案');
  assert.match(nodeTrackTsx, /const durText = durationText\(dur\);/, '调整 20：复合单位耗时');
  assert.equal(nodeTrackTsx.includes('ELAPSED_LABEL'), false, '旧的「已用/耗时」单单位词表删除');
  assert.match(rule('pl-track-extra'), /flex:0 0 100%;display:flex;align-items:center;[^}]*line-height:17px/, '调整 29：追加行是文档流第三行，行高 17px（不再用 max-height 收起）');
  assert.ok(!/max-height/.test(rule('pl-track-extra')), '不再用 max-height 收起');
  for (const gone of ['tasks.track.humanSelf', 'tasks.track.sessionStatus', 'tasks.track.lastActive']) {
    assert.equal(dict.zh[gone], undefined);
    assert.equal(dict.en[gone], undefined);
  }
  assert.equal(tokensCss.includes('--pl-track-card-h-expanded:117px'), true, '调整 38：展开高度 117px');
  assert.equal(tokensCss.includes('--pl-track-card-shadow:0 4px 14px'), false, '旧悬停阴影令牌删除');
});
