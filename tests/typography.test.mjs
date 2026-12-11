/* 排版守卫（docs/typography-spec-v1.md §4.5，2026-12-07）：
   ① 7 个字号令牌必须按精确值定义；② 行高自引用已修；③ 令牌块之外零硬编码字号；
   ④ 页面级按钮字号覆盖已删除；⑤ 浮层面板与 panel 共用控制字号；⑥ 内联 fontSize 只走令牌；
   ⑦ 作用域色条令牌与 Agent 卡左条。纯文件读取，不依赖构建产物与第三方库。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const clientPath = new URL('../src/client/index.ts', import.meta.url);
const source = readFileSync(clientPath, 'utf8');
const lines = source.split('\n');

/* 令牌块 = `.pl-root,.pl-overlay-host{` 到该规则收尾的独立 `}` 行。 */
const tplStart = source.indexOf('.pl-root,.pl-overlay-host{');
assert.ok(tplStart > 0, 'token block selector not found');
const tplEnd = source.indexOf('\n}', tplStart);
assert.ok(tplEnd > tplStart, 'token block closing brace not found');
const tokenBlock = source.slice(tplStart, tplEnd);
const lineAt = idx => source.slice(0, idx).split('\n').length;
const tplStartLine = lineAt(tplStart);
const tplEndLine = lineAt(tplEnd);
const outsideTokens = lines
  .map((text, i) => ({ no: i + 1, text }))
  .filter(l => l.no < tplStartLine || l.no > tplEndLine);

const TOKENS = {
  micro: '9.5',
  xs: '10.5',
  sm: '11.5',
  md: '12.5',
  lg: '14',
  xl: '17',
  '2xl': '20',
};

test('typography: seven font tokens are defined with exact values', () => {
  for (const [name, value] of Object.entries(TOKENS)) {
    const needle = `--pl-font-${name}:${value}px`;
    assert.ok(tokenBlock.includes(needle), `missing token ${needle} in token block`);
  }
});

test('typography: line-height is a literal, not a self-reference', () => {
  assert.ok(tokenBlock.includes('--pl-line-height:1.5'), 'token block must declare --pl-line-height:1.5');
  assert.ok(!source.includes('--pl-line-height:var(--pl-line-height)'),
    '--pl-line-height must not reference itself (guaranteed-invalid, kills the root font shorthand)');
});

test('typography: no hardcoded font-size outside the token block', () => {
  const hits = outsideTokens.filter(l => /font-size:\s*\d+(?:\.\d+)?px/.test(l.text));
  assert.deepEqual(hits.map(h => `${h.no}: ${h.text.trim().slice(0, 160)}`), [],
    'hardcoded font-size found outside the token block');
});

test('typography: no page-level control size overrides', () => {
  /* 页面级覆盖是字号/高度漂移的根因：既不允许改字号，也不允许改按钮/小按钮高度。
     Agent 页曾用 26/20 覆盖全局 28/22，已删除。 */
  const banned = ['.pl-agent-page .pl-button', '.pl-agent-page .pl-mini', '.pl-agent-detail .pl-button', '.pl-agent-detail .pl-mini', '.pl-agent-card .foot .pl-mini'];
  for (const sel of banned) {
    assert.ok(!source.includes(sel + '{') && !source.includes(sel + ','), `page-level override ${sel}{…} must not come back`);
  }
  for (const l of lines) {
    if (!/font-size/.test(l)) continue;
    assert.ok(!/\.pl-(?!root|overlay-host)[a-z-]+ .+\.pl-(?:button|mini)\b/.test(l), `page-scoped control font-size at line ${l.no ?? ''}`);
  }
  const literalSmall = outsideTokens.filter(l => /font-size:\s*(?:10|11)px/.test(l.text));
  assert.deepEqual(literalSmall.map(h => `${h.no}: ${h.text.trim().slice(0, 120)}`), [],
    'no 10px/11px font-size literals allowed');
});

test('typography: panel and overlay share one control font', () => {
  const rule = source.match(/\.pl-root button[^{]*\.pl-overlay-host textarea\{[^}]*\}/);
  assert.ok(rule, 'shared control-font rule for .pl-root/.pl-overlay-host not found');
  assert.match(rule[0], /\.pl-overlay-host (?:button|input|select|textarea)/);
  assert.match(rule[0], /font:inherit/);
  assert.match(rule[0], /font-size:var\(--pl-font-sm\)/);
  /* 已顶层归一为 sm 的工具类必须能用（微字号 utility 仍存在）。 */
  assert.match(source, /\.pl-root \.pl-mini[^{]*\{font-size:var\(--pl-font-xs\)\}/);
});

test('typography: overlay host carries the base font', () => {
  const rule = source.match(/^\.pl-overlay-host\{[^}]*\}/m);
  assert.ok(rule, '.pl-overlay-host base rule not found');
  assert.match(rule[0], /font:var\(--pl-font-sm\)/, 'overlay host must set the base font (otherwise unstyled overlay text falls back to 16px)');
});

test('typography: inline fontSize uses tokens only', () => {
  const found = [...source.matchAll(/fontSize:\s*([^,}\n]+)/g)].map(m => m[1].trim());
  assert.ok(found.length >= 5, `expected at least 5 inline fontSize sites, found ${found.length}`);
  for (const value of found) {
    assert.match(value, /^['"]var\(--pl-font-(?:micro|xs|sm|md|lg|xl|2xl)\)['"]$/, `inline fontSize must use a token: ${value}`);
  }
});

test('typography: scope color-bar tokens and agent card bar', () => {
  assert.ok(tokenBlock.includes('--pl-scope-own:var(--dsw-alias-brand-primary)'),
    'token block must define --pl-scope-own');
  assert.ok(tokenBlock.includes('--pl-scope-global:color-mix('),
    'token block must define --pl-scope-global');
  assert.match(source, /\.pl-agent-card\{[^}]*border-left:3px solid var\(--pl-scope-own\)/,
    '.pl-agent-card must carry a 3px --pl-scope-own bar');
  assert.match(source, /\.pl-agent-card\.shared\{[^}]*border-left-color:var\(--pl-scope-global\)/,
    '.pl-agent-card.shared must use --pl-scope-global for the bar');
  assert.ok(!source.includes('.pl-agent-foot'), 'agent page footer block must stay deleted');
});
