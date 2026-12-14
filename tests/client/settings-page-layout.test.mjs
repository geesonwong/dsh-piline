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
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';

const source = readClientSource();
const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

/* v0.2 模块化：设置页在 features/settings/WorkspaceSettingsPage.tsx；列清单核心在 components/ColumnOrderEditor.tsx。 */
const wsPage = readClientFile('features/settings/WorkspaceSettingsPage.tsx');
const columnEditor = readClientFile('components/ColumnOrderEditor.tsx');
const wsBlockStart = wsPage.indexOf('const WS_MENU_GROUPS');
assert.ok(wsBlockStart > 0, 'WS_MENU_GROUPS not found');
const wsStart = wsPage.indexOf('function WorkspaceSettingsPage');
assert.ok(wsStart > 0, 'WorkspaceSettingsPage not found');
const ws = stripComments(wsPage);
const wsFull = stripComments(wsPage.slice(wsBlockStart));

test('ws v2: .pl-ws-shell provides sidebar menu + stage layout and responsive narrow mode', () => {
  assert.match(source, /\.pl-page-settings\{[^}]*gap:var\(--pl-space-3\)/, 'page container uses tokenized gap');
  assert.match(source, /\.pl-ws-shell\{display:grid;grid-template-columns:168px minmax\(0,1fr\)/, 'wide shell uses 168px menu + 1fr stage');
  assert.match(source, /\.pl-ws-menu\{display:flex;flex-direction:column/, 'menu is vertical on wide panels');
  assert.match(source, /\.pl-root\.narrow \.pl-ws-shell\{display:flex;flex-direction:column/, 'narrow shell stacks menu above stage');
  assert.match(source, /\.pl-root\.narrow \.pl-ws-menu\{position:sticky;top:0/, 'narrow menu sticks to top');
  assert.match(source, /\.pl-ws-stage\{display:flex;flex-direction:column;gap:var\(--pl-space-3\)/, 'stage stacks panels cleanly');
});

test('ws v2: menu defines the 3 visible categories; the prompt stage is temporarily unmounted', () => {
  const secBlock = sliceBetween(wsPage, 'const WS_MENU_GROUPS', 'function PromptSection');
  const ids = [...secBlock.matchAll(/id: '([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(ids, ['preferences', 'appearance', 'overview'], 'prompt category is off since 2026-12-12');
  const keys = [...secBlock.matchAll(/key: '([^']+)'/g)].map(m => m[1]);
  for (const key of keys) {
    assert.ok(dict.zh[key] && dict.en[key], `menu key ${key} must exist in zh and en`);
  }
  assert.match(ws, /const \[activeGroup, setActiveGroup\] = useState<GroupId>\('preferences'\)/, 'defaults to preferences group');
  assert.match(ws, /activeGroup === 'preferences' \? <PreferencesSection /, 'renders preferencesStage when preferences selected');
  assert.match(ws, /: activeGroup === 'appearance' \? <AppearanceSection \/>/, 'renders appearanceStage when appearance selected');
  assert.match(ws, /: <OverviewSection /, 'overview is the remaining stage');
  assert.ok(/export function PromptSection/.test(ws), 'prompt section implementation is kept for later');
  assert.ok(!/activeGroup === 'prompt'/.test(ws), 'prompt stage must not be mounted while it is off');
  assert.ok(dict.zh['ws.nav.prompt'] && dict.en['ws.nav.prompt'], 'prompt copy stays in the dictionary');
});

test('ws v2: InlineColumnList replaces floating .pl-colpop inside WS page', () => {
  assert.match(columnEditor, /export function ColumnOrderList\(\{ columns, onApply, variant = 'inline' \}/, 'inline list core component defined');
  assert.match(columnEditor, /export function InlineColumnList\([^\n]*\{\s*return <ColumnOrderList columns=\{columns\} onApply=\{onApply\} variant="inline" \/>;/, 'InlineColumnList delegates to the inline variant');
  assert.match(columnEditor, /className="pl-ws-collist" role="list"/, 'uses inline grid/list class');
  assert.match(columnEditor, /\{inline && required \? <span className="req">\{tr\('ws\.colRequiredTag'\)\}<\/span> : null\}/, 'required columns show required badge');
  assert.match(ws, /<ColumnOrderList columns=\{serverColumns\} onApply=\{[\s\S]{0,200}?variant="inline" \/>/, 'WS page mounts the inline list (not the floating popover)');
  assert.ok(!ws.includes('<ColumnPicker') && !ws.includes('variant="popover"'), 'WorkspaceSettingsPage must not mount floating ColumnPicker');
  assert.ok(!ws.includes('maxWidth: 320') && !ws.includes('maxWidth:320') && !ws.includes('maxWidth={320}'), 'no hardcoded maxWidth:320');
});

test('ws v2: immediate-effect sections have no save button; overview is strictly read-only', () => {
  const appearanceAt = ws.indexOf('function AppearanceSection');
  const overviewAt = ws.indexOf('function OverviewSection');
  assert.ok(appearanceAt > 0 && overviewAt > appearanceAt);
  const appearanceCode = ws.slice(appearanceAt, overviewAt);
  const overviewCode = ws.slice(overviewAt, ws.indexOf('/* Workspace settings page'));
  assert.ok(!appearanceCode.includes("tr('common.save')"), 'appearance stage has no save button');
  assert.ok(!overviewCode.includes("tr('common.save')"), 'overview stage has no save button');
  assert.ok(!/<input|<select|<textarea/.test(overviewCode), 'overview stage is strictly read-only (no form inputs)');
  assert.match(overviewCode, /className="pl-ws-stats"/, 'overview stage renders stat tiles');
});

test('ws v2: taskdirs list and localized task status mapping remain intact', () => {
  assert.match(source, /\.pl-taskdirs-list\{display:flex;flex-direction:column;min-width:0;max-height:260px;overflow-y:auto/);
  assert.match(source, /\.pl-taskdirs-status\{[^}]*white-space:nowrap/);
  assert.match(source, /\.pl-taskdirs-row \.pl-taskdirs-path\{flex-basis:100%;width:100%/);
  /* v0.4.0 M0：任务状态标签改为引用共享词表 src/shared/status.ts。 */
  assert.match(source, /import \{ LEGACY_STATUS_LABEL, TASK_STATUS_LABEL \} from '\.\.\/\.\.\/shared\/status';/);
  assert.match(source, /taskStatusText = \(s: any\): string => \(s && \(TASK_STATUS_LABEL as Record<string, string>\)\[s\]\)/);
  assert.match(ws, /taskStatusText\(item\.status\)/);
});

test('ws v2: every select keeps its option maps inside the h() call and filters clone/shared agents', () => {
  /* JSX：选项映射写在 <select …> 开始标签内部；扫到配对的 `>`（跳过字符串与花括号）为标签结束。 */
  const tagEnd = start => {
    let depth = 0, quote = null;
    for (let i = start; i < ws.length; i++) {
      const c = ws[i];
      if (quote) { if (c === quote && ws[i - 1] !== '\\') quote = null; continue; }
      if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && !depth) return i;
    }
    return -1;
  };
  const starts = [...ws.matchAll(/<select /g)].map(m => m.index);
  assert.equal(starts.length, 3, `expected 3 selects in the WS page, got ${starts.length}`);
  for (const start of starts) {
    const close = tagEnd(start), elementEnd = ws.indexOf('</select>', close);
    assert.ok(close > start && elementEnd > close, 'unbalanced <select>');
    /* 旧判据「选项映射留在 h() 调用内」的 JSX 等价：映射留在 <select>…</select> 元素内，不溢出到元素之后。 */
    assert.ok(/\.map\(/.test(ws.slice(start, elementEnd)), 'select has option mapping inside its element');
    const after = ws.slice(elementEnd, ws.indexOf('<', elementEnd + 9));
    assert.ok(!/\.map\(/.test(after), 'select option map escaped its element');
  }
  /* v0.2 模块化：原先两份相同的过滤（agents / wsAgents）合并为唯一的 selectableAgents，两个分区共用。 */
  assert.match(ws, /const selectableAgents = useMemo\(\(\) => \(state\?\.agents \|\| \[\]\)\.filter\(\(a: any\) => a\.kind === 'agent' && !\/\^\(clone\|shared\):\/\.test\(String\(a\.id \|\| ''\)\)\), \[state\?\.agents\]\);/);
  assert.equal([...ws.matchAll(/\^\(clone\|shared\):\//g)].length, 1, 'exactly one shared/clone filter');
  /* 2026-12-12：项目提示词分区暂时关闭，只剩偏好分区消费共享 Agent 池。 */
  assert.equal([...ws.matchAll(/agents=\{selectableAgents\}/g)].length, 1, 'preferences consumes the shared pool');
  assert.match(ws, /const option = \(a: any\) => <option key=\{a\.id\} value=\{a\.id\}>\{agentLabel\(a\)\}<\/option>;/, 'preview select labels agents via the shared label helper');
  assert.match(ws, /<option key=\{a\.id\} value=\{a\.id\}>\{agentLabel\(a\)\}<\/option>/, 'owner select labels agents via the same helper');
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
