/* v0.4.0 Agent 直接对话前端守卫：卡片只有一个「对话」按钮（模型 / 思考强度进抽屉）、抽屉结构与数据源、
   思考强度只在该模型声明了 efforts 时出现、真人不显示、最近对话词表来自会话枚举、字典成对、
   样式不新增文件且只用令牌、产物内嵌。锚点均为契约级，注入违规即可抓红。纯逻辑从 lib 单独产出导入。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';
import {
  chatAgentKey, chatEffortOptions, chatModelGroups, chatRefPayload, chatStartPayload, chatsOfAgent, chatStatusOf, effectiveChatEffort,
  isGlobalChatAgent, promptPreview, rememberedChatEffort, rememberedChatModel,
} from '../../lib/client/features/agents/agentChatLogic.js';
import { SESSION_STATUSES, SESSION_STATUS_LABEL } from '../../lib/shared/status.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const chat = readClientFile('features/agents/AgentChat.tsx');
const button = sliceBetween(chat, 'export function AgentChatButton(', 'export function AgentChatDrawer(');
const drawer = sliceBetween(chat, 'export function AgentChatDrawer(', 'export function AgentRecentChats(');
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

test('chat UI ①: 卡片 / 详情页只有一个「对话」按钮——不再有模型下拉，真人不渲染', () => {
  /* 三处（按钮、抽屉、最近对话）都必须对真人短路；只断言「存在一处」会让去掉其中一处的违规漏网。 */
  const humanGuards = chat.match(/if \(!agent \|\| agent\.kind === 'human'\) return null;/g) || [];
  assert.equal(humanGuards.length, 3, '按钮、抽屉、最近对话都短路真人');
  assert.ok(button.includes('pl-agent-chat-start'), '按钮组件就是卡片上的那个唯一条目');
  assert.ok(!button.includes('<select'), '按钮里没有模型下拉');
  assert.equal((button.match(/<button /g) || []).length, 1, '按钮组件里只有这一个按钮');
  assert.match(button, /aria-haspopup="dialog" onClick=\{e => \{ e\.stopPropagation\(\); if \(!off\) onOpen\?\.\(agent\); \}\}/, '点它开抽屉（不直接建会话，也不冒泡到卡片详情）');
  assert.match(button, /title=\{tr\(cannot \? 'workflows\.templateNeedWorkspace' : 'agents\.chat\.hint'\)\}/, '没有可用的工作区会话时禁用并说明原因');
  /* 卡片只接一个按钮 + 最近对话：不再传 models / catalog，也不再有下拉。 */
  assert.match(card, /<AgentChatButton agent=\{agent\} busy=\{busy\} cannot=\{chatDisabled\} onOpen=\{onChat\} \/>/);
  assert.doesNotMatch(card, /AgentChatControls|<select|models=\{|catalog=\{/, '卡片不再显示模型下拉，也不再自己接目录');
  assert.match(card, /<AgentRecentChats agent=\{agent\} scope=\{scope\} chats=\{chats\} ctx=\{ctx\} limit=\{3\} \/>/, '最近对话保留');
  assert.match(profile, /\{isNew \? null : <AgentChatButton agent=\{agent\} busy=\{busy\} cannot=\{!sessionId\} onOpen=\{onChat\} \/>\}/, '详情页用同一个按钮');
});

test('chat UI ②: 抽屉结构——标题 / 提示词区（4 行 + 展开）/ Skills 胶囊 / 两个下拉 / 开启对话 / Esc 与关闭按钮 / 错误在抽屉内', () => {
  assert.match(drawer, /role="dialog" aria-modal="true" aria-label=\{tr\('agents\.chat\.drawerLabel', \{ name \}\)\}/, '抽屉是有名字的对话框');
  assert.match(drawer, /<h2 className="pl-agent-chat-title">\{name\}<\/h2>/, '① 标题＝Agent 显示名');
  assert.match(drawer, /queryAction\('workspace', 'agent\.chat\.preview', \{ agentId: ref\.agentId, scope: ref\.scope \}, sessionId\)/, '② 提示词与 Skills 从宿主只读预览接口取');
  assert.match(drawer, /promptPreview\(preview\.text, 4\)/, '② 默认只显示前 4 行');
  assert.match(drawer, /<pre className="pl-agent-chat-prompt">\{expanded \? preview\.text : shown\.text\}<\/pre>/, '② 只读展示（pre，不是可编辑输入）');
  assert.match(drawer, /\{shown\.clipped \? <button type="button" className="pl-mini" aria-expanded=\{expanded\} onClick=\{\(\) => setExpanded\(v => !v\)\}>\{tr\(expanded \? 'agents\.chat\.collapse' : 'agents\.chat\.expand'\)\}<\/button> : null\}/, '② 超出 4 行才有「展开 / 收起」');
  assert.match(drawer, /<div className="pl-chip-row">\{skillList\.map\(s => <span key=\{s\} className="pl-chip">\{s\}<\/span>\)\}<\/div>/, '③ Skills 胶囊（只读）');
  assert.match(drawer, /<select className="pl-select" value=\{model\} disabled=\{disabled\} /, '④ 模型下拉');
  assert.match(drawer, /\{option \? <label className="pl-agent-chat-field"><span className="k">\{tr\('agents\.chat\.effortLabel'\)\}<\/span>/, '④ 思考强度下拉只在模型声明了 efforts 时出现');
  assert.match(drawer, /<select className="pl-select pl-agent-chat-effort" value=\{effort\} disabled=\{disabled\} /);
  assert.match(drawer, /<button type="button" className="pl-button primary pl-agent-chat-open" disabled=\{disabled\} aria-busy=\{pending\} onClick=\{start\}>\{tr\(pending \? 'agents\.chat\.starting' : 'agents\.chat\.open'\)\}<\/button>/, '⑤ 开启对话主按钮，期间 busy');
  assert.match(drawer, /postAction\('workspace', 'agent\.chat\.start', chatStartPayload\(agent, scope, model, effort\), sessionId\)/, '⑤ 立刻建会话（工作区写动作），把模型与强度一起下发');
  assert.match(drawer, /if \(!sid \|\| !openAgentSession\(ctx, sid\)\) \{ setError\(tr\('agents\.chat\.openFailed', \{ name \}\)\); return; \}/, '⑤ 建好就切到对话窗口');
  assert.match(drawer, /\{error \? <div className="pl-error pl-agent-chat-error" role="alert">\{error\}<\/div> : null\}/, '⑤ 失败在抽屉内报错');
  assert.match(drawer, /useDialogFocus\(panelRef, onClose, Boolean\(agent\) && agent\.kind !== 'human'\)/, 'Esc 关闭 + 焦点困在抽屉内（共享 useDialogFocus）');
  assert.match(drawer, /<button type="button" className="pl-drawer-close pl-iconbtn" onClick=\{onClose\} aria-label=\{tr\('common\.close'\)\}/, '关闭按钮');
  assert.match(drawer, /useScopeRect\(boxRef, scopeRectOf, '\.pl-root'\)/, '右侧抽屉沿用既有 .pl-drawer 定位（rect + scopedStyle）');
});

test('chat UI ③: 抽屉经 OverlaySlot 挂载且只有打开时才挂（无空遮罩）；页面把 catalog / 模型记忆 / 强度记忆 / 会话一路传下去', () => {
  assert.match(page, /const chatDrawer = chatAgent \? <OverlaySlot id=\{chatOverlayRef\.current\}>/, '抽屉只在打开时进 OverlaySlot');
  assert.match(page, /<AgentChatDrawer agent=\{chatAgent\} scope=\{scope\} sessionId=\{chatSessionId\} models=\{models\} efforts=\{efforts\} catalog=\{catalog\} ctx=\{ctx\} busy=\{busy\} cannot=\{chatDisabled\} onClose=\{\(\) => setChatAgent\(null\)\} \/>/);
  assert.equal((page.match(/\{chatDrawer\}/g) || []).length, 2, '列表页与详情页两条返回路径都挂同一个抽屉');
  assert.doesNotMatch(page, /overlays=\{\s*<>\s*<\/>/, 'never mounts an empty overlay fragment');
  assert.match(page, /const chatOverlayRef = useRef<string \| null>\(null\); if \(chatOverlayRef\.current === null\) chatOverlayRef\.current = nextOverlayKey\(\);/, 'stable overlay key for the page instance');
  assert.match(page, /onChat=\{setChatAgent\} chatDisabled=\{chatDisabled\}/, 'cards open the drawer through the page');
  assert.match(page, /<AgentProfile [^\n]*chats=\{chats\} ctx=\{ctx\} onChat=\{setChatAgent\} \/>/);
  assert.match(wsPanel, /<AgentPage scope="workspace" [^>]*chats=\{state\.agentChats \|\| \[\]\} models=\{state\.agentChatModels \|\| \{\}\} efforts=\{state\.agentChatEfforts \|\| \{\}\} ctx=\{ctx\} chatSessionId=\{sessionId\}/);
  assert.match(gPanel, /<AgentPage scope="global" [^>]*chats=\{wsState\?\.agentChats \|\| \[\]\} models=\{wsState\?\.agentChatModels \|\| \{\}\} efforts=\{wsState\?\.agentChatEfforts \|\| \{\}\} ctx=\{ctx\} chatSessionId=\{boundSid\}/, '全局共享页也能直接聊共享 Agent');
  assert.match(gPanel, /usePiline\('workspace', boundSid\)\.state/, 'global page reads chats from the bound workspace state');
});

test('chat UI ④: 「最近对话」按 Agent 过滤、状态词取枚举、点击进入会话、不自己造任务树', () => {
  assert.match(chat, /chatsOfAgent\(chats, agent, scope\)\.filter\(\(c: any\) => !isArchived\(c\)\)\.slice\(0, limit\)/, 'v30: archived direct chats are hidden from Recent chats');
  assert.match(chat, /chatStatusOf\(c, SESSION_STATUSES\)/);
  assert.match(chat, /tr\(SESSION_STATUS_LABEL\[status/, 'status word comes from the session enum wordbook');
  assert.match(chat, /openAgentSession\(ctx, c\.sessionId\)/, 'click opens that session');
  assert.match(chat, /e\.stopPropagation\(\)/, 'card click (open detail) is not triggered');
  assert.doesNotMatch(chat, /['"`](计划中|运行中|空闲|已完成|失败)['"`]/, 'no hard-coded Chinese status words');
});

test('chat UI ⑤: 文案只走 i18n，agents.chat.* 字典 zh/en 成对且非空；不出现「技能」与自编档位', () => {
  const used = [...new Set([...chat.matchAll(/tr\('(agents\.chat\.[a-zA-Z]+)'/g)].map(m => m[1]))];
  assert.ok(used.length >= 12, `uses the agents.chat.* namespace: ${used.length}`);
  for (const k of used) assert.ok(dict.zh[k] && dict.en[k], `dictionary has ${k} in both languages`);
  assert.ok(CHAT_KEYS.length >= used.length, 'every chat key in the dictionary is reachable');
  for (const k of CHAT_KEYS) assert.ok(String(dict.zh[k]).trim() && String(dict.en[k]).trim(), `non-empty ${k}`);
  assert.match(chat, /tr\(pending \? 'agents\.chat\.starting' : 'agents\.chat\.open'\)/);
  assert.equal(dict.zh['agents.chat.start'], '对话'); assert.equal(dict.zh['agents.chat.open'], '开启对话');
  for (const [k, v] of Object.entries(dict.zh)) if (k.startsWith('agents.chat.')) assert.ok(!v.includes('技能'), `${k} writes Skill, not 技能`);
  assert.doesNotMatch(chat, /['"`](低|中|高)['"`]/, 'no invented thinking-level strings: options come from the catalog only');
});

test('chat UI ⑥: 样式不新增 CSS 文件，直接对话规则只在 agents-skills.css 且只用令牌（无硬编码色值 / 字号）', () => {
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
  const css = readFileSync(`${here}src/client/styles/agents-skills.css`, 'utf8');
  for (const cls of ['.pl-agent-chat-panel{width:min(420px,100vw)}', '.pl-agent-chat-prompt{', '.pl-agent-chat-field{']) assert.ok(css.includes(cls), `drawer style present: ${cls}`);
});

test('chat UI ⑦: 产物内嵌——bundle 含写动作名与成对文案；autoOpen 认 solo', () => {
  const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');
  assert.ok(bundle.includes('agent.chat.start') && bundle.includes('agent.chat.preview'));
  assert.ok(bundle.includes(dict.zh['agents.chat.start']) && bundle.includes(dict.en['agents.chat.recent']));
  const autoOpen = readFileSync(new URL('../../lib/client/bridge/autoOpen.js', import.meta.url), 'utf8');
  assert.ok(/role === ['"]L1['"] \|\| node\.role === ['"]L2['"] \|\| node\.role === ['"]solo['"]/.test(autoOpen), 'solo sessions auto-open the PiLine sidebar');
  assert.doesNotMatch(readClientSource(), /agent\.chat\.start[^\n]*postAction\('global'/, 'chat always starts in a project workspace, never on the global channel');
});
