/* v0.4.4.2 配置 Skill 弹框与全仓按钮宽度守卫：
   1. 左右双栏（左：项目目录 + 系统可选 Skill 池，纯满宽搜索框；右：已选 Skill，专属置顶）。
   2. 「上传 Skill」按钮位于底部左下角（.pl-modal-actions 左侧），与搜索解耦。
   3. 高对比度 SVG 勾选框：显式高特异性规则压过 .pl-overlay-host button{color:inherit}，Light 深青底纯白勾 / Dark 浅青底炭黑勾。
   4. 全仓按钮自适应红线：禁止把文字按钮（含 tr()）套进定宽 pl-icon-btn/pl-iconbtn，.pl-button/.pl-mini 统一 nowrap + 自适应宽。
   5. 点击正文动效展开、移开焦点自然收缩，勾选框与展开互不冲突。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readClientFile } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
const dlg = readClientFile('components/SkillConfigDialog.tsx');
const css = readClientFile('styles/agents-skills.css');
const prim = readClientFile('styles/primitives.css');

const ruleBody = (source, selector) => {
  const re = new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\{([^}]*)\\}`);
  const m = source.match(re);
  return m ? m[1] : '';
};

function walkTsx(dir) {
  let out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walkTsx(p));
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

test('v0.4.4 guard ①: 搜索框独立满宽、上传移至底部左下角、旧网格与 primitives 残留已删', () => {
  assert.ok(!dlg.includes('pl-skill-cols'), 'old auto-fit grid container removed');
  assert.ok(!css.includes('.pl-skill-cols{'), 'old auto-fit grid CSS removed');
  assert.ok(!prim.includes('.pl-skill-col-head'), 'stale .pl-skill-col-head removed');
  const primCode = prim.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!primCode.includes('.pl-skill-search{'), 'stale .pl-skill-search margin-bottom removed');
  assert.match(ruleBody(css, '.pl-skill-searchbox'), /flex:none;min-width:0;width:100%;margin:0/, 'searchbox spans full pane width');
  assert.match(ruleBody(css, '.pl-skill-pick .pl-skill-search'), /width:100%;height:30px;margin:0/, 'search input fills box with zero margin');
  /* 上传按钮必须在底部 .pl-modal-actions 左侧（spacer 之前），不在左栏搜索行里。 */
  const actionsIdx = dlg.lastIndexOf('<div className="pl-modal-actions">');
  const actionsBlock = dlg.slice(actionsIdx);
  assert.match(actionsBlock, /onClick=\{\(\) => dirRef\.current\?\.click\(\)\}>\{tr\('skills\.upload'\)\}<\/button>[\s\S]*<span className="pl-spacer" \/>[\s\S]*tr\('common\.cancel'\)[\s\S]*tr\('common\.confirm'\)/, 'upload sits at bottom-left before spacer');
});

test('v0.4.4 guard ②: 左右双栏防压扁 + 项目目录 Skill 纳入左栏候选池（单一勾选框，无加号）+ 右栏专属置顶', () => {
  assert.match(dlg, /<div className="pl-modal-col pl-skill-modal">/, 'uses standard modal column shell');
  assert.match(dlg, /<section className="pl-skill-pane pool" aria-label=\{tr\('skills\.poolTitle'\)\}>/, 'left pane is candidate pool');
  assert.match(dlg, /<section className="pl-skill-pane selected" aria-label=\{tr\('skills\.selectedTitle'\)\}>/, 'right pane is selected skills');
  assert.match(ruleBody(css, '.pl-skill-pick'), /display:grid;grid-template-columns:minmax\(0,1\.35fr\) minmax\(0,1fr\);.*flex:1 1 0;min-height:0;.*overflow:hidden/, 'two-column grid owns height');
  assert.match(ruleBody(css, '.pl-skill-pick-list'), /flex:1 1 0;min-height:0;overflow-y:auto/, 'each list scrolls independently');
  /* 工作区项目目录 Skill 纳入左栏池，并置顶于系统 Skill 之前，且过滤掉本主人已拥有的专属 Skill 避免重复。 */
  assert.match(dlg, /PROJECT_SOURCES = new Set\(\['project-agents', 'project-dsh'/, 'recognises project skill sources');
  assert.match(dlg, /if \(workspace\) \{\s*for \(const i of wsSkills \|\| \[\]\)/, 'falls back to workspace scanned skills');
  assert.match(dlg, /\(a\.origin === 'project' \? 0 : 1\) - \(b\.origin === 'project' \? 0 : 1\)/, 'project skills sort above system skills in pool');
  assert.match(dlg, /poolSkills\.filter\(i => !ownedNameSet\.has\(i\.name\)/, 'pool hides already-owned skills to prevent duplicates');
  assert.ok(!dlg.includes('extraPool') && !dlg.includes('＋'), 'single checkbox model, no confusing plus glyphs');
  /* 右栏专属 Skill 置顶。 */
  assert.match(dlg, /return rows\.sort\(\(a, b\) => \(a\.kind === 'own' \? 0 : 1\) - \(b\.kind === 'own' \? 0 : 1\) \|\| byName\(a, b\)\);/, 'owned skills pinned at top of selected list');
});

test('v0.4.4 guard ③: 高对比度 SVG 勾选框（Light 白勾 / Dark 炭黑勾，压过 overlay button 继承色）+ 点击展开/失焦收回', () => {
  assert.match(dlg, /const CheckSvg = \(\) => \(/, 'uses crisp SVG checkmark');
  assert.match(css, /\[data-pl-theme="light"\] \.pl-skill-item\.on \.pl-skill-check\{[^}]*color:#fff\}/, 'light theme checked mark is pure white');
  assert.match(css, /\[data-pl-theme="dark"\] \.pl-skill-item\.on \.pl-skill-check\{[^}]*color:var\(--dsw-alias-bg-base\)\}/, 'dark theme checked mark is dark charcoal');
  assert.match(dlg, /<button type="button" role="checkbox" aria-checked=\{on\} aria-label=\{item\.name\} className="pl-skill-check"\s*onClick=\{e => \{ e\.stopPropagation\(\); toggleRef\(item\.name, !on\); \}\}>/, 'dedicated checkbox does not trigger expand');
  assert.match(dlg, /data-skill-exp=\{expKey\}[\s\S]{0,240}onClick=\{\(\) => setExpanded\(isOpen \? null : expKey\)\}/, 'clicking item body toggles expand');
  assert.match(dlg, /pickRef\.current\?\.querySelector\(`\[data-skill-exp="\$\{CSS\.escape\(expanded\)\}"\]`\)/, 'collapses when clicking/focusing outside expanded row');
  assert.match(dlg, /document\.addEventListener\('mousedown', onDown\);[\s\S]{0,80}document\.addEventListener\('focusin', onFocus\);/, 'listens for pointer and focus-out');
  assert.match(ruleBody(css, '.pl-skill-desc-clip'), /max-height:calc\(var\(--pl-font-xs\) \* 1\.45 \+ 1px\);overflow:hidden;transition:max-height/, '1-line collapsed clip with transition');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{\.pl-skill-desc-clip\{transition:none\}\}/, 'honours reduced-motion');
});

test('v0.4.4 guard ④: 全仓按钮自适应宽度红线——pl-icon-btn/pl-iconbtn 严禁包裹文字，pl-button/pl-mini 统一 nowrap 自适应', () => {
  /* 全仓扫描：所有使用定宽图标类 pl-icon-btn / pl-iconbtn 的 <button> 都不允许内含 tr(...) 文字。 */
  const offenders = [];
  for (const file of walkTsx(join(here, 'src/client'))) {
    const src = readFileSync(file, 'utf8');
    for (let idx = src.indexOf('<button'); idx >= 0; idx = src.indexOf('<button', idx + 7)) {
      /* 跳过花括号表达式（含 => 箭头）定位真正的开标签闭合 > */
      let i = idx + 7, depth = 0, quote = '';
      while (i < src.length) {
        const ch = src[i];
        if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; }
        else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
        else if (ch === '{') depth++;
        else if (ch === '}') depth = Math.max(0, depth - 1);
        else if (ch === '>' && depth === 0) break;
        i++;
      }
      const openTag = src.slice(idx, i + 1);
      if (!/\bpl-icon-?btn\b/.test(openTag)) continue;
      const closeIdx = src.indexOf('</button>', i + 1);
      if (closeIdx < 0) continue;
      const inner = src.slice(i + 1, closeIdx).trim();
      if (/tr\s*\(/.test(inner)) offenders.push(`${file}: ${inner.slice(0, 80)}`);
    }
  }
  assert.deepEqual(offenders, [], 'fixed-width icon button classes must never wrap translated text labels');
  /* 专属操作改用自适应宽度的 .pl-mini。 */
  assert.match(dlg, /<div className="pl-skill-own-acts"[\s\S]*className="pl-mini" disabled=\{busy\} onClick=\{\(\) => openEditor\(row\.name\)\}>\{tr\('common\.edit'\)\}[\s\S]*className="pl-mini" disabled=\{busy\} onClick=\{\(\) => disownOwned\(row\.name\)\}>\{tr\('skills\.disown'\)\}[\s\S]*className="pl-mini danger"/, 'owned actions use adaptive .pl-mini buttons');
  /* 全局 .pl-button 与 .pl-mini 必须 nowrap 且不设固定像素宽。 */
  const btnRule = ruleBody(prim, '.pl-button');
  const miniRule = ruleBody(prim, '.pl-mini');
  assert.match(btnRule, /white-space:nowrap/, '.pl-button prevents multi-line overflow');
  assert.doesNotMatch(btnRule, /(?:^|;)width:\d+px/, '.pl-button has no fixed pixel width');
  assert.match(miniRule, /white-space:nowrap/, '.pl-mini prevents multi-line overflow');
  assert.match(miniRule, /width:auto/, '.pl-mini adapts width to label length');
});

test('v0.4.4 guard ⑤: i18n 成对齐全（含 skills.tagProject）、无 Cycle/技能混入；M9 搜索高亮与 Esc 清空保留', () => {
  const keys = ['skills.selectedTitle', 'skills.poolTitle', 'skills.emptySelected', 'skills.removeRef', 'skills.tagOwn', 'skills.tagProject', 'common.clear'];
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
