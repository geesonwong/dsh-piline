/* v0.4.0 Agent 直接对话前端守卫：卡片只有一个「对话」按钮（模型 / 思考强度进抽屉）、抽屉结构与数据源、
   思考强度只在该模型声明了 efforts 时出现、真人不显示、最近对话词表来自会话枚举、字典成对、
   样式不新增文件且只用令牌、产物内嵌。锚点均为契约级，注入违规即可抓红。纯逻辑从 lib 单独产出导入。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  chatAgentKey, chatEffortOptions, chatModelGroups, chatRefPayload, chatStartPayload, chatsOfAgent, chatStatusOf, effectiveChatEffort,
  isGlobalChatAgent, promptPreview, rememberedChatEffort, rememberedChatModel,
} from '../../lib/client/features/agents/agentChatLogic.js';
import { agentListOf } from '../../lib/client/lib/text-utils.js';
import { SESSION_STATUSES, SESSION_STATUS_LABEL } from '../../lib/shared/status.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('agent list: agentById 的 clone:agent 别名不会让同一 Agent 在模板列表里出现两次', () => {
  const a = { id: 'shared:agent:luna', name: 'luna', displayName: 'Luna' };
  const byId = new Map([['shared:agent:luna', a], ['clone:agent:luna', a]]);
  assert.equal([...byId.values()].length, 2, 'Map 里同一个对象挂在两个键下（agentById 的兼容别名）');
  assert.equal(agentListOf(byId).length, 1, '铺成列表按对象身份去重 → 5 个模板不会变 10 个');
  assert.equal(agentListOf(byId)[0], a);
  assert.deepEqual(agentListOf([a]), [a], '数组形态原样返回');
  assert.deepEqual(agentListOf(undefined), []);
});

test('chat logic: agentRef 归一——工作区自有 Agent 用 id，共享 Agent 用 shared:agent:<id>（两种页面写法同键）', () => {
  assert.equal(chatAgentKey({ id: 'larry' }, 'workspace'), 'larry');
  assert.equal(chatAgentKey({ id: 'shared:agent:luna' }, 'workspace'), 'shared:agent:luna');
  assert.equal(chatAgentKey({ id: 'luna' }, 'global'), 'shared:agent:luna');
  assert.equal(isGlobalChatAgent({ id: 'larry' }, 'workspace'), false);
  assert.equal(isGlobalChatAgent({ id: 'shared:agent:luna' }, 'workspace'), true);
  assert.equal(isGlobalChatAgent({ id: 'luna' }, 'global'), true);
  const chats = [{ id: '1', agentRef: 'larry', sessionId: 's1' }, { id: '2', agentRef: 'shared:agent:luna', sessionId: 's2' }, { id: '3', agentRef: 'shared:agent:luna', sessionId: null }];
  assert.deepEqual(chatsOfAgent(chats, { id: 'luna' }, 'global').map(c => c.id), ['2'], '全局页按裸 id 命中共享 Agent 的对话；没有会话的不列');
  assert.deepEqual(chatsOfAgent(chats, { id: 'shared:agent:luna' }, 'workspace').map(c => c.id), ['2'], '工作区页按前缀 id 命中同一批');
  assert.deepEqual(chatsOfAgent(chats, { id: 'luna' }, 'workspace'), [], '工作区页里裸 id 不冒充共享 Agent');
  assert.deepEqual(chatsOfAgent(undefined, { id: 'larry' }, 'workspace'), []);
});

test('chat logic: 定位入参与开对话入参——共享 Agent 传裸 id + scope=global；模型空串＝宿主默认；强度非空才下发', () => {
  assert.deepEqual(chatRefPayload({ id: 'larry' }, 'workspace'), { agentId: 'larry', scope: 'workspace' });
  assert.deepEqual(chatRefPayload({ id: 'shared:agent:luna' }, 'workspace'), { agentId: 'luna', scope: 'global' });
  assert.deepEqual(chatStartPayload({ id: 'larry' }, 'workspace', ''), { agentId: 'larry', scope: 'workspace', model: '' }, '没有挑强度时不下发该字段（适配器默认）');
  assert.deepEqual(chatStartPayload({ id: 'shared:agent:luna' }, 'workspace', 'zai/glm-5.4'), { agentId: 'luna', scope: 'global', model: 'zai/glm-5.4' });
  assert.deepEqual(chatStartPayload({ id: 'luna' }, 'global', undefined, 'high'), { agentId: 'luna', scope: 'global', model: '', reasoningEffort: 'high' });
  assert.deepEqual(chatStartPayload({ id: 'larry' }, 'workspace', 'a/b', '  '), { agentId: 'larry', scope: 'workspace', model: 'a/b' }, '空白强度视为没选');
});

test('chat logic: 最近对话的状态词只用会话枚举，未知值归「空闲」', () => {
  for (const s of SESSION_STATUSES) assert.equal(chatStatusOf({ status: s }, SESSION_STATUSES), s);
  assert.equal(chatStatusOf({ status: 'done' }, SESSION_STATUSES), 'idle');
  assert.equal(chatStatusOf({}, SESSION_STATUSES), 'idle');
  for (const s of SESSION_STATUSES) assert.ok(dict.zh[SESSION_STATUS_LABEL[s]] && dict.en[SESSION_STATUS_LABEL[s]], `status label key resolvable: ${s}`);
  assert.deepEqual(SESSION_STATUSES, ['planned', 'running', 'idle', 'closed', 'failed']);
});

test('chat logic: 模型记忆按 agentRef 取；模型下拉选项按 provider 分组且剔除空值', () => {
  const models = { larry: 'bailian/qwen-max', 'shared:agent:luna': 'zai/glm-5.4' };
  assert.equal(rememberedChatModel(models, { id: 'larry' }, 'workspace'), 'bailian/qwen-max');
  assert.equal(rememberedChatModel(models, { id: 'luna' }, 'global'), 'zai/glm-5.4');
  assert.equal(rememberedChatModel(models, { id: 'luna' }, 'workspace'), '', '工作区页裸 id 与共享 Agent 不串');
  assert.equal(rememberedChatModel({}, { id: 'larry' }, 'workspace'), '');
  const groups = chatModelGroups([{ value: 'a/x', label: 'X', group: 'A' }, { value: 'a/y', label: 'Y', group: 'A' }, { value: 'b/z', label: 'Z', group: 'B' }, { value: '', label: 'bad' }, null]);
  assert.deepEqual(groups, [{ group: 'A', items: [{ value: 'a/x', label: 'X' }, { value: 'a/y', label: 'Y' }] }, { group: 'B', items: [{ value: 'b/z', label: 'Z' }] }]);
});

test('chat logic: 思考强度只来自宿主目录里该模型声明的 reasoning.efforts——没声明就是 null，绝不自己编档位', () => {
  const catalog = { providers: [
    { id: 'zai', models: [{ id: 'glm-5.4', reasoning: { defaultEffort: 'high', efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }] } }] },
    { id: 'plain', models: [{ id: 'm1' }, { id: 'm2', reasoning: { efforts: [] } }] },
  ] };
  assert.deepEqual(chatEffortOptions(catalog, 'zai/glm-5.4'), { efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }], defaultEffort: 'high' });
  assert.equal(chatEffortOptions(catalog, 'plain/m1'), null, '模型没声明 efforts → null（界面隐藏强度下拉）');
  assert.equal(chatEffortOptions(catalog, 'plain/m2'), null, '空 efforts 与没声明等价');
  assert.equal(chatEffortOptions(catalog, ''), null, '宿主默认模型：强度由宿主决定，界面不给');
  assert.equal(chatEffortOptions(catalog, 'nope/xx'), null);
  assert.equal(chatEffortOptions(undefined, 'zai/glm-5.4'), null);
  /* 记住的强度只在当前模型确实声明它时才算数：换模型后不把上一个模型的字符串带过去。 */
  const option = chatEffortOptions(catalog, 'zai/glm-5.4');
  assert.equal(effectiveChatEffort(option, 'low'), 'low');
  assert.equal(effectiveChatEffort(option, 'medium'), '', '该模型没声明 medium → 回适配器默认');
  assert.equal(effectiveChatEffort(null, 'low'), '');
  assert.equal(effectiveChatEffort(option, undefined), '');
  /* 记忆键与模型记忆同键（agentRef），互不串。 */
  assert.equal(rememberedChatEffort({ 'shared:agent:luna': 'high' }, { id: 'luna' }, 'global'), 'high');
  assert.equal(rememberedChatEffort({ 'shared:agent:luna': 'high' }, { id: 'luna' }, 'workspace'), '');
});

test('chat logic: 提示词预览默认 4 行——超出给 clipped，未超出原样，空文本保持空', () => {
  assert.deepEqual(promptPreview(''), { text: '', clipped: false });
  assert.deepEqual(promptPreview('a\nb\nc\nd'), { text: 'a\nb\nc\nd', clipped: false }, '正好 4 行不算超出');
  assert.deepEqual(promptPreview('a\nb\nc\nd\ne'), { text: 'a\nb\nc\nd', clipped: true });
  assert.equal(promptPreview('x\ny', 1).text, 'x');
  assert.equal(promptPreview(undefined).text, '');
});
