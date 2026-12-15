// 第 18 轮（§6.14）守卫：keepMounted、按工作区持久化、双击编号写入官方 composer、todo 浅色令牌。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientSource, sliceBetween, usesI18nKey } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const src = readClientSource();
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('sidebar tab stays mounted so entering a child session never drops it', () => {
  /* 2026-12-10 Geeson 两条反馈的权衡：keepMounted:false 时点进 L1/L2 子会话、再退回 L0，
     标签会被摘掉（树消失）；改回 true，标签常驻。代价是切到另一个工作区可能仍读旧库，
     由面板标题里的工作区名暴露，用户可关闭再经「＋」重开。 */
  const reg = src.slice(src.indexOf('ctx.sidebarRightTabs.register('), src.indexOf('}), \'piline: workspace tab type\')'));
  assert.match(reg, /keepMounted: true/, 'keepMounted must be explicit and true');
  assert.match(reg, /icon: \(props: any\) => <Icon size=\{28\} \{\.\.\.\(props \|\| \{\}\)\} \/>/, 'guide card must carry the PiLine icon');
});

test('task-page browse state persists per workspace, transients do not', () => {
  assert.ok(src.includes("const PL_WT_PREFS_PREFIX = 'piline.wt.'"), 'workspace-scoped key prefix missing');
  const save = sliceBetween(src, 'saveWtPrefs(wsId, {', 'openNodes]);');
  /* R22-B2（T5）：搜索框常显（独立满宽一行），searchOpen/toolsOpen 已废除不再持久化。 */
  /* 筛选只持久化新字段 statusSet / zenMode；旧 filter / attention / zen 只在读入时迁移，不再写回。 */
  for (const key of ['statusSet', 'zenMode', 'query', 'opened', 'closed', 'tasks']) {
    assert.ok(save.includes(key), `persisted payload must include ${key}`);
  }
  assert.ok(!/detail|dialog|busy|canvasTask/.test(save), 'transient UI must not be persisted');
  assert.ok(!/\bfilter:|\battention:|\bzen:/.test(save), 'legacy filter/attention/zen fields must not be written back');
  assert.ok(src.includes('bootRef.current = loadWtPrefs(wsId)'), 'boot must read the stored prefs for the workspace');
  /* v0.2 模块化：集合归一化抽成 bootSet(v)，展开分组/展开任务都从存储值起步。 */
  assert.match(src, /const boot = bootRef\.current, bootSet = \(v: any\) => new Set\(Array\.isArray\(v\) \? v : \[\]\);/, 'stored collections are normalised once');
  assert.match(src, /useState<Set<string>>\(\(\) => bootSet\(boot\.opened\)\)/, 'expanded groups must boot from storage');
  assert.match(src, /\[openNodes, setOpenNodes\] = useState<Set<string>>\(\(\) => bootSet\(boot\.tasks\)\)/, 'expanded tasks must boot from storage');
});

test('double-click append uses the official session/conversation API only', () => {
  assert.ok(src.includes("sessions.scope(sessionId)"), 'must resolve the session scope');
  assert.ok(src.includes('conversation.input.for(actx)'), 'must resolve the per-session input facade');
  assert.ok(src.includes('slash/input-insert-text'), 'chip-safe insert channel must be used');
  assert.ok(src.includes('input.setDraft('), 'setDraft fallback must exist');
  assert.ok(src.includes('input.focus()'), 'focus must return to the composer');
  assert.ok(src.includes("'adjudicating', 'submitting', 'sending'"), 'frozen phases must be listed');
  /* 非 retained 会话 for() 会 throw，必须被 try/catch 兜住。 */
  const forCall = src.slice(src.indexOf('try { input = conversation.input.for(actx);'), src.indexOf('try { input = conversation.input.for(actx);') + 120);
  assert.ok(forCall.includes('catch'), 'input.for() must be wrapped in try/catch');
  assert.ok(!/insertAdjacentHTML|innerHTML\s*=|document\.execCommand\('insertText'/.test(src), 'no DOM injection into the composer');
});

test('single click stays copy-only with a 250ms disambiguation window', () => {
  assert.ok(src.includes('onDoubleClick={e => insertTaskRef(t, e)}'), 'double-click handler missing');
  assert.ok(src.includes('setTimeout(() => { copyTimerRef.current = null; copyTaskId(t); }, 250)'), 'single click must be delayed 250ms');
  assert.ok(src.includes('onClick={e => scheduleCopyId(t, e)}'), 'single click must schedule the copy');
  const insert = src.slice(src.indexOf('const insertTaskRef ='), src.indexOf('const onRowActivate'));
  assert.ok(insert.includes('clearTimeout(copyTimerRef.current)'), 'double-click must cancel the pending copy');
});

test('light-theme todo colour is a bumped token, dark keeps the existing one', () => {
  const light = src.slice(src.indexOf('[data-pl-theme="light"]{'));
  assert.match(light.slice(0, light.indexOf('}')), /--pl-todo-color:color-mix\(in srgb,var\(--dsw-alias-state-idle-primary\) 68%,#000\)/, 'light todo must darken the idle token');
  const dark = src.slice(src.indexOf('[data-pl-theme="dark"]{'));
  assert.match(dark.slice(0, dark.indexOf('}')), /--pl-todo-color:var\(--dsw-alias-state-idle-primary\)/, 'dark todo must keep the idle token');
  const rule = src.match(/\.pl-st\.todo\{([^}]*)\}/);
  assert.ok(rule, 'todo rule missing');
  assert.ok(rule[1].includes('var(--pl-todo-color'), 'todo rule must reference the colour token');
  assert.ok(!/#[0-9a-fA-F]{3,8}/.test(rule[1]), 'no raw hex inside the todo rule');
});

test('double-click strings exist in both languages and are wired', () => {
  for (const key of ['tasks.copyIdTitle', 'toast.taskIdInserted', 'tasks.insertNoSession', 'toast.taskIdInsertFailed']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
    assert.ok(usesI18nKey(src, key), `${key} must be used through tr()`);
  }
});
