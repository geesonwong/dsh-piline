/* Guard: 派生会话自动打开 PiLine 侧栏的接线进了 lib/client.js 产物。
   纯逻辑（isPilineSession / shouldAutoOpen / createAutoOpenSidebar）的行为守卫在
   tests/unit/autoOpen.test.mjs；这里只锁「插件入口确实把这段逻辑接到了宿主 sidebarRight 上」。
   只查 openTabIn / createAutoOpenSidebar 字串不够：openTabIn 另有一条 openAgentSession 的调用路径，
   且「只创建、不 observe()」时这些字串全都还在，功能却是死的——所以断言的是接线本身：
   ctx.effect 内 创建 → observe() → 返回 dispose。纯文件读取，不跑浏览器。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');

test('auto open bundle: PiLine 页签 ID 与宿主 openTabIn 进了产物，自动打开与会话跳转两条路径都在', () => {
  assert.ok(src.length > 1000, 'lib/client.js must be non-empty (otherwise this guard is vacuous)');
  assert.ok(/['"]piline\.workspace['"]/.test(src), 'TAB_ID literal piline.workspace must be in the bundle');
  assert.match(src, /sidebarRight\.openTabIn\(sessionId, tabId\)/, 'auto-open path must call sidebarRight.openTabIn(sessionId, tabId)');
  assert.match(src, /sidebar\.openTabIn\(sessionId, TAB_ID\)/, 'openAgentSession must switch the sidebar to the PiLine tab after jumping');
  assert.match(src, /mounted\.subscribe\(evaluate\)/, 'auto-open must subscribe to sidebarRight.mounted');
});

test('auto open bundle: 插件入口把 createAutoOpenSidebar 接进 ctx.effect —— 创建后 observe()，并返回 dispose', () => {
  const wired = src.match(/ctx\.effect\(\(\) => \{\n\s*const (\w+) = createAutoOpenSidebar\(\{[\s\S]*?\n\s*\}\);\n\s*\1\.observe\(\);\n\s*return \(\) => \1\.dispose\(\);\n\s*\}, "piline: auto open sidebar"\);/);
  assert.ok(wired, 'auto-open sidebar must be wired as: const x = createAutoOpenSidebar({...}); x.observe(); return () => x.dispose(); inside ctx.effect(..., "piline: auto open sidebar")');
  const block = wired[0];
  assert.match(block, /sidebarRight: ctx\.sidebarRight/, 'must subscribe to the host sidebarRight service');
  assert.match(block, /loadState: async \(sid\) => \{[\s\S]*?load\("workspace", sid\)/, 'loadState must load the workspace state of the mounted session');
  assert.match(block, /tabId: TAB_ID/, 'must open the PiLine tab');
  assert.match(block, /matchMedia\("\(width > 768px\)"\)\.matches/, 'wide-screen gate must use matchMedia("(width > 768px)") like the official dsh-timeline plugin');
});
