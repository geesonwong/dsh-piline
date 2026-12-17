// v0.5 调整 13 守卫：卡片行无左右内边距与间距收 2/3、卡片永远叠压、小人可向上溢出盖过任务行。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../..', import.meta.url).pathname;
const tokensCss = readFileSync(`${here}src/client/styles/tokens.css`, 'utf8');
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const nodeTrackTsx = readFileSync(`${here}src/client/features/tasks/NodeTrack.tsx`, 'utf8');
const nodeTrackLib = readFileSync(`${here}src/client/lib/node-track.ts`, 'utf8');

const rule = (name) => {
  const m = new RegExp(`\\.${name}\\{([^}]*)\\}`).exec(tasksCss);
  assert.ok(m, `.${name} rule exists`);
  return m[1];
};

test('调整 13：环节卡片行左右 padding 归零，卡片行填满 100%', () => {
  const inner = rule('pl-track-inner');
  assert.match(inner, /padding:12px 0 0/, '.pl-track-inner 左右 padding 0；调整 20：上间距 24px 缩到一半 12px');
  assert.match(inner, /width:100%/, '.pl-track-inner 填满行宽');
  const cells = rule('pl-track-cells');
  assert.match(cells, /width:100%/, '.pl-track-cells 填满行宽');
  assert.ok(!/(^|;)padding(?:-inline)?\s*:/.test(cells), '.pl-track-cells 不设 padding');
  const tc = rule('pl-tc-track');
  assert.match(tc, /padding:[^;]*\s0\s[^;]*;/, '.pl-tc-track 左右 padding 0');
  assert.match(tc, /margin:1\.333px -12px 0/, '.pl-tc-track 负左右边距仍用来抵消任务卡 padding；调整 20：下外边距 -5px → 0，不再把下一行拉上来盖卡片');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{[^}]*margin:1\.333px -8px 0[^}]*padding:2\.667px 0 0/, '窄卡片视图同样左右 padding 0；调整 20：下边距与下内边距归零');
  const scroll = rule('pl-track-scroll');
  assert.ok(!/padding/.test(scroll), '.pl-track-scroll 不设 padding');
  const track = rule('pl-track');
  assert.ok(!/padding/.test(track), '.pl-track 不设 padding');
  const td = /\.pl-ttable tr\.pl-track-row > td\.pl-track-td\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(td, /padding:0/, '表格视图环节行 td padding 0');
});

test('调整 13：卡片宽度基础值之外每张再加 --pl-track-cell-overlap=20px，左边缘不变，永远叠压', () => {
  assert.match(tokensCss, /--pl-track-cell-overlap:20px/, '重叠量令牌存在');
  assert.match(nodeTrackLib, /export const TRACK_CELL_OVERLAP = 20/);
  const layoutBody = nodeTrackLib.match(/function trackCardLayout[\s\S]*?\n\}/)?.[0] || '';
  assert.match(layoutBody, /box\(i === n - 1 \? each : each \+ extra,/, '宽容器下除末张外卡片宽度加上 overlap extra（调整 20：末张右缘 = 容器宽）');
  assert.match(layoutBody, /box\(i === n - 1 \? min : min \+ extra,/, '窄容器同样只有非末张加 overlap extra');
  assert.match(nodeTrackTsx, /--pl-track-cell-overlap/, '组件读取 CSS 重叠令牌');
  assert.match(nodeTrackTsx, /TRACK_CELL_OVERLAP/, '组件有缺省重叠常量');
  assert.match(nodeTrackTsx, /trackCardLayout\(viewport\.width, cells\.length, viewport\.min, viewport\.overlap\)/, '布局函数收到 overlap');
});

test('调整 13：卡片行与任务行间距按 2/3 收，小人向上溢出且层级高于任务行', () => {
  const inner = rule('pl-track-inner');
  assert.match(inner, /padding:12px 0 0/, '36px → 24px（2/3）；调整 20：再缩到一半 12px');
  const tc = rule('pl-tc-track');
  assert.match(tc, /padding:4px 0 0/, '上间距按 2/3 收；调整 20：下内边距 2.667px → 0');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{[^}]*padding:2\.667px 0 0/, '窄卡片上间距 4px → 2.667px（2/3）；下内边距归零');
  const scroll = rule('pl-track-scroll');
  assert.match(scroll, /overflow:visible/, '卡片行容器允许向上溢出，不再 overflow-y:hidden 裁切');
  const innerRule = rule('pl-track-inner');
  assert.match(innerRule, /overflow:visible/, '内层容器允许溢出');
  const cells = rule('pl-track-cells');
  assert.match(cells, /overflow:visible/, '卡片行容器允许溢出');
  const track = rule('pl-track');
  assert.match(track, /overflow:visible/);
  assert.match(track, /position:relative[^}]*z-index:2/, '跑道容器层级高于任务行');
  const td = /\.pl-ttable tr\.pl-track-row > td\.pl-track-td\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(td, /position:relative[^}]*z-index:2/, '表格环节行 td 层级高于任务行');
  const tcRule = rule('pl-tc-track');
  assert.match(tcRule, /position:relative[^}]*z-index:2/, '窄卡片环节行层级更高');
  assert.match(tasksCss, /\.pl-track-runner\{[^}]*z-index:32/, '小人层级保持最高');
});
