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

test('调整 16/20：开始/耗时数据来源保留，角色/会话状态/说明/旧文案键清理', () => {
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
});
// ================= 调整 13 =================

test('调整 20 ①：友好时间落到「绝对时间」档时正文只显示日期，带时分的仍留在悬浮提示里', () => {
  const f = friendlyTime(at(1, 9, 5), NOW);
  assert.equal(f.kind, 'absolute'); assert.equal(f.date, '12-01', 'date 只带日期');
  assert.equal(f.absolute, '12-01 09:05', 'absolute 仍带时分（提示用）'); assert.equal(friendlyTime(at(31, 23, 59, 12, 2025), NOW).date, '2025-12-31', '跨年带年份');
  assert.equal(friendlyTime(Number.NaN, NOW).date, '—'); assert.match(formatTsx, /tr\(TIME_KEYS\[f\.kind\] \|\| TIME_KEYS\.absolute, \{ t: f\.date \}\)/, 'timeLabel/relativeTime/ageText 的正文用 f.date');
  assert.match(formatTsx, /title: friendlyTime\(toMs\(value\)\)\.absolute/, 'friendlyTimeCell 的 title 仍带时分'); assert.match(nodeTrackTsx, /tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\)/, '卡片开始时间走友好时间');
  assert.ok(!nodeTrackTsx.includes('absoluteTime('), '卡片不再用绝对时间');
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
  assert.deepEqual([dict.zh['tasks.track.durDay'], dict.zh['tasks.track.durHour'], dict.zh['tasks.track.durMin'], dict.zh['tasks.track.durSec']], ['{n}d', '{n}h', '{n}m', '{n}s']);
  for (const gone of ['tasks.track.durationSec', 'tasks.track.durationMin', 'tasks.track.durationHour', 'tasks.track.durationDay', 'tasks.track.elapsedSec', 'tasks.track.elapsedMin', 'tasks.track.elapsedHour', 'tasks.track.elapsedDay']) {
    assert.equal(dict.zh[gone], undefined, `${gone} 已删除`);
  }
});

test('调整 16(e)：仓库源码不再出现 assigneeRole / assigneeSessionStatus；运行时仍带会话 id 必要状态；会话 closed 显示已关闭', () => {
  const source = readSrcTsTree();
  assert.ok(!source.includes('assigneeRole'), 'src 不再出现 assigneeRole'); assert.ok(source.includes('assigneeSessionName') && source.includes('assigneeRuntimeName') && source.includes('assigneeSessionStatus'), '会话显示名、实例名、会话状态三个投影字段保留');
  const repo = read('src/host/repo/execution-repo.ts');
  assert.ok(repo.includes('n.prompt'), 'nodes.prompt 投影保留：决策弹框仍读它做验收兜底与核对行'); assert.match(statusTs, /closed: 'session\.status\.closed'/, 'closed 使用新键');
  assert.equal(statusTs.includes("closed: 'agents.tree.st.completed'"), false, 'closed 不复用完成键'); assert.equal(dict.zh['session.status.closed'], '已关闭');
  assert.equal(dict.en['session.status.closed'], 'Closed'); assert.equal(dict.zh['tasks.track.started'], '{t} 开始');
});

test('调整 16/20：悬停追加耗时与开始时间（复合单位、友好时间），历史键同步', () => {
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

test('调整 22 ①：耗时是否完成只看显示状态；全仓不再直接比节点的原始状态词 completed', () => {
  assert.match(nodeTrackTsx, /trackNodeTiming\(c\.node as \{[^\n]*\}, now\)/, '时间量交给纯函数'); assert.ok(!/c\.node\.status \|\| ''\) === 'completed'/.test(nodeTrackTsx), '不再比原始状态词 completed');
  assert.match(nodeTrackTsx, /return tr\('tasks\.track\.duration', \{ d: text \}\);/, '耗时带前缀'); assert.deepEqual([dict.zh['tasks.track.duration'], dict.en['tasks.track.duration']], ['耗时 {d}', 'Duration {d}']);
  assert.match(decisionTsx, /const open = \(t: UiRow\) => !t\?\.archivedAt && !isClosedTaskStatus\(taskStatusOf\(t\)\)/, '待决策卡片：已完成任务不再出卡（旧 UI 名 done 经 taskStatusOf 归一）'); assert.ok(!/t\?\.status !== 'completed'/.test(decisionTsx), '不再直接比任务视图的 completed');
});

test('调整 22 ④：没有开始时间 → 第三行整行不渲染，「未开始」键已删', () => {
  assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '展示状态且有开始时间才渲染第三行（调整 25）'); assert.match(nodeTrackTsx, /const startedText = startedAt != null \? tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : ''/, '没有「未开始」文案');
  assert.equal(dict.zh['tasks.track.notStarted'], undefined); assert.equal(dict.en['tasks.track.notStarted'], undefined);
});
