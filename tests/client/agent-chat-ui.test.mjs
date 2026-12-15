/* v0.4.0 Agent 直接对话前端守卫：卡片 / 详情页接线、真人不显示、共享 Agent 不必复制、
   最近对话词表来自会话枚举、字典成对、样式不新增文件且只用令牌、产物内嵌。
   锚点均为契约级，注入违规即可抓红。纯逻辑从 lib 单独产出导入。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';
import { chatAgentKey, chatModelGroups, chatStartPayload, chatsOfAgent, chatStatusOf, isGlobalChatAgent, rememberedChatModel } from '../../lib/client/features/agents/agentChatLogic.js';
import { SESSION_STATUSES, SESSION_STATUS_LABEL } from '../../lib/shared/status.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const chat = readClientFile('features/agents/AgentChat.tsx');
const card = readClientFile('features/agents/AgentCard.tsx');
const profile = readClientFile('features/agents/AgentProfile.tsx');
const page = readClientFile('features/agents/AgentPage.tsx');
const wsPanel = readClientFile('features/shells/WorkspacePanel.tsx');
const gPanel = readClientFile('features/shells/GlobalPanel.tsx');
const CHAT_KEYS = Object.keys(dict.zh).filter(k => k.startsWith('agents.chat.'));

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

test('chat logic: 点「对话」的入参——共享 Agent 传裸 id + scope=global；模型原样（空串＝宿主默认）', () => {
  assert.deepEqual(chatStartPayload({ id: 'larry' }, 'workspace', ''), { agentId: 'larry', scope: 'workspace', model: '' });
  assert.deepEqual(chatStartPayload({ id: 'shared:agent:luna' }, 'workspace', 'zai/glm-5.4'), { agentId: 'luna', scope: 'global', model: 'zai/glm-5.4' });
  assert.deepEqual(chatStartPayload({ id: 'luna' }, 'global', undefined), { agentId: 'luna', scope: 'global', model: '' });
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

test('chat UI ①: 「对话」按钮 + 模型下拉的契约——写动作 agent.chat.start、建好后切会话并开侧栏、真人不渲染', () => {
  /* 两处（对话控件、最近对话）都必须对真人短路；只断言「存在一处」会让去掉其中一处的违规漏网。 */
  const humanGuards = chat.match(/if \(!agent \|\| agent\.kind === 'human'\) return null;/g) || [];
  assert.equal(humanGuards.length, 2, '真人与空 Agent 不渲染对话控件，也不渲染最近对话');
  assert.match(chat, /postAction\('workspace', 'agent\.chat\.start', chatStartPayload\(agent, scope, model\), sessionId\)/, 'starts through the workspace write action with the bound workspace session');
  assert.match(chat, /openAgentSession\(ctx, sid\)/, 'switches to the new session (and opens the PiLine sidebar)');
  assert.match(chat, /catalogModelOptions\(catalog\)/, 'model options share the new-task wizard data source');
  assert.match(chat, /value={model}[^>]*disabled=\{cannot\}/, 'dropdown shows the remembered model and is disabled while unavailable');
  assert.match(chat, /aria-busy=\{pending\}/, 'button reports busy while the session is being created');
  assert.match(chat, /noSession = !sessionId/, 'no bound workspace session (global panel outside a project) disables the control');
  assert.match(chat, /title=\{tr\(noSession \? 'workflows\.templateNeedWorkspace'/, 'and explains why');
});

test('chat UI ②: 卡片与详情页都接线；页面把最近对话、模型记忆、ctx、工作区会话一路传下去', () => {
  assert.match(card, /<AgentChatControls agent=\{agent\} scope=\{scope\} sessionId=\{chatSessionId\} models=\{models\} catalog=\{catalog\} ctx=\{ctx\} busy=\{busy\} \/>/);
  assert.match(card, /<AgentRecentChats agent=\{agent\} scope=\{scope\} chats=\{chats\} ctx=\{ctx\} limit=\{3\} \/>/);
  assert.match(profile, /\{isNew \? null : <AgentChatControls /, 'detail page shows chat controls for an existing Agent');
  assert.match(profile, /\{isNew \? null : <AgentRecentChats [^>]*title \/>/);
  assert.match(page, /<AgentCard [^\n]*chats=\{chats\} models=\{models\} ctx=\{ctx\} chatSessionId=\{chatSessionId\} \/>/);
  assert.match(page, /<AgentProfile [^\n]*chats=\{chats\} models=\{models\} ctx=\{ctx\} chatSessionId=\{chatSessionId\} \/>/);
  assert.match(wsPanel, /<AgentPage scope="workspace" [^>]*chats=\{state\.agentChats \|\| \[\]\} models=\{state\.agentChatModels \|\| \{\}\} ctx=\{ctx\} chatSessionId=\{sessionId\}/);
  assert.match(gPanel, /<AgentPage scope="global" [^>]*chats=\{wsState\?\.agentChats \|\| \[\]\} models=\{wsState\?\.agentChatModels \|\| \{\}\} ctx=\{ctx\} chatSessionId=\{boundSid\}/, '全局共享页也能直接聊共享 Agent');
  assert.match(gPanel, /usePiline\('workspace', boundSid\)\.state/, 'global page reads chats from the bound workspace state');
});

test('chat UI ③: 「最近对话」按 Agent 过滤、状态词取枚举、点击进入会话、不自己造任务树', () => {
  assert.match(chat, /chatsOfAgent\(chats, agent, scope\)\.slice\(0, limit\)/);
  assert.match(chat, /chatStatusOf\(c, SESSION_STATUSES\)/);
  assert.match(chat, /tr\(SESSION_STATUS_LABEL\[status/, 'status word comes from the session enum wordbook');
  assert.match(chat, /openAgentSession\(ctx, c\.sessionId\)/, 'click opens that session');
  assert.match(chat, /e\.stopPropagation\(\)/, 'card click (open detail) is not triggered');
  assert.doesNotMatch(chat, /['"`](计划中|运行中|空闲|已完成|失败)['"`]/, 'no hard-coded Chinese status words');
});

test('chat UI ④: 文案只走 i18n，agents.chat.* 字典 zh/en 成对且非空；按钮标签随 pending 切换', () => {
  const used = [...new Set([...chat.matchAll(/tr\('(agents\.chat\.[a-zA-Z]+)'/g)].map(m => m[1]))];
  assert.ok(used.length >= 9, `uses the agents.chat.* namespace: ${used.length}`);
  for (const k of used) {
    assert.ok(dict.zh[k] && dict.en[k], `dictionary has ${k} in both languages`);
  }
  assert.ok(CHAT_KEYS.length >= used.length, 'every chat key in the dictionary is reachable');
  for (const k of CHAT_KEYS) assert.ok(String(dict.zh[k]).trim() && String(dict.en[k]).trim(), `non-empty ${k}`);
  assert.match(chat, /tr\(pending \? 'agents\.chat\.starting' : 'agents\.chat\.start'\)/);
  assert.equal(dict.zh['agents.chat.start'], '对话');
  for (const [k, v] of Object.entries(dict.zh)) if (k.startsWith('agents.chat.')) assert.ok(!v.includes('技能'), `${k} writes Skill, not 技能`);
});

test('chat UI ⑤: 样式不新增 CSS 文件，直接对话规则只在 agents-skills.css 且只用令牌（无硬编码色值 / 字号）', () => {
  const styles = readdirSync(`${here}src/client/styles`).filter(n => n.endsWith('.css'));
  assert.equal(styles.length, 6, 'still the six style sheets');
  const offenders = [];
  for (const n of styles) {
    const css = readFileSync(`${here}src/client/styles/${n}`, 'utf8');
    for (const rule of css.split('}')) {
      if (!rule.includes('.pl-agent-chat')) continue;
      if (/#[0-9a-fA-F]{3,8}\b|\bfont-size:\s*\d|\b(rgb|hsl)a?\(/.test(rule)) offenders.push(`${n}: ${rule.trim().slice(0, 80)}`);
    }
    if (n !== 'agents-skills.css') assert.ok(!css.includes('.pl-agent-chat'), `chat rules live only in agents-skills.css (found in ${n})`);
  }
  assert.deepEqual(offenders, []);
});

test('chat UI ⑥: 产物内嵌——bundle 含写动作名与成对文案；autoOpen 认 solo', () => {
  const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');
  assert.ok(bundle.includes('agent.chat.start'));
  assert.ok(bundle.includes(dict.zh['agents.chat.start']) && bundle.includes(dict.en['agents.chat.recent']));
  const autoOpen = readFileSync(new URL('../../lib/client/bridge/autoOpen.js', import.meta.url), 'utf8');
  assert.ok(/role === ['"]L1['"] \|\| node\.role === ['"]L2['"] \|\| node\.role === ['"]solo['"]/.test(autoOpen), 'solo sessions auto-open the PiLine sidebar');
  assert.doesNotMatch(readClientSource(), /agent\.chat\.start[^\n]*postAction\('global'/, 'chat always starts in a project workspace, never on the global channel');
});
