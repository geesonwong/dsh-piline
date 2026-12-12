// 第 17 轮（§6.13）守卫：编号特异性/列宽、五态状态动效与 reduce 例外、
// todo 颜色、负责人头像 22、更新列宽、折叠三角 SVG 化。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';

const src = readClientSource();

const cssWidth = name => {
  const m = src.match(new RegExp(`\\.pl-ttable col\\.pl-ttc-${name}\\{width:(\\d+)px\\}`));
  assert.ok(m, `column width for ${name} not found`);
  return Number(m[1]);
};

test('id badge beats the global button reset and keeps fg/bg distinct', () => {
  /* 全局重置 `.pl-root button{font:inherit;color:inherit}` 是 (0,1,1)，编号规则必须更高。 */
  const rule = src.match(/\.pl-root \.pl-id,\.pl-overlay-host \.pl-id\{([^}]*)\}/);
  assert.ok(rule, 'scoped .pl-id rule (0,2,0) missing');
  const body = rule[1];
  assert.match(body, /background:var\(--dsw-alias-label-primary\)/);
  assert.match(body, /color:var\(--dsw-alias-bg-base\)/);
  assert.match(body, /font-family:ui-monospace/, 'monospace font must be restored');
  assert.match(body, /font-weight:700/);
  const bare = src.match(/^\.pl-id\{([^}]*)\}/m);
  assert.equal(bare, null, 'bare .pl-id rule would lose to the button reset');
});

test('id column is wide enough for 3–4 digit ids and the updated column is 84–96px', () => {
  /* 2026-12-08 Geeson：编号列太宽，缩到原 78px 的 3/5 ≈ 47px（T006 仍完整显示）。 */
  const idW = cssWidth('id');
  assert.ok(idW >= 44 && idW <= 52, `id column must be 44-52px after the 3/5 shrink, got ${idW}px`);
  const updated = cssWidth('updated');
  assert.ok(updated >= 84 && updated <= 96, `updated column must be 84–96px, got ${updated}px`);
});

test('every status state has its motion, and todo no longer uses border-l2', () => {
  assert.ok(src.includes('.pl-st.todo{color:var(--pl-todo-color,var(--dsw-alias-state-idle-primary))}'), 'todo must use the todo colour token (light-theme bumped in §6.14 C1)');
  assert.ok(!/\.pl-st\.todo\{color:var\(--dsw-alias-border-l2\)\}/.test(src), 'todo must not use border-l2');
  assert.match(src, /\.pl-st\.todo \.ring\{[^}]*animation:plspin 7s/, 'todo ring must rotate slowly');
  assert.match(src, /\.pl-st\.run \.arc\{[^}]*animation:plspin 1\.15s/, 'running arc must spin');
  assert.match(src, /\.pl-st\.run \.dot\{[^}]*animation:plpulse/, 'running dot must pulse');
  assert.match(src, /\.pl-st\.block rect\{[^}]*animation:plbreathe/, 'blocked must breathe');
  assert.match(src, /\.pl-st\.done \.check\{[^}]*animation:plcheck/, 'done check must draw once');
  assert.ok(src.includes('@keyframes plcheck'), 'plcheck keyframes missing');
  assert.match(src, /\.pl-st\.term rect\{[^}]*opacity:1\}/, 'terminated stays static but fully opaque');
});

test('reduce block keeps page animations but excludes status icons (Geeson D2=B)', () => {
  const blocks = [...src.matchAll(/@media \(prefers-reduced-motion: reduce\)\{([^}]*)\}/g)].map(m => m[1]);
  assert.ok(blocks.length >= 1, 'reduce blocks missing');
  for (const body of blocks) assert.ok(!/\.pl-st/.test(body), `status icon must not be inside a reduce block: ${body}`);
  assert.ok(blocks.some(b => b.includes('.pl-drawer-panel') && b.includes('animation:none')), 'drawer must still honour reduce');
  assert.ok(blocks.some(b => b.includes('.pl-skel-row')), 'skeleton must still honour reduce');
  assert.ok(src.includes('Geeson D2=B'), 'code comment must cite the §6.13 decision');
});

test('owner avatars: 22px in wide subrow and table row, 18px in the one-line compact subrow and narrow card meta (2026-12-10 D1/D2)', () => {
  /* v0.2 模块化：环节行 → features/tasks/TasksView.tsx（TSX），owner() → lib/format.tsx。 */
  const tv = readClientFile('features/tasks/TasksView.tsx'), fmt = readClientFile('lib/format.tsx');
  assert.match(tv, /<button className="pl-tsub-agent"[^\n]*<Avatar agent=\{who\} size=\{22\} \/>/, 'wide subrow avatars must use size: 22');
  assert.ok(fmt.includes('h(Avatar, { agent, size: avatarSize })'), 'owner() must forward the avatar size');
  assert.ok(tv.includes('owner(lead, null, 18)'), 'narrow card meta uses 18 so the second line keeps one row height');
  assert.match(tv, /<span className="who" title=\{label\}><Avatar agent=\{who\} size=\{18\} \/><span className="nm2">\{label\}<\/span>/, 'compact subrow is one 28px line: 18px avatar');
});

test('fold triangles are SVG and the hit areas stay 24×24', () => {
  assert.ok(src.includes('function FoldIcon('), 'FoldIcon component missing');
  assert.match(src, /\.pl-fold-ico\{[^}]*transition:transform/);
  assert.match(src, /\.pl-fold-ico\.open\{transform:rotate\(90deg\)\}/);
  assert.ok(!src.includes("open ? '▾' : '▸'"), 'text triangles must be replaced by FoldIcon');
  assert.match(src, /const expBtn = [\s\S]{0,520}?<FoldIcon open=\{open\} size=\{14\} \/>/, 'task row must render a 14px triangle');
  assert.match(src, /const groupHeadInner = [\s\S]{0,300}?<FoldIcon open=\{wfOpen\(grp\)\} size=\{13\} \/>/, 'group row must render a 13px triangle');
  assert.match(src, /\.pl-chev-btn\{[^}]*width:24px;height:24px/);
  assert.match(src, /\.pl-tt-exp\{[^}]*width:24px;height:24px/);
});
