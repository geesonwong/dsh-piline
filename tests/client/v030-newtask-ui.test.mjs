/* v0.3.0 M4 新建任务守卫：publishedVersion 数据源、优先级平铺单选、字段顺序、Cycle 文案、select 箭头。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const dialog = readClientFile('features/tasks/NewTaskDialog.tsx');
const panel = readClientFile('features/shells/WorkspacePanel.tsx');
const css = readClientFile('styles/primitives.css');

test('M4 guard ①: 建任务看 publishedVersion（发布过又有草稿的工作流不消失）', () => {
  assert.match(panel, /publishedGraphs = \(state\?\.graphs \|\| \[\]\)\.filter\(\(g: any\) => g\.publishedVersion != null\)/,
    'publishedGraphs keys off publishedVersion, not versionStatus');
  assert.ok(!panel.includes("g.versionStatus === 'published'"), 'no versionStatus-based task-source filter left in the panel');
  assert.match(dialog, /g\.publishedVersion != null \? `\$\{g\.name\} v\$\{g\.publishedVersion\}` : g\.name/,
    'dropdown label shows the published version, not the draft version');
});

test('M4 guard ②: 优先级平铺单选——radiogroup/radio/aria-checked/键盘左右/令牌配色/明显选中态', () => {
  assert.match(dialog, /role="radiogroup"/, 'radiogroup declared');
  assert.match(dialog, /role="radio" aria-checked=\{form\.priority === String\(pr\)\}/, 'radio options declare checked state');
  assert.match(dialog, /ArrowLeft/, 'keyboard left arrow handled');
  assert.match(dialog, /ArrowRight/, 'keyboard right arrow handled');
  assert.match(dialog, /'pl-pri-pick-opt pl-pri p' \+ pr/, 'options reuse the .pl-pri pN token palette');
  assert.match(css, /\.pl-pri-pick-opt\[aria-checked="true"\]\{outline:2px solid/, 'selected option gets an outline (not colour-depth only)');
});

test('M4 guard ③: 字段顺序——标题在最先、描述在最后，工作流居次', () => {
  const order = ['pl-newtask-title', 'pl-newtask-graph', 'pl-newtask-priority', 'pl-newtask-module', 'pl-newtask-cycle', 'pl-newtask-desc']
    .map(k => dialog.indexOf(`id="pl-newtask-${k.slice('pl-newtask-'.length)}"`));
  // title/graph/priority/module/cycle/desc 各 Field 出现两次（Field 与控件共用 id），取最后一组代表渲染顺序
  const last = [...dialog.matchAll(/pl-newtask-(title|graph|priority|module|cycle|desc)"/g)].map(m => m.index);
  const idx = ['title', 'graph', 'priority', 'module', 'cycle', 'desc'].map(k => dialog.lastIndexOf(`pl-newtask-${k}"`));
  void order; void last;
  const sorted = [...idx].sort((a, b) => a - b).join(',');
  assert.equal(idx.join(','), sorted, `field order must be title→graph→priority→module→cycle→desc, got ${idx}`);
  assert.match(dialog, /aria-required="true"/, 'title keeps aria-required');
});

test('M4 guard ④: Cycle 文案中英分离（zh「版本」/ en「Cycle」）', () => {
  assert.equal(dict.zh['tasks.cycleField'], '版本');
  assert.equal(dict.en['tasks.cycleField'], 'Cycle');
  for (const [k, v] of Object.entries(dict.zh)) {
    assert.ok(!/Cycle/.test(String(v)), `zh value of ${k} must not contain the word Cycle: ${v}`);
  }
});

test('M4 guard ⑤: 所有 .pl-select 用内联 SVG 箭头 + 右侧留位，深浅主题各有箭头', () => {
  assert.match(css, /\.pl-select\{appearance:none;-webkit-appearance:none/, 'native arrow removed');
  assert.match(css, /background-image:url\("data:image\/svg\+xml/, 'inline SVG arrow');
  assert.match(css, /background-position:right 8px center/, 'arrow sits at the right edge');
  assert.match(css, /padding:0 26px 0 var\(--pl-space-2\)/, 'right padding reserves arrow space');
  assert.match(css, /\[data-pl-theme="dark"\] \.pl-select\{background-image/, 'dark theme gets its own arrow colour');
});
