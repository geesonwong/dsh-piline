// 第 22 轮批次 B3（工作流页 + Agent 页）守卫：
// ① 工作流卡只渲染四要素（S1：名称/描述/N 个任务/最后更新时间，无 Own·Global、Draft·Published、节点统计）
// ② 复数函数在两页都被复用（shared/ui-format#pluralText；0/1/2/5 断言）
// ③ Agent 卡高度常量 ≤56 与短 id 渲染函数存在（A1/D11A + A2）
// ④ 预览不含「完整 prompt 描述」渲染（W3）
// ⑤ Ready-to-publish 仅在「草稿 + 校验通过」时出现（W5）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const src = readClientSource();
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

/* v0.2 模块化：工作流页在 features/workflows/WorkflowWorkspace.tsx，Agent 卡在 features/agents/AgentCard.tsx，meta 行在 lib/format.tsx。 */
const wfws = readClientFile('features/workflows/WorkflowWorkspace.tsx');
const wfCard = sliceBetween(wfws, "className={'pl-wf-card' +", '</div>); })}');
const preview = sliceBetween(wfws, 'const renderPreview = () => {', '\n  return (<div className="pl-wfws">');
const agentCard = readClientFile('features/agents/AgentCard.tsx');
const format = readClientFile('lib/format.tsx');

test('S1/W1: workflow card face renders only the four elements, no badges or node stats', () => {
  assert.ok(wfCard.includes('className="name"'), 'card renders name');
  assert.ok(wfCard.includes('className="desc"'), 'card renders description');
  assert.ok(wfCard.includes('wfMetaLine(g, scope)'), 'card renders meta via wfMetaLine');
  assert.ok(!/wfStatusBadge|pl-wf-src|pl-wf-badges/.test(wfCard), 'card must not render Own/Global or Draft/Published badges');
  assert.ok(!/workflows\.nodeCount|workflows\.reworkCount/.test(wfCard), 'card must not render node/rework stats');
  // 卡面 meta 正本只剩「N 个任务 + 更新时间」两段
  const meta = sliceBetween(format, 'export function wfMetaLine(graph: any, scope: string)', 'export const usageOf = ');
  assert.match(meta, /pluralText\(n, tr\('plural\.taskOne'\), tr\('plural\.task'\)\)/, 'task count uses the shared plural templates');
  assert.match(meta, /common\.updatedAge/, 'meta keeps the last-updated time');
  assert.ok(!/workflows\.nodeCount|workflows\.reworkCount/.test(meta), 'meta drops node/rework counters');
});

test('W4: pluralText is the single plural source in both pages (0/1/2/5 asserted)', async () => {
  const { transform } = await import('esbuild');
  const js = (await transform(readFileSync(`${here}src/shared/ui-format.ts`, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022' })).code;
  const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  for (const [n, en] of [[0, '0 tasks'], [1, '1 task'], [2, '2 tasks'], [5, '5 tasks']]) {
    assert.equal(mod.pluralText(n, '1 task', '{n} tasks'), en);
  }
  assert.equal(mod.pluralText(1, '1 rework edge', '{n} rework edges'), '1 rework edge');
  assert.equal(mod.pluralText(2, '1 rework edge', '{n} rework edges'), '2 rework edges');
  // 工作流卡与 Agent 卡都走 pluralText（两页复用，无第三份复数逻辑）
  assert.match(src, /pluralText\(n, tr\('plural\.taskOne'\), tr\('plural\.task'\)\)/, 'workflow card uses pluralText');
  assert.match(agentCard, /pluralText\(usage, tr\('plural\.usedByOne'\), tr\('plural\.usedBy'\)\)/, 'agent card used-by uses pluralText');
  assert.match(agentCard, /pluralText\(\(agent\.skills \|\| \[\]\)\.length, tr\('plural\.skillOne'\), tr\('plural\.skill'\)\)/, 'agent card skills uses pluralText');
  for (const k of ['plural.taskOne', 'plural.task', 'plural.skillOne', 'plural.skill', 'plural.usedByOne', 'plural.usedBy']) {
    assert.ok(dict.zh[k] && dict.en[k], `plural key missing: ${k}`);
  }
  assert.equal(dict.en['plural.taskOne'], '1 task');
  assert.equal(dict.en['plural.task'], '{n} tasks');
  assert.equal(dict.en['plural.usedByOne'], 'used by 1 node');
  assert.equal(dict.en['plural.usedBy'], 'used by {n} nodes');
});

test('A2: agent card is a two-tier card with fixed top-left avatar and no random code', () => {
  /* 2026-12-08 Geeson 定稿：卡片保持两段式；头像是 grid 固定左上角单元（不随内容浮动）；
     名称放大、角色独立一行；**不再渲染 6 位随机码与「独有/全局」字眼**（退到 title）。 */
  const card = agentCard;
  assert.match(card, /<div className="av"><Avatar agent=\{agent\} size=\{40\} \/><\/div>/, 'avatar sits in its own grid cell');
  assert.match(card, /className="idn"/, 'identity column restored');
  assert.match(card, /className="role"/, 'role is its own line under the name');
  assert.ok(!/className="sid"/.test(card), 'random short id must not be rendered');
  assert.ok(!/className="src-tag"/.test(card), 'own/global wording must not be rendered');
  assert.ok(!/maxHeight: AGENT_CARD_HEIGHT/.test(card), 'card must not cap its height');
  assert.match(src, /\.pl-agent-card\{display:grid;grid-template-columns:40px/, 'grid keeps the avatar pinned top-left');
  assert.match(src, /\.pl-agent-card \.facts\{grid-column:1 \/ -1;grid-row:2/, 'facts span a full second row');
  assert.match(src, /\.pl-agent-card \.name\{[^}]*font-size:var\(--pl-font-lg\)/, 'name is one step larger');
});

test('A3: agent card no longer shows model tags (model entry is off since 2026-12-12)', () => {
  assert.ok(!/className="nomodel"/.test(agentCard), 'no-model hint removed');
  assert.ok(!/className="pill model"/.test(agentCard), 'model pill removed');
  // Own/Global 降级：行尾微标签 + 卡 title，不再是虚线胶囊
  /* 2026-12-08 Lead：来源标签已按 Geeson 要求整体移除（只在卡片 title 里保留来源）。 */
  assert.ok(!/className="src-tag"/.test(agentCard), 'own/global tag removed from the card face');
  assert.match(agentCard, /title=\{`\$\{agent\.displayName \|\| agent\.name\} · \$\{source\} · \$\{agent\.id\}`\}/, 'card title carries source and full id');
});

test('W3: preview node summary has no full prompt rendering', () => {
  assert.ok(!/n\.prompt/.test(preview), 'preview must not render node prompt text');
  assert.ok(!/excerpt\(/.test(preview), 'preview must not excerpt prompts');
  // 节点摘要 = 序号 + 名称 + 角色(AI/人工) + 一行状态
  assert.match(preview, /<span className="idx">\{String\(i \+ 1\)\}<\/span>/, 'rows are numbered');
  assert.match(preview, /<NodeKindIcon kind=\{human \? 'human' : 'agent'\} \/>/, 'role badge AI/human');
  assert.match(preview, /<span className="st" title=\{status\}>\{status\}<\/span>/, 'one-line status');
  // W2：预览不再重复卡面信息（无名称标题/徽标/统计 pill/描述/更新时间）
  assert.ok(!/pl-wf-preview-title|wfStatusBadge|active\.description|common\.updatedAge|workflows\.nodeCount|workflows\.reworkCount/.test(preview), 'preview drops duplicated name/badges/stats/description');
  assert.match(preview, /workflows\.defaultL1Line/, 'preview keeps default L1');
});

test('W5: Ready-to-publish only appears for a valid draft', () => {
  const okRow = preview.indexOf("active.versionStatus !== 'published' && checks.errors.length === 0");
  assert.ok(okRow > 0, 'publishable is guarded by draft + valid');
  assert.ok(okRow < preview.indexOf("tr('workflows.publishable')"), 'guard precedes the publishable label');
  assert.match(preview, /workflows\.fixCount/, 'invalid graphs show what is missing');
});
