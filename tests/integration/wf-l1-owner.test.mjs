/* 「L1 总负责人」节点渲染（客户端的 shared/l1-owner 解析 + 画布/Inspector 接线）。
   节点指派为 l1_owner（agentId=null）时，不再显示空白头像 +「当前任务 L1」，
   而是解析图的默认 L1（工作区图 defaultL1AgentId、全局图 shared:agent:… 前缀）
   取到该 Agent 的头像/seed/显示名，并保留「L1 总负责人」徽标；解析不到才退回旧文案。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripSharedId, l1OwnerOf, resolveNodeAgent, resolveSessionAgent } from '../../lib/shared/l1-owner.js';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';

const source = readClientSource();
const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

const auditor = { id: 'test_lead', name: 'test_lead', displayName: 'Neo（Aud）', avatarColor: '#0b7285', avatarSeed: 'aud1' };
const sharedAuditor = { ...auditor, id: 'shared:agent:test_lead' };

test('stripSharedId removes the shared library prefixes and keeps local ids', () => {
  assert.equal(stripSharedId('shared:agent:test_lead'), 'test_lead');
  assert.equal(stripSharedId('shared:graph:g-test-flow'), 'g-test-flow');
  assert.equal(stripSharedId('shared:version:v1'), 'v1');
  assert.equal(stripSharedId('test_lead'), 'test_lead');
  assert.equal(stripSharedId(null), '');
  assert.equal(stripSharedId(undefined), '');
});

test('workspace graph: default L1 resolves to the local agent (avatar + display name)', () => {
  const { agent, name } = l1OwnerOf({ defaultL1AgentId: 'test_lead', defaultL1Name: 'test_lead' }, [auditor]);
  assert.equal(agent.id, 'test_lead');
  assert.equal(agent.avatarColor, '#0b7285');
  assert.equal(agent.avatarSeed, 'aud1');
  assert.equal(name, 'Neo（Aud）');
});

test('global graph: shared:agent: prefix on either side still matches', () => {
  /* 图 id 带前缀、Agent 表是裸 id（全局编辑页） */
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'shared:agent:test_lead' }, [auditor]).agent.id, 'test_lead');
  /* 图 id 裸、Agent 表带前缀（工作区页把共享 Agent 投影成 shared:agent:） */
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'test_lead' }, [sharedAuditor]).agent.id, 'shared:agent:test_lead');
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'test_lead' }, [sharedAuditor]).name, 'Neo（Aud）');
});

test('missing agent degrades to defaultL1Name, then to an empty name (no throw)', () => {
  const missing = l1OwnerOf({ defaultL1AgentId: 'gone', defaultL1Name: '已删的审核者' }, [auditor]);
  assert.equal(missing.agent, null);
  assert.equal(missing.name, '已删的审核者');
  const bare = l1OwnerOf({ defaultL1AgentId: 'gone' }, [auditor]);
  assert.equal(bare.agent, null);
  assert.equal(bare.name, '');
  assert.equal(l1OwnerOf(null, null).name, '');
  assert.equal(l1OwnerOf({}, new Map()).agent, null);
});

test('accepts an id→agent Map as well as an array', () => {
  const map = new Map([[auditor.id, auditor]]);
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'test_lead' }, map).agent.id, 'test_lead');
});

test('workflow canvas and inspector render the resolved L1 with a badge', () => {
  /* v0.4 M10：画布与 Inspector 共用 resolveNodeAgent——l1_owner 与绑定 l1 会话的节点实时走当前 L1 负责人。 */
  assert.match(source, /const resolved = resolveNodeAgent\(n, defaultL1, agentMap, sessions\);/);
  assert.match(source, /const l1Node = resolved\.isL1; const agent = resolved\.agent;/);
  assert.match(source, /\{l1Node \? <span className="l1">\{tr\('canvas\.l1Badge'\)\}<\/span> : null\}/);
  assert.match(source, /\(resolved\.name \|\| tr\('workflows\.editor\.currentL1'\)\)/, 'unresolved L1 falls back to the old copy');
  assert.match(source, /defaultL1=\{draft\}/, 'editor passes the graph default L1 into the canvas');
  assert.match(source, /sessions=\{draft\.sessions\}/, 'editor passes draft.sessions into the canvas');
  /* Inspector：同一个解析结果，徽标文字进描述行。 */
  assert.match(source, /const l1Agent = isL1 \? l1Owner\.agent : null;/);
  assert.match(source, /desc=\{isL1 \? tr\('canvas\.l1Badge'\) : /);
  /* 头像不是空白：有 Agent 就渲染 Avatar 组件（32px 画布 / 18px Inspector）。 */
  assert.match(source, /<Avatar agent=\{agent\} size=\{32\} \/>/);
});

test('B6: 换 defaultL1AgentId 后画布节点视图函数立即返回新 Agent（含 l1_owner 与 sessionKey=l1 两类节点）', () => {
  const dev = { id: 'dev_1', name: 'developer', displayName: 'Larry（Dev）', avatarColor: '#2563eb', avatarSeed: 'dev1' };
  const pm = { id: 'pm_1', name: 'pm', displayName: 'Luna（PM）', avatarColor: '#7c3aed', avatarSeed: 'pm1' };
  const agents = [auditor, dev, pm];
  const sessions = [
    { key: 'l1', name: 'L1 auditor', kind: 'l1_owner', agentId: null, model: '' },
    { key: 's_pm', name: 'L2 pm', kind: 'agent', agentId: pm.id, model: '' },
  ];
  const l1OwnerNode = { key: 'n1', kind: 'agent', assigneeKind: 'l1_owner', agentId: null, sessionKey: 'l1' };
  const l1SessionLegacyNode = { key: 'n2', kind: 'agent', assigneeKind: 'agent', agentId: auditor.id, sessionKey: 'l1' };
  const l2Node = { key: 'n3', kind: 'agent', assigneeKind: 'agent', agentId: pm.id, sessionKey: 's_pm' };

  const draftBefore = { defaultL1AgentId: auditor.id, defaultL1Name: auditor.displayName, sessions };
  assert.equal(resolveNodeAgent(l1OwnerNode, draftBefore, agents, sessions).agent.id, auditor.id);
  assert.equal(resolveNodeAgent(l1SessionLegacyNode, draftBefore, agents, sessions).agent.id, auditor.id);
  assert.equal(resolveSessionAgent(sessions[0], draftBefore, agents).id, auditor.id);

  // 换负责人为 dev，不保存不刷新，节点视图函数与 L1 会话行立即返回 dev
  const draftAfter = { defaultL1AgentId: dev.id, defaultL1Name: dev.displayName, sessions };
  const r1 = resolveNodeAgent(l1OwnerNode, draftAfter, agents, sessions);
  const r2 = resolveNodeAgent(l1SessionLegacyNode, draftAfter, agents, sessions);
  const r3 = resolveNodeAgent(l2Node, draftAfter, agents, sessions);
  assert.equal(r1.isL1, true);
  assert.equal(r1.agent.id, dev.id, 'l1_owner node switches live to new L1');
  assert.equal(r1.name, 'Larry（Dev）');
  assert.equal(r2.isL1, true);
  assert.equal(r2.agent.id, dev.id, 'legacy sessionKey=l1 node switches live to new L1');
  assert.equal(r2.name, 'Larry（Dev）');
  assert.equal(r3.isL1, false);
  assert.equal(r3.agent.id, pm.id, 'non-L2 node stays on pm');
  assert.equal(resolveSessionAgent(sessions[0], draftAfter, agents).id, dev.id, 'l1 session resolves live to new L1');
});

test('badge copy exists in zh and en dictionaries', () => {
  assert.equal(dict.zh['canvas.l1Badge'], 'L1 总负责人');
  assert.equal(dict.en['canvas.l1Badge'], 'L1 owner');
  assert.ok(dict.zh['workflows.editor.currentL1'], 'fallback copy kept');
  /* v0.2 模块化：字典不再是内联的 I18N_SOURCE 字面量，改为 i18n/index.tsx 直接 import 字典 JSON；
     改用产物断言——构建出的 lib/client.js 必须带同一份 zh/en 文案。 */
  assert.match(source, /import I18N_DICT from '\.\.\/\.\.\/\.\.\/docs\/i18n-dictionary-v1\.json';/, 'client must import the single dictionary file');
  const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');
  assert.match(bundle, /"canvas\.l1Badge":\s*"L1 总负责人"/, 'bundle embeds the zh badge copy');
  assert.match(bundle, /"canvas\.l1Badge":\s*"L1 owner"/, 'bundle embeds the en badge copy');
});
