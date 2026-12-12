/* v0.4 M6 检查器信息架构守卫：Node/Workflow Edit 互切、会话管理区只在 Workflow Edit、
   两模式的段落顺序、只读 Agent 卡。锚点契约级（键名/回调/标签顺序），注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readClientFile } from '../fixtures/client-source.mjs';

const inspector = readClientFile('features/workflows/WorkflowInspector.tsx');
const assetFields = readClientFile('components/AssetFields.tsx');

const sliceNode = () => inspector.slice(inspector.indexOf('  const renderNode = (n: any) => {'), inspector.indexOf('  const ownerAgent ='));
const sliceGraph = () => inspector.slice(inspector.indexOf('  const renderGraph = () => (<>'), inspector.indexOf('  /* v0.4 M3：会话管理区'));

test('IA guard ①: Node Edit 有「编辑整个工作流」入口（onSelect(null) 切回 Workflow Edit）', () => {
  assert.match(inspector, /workflows\.inspector\.toWorkflowEdit/, 'copy key exists');
  assert.match(sliceNode(), /<button className="pl-mini"[^>]*onClick=\{\(\) => onSelect\(null\)\}[^>]*>\{tr\('workflows\.inspector\.toWorkflowEdit'\)\}/,
    'entry button sits in the Node Edit header and clears the selection');
});

test('IA guard ②: 会话管理区只在 Workflow Edit 渲染', () => {
  /* v0.4.2 修正：M6 曾在 renderGraph 内嵌一份、又在底部全局再渲染一份，真机出现两块会话管理区。
     判据改为「全文件只有一处 renderSessions() 调用，且它落在 renderGraph 函数体内」。 */
  const calls = inspector.split('renderSessions()').length - 1;
  assert.equal(calls, 1, 'renderSessions must be called exactly once (no duplicate manager)');
  const graphAt = inspector.indexOf('  const renderGraph = () => (');
  const mgrDefAt = inspector.indexOf('  const renderSessions = () => {');
  const callAt = inspector.indexOf('{renderSessions()}');
  assert.ok(graphAt > 0 && callAt > graphAt && callAt < mgrDefAt, 'the only renderSessions() call sits inside renderGraph (Workflow Edit)');
  const nodeSlice = sliceNode();
  assert.ok(!nodeSlice.includes('renderSessions()'), 'Node Edit must not render the sessions manager');
  const edgeSlice = inspector.slice(inspector.indexOf('  const renderEdge = (e: any, index: number) => (<>'), inspector.indexOf('  /* v0.4 M6：只读 Agent 卡'));
  assert.ok(!edgeSlice.includes('renderSessions()'), 'Edge Edit must not render the sessions manager');
});

test('IA guard ③: Workflow Edit 段落顺序——名称→描述→任务负责人→概览 pills→会话→校验（无添加节点按钮）', () => {
  const g = sliceGraph();
  const idx = ['agents.nameField', 'tasks.descLabel', 'workflows.inspector.ownerLabel', 'workflows.nodeCount', 'renderSessions()', 'workflows.inspector.validationTitle']
    .map(k => g.indexOf(k));
  assert.ok(idx.every(i => i > 0) && idx.every((v, i) => i === 0 || v > idx[i - 1]), `workflow edit order: ${idx}`);
  assert.ok(!g.includes("addNode('agent')") && !g.includes("addNode('human')"), 'add-node buttons removed from the inspector');
  assert.ok(!g.includes('workflows.inspector.startEndFixed'), 'startEndFixed hint removed from the inspector');
});

test('IA guard ④: Node Edit 段落顺序——名称→类型→会话→提示词→Skill→默认模型→出边→添加出边', () => {
  const n = sliceNode();
  const anchors = [
    ['名称', '<Fld label={tr(\'agents.nameField\')}>'],
    ['类型', "<Fld label={tr('workflows.inspector.typeLabel')}>"],
    ['会话', '<SessionField n={n} />'],
    ['提示词', '<PromptField value={n.prompt'],
    /* Skill 与默认模型在同一个 AssetFields 调用内渲染；内部顺序（Skill→模型）由 IA guard ⑥ 的 skillsFirst 锁定。 */
    ['Skill→默认模型（AssetFields）', '<AssetFields showModels={true} skillsFirst={true}'],
    ['出边', "tr('workflows.inspector.outEdges')"],
    ['添加出边', "tr('workflows.inspector.addOutEdge')"],
  ].map(([label, needle]) => ({ label, i: n.indexOf(needle) }));
  const bad = anchors.filter(a => a.i < 0).map(a => a.label);
  assert.deepEqual(bad, [], `missing anchors: ${bad}`);
  assert.ok(anchors.every((a, i) => i === 0 || a.i > anchors[i - 1].i),
    `node edit order must be 名称→类型→会话→提示词→Skill+默认模型→出边→添加出边, got ${anchors.map(a => `${a.label}@${a.i}`)}`);
});

test('IA guard ⑤: 只读 Agent 卡含头像、显示名、Slug 与会话名上下文', () => {
  const card = inspector.slice(inspector.indexOf('const renderBoundAgent'), inspector.indexOf('  const renderNode ='));
  assert.match(card, /<Avatar agent=\{agent\} size=\{22\} \/>/, 'avatar at 22px');
  assert.match(card, /\{agent \? agentName\(agent\)/, 'agent display name shown');
  assert.match(card, /className="pl-muted pl-mono"[^>]*>\{agent\.name\}/, 'slug in mono secondary colour');
  assert.match(card, /\{tr\('workflows\.sessionField'\)\} \{s\.name \|\| s\.key\}/, 'session name gives the context line');
  assert.match(card, /isL1Session \? <span className="pl-badge L1"/, 'l1 session gets the L1 badge');
});

test('IA guard ⑥: AssetFields 支持 Skill/模型拆序（skillsFirst），Skill 配置弹框入口保留', () => {
  assert.match(assetFields, /skillsFirst = false/, 'skillsFirst prop exists (default keeps the old order)');
  assert.match(assetFields, /skillsFirst \? <>\{skillsField\}\{showModels \? modelsField : null\}<\/> : <>\{showModels \? modelsField : null\}\{skillsField\}<\/>/, 'order switch implemented');
  assert.match(assetFields, /onOpenSkillConfig/, 'skill config dialog entry preserved');
});
