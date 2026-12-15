// 第 22 轮批次 B2（任务列表页 + 全局壳）守卫：T1 列表可滚、Q1 两行卡片、T2 meta 去重、
// T3 Zen 空态、T4 搜索满宽、T5 ⋯ 菜单删除、T6/G4 绝对时间、G1 断点、G2 复数与 i18n、G3 品牌图标。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const src = readClientSource();
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

/* ① 时间渲染（D5 口径更正）：显示走友好相对文案（kind/amount → i18n + pluralText），title 走绝对时间 */
test('time rendering: friendly labels in lists, absolute hover title', async () => {
  const { transform } = await import('esbuild');
  const js = (await transform(readFileSync(`${here}src/shared/ui-format.ts`, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022' })).code;
  const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  // client 漏斗接线
  assert.match(src, /import \{ friendlyTime, absoluteTime \} from '\.\.\/\.\.\/shared\/time-format';/, 'client must use the shared time-format module (single source)');
  assert.match(src, /const relativeTime = \(?iso(?::\s*any)?\)? => timeLabel\(iso\);/, 'relativeTime alias routes through the friendly label');
  assert.match(src, /const timeTitle = \(?value(?::\s*any)?\)? => \{[\s\S]*?absoluteTime\(ms\)/, 'hover title must be the absolute clock');
  for (const k of ['time.just_now', 'time.minutes_ago', 'time.hours_ago', 'time.yesterday_at', 'time.days_ago', 'time.absolute']) {
    assert.ok(dict.zh[k] && dict.en[k], `friendly key missing: ${k}`);
  }
  assert.equal(dict.zh['time.minutes_ago'], '{n} 分钟前');
  assert.equal(dict.en['time.minutes_ago'], '{n} minutes ago');
  assert.equal(dict.en['time.minutes_ago_one'], '1 minute ago');
  assert.equal(dict.zh['time.yesterday_at'], '昨天 {clock}');
  // 客户端代码里不再自写一份时间格式化（Lead 正本）
  /* v0.2 模块化：字典改为 i18n/index.tsx 直接 import 同一份 JSON（不再有内联 I18N 字面量），检查范围＝全部客户端 TS/TSX。 */
  assert.match(src, /import I18N_DICT from '\.\.\/\.\.\/\.\.\/docs\/i18n-dictionary-v1\.json';/, 'client must import the single dictionary file');
  const code = src;
  assert.ok(!/formatListStamp|formatFullStamp|dayDiff|formatTimestamp/.test(code), 'no duplicate absolute formatter in client code');
  // ui-format 只剩断点/拼接/复数纯函数
  assert.equal(typeof mod.taskBreakpoint, 'function');
  assert.equal(mod.pluralText(5, '{n} minute ago', '{n} minutes ago'), '5 minutes ago');
});

/* ② 复数函数（0/1/2/5，中英） */
test('plural function handles 0/1/2/5 in both languages', async () => {
  const { transform } = await import('esbuild');
  const js = (await transform(readFileSync(`${here}src/shared/ui-format.ts`, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022' })).code;
  const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  for (const [n, en] of [[0, '0 tasks'], [1, '1 task'], [2, '2 tasks'], [5, '5 tasks']]) {
    assert.equal(mod.pluralText(n, '{n} task', '{n} tasks'), en);
  }
  assert.equal(mod.pluralText(1, '1 rework edge', '{n} rework edges'), '1 rework edge');
  assert.equal(mod.pluralText(2, '1 rework edge', '{n} rework edges'), '2 rework edges');
  assert.equal(mod.pluralText(3, 'used by 1 node', 'used by {n} nodes'), 'used by 3 nodes');
  // 中英各一套且在字典中成对存在
  for (const k of ['plural.nodeOne', 'plural.node', 'plural.reworkEdgeOne', 'plural.reworkEdge', 'plural.usedByOne', 'plural.usedBy']) {
    assert.ok(dict.zh[k] && dict.en[k], `plural key missing: ${k}`);
  }
  assert.ok(src.includes('pluralText(n,'), 'client must route plurals through pluralText');
});

/* ③ 两行卡片结构断言（字段顺序、无 — 占位、无重复工作流名） */
test('task card renders two rows in order, no — placeholder, no duplicate workflow name', () => {
  /* v0.2 模块化：卡片在 features/tasks/TasksView.tsx 的窄屏分支（TSX）。 */
  const tv = readClientFile('features/tasks/TasksView.tsx');
  const card = sliceBetween(tv, 'className="pl-task-card" key={t.id}', '</div>))}</div>); }');
  const timeCell = readClientFile('components/TaskCells.tsx').match(/export const TimeCell = \(\{ at \}: any\) => <span className="pl-time" title=\{timeTitle\(at\)\}>/);
  assert.ok(card.includes('className="pl-tc-top"'), 'row 1 container');
  assert.ok(card.includes('className="pl-tc-title"'), 'row 1 title');
  assert.ok(card.includes('statusBadge(t.status)'), 'row 1 status pill');
  assert.ok(card.includes('<TimeCell at={t.updatedAt} />') && timeCell, 'row 1 time');
  assert.ok(card.indexOf('pl-tc-title') < card.indexOf('statusBadge(t.status)'), 'title before status');
  assert.ok(card.indexOf('statusBadge(t.status)') < card.indexOf('<TimeCell at={t.updatedAt} />'), 'status before time');
  assert.ok(card.includes('className="pl-tc-meta"'), 'row 2 container');
  assert.ok(card.includes('pl-tc-prog') && /st\.done\}\/\$\{st\.total\}/.test(card), 'row 2 progress n/m');
  // T2：行 2 不再渲染工作流名，无 — 占位
  assert.ok(!card.includes('t.graphName'), 'row 2 must not repeat the workflow name (group head owns it)');
  assert.ok(!/pl-tc-meta[\s\S]*?'—'/.test(card), 'row 2 must not render — placeholders');
  assert.ok(card.includes("{cur ? <><span className=\"sep\">·</span>") && card.includes("{lead ? <><span className=\"sep\">·</span>"), 'separator only between two present parts');
});

/* 2026-12-10 D2=A：任务卡是四栏网格，同类元素各占一栏，不再靠 flex 挤压浮动 */
test('task card is a fixed four-column grid (fold | title | status | time/progress), nothing floats', () => {
  assert.match(src, /\.pl-task-card\{display:grid;grid-template-columns:24px minmax\(0,1fr\) auto minmax\(56px,auto\)/);
  assert.match(src, /\.pl-tc-top\{display:contents\}/);
  assert.match(src, /\.pl-tc-top>\*\{grid-column:3;grid-row:1\}/);
  assert.match(src, /\.pl-tc-top \.pl-time\{grid-column:4;justify-self:end/);
  assert.match(src, /\.pl-tc-meta\{grid-column:2 \/ span 2;grid-row:2/);
  assert.match(src, /\.pl-tc-prog\{grid-column:4;grid-row:2;justify-self:end/);
  const tv = readClientFile('features/tasks/TasksView.tsx');
  const card = sliceBetween(tv, 'className="pl-task-card" key={t.id}', '</div>))}</div>); }');
  assert.ok(!card.includes('pl-spacer'), 'no flex spacer left in the card');
  assert.ok(tv.includes('className="pl-id pl-id-copy"'), 'the id button carries its own class');
  assert.ok(card.indexOf('{idBtn(t)}') > card.indexOf('className="pl-tc-meta"'), 'task id sits on row 2, so it never drifts with the title');
});

/* 2026-12-10 D1=A：环节行一行六栏网格，类型只用图标 */
test('compact node row is a one-line six-column grid and the node kind is an icon only', () => {
  assert.match(src, /\.pl-subrow\.compact\{display:grid;grid-template-columns:16px minmax\(0,1fr\) 16px minmax\(0,96px\) 14px minmax\(56px,auto\)/, 'owner column is capped so the kind-icon column stays aligned across rows');
  assert.match(src, /\.pl-subrow\.compact\{[^}]*height:28px/);
  assert.ok(!/\.pl-subrow\.compact[^}]*flex-wrap:(?!nowrap)/.test(src), 'no wrapping: a single line');
  assert.match(src, /<NodeKindIcon kind=\{n\.kind\} size=\{12\} iconOnly \/>/);
  assert.match(src, /\{iconOnly \? null : <span>\{label\}<\/span>\}/);
  assert.match(src, /\.pl-kind-badge\.icon-only\{[^}]*border:0/);
});

/* ④ 断点类名计算 */
test('breakpoint classes: narrow <520, medium 520-760, wide >760', async () => {
  const { transform } = await import('esbuild');
  const js = (await transform(readFileSync(`${here}src/shared/ui-format.ts`, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022' })).code;
  const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  assert.equal(mod.taskBreakpoint(0), 'narrow');
  assert.equal(mod.taskBreakpoint(382), 'narrow');
  assert.equal(mod.taskBreakpoint(519), 'narrow');
  assert.equal(mod.taskBreakpoint(520), 'medium');
  assert.equal(mod.taskBreakpoint(760), 'medium');
  assert.equal(mod.taskBreakpoint(761), 'wide');
  assert.equal(mod.taskBreakpoint(900), 'wide');
  assert.match(src, /className=\{'pl-tv ' \+ bp\}/, 'pl-tv must carry the breakpoint class');
  assert.match(src, /\.pl-tv\.narrow \.pl-task-card[^{]*\{padding-left:8px;padding-right:8px\}/, 'narrow list padding 12→8px');
  assert.match(src, /\.pl-tv\.narrow \.pl-task-toolbar\{flex-wrap:nowrap/, 'narrow toolbar must be one line');
  assert.match(src, /\.pl-tv\.narrow \.pl-group-head\{padding-left:5px/, 'group head text edge aligns with card edge (0px diff)');
});

/* ⑤ 聚焦按钮（代码内沿用 zen 命名）：三态循环、中文「聚焦」/ 英文 Focus 且不带前置圆点；旧的 Zen 专注列表（空态两按钮）已整体删除 */
test('focus button cycles three modes; old zen list and its copy are gone', () => {
  assert.ok(!src.includes('Zen: only blocked and running nodes'), 'old developer-voice copy removed');
  assert.ok(!/Zen：仅显示/.test(src), 'old zh developer-voice copy removed');
  assert.ok(!src.includes('pl-zen-note') && !src.includes('pl-zen-task') && !src.includes('zenRows'), 'old zen list rendering and styles must be gone');
  for (const gone of ['tasks.zenHint', 'tasks.zenEmpty', 'tasks.zenShowAll', 'tasks.zenExit']) {
    assert.ok(!(gone in dict.zh) && !(gone in dict.en), `old zen copy key must be deleted: ${gone}`);
  }
  // 2026-12-15 反馈：ZEN 改名「聚焦」（en：Focus），不再带前置圆点
  assert.equal(dict.zh['tasks.zen'], '聚焦');
  assert.equal(dict.en['tasks.zen'], 'Focus');
  const zenBtn = sliceBetween(src, "className={'pl-zen' + (on ? ' on ' + mode : '')}", '</button>');
  assert.ok(zenBtn.includes('<span className="lbl">') && !zenBtn.includes('dot'), 'zen button must not render the leading dot');
  assert.match(zenBtn, /aria-pressed=\{on\}/, 'zen button exposes aria-pressed');
  assert.match(src, /modeText = on \? tr\(ZEN_MODE_LABEL\[mode\]\) : ''/, 'active mode text comes from the dictionary');
  assert.match(zenBtn, /aria-label=\{on \? `\$\{tr\('tasks\.zen'\)\} · \$\{modeText\}` : tr\('tasks\.zen'\)\}/, 'aria-label names the active mode');
  assert.ok(!src.includes('.pl-zen .dot'), 'zen dot stylesheet rule must be gone');
});

/* T1 列表可滚：flex 压缩修复 + 滚动容器不变 */
test('T1: groups no longer flex-shrink; scroll stays on .pl-task-main', () => {
  assert.match(src, /\.pl-task-main\{[^}]*overflow:auto/, 'scroll container unchanged');
  assert.match(src, /\.pl-task-main \.pl-tv > \*\{flex:0 0 auto\}/, 'direct children must not shrink');
  assert.match(src, /\.pl-task-main \.pl-tv\{[^}]*flex:1;min-height:0/, 'tv still fills the pane');
});

/* T4/T5：搜索满宽一行；⋯ 菜单整块删除 */
test('T4/T5: search full-width row; ⋯ menu deleted from task toolbar', () => {
  assert.match(src, /\.pl-task-search\{flex:1 1 auto;min-width:0;width:100%\}/, 'search input fills the row');
  assert.match(src, /<div className="pl-task-searchrow"><input className="pl-input pl-task-search"[\s\S]{0,400}?\/><\/div>/, 'search row always rendered');
  const toolbar = sliceBetween(src, '<div className="pl-task-toolbar">', '{colOpen ? <EscapeCatch');
  assert.ok(!toolbar.includes("toolsOpen"), '⋯ button must be gone');
  assert.ok(!toolbar.includes("tr('common.search')"), 'duplicate Search menu item must be gone');
  assert.ok(!src.includes('setToolsOpen') && !src.includes('setSearchOpen'), 'searchOpen/toolsOpen state removed');
});

/* D6：展开/折叠改纯图标按钮 */
test('D6: expand/collapse are icon buttons with titles', () => {
  const toolbar = sliceBetween(src, '<div className="pl-task-toolbar">', '{colOpen ? <EscapeCatch');
  assert.ok(toolbar.includes('className="pl-button pl-icon-btn"'), 'icon buttons');
  /* 2026-12-08 Geeson：原三角图标不好看，换 lucide 双箭头 —— 向下＝展开、向上＝折叠。 */
  assert.match(toolbar, /title=\{tr\('common\.expandAll'\)\}[\s\S]*?<ChevronsIcon up=\{false\} \/>/, 'expand = chevrons-down + title');
  assert.match(toolbar, /title=\{tr\('tasks\.collapseToTasks'\)\}[\s\S]*?<ChevronsIcon up=\{true\} \/>/, 'collapse = chevrons-up + title');
  assert.match(src, /function ChevronsIcon\(|const ChevronsIcon = \(/, 'ChevronsIcon must exist');
});

/* G3：品牌图标 16px，narrow 只图标、wide 图标+PiLine */
test('G3: 16px PiLine icon in header; compact keeps icon only', () => {
  assert.match(src, /<div className="pl-brand"><Icon size=\{16\} \/>/, 'brand uses the shared Icon component');
  assert.ok(!src.includes('pl-mark'), 'old letter-P mark removed');
  assert.match(src, /\.pl-root\.compact \.pl-brand h1\{display:none\}/, 'compact shows icon only');
  assert.ok(!/\.pl-root\.compact \.pl-brand\{display:none\}/.test(src), 'brand must not be hidden entirely');
  assert.match(src, /\.pl-brand>svg[^{]*\{flex:none/, 'icon styled via currentColor');
});

/* G2：meta.totals 与新键同步；禁相对时间键残留于界面漏斗 */
test('G2: dictionary totals updated and new keys present', () => {
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh);
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en);
  for (const k of ['common.none', 'tasks.currentNode', 'workflows.scopeOwn', 'workflows.scopeGlobal', 'workflows.statusDraft', 'workflows.statusPublished', 'workflows.readyToPublish']) {
    assert.ok(dict.zh[k] && dict.en[k], `key missing: ${k}`);
  }
  assert.equal(dict.zh['common.none'], '无');
  assert.equal(dict.en['common.none'], 'None');
});
