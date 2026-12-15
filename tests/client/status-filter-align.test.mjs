/* 任务页筛选栏（状态多选下拉 + 聚焦三态，两个控件联动；代码内沿用 zen 命名）的源码守卫：
   - 工具栏只剩「状态」下拉与聚焦两个筛选控件，旧的状态分段 / 关注标记分段 / 旧 Zen 列表全部删除；
     列表 / 看板切换在 spacer 之后、全部展开按钮左侧，筛选区（spacer 之前）没有分段控件；
   - 状态下拉：悬停开、移出延迟关、点击外部与 Esc 关，面板只有真实内容（R7，不挂遮罩）；顶部「全选」+ 分隔线 + 5 个状态；聚焦 · 待推进时整体置灰并给说明；
   - 联动：点按钮经 nextFilterOnZenClick 同时改下拉与档位，手改下拉经 zenAfterStatusChange 重算档位，读入经 reconcileTaskFilter 自洽；
   - 偏好只写新字段 statusSet / zenMode；空态「清除筛选」把两个控件与搜索一起复位；待推进档有专用空态文案；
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
const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

test('toolbar: status multi-select + ZEN replace the segmented buttons and the old zen list', () => {
  const toolbar = sliceBetween(tv, '<div className="pl-task-toolbar">', '{colOpen ? <EscapeCatch');
  assert.match(toolbar, /<StatusFilterMenu statusSet=\{statusSet\} onChange=\{setStatusSet\} locked=\{zenMode === 'focus'\} \/>/, 'status dropdown is mounted first and is locked while Focus · Follow up is on');
  assert.match(toolbar, /<ZenButton mode=\{zenMode\} onChange=\{\(\) => \{ const n = nextFilterOnZenClick\(\{ statusSet, zenMode \}\); setStatusSetRaw\(n\.statusSet\); setZenMode\(n\.zenMode\); \}\} \/>/, 'the focus button changes the status selection and the mode together through the shared rule');
  /* 列表 / 看板切换（pl-seg）：spacer 之后、全部展开按钮左侧；筛选区（spacer 之前）不得再有分段按钮。 */
  const filterZone = sliceBetween(tv, '<div className="pl-task-toolbar">', '<span className="pl-spacer" />');
  const spacerAt = toolbar.indexOf('<span className="pl-spacer" />'), segAt = toolbar.indexOf('{viewSeg}'), expandAt = toolbar.indexOf('<button className="pl-button pl-icon-btn" title={tr(\'common.expandAll\')}');
  assert.ok(spacerAt > 0 && segAt > spacerAt && expandAt > segAt, 'the list/board switch must sit after the spacer and left of the expand-all button');
  assert.equal(segAt, toolbar.lastIndexOf('{viewSeg}'), 'the switch is mounted exactly once');
  assert.match(tv, /const viewSeg = <div className="pl-seg" role="group" aria-label=\{tr\('pipeline\.viewLabel'\)\}>/, 'the switch is the only segmented control after the spacer');
  assert.ok(!filterZone.includes('pl-seg') && !toolbar.includes('ATTENTION_FLAGS') && !toolbar.includes('ATTENTION_LABEL'), 'segmented status / attention buttons are gone');
  assert.ok(!toolbar.includes('disabled={zen}'), 'expand / collapse are no longer disabled by ZEN');
  for (const gone of ['pl-zen-note', 'pl-zen-task', 'pl-zen-node', 'zenRows', 'pl-attn-seg']) assert.ok(!src.includes(gone), `${gone} must be gone from client source and styles`);
});

test('status dropdown: hover opens, leave closes late, outside click and Escape close, panel has real content only', () => {
  assert.match(menu, /onPointerEnter=\{\(\) => schedule\(true, OPEN_DELAY\)\} onPointerLeave=\{\(\) => schedule\(false, CLOSE_DELAY\)\}/, 'hover open / delayed close');
  /* 2026-12-15 修正：悬停已经把面板打开时，点击只「钉住」不关闭（旧逻辑 setOpen(v => !v) 会把它关掉）。 */
  assert.match(menu, /hoverOpened = useRef\(false\)/, 'a ref records whether the current open state was caused by hover');
  assert.match(menu, /setOpen\(was => \{ hoverOpened\.current = next && !was; return next; \}\)/, 'the deferred hover open marks the panel as hover-opened only when it was closed before');
  assert.match(menu, /const onButtonClick = \(\) => \{ cancel\(\); const pin = open && hoverOpened\.current; hoverOpened\.current = false; if \(!pin\) setOpen\(v => !v\); \};/, 'click pins a hover-opened panel (cancels the pending close) and toggles otherwise');
  assert.match(menu, /title=\{tr\('tasks\.filter\.statusTitle'\)\} onClick=\{onButtonClick\}>/, 'the button click goes through the pin-aware handler');
  assert.match(bundle, /hoverOpened/, 'the hover-opened pin logic is in the built bundle');
  assert.match(menu, /const OPEN_DELAY = 120, CLOSE_DELAY = 260;/, 'close delay is longer than the open delay');
  assert.match(menu, /document\.addEventListener\('pointerdown', onDown, true\)/, 'outside pointerdown closes the panel');
  assert.match(menu, /<EscapeCatch onEscape=\{\(\) => setOpen\(false\)\} \/>/, 'Escape closes the panel');
  assert.match(menu, /aria-haspopup="true" aria-expanded=\{open\}/, 'trigger exposes popup state');
  assert.match(menu, /TASK_STATUSES\.map\(s =>/, 'one checkbox per task status');
  assert.match(menu, /type="checkbox" checked=\{on\} disabled=\{locked \|\| last\} onChange=\{\(\) => onChange\(toggleStatus\(statusSet, s\)\)\}/, 'checkbox toggles through toggleStatus; the last one and every one while locked are disabled');
  /* 「全选」在最上面，与 5 个状态项之间有分隔；已全勾时置灰（不允许全部取消）。 */
  const allAt = menu.indexOf('className={\'pl-status-opt pl-status-all\''), sepAt = menu.indexOf('<div className="pl-status-sep" role="separator" />'), firstStatusAt = menu.indexOf('TASK_STATUSES.map(s =>');
  assert.ok(allAt > 0 && sepAt > allAt && firstStatusAt > sepAt, 'select-all row, then a separator, then the status rows');
  assert.equal(menu.match(/pl-status-sep" role="separator/g)?.length, 1, 'exactly one separator, sitting between select-all and the status rows');
  assert.match(menu, /type="checkbox" checked=\{all\} disabled=\{locked \|\| all\} onChange=\{\(\) => onChange\(toggleAllStatuses\(statusSet\)\)\}/, 'select-all is a no-op (disabled) once everything is checked');
  assert.match(menu, /<span className="txt">\{tr\('tasks\.filter\.selectAll'\)\}<\/span>/, 'select-all label comes from the dictionary');
  assert.equal(dict.zh['tasks.filter.selectAll'], '全选'); assert.equal(dict.en['tasks.filter.selectAll'], 'Select all');
  assert.match(src, /\.pl-status-sep\{height:1px;[^}]*background:var\(--dsw-alias-border-l1\)\}/, 'separator uses tokens only');
  assert.match(menu, /all \? tr\('tasks\.filter\.status'\) : tr\('tasks\.filter\.statusN', \{ n: statusSet\.length \}\)/, 'button shows the selected count unless everything is selected');
  assert.match(menu, /tr\(TASK_STATUS_LABEL\[s\]\)/, 'option words share the task status dictionary keys');
  assert.ok(!/position:fixed|inset:0|100vw|100vh|pl-modal\b|backdrop/.test(menu), 'no full-screen backdrop (R7)');
  assert.ok(!/className="pl-status-pop"[\s\S]{0,400}>\s*<\/div>/.test(menu), 'panel is never rendered empty');
});

test('focus linkage: Follow up locks the status panel (greyed, disabled, explained) and keeps the stored selection', () => {
  assert.match(menu, /className=\{'pl-status-pop' \+ \(locked \? ' locked' : ''\)\}/, 'panel carries the locked class');
  assert.match(menu, /\{locked \? <div className="pl-status-lock">\{tr\('tasks\.filter\.lockedHint'\)\}<\/div> : null\}/, 'locked panel explains why');
  assert.match(menu, /aria-disabled=\{locked \|\| undefined\}/, 'trigger exposes the locked state without blocking hover');
  assert.equal(dict.zh['tasks.filter.lockedHint'], '聚焦 · 待推进时状态不可改');
  assert.equal(dict.en['tasks.filter.lockedHint'], 'Status cannot be changed while Focus · Follow up is on');
  assert.match(src, /\.pl-status-pop\.locked \.pl-status-opt\{cursor:not-allowed;color:var\(--dsw-alias-label-secondary\)\}/, 'locked options are greyed with tokens');
  assert.match(src, /\.pl-status-opt:has\(input:disabled\)\{cursor:not-allowed;color:var\(--dsw-alias-label-secondary\)\}/, 'disabled options are greyed with tokens');
});

test('focus button: aria-pressed plus readable mode text; two active looks', () => {
  assert.match(zen, /className=\{'pl-zen' \+ \(on \? ' on ' \+ mode : ''\)\} aria-pressed=\{on\}/, 'class carries the mode and aria-pressed reflects it');
  assert.match(zen, /onClick=\{\(\) => onChange\(nextZenMode\(mode\)\)\}/, 'click cycles the mode');
  assert.match(src, /\.pl-zen\.on\.todo\{[^}]*color-mix\(in srgb,var\(--dsw-alias-brand-primary\) 9%/, 'todo = light brand tint');
  assert.match(src, /\.pl-zen\.on\.focus\{[^}]*background:var\(--dsw-alias-brand-primary\);color:var\(--dsw-alias-bg-base\)/, 'focus = solid dark brand background');
  assert.match(src, /\.pl-status-pop\{[^}]*background:var\(--dsw-alias-bg-layer-1\);border:1px solid var\(--dsw-alias-border-l1\)/, 'panel uses tokens only');
  assert.equal(dict.zh['tasks.zen'], '聚焦'); assert.equal(dict.en['tasks.zen'], 'Focus');
  assert.equal(dict.zh['tasks.zenMode.todo'], '待办'); assert.equal(dict.en['tasks.zenMode.todo'], 'To do');
  assert.equal(dict.zh['tasks.zenMode.focus'], '待推进'); assert.equal(dict.en['tasks.zenMode.focus'], 'Follow up');
  assert.match(zen, /\{on \? <span className="mode">\{' · ' \+ modeText\}<\/span> : null\}/, 'active button reads 聚焦 · 待办 / 聚焦 · 待推进');
  assert.match(src, /\.pl-zen \.lbl\{font-weight:650\}/, 'label weight no longer tuned for the ZEN acronym');
  assert.ok(!/\.pl-zen \.lbl\{[^}]*letter-spacing/.test(src), 'no letter-spacing left over from the ZEN acronym');
  assert.ok(!bundle.includes('"tasks.zen": "ZEN"'), 'old copy must not be embedded: "tasks.zen": "ZEN"');
});

test('prefs: only statusSet / zenMode are persisted and the filter empty state resets both controls', () => {
  const save = sliceBetween(tv, 'saveWtPrefs(wsId, {', 'openNodes]);');
  assert.match(save, /^saveWtPrefs\(wsId, \{ statusSet, zenMode, query, view, pipelineGraph: pipeGraph, opened: \[\.\.\.openedWfs\], closed: \[\.\.\.closedWfs\], tasks: \[\.\.\.openNodes\] \}\); \}, \[wsId, statusSet, zenMode, query, view, pipeGraph, openedWfs, closedWfs, $/, 'payload and deps carry the new filter fields plus the pipeline view preference');
  assert.ok(!/\bfilter\b|\battention\b|\bzen\b/.test(save), 'legacy filter / attention / zen are not written back');
  assert.match(tv, /useState\(\(\) => reconcileTaskFilter\(readTaskFilterPrefs\(boot\)\)\)/, 'filter state boots through the legacy migration and is reconciled with the linked model');
  assert.match(tv, /useState<TaskStatus\[\]>\(filter0\.statusSet\)/, 'statusSet boots from the reconciled state');
  assert.match(tv, /useState<ZenMode>\(filter0\.zenMode\)/, 'zenMode boots from the reconciled state');
  assert.match(tv, /const setStatusSet = \(next: TaskStatus\[\]\) => \{ setStatusSetRaw\(next\); setZenMode\(zenAfterStatusChange\(zenMode, next\)\); \};/, 'editing the dropdown re-derives the focus mode');
  const clear = sliceBetween(tv, "<EmptyBox title={tr(zenMode === 'focus' ? 'tasks.emptyFocus' : 'tasks.emptyFilter')}", '</EmptyBox>');
  assert.match(clear, /setStatusSet\(resetTaskFilter\(\)\.statusSet\); setZenMode\('off'\); setQuery\(''\);/, 'clear resets status, ZEN and search together');
  assert.match(tv, /<div className="pl-task-searchrow"><input className="pl-input pl-task-search" type="search" value=\{query\} placeholder=/, 'search box stays enabled in every ZEN mode');
  assert.match(tv, /matchesTaskFilter\(t, statusSet, zenMode\) && taskMatches\(t, q\)/, 'filter and search are intersected');
  assert.match(tv, /<EmptyBox title=\{tr\(zenMode === 'focus' \? 'tasks\.emptyFocus' : 'tasks\.emptyFilter'\)\} hint=\{tr\('tasks\.emptyFilterHint'\)\}>/, 'the Follow up mode gets its own empty title');
  assert.equal(dict.zh['tasks.emptyFocus'], '暂时没有需要你推进的任务'); assert.equal(dict.en['tasks.emptyFocus'], 'Nothing needs you right now');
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
  for (const key of ['tasks.filter.status', 'tasks.filter.statusN', 'tasks.filter.selectAll', 'tasks.filter.lockedHint', 'tasks.emptyFocus', 'tasks.zenMode.todo', 'tasks.zenMode.focus', 'task.status.not_started', 'task.status.paused']) {
    assert.ok(bundle.includes(key), `${key} must be embedded in lib/client.js`);
  }
});
