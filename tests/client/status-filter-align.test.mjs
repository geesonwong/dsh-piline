/* 任务页筛选栏替换（状态多选下拉 + ZEN 三态）的源码守卫：
   - 工具栏只剩「状态」下拉与 ZEN 两个筛选控件，旧的状态分段 / 关注标记分段 / 旧 Zen 列表全部删除；
   - 状态下拉：悬停开、移出延迟关、点击外部与 Esc 关，面板只有真实内容（R7，不挂遮罩）；
   - 偏好只写新字段 statusSet / zenMode；空态「清除筛选」把两个控件一起复位；
   - 被删字典键不再出现在客户端源码与产物里。纯文件读取，不跑浏览器。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const src = readClientSource();
const tv = readClientFile('features/tasks/TasksView.tsx');
const menu = readClientFile('features/tasks/StatusFilterMenu.tsx');
const zen = readClientFile('features/tasks/ZenButton.tsx');
const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');

test('toolbar: status multi-select + ZEN replace the segmented buttons and the old zen list', () => {
  const toolbar = sliceBetween(tv, '<div className="pl-task-toolbar">', '{colOpen ? <EscapeCatch');
  assert.match(toolbar, /<StatusFilterMenu statusSet=\{statusSet\} onChange=\{setStatusSet\} \/>/, 'status dropdown is mounted first');
  assert.match(toolbar, /<ZenButton mode=\{zenMode\} onChange=\{setZenMode\} \/>/, 'ZEN button follows it');
  /* 列表 / 流水线视图切换（pl-seg）在新建任务按钮之后，属合法分段控件；筛选区（spacer 之前）不得再有分段按钮。 */
  const filterZone = sliceBetween(tv, '<div className="pl-task-toolbar">', '<span className="pl-spacer" />');
  assert.ok(!filterZone.includes('pl-seg') && !toolbar.includes('ATTENTION_FLAGS') && !toolbar.includes('ATTENTION_LABEL'), 'segmented status / attention buttons are gone');
  assert.ok(!toolbar.includes('disabled={zen}'), 'expand / collapse are no longer disabled by ZEN');
  for (const gone of ['pl-zen-note', 'pl-zen-task', 'pl-zen-node', 'zenRows', 'pl-attn-seg']) assert.ok(!src.includes(gone), `${gone} must be gone from client source and styles`);
});

test('status dropdown: hover opens, leave closes late, outside click and Escape close, panel has real content only', () => {
  assert.match(menu, /onPointerEnter=\{\(\) => schedule\(true, OPEN_DELAY\)\} onPointerLeave=\{\(\) => schedule\(false, CLOSE_DELAY\)\}/, 'hover open / delayed close');
  assert.match(menu, /const OPEN_DELAY = 120, CLOSE_DELAY = 260;/, 'close delay is longer than the open delay');
  assert.match(menu, /document\.addEventListener\('pointerdown', onDown, true\)/, 'outside pointerdown closes the panel');
  assert.match(menu, /<EscapeCatch onEscape=\{\(\) => setOpen\(false\)\} \/>/, 'Escape closes the panel');
  assert.match(menu, /aria-haspopup="true" aria-expanded=\{open\}/, 'trigger exposes popup state');
  assert.match(menu, /TASK_STATUSES\.map\(s =>/, 'one checkbox per task status');
  assert.match(menu, /type="checkbox" checked=\{on\} disabled=\{last\} onChange=\{\(\) => onChange\(toggleStatus\(statusSet, s\)\)\}/, 'checkbox toggles through toggleStatus and the last one is disabled');
  assert.match(menu, /all \? tr\('tasks\.filter\.status'\) : tr\('tasks\.filter\.statusN', \{ n: statusSet\.length \}\)/, 'button shows the selected count unless everything is selected');
  assert.match(menu, /tr\(TASK_STATUS_LABEL\[s\]\)/, 'option words share the task status dictionary keys');
  assert.ok(!/position:fixed|inset:0|100vw|100vh|pl-modal\b|backdrop/.test(menu), 'no full-screen backdrop (R7)');
  assert.ok(!/className="pl-status-pop"[\s\S]{0,400}>\s*<\/div>/.test(menu), 'panel is never rendered empty');
});

test('ZEN button: aria-pressed plus readable mode text; two active looks', () => {
  assert.match(zen, /className=\{'pl-zen' \+ \(on \? ' on ' \+ mode : ''\)\} aria-pressed=\{on\}/, 'class carries the mode and aria-pressed reflects it');
  assert.match(zen, /onClick=\{\(\) => onChange\(nextZenMode\(mode\)\)\}/, 'click cycles the mode');
  assert.match(src, /\.pl-zen\.on\.todo\{[^}]*color-mix\(in srgb,var\(--dsw-alias-brand-primary\) 9%/, 'todo = light brand tint');
  assert.match(src, /\.pl-zen\.on\.focus\{[^}]*background:var\(--dsw-alias-brand-primary\);color:var\(--dsw-alias-bg-base\)/, 'focus = solid dark brand background');
  assert.match(src, /\.pl-status-pop\{[^}]*background:var\(--dsw-alias-bg-layer-1\);border:1px solid var\(--dsw-alias-border-l1\)/, 'panel uses tokens only');
});

test('prefs: only statusSet / zenMode are persisted and the filter empty state resets both controls', () => {
  const save = sliceBetween(tv, 'saveWtPrefs(wsId, {', 'openNodes]);');
  assert.match(save, /^saveWtPrefs\(wsId, \{ statusSet, zenMode, query, view, pipelineGraph: pipeGraph, opened: \[\.\.\.openedWfs\], closed: \[\.\.\.closedWfs\], tasks: \[\.\.\.openNodes\] \}\); \}, \[wsId, statusSet, zenMode, query, view, pipeGraph, openedWfs, closedWfs, $/, 'payload and deps carry the new filter fields plus the pipeline view preference');
  assert.ok(!/\bfilter\b|\battention\b|\bzen\b/.test(save), 'legacy filter / attention / zen are not written back');
  assert.match(tv, /readTaskFilterPrefs\(boot\)\.statusSet/, 'statusSet boots through the legacy migration');
  assert.match(tv, /readTaskFilterPrefs\(boot\)\.zenMode/, 'zenMode boots through the legacy migration');
  const clear = sliceBetween(tv, "<EmptyBox title={tr('tasks.emptyFilter')}", '</EmptyBox>');
  assert.match(clear, /setStatusSet\(resetTaskFilter\(\)\.statusSet\); setZenMode\('off'\); setQuery\(''\);/, 'clear resets status, ZEN and search together');
  assert.match(tv, /<div className="pl-task-searchrow"><input className="pl-input pl-task-search" type="search" value=\{query\} placeholder=/, 'search box stays enabled in every ZEN mode');
  assert.match(tv, /matchesTaskFilter\(t, statusSet, zenMode\) && taskMatches\(t, q\)/, 'filter and search are intersected');
  assert.match(tv, /!isClosedTaskStatus\(taskStatusOf\(t\)\)/, 'group auto-open uses the enum helper, not todo/done literals');
});

test('deleted dictionary keys are gone from client source and from the built bundle', () => {
  const deleted = ['canvas.nodeStatus.blocked', 'tasks.filterPending', 'tasks.attention.label', 'tasks.zenHint', 'tasks.zenEmpty', 'tasks.zenShowAll', 'tasks.zenExit',
    'agents.tree.st.blocked', 'agents.tree.st.terminated', 'agents.tree.st.unbound'];
  for (const key of deleted) {
    assert.ok(!src.includes(`'${key}'`) && !src.includes(`"${key}"`), `${key} must not be referenced by the client`);
    assert.ok(!bundle.includes(`"${key}"`) && !bundle.includes(`'${key}'`), `${key} must not be embedded in lib/client.js`);
  }
  for (const text of ['等待中', '待我确认', 'Needs me', 'Exit Zen', 'Zen 只显示']) assert.ok(!bundle.includes(text), `old copy must not be embedded: ${text}`);
  for (const key of ['tasks.filter.status', 'tasks.filter.statusN', 'tasks.zenMode.todo', 'tasks.zenMode.focus', 'task.status.not_started', 'task.status.paused']) {
    assert.ok(bundle.includes(key), `${key} must be embedded in lib/client.js`);
  }
});
