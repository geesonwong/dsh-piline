// Guard: lib/client.js runs inside the DSH browser module loader, whose only
// `require` targets are host-provided packages (react). A relative require()
// left in the bundle cannot be resolved there and blanks the whole panel
// (2026-12-08 incident: '../shared/wf-coords.js'; esbuild renames the call to
// `require2`, so a literal "require('../" grep does NOT catch it). The check
// therefore EXECUTES the bundle the way the loader does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');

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
  assert.ok(/type:\s*['"]skills\.stats['"]/.test(src), 'skills.stats action must be wired');
  assert.ok(/\[['"]tasks['"],\s*['"]workflows['"],\s*['"]agents['"],\s*['"]skills['"],\s*['"]settings['"]\]/.test(src)
    && /\[['"]workflows['"],\s*tr\(['"]nav\.tabWorkflows['"]\)\],\s*\[['"]agents['"],\s*tr\(['"]nav\.tabAgents['"]\)\],\s*\[['"]skills['"],\s*tr\(['"]nav\.tabSkills['"]\)\]/.test(src)
    && src.includes('nav.tabSkills'), 'skills tab must be present in both panels');
  assert.ok(src.includes('skills.ownerUnowned') && src.includes('skills.statusMissing'), 'stats i18n keys must be embedded');
  assert.ok(src.includes('resolveSkillsStats'), 'global skills page must route through the shared fallback resolver');
  assert.ok(src.includes('skills.workspaceRefsFallback'), 'fallback note i18n key must be embedded');
});

test('client bundle: 技能统计页重做（筛选、卡片、展开引用者）都进了产物', () => {
  assert.ok(src.includes('pl-skill-grid') && src.includes('pl-skill-card'), 'card grid styles must be in the bundle');
  assert.ok(src.includes('skillMatchesType') && src.includes('groupSkillRefs') && src.includes('countSkillTypes'), 'shared filter/group logic must be bundled');
  assert.ok(src.includes('skills.typeAgent') && src.includes('skills.typeNode') && src.includes('skills.typeBase')
    && src.includes('skills.typeUnowned') && src.includes('skills.typeRefGlobal') && src.includes('skills.typeUnreferenced'),
    'type filter i18n keys must be embedded');
  assert.ok(src.includes('skills.sortRefs') && src.includes('skills.sourceAgents') && src.includes('skills.sourceDsh'),
    'sort and source filter i18n keys must be embedded');
  assert.ok(src.includes('skills.ownerChip'), 'owner chip label must be embedded');
});
