/* v0.3.0 M2 前端守卫：Slug ID 输入框、Agent 页两入口、工作流模板弹框与引入清单、字典齐备。
   锚点均为契约级（键名、开关表达式、集合要素），注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

const profile = readClientFile('features/agents/AgentProfile.tsx');
const agentPage = readClientFile('features/agents/AgentPage.tsx');
const wfws = readClientFile('features/workflows/WorkflowWorkspace.tsx');

test('slug guard ①: Agent 编辑页的 Slug 输入三态——新建可编辑、编辑只读、真人固定 human', () => {
  assert.match(profile, /agents\.slugField/, 'slug field label uses the dictionary');
  assert.match(profile, /disabled=\{readOnly \|\| !isNew \|\| human\}/, 'slug editable only on create for non-humans');
  assert.match(profile, /value=\{human \? 'human' : \(f\.slug \|\| ''\)\}/, 'human slug is pinned to the literal human');
  assert.match(profile, /slug: agent\?\.name \|\| slugifyName\(displayName\)/, 'create pre-fills a slug derived from the display name');
  assert.match(profile, /AGENT_SLUG_RE\.test\(String\(f\.slug \|\| ''\)\)/, 'client validates the slug contract');
  assert.match(profile, /disabled=\{busy \|\| slugInvalid\}/, 'save disabled while the slug is invalid');
});

test('slug guard ②: Agent 页只列自有分组、无 newHuman、两入口顺序「空白创建 → 模板创建」', () => {
  /* 工作区分支的分组数组只剩 local 一项，标题使用 agents.groupOwn（Agents）；全局页保持原样。 */
  assert.match(agentPage, /groups = scope === 'global' \? \[\{ key: 'global'[^}]+\}\] : \[\{ key: 'local', title: tr\('agents\.groupOwn'\), list: localList \}\]/,
    'workspace agent page renders exactly one own group titled Agents');
  assert.ok(!agentPage.includes("{ key: 'global', title: tr('workflows.srcGlobal')"), 'no global group on the workspace agent page');
  assert.ok(!agentPage.includes('agents.newHuman'), 'no new-human entry');
  /* 两入口顺序：createBtns 字面量里 blankBtn 在 tplBtn 之前。 */
  const btns = agentPage.slice(agentPage.indexOf('const createBtns'), agentPage.indexOf('const groupBody'));
  const order = [btns.indexOf('{blankBtn}'), btns.indexOf('{tplBtn}')];
  assert.ok(order[0] >= 0 && order[1] > order[0], 'blank create precedes template create');
  assert.match(agentPage, /tplOpen \? <Modal/, 'template creation opens a Modal');
});

test('slug guard ③: 工作流模板弹框的引入清单三要素——agentId+默认L1、排除真人、与本地 slug 比对', () => {
  /* 三要素锚点：可读、契约级，不断言整段实现。 */
  assert.match(wfws, /\[g\.defaultL1AgentId, \.\.\.\(g\.nodes \|\| \[\]\)\.map\(\(n: any\) => n\.agentId\)\]/,
    'collects node agentIds plus the version default L1');
  assert.match(wfws, /a\.kind === 'human'/, 'excludes human agents from the import list');
  assert.match(wfws, /localSlugs\.has\(String\(a\.name \|\| ''\)\)/, 'compares global slugs against local slugs');
  /* 弹框两步：pick → confirm 就地切换，不二次弹框。 */
  assert.match(wfws, /setTplStep\('confirm'\)/, 'picker advances to the confirm step');
  assert.match(wfws, /: tplIntro \? <>/, 'intro list replaces the picker inside the same modal');
  assert.match(wfws, /workflows\.templateIntroTitle/, 'intro list rendered with its title key');
  assert.match(wfws, /const tplIntro = useMemo/, 'missing-agent computation is live (memoized on the picked template)');
  assert.ok(!wfws.includes('{!isGlobal && tplOpen ?'), 'old inline template picker (pre-M2 modal) removed');
});

test('slug guard ④: 字典新键 zh/en 齐全且 totals 对齐', () => {
  const keys = ['agents.slugField', 'agents.slugPlaceholder', 'agents.slugHint', 'agents.slugInvalid',
    'agents.newFromTemplate', 'agents.templatePickerTitle', 'agents.templatePickerDesc', 'agents.templateEmpty', 'agents.templateUse',
    'workflows.templateIntroTitle', 'workflows.templateIntroWorkflow', 'workflows.templateIntroAgents', 'workflows.templateIntroNoAgents',
    'workflows.templateConfirm', 'workflows.templateBack'];
  for (const k of keys) {
    assert.ok(dict.zh[k] && dict.en[k], `missing key ${k}`);
    assert.ok(!/[\u4e00-\u9fff]/.test(dict.en[k]), `en value of ${k} must not contain CJK`);
  }
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'zh total matches');
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'en total matches');
  assert.equal(Object.keys(dict.zh).length, Object.keys(dict.en).length, 'zh/en key sets identical');
});
