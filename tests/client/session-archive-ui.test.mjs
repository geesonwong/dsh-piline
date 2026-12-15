/* v30 会话归档前端守卫：Agent 树行尾归档 / 取消归档按钮接线、悬停显示 CSS、归档行弱化与「已归档」标、
   筛选「显示已归档」勾选项与树偏好 showArchived 持久化、文案 i18n 成对、最近对话过滤 archived。
   锚点为契约级：注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';
import { isArchived, normalizeTreeShowArchived } from '../../lib/client/features/agents/treeFilter.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const tree = readClientFile('features/agents/AgentTree.tsx');
const chat = readClientFile('features/agents/AgentChat.tsx');
const workspace = readClientFile('features/tasks/TaskWorkspace.tsx');
const css = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const bundle = readFileSync(`${here}lib/client.js`, 'utf8');
const ARCH_KEYS = ['agents.tree.archive', 'agents.tree.unarchive', 'agents.tree.archivedBadge', 'agents.tree.f.showArchived', 'agents.tree.archivedEmpty', 'agents.tree.archivedEmptyHint'];

test('v30 tree UI ①: 行尾归档 / 取消归档按钮只给 solo/L1/L2 会话行，点击 stopPropagation 并调 Host 写动作', () => {
  /* 角色白名单 + 必须有 sessionRowId（agent_sessions.id）；真人没有会话行所以不会出现归档按钮。 */
  assert.match(tree, /const archived = isArchived\(t\), canArchive = Boolean\(t\.sessionRowId\) && \['L1', 'L2', 'solo'\]\.includes\(String\(t\.role \|\| \(t\.chat \? 'solo' : ''\)\)\);/,
    'archive eligibility is limited to L1 / L2 / solo session rows');
  const btn = /className="pl-tree-arch"/.exec(tree);
  assert.ok(btn, 'the row-tail archive button uses the pl-tree-arch class');
  assert.match(tree, /\{canArchive \? <button type="button" className="pl-tree-arch" disabled=\{pendingId === String\(t\.sessionRowId\)\}\n\s+aria-label=\{tr\(archived \? 'agents\.tree\.unarchive' : 'agents\.tree\.archive'\)\} title=\{tr\(archived \? 'agents\.tree\.unarchive' : 'agents\.tree\.archive'\)\}\n\s+onClick=\{e => \{ e\.stopPropagation\(\); void toggleArchived\(t\); \}\} onKeyDown=\{e => e\.stopPropagation\(\)\}>\{archived \? <UnarchiveIcon \/> : <ArchiveIcon \/>\}<\/button> : null\}/,
    'archive / unarchive is a real button (Enter works natively), stops row click propagation, and swaps icon + aria/title by archived state');
  assert.match(tree, /const r = await postAction\('workspace', isArchived\(t\) \? 'agent\.session\.unarchive' : 'agent\.session\.archive', \{ id \}, sessionId\);/,
    'the click calls postAction(workspace, agent.session.archive|unarchive, { id }, sessionId) — same path as agent.chat.start');
  assert.match(tree, /const id = String\(t\.sessionRowId \|\| ''\);\n\s+if \(!id \|\| pendingId\) return;/,
    'the action id is the agent_sessions row id (sessionRowId), and double clicks are guarded');
  assert.match(tree, /if \(!r\.ok\) \{ const msg = errText\(r\.error, r\.code\); setActionError\(msg\); if \(typeof setToast === 'function'\) setToast\(\{ text: msg, kind: 'error' \}\); \}/,
    'a failed archive/unarchive reports the error via inline state and toast (never fake success)');
  assert.match(tree, /\{actionError \? <div className="pl-error pl-tree-error" role="alert">\{actionError\}<\/div> : null\}/, 'the failure is rendered inline with role=alert');
  assert.match(tree, /const r = await postAction\([^\n]+\);\n\s+setPendingId\(null\);/, 'the pending id is cleared after the action settles');
  /* TaskWorkspace 把 sessionId / setToast 传给 AgentTree（沿用现有 props，不新建 action 通道）。 */
  assert.match(workspace, /<AgentTree [^\n]*hideTitle sessionId=\{props\.sessionId\} setToast=\{props\.setToast\} onOpen=/, 'TaskWorkspace hands sessionId and setToast to the tree');
  /* 已归档行有独立的视觉类；行内不再放「已归档」文字，悬停卡片补一行「已归档」；只有归档行显示取消归档图标。 */
  assert.match(tree, /className=\{'pl-tree-row' \+ \(archived \? ' is-archived' : ''\)\}/, 'archived rows carry the is-archived visual state');
  assert.match(tree, /\{archived \? <span className="pl-tree-pop-archived">\{tr\('agents\.tree\.archivedBadge'\)\}<\/span> : null\}/, 'only archived rows show the Archived line in the hover card');
  assert.ok(!tree.includes('pl-tree-archmark') && !tree.includes('pl-badge pl-tree-archmark'), 'no inline Archived text badge in the row');
  assert.match(tree, /\{archived \? <UnarchiveIcon \/> : <ArchiveIcon \/>\}/, 'only archived rows show the unarchive icon');
});

test('v30 tree UI ②: 归档按钮绝对定位叠加在状态图标上、默认不可见，只在行 hover / 键盘 focus 时显示；已归档行弱化；只用既有令牌与 6 份样式表', () => {
  const styles = readdirSync(`${here}src/client/styles`).filter(n => n.endsWith('.css'));
  assert.equal(styles.length, 6, 'no new CSS file is added (still the six style sheets)');
  assert.match(css, /\.pl-tree-row \.pl-tree-arch\{position:absolute;right:0;top:0;bottom:0;width:24px;display:grid;[^}]*opacity:0;visibility:hidden;pointer-events:none;[^}]*\}/,
    'archive button is absolutely overlaid on the row tail (never in flex flow), hidden via opacity/visibility without changing display');
  assert.ok(!/\.pl-tree-arch\{[^}]*display:none/.test(css), 'the archive button must not toggle display (that was the hover jump source)');
  assert.match(css, /\.pl-tree-row:hover \.pl-tree-arch,\.pl-tree-row:focus-within \.pl-tree-arch,\.pl-tree-row \.pl-tree-arch:focus-visible\{opacity:1;visibility:visible;pointer-events:auto\}/,
    'hover / focus-within / focus-visible reveal the overlaid button without changing layout');
  assert.match(css, /\.pl-tree-row\.is-archived\{opacity:\.62\}/, 'archived rows are visually de-emphasised');
  assert.ok(!css.includes('pl-tree-archmark'), 'the archived text badge CSS is gone');
  /* 归档相关规则只用令牌：无硬编码色值 / 数字字号。 */
  const offenders = [];
  for (const rule of css.split('}')) {
    if (!rule.includes('.pl-tree-arch') && !rule.includes('.pl-tree-row.is-archived')) continue;
    if (/#[0-9a-fA-F]{3,8}\b|\bfont-size:\s*\d|\b(rgb|hsl)a?\(/.test(rule)) offenders.push(rule.trim().slice(0, 100));
  }
  assert.deepEqual(offenders, [], 'archive rules only use existing --pl-* / --dsw-alias-* tokens');
  /* 按钮本身有备用的 :disabled 态（请求中不重复点）。 */
  assert.match(css, /\.pl-tree-row \.pl-tree-arch:disabled\{opacity:\.5;cursor:default\}/, 'disabled state while a request is pending');
});

test('v30 tree UI ③: 「显示已归档」勾选项进 TreeMenu 的 checkItem 区域、默认不勾、持久化 showArchived（旧偏好无字段→false）', () => {
  const bar = tree.slice(tree.indexOf('<div className="pl-tree-filters">'), tree.indexOf('</div>\n    {actionError'));
  assert.match(bar, /checkItems=\{\[\{ text: tr\('agents\.tree\.f\.showClosed'\), checked: showClosed, onToggle: \(\) => setShowClosed\(v => !v\) \},\n\s+\{ text: tr\('agents\.tree\.f\.showArchived'\), checked: showArchived, onToggle: \(\) => setShowArchived\(v => !v\) \}\]\} \/>/,
    'the Show archived checkbox is the second checkItem beside Show completed sessions');
  assert.match(tree, /const \[showArchived, setShowArchived\] = useState\(\(\) => normalizeTreeShowArchived\(ui0\.current\.showArchived\)\);/,
    'showArchived boots from the stored tree pref and is normalised (missing field → false)');
  assert.match(tree, /useEffect\(\(\) => \{ saveTreeUi\(\{ status: statusF, sort, collapsed: \[\.\.\.collapsed\], showClosed, showArchived \}\); \}, \[statusF, sort, collapsed, showClosed, showArchived\]\);/,
    'showArchived is persisted with the tree UI prefs and re-saved when toggled');
  /* 纯逻辑口径：只有字面 true 算勾选；缺省字段 / 脏值都是 false。 */
  assert.equal(normalizeTreeShowArchived(undefined), false);
  assert.equal(normalizeTreeShowArchived(null), false);
  assert.equal(normalizeTreeShowArchived('true'), false);
  assert.equal(normalizeTreeShowArchived(true), true);
  assert.equal(isArchived({ archivedAt: null }), false);
  assert.equal(isArchived({ archivedAt: 1700000000000 }), true);
  /* 计数与显示同口径：按当前 showArchived 过滤后的 rows 计数；空态在「只有归档被收起」时给专门文案。 */
  assert.match(tree, /const scoped = visibleTreeRoots\(nested, \{ showClosed, showArchived, taskById \}\);/);
  assert.match(tree, /const chatScoped = visibleChatRoots\(allChatRoots, \{ showClosed, showArchived \}\);/);
  assert.match(tree, /const shown = flatOf\(\[\.\.\.scoped, \.\.\.chatScoped\]\), stateCounts = countTreeStates\(shown, \{ showArchived \}\);/);
  assert.match(tree, /const hiddenByArchive = !showArchived && \(hasArchivedRows\(nested\) \|\| hasArchivedRows\(allChatRoots\)\);/);
  assert.ok(tree.includes("hiddenByArchive ? <><strong>{tr('agents.tree.archivedEmpty')}</strong><span>{tr('agents.tree.archivedEmptyHint')}</span></>"),
    'archive-only empty state explains how to bring archived sessions back');
});

test('v30 tree UI ④: i18n 键 zh/en 成对非空、totals 同步，产物内嵌动作名与文案', () => {
  for (const k of ARCH_KEYS) {
    assert.ok(dict.zh[k] && dict.en[k], `${k} exists in zh and en`);
    assert.ok(String(dict.zh[k]).trim() && String(dict.en[k]).trim(), `${k} non-empty`);
    assert.ok(!/[\u4e00-\u9fff]/.test(dict.en[k]), `${k} en value has no Chinese`);
  }
  assert.equal(dict.zh['agents.tree.archive'], '归档'); assert.equal(dict.en['agents.tree.archive'], 'Archive');
  assert.equal(dict.zh['agents.tree.unarchive'], '取消归档'); assert.equal(dict.en['agents.tree.unarchive'], 'Unarchive');
  assert.equal(dict.zh['agents.tree.archivedBadge'], '已归档'); assert.equal(dict.en['agents.tree.archivedBadge'], 'Archived');
  assert.equal(dict.zh['agents.tree.f.showArchived'], '显示已归档'); assert.equal(dict.en['agents.tree.f.showArchived'], 'Show archived');
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh, 'zh totals synced');
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en, 'en totals synced');
  assert.equal(dict.meta.totals.zh, 1033); assert.equal(dict.meta.totals.en, 1033);
  for (const needle of ['agent.session.archive', 'agent.session.unarchive', 'pl-tree-arch', 'pl-tree-pop-archived', 'agents.tree.f.showArchived', 'agents.tree.popSession', dict.zh['agents.tree.unarchive'], dict.en['agents.tree.archivedBadge']]) {
    assert.ok(bundle.includes(needle), `built client bundle embeds ${needle}`);
  }
  assert.ok(!bundle.includes('pl-tree-archmark'), 'the inline archived badge class is no longer in the bundle');
});

test('v30 tree UI ⑤: 「最近对话」过滤已归档的 solo 对话（AgentChat.tsx 用 isArchived）', () => {
  assert.match(chat, /import \{ isArchived \} from '\.\/treeFilter';/, 'AgentChat reuses the pure isArchived rule');
  assert.match(chat, /const list = chatsOfAgent\(chats, agent, scope\)\.filter\(\(c: any\) => !isArchived\(c\)\)\.slice\(0, limit\);/,
    'archived direct chats are filtered out of Recent chats before the limit is applied');
  assert.match(chat, /const list = chatsOfAgent\(chats, agent, scope\)\.filter\(\(c: any\) => !isArchived\(c\)\)\.slice\(0, limit\);\n\s+const body = list\.length \?/,
    'an agent with only archived chats falls into the empty recent-chats note');
  /* Agent 树里的 solo 根行同样带 archivedAt 供过滤（来源 state.agentChats → chatTreeRoots）。 */
  const wsChats = readClientFile('features/tasks/TaskWorkspace.tsx');
  assert.match(wsChats, /const treeChats = Array\.isArray\(props\.state\.agentChats\) \? props\.state\.agentChats : \[\];/, 'tree chats come from state.agentChats (archivedAt included)');
});
