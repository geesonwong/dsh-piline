// WS 设置页重构（interaction-spec-v1 §6.30）：一级分组菜单＋右侧单栏正文架构断言
// 覆盖：
// M1/M2 一级菜单 WS_MENU_GROUPS 四分组（prompt / preferences / appearance / overview）、
//       宽屏左菜单右正文网格（.pl-ws-shell）、窄屏吸顶横向菜单；
// 分组一（prompt）：项目提示词输入编辑器 ＋ 提示词合成预览工具（双下拉＋生成＋复制）；
// 分组二（preferences）：默认任务负责人 ＋ 内联任务表列配置（InlineColumnList，不再使用绝对定位浮层）；
// 分组三（appearance）：主题与语言分段开关（即时生效，无保存按钮）；
// 分组四（overview）：纯只读概览（四格统计磁贴 .pl-ws-stats ＋ 环境路径 ＋ 最近任务目录）；
// 下拉防逃逸与重名区分；i18n 新增键中英齐全、meta.totals 同步。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientSource } from './helpers/client-source.mjs';

const source = readClientSource();
const dict = JSON.parse(readFileSync(new URL('../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

const wsBlockStart = source.indexOf('const WS_MENU_GROUPS');
assert.ok(wsBlockStart > 0, 'WS_MENU_GROUPS not found');
const wsStart = source.indexOf('function WorkspaceSettingsPage', wsBlockStart);
assert.ok(wsStart > 0, 'WorkspaceSettingsPage not found');
const wsEnd = source.indexOf('/* ---------- slot-facing components ---------- */', wsStart);
const wsFull = stripComments(source.slice(wsBlockStart, wsEnd));
const ws = stripComments(source.slice(wsStart, wsEnd));

test('ws v2: .pl-ws-shell provides sidebar menu + stage layout and responsive narrow mode', () => {
  assert.match(source, /\.pl-page-settings\{[^}]*gap:var\(--pl-space-3\)/, 'page container uses tokenized gap');
  assert.match(source, /\.pl-ws-shell\{display:grid;grid-template-columns:168px minmax\(0,1fr\)/, 'wide shell uses 168px menu + 1fr stage');
  assert.match(source, /\.pl-ws-menu\{display:flex;flex-direction:column/, 'menu is vertical on wide panels');
  assert.match(source, /\.pl-root\.narrow \.pl-ws-shell\{display:flex;flex-direction:column/, 'narrow shell stacks menu above stage');
  assert.match(source, /\.pl-root\.narrow \.pl-ws-menu\{position:sticky;top:0/, 'narrow menu sticks to top');
  assert.match(source, /\.pl-ws-stage\{display:flex;flex-direction:column;gap:var\(--pl-space-3\)/, 'stage stacks panels cleanly');
});

test('ws v2: WS_MENU_GROUPS defines the 4 primary categories and switches stage by activeGroup', () => {
  const secBlock = source.slice(wsBlockStart, source.indexOf('function InlineColumnList'));
  const ids = [...secBlock.matchAll(/id: '([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(ids, ['prompt', 'preferences', 'appearance', 'overview']);
  const keys = [...secBlock.matchAll(/key: '([^']+)'/g)].map(m => m[1]);
  for (const key of keys) {
    assert.ok(dict.zh[key] && dict.en[key], `menu key ${key} must exist in zh and en`);
  }
  assert.match(ws, /const \[activeGroup, setActiveGroup\] = useState\('prompt'\)/, 'defaults to prompt group');
  assert.match(ws, /activeGroup === 'prompt' \? promptStage/, 'renders promptStage when prompt selected');
  assert.match(ws, /activeGroup === 'preferences' \? preferencesStage/, 'renders preferencesStage when preferences selected');
  assert.match(ws, /activeGroup === 'appearance' \? appearanceStage/, 'renders appearanceStage when appearance selected');
});

test('ws v2: InlineColumnList replaces floating .pl-colpop inside WS page', () => {
  assert.match(wsFull, /function InlineColumnList\(/, 'InlineColumnList component defined');
  assert.match(wsFull, /className: 'pl-ws-collist'/, 'uses inline grid/list class');
  assert.match(wsFull, /tr\('ws\.colRequiredTag'\)/, 'required columns show required badge');
  assert.ok(!ws.includes('h(ColumnPicker'), 'WorkspaceSettingsPage must not mount floating ColumnPicker');
  assert.ok(!ws.includes('maxWidth: 320') && !ws.includes('maxWidth:320'), 'no hardcoded maxWidth:320');
});

test('ws v2: immediate-effect sections have no save button; overview is strictly read-only', () => {
  const appearanceAt = ws.indexOf('const appearanceStage');
  const overviewAt = ws.indexOf('const overviewStage');
  assert.ok(appearanceAt > 0 && overviewAt > appearanceAt);
  const appearanceCode = ws.slice(appearanceAt, overviewAt);
  const overviewCode = ws.slice(overviewAt);
  assert.ok(!appearanceCode.includes("tr('common.save')"), 'appearance stage has no save button');
  assert.ok(!overviewCode.includes("tr('common.save')"), 'overview stage has no save button');
  assert.ok(!overviewCode.includes('<input') && !overviewCode.includes("h('input'") && !overviewCode.includes("h('select'") && !overviewCode.includes("h('textarea'"), 'overview stage is strictly read-only (no form inputs)');
  assert.match(overviewCode, /className: 'pl-ws-stats'/, 'overview stage renders stat tiles');
});

test('ws v2: taskdirs list and localized task status mapping remain intact', () => {
  assert.match(source, /\.pl-taskdirs-list\{display:flex;flex-direction:column;min-width:0;max-height:260px;overflow-y:auto/);
  assert.match(source, /\.pl-taskdirs-status\{[^}]*white-space:nowrap/);
  assert.match(source, /\.pl-taskdirs-row \.pl-taskdirs-path\{flex-basis:100%;width:100%/);
  assert.match(source, /const TASK_STATUS_LABEL = \{ not_started: 'canvas\.nodeStatus\.todo', running: 'canvas\.nodeStatus\.running', blocked: 'canvas\.nodeStatus\.blocked', completed: 'canvas\.nodeStatus\.done', terminated: 'canvas\.nodeStatus\.terminated' \}/);
  assert.match(ws, /taskStatusText\(item\.status\)/);
});

test('ws v2: every select keeps its option maps inside the h() call and filters clone/shared agents', () => {
  const balanceClose = start => {
    let depth = 0;
    for (let i = start; i < ws.length; i++) {
      const c = ws[i];
      if (c === '\'' || c === '"' || c === '`') { const q = c; i++; while (i < ws.length && ws[i] !== q) { if (ws[i] === '\\') i++; i++; } continue; }
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth === 0) return i; }
    }
    return -1;
  };
  const starts = [...ws.matchAll(/h\('select'/g)].map(m => m.index);
  assert.equal(starts.length, 3, `expected 3 selects in the WS page, got ${starts.length}`);
  for (const start of starts) {
    const close = balanceClose(start);
    assert.ok(close > start, 'unbalanced h(select');
    const nextH = ws.indexOf("h('", close + 1);
    const after = ws.slice(close + 1, nextH === -1 ? Math.min(close + 200, ws.length) : nextH);
    assert.ok(!/\.map\(/.test(after), 'select option map escaped its call');
    assert.ok(/\.map\(/.test(ws.slice(start, close)), 'select has option mapping inside its call');
  }
  assert.match(ws, /wsAgentLabel\(a\)/);
  assert.match(ws, /filter\(a => a\.kind === 'agent' && !\/\^\(clone\|shared\):\//);
  assert.equal([...ws.matchAll(/\^\(clone\|shared\):\//g)].length, 2);
});

test('ws v2: all new copy keys are complete in zh and en and totals match', () => {
  const newKeys = [
    'ws.nav.prompt', 'ws.nav.preferences', 'ws.nav.appearance', 'ws.nav.overview',
    'ws.preferencesTitle', 'ws.preferencesDesc', 'ws.overviewTitle', 'ws.overviewDesc',
    'ws.statTasks', 'ws.statWorkflows', 'ws.statAgents', 'ws.statHumans',
    'ws.envPathsTitle', 'ws.colRequiredTag',
  ];
  for (const key of newKeys) {
    assert.ok(dict.zh[key] && String(dict.zh[key]).trim(), `missing zh ${key}`);
    assert.ok(dict.en[key] && String(dict.en[key]).trim(), `missing en ${key}`);
  }
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh);
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en);
});
