// Guard: lib/client.js runs inside the DSH browser module loader, whose only
// `require` targets are host-provided packages (react). A relative require()
// left in the bundle cannot be resolved there and blanks the whole panel
// (2026-12-08 incident: '../shared/wf-coords.js'; esbuild renames the call to
// `require2`, so a literal "require('../" grep does NOT catch it). The check
// therefore EXECUTES the bundle the way the loader does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');

function loadLikeHost() {
  let def = null;
  const fakeWindow = { __ModuleLoader__: { load: d => { def = d; } } };
  new Function('window', src)(fakeWindow);
  assert.ok(def && typeof def.factory === 'function', 'module-loader registration present');
  const asked = [];
  /* Minimal stand-in for the host-provided react: the factory only needs
     callable hooks plus a Component class at module-evaluation time. Any
     require() beyond 'react' throws, which is exactly what the browser
     module loader would hit for a stray relative path. */
  class FakeComponent {}
  const fakeReact = new Proxy({ Component: FakeComponent, PureComponent: FakeComponent }, { get: (t, k) => (k in t ? t[k] : () => null) });
  const api = def.factory(id => { asked.push(id); if (id === 'react') return fakeReact; throw new Error(`unresolvable require: ${id}`); });
  return { def, asked, api };
}

test('client bundle: executes with only host-provided modules (no relative require survives)', () => {
  const { def, asked, api } = loadLikeHost();
  assert.equal(def.id, 'dsh-piline');
  assert.deepEqual(asked, ['react']);
  assert.ok(api && typeof api === 'object', 'client factory returns its export');
});

test('client bundle: shared geometry helpers are inlined', () => {
  assert.ok(src.includes('wfNormalizeCoords'), 'wf-coords must be bundled into the client');
  const relative = [...src.matchAll(/require\d*\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)].map(m => m[1]);
  assert.deepEqual(relative, [], `relative require left in bundle: ${relative.join(', ')}`);
});

test('client bundle: 归属技能规则与统一弹框都进了产物（客户端不另抄一套校验）', () => {
  assert.ok(src.includes('skillFromUpload'), 'shared owned-skills upload builder must be bundled');
  assert.ok(src.includes('validateOwnedSkillRefs') || src.includes('validateOwnedSkills'), 'shared validators must be bundled');
  assert.ok(src.includes('SkillConfigDialog'), 'unified skill dialog must be in the bundle');
});

test('client bundle: 技能统计页（SS/WS）进了产物', () => {
  assert.ok(src.includes('SkillsPage'), 'read-only skills stats page must be bundled');
  assert.ok(/['"]skills\.stats['"]/.test(src), 'skills.stats action must be wired');
  assert.ok(/['"]tasks['"][\s\S]{0,80}['"]workflows['"][\s\S]{0,80}['"]agents['"][\s\S]{0,80}['"]skills['"][\s\S]{0,80}['"]settings['"]/.test(src)
    && src.includes('nav.tabWorkflows') && src.includes('nav.tabAgents') && src.includes('nav.tabSkills'), 'skills tab must be present in both panels');
  assert.ok(src.includes('skills.statusMissing') && src.includes('skills.missingPath'), 'missing-entry i18n keys must be embedded');
  assert.ok(src.includes('resolveSkillsStats'), 'global skills page must route through the shared fallback resolver');
  assert.ok(src.includes('skills.workspaceRefsFallback'), 'fallback note i18n key must be embedded');
});

test('client bundle: 技能统计页重做（四来源筛选、左卡片网格、固定预览侧栏）都进了产物', () => {
  assert.ok(src.includes('pl-skill-grid') && src.includes('pl-skill-card'), 'left card-grid styles must be in the bundle');
  assert.ok(src.includes('pl-sk-preview'), 'preview sidebar style must be in the bundle');
  assert.ok(src.includes('skillMatchesSource') && src.includes('skillRefsExceptOwners') && src.includes('countSkillSources'),
    'shared source filter/owner-exclusion logic must be bundled');
  assert.ok(src.includes('skills.typeSystem') && src.includes('skills.typeWorkspace') && src.includes('skills.typeNode') && src.includes('skills.typeAgent'),
    'source filter i18n keys must be embedded');
  assert.ok(src.includes('skills.previewEmpty') && src.includes('skills.fromTitle') && src.includes('skills.filesTitle') && src.includes('skills.binariesNote'),
    'preview sidebar i18n keys must be embedded');
  assert.ok(src.includes('skills.shadowedByWorkspace') && src.includes('skills.shadowedBySystem'),
    'shadow notes i18n keys must be embedded');
  assert.ok(src.includes('skills.fromOwner') && src.includes('skills.fromMore'), 'plain-text owner summary keys must be embedded');
  assert.ok(src.includes('skills.previewTitle'), 'preview pane title key must be embedded');
  assert.ok(src.includes('skills.searchPlaceholder')
    && /"skills\.searchPlaceholder":\s*"搜索 Skill"/.test(src),
    'skills page must use its own search placeholder key with the zh value 「搜索 Skill」');
});

test('client bundle: Skill 页改版样式进了产物（两行简介、纯文本归属、窗体外预览标题、固定 Skills 标题、平铺引用）', () => {
  /* 2026-12-11 Geeson 反馈改版：卡片简介固定两行省略；归属一行普通小字（无框）；
     「预览」标题在预览窗体外层（pl-agent-section-head）；正文面板标题固定「Skills」；
     引用清单平铺（scope · 谁），不再有「全局／工作区」分组标题。 */
  assert.ok(src.includes('"skills.pageTitle": "Skills"'), 'page title must be fixed to Skills');
  assert.ok(!src.includes('skills.pageSystemTitle') && !src.includes('skills.pageWorkspaceTitle'),
    'filter-dependent page titles must be gone');
  assert.ok(src.includes('pl-skill-from'), 'plain-text owner line class must be in the bundle');
  assert.ok(!src.includes('pl-skill-owner') && !src.includes('pl-sk-owner-list'),
    'owner chip styles must be gone');
  assert.ok(/pl-skill-card \.desc\{[^}]*-webkit-line-clamp:2/.test(src), 'card description must clamp to two lines');
  /* v0.2 模块化：esbuild 产物把 React.createElement 写成 import_react<N>.default.createElement，并可能夹 @__PURE__ 注释。 */
  assert.ok(/className:\s*"pl-agent-section-head"\s*\},\s*(?:\/\* @__PURE__ \*\/\s*)?(?:React\d*\.createElement|import_react\d+\.default\.createElement)\(\s*"h3",\s*null,\s*tr\("skills\.previewTitle"\)\s*\)/.test(src) && !/pl-wf-preview-head[\s\S]{0,400}skills\.previewTitle/.test(src),
    '「预览」title must sit outside the preview card, same level as the left panel title');
  assert.ok(src.includes('skills.refsOnlyNone') && src.includes('skills.fromTitle') && src.includes('skills.noneValue'),
    'unified preview section keys must be embedded');
  assert.ok(!src.includes('skills.refsNone') && !src.includes('skills.ownerChip') && !src.includes('skills.ownersTitle') && !src.includes('skills.pathLabel'),
    'replaced keys must not remain in the bundle');
  assert.ok(src.includes('skillRefsExceptOwners'), 'owner-exclusion helper must be bundled');
});

test('client bundle: 页签栏与工具条固定的弹性布局样式进了产物', () => {
  assert.ok(/\.pl-root\{[^}]*display:flex;flex-direction:column;overflow:hidden/.test(src), 'page root must be a fixed-head flex column');
  assert.ok(/\.pl-page\{[^}]*flex:1 1 auto;min-height:0/.test(src), 'page container must own the scrolling region');
  assert.ok(src.includes('.pl-agent-body') && src.includes('.pl-skill-preview-scroll') === false && src.includes('.pl-sk-preview-body'),
    'agent/skills pages must scroll inside their content wrappers');
  assert.ok(src.includes('.pl-skill-grid') && src.includes('.pl-skill-card.on'), 'card grid with selected state must be in the bundle');
});

test('client bundle: Skill 卡片选中态不改变尺寸、简介固定两行省略', () => {
  /* 选中态只允许用 box-shadow/outline 画描边（盒子尺寸不变），网格行内等高，
     简介始终 -webkit-line-clamp:2 截断，不存在选中展开全文的规则。 */
  const gridRule = src.match(/\.pl-skill-grid\{[^}]*\}/)?.[0] || '';
  assert.ok(/align-items:stretch/.test(gridRule), 'grid rows must stretch so cards in a row are equal height');
  const onRule = src.match(/\.pl-skill-card\.on\{[^}]*\}/)?.[0] || '';
  assert.ok(onRule.includes('box-shadow') || onRule.includes('outline'), 'selected card must draw its ring via box-shadow/outline without resizing');
  assert.ok(!onRule.includes('padding') && !onRule.includes('border-width') && !onRule.includes('margin'), 'selected rule must not alter box metrics');
  const descRule = src.match(/\.pl-skill-card \.desc\{[^}]*\}/)?.[0] || '';
  assert.ok(descRule.includes('-webkit-line-clamp:2'), 'card description must always clamp to two lines');
  assert.ok(!src.includes('.pl-skill-card.open'), 'no expanded-description rule may remain in the bundle');
});

test('client/host 产物：用户可见文案不再出现中文「技能」二字（注释与代码标识符不算）', () => {
  /* 2026-12-11 Geeson 定稿：界面一律用 Skill／Skills。构建产物里剩下的「技能」
     只允许出现在注释里，因此剥掉注释后再查；宿主报错消息会直接上界面，同样纳入。 */
  const stripComments = s => s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');
  for (const f of ['lib/client.js', 'lib/host/service.js', 'lib/shared/owned-skills.js']) {
    const src = readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
    const hits = [...new Set((stripComments(src).match(/[\u4e00-\u9fff]*技能[\u4e00-\u9fff]*/g) || []))];
    assert.deepEqual(hits, [], `${f} user-visible copy must not contain 技能: ${hits.join(', ')}`);
  }
});

test('client bundle: 依赖来源注释与检出深度无关（TD-T024-05，AGENTS.md §5-R11 产物口径）', () => {
  /* esbuild 会把 node_modules 软链解析成真实路径，来源注释前缀随检出深度/环境变化
     （// ../../node_modules/… 或 // ../../../Volumes/…/node_modules/…）。
     构建脚本把第一个 node_modules/ 之前的任意前缀剥掉归一为 // node_modules/；
     此处锁住「不存在任何带前缀的依赖来源注释」且归一形态确实存在（防归一步骤被删后探针空转）。 */
  const offenders = [...src.matchAll(/^\/\/ (?!node_modules\/)\S*node_modules\//gm)].map(m => m[0]);
  assert.deepEqual(offenders, [], `depth-dependent dependency-source comments in lib/client.js: ${offenders.join(', ')}`);
  assert.ok(/^\/\/ node_modules\//m.test(src), 'normalized "// node_modules/" dependency-source comments must exist');
});

test('client bundle: 四来源定稿叫法进了产物，被删的提示键不再出现', () => {
  assert.ok(src.includes('系统 Skills') && src.includes('System Skills'), 'source A label (zh+en) must be embedded');
  assert.ok(src.includes('工作区 Skills') && src.includes('WorkSpace Skills'), 'source B label (zh+en) must be embedded');
  assert.ok(src.includes('Pi 节点 Skills') && src.includes('Pi Node Skills'), 'source C label (zh+en) must be embedded');
  assert.ok(src.includes('Pi Agent Skills'), 'source D label must be embedded');
  assert.ok(!src.includes('skills.systemNote'), 'deleted hint key must not appear in the bundle');
  assert.ok(!src.includes('底座技能是文件'), 'deleted hint text must not appear in the bundle');
});

test('client bundle: skill.read 只读动作接线，旧版被删筛选的文案键不再出现', () => {
  assert.ok(/['"]skill\.read['"]/.test(src), 'skill.read action must be wired');
  const deleted = ['skills.typeUnowned', 'skills.typeBase', 'skills.typeRefGlobal', 'skills.typeRefWorkspace',
    'skills.typeUnreferenced', 'skills.emptyTypeAgent', 'skills.emptyTypeNode', 'skills.emptyTypeUnowned',
    'skills.emptyTypeBaseWs', 'skills.emptyTypeRefGlobal', 'skills.emptyTypeRefWorkspace', 'skills.emptyTypeUnreferenced',
    'skills.ownerUnowned', 'skills.sourceLabel', 'skills.sourceAgents', 'skills.sourceDsh', 'skills.sourceBundled'];
  const problems = deleted.filter(key => src.includes(`"${key}"`) || src.includes(`'${key}'`));
  assert.deepEqual(problems, [], `deleted filter keys must not appear in the bundle: ${problems.join(', ')}`);
});
