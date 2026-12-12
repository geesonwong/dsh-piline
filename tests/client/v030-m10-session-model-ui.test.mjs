/* v0.4 M10 前端守卫：覆盖 B1–B7 与里程碑 C 全部契约。
   B1 Node Edit 去掉模型字段；
   B2 Workflow Edit 会话只读表格 + 管理会话弹框（改名/删会话/单选默认模型）；
   B3 会话改名输入框左对齐、透明底、hover/focus 边框、编辑/只读同高零跳变；
   B4 所有会话行（含 L1/真人）统一「头像 + Agent Name + Agent ID」，禁代号顶替；
   B5 Workflow Edit 描述框 rows=8 且 min-height:192px，仍可垂直 resize；
   B6 换负责人后画布节点实时更新（resolveNodeAgent 统一入口）；
   B7 环节独有 Skill 不渲染无效 ×，引用 Skill 仍带可用 ×；
   C  Agent 列表页分组标题 = Agents（zh/en），工作流页仍为「工作流」。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';
import { resolveNodeAgent, resolveSessionAgent } from '../../lib/shared/l1-owner.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const inspector = readClientFile('features/workflows/WorkflowInspector.tsx');
const sessModal = readClientFile('features/workflows/SessionManageModal.tsx');
const editor = readClientFile('features/workflows/WorkflowEditor.tsx');
const canvas = readClientFile('features/workflows/WorkflowCanvas.tsx');
const draft = readClientFile('features/workflows/useWorkflowDraft.tsx');
const agentPage = readClientFile('features/agents/AgentPage.tsx');
const wfws = readClientFile('features/workflows/WorkflowWorkspace.tsx');
const format = readClientFile('lib/format.tsx');
const css = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');

test('M10 B1: Node Edit 无模型块，顺序为 名称→类型→会话→提示词→Skills→出边', () => {
  const nodeSlice = inspector.slice(inspector.indexOf('const renderNode ='), inspector.indexOf('const ownerAgent ='));
  assert.ok(!nodeSlice.includes("tr('agents.modelField')"), 'no model FieldBlock in Node Edit');
  assert.ok(!nodeSlice.includes('ModelCombo') && !inspector.includes('AgentCombo'), 'no AgentCombo model input in WorkflowInspector');
  const order = ["tr('agents.nameField')", '<FK.Segment', '<SessionField', '<PromptField', "tr('workflows.inspector.skillsLabel')", "tr('workflows.inspector.outEdges')"].map(s => nodeSlice.indexOf(s));
  assert.ok(order.every(i => i > 0) && order.every((v, i) => i === 0 || v > order[i - 1]), `order=${order}`);
});

test('M10 B2: Workflow Edit 会话区为只读表格 + 管理会话按钮弹框（改名/删除/单选模型）', () => {
  const sessSlice = inspector.slice(inspector.indexOf('const renderSessions ='));
  assert.match(sessSlice, /<table className="pl-session-table"/, 'read-only <table> in Workflow Edit');
  assert.ok(!sessSlice.includes('<input') && !sessSlice.includes('removeSession') && !sessSlice.includes('renameSession'), 'Workflow Edit sessions table is strictly read-only');
  assert.match(sessSlice, /onClick=\{\(\) => onManageSessions\?\.\(\)\}>\{tr\('workflows\.manageSessions'\)\}/, 'Manage Sessions button opens modal');
  assert.match(sessSlice, /tr\('workflows\.sessionModelInherit'\)/, 'empty session model displays 沿用 Agent');
  assert.match(editor, /\{sessionModalOpen \? <SessionManageModal/, 'WorkflowEditor mounts SessionManageModal');
  assert.match(sessModal, /<Modal onClose=\{onClose\} label=\{tr\('workflows\.manageSessionsTitle'\)\} scope=\{true\} wide=\{true\}>/, 'modal mounts via OverlaySlot wide Modal');
  assert.match(sessModal, /export function SessionModelPicker/, 'searchable single-select model picker present');
  assert.match(sessModal, /catalogModelOptions\(catalog\)/, 'model picker uses catalogModelOptions');
  assert.match(format, /value: `\$\{p\.id\}\/\$\{m\.id\}`/, 'catalogModelOptions emits canonical provider/model values');
  assert.match(draft, /setSessionModel/, 'draft exposes setSessionModel');
});

test('M10 B3: 会话改名输入框左对齐、透明底、hover/focus 边框、编辑与只读同高零跳变', () => {
  assert.match(css, /\.pl-session-name,\.pl-session-name-input\{[^}]*height:24px;line-height:22px;padding:0 6px;margin:0;box-sizing:border-box;border:1px solid transparent;[^}]*background:transparent;[^}]*font-size:var\(--pl-font-sm\);[^}]*text-align:left/, 'shared identical box model for read-only and editing states');
  assert.match(css, /\.pl-session-name:hover\{border-color:var\(--dsw-alias-border-l1\)\}/, 'border on hover (read-only)');
  assert.match(css, /\.pl-session-name-input:focus\{border-color:var\(--dsw-alias-brand-primary\);background:transparent\}/, 'brand border + transparent bg on focus');
  assert.match(sessModal, /className="pl-session-name-input"/, 'editing input uses pl-session-name-input (not pl-input)');
});

test('M10 B4: 所有会话行（含 L1 与真人）统一展示 头像 + Agent Name + Agent ID，禁代号顶替', () => {
  const sessSlice = inspector.slice(inspector.indexOf('const renderSessions ='));
  assert.match(sessSlice, /<SessionAgentInline agent=\{agent\} size=\{16\} \/>/, 'read-only table uses unified SessionAgentInline');
  assert.ok(!sessSlice.includes("tr('agents.kindHuman')") && !sessSlice.includes("tr('canvas.l1Badge')"), 'read-only table never substitutes 真人 / L1 总负责人 for Agent info');
  assert.match(sessModal, /<SessionAgentInline agent=\{agent\} size=\{18\}/, 'manage modal uses unified SessionAgentInline');
  assert.match(sessModal, /<Avatar agent=\{agent\} size=\{size\} \/>[\s\S]*?<span className="nm">\{dn\}<\/span>[\s\S]*?<span className="pl-mono slug">\{slug\}<\/span>/, 'SessionAgentInline renders Avatar + Agent Name + Agent ID');
  // 行为验证：真人与 L1 会话都解析到真实 Agent 对象
  const boss = { id: 'Boss', name: 'human', displayName: 'Boss', kind: 'human', avatarSeed: 'g4t7w2h6' };
  const lead = { id: 'a1', name: 'auditor', displayName: 'Neo（Aud）', kind: 'agent', avatarSeed: 'aud1' };
  const d = { defaultL1AgentId: 'a1', defaultL1Name: 'Neo（Aud）' };
  const resolvedL1 = resolveSessionAgent({ key: 'l1', kind: 'l1_owner', agentId: null }, d, [lead, boss]);
  const resolvedHuman = resolveSessionAgent({ key: 'human', kind: 'human', agentId: 'Boss' }, d, [lead, boss]);
  assert.equal(resolvedL1.name, 'auditor');
  assert.equal(resolvedHuman.id, 'Boss');
  assert.equal(resolvedHuman.name, 'human');
});

test('M10 B5: Workflow Edit 描述框高度 ×2（rows=8 + min-height:192px），仍可垂直 resize', () => {
  assert.match(inspector, /<FK\.TextArea value=\{draft\.description\} rows=\{8\} className="pl-wf-desc"/, 'Workflow Edit description uses rows=8 + pl-wf-desc');
  assert.match(css, /\.pl-fk-area\.pl-wf-desc\{min-height:192px;resize:vertical\}/, 'pl-wf-desc sets min-height:192px and resize:vertical');
});

test('M10 B6: 换负责人后画布节点视图函数实时返回新 Agent（含 l1_owner 与 sessionKey=l1）', () => {
  assert.match(canvas, /resolveNodeAgent\(n, defaultL1, agentMap, sessions\)/, 'WorkflowCanvas uses resolveNodeAgent');
  assert.match(editor, /<WorkflowCanvas[^>]*sessions=\{draft\.sessions\}/, 'WorkflowEditor passes draft.sessions to WorkflowCanvas');
  const a1 = { id: 'a1', name: 'auditor', displayName: 'Neo（Aud）', avatarSeed: 's1' };
  const a2 = { id: 'a2', name: 'developer', displayName: 'Larry（Dev）', avatarSeed: 's2' };
  const sessions = [{ key: 'l1', kind: 'l1_owner', name: 'L1 auditor', agentId: null, model: '' }];
  const n = { key: 'n1', kind: 'agent', assigneeKind: 'agent', agentId: 'a1', sessionKey: 'l1' };
  const before = resolveNodeAgent(n, { defaultL1AgentId: 'a1', sessions }, [a1, a2], sessions);
  const after = resolveNodeAgent(n, { defaultL1AgentId: 'a2', sessions }, [a1, a2], sessions);
  assert.equal(before.agent.id, 'a1');
  assert.equal(after.agent.id, 'a2');
  assert.equal(after.name, 'Larry（Dev）');
});

test('M10 B7: 环节独有 Skill 不渲染无效 ×，引用 Skill 仍带可用 ×', () => {
  const nodeSlice = inspector.slice(inspector.indexOf('const renderNode ='), inspector.indexOf('const ownerAgent ='));
  assert.match(nodeSlice, /\(n\.ownedSkills \|\| \[\]\)\.map\(\(o: any\) => \(\{ key: 'own:' \+ o\.name, label: o\.name, owned: true \}\)\)/, 'owned skill chips have owned:true and no onRemove');
  assert.match(nodeSlice, /\.map\(\(sk: string\) => \(\{ key: sk, label: sk, onRemove: \(\) => patchNode\(n\.key, \{ skills: strListOf\(n\.skills\)\.filter\(\(x: string\) => x !== sk\) \}\), removeLabel: tr\('agents\.removeSkill', \{ s: sk \}\) \}\)\)/, 'referenced skill chips keep functional onRemove');
});

test('M10 C: Agent 列表页分组标题 = Agents（zh/en），工作流列表页仍为「工作流」', () => {
  assert.equal(dict.zh['agents.groupOwn'], 'Agents', 'zh agents.groupOwn is Agents');
  assert.equal(dict.en['agents.groupOwn'], 'Agents', 'en agents.groupOwn is Agents');
  assert.equal(dict.zh['workflows.groupOwn'], '工作流', 'zh workflows.groupOwn stays 工作流');
  assert.equal(dict.en['workflows.groupOwn'], 'Workflows', 'en workflows.groupOwn stays Workflows');
  assert.match(agentPage, /title: tr\('agents\.groupOwn'\)/, 'AgentPage uses agents.groupOwn');
  assert.ok(!agentPage.includes("tr('workflows.groupOwn')"), 'AgentPage no longer references workflows.groupOwn');
  assert.match(wfws, /title: tr\('workflows\.groupOwn'\)/, 'WorkflowWorkspace keeps workflows.groupOwn');
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'zh totals synced');
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'en totals synced');
});
