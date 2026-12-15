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
  assert.match(bundle, /\(PipelineView, \{ tasks: visible, graphs: state\.graphs \|\| \[\], agents, preferredId: pipeGraph/, 'TasksView must hand the filtered `visible` list to PipelineView');
  assert.ok(!bundle.includes('"pipeline.viewPipeline": "流水线"') && !bundle.includes('"pipeline.viewPipeline": "Pipeline"'), 'the old 流水线 / Pipeline wording must not be embedded');
});

test('pipeline source: TasksView 只加切换与渲染分支，视图模式与所选工作流按工作区持久化（缺省 list）', () => {
  assert.match(tv, /import \{ PipelineView \} from '\.\/PipelineView';/, 'TasksView must import PipelineView');
  assert.match(tv, /useState<string>\(\(\) => \(boot\.view === 'pipeline' \? 'pipeline' : 'list'\)\)/, 'view mode must boot from stored prefs and default to list');
  assert.match(tv, /typeof boot\.pipelineGraph === 'string' \? boot\.pipelineGraph : ''/, 'selected workflow must boot from stored prefs');
  const save = tv.slice(tv.indexOf('saveWtPrefs(wsId, {'), tv.indexOf('openNodes]);'));
  assert.match(save, /\bview, pipelineGraph: pipeGraph/, 'view and selected workflow must be persisted with the other workspace prefs');
  assert.match(tv, /view === 'pipeline' \? <PipelineView tasks=\{visible\} graphs=\{state\.graphs \|\| \[\]\}/, 'pipeline mode must render on the same filtered task list as list mode');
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
  assert.match(pv, /\{ statusText, taskStatusExtra, pressable \} from '\.\.\/\.\.\/lib\/format'/, 'status words must come from the shared status wordbook via format helpers');
  assert.match(pv, /statusTone\(st\)/, 'status tone must come from shared/status statusTone');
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
