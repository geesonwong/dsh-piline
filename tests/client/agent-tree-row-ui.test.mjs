/* 2026-12-15 Agent 树行结构定稿守卫（Geeson 三条修正）：
   ① 统一行结构：符号槽（L1 三角符 / solo 实心圆点 / L2 空槽）→ 头像 16 → 会话名（单行省略）→ 右对齐状态 SVG；
      行内不再有「对话」文字、相对时间、已归档文字徽标；角色 / 实例等只在悬停卡片。
   ② 状态图标用 StatusIcon + statusTone：planned 灰色空心、running 品牌色、idle 橙、closed 绿色对勾、failed 红色叉；
      文字词仍来自 SESSION_STATUS_LABEL（经 label 传入 title / aria-label 与悬停卡片），closed / failed 分列。
   ③ 行高固定 24px，hover 操作按钮绝对定位叠加在状态图标之上（opacity / visibility 显隐，不切 display），
      hover / focus-within / focus-visible 不改任何几何（无高度 / padding / display / 字号变化）。
   纯源码 + lib/shared/status.js 断言；注入任一违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readClientFile, usesI18nKey } from '../fixtures/client-source.mjs';
import { SESSION_STATUSES, SESSION_STATUS_LABEL, STATUS_TONE, statusTone } from '../../lib/shared/status.js';
import { matchesTreeState } from '../../lib/client/features/agents/treeFilter.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const tree = readClientFile('features/agents/AgentTree.tsx');
const icons = readClientFile('components/Icons.tsx');
const css = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const primitives = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');
const bundle = readFileSync(`${here}lib/client.js`, 'utf8');

test('row structure ①: symbol slot (L1 fold triangle / solo 6px dot / L2 empty), avatar 16, name ellipsis with title, status SVG at right', () => {
  /* 符号槽是固定 16px 的 .pl-tree-sym；solo 行用实心圆点，L1 有子节点用可点折叠三角符，L1 无子节点保留同款三角符但淡化不可点，L2 留空槽对齐。 */
  assert.match(tree, /<span className="pl-tree-sym">\{t\.chat \? <DotIcon size=\{6\} className="pl-tree-dot" \/> : kids\.length \?/,
    'the fixed symbol slot renders a solo dot for direct chats, otherwise the fold button when there are children');
  assert.match(tree, /<button type="button" className="pl-tree-fold" aria-expanded=\{open\} aria-label=\{tr\(open \? 'agents\.tree\.collapse' : 'agents\.tree\.expand'\)\} onClick=\{e => \{ e\.stopPropagation\(\); toggle\(t\.key\); \}\} onKeyDown=\{e => e\.stopPropagation\(\)\}><FoldIcon open=\{open\} size=\{13\} \/><\/button>/,
    'the L1 fold triangle is a real button that stops row click propagation and toggles the subtree');
  assert.match(tree, /: isRoot \? <span className="pl-tree-fold leaf" aria-hidden="true"><FoldIcon size=\{13\} \/><\/span> : null\}<\/span>/,
    'an L1 root without children keeps the same triangle dimmed and non-interactive; L2 leaf rows render an empty placeholder slot');
  assert.ok(!tree.includes('pl-tree-fold ph'), 'the old hidden placeholder class is gone');
  assert.match(tree, /<Avatar agent=\{\{ name, avatarSeed: t\.avatarSeed \|\| t\.name \|\| t\.sessionId \|\| t\.key, avatarColor: t\.avatarColor \}\} size=\{16\} \/>/,
    'avatar stays 16px and uses the Agent seed / color');
  assert.match(tree, /<span className="n" title=\{name\}>\{name\}<\/span>/, 'the session name carries its full name in title for ellipsis');
  assert.match(tree, /\{sess\?\.sessionName \? <span className="pl-tree-sessn" title=\{sess\.sessionName\}>\{sess\.sessionName\}<\/span> : null\}/,
    'the compact session name (e.g. L1 auditor) stays as a muted inline span');
  assert.match(tree, /<span className="s" title=\{stateWord\}><StatusIcon status=\{state\} size=\{14\} label=\{stateWord\} \/><\/span>/,
    'the row tail is a StatusIcon (colored SVG) carrying the session status word via label');
  assert.match(tree, /const state = treeStateOf\(t\), stateWord = tr\(TREE_STATE_LABEL\[state\]\);/,
    'status word comes from the SESSION_STATUS_LABEL wordbook (TREE_STATE_LABEL)');
  /* 行内不再有文字徽标 / 相对时间 / 文字状态。 */
  for (const gone of ['pl-tree-chatmark', 'pl-tree-chatwhen', 'pl-tree-archmark', 'pl-tree-chatwhen', 'className="s">{tr']) {
    assert.ok(!tree.includes(gone), `row must not render ${gone}`);
  }
  assert.ok(!/pl-badge/.test(tree), 'no .pl-badge text marker is rendered in the tree source');
  assert.ok(!/<span className="pl-badge/.test(tree), 'the 对话 text mark is not in the row');
  assert.ok(!css.includes('pl-tree-chatmark') && !css.includes('pl-tree-chatwhen') && !css.includes('pl-tree-archmark'),
    'the old row badge / inline-time CSS is deleted');
});

test('row structure ②: hover archive button is absolutely overlaid at right:0/top:0/bottom:0, hidden via opacity/visibility, never display-toggled', () => {
  assert.match(css, /\.pl-tree-row \.pl-tree-arch\{position:absolute;right:0;top:0;bottom:0;width:24px;display:grid;place-items:center;padding:0;border:0;border-radius:4px;background:var\(--dsw-alias-bg-layer-2\);color:var\(--dsw-alias-label-secondary\);cursor:pointer;opacity:0;visibility:hidden;pointer-events:none;z-index:1\}/,
    'archive button is an absolute overlay with a solid token background covering the status icon, hidden by opacity/visibility');
  assert.ok(!/\.pl-tree-arch\{[^}]*display:none/.test(css), 'archive button never toggles display (no flex-flow insertion / width change)');
  assert.match(css, /\.pl-tree-row:hover \.pl-tree-arch,\.pl-tree-row:focus-within \.pl-tree-arch,\.pl-tree-row \.pl-tree-arch:focus-visible\{opacity:1;visibility:visible;pointer-events:auto\}/,
    'row hover / focus-within and button focus-visible reveal the overlay without changing layout');
  assert.match(tree, /\{canArchive \? <button type="button" className="pl-tree-arch" disabled=\{pendingId === String\(t\.sessionRowId\)\}/,
    'the same conditional archive button is kept and disabled while pending');
  assert.match(tree, /onClick=\{e => \{ e\.stopPropagation\(\); void toggleArchived\(t\); \}\} onKeyDown=\{e => e\.stopPropagation\(\)\}>\{archived \? <UnarchiveIcon \/> : <ArchiveIcon \/>\}<\/button> : null\}/,
    'the archive button stops propagation and keeps the existing toggleArchived wiring');
});

test('row structure ③: fixed 24px single-line row; hover rules never change height / padding / display / font-size; popover stays absolute', () => {
  assert.match(css, /\.pl-tree-row\{position:relative;display:flex;align-items:center;gap:var\(--pl-space-2\);height:24px;line-height:24px;padding:0;min-width:0;box-sizing:border-box;white-space:nowrap;overflow:visible\}/,
    'the row has a fixed 24px height with no vertical padding and single-line nowrap; overflow stays visible so the absolute popover is not clipped');
  assert.match(css, /\.pl-tree-row\[role=button\]\{cursor:pointer;border-radius:7px;padding:0 6px\}/, 'only horizontal row padding remains (vertical geometry is fixed)');
  assert.match(css, /\.pl-tree-row \.pl-tree-sym\{flex:none;width:16px;height:16px;display:grid;place-items:center;overflow:hidden\}/, 'the symbol slot is a fixed 16px flex:none box');
  assert.match(css, /\.pl-tree-row \.n\{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:inherit\}/, 'the name takes remaining width, truncates on one line, and inherits the fixed line height');
  assert.match(css, /\.pl-tree-row \.pl-tree-sessn\{flex:0 1 auto;min-width:0;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var\(--pl-font-micro\);color:var\(--dsw-alias-label-secondary\);line-height:inherit\}/, 'the session name is compact, shrinkable and single-line');
  assert.match(css, /\.pl-tree-row \.s\{flex:none;margin-left:auto;display:inline-flex;align-items:center;line-height:0\}/, 'the status slot is flex:none and right-aligned with margin-left:auto');
  assert.match(css, /\.pl-tree-row \.pl-tree-fold\.leaf\{opacity:\.35;cursor:default;pointer-events:none\}/, 'the childless L1 triangle is visibly dimmed and not clickable');
  assert.match(tree, /return \(<div className="pl-tree-item" key=\{t\.key\}>\n\s+<div className=\{'pl-tree-row' \+ \(archived \? ' is-archived' : ''\)\}/,
    'each row is wrapped in a per-item layer so the absolute hover card is a sibling, not inside the row scroll box');
  assert.match(css, /\.pl-tree-item\{position:relative;min-width:0;display:block\}/, 'the item wrapper is the popover containing block (position:relative, block, zero extra height)');
  assert.match(tree, /\{pop === t\.key \? <span className="pl-tree-pop" role="tooltip">/, 'the hover card is rendered as the item sibling after the row');
  /* 所有行 hover / focus 规则只能改颜色、背景、透明度、可见性、指针事件；不能改任何几何或 display。 */
  const allCss = readdirSync(`${here}src/client/styles`).filter(n => n.endsWith('.css')).map(n => readFileSync(`${here}src/client/styles/${n}`, 'utf8')).join('\n');
  const rules = allCss.split('}').map(r => r.trim()).filter(Boolean);
  const hoverRules = rules.filter(r => /\.pl-tree-row(:hover|:focus-within)|\.pl-tree-row \.pl-tree-arch:focus-visible|\.pl-tree-row \.pl-tree-fold:hover|\.pl-tree-row\[role=button\]:hover/.test(r));
  assert.ok(hoverRules.length >= 2, 'sanity: found the tree hover rules');
  for (const rule of hoverRules) {
    const body = rule.slice(rule.indexOf('{') + 1);
    assert.ok(!/(?:^|;)\s*(height|min-height|max-height|padding|padding-left|padding-right|padding-top|padding-bottom|display|font-size|line-height|width|margin|gap)\s*:/.test(body),
      `hover/focus rule must not change geometry: ${rule.slice(0, 120)}`);
  }
  /* 悬停卡片仍是绝对定位浮层。 */
  assert.match(css, /\.pl-tree-pop\{position:absolute;left:20px;top:calc\(100% \+ 2px\);z-index:6;display:grid;/,
    'the hover card stays an absolute floating layer (no in-flow height change)');
  assert.match(css, /\.pl-tree-pop \.pl-tree-pop-archived\{grid-column:1 \/ -1;font-size:var\(--pl-font-micro\);font-weight:650;color:var\(--dsw-alias-label-secondary\)\}/,
    'the archived line spans the popover with token-only styling');
});

test('status icon ①: statusTone maps the five session states to distinct tone classes; closed green check vs failed red cross', () => {
  for (const s of SESSION_STATUSES) assert.equal(statusTone(s), s, `statusTone(${s}) keeps a session tone class`);
  assert.equal(new Set([...SESSION_STATUSES].map(s => statusTone(s))).size, 5, 'every session state has its own tone class');
  assert.ok(STATUS_TONE.planned === 'planned' && STATUS_TONE.idle === 'idle' && STATUS_TONE.closed === 'closed' && STATUS_TONE.failed === 'failed',
    'STATUS_TONE carries only added session mappings (enum untouched)');
  assert.match(icons, /planned: 'planned', idle: 'idle', closed: 'closed', failed: 'failed',/, 'StatusIcon tone map knows all session statuses');
  assert.match(icons, /planned: <>\{RING\}<\/>/, 'planned is a hollow neutral ring');
  assert.match(icons, /idle: <>\{RING\}<circle className="dot" cx="12" cy="12" r="2\.6" \/><\/>/, 'idle is a ring with a small dot');
  assert.match(icons, /closed: <>\{RING\}<path className="check" d="M7\.6 12\.4l3\.1 3\.2 6\.1-7\.1" \/><\/>/, 'closed renders a check mark');
  assert.match(icons, /failed: <>\{RING\}<path className="cross" d="M8\.7 8\.7l6\.6 6\.6M15\.3 8\.7l-6\.6 6\.6" \/><\/>/, 'failed renders a distinct cross');
  assert.match(icons, /export function StatusIcon\(\{ status, size = 16, label \}: \{ status\?: any; size\?: number; label\?: string \}\)/,
    'StatusIcon accepts an explicit session-word label for title / aria-label');
  assert.match(icons, /const key = String\(status \?\? ''\), text = label \|\| statusText\(key\)/, 'StatusIcon prefers the passed session label over node/task words');
  /* CSS 颜色全部走令牌，且 closed 与 failed 明显不同。 */
  assert.match(primitives, /\.pl-st\.planned\{color:var\(--dsw-alias-label-secondary\)\}/, 'planned uses the neutral label token');
  assert.match(primitives, /\.pl-st\.idle\{color:var\(--dsw-alias-state-warn-primary\)\}/, 'idle uses the orange warn token');
  assert.match(primitives, /\.pl-st\.closed\{color:var\(--dsw-alias-state-success-primary\)\}/, 'closed uses the green success token');
  assert.match(primitives, /\.pl-st\.failed\{color:var\(--dsw-alias-state-error-primary\)\}/, 'failed uses the red error token');
  assert.match(primitives, /\.pl-st\.closed \.check\{[^}]*stroke:currentColor/, 'closed check takes the current tone color');
  assert.match(primitives, /\.pl-st\.failed \.cross\{[^}]*stroke:currentColor/, 'failed cross takes the current tone color');
  /* 失败行仍是 failed（不能因为「已完成」筛选含 failed 就画成绿色对勾）。 */
  assert.match(tree, /const treeStateOf = \(t: any\) => \(\(SESSION_STATUSES as readonly string\[\]\)\.includes\(t\.state\) \? t\.state : \(t\.status === 'running' \? 'running' : 'idle'\)\);/,
    'treeStateOf preserves failed as failed (never folds it into closed)');
  assert.equal(matchesTreeState('failed', 'closed'), true, 'the Completed filter still includes failed');
  assert.notEqual(statusTone('closed'), statusTone('failed'));
  for (const rule of primitives.split('}').filter(r => /\.pl-st\.(planned|idle|closed|failed)/.test(r))) {
    assert.ok(!/#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl)a?\(/.test(rule), `status tone rule uses tokens only: ${rule.slice(0, 100)}`);
  }
});

test('hover card ①: keeps role / instance / task / node / last active, adds status word + solo session name + archived line', () => {
  assert.match(tree, /<span className="k">\{tr\('agents\.tree\.popSession'\)\}<\/span><span className="v">\{name\}<\/span>/, 'solo popover adds 会话名');
  assert.match(tree, /<span className="k">\{tr\('agents\.tree\.f\.status'\)\}<\/span><span className="v">\{stateWord\}<\/span>/, 'popover shows the session status word from the enum');
  assert.match(tree, /<span className="k">\{tr\('agents\.tree\.popLastActive'\)\}<\/span><span className="v">\{when \|\| tr\('agents\.tree\.noActivity'\)\}<\/span>/, 'popover keeps 最后活跃时间 (the only place for solo relative time)');
  assert.match(tree, /\{archived \? <span className="pl-tree-pop-archived">\{tr\('agents\.tree\.archivedBadge'\)\}<\/span> : null\}/, 'archived rows show 已归档 as a popover line');
  for (const k of ['agents.tree.popRole', 'agents.tree.popInstance', 'agents.tree.popTask', 'agents.tree.popNode']) assert.ok(usesI18nKey(tree, k), `popover still uses ${k}`);
  assert.match(tree, /onPointerEnter=\{\(\) => \{ clearTimeout\(popTimer\.current\); popTimer\.current = setTimeout\(\(\) => setPop\(t\.key\), 400\); \}\}/, 'the 400ms hover delay is kept');
});

test('i18n ①: totals synced; new popSession key is paired; chatTag stays referenced in the hover card so it is not deleted', () => {
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh, 'zh totals synced');
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en, 'en totals synced');
  assert.equal(dict.meta.totals.zh, 1033); assert.equal(dict.meta.totals.en, 1033);
  assert.equal(dict.zh['agents.tree.popSession'], '会话名');
  assert.equal(dict.en['agents.tree.popSession'], 'Session name');
  assert.ok(usesI18nKey(tree, 'agents.tree.chatTag'), 'chatTag is still used (hover-card 类型) so it stays in the dictionary');
  assert.ok(usesI18nKey(tree, 'agents.tree.archivedBadge'), 'archivedBadge is reused for the popover archived line');
  for (const key of ['agents.tree.popSession', 'agents.tree.chatTag', 'agents.tree.archivedBadge']) {
    assert.ok(dict.zh[key] && dict.en[key], `${key} exists in zh and en`);
  }
  const bundleText = bundle;
  for (const needle of ['pl-tree-sym', 'pl-tree-dot', 'pl-tree-fold leaf', 'pl-tree-pop-archived', 'agents.tree.popSession']) {
    assert.ok(bundleText.includes(needle), `built client bundle embeds ${needle}`);
  }
  for (const gone of ['pl-tree-chatmark', 'pl-tree-chatwhen', 'pl-tree-archmark']) assert.ok(!bundleText.includes(gone), `built bundle no longer embeds ${gone}`);
});
