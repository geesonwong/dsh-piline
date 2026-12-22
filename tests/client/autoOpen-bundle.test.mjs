/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「autoOpen-bundle」。
   Guard: 派生会话自动打开 PiLine 侧栏的接线进了 lib/client.js 产物，且标签 kind 全链路同源。
   纯逻辑（isPilineSession / shouldAutoOpen / createAutoOpenSidebar）的行为守卫在 tests/unit/autoOpen.test.mjs；
   这里只锁产物层的两件事：
   ① 插件入口确实把这段逻辑接到了宿主 sidebarRight 上。只查 openTabIn / createAutoOpenSidebar 字串不够：
      openTabIn 另有一条 openAgentSession 的调用路径，且「只创建、不 observe()」时字串全都还在，功能却是死的——
      所以断言的是接线本身：ctx.effect 内 创建 → observe() → 返回 dispose。
   ② 注册的标签 kind 与 openTabIn 传入的 kind 是同一个值 pilineWorkspace。标签类型的 id（piline.workspace）
      与 kind 是宿主里两个不同的标识符；2026-12-15 真机缺陷就是把 id 传给了按 kind 查表的 openTabIn，
      宿主抛「kind 未注册」后侧栏永不自动打开。纯文件读取，不跑浏览器。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');

const TAB_ID_LITERAL = 'piline.workspace';
const TAB_KIND_LITERAL = 'pilineWorkspace';
/* esbuild 可能把常量保留成变量名（var TAB_KIND = "…"），遇到命名冲突时会加数字后缀（实测出现过 TAB_ID2），
   也可能内联成字面量：带不带后缀、变量还是字面量都认；但只要变量还在用，就必须先解析到正确的字面量。 */
const constDef = name => {
  const m = src.match(new RegExp(`\\b(?:var|const|let) (${name}\\d*) = "([^"]*)"`));
  return m ? { ident: m[1], value: m[2] } : null;
};
const ID_TOKEN = `(?:"${TAB_ID_LITERAL}"|TAB_ID\\d*)`;
const KIND_TOKEN = `(?:"${TAB_KIND_LITERAL}"|TAB_KIND\\d*)`;

test('auto open bundle: 标签 id（piline.workspace）与 kind（pilineWorkspace）两个字串都在，且 TAB_KIND 解析为 kind 而非 id', () => {
  assert.ok(src.length > 1000, 'lib/client.js must be non-empty (otherwise this guard is vacuous)');
  assert.ok(src.includes(`"${TAB_ID_LITERAL}"`), 'TAB_ID literal piline.workspace must be in the bundle');
  assert.ok(src.includes(`"${TAB_KIND_LITERAL}"`), 'TAB_KIND literal pilineWorkspace must be in the bundle');
  const id = constDef('TAB_ID');
  const kind = constDef('TAB_KIND');
  assert.equal(kind?.value, TAB_KIND_LITERAL, 'TAB_KIND must be defined as pilineWorkspace');
  assert.equal(id?.value, TAB_ID_LITERAL, 'TAB_ID must stay piline.workspace');
  assert.notEqual(kind.value, id.value, 'tab id and tab kind are two different host identifiers');
});

test('auto open bundle: openTabIn 的两条调用路径都在，传的都是 kind 而不是 id', () => {
  assert.match(src, /sidebarRight\.openTabIn\(sessionId, tabKind\)/, 'auto-open path must call sidebarRight.openTabIn(sessionId, tabKind)');
  assert.match(src, new RegExp(`sidebar\\.openTabIn\\(sessionId, ${KIND_TOKEN}\\)`), 'openAgentSession must switch the sidebar to the PiLine tab kind after jumping');
  assert.match(src, /mounted\.subscribe\(evaluate\)/, 'auto-open must subscribe to sidebarRight.mounted');
  assert.match(src, new RegExp(`const tabKind = opts\\.tabKind \\|\\| ${KIND_TOKEN};`), 'tabKind must default to TAB_KIND, never to the tab id');
  const calls = [...src.matchAll(/\.openTabIn\(([^()]*)\)/g)].map(m => m[1]);
  assert.ok(calls.length >= 2, `expected both openTabIn call sites in the bundle, found ${calls.length}`);
  for (const args of calls) {
    assert.match(args, new RegExp(`^sessionId, (?:${KIND_TOKEN}|tabKind)$`), `openTabIn must be called as (sessionId, <tab kind>), got: (${args})`);
  }
  assert.ok(!new RegExp(`\\.openTabIn\\([^()]*\\bTAB_ID\\d*\\b`).test(src), 'openTabIn must never receive the tab id (TAB_ID)');
  assert.ok(!new RegExp(`\\.openTabIn\\([^()]*"${TAB_ID_LITERAL}"`).test(src), 'openTabIn must never receive the literal piline.workspace');
});

test('auto open bundle: 注册的标签类型 id 是 TAB_ID、kind 是 TAB_KIND——注册 kind 与调用 kind 同源', () => {
  assert.match(src, new RegExp(`sidebarRightTabs\\.register\\(\\{\\s*id: ${ID_TOKEN},\\s*kind: ${KIND_TOKEN},`),
    'tab type must be registered as { id: TAB_ID, kind: TAB_KIND }');
  assert.ok(!new RegExp(`sidebarRightTabs\\.register\\(\\{\\s*id: ${ID_TOKEN},\\s*kind: ${ID_TOKEN}`).test(src), 'registered kind must not be the tab id');
  assert.match(src, new RegExp(`activeKind !== \\(input\\.tabKind \\|\\| ${KIND_TOKEN}\\)`), 'shouldAutoOpen must compare the host active kind against TAB_KIND');
});

test('auto open bundle: 插件入口把 createAutoOpenSidebar 接进 ctx.effect —— 创建后 observe()，并返回 dispose', () => {
  const wired = src.match(/ctx\.effect\(\(\) => \{\n\s*const (\w+) = createAutoOpenSidebar\(\{[\s\S]*?\n\s*\}\);\n\s*\1\.observe\(\);\n\s*return \(\) => \1\.dispose\(\);\n\s*\}, "piline: auto open sidebar"\);/);
  assert.ok(wired, 'auto-open sidebar must be wired as: const x = createAutoOpenSidebar({...}); x.observe(); return () => x.dispose(); inside ctx.effect(..., "piline: auto open sidebar")');
  const block = wired[0];
  assert.match(block, /sidebarRight: ctx\.sidebarRight/, 'must subscribe to the host sidebarRight service');
  assert.match(block, /loadState: async \(sid\) => \{[\s\S]*?load\("workspace", sid\)/, 'loadState must load the workspace state of the mounted session');
  assert.match(block, new RegExp(`tabKind: ${KIND_TOKEN}`), 'must open the PiLine tab by its kind');
  assert.ok(!/\bTAB_ID\d*\b/.test(block), 'auto-open wiring must not receive the tab id');
  assert.match(block, /matchMedia\("\(width > 768px\)"\)\.matches/, 'wide-screen gate must use matchMedia("(width > 768px)") like the official dsh-timeline plugin');
});
