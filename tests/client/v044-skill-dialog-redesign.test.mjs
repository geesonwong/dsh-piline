/* v0.4.4 配置 Skill 弹框重设计守卫：
   左右双栏主轴——左栏「可选 Skill 池（搜索框 + 上传按钮同处栏头，单一勾选语义，彻底去除令人困惑的加号区）」，
   右栏「已选 Skill（引用 ∪ 专属混排，独立滚动零压扁）」。
   条目默认 1 行截断简介，点击正文动效展开完整简介、移开焦点自动收缩，勾选框与展开互不冲突。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const dlg = readClientFile('components/SkillConfigDialog.tsx');
const css = readClientFile('styles/agents-skills.css');
const prim = readClientFile('styles/primitives.css');

const ruleBody = (source, selector) => {
  const at = source.indexOf(`${selector}{`);
  return at < 0 ? '' : source.slice(at + selector.length + 1, source.indexOf('}', at));
};

test('v0.4.4 guard ①: 根因消除——搜索框归位候选池栏头、旧网格与 primitives 残留 margin-bottom 已清零', () => {
  assert.ok(!dlg.includes('pl-skill-cols'), 'old auto-fit grid container removed');
  assert.ok(!css.includes('.pl-skill-cols{'), 'old auto-fit grid CSS removed');
  assert.ok(!prim.includes('.pl-skill-col-head'), 'stale .pl-skill-col-head removed from primitives');
  const primCode = prim.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!primCode.includes('.pl-skill-search{'), 'stale .pl-skill-search rule removed from primitives');
  assert.match(dlg, /<div className="pl-skill-pool-bar">\s*<div className="pl-skill-searchbox">\s*<input className="pl-input pl-skill-search"/, 'searchbox is first child of pool bar');
  assert.match(ruleBody(css, '.pl-skill-pool-bar'), /display:flex;align-items:center;gap:var\(--pl-space-2\);flex:none/, 'pool bar is a single non-shrinking flex row');
  assert.match(ruleBody(css, '.pl-skill-searchbox'), /flex:1 1 auto;min-width:0;margin:0/, 'searchbox grows to fill bar with zero margin');
  assert.match(ruleBody(css, '.pl-skill-pick .pl-skill-search'), /width:100%;height:30px;margin:0/, 'search input fills box with zero margin');
});

test('v0.4.4 guard ②: 左右双栏防压扁结构 + 单一勾选语义（无加号/工作区混入）', () => {
  assert.match(dlg, /<div className="pl-modal-col pl-skill-modal">/, 'uses standard modal column shell');
  assert.match(dlg, /<section className="pl-skill-pane pool" aria-label=\{tr\('skills\.poolTitle'\)\}>/, 'left pane is candidate pool');
  assert.match(dlg, /<section className="pl-skill-pane selected" aria-label=\{tr\('skills\.selectedTitle'\)\}>/, 'right pane is selected skills');
  assert.match(ruleBody(css, '.pl-skill-pick'), /display:grid;grid-template-columns:minmax\(0,1\.35fr\) minmax\(0,1fr\);.*flex:1 1 0;min-height:0;.*overflow:hidden/, 'two-column grid owns remaining height with overflow hidden');
  assert.match(ruleBody(css, '.pl-skill-pane'), /display:flex;flex-direction:column;.*min-width:0;min-height:0;overflow:hidden/, 'each pane isolates its own scroll');
  assert.match(ruleBody(css, '.pl-skill-pick-list'), /flex:1 1 0;min-height:0;overflow-y:auto/, 'each list scrolls independently without squeezing siblings');
  assert.ok(!dlg.includes('extraPool') && !dlg.includes('adoptExtra') && !dlg.includes('＋'), 'no confusing workspace-plus items mixed into the candidate pool');
  assert.match(dlg, /for \(const name of refs\) rows\.push\(/, 'selected list includes referenced skills');
  assert.match(dlg, /for \(const s of owned\) rows\.push\(/, 'selected list includes owned skills');
});

test('v0.4.4 guard ③: 勾选框与点击展开分离；简介默认 1 行截断、点击展开动效、移开焦点收回', () => {
  assert.match(dlg, /<button type="button" role="checkbox" aria-checked=\{on\} aria-label=\{item\.name\} className="pl-skill-check"\s*onClick=\{e => \{ e\.stopPropagation\(\); toggleRef\(item\.name, !on\); \}\}>/, 'dedicated checkbox toggles selection without triggering expand');
  assert.match(dlg, /data-skill-exp=\{expKey\}[\s\S]{0,240}onClick=\{\(\) => setExpanded\(isOpen \? null : expKey\)\}/, 'clicking item body toggles expand');
  assert.match(dlg, /pickRef\.current\?\.querySelector\(`\[data-skill-exp="\$\{CSS\.escape\(expanded\)\}"\]`\)/, 'outside click/focus checks against the exact expanded item');
  assert.match(dlg, /document\.addEventListener\('mousedown', onDown\);[\s\S]{0,80}document\.addEventListener\('focusin', onFocus\);/, 'collapses on blur/focus-out and outside click');
  assert.match(ruleBody(css, '.pl-skill-desc-clip'), /max-height:calc\(var\(--pl-font-xs\) \* 1\.45 \+ 1px\);overflow:hidden;transition:max-height/, 'collapsed clip is 1 line with height transition');
  assert.match(ruleBody(css, '.pl-skill-desc-full'), /-webkit-line-clamp:1/, 'collapsed text clamps to 1 line');
  assert.match(css, /\.pl-skill-item\.open \.pl-skill-desc-clip\{max-height:420px\}/, 'open state expands clip smoothly');
  assert.match(css, /\.pl-skill-item\.open \.pl-skill-desc-full\{display:block;-webkit-line-clamp:unset/, 'open state removes clamp');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{\.pl-skill-desc-clip\{transition:none\}\}/, 'honours reduced-motion');
});

test('v0.4.4 guard ④: 上传与搜索同行；已选区引用可移除、专属可编辑/取消归属/删除', () => {
  assert.match(dlg, /<button type="button" className="pl-button" disabled=\{busy\} onClick=\{\(\) => dirRef\.current\?\.click\(\)\}>\{tr\('skills\.upload'\)\}<\/button>/, 'upload button in pool bar');
  assert.match(dlg, /onClick=\{\(\) => openEditor\(row\.name\)\}>\{tr\('common\.edit'\)\}/, 'owned edit preserved');
  assert.match(dlg, /onClick=\{\(\) => disownOwned\(row\.name\)\}>\{tr\('skills\.disown'\)\}/, 'owned disown preserved');
  assert.match(dlg, /onClick=\{\(\) => removeOwned\(row\.name\)\}/, 'owned delete confirm preserved');
  assert.match(dlg, /onClick=\{\(\) => toggleRef\(row\.name, false\)\}>×<\/button>/, 'referenced remove preserved');
});

test('v0.4.4 guard ⑤: i18n 成对齐全、无 Cycle/技能混入；M9 搜索高亮与 Esc 清空保留', () => {
  const keys = ['skills.selectedTitle', 'skills.poolTitle', 'skills.emptySelected', 'skills.removeRef', 'skills.tagOwn', 'common.clear'];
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
  assert.match(dlg, /pl-fk-hl/, 'match highlight preserved');
  assert.match(dlg, /if \(e\.key === 'Escape'\) \{ setSkillQuery\(''\); \}/, 'Esc clears query');
});
