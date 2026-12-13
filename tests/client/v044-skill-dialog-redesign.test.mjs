/* v0.4.4 配置 Skill 弹框重设计守卫：以「已选 / 候选」为主轴。
   根因：旧结构把搜索框作为 .pl-skill-cols 自适应网格的第一个子元素 → 被塞成一列（搜索框错位）。
   每条断言配契约级判据，注入违规即可抓红。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const dlg = readClientFile('components/SkillConfigDialog.tsx');
const css = readClientFile('styles/agents-skills.css');
const prim = readClientFile('styles/primitives.css');

/* 取单条 CSS 规则体：从「选择器{」起到第一个「}」止，避免 [^}]* 跨规则误配。 */
const ruleBody = (source, selector) => {
  const at = source.indexOf(`${selector}{`);
  return at < 0 ? '' : source.slice(at + selector.length + 1, source.indexOf('}', at));
};
/* 取 JSX 里某个 opening 标签起、到其闭合的源码片段（按出现顺序截取）。 */
const between = (source, from, to) => {
  const a = source.indexOf(from);
  if (a < 0) return '';
  const b = source.indexOf(to, a + from.length);
  return b < 0 ? '' : source.slice(a, b);
};

test('v0.4.4 guard ①: 根因消除——搜索框不再是自适应网格的子元素，且旧网格容器已删', () => {
  assert.ok(!dlg.includes('pl-skill-cols'), 'old auto-fit grid container must be gone from the dialog');
  assert.ok(!css.includes('.pl-skill-cols{'), 'old auto-fit grid rule must be gone from CSS');
  assert.ok(!prim.includes('.pl-skill-col-head'), 'no stale reference to the removed column-head class');
  const searchAt = dlg.indexOf('className="pl-input pl-skill-search"');
  assert.ok(searchAt > 0, 'search input still exists');
  assert.match(dlg, /<div className="pl-skill-searchbox">\s*<input className="pl-input pl-skill-search"/, 'search input lives inside .pl-skill-searchbox');
  assert.match(dlg, /<div className="pl-skill-pool-bar">\s*<div className="pl-skill-searchbox">/, 'searchbox is the first child of the pool bar');
  assert.match(ruleBody(css, '.pl-skill-searchbox'), /flex:1 1 auto;min-width:0/, 'searchbox grows to fill the pool bar');
  assert.match(ruleBody(css, '.pl-skill-pool-bar .pl-skill-search'), /width:100%;height:30px/, 'search input fills its box');
  assert.match(ruleBody(css, '.pl-skill-pool-bar'), /display:flex;align-items:center;gap:var\(--pl-space-2\);flex:none/, 'pool bar is a single non-shrinking flex row');
});

test('v0.4.4 guard ②: 两个列表——已选（引用+专属混排）在上，候选池占满剩余高度', () => {
  assert.match(dlg, /<section className="pl-skill-pick-sec" aria-label=\{tr\('skills\.selectedTitle'\)\}>/, 'selected section comes first');
  assert.match(dlg, /<section className="pl-skill-pick-sec pool" aria-label=\{tr\('skills\.poolTitle'\)\}>/, 'pool section follows');
  assert.ok(dlg.indexOf("pl-skill-pick-sec\" aria-label={tr('skills.selectedTitle')") < dlg.indexOf('pl-skill-pick-sec pool'), 'selected list is rendered above the pool');
  assert.match(dlg, /for \(const name of refs\) rows\.push\(\{ name, description: baseByName\.get\(name\)\?\.description \|\| '', kind: 'ref' \}\);/, 'selected rows include referenced skills');
  assert.match(dlg, /for \(const s of owned\) rows\.push\(\{ name: s\.name, description: descOf\(s\.name, s\.files\), kind: 'own' \}\);/, 'selected rows include owned skills');
  assert.match(dlg, /return rows\.sort\(byName\);/, 'selected rows are merged into one name-sorted list');
  assert.match(ruleBody(css, '.pl-skill-pick'), /display:flex;flex-direction:column/, 'picker is a vertical flex column');
  assert.match(ruleBody(css, '.pl-skill-pick-sec.pool'), /flex:1 1 auto/, 'pool takes the remaining height');
  assert.match(ruleBody(css, '.pl-skill-pick-sec:not(.pool) .pl-skill-pick-list'), /max-height:168px;flex:none/, 'selected list is capped so the pool keeps the room');
});

test('v0.4.4 guard ③: 条目简介默认一行截断，点击展开、移开焦点收回', () => {
  const selected = between(dlg, "className=\"pl-skill-pick-list\" role=\"list\">", '/* ── 候选池');
  assert.match(selected, /className=\{'pl-skill-item sel' \+ \(isOpen \? ' open' : ''\)\}/, 'selected item toggles an open class');
  assert.match(selected, /onClick=\{\(\) => setExpanded\(isOpen \? null : 'sel:' \+ row\.name\)\}/, 'clicking a selected item toggles expansion');
  const pool = between(dlg, 'className="pl-skill-pick-list" role="list" ref={listRef}', '{!poolRows.length && !extraPool.length');
  assert.match(pool, /className=\{'pl-skill-item' \+ \(on \? ' on' : ''\) \+ \(isOpen \? ' open' : ''\)\}/, 'pool item carries selection + open state');
  assert.match(pool, /onClick=\{\(\) => \{ toggleRef\(item\.name, !on\); setExpanded\(null\); \}\}/, 'clicking a pool row toggles selection');
  assert.match(pool, /className="pl-skill-more"[\s\S]{0,260}onClick=\{e => \{ e\.stopPropagation\(\); setExpanded\(isOpen \? null : key\); \}\}/, 'the chevron expands without toggling selection');
  /* 失焦 / 点别处收回：监听在 list 容器之外。 */
  assert.match(dlg, /if \(listRef\.current && !listRef\.current\.contains\(\(e\.target as Node\) \|\| null\)\) setExpanded\(null\);/, 'pointer-down outside the list collapses the row');
  assert.match(dlg, /document\.addEventListener\('mousedown', onDoc\); document\.addEventListener\('focusin', onBlur\);/, 'both pointer and focus are observed');
  assert.match(ruleBody(css, '.pl-skill-desc-clip'), /max-height:calc\(var\(--pl-font-xs\) \* 1\.45 \+ 1px\);overflow:hidden;transition:max-height/, 'collapsed clip is exactly one line and animates');
  assert.match(ruleBody(css, '.pl-skill-desc-full'), /-webkit-line-clamp:1/, 'collapsed description clamps to one line');
  assert.match(css, /\.pl-skill-item\.open \.pl-skill-desc-clip\{max-height:/, 'open state relaxes the clip');
  assert.match(css, /\.pl-skill-item\.open \.pl-skill-desc-full\{-webkit-line-clamp:8/, 'open state shows up to 8 lines');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{\.pl-skill-desc-clip/, 'expansion honours reduced-motion');
});

test('v0.4.4 guard ④: 上传按钮与搜索框同处池头；专属条目的编辑/删除/取消归属保留', () => {
  const bar = between(dlg, '<div className="pl-skill-pool-bar">', '</div>\n            <div className="pl-skill-pick-list" role="list" ref={listRef}');
  assert.match(bar, /<button type="button" className="pl-button" disabled=\{busy\} onClick=\{\(\) => dirRef\.current\?\.click\(\)\}>\{tr\('skills\.upload'\)\}/, 'upload button sits in the pool bar');
  assert.match(bar, /webkitdirectory=""[\s\S]*onChange=\{onDirPick\}/, 'the hidden folder input lives in the bar too');
  assert.match(dlg, /onClick=\{\(\) => openEditor\(row\.name\)\}>\{tr\('common\.edit'\)\}/, 'owned rows can be edited');
  assert.match(dlg, /onClick=\{\(\) => disownOwned\(row\.name\)\}>\{tr\('skills\.disown'\)\}/, 'owned rows can be disowned');
  assert.match(dlg, /onClick=\{\(\) => removeOwned\(row\.name\)\}/, 'owned rows can be deleted with the two-step confirm');
  assert.match(dlg, /onClick=\{\(\) => toggleRef\(row\.name, false\)\}>\×<\/button>/, 'referenced rows can be removed from the selected list');
  assert.match(ruleBody(css, '.pl-skill-item-acts'), /opacity:0;transition:opacity/, 'row actions stay quiet until hover/focus/open');
  assert.match(css, /\.pl-skill-item:hover \.pl-skill-item-acts,\.pl-skill-item:focus-within \.pl-skill-item-acts,\.pl-skill-item\.open \.pl-skill-item-acts\{opacity:1\}/, 'row actions reveal on hover, focus or open');
});

test('v0.4.4 guard ⑤: 新增文案中英成对、无 Cycle/技能混入；M9 的搜索高亮与 Esc 清空仍在', () => {
  const keys = ['skills.selectedTitle', 'skills.selectedHint', 'skills.poolTitle', 'skills.emptySelected', 'skills.removeRef', 'skills.expand', 'skills.collapse', 'skills.tagWsAvailable', 'common.clear'];
  for (const k of keys) {
    assert.ok(dict.zh[k], `zh missing ${k}`);
    assert.ok(dict.en[k], `en missing ${k}`);
  }
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length, 'zh totals match');
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length, 'en totals match');
  for (const [k, v] of Object.entries(dict.zh)) {
    assert.ok(!/Cycle/.test(String(v)), `zh value of ${k} must not contain Cycle`);
    assert.ok(!/技能/.test(String(v)), `zh value of ${k} must use Skill, not 技能`);
  }
  assert.match(dlg, /pl-fk-hl/, 'match highlight mark is kept');
  assert.match(dlg, /if \(e\.key === 'Escape'\) \{ setSkillQuery\(''\); \}/, 'Esc still clears the query');
  assert.match(prim, /\.pl-fk-hl\{background:color-mix/, 'highlight uses a token-based background');
});
