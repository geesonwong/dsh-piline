/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「decision-markdown」。
   决策卡长文本 Markdown 守卫：Agent/人写入的询问 question/detail、裁决 verdict、受阻 reason 与
   忽略确认说明必须走 renderMarkdown（DOMPurify 净化）的 HTML，而不是裸文本；CSS 不再让
   .pl-dp-bg 继承 pre-wrap 放大 marked 输出的标签间空白，纯文本翻译仍保留 .pre 的 pre-line。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../src/client/features/gate/DecisionPanel.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../src/client/styles/settings-gate.css', import.meta.url), 'utf8');
const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');

const RENDER_SITES = [
  ['询问卡 question', /dangerouslySetInnerHTML=\{\{ __html: renderMarkdown\(cur\.question\) \}\}/],
  ['询问卡 detail', /dangerouslySetInnerHTML=\{\{ __html: renderMarkdown\(cur\.detail\) \}\}/],
  ['裁决卡 verdict', /dangerouslySetInnerHTML=\{\{ __html: renderMarkdown\(verdict\) \}\}/],
  ['受阻卡 reason', /dangerouslySetInnerHTML=\{\{ __html: renderMarkdown\(target\.reason \|\| tr\('inbox\.blockedGeneric'\)\) \}\}/],
  ['忽略确认说明', /dangerouslySetInnerHTML=\{\{ __html: renderMarkdown\(tr\('dp\.ignoreConfirmBody', \{ name: asker, n: batch\.length \}\)\) \}\}/],
];

test('决策卡：question / detail / verdict / reason / 忽略确认说明都走 renderMarkdown + dangerouslySetInnerHTML', () => {
  assert.match(src, /import \{ renderMarkdown \} from '\.\.\/\.\.\/lib\/text-utils';/);
  for (const [name, re] of RENDER_SITES) assert.match(src, re, `${name} must be rendered through renderMarkdown`);
  assert.ok(!src.includes('<span className="pl-dp-q">{String(cur.question'), 'question no longer rendered as plain text');
  assert.ok(!src.includes('<span className="pl-dp-qdetail">{String(cur.detail'), 'detail no longer rendered as plain text');
  assert.ok(!src.includes('{verdict}</div>'), 'verdict no longer rendered as plain text');
  assert.ok(!src.includes('<span className="pl-dp-qdetail">{target.reason'), 'blocked reason no longer rendered as plain text');
});

test('client bundle: Markdown render calls survive bundling (not tree-shaken into plain text)', () => {
  const calls = [
    'renderMarkdown(cur.question)', 'renderMarkdown(cur.detail)', 'renderMarkdown(verdict)',
    'renderMarkdown(target.reason || tr("inbox.blockedGeneric"))',
    'renderMarkdown(tr("dp.ignoreConfirmBody", { name: asker, n: batch.length })',
  ];
  for (const call of calls) assert.ok(bundle.includes(call), `bundle must contain ${call}`);
});

test('CSS: .pl-dp-bg 不再 pre-wrap；.pre 保留 pre-line 给纯文本翻译', () => {
  assert.match(css, /\.pl-dp-bg\{[^}]*white-space:normal/);
  assert.ok(!/\.pl-dp-bg\{[^}]*white-space:pre-wrap/.test(css), '.pl-dp-bg must not keep pre-wrap (it inflates whitespace between marked block tags)');
  assert.match(css, /\.pl-dp-bg \.pre\{white-space:pre-line\}/);
  assert.match(css, /\.pl-dp-verdict\.pre\{white-space:pre-line\}/);
  assert.match(src, /<span className="pl-dp-q pre">\{tr\('dp\.resolveGone'\)\}<\/span>/, 'plain translated copy keeps .pre');
});
