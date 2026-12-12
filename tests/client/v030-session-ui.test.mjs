/* v0.4 M3 会话编辑器守卫：草稿模型带 sessions 且保存始终提交、节点面板会话优先、
   会话管理区改名/删除保护、悬空 Agent 标红。锚点契约级，注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const draft = readClientFile('features/workflows/useWorkflowDraft.tsx');
const inspector = readClientFile('features/workflows/WorkflowInspector.tsx');
const editor = readClientFile('features/workflows/WorkflowEditor.tsx');
const format = readClientFile('lib/format.tsx');

test('session guard ①: 草稿模型与保存路径始终携带 sessions（不覆盖自定义会话）', () => {
  assert.match(draft, /sessions: \(graph\.sessions \|\| \[\]\)\.map/, 'draft init loads sessions from the graph');
  assert.match(draft, /sessionKey: n\.sessionKey \|\| null/, 'nodes keep their sessionKey in the draft');
  assert.match(draft, /sessions: \(d\.sessions \|\| \[\]\)\.map\(\(s: any\) => \(\{ key: s\.key, name: s\.name, kind: s\.kind, agentId: s\.agentId \|\| undefined \}\)\)/,
    'flatten always submits sessions with graph.save');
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
  assert.match(inspector, /\{!curSession \? <AgentSelectField/, 'agent picker only appears when the node has no session');
  assert.match(inspector, /bindSession\(n, s\)/, 'picking a session binds the node to it');
});

test('session guard ③: 会话管理区——改名同步、被引用不可删、l1 固定', () => {
  assert.match(inspector, /workflows\.sessionsTitle/, 'sessions management section exists');
  assert.match(inspector, /renameSession\(s\.key, v\)/, 'rename commits through the draft (syncs every referencing node)');
  assert.match(inspector, /disabled=\{fixed \|\| used > 0\}/, 'delete disabled while referenced or fixed');
  assert.match(inspector, /workflows\.sessionDeleteBlocked/, 'blocked delete explains how many nodes to unbind');
  assert.match(inspector, /fixed = s\.kind === 'l1_owner' \|\| s\.key === 'l1'/, 'l1 session is fixed');
  assert.match(editor, /mode === 'newSession'\) \{ wf\.addSession\(choice\.agent, cur\.nodeKey\)/, 'new-session pick creates a session and binds the node');
});

test('session guard ⑤ (M4): 同 Agent 第 N 个会话默认名带序号；显示去重；下拉/管理区统一排序', () => {
  /* 默认命名：siblings 计数 → 首个裸显示名，后续「显示名 N」。 */
  assert.match(draft, /const siblings = draftRef\.current\.sessions\.filter\(\(s: any\) => s\.agentId === agent\.id\)\.length;/, 'sibling count drives the default name');
  assert.match(draft, /const name = siblings === 0 \? displayName : `\$\{displayName\} \$\{siblings \+ 1\}`;/, 'Nth session defaults to "DisplayName N"');
  /* 显示去重：name === Agent 显示名 → 只显示名字；不同 → 「名字 · Agent显示名」。 */
  assert.match(inspector, /s\.name && dn && s\.name !== dn \? \{ primary: s\.name \|\| s\.key, secondary: dn \} : \{ primary: s\.name \|\| s\.key, secondary: '' \}/,
    'session display dedupes the agent display name');
  /* 统一排序：l1 → human → agent（按 Agent 名再按 key）。 */
  assert.match(inspector, /const rank = \(x: any\) => x\.kind === 'l1_owner' \? 0 : x\.kind === 'human' \? 1 : 2;/, 'ordering: l1 → human → agent');
  assert.match(inspector, /agentSessions\(\)\.sort\(sessionOrder\)/, 'dropdown options use the shared order');
  assert.match(inspector, /\[\.\.\.sessions\]\.sort\(sessionOrder\)/, 'management rows use the shared order');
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
