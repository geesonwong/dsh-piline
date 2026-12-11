// 第 20 轮（§6.16）守卫：A 常驻模块（状态/当前环节/⋯ 终止）、B/C/D 页签、宽度与页签记忆、图标 C 字形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientSource } from './helpers/client-source.mjs';

const here = new URL('..', import.meta.url).pathname;
const src = readClientSource();
const icon = readFileSync(`${here}icon.svg`, 'utf8');
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

const sliceBetween = (start, end) => {
  const a = src.indexOf(start); const b = src.indexOf(end, a);
  assert.ok(a >= 0 && b > a, `slice markers missing: ${start}`);
  return src.slice(a, b);
};
const drawerA = sliceBetween("className: 'pl-drawer-a'", "className: 'pl-drawer-tabs'");
const paneB = sliceBetween("id: 'pl-pane-b'", "id: 'pl-pane-c'");
const paneC = sliceBetween("id: 'pl-pane-c'", "id: 'pl-pane-d'");
const paneD = sliceBetween("id: 'pl-pane-d'", "---------- workflow workspace");

test('A module holds status, current node and the row buttons; terminate lives in the ⋯ menu', () => {
  assert.ok(drawerA.includes('statusCell(task.status)'), 'status badge must be in A');
  assert.ok(drawerA.includes("tr('tasks.colCurrent')"), 'current node must be in A');
  assert.ok(drawerA.includes("tr('common.edit')") && drawerA.includes("tr('tasks.detail.openSession')"), 'edit/session buttons must share the row');
  assert.ok(drawerA.includes("'aria-haspopup': 'menu'"), '⋯ menu trigger missing');
  assert.ok(drawerA.includes("tr('tasks.detail.abort')") && drawerA.includes("act('task.terminate'") === false, 'terminate entry must be inside the menu');
  assert.ok(!/pl-dyn/.test(drawerA), 'A must not contain the dynamics log (D5=A is the B tab)');
});

test('three tabs with roles, default B and arrow-key switching', () => {
  const tabs = sliceBetween("className: 'pl-drawer-tabs'", "className: 'pl-drawer-panes'");
  assert.ok(tabs.includes("role: 'tablist'"), 'tablist role missing');
  assert.ok(tabs.includes("role: 'tab'"), 'tab role missing');
  assert.ok(tabs.includes("['b', tr('tasks.detail.tabBasic')]") && tabs.includes("['c', tr('tasks.detail.tabWorkspace')]") && tabs.includes("['d', tr('tasks.detail.tabFlow')]"), 'three tabs must be declared');
  assert.ok(src.includes("const tabKeys = ['b', 'c', 'd'];"), 'tab key list missing');
  assert.ok(tabs.includes("'aria-selected': tab === key"), 'aria-selected must follow active tab');
  assert.ok(tabs.includes("tr('tasks.detail.tabBasic')") && tabs.includes("tr('tasks.detail.tabWorkspace')") && tabs.includes("tr('tasks.detail.tabFlow')"), 'tab labels missing');
  assert.ok(src.includes("readDrawerTab") && src.includes("return ['b', 'c', 'd'].includes(v) ? v : 'b'"), 'default tab must be b');
  assert.ok(src.includes("e.key !== 'ArrowLeft' && e.key !== 'ArrowRight'"), 'arrow-key switching missing');
});

test('B pane contains description, six attributes and the merged log; C/D hold the moved blocks', () => {
  assert.ok(paneB.includes('pl-desc'), 'description missing');
  /* 第 21 轮：属性改成 label 在上、值在下的 .pl-attrs 组（不再是带框栅格）。 */
  assert.equal((paneB.match(/attr\(/g) || []).length, 6, 'six attribute cells expected');
  assert.ok(paneB.includes("tr('tasks.detail.groupBasic')") && paneB.includes("tr('tasks.detail.groupNote')"), 'three groups must be labelled (U2: extension fields replaced by task note)');
  assert.ok(paneB.includes("tr('tasks.detail.dynamicLabel')") && paneB.includes('pl-dyn'), 'log must live at the bottom of B');
  assert.ok(paneB.includes("tr('tasks.detail.dynMore')"), 'show-more control missing');
  assert.ok(paneB.includes('TaskProgress'), 'progress must reuse TaskProgress');
  assert.ok(paneC.includes('WorkspaceFiles'), 'C must host the workspace tree');
  assert.ok(paneD.includes('layoutOverride: flowLayout') && paneD.includes('CanvasLegend'), 'D must host the auto-layout canvas and legend');
});

test('drawer width defaults to 720, clamps 560–960, persists and degrades to full width', () => {
  assert.ok(src.includes("const PL_DRAWER_W = { min: 560, max: 960, def: 720 }"), 'width constants missing');
  assert.ok(src.includes("const PL_DRAWER_W_KEY = 'piline.drawerWidth'"), 'persist key missing');
  const reader = sliceBetween('function readDrawerWidth()', 'function readDrawerTab()');
  assert.ok(reader.includes('Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, v))'), 'read must clamp');
  assert.ok(src.includes('rect.width < PL_DRAWER_W.def ? rect.width'), 'narrow panel must degrade to full width');
  const drag = sliceBetween('const startDrag = e =>', '/* §6.16 B：日志合并');
  assert.ok(drag.includes('Math.min(PL_DRAWER_W.max, rect.width)') && drag.includes('Math.max(PL_DRAWER_W.min'), 'drag must clamp 560–960');
  assert.ok(drag.includes('localStorage.setItem(PL_DRAWER_W_KEY'), 'drag width must persist');
});

test('panes stay mounted and scrolled independently (B keeps its scroll position)', () => {
  assert.ok(/className: 'pl-pane[^']*', role: 'tabpanel'/.test(src) && src.includes("hidden: tab !== 'b'") && src.includes("hidden: tab !== 'c'") && src.includes("hidden: tab !== 'd'"), 'all three panes must stay mounted with hidden');
  assert.ok(src.includes('.pl-pane{position:absolute;inset:0;overflow:auto'), 'each pane must scroll itself');
  assert.ok(src.includes('.pl-pane[hidden]{display:none}'), 'hidden panes must not render');
});

test('icon.svg and the Icon component share the C glyph including the node dot', () => {
  const path = 'M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10';
  assert.ok(icon.includes(path), 'icon.svg must use the C glyph');
  assert.ok(icon.includes('cx="22.4" cy="24.4" r="2.6"'), 'icon.svg node dot missing');
  assert.ok(icon.includes('#0d8574'), 'icon.svg base plate colour missing');
  const comp = sliceBetween('function Icon({', '}\n\n}');
  assert.ok(comp.includes(`'${path}'`) || comp.includes(path), 'Icon component must use the same glyph');
  assert.ok(comp.includes('cx: 22.4, cy: 24.4, r: 2.6'), 'Icon component node dot missing');
  assert.ok(!src.includes('M9 24V8'), 'old P+I glyph must be gone');
});

test('round 21: the redundant bottom bar is gone', () => {
  assert.ok(!src.includes("className: 'pl-drawer-foot'"), 'bottom bar must be removed (header ✕ is enough)');
});

test('round-20 strings exist in both languages', () => {
  for (const key of ['common.more', 'tasks.detail.tabBasic', 'tasks.detail.tabWorkspace', 'tasks.detail.tabFlow', 'tasks.detail.tabsLabel', 'tasks.detail.descEmpty', 'tasks.detail.descMore', 'tasks.detail.descLess', 'tasks.detail.logsMore', 'tasks.detail.logsLess', 'tasks.detail.resizeHint']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
  }
});
