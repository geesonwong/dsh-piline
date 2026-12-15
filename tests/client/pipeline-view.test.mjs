/* 守卫：任务页「流水线视图」的接线、文案与样式。
   ① 产物：lib/client.js 里有「列表 / 流水线」切换与 pipeline.* 文案键、看板结构；
   ② 源码：TasksView 把「已按工具栏筛选过的 visible」原样交给 PipelineView（不另做一套筛选），视图模式与所选工作流进工作区偏好；
   ③ 字典：pipeline.* 键 zh/en 成对、英文值无中文、不自造状态词；
   ④ 样式：进 tasks.css（不新增第 7 份全局 CSS），列最小宽度在 180–220px，流水线样式块无硬编码色值 / 字号。
   纯逻辑（列顺序 / 可选环节 / 落列 / 排序）的行为守卫在 tests/unit/pipeline-layout.test.mjs。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readClientFile, readClientCss, usesI18nKey } from '../fixtures/client-source.mjs';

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

test('pipeline bundle: lib/client.js 里有「列表 / 流水线」切换、pipeline.* 文案键与看板结构', () => {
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
});

test('pipeline source: PipelineView 不另做筛选、不自造状态词，用户可见文案只走字典', () => {
  assert.ok(!/taskMatches\(|TASK_STATUS_FILTERS|attFilters|setQuery\(/.test(pv), 'PipelineView must not re-implement toolbar filtering');
  assert.match(pv, /\{ statusText, taskStatusExtra, pressable \} from '\.\.\/\.\.\/lib\/format'/, 'status words must come from the shared status wordbook via format helpers');
  assert.match(pv, /statusTone\(st\)/, 'status tone must come from shared/status statusTone');
  assert.match(pv, /ATTENTION_LABEL\[k as keyof typeof ATTENTION_LABEL\]/, 'attention badge titles must use the shared attention labels');
  /* 注释之外整文件扫中文：字符串字面量与 JSX 文本都算用户可见文案。 */
  assert.ok(!CJK.test(stripComments(pv)), 'hardcoded Chinese outside comments in PipelineView.tsx');
  for (const lit of literals(pv)) assert.ok(!CJK.test(lit), `hardcoded Chinese literal in PipelineView.tsx: ${lit}`);
  assert.match(pv, /import React, \{ useMemo \} from 'react';/, 'component must use Classic JSX with the single host React import');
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
  assert.equal(dict.zh['pipeline.viewPipeline'], '流水线');
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh);
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en);
});

test('pipeline style: 进 tasks.css，不新增全局样式表；列宽 180–220px；样式块无硬编码色值 / 字号', () => {
  const cssFiles = readdirSync(new URL('../../src/client/styles/', import.meta.url)).filter(f => f.endsWith('.css'));
  assert.equal(cssFiles.length, 6, 'no 7th global stylesheet');
  const blockStart = tasksCss.indexOf('/* 任务页流水线视图');
  assert.ok(blockStart > 0, 'pipeline style block must live in tasks.css');
  const block = tasksCss.slice(blockStart);
  assert.ok(block.includes('.pl-pipe-board{') && block.includes('.pl-pipe-col{') && block.includes('.pl-pipe-col.optional{') && block.includes('.pl-pipe-col.active{'), 'board / column / optional / active rules must exist');
  const minW = Number((block.match(/\.pl-pipe-col\{[^}]*?min-width:(\d+)px/) || [])[1]);
  assert.ok(minW >= 180 && minW <= 220, `column min-width must stay within 180–220px, got ${minW}`);
  assert.match(block, /\.pl-pipe-col\.optional\{border-style:dashed\}/, 'optional columns must be dashed');
  assert.match(block, /max-height:60vh;overflow-y:auto/, 'column body must scroll vertically on its own');
  assert.match(block, /\.pl-pipe-board\{[^}]*overflow-x:auto/, 'the whole board must scroll horizontally');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block), 'no hardcoded color values in the pipeline style block');
  assert.ok(!/font-size:\s*\d+(?:\.\d+)?px/.test(block), 'no hardcoded font-size in the pipeline style block');
  assert.ok(!/rgba?\(/.test(block), 'no raw rgb()/rgba() colors in the pipeline style block');
  assert.ok(readClientCss().includes('.pl-pipe-card'), 'pipeline card style must be part of the client CSS set');
});
