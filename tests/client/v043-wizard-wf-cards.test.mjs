/* v0.4.3 前端守卫：工作流列表筛选简化（全部/有变动）+ 卡片版本/变动徽标 + 新建任务两步向导（会话模型预填与覆写）。
   每条均配契约级断言，注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const wfws = readClientFile('features/workflows/WorkflowWorkspace.tsx');
const dialog = readClientFile('features/tasks/NewTaskDialog.tsx');
const panel = readClientFile('features/shells/WorkspacePanel.tsx');
const sessModal = readClientFile('features/workflows/SessionManageModal.tsx');
const wfCss = readClientFile('styles/workflow.css');
const tasksCss = readClientFile('styles/tasks.css');
const primitivesCss = readClientFile('styles/primitives.css');

/* 取单条 CSS 规则体：从「选择器{」起到第一个「}」止，避免 [^}]* 跨规则误配。 */
const ruleBody = (css, selector) => {
  const at = css.indexOf(`${selector}{`);
  return at < 0 ? '' : css.slice(at + selector.length + 1, css.indexOf('}', at));
};

test('v0.4.3 guard ①: 工作流列表筛选仅保留 all / changed（命中 hasUnpublishedChanges），卡片展示版本与变动徽标', () => {
  /* 筛选分段只有「全部」与「有变动」，删除旧 draft / published 筛选分段。 */
  assert.match(wfws, /segments=\{\[\{ key: 'all', label: tr\('common\.all'\) \}, \{ key: 'changed', label: tr\('workflows\.filterChanged'\) \}\]\}/,
    'FilterBar segments must be strictly all + changed');
  assert.ok(!wfws.includes("key: 'draft'") && !wfws.includes("key: 'published'"),
    'old draft/published filter segments must be removed');
  assert.match(wfws, /filter === 'changed' \? Boolean\(g\.hasUnpublishedChanges\) : true/,
    'changed filter matches Boolean(g.hasUnpublishedChanges)');

  /* 卡片标题行显示最新已发布版本（或未发布）+ 有变动徽标。 */
  const cardStart = wfws.indexOf("className={'pl-wf-card' +");
  const cardEnd = wfws.indexOf('</div>); })}', cardStart);
  assert.ok(cardStart > 0 && cardEnd > cardStart, 'workflow card block located');
  const cardBlock = wfws.slice(cardStart, cardEnd);
  assert.match(cardBlock, /g\.publishedVersion != null \? <span className="pl-wf-ver pl-wf-card-ver">\{`v\$\{g\.publishedVersion\}`\}<\/span> : <span className="pl-badge pl-wf-unpub">\{tr\('workflows\.badgeUnpublished'\)\}<\/span>/,
    'card shows published version vN or 未发布 badge');
  assert.match(cardBlock, /g\.hasUnpublishedChanges \? <span className="pl-badge pl-wf-changed">\{tr\('workflows\.badgeChanged'\)\}<\/span> : null/,
    'card shows 有变动 badge when hasUnpublishedChanges is true');
  assert.match(wfCss, /\.pl-badge\.pl-wf-changed\{[^}]*--dsw-alias-state-warn-primary/,
    'changed badge uses warning semantic token');
});

test('v0.4.3 guard ②: NewTaskDialog 两步向导（步骤切换、fetchCatalog、publishedSessions 预填、复用 SessionModelPicker/SessionAgentInline、换流才重置、提交 sessionModels）', () => {
  assert.match(dialog, /const \[step, setStep\] = useState<1 \| 2>\(1\);/, 'wizard tracks step 1 | 2');
  assert.match(dialog, /<Modal onClose=\{onClose\} label=\{tr\('tasks\.newTask'\)\} wide=\{step === 2\}>/, 'step 2 widens the modal');
  assert.match(dialog, /fetchCatalog\(sessionId\)/, 'preloads model catalog with sessionId');
  assert.match(dialog, /tasks\.wizard\.stepBasic/, 'step 1 indicator copy wired');
  assert.match(dialog, /tasks\.wizard\.stepModels/, 'step 2 indicator copy wired');
  assert.match(dialog, /tasks\.wizard\.next/, 'step 1 primary action is Next');
  assert.match(dialog, /tasks\.wizard\.prev/, 'step 2 back action is Prev');

  /* 已发布版本视图对齐后端契约：publishedDefaultL1AgentId / publishedDefaultL1Name / publishedSessions。 */
  assert.match(dialog, /defaultL1AgentId: selectedGraph\.publishedDefaultL1AgentId \?\? selectedGraph\.defaultL1AgentId/,
    'pubView prefers publishedDefaultL1AgentId');
  assert.match(dialog, /sessions: selectedGraph\.publishedSessions \?\? selectedGraph\.sessions \?\? \[\]/,
    'pubView prefers publishedSessions');

  /* 切换工作流才重置预填模型，同工作流上一步/下一步保留用户改动。 */
  assert.match(dialog, /const loadedGraphIdRef = useRef<string>/, 'tracks loaded graphId to avoid wiping edits on Back/Next');
  assert.match(dialog, /if \(gid === loadedGraphIdRef\.current\) return;/, 'preserves user edits when staying on the same workflow');
  assert.match(dialog, /setSessionModels\(buildDefaultSessionModels\(selectedGraph\)\);/, 'resets defaults when switching workflow');

  /* 复用 SessionManageModal 公共组件与 isProviderModel 校验。 */
  assert.match(dialog, /<SessionAgentInline agent=\{agent\} size=\{18\}/, 'reuses SessionAgentInline');
  assert.match(dialog, /<SessionModelPicker value=\{sessionModels\[s\.key\] \?\? ''\} options=\{modelOptions\} disabled=\{isHuman\}/, 'reuses SessionModelPicker with human disabled');
  assert.match(dialog, /if \(m && !isProviderModel\(m\)\)/, 'validates non-empty session models with isProviderModel');
  assert.match(dialog, /sessionModels: cleaned/, 'submit includes sessionModels');

  /* 宽弹窗样式；下拉裁切改由「空间不足自动向上弹出」解决，不再依赖底部留白。 */
  assert.match(tasksCss, /\.pl-modal-panel\.pl-modal-wide:has\(\.pl-newtask-wizard\)/, 'step 2 wide modal overrides 440px cap');
  assert.ok(!/margin-bottom:\s*\d+px/.test(ruleBody(tasksCss, '.pl-newtask-models-list')), 'no bottom-padding hack left on the wizard list');
  assert.match(sessModal, /const up = below < MENU_H && above > below;/, 'picker flips upward when there is less room below than above');
  assert.match(sessModal, /if \(cy === 'auto' \|\| cy === 'scroll' \|\| cy === 'hidden'\)/, 'picker measures the nearest clipping ancestor, not the viewport');
  assert.match(sessModal, /className=\{'pl-combo-menu' \+ \(dropUp \? ' up' : ''\)\}[^>]*style=\{\{ maxHeight: maxMenuH \}\}/, 'menu gets the up class and a measured max height');
  assert.match(primitivesCss, /\.pl-combo-menu\.up\{top:auto;bottom:calc\(100% \+ 4px\)/, 'upward menu anchors to the input top edge');
  assert.ok(!/margin-bottom:\s*\d+px/.test(ruleBody(primitivesCss, '.pl-session-modal-list')), 'no bottom-padding hack left on the manage-sessions list');
});

test('v0.4.3 guard ③: WorkspacePanel 向 NewTaskDialog 传 agents/sessionId 并转发 sessionModels 到 task.create', () => {
  assert.match(panel, /<NewTaskDialog published=\{publishedGraphs\} agents=\{state\?\.agents \|\| \[\]\} sessionId=\{sessionId\}/,
    'WorkspacePanel passes agents and sessionId to NewTaskDialog');
  assert.match(panel, /\.\.\.\(hasSessionModels \? \{ sessionModels: v\.sessionModels \} : \{\}\)/,
    'WorkspacePanel forwards non-empty sessionModels to task.create');
});

test('v0.4.3 guard ④: i18n 新增 10 个双语键成对齐全、无 Cycle 混入中文、totals 对齐', () => {
  const keys = [
    'workflows.filterChanged',
    'workflows.badgeUnpublished',
    'workflows.badgeChanged',
    'tasks.wizard.stepBasic',
    'tasks.wizard.stepModels',
    'tasks.wizard.next',
    'tasks.wizard.prev',
    'tasks.wizard.modelsDesc',
    'tasks.wizard.invalidModel',
    'tasks.wizard.emptySessions',
  ];
  for (const k of keys) {
    assert.ok(dict.zh[k] && dict.en[k], `missing zh/en key: ${k}`);
    assert.ok(!/[\u4e00-\u9fff]/.test(dict.en[k]), `en value of ${k} must not contain CJK: ${dict.en[k]}`);
    assert.ok(!/Cycle/.test(dict.zh[k]), `zh value of ${k} must not contain Cycle: ${dict.zh[k]}`);
  }
  assert.equal(dict.zh['workflows.filterChanged'], '有变动');
  assert.equal(dict.zh['workflows.badgeUnpublished'], '未发布');
  assert.equal(dict.zh['workflows.badgeChanged'], '有变动');
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'zh totals match');
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'en totals match');
});
