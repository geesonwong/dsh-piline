/* 「L1 总负责人」节点渲染（客户端的 shared/l1-owner 解析 + 画布/Inspector 接线）。
   节点指派为 l1_owner（agentId=null）时，不再显示空白头像 +「当前任务 L1」，
   而是解析图的默认 L1（工作区图 defaultL1AgentId、全局图 shared:agent:… 前缀）
   取到该 Agent 的头像/seed/显示名，并保留「L1 总负责人」徽标；解析不到才退回旧文案。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripSharedId, l1OwnerOf } from '../../lib/shared/l1-owner.js';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';

const source = readClientSource();
const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

const auditor = { id: 'test-lead', name: 'test-lead', displayName: 'Neo（Aud）', avatarColor: '#0b7285', avatarSeed: 'aud1' };
const sharedAuditor = { ...auditor, id: 'shared:agent:test-lead' };

test('stripSharedId removes the shared library prefixes and keeps local ids', () => {
  assert.equal(stripSharedId('shared:agent:test-lead'), 'test-lead');
  assert.equal(stripSharedId('shared:graph:g-test-flow'), 'g-test-flow');
  assert.equal(stripSharedId('shared:version:v1'), 'v1');
  assert.equal(stripSharedId('test-lead'), 'test-lead');
  assert.equal(stripSharedId(null), '');
  assert.equal(stripSharedId(undefined), '');
});

test('workspace graph: default L1 resolves to the local agent (avatar + display name)', () => {
  const { agent, name } = l1OwnerOf({ defaultL1AgentId: 'test-lead', defaultL1Name: 'test-lead' }, [auditor]);
  assert.equal(agent.id, 'test-lead');
  assert.equal(agent.avatarColor, '#0b7285');
  assert.equal(agent.avatarSeed, 'aud1');
  assert.equal(name, 'Neo（Aud）');
});

test('global graph: shared:agent: prefix on either side still matches', () => {
  /* 图 id 带前缀、Agent 表是裸 id（全局编辑页） */
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'shared:agent:test-lead' }, [auditor]).agent.id, 'test-lead');
  /* 图 id 裸、Agent 表带前缀（工作区页把共享 Agent 投影成 shared:agent:） */
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'test-lead' }, [sharedAuditor]).agent.id, 'shared:agent:test-lead');
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'test-lead' }, [sharedAuditor]).name, 'Neo（Aud）');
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
  assert.equal(l1OwnerOf({ defaultL1AgentId: 'test-lead' }, map).agent.id, 'test-lead');
});

test('workflow canvas and inspector render the resolved L1 with a badge', () => {
  /* 画布：l1_owner 走 l1OwnerOf 的解析结果，拿不到才退回「当前任务 L1」。 */
  assert.match(source, /const l1Node = n\.assigneeKind === 'l1_owner';/);
  assert.match(source, /const agent = l1Node \? \(l1\.agent \|\| null\) : agentMap\.get\(n\.agentId\);/);
  assert.match(source, /\{l1Node \? <span className="l1">\{tr\('canvas\.l1Badge'\)\}<\/span> : null\}/);
  assert.match(source, /\(l1\.name \|\| tr\('workflows\.editor\.currentL1'\)\)/, 'unresolved L1 falls back to the old copy');
  assert.match(source, /defaultL1=\{draft\}/, 'editor passes the graph default L1 into the canvas');
  /* Inspector：同一个解析结果，徽标文字进描述行。 */
  assert.match(source, /const l1Agent = isL1 \? l1Owner\.agent : null;/);
  assert.match(source, /desc=\{isL1 \? tr\('canvas\.l1Badge'\) : /);
  /* 头像不是空白：有 Agent 就渲染 Avatar 组件（32px 画布 / 18px Inspector）。 */
  assert.match(source, /<Avatar agent=\{agent\} size=\{32\} \/>/);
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