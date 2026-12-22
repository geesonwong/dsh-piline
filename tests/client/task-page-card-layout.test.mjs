// 任务页 · 默认/展示态卡片布局与数据（调整 10 / 13 / 17①②③ / 19 / 20 / 25）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  read, tasksCss, tokensCss, dict, rule, hoverRule, has, num,
} from './helpers/task-page-fixture.mjs';
import { friendlyTime } from '../../src/client/lib/text-utils.ts';
import { TRACK_CELL_MIN_WIDTH, TRACK_TILT_RISE, runnerX, trackCardLayout, trackDuration, trackTiltDeg } from '../../lib/client/lib/node-track.js';
const nodeTrackTsx = read('src/client/features/tasks/NodeTrack.tsx');
const nodeTrackLib = read('src/client/lib/node-track.ts');
const runnerHook = read('src/client/features/tasks/useTrackRunner.ts');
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
// ================= 调整 10 =================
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
test('调整 16/20：开始/耗时数据来源保留，角色/会话状态/说明/旧文案键清理；字典键数与 meta.totals 一致（相对断言）', () => {
  assert.match(repo, /n\.assigneeRuntimeStatus/, 'SELECT 取运行时状态以决定会话 id 是否可打开'); assert.ok(repo.includes('n.prompt'), 'SELECT 仍取 nodes.prompt：决策弹框仍读它');
  assert.ok(!repo.includes('assigneeRole') && repo.includes('assigneeSessionStatus') && repo.includes('assigneeSessionName') && repo.includes('assigneeRuntimeName'), '节点行不再投影已删除字段');
  assert.match(repo, /\(SELECT MIN\(nr\.started_at\) FROM node_runs nr WHERE nr\.node_id=n\.id\)/, '开始时间取 node_runs.started_at 最早值'); assert.match(repo, /e\.to_status='running' OR e\.type IN \('node\.claim','node\.start','node\.resume'\)/, '无 run 时用 task_events 开工事件回退');
  assert.match(repo, /\(SELECT MAX\(nr\.ended_at\) FROM node_runs nr WHERE nr\.node_id=n\.id AND nr\.status='completed'\)/, '完成时间取 node_runs.ended_at'); assert.match(repo, /e\.type='node\.complete'/, '完成时间回退 node.complete 事件');
  assert.match(repo, /CASE WHEN n\.status='completed' THEN n\.updated_at END/, '完成时间最后回退节点 updated_at'); assert.match(nodeTrackTsx, /trackNodeTiming\(c\.node as \{[^\n]*\}, now\)/, '调整 22：时间量由纯函数算（只看显示状态）');
  assert.match(nodeTrackTsx, /const \{ startedAt, completedAt \} = timing;/, '没开工不显示耗时'); assert.match(nodeTrackTsx, /trackDuration\(timing\.durationMs\)/, '耗时由纯函数取整');
  assert.match(nodeTrackTsx, /const durText = durationText\(dur\);/, '调整 20：耗时文字由复合单位拼出');
  for (const key of ['tasks.track.started', 'tasks.track.durSec', 'tasks.track.durMin', 'tasks.track.durHour', 'tasks.track.durDay', 'session.status.closed']) {
    assert.equal(typeof dict.zh[key], 'string', `zh ${key}`); assert.equal(typeof dict.en[key], 'string', `en ${key}`);
  }
  assert.equal(dict.zh['tasks.track.started'], '{t} 开始'); assert.deepEqual([dict.zh['tasks.track.durDay'], dict.en['tasks.track.durSec']], ['{n}d', '{n}s']);
  for (const gone of ['tasks.track.durationSec', 'tasks.track.durationDay', 'tasks.track.elapsedSec', 'tasks.track.elapsedDay']) assert.equal(dict.zh[gone], undefined, `${gone} 删除（调整 20 复合单位）`);
  for (const gone of ['tasks.track.humanSelf', 'tasks.track.sessionStatus', 'tasks.track.lastActive']) {
    assert.equal(dict.zh[gone], undefined, `${gone} zh deleted`); assert.equal(dict.en[gone], undefined, `${gone} en deleted`);
    assert.ok(!nodeTrackTsx.includes(gone), `${gone} not referenced`);
  }
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'totals 与实测键数不符'); assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'totals 与实测键数不符');
});
// ================= 调整 13 =================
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
test('调整 17 ②：默认规则不带 rotate(var(--pl-track-tilt))；悬停/聚焦/激活才倾斜；过渡与减少动态', () => {
  const base = rule('pl-track-cell');
  assert.match(base, /transform:rotate\(0deg\)/, '默认摆正'); assert.doesNotMatch(base, /rotate\(var\(--pl-track-tilt\)\)/, '默认不倾斜');
  assert.doesNotMatch(base, /translateY\([^)]*\)(?![^}]*var)/, '默认没有整体下沉量'); assert.match(hover, /transform:rotate\(0deg\)/, '调整 26：悬停/聚焦/激活摆正');
  assert.match(base, /transition:[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：展开与位置变化同一时长令牌过渡');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态不过渡、不播动效');
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/, '角度仍来自 trackCardLayout'); assert.match(nodeTrackTsx, /zIndex: front \? layout\.topZ : box\.z/, '悬停/聚焦卡片带到前台');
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
const TINT = 'background:color-mix(in srgb,var(--pl-track-tone) var(--pl-track-tint),var(--dsw-alias-bg-layer-1))';
test('调整 19 ①/22：默认正面、展示状态倾斜，绕左侧中点；同一时长令牌过渡；减少动态下不过渡也不播摆动动效', () => {
  assert.equal(/--pl-track-lift\s*:/.test(tokensCss), false, '调整 22：整体下沉量已删除（调整 31 的 --pl-track-lift-y 是上浮量，不是下沉）'); assert.match(rule('pl-track-cell'), /transform-origin:0 50%/, '绕左侧中点旋转（左侧不动）');
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)/, '默认摆正'); assert.equal(rule('pl-track-cell').includes('transform-origin:0 50%'), true, '绕左侧中点倾斜（调整 22）');
  assert.match(hover, /transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 31：展示状态摆正并上浮'); assert.match(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '调整 26：进入展示状态播掀卡动效');
  const base = rule('pl-track-cell');
  assert.match(base, /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态不过渡、不播动效');
});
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
test('调整 19 ④：最小宽度 170px、倾斜高低差 5px（令牌与常量同步）', () => {
  assert.match(tokensCss, /--pl-track-cell-min:170px/, '令牌 170px'); assert.equal(TRACK_CELL_MIN_WIDTH, 170);
  assert.equal(TRACK_TILT_RISE, 5);
  for (const width of [170, 190, 340, 900]) {
    assert.ok(Math.abs(width * Math.tan((trackTiltDeg(width) * Math.PI) / 180) - 5) < 1e-9, `${width}px 卡高低差 5px`);
  }
});
test('调整 19 ⑤：起点线 = 第一张卡片水平中心，终点线 = 最后一张卡片水平中心', () => {
  const boxes = [{ left: 20, width: 80 }, { left: 110, width: 200 }, { left: 320, width: 80 }];
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, boxes), 60); assert.equal(runnerX({ mode: 'end', cellIndex: 3, cellId: null, running: false }, boxes), 360);
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, [{ left: 0, width: 300 }]), 150); assert.ok(!nodeTrackLib.includes('edgeGap'), '不再按整行两端留边');
});
// ================= 调整 20 =================
test('调整 20 ①：友好时间落到「绝对时间」档时正文只显示日期，带时分的仍留在悬浮提示里', () => {
  const f = friendlyTime(at(1, 9, 5), NOW);
  assert.equal(f.kind, 'absolute'); assert.equal(f.date, '12-01', 'date 只带日期');
  assert.equal(f.absolute, '12-01 09:05', 'absolute 仍带时分（提示用）'); assert.equal(friendlyTime(at(31, 23, 59, 12, 2025), NOW).date, '2025-12-31', '跨年带年份');
  assert.equal(friendlyTime(Number.NaN, NOW).date, '—'); assert.match(formatTsx, /tr\(TIME_KEYS\[f\.kind\] \|\| TIME_KEYS\.absolute, \{ t: f\.date \}\)/, 'timeLabel/relativeTime/ageText 的正文用 f.date');
  assert.match(formatTsx, /title: friendlyTime\(toMs\(value\)\)\.absolute/, 'friendlyTimeCell 的 title 仍带时分'); assert.match(nodeTrackTsx, /tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\)/, '卡片开始时间走友好时间');
  assert.ok(!nodeTrackTsx.includes('absoluteTime('), '卡片不再用绝对时间');
});
test('调整 20 ②/26（调整 34/36）：序号块——透明底、1px 边框与字色同取 label-primary、字号与优先级共用 --pl-badge-*；旧的 seq-bg/seq-fg 专用令牌不恢复', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /background:transparent/, '透明底（调整 34）'); assert.match(seq, /color:var\(--dsw-alias-label-primary\)/, '字色随主题取 label-primary');
  assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '调整 34/35：1px 边框，颜色 = 字色'); assert.match(seq, /font-size:var\(--pl-badge-fs\)/, '字号与优先级共用令牌');
  assert.match(seq, /border-radius:var\(--pl-badge-radius\)/, '圆角共用令牌');
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：绝对定位钉在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  assert.ok(!tokensCss.includes('--pl-track-seq-bg') && !tokensCss.includes('--pl-track-seq-fg'), '旧的专用令牌不恢复'); assert.match(tokensCss, /--pl-track-gap:2px/, '调整 25：缝令牌 2px');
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
test('调整 20 ④：追加区对齐卡片左内边距；先耗时（复合单位）后开始时间；i18n 成对', () => {
  assert.match(rule('pl-track-extra'), /flex:0 0 100%;display:flex;align-items:center;[^}]*line-height:17px/, '调整 29：追加行是文档流第三行，占满一行（左缘 = 卡片内边距）'); assert.match(hover, /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '调整 26：展示状态左内边距 = 上内边距令牌');
  assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">\s*\{durText[^\n]*\n\s*<span className="pl-track-tag">\{startedText\}<\/span>/, '调整 22/25：展示状态且有开始时间才渲染第三行；先耗时、后开始时间');
  assert.match(nodeTrackTsx, /<\/div>\s*\{\/\* 调整 20[^*]*\*\/\}\s*\{full && startedAt != null \? \(/, '追加区是卡片的直接子元素（不在右栏里）'); assert.match(nodeTrackTsx, /return tr\('tasks\.track\.duration', \{ d: text \}\);/, '调整 22：耗时带「耗时」前缀');
  const u = (unit, n) => ({ unit, n });
  assert.deepEqual(trackDuration(23 * 3_600_000 + 21 * 60_000), { major: u('hour', 23), minor: u('min', 21) }); assert.deepEqual(trackDuration(37_000), { major: u('sec', 37), minor: null });
  for (const key of ['tasks.track.durDay', 'tasks.track.durHour', 'tasks.track.durMin', 'tasks.track.durSec']) {
    assert.equal(typeof dict.zh[key], 'string', `zh ${key}`); assert.equal(typeof dict.en[key], 'string', `en ${key}`);
  }
  assert.deepEqual([dict.zh['tasks.track.durDay'], dict.zh['tasks.track.durHour'], dict.zh['tasks.track.durMin'], dict.zh['tasks.track.durSec']], ['{n}d', '{n}h', '{n}m', '{n}s']); assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length);
  for (const gone of ['tasks.track.durationSec', 'tasks.track.durationMin', 'tasks.track.durationHour', 'tasks.track.durationDay', 'tasks.track.elapsedSec', 'tasks.track.elapsedMin', 'tasks.track.elapsedHour', 'tasks.track.elapsedDay']) {
    assert.equal(dict.zh[gone], undefined, `${gone} 已删除`);
  }
});
test('调整 20/21/22 ⑤：上边距；行高 = 卡片高度；下方不用负边距', () => {
  assert.match(rule('pl-track-inner'), /padding:var\(--pl-track-gap\) 0 0/, '调整 25：卡片顶部距上方跑道 = 缝令牌 2px'); assert.match(rule('pl-tc-track'), /margin:0 -12px 0;padding:0/, '上下外边距与内边距归零');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:0 -8px 0;padding:0\}/, '窄视图同样归零');
  const h = num(/--pl-track-card-h:(\d+)px/);
  assert.equal(tokensCss.includes('--pl-track-card-grow'), false, '调整 21：不再常驻预留展开增量'); assert.equal(h, 32, '调整 25：默认状态卡片高度 65 → 32（减半取整）');
  assert.match(rule('pl-track-cells'), new RegExp(`height:var\\(--pl-track-card-h\\)`), `行高 = ${h}px（默认状态卡片底边，调整 22）`);
});
// ================= 调整 25 =================
const cellStart = nodeTrackTsx.indexOf("className={'pl-track-cell ' + trackToneClass");
const cell = nodeTrackTsx.slice(cellStart, nodeTrackTsx.indexOf('</div>\n              );', cellStart));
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
test('调整 25 ④：展开动画从 32 长到完整高度，高度/内边距/圆角同一时长令牌；内容随高度裁切；减少动态不过渡', () => {
  const t = rule('pl-track-cell').match(/transition:([^}]*)/)?.[1] || '';
  has(t, /height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度过渡走卡片专用时长 750ms'); has(t, /padding var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '内边距同步过渡');
  has(t, /border-radius var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '圆角同步过渡'); assert.match(hover, /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '调整 26：展示状态完整内边距');
  assert.match(rule('pl-track-cell'), /;overflow:hidden;box-shadow/, '内容随高度裁切（不闪现）');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,[^}]*\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态：高度切换不过渡、不播掀卡');
});
test('调整 25 ⑤/26：展示状态不出现数字序号，序号块只在左栏并与头像交叉淡入', () => {
  const tasksCss25Seq = () => rule('pl-track-seq-ava');
  has(cell, /className="pl-track-head">\s*<span className="pl-track-name"/, '展示状态名称前没有序号前缀（调整 26）');
  assert.match(tasksCss25Seq(), /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '调整 38：序号块绝对定位钉在卡片 padding box 左上，左距让开 3px 色带与 1px 边框，视觉三距一致');
  assert.match(tasksCss, /\.pl-track-cell.is-hot \.pl-track-seq-ava,[^{]*\{opacity:0;transform:scale\(\.8\)\}/, '展示状态序号淡出');
});

test('T022 M4 反向断言：环节卡展示态选择器不再直连 :hover，改由 .is-hot（卡带 armed 状态类）驱动', () => {
  const css = read('src/client/styles/tasks.css');
  assert.equal((css.match(/\.pl-track-cell:hover/g) || []).length, 0, 'tasks.css 不得再出现 .pl-track-cell:hover 直连展示态');
  assert.ok(css.includes('.pl-track-cell.is-hot'), 'tasks.css 展示态选择器为 .pl-track-cell.is-hot');
  assert.ok(css.includes('.pl-track-cell.is-warm'), '默认态轻微高亮 .is-warm 存在');
  assert.match(read('src/client/features/tasks/useTrackRunner.ts'), /setArmed\(true\)/, 'useTrackRunner 含卡带 armed 计时状态'); assert.match(read('src/client/features/tasks/useTrackRunner.ts'), /--pl-track-arm-ms/, 'armed 计时走令牌');
});
