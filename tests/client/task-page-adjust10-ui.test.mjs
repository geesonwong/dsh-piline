// v0.5 调整 10 + 调整 12 守卫：卡片活跃/非活跃、高度与左上角、无花草两段跑道、无边框进度格、四项卡片内容与数据来源。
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

test('调整 10：卡片高度走令牌，卡片无 opacity，活跃/非活跃与悬停规则按状态而非遮挡', () => {
  const hm = /--pl-track-card-h:(\d+(?:\.\d+)?)px/.exec(tokensCss);
  assert.ok(hm, '卡片高度令牌存在');
  const height = Number(hm[1]);
  assert.ok(height <= 84, `卡片高度必须 ≤84px，当前 ${height}px`);
  assert.ok(height < 104 * 0.8, `卡片高度必须低于原 104px 的 80%，当前 ${height}px`);
  assert.match(tasksCss, /\.pl-track-cells\{[^}]*height:var\(--pl-track-card-h\)/);
  assert.match(tasksCss, /\.pl-track-cell\{[^}]*line-height:1\.07/, '卡片行高压缩到 1.07');
  assert.ok(!tokensCss.includes('--pl-track-dim-opacity'), '不透明度令牌已删除');
  assert.ok(!tasksCss.includes('--pl-track-dim-opacity'), 'CSS 不再引用不透明度令牌');
  const base = /\.pl-track-cell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.ok(!/(^|;)opacity\s*:/.test(base), '卡片基础规则不使用 opacity');
  assert.match(base, /border:1px solid var\(--dsw-alias-border-l1\)/, '非活跃卡片用普通边框');
  assert.match(base, /background:var\(--pl-track-card-muted-bg\)/, '非活跃卡片底色变浅');
  assert.match(base, /color:var\(--dsw-alias-label-secondary\)/, '非活跃卡片文字用次级文字色');
  assert.match(tasksCss, /\.pl-track-cell\.is-live\{[^}]*background:var\(--dsw-alias-bg-layer-1\)[^}]*border-color:var\(--pl-track-tone\)[^}]*color:var\(--dsw-alias-label-primary\)/, '活跃卡片恢复普通底色、状态色边框与普通文字色');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within\{[^}]*background:var\(--dsw-alias-bg-layer-1\)[^}]*border-color:var\(--pl-track-tone\)[^}]*color:var\(--dsw-alias-label-primary\)/, '悬停/聚焦恢复普通显示样式');
  assert.ok(!/\.pl-track-cell\.tone-skip\{[^}]*border-style/.test(tasksCss), '未执行卡片不再用虚线边框');
  assert.ok(!nodeTrackLib.includes('trackFlora'), '旧花草纯逻辑已删除');
});

test('调整 10：头像左上角，左/上边距同一令牌；右栏只显示角色，不再显示 Agent 名或实例名', () => {
  const base = /\.pl-track-cell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(base, /padding:var\(--pl-track-pad\)/, '卡片四边使用同一个 padding 令牌（左/上相等）');
  const left = /\.pl-track-left\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(left, /align-items:flex-start/);
  assert.ok(!/padding-left\s*:/.test(left), '左栏不再追加左边距，头像左边距只由卡片 padding 决定');
  assert.match(tasksCss, /\.pl-track-person\{[^}]*align-items:flex-start/);
  assert.match(tasksCss, /\.pl-track-ava\{[^}]*width:var\(--pl-track-avatar\)/, '头像尺寸走令牌');
  assert.match(tokensCss, /--pl-track-avatar:32px/, '头像随 83px 卡片缩到 32px');
  assert.match(nodeTrackTsx, /<Avatar agent=\{who\} size=\{32\} \/>/, '头像组件同步使用 32px');
  const pad = /--pl-track-pad:(\d+(?:\.\d+)?)px/.exec(tokensCss);
  assert.ok(pad && Number(pad[1]) <= 4, '上下/左右 padding 收到 4px 左右');
  assert.ok(!nodeTrackTsx.includes('assigneeName'), '卡片不引用 Agent 名字');
  assert.ok(!nodeTrackTsx.includes('assigneeSessionName') && !nodeTrackTsx.includes('assigneeRuntimeName'), '卡片右栏不拼接实例名');
  assert.match(nodeTrackTsx, /const role = String\(c\.node\.assigneeRole \|\| ''\)\.trim\(\) \|\| '—'/, '右栏只保留角色文字，空时显示占位');
});

test('调整 10 高度压缩：右栏压缩为 4 行信息 + 两行说明，状态/会话/角色同一行、不换行且窄处省略', () => {
  const right = /\.pl-track-right\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(right, /gap:1px/, '右侧行间隙 1px');
  assert.match(right, /overflow:hidden/);
  const name = /\.pl-track-name\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(name, /font-size:var\(--pl-font-md\)/, '名称行用 --pl-font-md');
  const meta = /\.pl-track-line\.meta\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(meta, /font-size:var\(--pl-font-xs\)/, '其余信息行用 --pl-font-xs');
  for (const [label, rule] of [
    ['状态文字', /\.pl-track-status-txt\{([^}]*)\}/],
    ['会话标记', /\.pl-track-sess\{([^}]*)\}/],
    ['角色', /\.pl-track-role\{([^}]*)\}/],
    ['最后活跃', /\.pl-track-line\.meta\.time \.pl-time\{([^}]*)\}/],
    ['说明', /\.pl-track-desc\{([^}]*)\}/],
  ]) {
    const body = rule.exec(tasksCss)?.[1] || '';
    assert.match(body, /font-size:var\(--pl-font-xs\)/, `${label}用 --pl-font-xs`);
  }
  assert.match(tasksCss, /\.pl-track-role\{[^}]*overflow:hidden[^}]*text-overflow:ellipsis[^}]*white-space:nowrap/, '角色可被截断且不换行');
  assert.match(tasksCss, /\.pl-track-line\.status\{[^}]*overflow:hidden/, '状态行不换行溢出');
  assert.match(tasksCss, /\.pl-track-line\.meta\.facts\{[^}]*white-space:nowrap;overflow:hidden/, '开工/耗时行不换行');
  assert.ok(!/\.pl-track-line\.meta\.role/.test(tasksCss), '原角色独立行已移除');
  assert.ok(!nodeTrackTsx.includes('meta role') && !nodeTrackTsx.includes('pl-track-meta-txt'), '右栏不再有独立角色行');
  assert.match(nodeTrackTsx, /className="pl-track-line status"[\s\S]*?pl-track-dot[\s\S]*?pl-track-status-txt[\s\S]*?pl-track-sep[\s\S]*?pl-track-sess[\s\S]*?pl-track-sep[\s\S]*?pl-track-role/, '状态圆点+状态文字 · 会话标记 · 角色同行分隔');
  assert.match(nodeTrackTsx, /\{startedAt != null \? \([\s\S]*?<div className="pl-track-line meta facts">([\s\S]*?)<\/div>\s*\) : null\}/, '没开工时整行不显示开工/耗时');
  assert.match(nodeTrackTsx, /const durKey = dur \? \(isCompleted \? DURATION_LABEL\[dur\.unit\] : ELAPSED_LABEL\[dur\.unit\]\) : ''/, '未完成使用已用，完成使用耗时');
  assert.match(nodeTrackTsx, /const ELAPSED_LABEL: Record<TrackDurationUnit, string> = \{[\s\S]*?day: 'tasks\.track\.elapsedDay'/, '已用词表存在');
  assert.match(nodeTrackTsx, /<div className="pl-track-line meta time">[\s\S]*?<TimeCell/, '最后活跃单独一行（最小宽度下不与开工/耗时合并）');
  assert.match(tasksCss, /\.pl-track-desc\{[^}]*line-height:1\.07/, '说明两行行高压缩');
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

test('调整 12：开始时间/耗时/会话状态/说明四项有数据来源、回退与展示', () => {
  assert.match(repo, /n\.prompt/, 'SELECT 取 nodes.prompt');
  assert.match(repo, /n\.assigneeRuntimeStatus/, 'SELECT 取会话运行状态');
  assert.match(repo, /assigneeSessionStatus: n\.assigneeRuntimeStatus == null \? null : String\(n\.assigneeRuntimeStatus\)/, '水合暴露会话状态字段');
  assert.match(repo, /\(SELECT MIN\(nr\.started_at\) FROM node_runs nr WHERE nr\.node_id=n\.id\)/, '开始时间取 node_runs.started_at 最早值');
  assert.match(repo, /e\.to_status='running' OR e\.type IN \('node\.claim','node\.start','node\.resume'\)/, '无 run 时用 task_events 开工事件回退');
  assert.match(repo, /\(SELECT MAX\(nr\.ended_at\) FROM node_runs nr WHERE nr\.node_id=n\.id AND nr\.status='completed'\)/, '完成时间取 node_runs.ended_at');
  assert.match(repo, /e\.type='node\.complete'/, '完成时间回退 node.complete 事件');
  assert.match(repo, /CASE WHEN n\.status='completed' THEN n\.updated_at END/, '完成时间最后回退节点 updated_at');
  assert.match(nodeTrackTsx, /const startedAt = Number\.isFinite\(startedNum\) && startedNum > 0 \? startedNum : null/);
  assert.match(nodeTrackTsx, /const durationMs = startedAt == null/, '没开工不显示耗时');
  assert.match(nodeTrackTsx, /trackDuration\(durationMs\)/, '耗时由纯函数取整');
  assert.match(nodeTrackTsx, /SESSION_STATUS_LABEL\[sessionStatus as keyof typeof SESSION_STATUS_LABEL\]/, '会话状态复用 SESSION_STATUS_LABEL 词');
  assert.match(nodeTrackTsx, /className="pl-track-sess"/, '会话状态是独立小标记');
  assert.match(nodeTrackTsx, /const desc = String\(c\.node\.prompt \|\| ''\)\.trim\(\)/);
  assert.match(nodeTrackTsx, /className=\{'pl-track-desc' \+ \(desc \? '' : ' is-empty'\)\} title=\{desc\}/, '说明带全文 title');
  const desc = /\.pl-track-desc\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(desc, /-webkit-line-clamp:2/, '说明最多两行 CSS 截断');
  assert.match(desc, /-webkit-box-orient:vertical/);
  for (const key of ['tasks.track.started', 'tasks.track.durationSec', 'tasks.track.durationMin', 'tasks.track.durationHour', 'tasks.track.durationDay', 'tasks.track.elapsedSec', 'tasks.track.elapsedMin', 'tasks.track.elapsedHour', 'tasks.track.elapsedDay', 'tasks.track.sessionStatus']) {
    assert.equal(typeof dict.zh[key], 'string', `zh ${key}`);
    assert.equal(typeof dict.en[key], 'string', `en ${key}`);
  }
  assert.equal(dict.meta.totals.zh, 1004);
  assert.equal(dict.meta.totals.en, 1004);
});
