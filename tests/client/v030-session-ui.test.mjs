/* v0.4 M3 会话编辑器守卫：草稿模型带 sessions 且保存始终提交、节点面板会话优先、
   会话管理区改名/删除保护、悬空 Agent 标红。锚点契约级，注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';

const wfws = readClientFile('features/workflows/WorkflowWorkspace.tsx');
const wfValidateSrc = readClientFile('features/workflows/useWorkflowDraft.tsx');
const wfShared = readFileSync(new URL('../../src/shared/wf-validate.ts', import.meta.url), 'utf8');
const tree = readClientFile('features/agents/AgentTree.tsx');
const taskWs = readClientFile('features/tasks/TaskWorkspace.tsx');

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const draft = readClientFile('features/workflows/useWorkflowDraft.tsx');
const inspector = readClientFile('features/workflows/WorkflowInspector.tsx');
const sessModal = readClientFile('features/workflows/SessionManageModal.tsx');
const editor = readClientFile('features/workflows/WorkflowEditor.tsx');
const format = readClientFile('lib/format.tsx');

test('session guard ①: 草稿模型与保存路径始终携带 sessions（不覆盖自定义会话）', () => {
  assert.match(draft, /sessions: \(graph\.sessions \|\| \[\]\)\.map/, 'draft init loads sessions from the graph');
  assert.match(draft, /sessionKey: n\.sessionKey \|\| null/, 'nodes keep their sessionKey in the draft');
  assert.match(draft, /sessions: \(d\.sessions \|\| \[\]\)\.map\(\(s: any\) => \(\{ key: s\.key, name: s\.name, kind: s\.kind, agentId: s\.agentId \|\| undefined, model: String\(s\.model \|\| ''\)\.trim\(\) \}\)\)/,
    'flatten always submits sessions (including model) with graph.save');
  assert.match(draft, /sessionKey: n\.nodeRole === 'normal' \? \(n\.sessionKey \|\| undefined\) : undefined/,
    'flattened nodes carry sessionKey');
  assert.match(format, /graphSessionKeyOf = \(agentId: any\): string => 's_' \+/, 'client derives stable session keys (host rule sync)');
});

test('session guard ②: 节点面板会话优先——已有会话只读复用、新建入口、真人只绑真人会话', () => {
  assert.match(inspector, /workflows\.sessionField/, 'session field exists');
  assert.match(inspector, /<option value="__new">\{tr\('workflows\.sessionNew'\)\}<\/option>/, 'new-session entry offered for agent nodes');
  assert.match(inspector, /isHuman \? humanSessions\(\)/, 'human nodes pick from human sessions only');
  assert.ok(!/value="__new">\{tr\('workflows\.sessionNew'\)\}<\/option>\)\}/.test(inspector), 'no new-session entry inside the human branch');
  assert.match(inspector, /workflows\.sessionReuse/, 'existing session shows the reuse hint (agent selector hidden)');
  assert.match(inspector, /value=\{cur \? renderBoundAgent\(cur/, 'bound nodes show the read-only agent card as the value slot');
  assert.match(inspector, /bindSession\(n, s\)/, 'picking a session binds the node to it');
});

test('session guard ③: 会话管理区——改名同步、被引用不可删、l1 固定', () => {
  assert.match(inspector, /workflows\.sessionsTitle/, 'sessions management section exists');
  assert.match(inspector, /workflows\.manageSessions/, 'manage sessions button opens the modal');
  assert.match(sessModal, /renameSession\(s\.key, v\)/, 'rename commits through the draft (syncs every referencing node)');
  assert.match(sessModal, /setSessionModel\(s\.key, m\)/, 'session model edits commit through the draft');
  assert.match(sessModal, /disabled=\{fixed \|\| used > 0\}/, 'delete disabled while referenced or fixed');
  assert.match(sessModal, /workflows\.sessionDeleteBlocked/, 'blocked delete explains how many nodes to unbind');
  assert.match(sessModal, /fixed = s\.kind === 'l1_owner' \|\| s\.key === 'l1'/, 'l1 session is fixed');
  assert.match(editor, /mode === 'newSession'\) \{ wf\.addSession\(choice\.agent, cur\.nodeKey\)/, 'new-session pick creates a session and binds the node');
});

test('session guard ⑤ (M4): 同 Agent 第 N 个会话默认名带序号；显示去重；下拉/管理区统一排序', () => {
  /* v0.4 M5 默认命名：L2 <slug>（同层同 slug 第 N 个 → L2 <slug> N）；真人会话恒 human。 */
  assert.match(draft, /const name = isHuman \? 'human' : \(siblings === 0 \? `L2 \$\{slug\}` : `L2 \$\{slug\} \$\{siblings \+ 1\}`\);/, 'L2 sessions default to "L2 <slug>[ N]", humans stay human');
  assert.match(draft, /const slug = agent\.name \|\| agent\.displayName \|\| key;/, 'slug (agent.name) drives the default name, not the display name');
  /* v0.4.2：v22 起名字自带层级与 slug（L1 auditor / L2 developer / human），显示直接用存下来的名字；
     Agent 身份由管理区/下拉的 Agent 列表达，不再拼「名字 · 显示名」（否则出现 L2 pm · Luna（PM））。 */
  assert.match(sessModal, /export const sessionLabelOf = \(s: any\) => String\(s\?\.name \|\| s\?\.key \|\| ''\);/,
    'session display uses the stored Ln+slug name and no longer appends the agent display name');
  assert.doesNotMatch(inspector, /secondary: dn/, 'no agent-name suffix in the session label');
  /* 统一排序：l1 → human → agent（按 Agent 名再按 key）。 */
  assert.match(sessModal, /const rank = \(x: any\) => x\.kind === 'l1_owner' \? 0 : x\.kind === 'human' \? 1 : 2;/, 'ordering: l1 → human → agent');
  assert.match(inspector, /agentSessions\(\)\.sort\(sessionOrder\)/, 'dropdown options use the shared order');
  assert.match(inspector, /\[\.\.\.sessions\]\.sort\(sessionOrder\)/, 'read-only table rows use the shared order');
  assert.match(sessModal, /\[\.\.\.sessions\]\.sort\(order\)/, 'management modal rows use the shared order');
});

test('session guard ④: 悬空 Agent 标红 + 字典新键齐备', () => {
  assert.match(inspector, /dangling = !cur && n\.agentId && !list\.find\(\(a: any\) => a\.id === n\.agentId\)/, 'dangling assignment detected (no session + missing agent)');
  assert.match(inspector, /workflows\.sessionAgentDeleted/, 'dangling nodes show the red re-pick hint');
  const keys = ['workflows.sessionField', 'workflows.sessionNew', 'workflows.sessionUnassigned', 'workflows.sessionReuse',
    'workflows.sessionGroupL1', 'workflows.sessionsTitle', 'workflows.sessionUsedBy', 'workflows.sessionDeleteBlocked',
    'workflows.sessionL1Fixed', 'workflows.sessionAgentDeleted'];
  for (const k of keys) {
    assert.ok(dict.zh[k] && dict.en[k], `missing key ${k}`);
    assert.ok(!/[\u4e00-\u9fff]/.test(dict.en[k]), `en value of ${k} must not contain CJK`);
  }
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'zh total matches');
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'en total matches');
});

test('session guard ⑥ (M5): 预览/校验传 sessions、类型联动过滤、L1 可改名、树带会话名、归档失败可见', () => {
  /* ① 预览与草稿校验都带 sessions（真 bug：空会话表把 sessionKey 全判 unknown）。 */
  assert.match(wfws, /sessions: active\.sessions \|\| \[\] \}, agents \|\| \[\]\)/, 'workspace preview validation passes the graph sessions');
  assert.match(wfValidateSrc, /sessions: draft\?\.sessions \|\| \[\],/, 'draft validation passes draft.sessions');
  assert.match(wfValidateSrc, /\['sessions', 'validation\.sessions\.rule'\]/, 'sessions is a first-class check item');
  /* ⓪ 共享关系校验：带 sessions 时 normal 节点必须有会话；会话 kind/agentId 形状校验在位。 */
  assert.match(wfShared, /sessions\.some\(x => n\.kind === 'human' \? x\.kind === 'human' : \(x\.kind === 'agent' \|\| x\.kind === 'l1_owner'\)\)/, 'relation rule: node needs a session only when a bindable session exists (import/legacy safe)');
  assert.match(wfShared, /if \(x\.kind === 'agent' && !x\.agentId\) errors\.push/, 'relation rule: agent session must bind an agent');
  /* ② 类型联动：三种类型各返回允许的 kind 集合；切换清空非法绑定并轻提示。 */
  assert.match(inspector, /const allowedSessionKinds = \(k: string\) => k === 'human' \? \['human'\] : \['agent', 'l1_owner'\];/, 'kind→allowed session kinds mapping');
  assert.match(inspector, /patch\.sessionKey = null; onError\(tr\('workflows\.sessionClearedOnType'\)\);/, 'invalid binding is cleared with a visible hint, never kept silently');
  /* ①-补 客户端可读文案映射在位。 */
  assert.match(wfValidateSrc, /validation\.session\.missing\.fail/, 'missing-session failure maps to readable zh');
  /* ③ L1 会话常驻、可改名、不可删。 */
  assert.match(sessModal, /<SessionName name=\{sessionLabelOf\(s\)\} editable=\{true\}/, 'l1 session is renameable in manage modal');
  assert.match(sessModal, /disabled=\{fixed \|\| used > 0\}/, 'l1 delete still locked');
  assert.ok(!/editable=\{!fixed\}/.test(sessModal), 'l1 row no longer un-editable');
  /* ④ Agent 树带会话名与 L1/L2 徽标。 */
  assert.match(taskWs, /instances=\{props\.state\.instances \|\| \[\]\}/, 'tree receives instance views');
  assert.match(tree, /instBySession/, 'tree maps sessionId → session');
  assert.match(tree, /pl-tree-sessn/, 'tree rows render the session name');
  /* ⑤ 归档失败给用户可见反馈。 */
  assert.match(wfws, /toastError\(setToast, ar\.error \|\| ar\.message/, 'archive failure is surfaced, never silent');
});
