// v0.5 调整 10 + 调整 16 守卫：卡片高度/活跃与非活跃配色/无花草两段跑道/无边框进度格/卡片内容与数据来源。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../..', import.meta.url).pathname;
const nodeTrackTsx = readFileSync(`${here}src/client/features/tasks/NodeTrack.tsx`, 'utf8');
const nodeTrackLib = readFileSync(`${here}src/client/lib/node-track.ts`, 'utf8');
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const tokensCss = readFileSync(`${here}src/client/styles/tokens.css`, 'utf8');
const repo = readFileSync(`${here}src/host/repo/execution-repo.ts`, 'utf8');
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('调整 10/16：卡片高度走令牌、无 opacity，活跃/非活跃只用淡底色与状态色区分', () => {
  const hm = /--pl-track-card-h:(\d+(?:\.\d+)?)px/.exec(tokensCss);
  assert.ok(hm, '卡片高度令牌存在');
  assert.ok(Number(hm[1]) <= 84, `卡片高度必须 ≤84px，当前 ${hm[1]}px`);
  assert.match(tasksCss, /\.pl-track-cells\{[^}]*height:var\(--pl-track-card-h\)[;}]/, '调整 22：行高 = 卡片高度（默认状态卡片底边，无下沉量）');
  assert.match(tasksCss, /\.pl-track-cell\{[^}]*line-height:1\.07/, '卡片行高压缩到 1.07');
  assert.ok(!tokensCss.includes('--pl-track-dim-opacity'), '不透明度令牌已删除');
  assert.ok(!tasksCss.includes('--pl-track-dim-opacity'), 'CSS 不再引用不透明度令牌');
  const base = /\.pl-track-cell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.ok(!/(^|;)opacity\s*:/.test(base), '卡片基础规则不使用 opacity');
  assert.match(base, /border:1px solid var\(--dsw-alias-border-l1\)/, '非活跃卡片用普通边框');
  assert.match(base, /background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint\),var\(--dsw-alias-bg-layer-1\)\)/, '调整 19：所有卡片底色 = 自身状态色按主题比例混卡片底');
  assert.match(base, /color:var\(--dsw-alias-label-secondary\)/, '非活跃卡片说明文字用次级文字色');
  assert.match(base, /box-shadow:var\(--pl-track-card-shadow-rest\)/, '默认带轻阴影令牌');
  assert.match(tasksCss, /\.pl-track-cell\.is-live\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)[^}]*border-color:var\(--pl-track-tone\)[^}]*color:var\(--dsw-alias-label-primary\)/, '调整 19：运行状态卡片底色更明显（仍是自身状态色）、状态色边框与普通文字色');
  assert.match(tasksCss, /\.pl-track-cell\.is-running\{background:color-mix\(in srgb,var\(--pl-track-running\) var\(--pl-track-tint-live\),var\(--dsw-alias-bg-layer-1\)\)\}/, '调整 19：进行中用更亮的橙色底');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*border-color:var\(--pl-track-tone\)[^}]*color:var\(--dsw-alias-label-primary\)/, '悬停/聚焦/激活：状态色边框与普通文字色');
  assert.ok(!/\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*background/.test(tasksCss), '调整 19：展示状态不改底色（底色始终是自己的状态色）');
  assert.ok(!tasksCss.includes('pl-track-ava.dim') && !tasksCss.includes('grayscale'), '头像不置灰');
  assert.ok(!nodeTrackTsx.includes("' dim'") && !nodeTrackTsx.includes('pl-track-ava-human'), '不再用占位头像或置灰类');
  assert.ok(!nodeTrackLib.includes('trackFlora'), '旧花草纯逻辑已删除');
});

test('调整 10/16：头像左上角、左右上边距同令牌；人工节点渲染真人头像与名字；右栏只两行', () => {
  const base = /\.pl-track-cell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  /* 调整 25：默认状态是 32px 紧凑条（贴边、垂直居中）；完整内边距只在展示状态规则里，上/左同一个 10px 令牌（调整 17） */
  assert.match(base, /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\);/, '调整 26：默认状态上/下/左都 = --pl-track-pad-compact（序号块到上、下、左边框距离一致），右 8px');
  assert.match(base, /align-items:center/, '调整 25：头像与环节名同一行垂直居中');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '调整 26：展示状态上/左同一个 10px 令牌（头像距左/上边框一致），底 8px');
  const left = /\.pl-track-left\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(left, /align-items:center/, '头像与名字在左栏内居中');
  assert.ok(!/padding-left\s*:/.test(left), '左栏不追加左边距');
  assert.match(tasksCss, /\.pl-track-person\{[^}]*align-items:center/);
  assert.match(tasksCss, /\.pl-track-ava\{[^}]*width:var\(--pl-track-avatar\)/, '头像尺寸走令牌');
  assert.match(tokensCss, /--pl-track-avatar:28px/, '调整 38：头像缩到 28px，给名字让出宽度');
  assert.match(tokensCss, /--pl-track-left-w:48px/, '调整 38：展示态左栏/名字宽 48px');
  assert.match(nodeTrackTsx, /<Avatar agent=\{humanOwner\} size=\{28\} \/>/, '人工节点用 Avatar 渲染真人头像');
  assert.match(nodeTrackTsx, /<Avatar agent=\{who\} size=\{28\} \/>/, '普通节点用 Avatar 渲染 Agent 头像（默认隐藏，展示状态 28px）');
  assert.match(nodeTrackTsx, /const nodeAssignee = String\(c\.node\.assigneeName \|\| ''\)\.trim\(\)/, '人工节点读节点行 assigneeName');
  assert.match(nodeTrackTsx, /avatarSeed: c\.node\.assigneeAvatarSeed as string \| undefined/, '人工节点读节点行头像种子');
  assert.match(nodeTrackTsx, /avatarColor: c\.node\.assigneeAvatarColor as string \| undefined/, '人工节点读节点行头像颜色');
  assert.ok(!nodeTrackTsx.includes('KindHumanIco'), '人工节点不再用占位图标');
  assert.ok(!nodeTrackTsx.includes('tasks.track.humanSelf'), '人工节点不再写「由你处理」');
  assert.ok(!nodeTrackTsx.includes('assigneeSessionName') && !nodeTrackTsx.includes('assigneeRuntimeName'), '卡片右栏不拼接实例名');
  assert.ok(!nodeTrackTsx.includes('assigneeRole'), '卡片不引用角色');
});

test('调整 16/20：两行定版——名称、状态标签+直接时间；悬停只追加耗时/开始，不改前两行布局', () => {
  const right = /\.pl-track-right\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(right, /gap:2px/, '右栏两行间距 2px');
  assert.match(right, /overflow:visible/, '悬停追加内容不被右栏裁切');
  assert.match(tasksCss, /\.pl-track-head\{[^}]*height:24px/, '调整 21：标题行高 24px');
  assert.match(tasksCss, /\.pl-track-sub\{[^}]*height:17px/, '状态/时间行高 17px');
  assert.match(tasksCss, /\.pl-track-status\{[^}]*color:var\(--pl-track-tone\)/, '状态标签与文字走状态色');
  assert.match(tasksCss, /\.pl-track-dot\{[^}]*background:var\(--pl-track-tone\)/, '状态点走状态色');
  assert.match(tasksCss, /\.pl-track-cell::before\{[^}]*background:var\(--pl-track-tone\)/, '色带走完整状态色（非活跃不去色）');
  assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '调整 29：追加行只在展示状态进 DOM（默认不渲染，不靠 max-height 收起）');
  assert.match(tasksCss, /\.pl-track-extra\{flex:0 0 100%;display:flex;align-items:center;[^}]*line-height:17px/, '调整 29：追加行是文档流里占满一行的第三行，行高 17px');
  assert.ok(!/\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*padding-right/.test(tasksCss), '悬停不改变右内边距（前两行不被挤压）');
  assert.ok(!/\.pl-track-cell:hover \.pl-track-(head|sub)/.test(tasksCss), '首两行不因悬停改排版');
  assert.match(nodeTrackTsx, /className="pl-track-head">\s*<span className="pl-track-name"/, '调整 26：名称前没有序号（展示状态不出现数字序号）');
  assert.match(nodeTrackTsx, /className="pl-track-head"[\s\S]*?pl-track-name[\s\S]*?<\/div>\s*\{full \? \(\s*<div className="pl-track-sub">/, '调整 25：第二行只在展示状态进 DOM');
  assert.match(nodeTrackTsx, /className="pl-track-sub"[\s\S]*?pl-track-status[\s\S]*?pl-track-dot[\s\S]*?pl-track-status-txt[\s\S]*?\{statusWord\}[\s\S]*?pl-track-last[\s\S]*?<TimeCell/, '第二行是状态标签 + 结束时间');
  assert.match(nodeTrackTsx, /className="pl-track-extra">\s*\{durText[^\n]*\n\s*<span className="pl-track-tag">\{startedText\}<\/span>/, '调整 20：追加行先耗时、后开始时间');
  assert.match(tasksCss, /\.pl-track-cell\{[^}]*flex-wrap:wrap;gap:1px var\(--pl-track-col-gap\)/, '调整 29/37：卡片可折行，折行行距 1px、列间距走令牌——第三行与说明落在左右两栏之下、左缘 = 卡片内边距');
  assert.ok(!nodeTrackTsx.includes('pl-track-role') && !nodeTrackTsx.includes('pl-track-sess') && !nodeTrackTsx.includes('pl-track-pill'), '角色/会话标记/药丸删除');
  assert.ok(!/className="pl-track-head"[\s\S]*?<div className="pl-track-extra">[\s\S]*?pl-track-desc/.test(nodeTrackTsx.slice(nodeTrackTsx.indexOf('pl-track-head'), nodeTrackTsx.indexOf('pl-track-extra'))), '前两行里没有说明（调整 21：说明只在展示状态的第四、五行）');
  assert.ok(!tokensCss.includes('--pl-track-tilt:5deg'), '不再固定 5deg 倾斜角');
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/, '每张卡的角度来自 trackCardLayout 输出');
  assert.match(tasksCss, /\.pl-track-cell\{[^}]*transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正、原点在左侧中点');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*transform:rotate\(0deg\) translateY\(var\(--pl-track-lift-y\)\)/, '调整 26/31：悬停/聚焦/激活摆正并上浮');
  assert.match(tasksCss, /\.pl-track-cell\.is-active\{animation:pl-track-flip var\(--pl-track-flip-dur\) var\(--pl-track-flip-ease\) both\}/, '调整 26：掀卡动效');
  assert.match(tasksCss, /transition:[^}]*height var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：高度与 transform 同一时长令牌过渡');
  assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '调整 38：头像 28px 后首行 43px，展开高度 117px（43 + 第三行 + 两行说明 + 内边距与边框）');
  assert.match(tokensCss, /--pl-track-card-shadow-rest:0 1px 2px/, '两套主题都有默认轻阴影令牌');
  assert.match(tokensCss, /--pl-track-card-shadow-hover:0 12px 28px/, '两套主题都有悬停阴影令牌');
});

test('调整 10：花草移除，跑道为草地/沙土两段且颜色由主题别名派生', () => {
  assert.ok(!nodeTrackTsx.includes('GrassGlyph') && !nodeTrackTsx.includes('FlowerGlyph') && !nodeTrackTsx.includes('pl-flora'));
  assert.ok(!nodeTrackLib.includes('trackFlora'));
  assert.ok(!tasksCss.includes('pl-flora') && !tasksCss.includes('@keyframes pl-flora-grow'));
  assert.ok(!tokensCss.includes('--pl-flora') && !tokensCss.includes('--pl-runway-bg') && !tokensCss.includes('--pl-runway-dash'));
  assert.match(tokensCss, /--pl-runway-grass:color-mix\(in srgb,var\(--dsw-alias-state-success-primary\)/, '草地由成功色主题别名派生');
  assert.match(tokensCss, /--pl-runway-sand:color-mix\(in srgb,var\(--dsw-alias-state-warn-primary\)/, '沙土由警示色主题别名派生');
  assert.match(tasksCss, /\.pl-track-runway\{[^}]*linear-gradient\(90deg,var\(--pl-runway-grass\)[^}]*var\(--pl-runway-sand\)/, '跑道分为草地与沙土两段');
  assert.ok(!tasksCss.includes('.pl-track-runway::after'), '原虚线跑道纹理已移除');
  assert.match(tasksCss, /\.pl-track-runway\{[^}]*var\(--pl-runway-grass-end[^}]*var\(--pl-runway-sand-start/, '分界点由草地结束/沙土开始位置变量移动');
  assert.match(nodeTrackTsx, /grassEnd = Math\.max\(0, grassPercent - soft\)/);
  assert.match(nodeTrackTsx, /sandStart = Math\.min\(100, grassPercent \+ soft\)/);
  assert.match(nodeTrackTsx, /trackGrassPercent\(viewport\.width, runnerPos, fullGrass\)/);
  assert.match(nodeTrackTsx, /fullGrass = taskStatus === 'completed' \|\| taskStatus === 'terminated' \|\| anchor\?\.mode === 'end'/, '完成或终止后整条草地');
});

test('调整 10：进度格无边框、统一灰底，亮灯为状态色实心+发光，skip 与普通未亮一致', () => {
  const pcell = /\.pl-track-pcell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.ok(!/(^|;)border\s*:/.test(pcell), '进度格无边框');
  assert.match(pcell, /background:var\(--pl-track-pcell-off\)/, '未亮格统一灰色底');
  const lit = /\.pl-track-pcell\.lit\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(lit, /background:var\(--pl-track-tone\)/, '亮灯为状态色实心');
  assert.match(lit, /box-shadow:0 0 4px color-mix\(in srgb,var\(--pl-track-tone\)/, '亮灯带状态色发光');
  assert.ok(!/border/.test(lit), '亮灯也不加边框');
  assert.ok(!/\.pl-track-pcell\.tone-skip\{[^}]*(border|background|opacity)/.test(tasksCss), 'skip 不加纹理/差异，直接使用统一灰底');
  assert.ok(!tasksCss.includes('--pl-track-dim-opacity'), '暂停态不再使用 opacity');
  assert.match(tasksCss, /\.pl-track-pcell\.is-dim\{[^}]*background:color-mix\(in srgb,var\(--pl-track-tone\) 45%,var\(--pl-track-pcell-off\)\)/, '暂停态用实色混合表示变暗');
  assert.ok(!/\.pl-track-pcell[^{]*\{[^}]*opacity\s*:/.test(tasksCss), '进度格不使用 opacity');
});

test('调整 16/20：开始/耗时数据来源保留，角色/会话状态/说明/旧文案键清理，字典总数 1007', () => {
  assert.match(repo, /n\.assigneeRuntimeStatus/, 'SELECT 取运行时状态以决定会话 id 是否可打开');
  assert.ok(repo.includes('n.prompt'), 'SELECT 仍取 nodes.prompt：决策弹框仍读它');
  assert.ok(!repo.includes('assigneeRole') && repo.includes('assigneeSessionStatus') && repo.includes('assigneeSessionName') && repo.includes('assigneeRuntimeName'), '节点行不再投影已删除字段');
  assert.match(repo, /\(SELECT MIN\(nr\.started_at\) FROM node_runs nr WHERE nr\.node_id=n\.id\)/, '开始时间取 node_runs.started_at 最早值');
  assert.match(repo, /e\.to_status='running' OR e\.type IN \('node\.claim','node\.start','node\.resume'\)/, '无 run 时用 task_events 开工事件回退');
  assert.match(repo, /\(SELECT MAX\(nr\.ended_at\) FROM node_runs nr WHERE nr\.node_id=n\.id AND nr\.status='completed'\)/, '完成时间取 node_runs.ended_at');
  assert.match(repo, /e\.type='node\.complete'/, '完成时间回退 node.complete 事件');
  assert.match(repo, /CASE WHEN n\.status='completed' THEN n\.updated_at END/, '完成时间最后回退节点 updated_at');
  assert.match(nodeTrackTsx, /trackNodeTiming\(c\.node as \{[^\n]*\}, now\)/, '调整 22：时间量由纯函数算（只看显示状态）');
  assert.match(nodeTrackTsx, /const \{ startedAt, completedAt \} = timing;/, '没开工不显示耗时');
  assert.match(nodeTrackTsx, /trackDuration\(timing\.durationMs\)/, '耗时由纯函数取整');
  assert.match(nodeTrackTsx, /const durText = durationText\(dur\);/, '调整 20：耗时文字由复合单位拼出');
  for (const key of ['tasks.track.started', 'tasks.track.durSec', 'tasks.track.durMin', 'tasks.track.durHour', 'tasks.track.durDay', 'session.status.closed']) {
    assert.equal(typeof dict.zh[key], 'string', `zh ${key}`);
    assert.equal(typeof dict.en[key], 'string', `en ${key}`);
  }
  assert.equal(dict.zh['tasks.track.started'], '{t} 开始');
  assert.deepEqual([dict.zh['tasks.track.durDay'], dict.en['tasks.track.durSec']], ['{n}d', '{n}s']);
  for (const gone of ['tasks.track.durationSec', 'tasks.track.durationDay', 'tasks.track.elapsedSec', 'tasks.track.elapsedDay']) assert.equal(dict.zh[gone], undefined, `${gone} 删除（调整 20 复合单位）`);
  for (const gone of ['tasks.track.humanSelf', 'tasks.track.sessionStatus', 'tasks.track.lastActive']) {
    assert.equal(dict.zh[gone], undefined, `${gone} zh deleted`);
    assert.equal(dict.en[gone], undefined, `${gone} en deleted`);
    assert.ok(!nodeTrackTsx.includes(gone), `${gone} not referenced`);
  }
  assert.equal(dict.meta.totals.zh, 1007);
  assert.equal(dict.meta.totals.en, 1007);
});
