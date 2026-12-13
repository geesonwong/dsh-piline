/* v0.4 M7 守卫：FormKit 覆盖两个编辑面、裸 select 根治、dirty 基线比对、列表修正。
   反向探针：注入违规 → 抓红 → 还原复绿。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { listClientFiles, readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const kit = readClientFile('components/FormKit.tsx');
const inspector = readClientFile('features/workflows/WorkflowInspector.tsx');
const draft = readClientFile('features/workflows/useWorkflowDraft.tsx');
const css = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');
const wfCss = readFileSync(`${here}src/client/styles/workflow.css`, 'utf8');

test('FK guard ⑧ (M8): 块间精确 20px —— 不由宿主容器 gap 承担', () => {
  /* 真机事故：块间距写在 .pl-fk-section 上，但检查器直接挂 .pl-fk-block，
     父级 gap:9px 导致块间实际只有 9px。现在块间距由兄弟 margin 精确定义，
     并要求检查器自身 gap:0，杜绝「规则写了但没生效」。 */
  assert.match(css, /\.pl-fk-block \+ \.pl-fk-block\{margin-top:20px\}/, 'block-to-block spacing is exactly 20px');
  /* 真机事故：概览 pills（.stat）与「会话」Section 前后塌陷成 0px，节奏断裂。 */
  assert.match(css, /\.pl-wf-inspector>\.stat\{margin:20px 0 0\}/, 'overview pills keep the 20px rhythm above');
  assert.match(css, /\.pl-fk-section \+ \.pl-fk-block\{margin-top:20px\}/, 'section → block keeps 20px');
  /* 真机事故：描述框只有 83px、看不清楚。 */
  assert.match(css, /\.pl-fk-area\{min-height:96px/, 'multi-line inputs start at 96px');
  assert.match(css, /\.pl-fk-prompt textarea\{min-height:200px/, 'prompt editor starts at 200px');
  const wfCss = readFileSync(`${here}src/client/styles/workflow.css`, 'utf8');
  assert.match(wfCss, /\.pl-wf-inspector\{[^}]*gap:0;/, 'inspector must not add its own gap (block margins own the spacing)');
});

test('M7 guard ①: FormKit 落地且覆盖两个编辑面（Field/TextInput/TextArea/RadioRow/Select/RowList/ButtonRow）', () => {
  for (const c of ['Field', 'TextInput', 'TextArea', 'RadioRow', 'Select', 'SearchPick', 'Chips', 'ReadonlyCard', 'RowList', 'Section', 'ButtonRow']) {
    assert.match(kit, new RegExp(`export function ${c}\\(`), `FormKit exports ${c}`);
  }
  assert.match(inspector, /import \* as FK from '\.\.\/\.\.\/components\/FormKit';/, 'inspector imports FormKit');
  assert.match(inspector, /<FK\.TextInput/, 'workflow/node names use FK.TextInput');
  assert.match(inspector, /<FK\.TextArea/, 'description uses FK.TextArea');
  assert.match(inspector, /<FK\.Segment/, 'node type uses FK.Segment (icon radio row)');
  assert.match(inspector, /<FK\.Select/, 'all inspector dropdowns use FK.Select');
  assert.match(inspector, /<FK\.RowList/, 'sessions and edge lists use FK.RowList');
  assert.match(inspector, /<FK\.ButtonRow/, 'inspector actions use FK.ButtonRow');
  assert.match(inspector, /<FK\.Section title=\{tr\('workflows\.sessionsTitle'\)\}/, 'sessions area is a FormKit Section');
});

test('M7 guard ②: 裸 select 根治——任何 client tsx 的 <select> 必须来自 FormKit 或带 pl-select 类', () => {
  const offenders = [];
  for (const file of listClientFiles(new Set(['.tsx']))) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/<select(?![^>]*className="[^"]*pl-(?:fk-)?select)[^>]*>/g)) {
      const line = src.slice(0, m.index ?? 0).split('\n').length;
      offenders.push(`${file.replace(/^.*src\/client\//, 'src/client/')}:${line}`);
    }
  }
  assert.deepEqual(offenders, [], `bare <select> found (use FormKit Select or className pl-select/pl-fk-select):\n  ${offenders.join('\n  ')}`);
  /* 兜底 CSS 在位：即使以后漏掉 className，样式也不会贴边。 */
  assert.match(css, /\.pl-root select:not\(\.pl-fk-select\)\{appearance:none/, 'fallback bare-select CSS present');
});

test('M7 guard ③: dirty 与基线比对（加载不置 dirty；保存重置基线；撤销到底自动回 false）', () => {
  assert.match(draft, /const baselineRef = useRef<any>\(JSON\.parse\(JSON\.stringify\(boot\.current\.draft\)\)\);/, 'baseline snapshot taken after normalization');
  assert.match(draft, /setDirty\(snapshotOf\(draftRef\.current\) !== snapshotOf\(baselineRef\.current\)\);/, 'dirty derives from baseline comparison');
  assert.match(draft, /const resetBaseline = \(\) => \{ baselineRef\.current = JSON\.parse\(JSON\.stringify\(draftRef\.current\)\); setDirty\(false\); \};/, 'save/publish resets the baseline');
  assert.match(draft, /if \(r\.ok\) \{ resetBaseline\(\);/, 'save resets baseline');
  assert.ok(!draft.includes('if (boot.current?.changed) setDirty(true);'), 'coordinate normalization no longer sets dirty');
});

test('M7 guard ④: 列表与分组修正——分组标题中性、空态不带「独有」、预览高度自适应', () => {
  assert.equal(dict.zh['workflows.groupOwn'], '工作流');
  assert.equal(dict.en['workflows.groupOwn'], 'Workflows');
  assert.equal(dict.zh['workflows.templateGroup'], '全部');
  assert.ok(!/独有/.test(dict.zh['empty.workflowsOwn']), 'workflow empty state drops workspace-only wording');
  assert.ok(!/独有/.test(dict.zh['empty.agentsOwn']), 'agent empty state drops workspace-only wording');
  assert.match(wfCss, /\.pl-wf-nodes\{display:flex;flex-direction:column;max-height:min\(60vh,560px\);overflow:auto/, 'preview node list height is adaptive');
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'zh totals aligned');
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'en totals aligned');
});
