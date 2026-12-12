/* v0.3.0 四项入口收敛守卫（2026-12-12 Geeson 定稿）。覆盖四项不回潮：
   ① 设置页菜单不含 prompt 分区（实现保留未挂载——详见 settings-page-layout.test.mjs，此处只做补充锚点）；
   ② AssetFields 支持 showModels 开关，且两处调用（Agent 编辑 / 工作流节点编辑）都传 false；
   ③ Agent 列表页没有「新建真人」按钮；
   ④ 工作流页工作区模式只有 own 分组，三入口顺序「空白创建/模板创建/导入」，
      workflows.globalReadonlyHint 不再被渲染；
   ⑤ 真人固化：AgentProfile 对 kind='human' 不渲染删除按钮（Host 拒删由 integration 覆盖）。
   每条判据都是契约级：键名、开关名、分组数组字面量——注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const src = readClientSource();

const wsPage = readClientFile('features/settings/WorkspaceSettingsPage.tsx');
const assetFields = readClientFile('components/AssetFields.tsx');
const agentProfile = readClientFile('features/agents/AgentProfile.tsx');
const agentPage = readClientFile('features/agents/AgentPage.tsx');
const wfws = readClientFile('features/workflows/WorkflowWorkspace.tsx');

test('entry guard ①: ws settings menu has no prompt category while PromptSection stays mounted-off', () => {
  const menuStart = wsPage.indexOf('const WS_MENU_GROUPS');
  assert.ok(menuStart > 0, 'WS_MENU_GROUPS exists');
  const menuBlock = wsPage.slice(menuStart, wsPage.indexOf('function WorkspaceSettingsPage'));
  assert.ok(!/id: 'prompt'/.test(menuBlock), 'prompt category stays out of the menu');
  assert.match(wsPage, /export function PromptSection/, 'PromptSection implementation kept (unmounted)');
  assert.ok(!/activeGroup === 'prompt'/.test(wsPage), 'prompt stage must not mount');
});

test('entry guard ②: AssetFields exposes showModels, AgentProfile hides models, Node Edit has no model, SessionManageModal owns session model', () => {
  assert.match(assetFields, /showModels = true/, 'AssetFields defaults to showing models (switch exists)');
  assert.match(agentProfile, /<AssetFields showModels=\{false\}/, 'Agent editing hides the model entry');
  const inspector = readClientFile('features/workflows/WorkflowInspector.tsx');
  const sessModal = readClientFile('features/workflows/SessionManageModal.tsx');
  /* v0.4 M10：默认模型归属会话——Node Edit 彻底移除模型字段，模型单选移入「管理会话」弹框。 */
  assert.ok(!inspector.includes('AgentCombo') && !inspector.includes("tr('agents.modelField')"), 'Node Edit has no model entry');
  assert.match(sessModal, /export function SessionModelPicker/, 'SessionManageModal hosts the single-select session model picker');
  assert.match(inspector, /tr\('workflows\.sessionModelInherit'\)/, 'session table shows inherit-Agent copy when model is empty');
  /* 客户端不允许出现省略 showModels 的 AssetFields 用法（防止新增入口默认露出模型）。 */
  const callers = [...src.matchAll(/<AssetFields(?![^>]*showModels)/g)].length;
  assert.equal(callers, 0, `every AssetFields call site must pass showModels explicitly (found ${callers} without it)`);
});

test('entry guard ③: agent list page offers no new-human entry', () => {
  assert.ok(!agentPage.includes("'agents.newHuman'") && !agentPage.includes('agents.newHuman'), 'AgentPage must not render the new-human button');
  assert.match(agentPage, /open\(null, true, 'agent'\)/, 'create entry only opens the agent-kind form');
  /* 新建表单 kind 只能是 agent；human 不可经 UI 新建（Host agent.create 保留）。 */
  assert.match(agentProfile, /initialKind \|\| 'agent'/, 'form kind defaults to agent');
});

test('entry guard ④: workspace workflow page is own-only with the fixed 3-entry order', () => {
  /* 工作区分组数组只剩 own；全局模板退化为模板创建里的可选来源。 */
  assert.match(wfws, /groups = isGlobal \? \[\{ key: 'global', title: tr\('workflows\.templateGroup'\), list: filtered \}\] : \[\{ key: 'own', title: tr\('workflows\.groupOwn'\), list: own \}\]/,
    'workspace scope renders exactly one own group');
  /* 三入口固定顺序：newBlank → newFromTemplate → import（同一字面量内按此顺序出现）。 */
  const btnsStart = wfws.indexOf('const createBtns = isGlobal');
  assert.ok(btnsStart > 0, 'createBtns block found');
  /* 只取工作区分支（isGlobal 三元里的第二段），避免全局分支的 import 干扰顺序判定。 */
  const wsBranchStart = wfws.indexOf(': <><button', btnsStart), wsBranchEnd = wfws.indexOf('</>;', wsBranchStart);
  const wsBranch = wfws.slice(wsBranchStart, wsBranchEnd);
  const order = ['workflows.newBlank', 'workflows.newFromTemplate', "tr('common.import')"].map(k => wsBranch.indexOf(k));
  assert.ok(order.every(i => i > 0) && order[0] < order[1] && order[1] < order[2], 'blank → template → import order');
  for (const k of ['workflows.newBlank', 'workflows.newFromTemplate', 'common.import']) {
    assert.ok(dict.zh[k] && dict.en[k], `copy key ${k} must exist in zh and en`);
  }
  assert.ok(!src.includes('workflows.globalReadonlyHint'), 'globalReadonlyHint is no longer rendered anywhere');
  assert.ok(dict.zh['workflows.globalReadonlyHint'] && dict.en['workflows.globalReadonlyHint'], 'retired key may stay in the dictionary');
  /* v0.3.0 M2：模板创建改为弹框（pick/confirm 两步），不再有内联卡片。 */
  assert.match(wfws, /tplOpen && !isGlobal \? <Modal/, 'workflow template picker is a Modal');
  assert.ok(!wfws.includes('{!isGlobal && tplOpen ?'), 'inline template card removed (M2 modal replaced it)');
});

test('entry guard ⑤: human agents get no delete button in AgentProfile', () => {
  assert.match(agentProfile, /const canDelete = !isNew && !readOnly && scope === 'workspace' && !human,/,
    'canDelete excludes humans (built-in, fixed role)');
  assert.ok(!/<ConfirmButton[^>]*disabled=\{[^}]*human/.test(agentProfile), 'no human-only disabled delete variant');
});
