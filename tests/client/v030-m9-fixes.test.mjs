/* v0.4 M9 走查修正守卫：会话行两行 grid、owner 普通按钮、stat 12px、分段不换行、
   Skills 平铺无分组、配置按钮文案、弹框搜索高亮、nodeAgentOf、Edge FieldBlock。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { listClientFiles, readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const inspector = readClientFile('features/workflows/WorkflowInspector.tsx');
const kit = readClientFile('components/FormKit.tsx');
const css = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');
const dlg = readClientFile('components/SkillConfigDialog.tsx');
const wCss = readFileSync(`${here}src/client/styles/workflow.css`, 'utf8');

test('M9 ①: 会话行 = grid 两行结构 + min-width:0 + 省略号 + 删除列固定 + 会话名 ≥140px', () => {
  assert.match(css, /\.pl-session-row\{display:grid;grid-template-columns:minmax\(0,1fr\) auto;column-gap:8px;align-items:center/, 'two-column grid with fixed action column');
  assert.match(css, /\.pl-session-row > \.pl-fk-row-main\{display:flex;flex-direction:column;gap:2px;min-width:0\}/, 'left column two-line with min-width:0');
  assert.match(css, /\.pl-session-row \.pl-session-name\{min-width:140px/, 'session name keeps ≥140px readability');
  assert.match(css, /\.pl-session-row .*text-overflow:ellipsis;white-space:nowrap/, 'ellipsis on overflow');
  assert.match(css, /\.pl-session-row > \.pl-fk-row-actions\{grid-column:2;grid-row:1 \/ span 2/, 'delete button pinned to its own column across both rows');
  assert.match(inspector, /className="pl-session-row"/, 'session rows use the two-line grid class');
  assert.match(inspector, /className="pl-mini danger" disabled=\{fixed \|\| used > 0\}/, 'delete stays danger + disabled rules');
});

test('M9 ②: 任务负责人 = 只读值（左对齐）+ 普通按钮「更换」（无 caret、非 SearchPick）', () => {
  assert.match(inspector, /className="pl-button pl-owner-change" onClick=\{\(\) => onOpenPicker\(\{ mode: 'owner' \}\)\}/, 'plain button opens the owner picker');
  assert.match(css, /\.pl-owner-value\{align-self:flex-start;width:auto/, 'value block left-aligned, width auto');
  assert.match(css, /\.pl-owner-change\{align-self:flex-start;height:28px\}/, 'change button left-aligned, 28px');
  const ownerLine = inspector.slice(inspector.indexOf("label={tr('workflows.inspector.ownerLabel')}\n"), inspector.indexOf("label={tr('workflows.inspector.ownerLabel')}") + 600);
  assert.ok(!ownerLine.includes('caret'), 'no caret arrow on the owner control');
  assert.ok(!ownerLine.includes('SearchPick'), 'owner control is not a SearchPick');
  assert.match(inspector, /tr\('workflows\.inspector\.changeOwner'\)/, 'button copy uses the dict key');
});

test('M9 ③: 概览 pills 上间距 12px', () => {
  assert.match(css, /\.pl-wf-inspector \.stat\{margin-top:12px\}/, 'stat gap tightened to 12px');
});

test('M9 ④: 分段控件不换行 + 选项高 30 + flex:1', () => {
  assert.match(css, /\.pl-fk-radio\{display:flex;flex-wrap:nowrap;gap:6px\}/, 'no wrapping');
  assert.match(css, /\.pl-fk-radio-opt\{flex:1 1 0;min-width:0;height:30px;white-space:nowrap/, 'options fixed 30px height, equal width');
});

test('M9 ⑤: Skills 文案 + 平铺无分组 + 独有 chip 主题色边框', () => {
  assert.equal(dict.zh['workflows.inspector.skillsLabel'], 'Skills');
  assert.equal(dict.en['workflows.inspector.skillsLabel'], 'Skills');
  assert.ok(!inspector.includes("tr('workflows.inspector.ownedGroup')") && !inspector.includes("tr('workflows.inspector.refGroup')"), 'no group titles');
  assert.match(kit, /'pl-fk-chip' \+ \(it\.owned \? ' owned' : ''\)/, 'Chips supports owned flag');
  assert.match(css, /\.pl-fk-chip\.owned\{border-color:var\(--pl-scope-own\)\}/, 'owned chip uses theme border colour');
});

test('M9 ⑥: 配置 Skill 按钮文案（无加号）', () => {
  assert.equal(dict.zh['workflows.inspector.configSkill'], '配置 Skill');
  assert.match(inspector, /label=\{tr\('workflows\.inspector\.configSkill'\)\}/, 'AddAction uses the dict copy');
});

test('M9 ⑦: Skill 配置弹框搜索 + 高亮 + Esc 清空', () => {
  assert.match(dlg, /skillQuery/, 'search state exists');
  assert.match(dlg, /tr\('skills\.configSearchPlaceholder'\)/, 'search input present');
  assert.match(dlg, /pl-fk-hl/, 'match highlight mark');
  assert.match(dlg, /if \(e\.key === 'Escape'\) \{ setSkillQuery\(''\); \}/, 'Esc clears the query');
  assert.match(css, /\.pl-fk-hl\{background:color-mix/, 'highlight uses a token-based background');
});

test('M9 ⑧: nodeAgentOf 解析入口——l1_owner 实时走 l1Owner', () => {
  assert.match(inspector, /if \(n\.assigneeKind === 'l1_owner' \|\| sess\?\.kind === 'l1_owner'\) return l1Owner\.agent \|\| null;/, 'l1_owner resolves live from l1Owner');
  assert.match(inspector, /const currentAgent = \(n: any\) => \{/, 'single resolution entry used by all displays');
});

test('M9 ⑨: Edge Edit 走 FieldBlock（无裸 .field）', () => {
  const edge = inspector.slice(inspector.indexOf('const renderEdge ='), inspector.indexOf('const renderBoundAgent'));
  assert.ok(!edge.includes('className="field"'), 'no legacy .field in edge editor');
  assert.match(edge, /<FK\.FieldBlock/, 'edge editor uses FieldBlock');
  assert.match(edge, /<FK\.ValueText/, 'edge editor shows current values');
});
