/* 守卫：任务页「看板视图」（代码内沿用 pipeline 命名）的接线、文案与样式。
   ① 产物：lib/client.js 里有「列表 / 看板」切换与 pipeline.* 文案键、看板结构；
   ② 源码：TasksView 把「已按工具栏筛选过的 visible」原样交给 PipelineView（不另做一套筛选），视图模式与所选工作流进工作区偏好，切换控件在展开按钮左侧；
       空环节列折叠成窄槽（点列头展开 / 再点折叠，手动展开的列记在组件内 state）；
   ③ 字典：pipeline.* 键 zh/en 成对、英文值无中文、不自造状态词、用户可见文案不再出现「流水线」；
   ④ 样式：进 tasks.css（不新增第 7 份全局 CSS），列最小宽度在 150–170px（160 档），空列不渲染占位块，看板贴底（列内不再 60vh），样式块无硬编码色值 / 字号。
   纯逻辑（列顺序 / 可选环节 / 落列 / 排序）的行为守卫在 tests/unit/pipeline-layout.test.mjs。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readClientFile, readClientCss, usesI18nKey, sliceBetween } from '../fixtures/client-source.mjs';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));
const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');
const tv = readClientFile('features/tasks/TasksView.tsx');
const pv = readClientFile('features/tasks/PipelineView.tsx');
const cells = readClientFile('components/TaskCells.tsx');
const layout = readClientFile('features/tasks/pipelineLayout.ts');
const tasksCss = readClientFile('styles/tasks.css');
const PIPELINE_KEYS = Object.keys(dict.zh).filter(k => k.startsWith('pipeline.'));
const CJK = /[\u4e00-\u9fff]/;
/* 去掉块注释与行注释：注释里允许中文，其余位置（字符串字面量、JSX 文本）出现的中文都算硬编码文案。 */
const stripComments = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const literals = src => [...stripComments(src).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map(m => m[1] ?? m[2] ?? m[3]).filter(Boolean);

test('pipeline bundle: lib/client.js 里有「列表 / 看板」切换、pipeline.* 文案键与看板结构', () => {
  assert.ok(bundle.length > 1000, 'bundle must be non-empty (otherwise this guard is vacuous)');
  for (const key of ['pipeline.viewList', 'pipeline.viewPipeline', 'pipeline.optional', 'pipeline.other', 'pipeline.emptyColumn', 'pipeline.workflowNone']) {
    assert.ok(bundle.includes(`"${key}"`), `bundle must carry i18n key ${key}`);
    assert.ok(bundle.includes(dict.zh[key]) && bundle.includes(dict.en[key]), `bundle must embed zh and en values of ${key}`);
  }
  assert.match(bundle, /className: "pl-seg", role: "group", "aria-label": tr\("pipeline\.viewLabel"\)/, 'the list/pipeline segmented control must be in the bundle');
  assert.match(bundle, /"aria-pressed": view === "pipeline"/, 'pipeline toggle must expose aria-pressed');
  assert.match(bundle, /pl-pipe-board/, 'pipeline board must be in the bundle');
  assert.match(bundle, /pl-pipe-col/, 'pipeline columns must be in the bundle');
  assert.match(bundle, /\(PipelineView, \{ tasks: visible, graphs: state\.graphs \|\| \[\], agents, preferredId: pipeGraph/, 'TasksView must hand the filtered `visible` list to PipelineView (no `columns`: the board no longer follows the column setting)');
  assert.ok(!bundle.includes('"pipeline.viewPipeline": "流水线"') && !bundle.includes('"pipeline.viewPipeline": "Pipeline"'), 'the old 流水线 / Pipeline wording must not be embedded');
});

test('pipeline source: TasksView 只加切换与渲染分支，视图模式与所选工作流按工作区持久化（缺省 list）', () => {
  assert.match(tv, /import \{ PipelineView \} from '\.\/PipelineView';/, 'TasksView must import PipelineView');
  assert.match(tv, /useState<string>\(\(\) => \(boot\.view === 'pipeline' \? 'pipeline' : 'list'\)\)/, 'view mode must boot from stored prefs and default to list');
  assert.match(tv, /typeof boot\.pipelineGraph === 'string' \? boot\.pipelineGraph : ''/, 'selected workflow must boot from stored prefs');
  const save = tv.slice(tv.indexOf('saveWtPrefs(wsId, {'), tv.indexOf('openNodes]);'));
  assert.match(save, /\bview, pipelineGraph: pipeGraph/, 'view and selected workflow must be persisted with the other workspace prefs');
  assert.match(tv, /view === 'pipeline' \? <PipelineView tasks=\{visible\} graphs=\{state\.graphs \|\| \[\]\} agents=\{agents\} preferredId=\{pipeGraph\}/, 'pipeline mode must render on the same filtered task list as list mode (no columns prop: the column setting only governs the list view)');
  assert.match(tv, /preferredId=\{pipeGraph\} onSelect=\{setPipeGraph\} openTask=\{openTask\}/, 'workflow selection, persisted id and task opening must be wired');
  assert.match(tv, /aria-pressed=\{view === 'pipeline'\} onClick=\{\(\) => setView\('pipeline'\)\}>\{tr\('pipeline\.viewPipeline'\)\}/, 'pipeline segment button must toggle the view');
  assert.match(tv, /aria-pressed=\{view === 'list'\} onClick=\{\(\) => setView\('list'\)\}>\{tr\('pipeline\.viewList'\)\}/, 'list segment button must toggle the view');
  for (const key of PIPELINE_KEYS) assert.ok(usesI18nKey(tv + pv, key) || usesI18nKey(layout, key), `pipeline key ${key} must be referenced by the client`);
  /* 切换控件位置：spacer 之后、全部展开按钮左侧；新建任务按钮之后直到工具栏结束不再有 pl-seg。 */
  const toolbar = sliceBetween(tv, '<div className="pl-task-toolbar">', '{colOpen ? <EscapeCatch');
  const spacerAt = toolbar.indexOf('<span className="pl-spacer" />'), segAt = toolbar.indexOf('{viewSeg}'), newTaskAt = toolbar.indexOf('<button className="pl-button primary" disabled={busy} onClick={createTask}>'), expandAt = toolbar.indexOf('<button className="pl-button pl-icon-btn" title={tr(\'common.expandAll\')}');
  assert.ok(spacerAt > 0 && segAt > spacerAt && expandAt > segAt && newTaskAt > expandAt, 'list/board switch: spacer < switch < expand-all < new task');
  assert.ok(!toolbar.slice(newTaskAt).includes('pl-seg'), 'nothing after the new-task button is a segmented control');
});

test('pipeline source: 空环节列折叠成窄槽，列头点击展开 / 折叠，手动展开的列记在组件内 state（不持久化）', () => {
  assert.match(pv, /const \[openedEmpty, setOpenedEmpty\] = useState<Set<string>>\(\(\) => new Set\(\)\);/, 'manually opened empty columns live in component state only');
  assert.match(pv, /folded = empty && !openedEmpty\.has\(key\)/, 'a column is folded exactly when it has no cards and was not opened by hand');
  assert.match(pv, /n\.has\(key\) \? n\.delete\(key\) : n\.add\(key\)/, 'clicking an empty column head toggles it');
  assert.match(pv, /\+ \(folded \? ' folded' : ''\)\} data-col=\{key\}/, 'the folded class is driven by the same condition');
  assert.match(pv, /const head = empty\n/, 'the head is clickable exactly for empty columns')
  assert.match(pv, /<button type="button" className="pl-pipe-col-head" aria-expanded=\{!folded\}[^\n]*onClick=\{\(\) => toggleEmpty\(key\)\}>\{headInner\}<\/button>/, 'the empty column head is the expand / collapse switch');
  assert.match(pv, /: <div className="pl-pipe-col-head">\{headInner\}<\/div>;/, 'columns with cards keep a plain, non-clickable head');
  assert.match(pv, /<span className="pl-pipe-count">\{folded \? list\.length : pluralText\(/, 'a folded slot shows the bare count');
  assert.match(pv, /<div className="pl-pipe-body">\{list\.length \?[\s\S]*?\) : null\}<\/div>\n    <\/div>\);/, 'the column body renders cards or nothing: an empty column (folded or expanded) has no placeholder / empty container');
  assert.match(pv, /title=\{folded \? `\$\{name\} · \$\{tr\('pipeline\.emptyColumn'\)\}` : `\$\{name\} · \$\{tr\('pipeline\.emptyColumn'\)\}`\}/, 'the empty column head tooltip says “name · No tasks” in both states');
  assert.match(pv, /<span className="pl-pipe-col-name" title=\{nameTitle\}>/, 'the (possibly truncated) node name keeps its full-name title');
  assert.ok(!/openedEmpty/.test(tv) && !/saveWtPrefs[^;]*openedEmpty/.test(pv), 'fold state is never persisted');
  /* 状态只在 PipelineView 内；工作流切换 / 筛选变化不会重挂组件（TasksView 只渲染一个 PipelineView，不按 key 重建）。 */
  assert.ok(!/<PipelineView[^>]*key=/.test(tv), 'PipelineView is not re-keyed, so manual opens survive workflow / filter changes');
});

test('pipeline source: PipelineView 不另做筛选、不自造状态词，用户可见文案只走字典', () => {
  assert.ok(!/taskMatches\(|TASK_STATUS_FILTERS|attFilters|setQuery\(/.test(pv), 'PipelineView must not re-implement toolbar filtering');
  assert.match(pv, /\{ PriorityCell, StatusCell, TimeCell \} from '\.\.\/\.\.\/components\/TaskCells'/, 'status / priority / time cells are the shared TaskCells, not a pipeline copy');
  assert.match(pv, /import \{ pressable, owner \} from '\.\.\/\.\.\/lib\/format';/, 'the slot owner comes from the shared owner() helper; the current node is no longer read');
  assert.match(pv, /'pl-pipe-card st-' \+ statusTone\(st\)/, 'status tone must come from shared/status statusTone');
  /* 看板与列表同一批任务：TasksView 只算一次 visible，两种视图都吃它；看板只按所选工作流在这批任务里分组，不补集、不读全量任务（已归档等列表里没有的任务看板里也没有）。 */
  assert.match(tv, /const visible = tasks\.filter\(\(t: any\) => matchesTaskFilter\(t, statusSet, zenMode\) && taskMatches\(t, q\)\);/, 'visible is computed once for both views');
  assert.match(pv, /const own = opt \? tasks\.filter\(\(t: any\) => String\(t\?\.graphId\) === selected\) : \[\];/, 'the board only groups the handed-in tasks by the selected workflow');
  assert.ok(!/state\.tasks|archived|archivedAt/.test(pv), 'the board never reaches for the full task list');
  assert.match(pv, /ATTENTION_LABEL\[k as keyof typeof ATTENTION_LABEL\]/, 'attention badge titles must use the shared attention labels');
  /* 注释之外整文件扫中文：字符串字面量与 JSX 文本都算用户可见文案。 */
  assert.ok(!CJK.test(stripComments(pv)), 'hardcoded Chinese outside comments in PipelineView.tsx');
  for (const lit of literals(pv)) assert.ok(!CJK.test(lit), `hardcoded Chinese literal in PipelineView.tsx: ${lit}`);
  assert.match(pv, /import React, \{ useMemo, useState \} from 'react';/, 'component must use Classic JSX with the single host React import');
  assert.ok(!/require\(['"]react['"]\)/.test(pv), 'no extra require("react")');
});

test('pipeline dictionary: pipeline.* 键 zh/en 成对、非空、英文值无中文、不自造状态词、totals 同步', () => {
  const zhKeys = Object.keys(dict.zh).filter(k => k.startsWith('pipeline.')), enKeys = Object.keys(dict.en).filter(k => k.startsWith('pipeline.'));
  assert.ok(zhKeys.length >= 10, 'pipeline.* namespace must exist');
  assert.deepEqual(enKeys.sort(), zhKeys.sort());
  for (const key of zhKeys) {
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty value for ${key}`);
    assert.ok(!CJK.test(dict.en[key]), `Chinese residue in English value of ${key}`);
    for (const v of [dict.zh[key], dict.en[key]]) assert.ok(!/进行中|已完成|未开始|已终止|暂停|Running|Completed|Terminated|Paused/.test(v), `pipeline copy must not coin status words (${key})`);
  }
  assert.equal(dict.zh['pipeline.viewList'], '列表');
  assert.equal(dict.zh['pipeline.viewPipeline'], '看板');
  assert.equal(dict.en['pipeline.viewPipeline'], 'Board');
  for (const key of zhKeys) assert.ok(!/流水线/.test(dict.zh[key]) && !/[Pp]ipeline/.test(dict.en[key]), `user-visible pipeline copy must say 看板 / board, not 流水线 / Pipeline: ${key}`);
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh);
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en);
});

test('pipeline style: 进 tasks.css，不新增全局样式表；列宽 150–170px、窄槽 38px；空列无占位块；看板贴底、列内不再限高；空列窄槽；样式块无硬编码色值 / 字号', () => {
  const cssFiles = readdirSync(new URL('../../src/client/styles/', import.meta.url)).filter(f => f.endsWith('.css'));
  assert.equal(cssFiles.length, 6, 'no 7th global stylesheet');
  const blockStart = tasksCss.indexOf('/* 任务页看板视图');
  assert.ok(blockStart > 0, 'pipeline style block must live in tasks.css');
  const block = tasksCss.slice(blockStart);
  assert.ok(block.includes('.pl-pipe-board{') && block.includes('.pl-pipe-col{') && block.includes('.pl-pipe-col.optional{') && block.includes('.pl-pipe-col.active{'), 'board / column / optional / active rules must exist');
  const minW = Number((block.match(/\.pl-pipe-col\{[^}]*?min-width:(\d+)px/) || [])[1]);
  assert.ok(minW >= 150 && minW <= 170, `column min-width must stay within 150–170px, got ${minW}`);
  assert.match(block, /\.pl-pipe-col\{flex:1 0 160px;min-width:160px;max-width:288px;/, 'basis / min / max are the 160 / 160 / 288 tier (was 200 / 200 / 360)');
  assert.match(block, /\.pl-pipe-col\.optional\{border-style:dashed\}/, 'optional columns must be dashed');
  /* 看板贴底：外层滚动容器仍是 .pl-task-main，但看板模式下 .pl-tv 自己不滚（不出第二条滚动条）；board 吃满剩余高度，列跟随 board，列内 body 溢出时自己纵向滚。 */
  assert.match(block, /\.pl-task-main \.pl-tv-pipe\{overflow:hidden\} \.pl-task-main \.pl-tv-pipe > \.pl-pipe\{flex:1 1 auto;min-height:0\}/, 'board fills the remaining height and the tv stops scrolling in board mode');
  assert.match(block, /\.pl-pipe-board\{[^}]*align-items:stretch;[^}]*flex:1 1 auto;[^}]*min-height:0;[^}]*overflow-x:auto/, 'the board stretches its columns, takes the remaining height and scrolls horizontally');
  assert.match(block, /\.pl-pipe-col\{[^}]*max-height:100%;[^}]*min-height:0;[^}]*\}/, 'columns follow the board height');
  assert.match(block, /\.pl-pipe-body\{[^}]*flex:1 1 auto;min-height:0;overflow-y:auto/, 'column body scrolls vertically on its own');
  assert.ok(!/max-height:\d+vh|max-height:60vh|min-height:96px/.test(block), 'no viewport-based height cap is left in the board');
  assert.match(block, /\.pl-pipe-col\.folded\{flex:0 0 38px;min-width:38px;max-width:38px\}/, 'a folded empty column is a 38px slot (4/5 of the old 48px)');
  assert.match(block, /\.pl-pipe-col\.folded \.pl-pipe-col-head\{position:relative;flex:1 1 auto;min-height:0;[^}]*\}/, 'the slot head fills the column height and anchors the count');
  assert.match(block, /\.pl-pipe-col\.folded \.pl-pipe-col-name\{flex:1 1 auto;min-height:0;writing-mode:vertical-rl;white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/, 'a long node name truncates with an ellipsis instead of stretching the slot');
  assert.match(block, /\.pl-pipe-col\.folded \.pl-pipe-count\{position:absolute;left:50%;bottom:var\(--pl-space-2\);transform:translateX\(-50%\);[^}]*writing-mode:vertical-rl/, 'the count is pinned to the slot bottom at a fixed position');
  assert.match(block, /\.pl-pipe-col\.folded \.pl-pipe-body\{display:none\}/, 'a folded slot renders no body');
  assert.ok(!/\.pl-pipe-ph/.test(block) && !/\.pl-pipe-ph/.test(readClientCss()), 'the white placeholder block style is gone');
  assert.ok(!/pl-pipe-ph/.test(pv) && !/className="pl-pipe-ph"/.test(bundle), 'no placeholder block is rendered for an empty column (folded or expanded)');
  assert.match(block, /\.pl-pipe-col\.folded \.pl-pipe-col-head\{[^}]*flex:1 1 auto;[^}]*\}/, 'the slot fills the column height');
  assert.match(tv, /className=\{'pl-tv ' \+ bp \+ \(view === 'pipeline' \? ' pl-tv-pipe' : ''\)\}/, 'the board-mode class is only added in board mode');
  assert.match(tasksCss, /\.pl-task-main \.pl-tv\{[^}]*flex:1;min-height:0\} \.pl-task-main \.pl-tv > \*\{flex:0 0 auto\}/, 'list mode keeps its own layout (children never shrink)');
  assert.ok(!/\.pl-task-main \.pl-tv\{[^}]*overflow:hidden/.test(tasksCss), 'list mode does not get the board overflow rule');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block), 'no hardcoded color values in the pipeline style block');
  assert.ok(!/font-size:\s*\d+(?:\.\d+)?px/.test(block), 'no hardcoded font-size in the pipeline style block');
  assert.ok(!/rgba?\(/.test(block), 'no raw rgb()/rgba() colors in the pipeline style block');
  assert.ok(readClientCss().includes('.pl-pipe-card'), 'pipeline card style must be part of the client CSS set');
});

/* 2026-12-15 定稿：看板卡片字段固定，不再读「显示」列设置；负责人挪到环节列头。 */
test('pipeline card: fixed three rows, never reads the column setting, no stage / progress / owner on the card', () => {
  /* 不读 columns：没有 columns prop、没有 TASK_COLUMN_IDS；TasksView 也不传。 */
  assert.ok(!/props\.columns|TASK_COLUMN_IDS|columns=\{/.test(pv) && !/\bcolumns\b/.test(stripComments(pv).replace(/template\.columns|columns: \[\]/g, '')), 'PipelineView never reads a columns setting (the only `columns` left are the workflow column template)');
  assert.ok(!/columns=\{columns\}/.test(tv.slice(tv.indexOf('<PipelineView'))), 'TasksView must not pass columns to PipelineView');
  for (const gone of ['TaskProgress', 'taskCurrentNode', 'nodeDisplayStatus', 'pl-tt-cur', 'pl-task-progress', "'stage'", "'progress'"]) assert.ok(!pv.includes(gone), `the card no longer renders ${gone}`);
  const card = sliceBetween(pv, "const st = taskStatusOf(t), flags", 'const attTitle =');
  /* 第一行：编号（复制）+ 标题，单行；第二行：版本 / 优先级 / 模块，没值不占位；第三行：状态 + 关注标记数 + 更新时间。 */
  assert.match(card, /if \(t\.cycle\) meta\.push\(<span key="cycle" className="pl-pipe-chip" title=\{t\.cycle\}>\{t\.cycle\}<\/span>\);/, 'cycle is a chip only when present');
  assert.match(card, /const pri = PriorityCell\(\{ priority: t\.priority \}\); if \(pri\) meta\.push\(pri\);/, 'priority uses the shared PriorityCell and is skipped when empty');
  assert.match(card, /if \(t\.module\) meta\.push\(<span key="module" className="pl-pipe-chip" title=\{t\.module\}>\{t\.module\}<\/span>\);/, 'module is a chip only when present');
  assert.match(pv, /<div className="pl-pipe-row head">\s*<button type="button" className="pl-id pl-id-copy pl-pipe-id" title=\{tr\('tasks\.copyIdTitle'\)\} aria-label=\{tr\('tasks\.copyIdAria', \{ id: t\.displayId \}\)\} onClick=\{e => \{ e\.stopPropagation\(\); if \(copyId\) copyId\(t\); \}\}>\{t\.displayId\}<\/button>\s*<span className="pl-pipe-title">\{t\.title\}<\/span>\s*<\/div>/, 'row 1: the copy button plus the title on one line');
  assert.match(pv, /\{meta\.length \? <div className="pl-pipe-row meta">\{meta\}<\/div> : null\}/, 'row 2: cycle / priority / module only when at least one has a value');
  assert.match(pv, /<div className="pl-pipe-foot"><StatusCell row=\{t\} size=\{13\} \/>\{flags\.length \? <span className="pl-pipe-att" title=\{attTitle\}>\{flags\.length\}<\/span> : null\}<span className="pl-pipe-time"><TimeCell at=\{t\.updatedAt\} \/><\/span><\/div>/, 'row 3: shared StatusCell (status + extra), attention count, right-aligned TimeCell');
  assert.match(pv, /className=\{'pl-pipe-card st-' \+ statusTone\(st\) \+ \(flags\.length \? ' att' : ''\)\} \{\.\.\.pressable\(\(\) => openTask\(t\), \{ 'aria-label': t\.title \}\)\} title=\{t\.title\}/, 'the card always exposes the full title through aria-label and title');
  assert.match(pv, /ATTENTION_LABEL\[k as keyof typeof ATTENTION_LABEL\]/, 'attention badge titles must use the shared attention labels');
  assert.match(cells, /export const StatusCell = \(\{ row, size \}: any\) => \{\s*const st = row\.displayStatus \|\| row\.status, extra = row\.displayStatus \? '' : taskStatusExtra\(row\);/, 'the shared StatusCell appends taskStatusExtra (e.g. 暂停中 · 收尾中)');
  /* 列表行 taskCell 仍用 TaskCells：两处只保留一份取值。 */
  assert.match(tv, /import \{ TimeCell, StatusCell, PriorityCell \} from '\.\.\/\.\.\/components\/TaskCells';/, 'TasksView imports the shared cells');
  assert.ok(!/const TimeCell =|const StatusCell =/.test(tv), 'TasksView no longer defines its own copies');
  for (const k of ['pl-pipe-row', 'pl-pipe-title', 'pl-pipe-foot', 'pl-pipe-chip', 'pl-pipe-id', 'pl-pipe-att', 'pl-pipe-time', 'pl-pipe-owners']) assert.ok(bundle.includes(k), `bundle carries ${k}`);
  assert.ok(!bundle.includes('pl-pipe-foot .pl-task-progress'), 'the progress bar style is gone from the bundle');
});

test('pipeline slot head: one owner when every card shares the L1, an avatar stack when they differ, none for an empty column, none in a folded slot', () => {
  assert.match(pv, /const leads = headLeads\(list\);/, 'the slot owner is derived from the cards of that column');
  assert.match(pv, /\{!folded && leads \? leads : null\}/, 'a folded slot renders only the name and the count: no owner');
  assert.match(pv, /if \(!ids\.length\) return null;/, 'an empty column (or one with no owner anywhere) renders no owner');
  assert.match(pv, /if \(ids\.length === 1\) return <span className="pl-pipe-owner" title=\{names\}>\{owner\(agOf\(ids\[0\]\), null, 14\)\}<\/span>;/, 'a single L1 → the shared owner() helper (avatar + name, name in title)');
  assert.match(pv, /return <span className="pl-pipe-owner pl-pipe-owners" title=\{names\}>\{ids\.slice\(0, 3\)\.map\(\(id: string\) => <Avatar key=\{id\} agent=\{agOf\(id\)\} size=\{14\} \/>\)\}<\/span>;/, 'several L1s → at most three stacked avatars, title lists every name');
  assert.match(pv, /\.join\(' · '\);\s*if \(ids\.length === 1\)/, 'the title joins all owner names');
  assert.match(pv, /import \{ columnTemplate, placeTasks, compareByRank, pipelineWorkflows, pickWorkflow, columnLeadIds, PIPELINE_OTHER \} from '\.\/pipelineLayout';/, 'owner ids come from the pure columnLeadIds helper');
  assert.match(layout, /const n = \(Array\.isArray\(t\?\.nodes\) \? t\.nodes : \[\]\)\.find\(\(x: any\) => x\?\.nodeRole === 'normal' && str\(x\?\.assigneeAgentId\)\);/, 'owner fallback = the first business node with an assignee (same rule as the list leadOf)');
  assert.match(tv, /const leadOf = \(t: any\) => agents\.get\(t\.l1AgentId\) \|\| agents\.get\(taskNormalNodes\(t\)\.find\(\(n: any\) => n\.assigneeAgentId\)\?\.assigneeAgentId\);/, 'the list leadOf keeps the same rule');
  assert.match(tasksCss, /\.pl-pipe-col\.folded \.pl-pipe-col-head\{position:relative;flex:1 1 auto;min-height:0;[^}]*flex-direction:column/, 'a folded slot stacks vertically: no room for an owner');
});

test('pipeline card style: compact padding / gap / title size, no fixed height, rows never wrap, 160px column kept', () => {
  const block = tasksCss.slice(tasksCss.indexOf('/* 任务页看板视图'));
  assert.match(block, /\.pl-pipe-card\{display:flex;flex-direction:column;gap:2px;min-width:0;padding:6px var\(--pl-space-2\);/, 'card padding is 6px / space-2 and the row gap is 2px');
  assert.match(block, /\.pl-pipe-title\{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;[^}]*font-size:var\(--pl-font-xs\);font-weight:650;line-height:16px\}/, 'the title takes the rest of row 1 and truncates on one line');
  assert.match(block, /\.pl-pipe-row\{display:flex;align-items:center;gap:4px;min-width:0;flex-wrap:nowrap;overflow:hidden\}/, 'rows never wrap and clip instead of growing the card');
  assert.match(block, /\.pl-pipe-row\.meta\{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/, 'row 2 (cycle / priority / module) is a single line that ellipsizes as a whole');
  assert.match(block, /\.pl-pipe-chip\{display:inline-block;vertical-align:middle;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;[^}]*font-size:var\(--pl-font-micro\)/, 'cycle / module chips are single-line micro capsules');
  assert.match(block, /\.pl-pipe-id\{flex:none;height:16px;padding:0 4px;/, 'the id chip is 16px tall');
  assert.match(block, /\.pl-pipe-time\{flex:none;margin-left:auto;white-space:nowrap;/, 'the updated time is pinned to the right of row 3');
  assert.match(block, /\.pl-pipe-owners\{flex:none;display:inline-flex;align-items:center\}\n\.pl-pipe-owners > \* \+ \*\{margin-left:-4px\}/, 'several slot owners stack with a 4px overlap');
  assert.match(block, /\.pl-pipe-owner\{flex:0 1 auto;max-width:45%;min-width:0;display:inline-flex;overflow:hidden\}/, 'the slot owner may shrink (name truncates, avatar stays) but never grows past 45% of the head');
  assert.ok(!/\.pl-pipe-card\{[^}]*height:\d/.test(block) && !/\.pl-pipe-(?:card|row|title|foot|time)\{[^}]*min-height:\d/.test(block), 'the card has no fixed or minimum height: its height follows the rendered rows');
  assert.ok(!/pl-task-progress/.test(block), 'no progress bar rule is left in the board block');
  assert.match(block, /\.pl-pipe-col\{flex:1 0 160px;min-width:160px;max-width:288px;/, 'column tier unchanged (160 / 160 / 288)');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block) && !/font-size:\s*\d+(?:\.\d+)?px/.test(block), 'tokens only');
});
