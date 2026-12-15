/* Agent 树侧栏与筛选条（2026-12-10 Geeson 定稿）：
   ① 不再有「固定」这个独立开关——只有展开／收起两态，选定即记进 localStorage；
   ② 筛选条单行：只留「排序」「筛选」两个下拉按钮（2026-12-15 改版，任务下拉与全部展开／收起按钮已删）；
   ③ 没派生子 Agent 的工作区不进空行，走空态提示，标题标出工作区名；
   ④ 筛选条只留「全部 / 运行中」两键，原筛选位置改成根节点排序（按标题 / 按最近活跃），选择记进树偏好。
   纯文件读取，只锁源码里的结构，不跑浏览器。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';
import * as status from '../../lib/shared/status.js';

const dictPath = new URL('../../docs/i18n-dictionary-v1.json', import.meta.url);
const src = readClientSource();
const dict = JSON.parse(readFileSync(dictPath, 'utf8'));
const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');

test('tree sidebar: no pin switch, one persisted open/closed state', () => {
  assert.ok(!src.includes('pl-tree-pin'), 'pin button styling must be gone');
  assert.ok(!src.includes('function PinIcon('), 'PinIcon must be gone');
  assert.ok(!src.includes('"agents.tree.pin"'), 'pin copy must be gone from the dictionary copy');
  /* 初始值：只有明确记过「收起」才收起来；点一下就存盘。 */
  assert.match(src, /useState\(\(\) => loadTreeUi\(\)\.open !== false\)/, 'open state defaults to expanded');
  /* v0.2 模块化：openTree/closeTree 合并为唯一的 setRail(open)——存盘与切态在同一步，展开与收起两个方向都经它。 */
  const layout = readClientFile('features/tasks/TaskWorkspace.tsx');
  assert.match(layout, /const setRail = \(open: boolean\) => \{ saveTreeUi\(\{ open \}\); setRailOpen\(open\); \};/, 'one setter persists before switching the rail');
  assert.match(layout, /className="pl-tree-rail" onClick=\{\(\) => setRail\(true\)\}[^\n]*aria-expanded=\{false\}/, 'expanding persists');
  assert.match(layout, /onClick=\{\(\) => setRail\(false\)\} aria-expanded=\{true\}/, 'collapsing persists');
});

test('filter bar (2026-12-15): one row, two icon-only dropdowns (filter first, sort second) plus collapse-all; no task select, no expand-all', () => {
  const tree = readClientFile('features/agents/AgentTree.tsx');
  const bar = sliceBetween(tree, '<div className="pl-tree-filters">', '</div>\n    {actionError');
  assert.equal((bar.match(/<TreeMenu /g) || []).length, 2, 'exactly two dropdown buttons in the bar');
  assert.match(bar, /<TreeMenu label=\{`\$\{tr\('agents\.tree\.f\.btn'\)\} · \$\{tr\(FILTER_LABEL\[statusF\]\)\} \(\$\{counts\[statusF\] \|\| 0\}\)`\} icon=\{<FunnelIcon \/>\}/, 'first button is the icon-only filter menu; its title names the current filter and its count in the active scope');
  assert.match(bar, /<TreeMenu label=\{tr\('agents\.tree\.sort\.btn'\)\} icon=\{<SortIcon \/>\}/, 'second button is the icon-only sort menu');
  assert.match(bar, /<button type="button" className="pl-button pl-icon-btn" title=\{tr\('common\.collapseAll'\)\} aria-label=\{tr\('common\.collapseAll'\)\} onClick=\{collapseAll\}><ChevronsIcon up=\{true\} size=\{13\} \/><\/button>$/, 'collapse-all is the last item of the bar, right of the sort button');
  for (const gone of ['<select', 'pl-tree-task', 'pl-seg', 'expandAll', 'pl-tree-filters-r', 'pl-tree-seg', 'pl-tree-sort', 'pl-tree-cnt', 'taskF', 'shortTaskLabel']) {
    assert.ok(!tree.includes(gone), `AgentTree must not keep ${gone}`);
  }
  const css = src.slice(src.indexOf('.pl-tree-filters{'), src.indexOf('.pl-tree-filters{') + 900);
  assert.match(css, /\.pl-tree-filters\{[^}]*flex-wrap:nowrap/, 'filter bar must not wrap onto a second row');
  assert.match(css, /\.pl-tree-dd\{[^}]*flex:none;min-width:0\}/, 'each dropdown is compact and may shrink');
  assert.match(css, /\.pl-tree-dd \.pl-button\.pl-tree-dd-btn\{width:22px;height:22px;min-width:22px;padding:0\}/, 'dropdown buttons are fixed-size icon buttons with no text');
  assert.ok(!/\.pl-tree-dd-btn \.lbl/.test(css), 'the old text-label rule is gone');
  for (const key of ['agents.tree.sort.btn', 'agents.tree.f.btn']) assert.ok(dict.zh[key] && dict.en[key], `${key} exists in zh and en`);
  for (const key of ['agents.tree.f.task', 'agents.tree.expandAll', 'agents.tree.collapseAll']) assert.ok(!(key in dict.zh) && !(key in dict.en), `${key} is removed from the dictionary`);
});

test('tree dropdowns: click toggles, outside pointerdown closes, Escape closes, aria wiring, no backdrop; picking closes and persists', () => {
  const tree = readClientFile('features/agents/AgentTree.tsx');
  assert.match(tree, /import \{ EscapeCatch \} from '\.\.\/\.\.\/components\/Modal';/, 'EscapeCatch comes from the shared Modal');
  const menu = sliceBetween(tree, 'function TreeMenu(', 'export function AgentTree(');
  assert.match(menu, /onClick=\{\(\) => setOpen\(v => !v\)\}/, 'click toggles the panel (no hover open)');
  assert.ok(!menu.includes('onPointerEnter') && !menu.includes('onPointerLeave') && !menu.includes('onMouseEnter'), 'the dropdown never opens on hover');
  assert.match(menu, /document\.addEventListener\('pointerdown', onDown, true\)/, 'an outside pointerdown closes the panel');
  assert.match(menu, /if \(wrapRef\.current && !wrapRef\.current\.contains\(e\.target as Node\)\) setOpen\(false\)/, 'only pointerdown outside the wrapper closes');
  assert.match(menu, /return \(\) => document\.removeEventListener\('pointerdown', onDown, true\);/, 'the listener is removed when the panel closes');
  assert.match(menu, /\{open \? <EscapeCatch onEscape=\{\(\) => setOpen\(false\)\} \/> : null\}/, 'Escape closes the panel');
  assert.match(menu, /aria-haspopup="true" aria-expanded=\{open\} aria-controls=\{panelId\}/, 'trigger exposes popup state and controls the panel');
  assert.match(menu, /\{open \? <div className="pl-tree-dd-pop" id=\{panelId\} role="listbox" aria-label=\{label\}>/, 'the panel is rendered only while open, carries the controlled id, and is never empty');
  assert.ok(!menu.includes('pl-backdrop') && !menu.includes('pl-overlay'), 'no backdrop element');
  assert.match(menu, /role="option" aria-selected=\{it\.key === value\} className=\{'pl-tree-dd-opt' \+ \(it\.key === value \? ' on' : ''\)\}/, 'options expose selection state');
  assert.match(menu, /onClick=\{\(\) => \{ onPick\(it\.key\); setOpen\(false\); \}\}/, 'picking an option applies it and closes the panel');
  assert.match(menu, /aria-label=\{label\} title=\{label\} onClick=\{\(\) => setOpen\(v => !v\)\}>\{icon\}<\/button>/, 'the button is icon-only: the name is exposed through aria-label / title and no text label is rendered');
  assert.ok(!menu.includes('className="lbl"') && !menu.includes('WsChevron'), 'no text label or chevron inside the button');
  assert.match(bundle, /pl-tree-dd-btn/, 'the icon dropdown is in the built bundle');
  const bar = sliceBetween(tree, '<div className="pl-tree-filters">', '</div>\n    {actionError');
  assert.match(bar, /value=\{sort\} onPick=\{\(k: string\) => setSort\(normalizeTreeSort\(k\)\)\}/, 'the sort menu is bound to the sort state');
  assert.match(bar, /value=\{statusF\} onPick=\{setStatusF\}/, 'the filter menu is bound to the status filter state');
  const sortItems = sliceBetween(tree, 'const SORT_LABEL', 'const FILTER_KEYS');
  assert.match(sortItems, /recent: 'agents\.tree\.sort\.recent', title: 'agents\.tree\.sort\.title'/, 'the sort panel has exactly two options: by recent / by title');
  assert.match(bar, /items=\{TREE_SORTS\.map\(k => \(\{ key: k, text: tr\(SORT_LABEL\[k\]\) \}\)\)\}/, 'sort options come from TREE_SORTS (two)');
  assert.match(tree, /const FILTER_KEYS = \['all', \.\.\.TREE_FILTER_STATES\] as const;/, 'the filter panel has exactly three options: all + running + closed');
  assert.match(bar, /text: `\$\{tr\(FILTER_LABEL\[k\]\)\} \(\$\{counts\[k\] \|\| 0\}\)`/, 'filter options carry their counts');
  assert.equal(dict.zh['agents.tree.sort.btn'], '排序'); assert.equal(dict.en['agents.tree.sort.btn'], 'Sort');
  assert.equal(dict.zh['agents.tree.f.btn'], '筛选'); assert.equal(dict.en['agents.tree.f.btn'], 'Filter');
});

test('empty workspace: agentless roots are not listed, empty copy names the case', () => {
  /* v0.4 M4：树根 = 各任务的 L1 负责人会话，即使暂时没有 L2 子会话也必须显示。 */
  assert.match(src, /const scoped = visibleTreeRoots\(nested, \{ showClosed, showArchived, taskById \}\);/, 'roots are the task L1 sessions themselves, narrowed to the active scope (including showArchived)');
  /* 状态筛选键 = 会话枚举顺序：计划中 / 运行中 / 空闲 / 已完成(closed) / 失败(failed)，failed 不并入已完成。 */
  assert.deepEqual([...status.TREE_FILTER_STATES], ['running', 'closed'], 'the tree status filter is All + Running + Completed');
  const tree = readClientFile('features/agents/AgentTree.tsx');
  assert.match(tree, /const FILTER_KEYS = \['all', \.\.\.TREE_FILTER_STATES\] as const;/, 'filter options are all + TREE_FILTER_STATES');
  assert.ok(!/done: 0|TREE_STATES|'idle', 'done'/.test(tree), "'done' is no longer a state or filter key in AgentTree");
  assert.match(tree, /const bootStatusF = \(raw: unknown\): string => \(raw === 'running' \|\| raw === 'closed' \? raw : 'all'\);/, "any other stored filter value (planned / idle / legacy done) migrates to 'all' on read; running / closed are kept");
  assert.match(tree, /stateCounts = countTreeStates\(shown, \{ showArchived \}\);/, 'the five session states are counted over the active scope (archive-aware)')
  assert.match(tree, /closed: stateCounts\.closed \+ stateCounts\.failed/, 'the Completed option counts closed + failed sessions');
  assert.match(src, /const instBySession = new Map<string, any>\(\(instances \|\| \[\]\)\.map\(\(i: any\) => \[String\(i\.id\), i\]\)\);/, 'instances align by session row id');
  assert.match(src, /t\.sessionRowId \|\| t\.sessionIdRef \|\| '—'/, 'popover shows the session row id');
  assert.match(src, /'agents\.tree\.noAgents'/, 'empty-tree copy uses its own key');
  assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, 'agents.tree.noAgents'), 'zh copy for noAgents');
  assert.ok(Object.prototype.hasOwnProperty.call(dict.en, 'agents.tree.noAgents'), 'en copy for noAgents');
  assert.match(src, /const wsName = String\(props\.state\.workspace\?\.name \|\| ''\)\.trim\(\);/, 'tree header knows the workspace name');
});
/* ④ 两态筛选 + 根节点排序（2026-12-15 Geeson 反馈）。排序逻辑的行为守卫在 tests/unit/tree-sort.test.mjs。 */
test('tree filter bar: filter dropdown first, sort dropdown follows, collapse-all without expand-all; sort / status persist and the legacy task pref is ignored', () => {
  const tree = readClientFile('features/agents/AgentTree.tsx');
  const barLeft = sliceBetween(tree, '<div className="pl-tree-filters">', '</div>\n    {actionError');
  const sortAt = barLeft.indexOf("label={tr('agents.tree.sort.btn')}"), statusAt = barLeft.indexOf("tr('agents.tree.f.btn')} · ${tr(FILTER_LABEL[statusF])}");
  assert.ok(statusAt >= 0 && sortAt > statusAt, 'order in the bar: status filter first, then the sort dropdown (2026-12-15 修正：先筛选后排序)');
  assert.match(tree, /const collapseAll = \(\) => setCollapsed\(new Set\(items\.flatMap\(n => \(n\.children \|\| \[\]\)\.length \? \[String\(n\.key \|\| n\.sessionId\)\] : \[\]\)\)\);/, 'collapse-all folds every displayed row that has children');
  assert.ok(!/expandAll|expand-all|common\.expandAll/.test(tree), 'there is no expand-all button in the tree');
  assert.ok(dict.zh['common.collapseAll'] && dict.en['common.collapseAll'], 'collapse-all copy exists in zh and en');
  /* 行里不再渲染 L1 / L2 层级徽标；悬停卡片里的角色 / 实例信息保留。
     2026-12-15 行结构定稿：行内不渲染任何文字徽标（无层级徽标、无「对话」小标、无「已归档」小标）。 */
  assert.deepEqual([...tree.matchAll(/className="pl-badge[^"]*"/g)].map(m => m[0]), [], 'no text badge is rendered inside a tree row anymore');
  for (const gone of ['pl-tree-chatmark', 'pl-tree-chatwhen', 'pl-tree-archmark']) {
    assert.ok(!tree.includes(gone), `row markup must not keep ${gone}`);
  }
  assert.ok(!/t\.tier/.test(tree), 'the tier field is no longer read for a row badge');
  assert.match(tree, /<span className="k">\{tr\('agents\.tree\.popRole'\)\}<\/span><span className="v">\{t\.agentRole \|\| '—'\}<\/span>/, 'the hover card still shows the role');
  assert.match(tree, /<span className="k">\{tr\('agents\.tree\.popInstance'\)\}<\/span><span className="v">\{t\.sessionRowId \|\| t\.sessionIdRef \|\| '—'\}<\/span>/, 'the hover card still shows the instance id');
  assert.ok(!/agents\.tree\.st\.(planned|idle|failed)'/.test(tree), 'rows keep their status words; no filter button for planned / idle / failed');
  assert.match(tree, /useState<TreeSort>\(\(\) => normalizeTreeSort\(ui0\.current\.sort\)\)/, 'sort boots from the stored tree ui pref and is normalised');
  assert.match(tree, /saveTreeUi\(\{ status: statusF, sort, collapsed: \[\.\.\.collapsed\], showClosed, showArchived \}\); \}, \[statusF, sort, collapsed, showClosed, showArchived\]\);/, 'sort, status, show-closed and show-archived checkboxes are persisted with the tree ui prefs');
  assert.ok(!/ui0\.current\.task|task:\s*\w/.test(tree), 'the stored `task` field is never read or written back');
  assert.match(tree, /if \(!items\.length\) setStatusF\('all'\);/, 'an empty filtered tree falls back to All');
  assert.match(tree, /let items = sortTreeRoots\(\[\.\.\.scoped, \.\.\.chatScoped\], sort, treeSortPick\);/, 'only the roots are sorted (task roots plus the direct-chat roots inside the active scope)');
  assert.match(tree, /const treeSortPick = \(n: any\) => \(\{ title: n\.label \|\| n\.taskTitle, lastActive: n\.lastActive \}\);/, 'sort reads the root display name (task id + title), falling back to taskTitle, and lastActive');
  assert.equal(dict.zh['agents.tree.sort.title'], '按标题'); assert.equal(dict.en['agents.tree.sort.title'], 'By title');
  assert.equal(dict.zh['agents.tree.sort.recent'], '按最近活跃'); assert.equal(dict.en['agents.tree.sort.recent'], 'By recent');
  for (const key of ['agents.tree.sort.label', 'agents.tree.sort.title', 'agents.tree.sort.recent']) assert.ok(dict.en[key] && dict.zh[key], `${key} exists in zh and en`);
});

/* 2026-12-15 Geeson 定稿：Agent 树默认只显示未收口任务的会话；筛选三项 + 勾选项。行为守卫在 tests/unit/tree-filter.test.mjs。 */
test('tree default scope: sessions of closed tasks are hidden unless the checkbox is on; sessions of tasks missing from state.tasks (archived) never leak in', () => {
  const tree = readClientFile('features/agents/AgentTree.tsx'), ws = readClientFile('features/tasks/TaskWorkspace.tsx');
  assert.match(ws, /<AgentTree treeData=\{treeData\} agents=\{props\.state\.agents \|\| \[\]\} instances=\{props\.state\.instances \|\| \[\]\} tasks=\{props\.state\.tasks \|\| \[\]\} chats=\{treeChats\} hideTitle/, 'TaskWorkspace hands state.tasks to the tree so task status comes from the same list the task page shows');
  assert.match(tree, /export function AgentTree\(\{ treeData, agents, instances, tasks, chats, onOpen, hideTitle, sessionId, setToast \}: any\) \{/, 'the tree takes the task list, direct-chat list, sessionId and setToast as props');
  assert.match(tree, /const taskById = new Map<string, any>\(\(Array\.isArray\(tasks\) \? tasks : \[\]\)\.map\(\(t: any\) => \[String\(t\?\.id\), t\]\)\);/, 'tasks are indexed by id');
  assert.match(tree, /const \[showClosed, setShowClosed\] = useState\(\(\) => normalizeTreeShowClosed\(ui0\.current\.showClosed\)\);/, 'the checkbox boots from the stored tree ui pref (absent field → unchecked)');
  assert.match(tree, /if \(statusF !== 'all'\) items = items\.map\(n => pruneTree\(n, x => matchesTreeState\(treeStateOf\(x\), statusF\)\)\)\.filter\(Boolean\);/, 'the session filter prunes on top of the default scope; All does not filter by session state');
  assert.match(tree, /import \{ chatTreeRoots, countTreeStates, hasArchivedRows, isArchived, matchesTreeState, normalizeTreeShowArchived, normalizeTreeShowClosed, pruneTree, visibleChatRoots, visibleTreeRoots \} from '\.\/treeFilter';/, 'the scope / filter rules (task roots, direct-chat roots and v30 archive alike) live in the pure treeFilter module');
  assert.match(tree, /const shown = flatOf\(\[\.\.\.scoped, \.\.\.chatScoped\]\), stateCounts = countTreeStates\(shown, \{ showArchived \}\);/, 'counts are computed over the active scope (task rows plus direct-chat rows, archive-aware), not the raw tree');
  assert.match(tree, /const counts: Record<string, number> = \{ \.\.\.stateCounts, all: shown\.length/, 'the All count is the number of rows in the active scope');
  /* 勾选项是筛选面板里的第四项：真内容、aria-checked、点一下切换且面板不关（单选项点一下即关）。 */
  const bar = sliceBetween(tree, '<div className="pl-tree-filters">', '</div>\n    {actionError');
  assert.match(bar, /checkItems=\{\[\{ text: tr\('agents\.tree\.f\.showClosed'\), checked: showClosed, onToggle: \(\) => setShowClosed\(v => !v\) \},/, 'the checkbox items are wired to the show-closed pref');
  const menu = sliceBetween(tree, 'function TreeMenu(', 'export function AgentTree(');
  assert.match(menu, /\{\(checkItems \|\| \[\]\)\.map\(c => <button key=\{c\.text\} type="button" role="checkbox" aria-checked=\{c\.checked\} className=\{'pl-tree-dd-opt pl-tree-dd-check' \+ \(c\.checked \? ' on' : ''\)\} onClick=\{\(\) => c\.onToggle\(\)\}><span className="txt">\{c\.text\}<\/span><span className="chk" \/><\/button>\)\}/, 'the checkboxes are real options inside the panel: toggle on click and keep the panel open');
  assert.match(bar, /value=\{statusF\} onPick=\{setStatusF\}/, 'the filter menu is bound to the status filter state');
  assert.match(bar, /items=\{FILTER_KEYS\.map\(k => \(\{ key: k, text: `\$\{tr\(FILTER_LABEL\[k\]\)\} \(\$\{counts\[k\] \|\| 0\}\)` \}\)\)\}/, 'each filter option carries its count from the active scope');
  assert.equal(dict.zh['agents.tree.f.showClosed'], '显示已完成任务的会话'); assert.equal(dict.en['agents.tree.f.showClosed'], 'Show sessions of completed tasks');
  assert.ok(bundle.includes('agents.tree.f.showClosed') && bundle.includes('pl-tree-dd-check'), 'the checkbox copy and style are in the built bundle');
  for (const k of ['agents.tree.f.all', 'agents.tree.st.running', 'agents.tree.st.completed']) assert.ok(dict.zh[k] && dict.en[k], `${k} exists in zh and en`);
  assert.ok(!('agents.tree.f.closed' in dict.zh) && !('agents.tree.f.completed' in dict.zh), 'the Completed option reuses the session status word: no second key is coined');
});

/* ===== v29 直接对话（solo）在 Agent 树里的独立根行（2026-12-15 Geeson 反馈：任务页左栏看不到直接对话）===== */
test('tree chat rows: direct chats join the task roots as independent rows with a solid dot symbol (no 对话 text), eating the same filter / show-closed rules, and open their own session', () => {
  const tree = readClientFile('features/agents/AgentTree.tsx'), ws = readClientFile('features/tasks/TaskWorkspace.tsx');
  /* 数据源是 state.agentChats（不塞进 agentTree，不往任务树数据里 push）。 */
  assert.match(tree, /const allChatRoots = chatTreeRoots\(chats, SESSION_STATUSES\);\n  const chatScoped = visibleChatRoots\(allChatRoots, \{ showClosed, showArchived \}\);/, 'direct chats come from the chat list and obey the show-closed and show-archived checkboxes');
  assert.match(ws, /const treeChats = Array\.isArray\(props\.state\.agentChats\) \? props\.state\.agentChats : \[\];/, 'TaskWorkspace reads state.agentChats');
  assert.match(ws, /\{treeData\.length \|\| treeChats\.length \? <AgentTree /, 'the rail renders the tree when either tasks or direct chats exist');
  assert.ok(!/agentTree[\s\S]{0,40}chatTreeRoots/.test(tree), 'chat rows are not pushed into the task tree data');
  /* 独立根行：与任务根并列进同一个 items（排序 + 筛选都覆盖两类）；solo 根行符号槽是实心小圆点，不再带「对话」文字与行内相对时间。 */
  assert.match(tree, /let items = sortTreeRoots\(\[\.\.\.scoped, \.\.\.chatScoped\], sort, treeSortPick\);/, 'both kinds of roots are sorted together');
  assert.match(tree, /if \(statusF !== 'all'\) items = items\.map\(n => pruneTree\(n, x => matchesTreeState\(treeStateOf\(x\), statusF\)\)\)\.filter\(Boolean\);/, 'the state filter applies to every row, direct chats included');
  assert.match(tree, /<span className="pl-tree-sym">\{t\.chat \? <DotIcon size=\{6\} className="pl-tree-dot" \/>/, 'the solo root row uses a solid 6px dot in the fixed symbol slot');
  assert.ok(!tree.includes('pl-tree-chatmark'), 'the 对话 text badge is gone from the row');
  assert.ok(!tree.includes('pl-tree-chatwhen'), 'the inline relative time is gone from the row (kept in the hover card)');
  assert.match(tree, /onClick=\{\(\) => onOpen && t\.sessionId && onOpen\(t\.sessionId\)\}/, 'clicking a row opens that session (same openAgentSession path as task rows)');
  assert.match(tree, /hiddenByArchive \? <><strong>\{tr\('agents\.tree\.archivedEmpty'\)\}<\/strong><span>\{tr\('agents\.tree\.archivedEmptyHint'\)\}<\/span><\/\> : <><strong>\{tr\(nested\.length \|\| chatScoped\.length \? 'agents\.tree\.noAgents' : 'empty\.tree'\)\}<\/strong>/, 'the empty copy distinguishes archive-only-empty from no agents and knows direct chats count as rows');
  /* 悬停卡片对直接对话给「类型 / 会话名 / Agent / 最后活跃时间」，不再谎报任务或环节。 */
  assert.match(tree, /\{t\.chat \? <><span className="k">\{tr\('agents\.tree\.popKind'\)\}<\/span><span className="v">\{tr\('agents\.tree\.chatTag'\)\}<\/span>/, 'the hover card names the row type for direct chats');
  assert.match(tree, /<span className="k">\{tr\('agents\.tree\.popSession'\)\}<\/span><span className="v">\{name\}<\/span>/, 'the solo hover card adds the session name');
  assert.match(tree, /<span className="k">\{tr\('agents\.tree\.popLastActive'\)\}<\/span><span className="v">\{when \|\| tr\('agents\.tree\.noActivity'\)\}<\/span>/, 'the hover card keeps the last active time');
  for (const key of ['agents.tree.chatTag', 'agents.tree.popKind', 'agents.tree.popSession', 'agents.tree.popAgent']) assert.ok(dict.zh[key] && dict.en[key], `${key} exists in zh and en`);
  assert.equal(dict.zh['agents.tree.chatTag'], '对话'); assert.equal(dict.en['agents.tree.chatTag'], 'Chat');
  assert.equal(dict.zh['agents.tree.popSession'], '会话名'); assert.equal(dict.en['agents.tree.popSession'], 'Session name');
  assert.ok(bundle.includes('pl-tree-dot') && bundle.includes('agents.tree.popSession') && bundle.includes('agents.tree.chatTag'), 'the dot class, session-name copy and hover-card type copy are in the built bundle');
  const css = readFileSync(new URL('../../src/client/styles/tasks.css', import.meta.url), 'utf8');
  assert.match(css, /\.pl-tree-row \.pl-tree-dot\{color:var\(--pl-node-agent\)\}/, 'the solo dot uses the existing agent token');
  assert.ok(!css.includes('.pl-tree-chatwhen') && !css.includes('.pl-tree-chatmark'), 'the row time / 对话 mark CSS is gone');
});
