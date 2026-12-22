import test from 'node:test';
import assert from 'node:assert/strict';

import { absoluteTime, absoluteTimeSeconds, friendlyTime, shortDate } from '../../src/client/lib/text-utils.ts';

const NOW = new Date(2026, 11, 8, 14, 30, 0).getTime(); // 2026-12-08 14:30 local
const at = (y, mo, d, h, mi, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();

test('time-format: absolute never prints the year for same-year instants', () => {
  assert.equal(absoluteTime(at(2026, 12, 8, 11, 17), NOW), '12-08 11:17');
  assert.equal(absoluteTimeSeconds(at(2026, 12, 8, 11, 17, 42), NOW), '12-08 11:17:42');
  assert.equal(shortDate(at(2026, 12, 8, 11, 17), NOW), '12-08');
});

test('time-format: absolute keeps the year across years', () => {
  assert.equal(absoluteTime(at(2025, 12, 31, 23, 59), NOW), '2025-12-31 23:59');
  assert.equal(absoluteTimeSeconds(at(2025, 1, 2, 3, 4, 5), NOW), '2025-01-02 03:04:05');
  assert.equal(shortDate(at(2025, 12, 31, 23, 59), NOW), '2025-12-31');
});

test('time-format: friendly buckets', () => {
  assert.equal(friendlyTime(NOW - 30 * 1000, NOW).kind, 'just_now');
  assert.deepEqual(
    { kind: friendlyTime(NOW - 5 * 60 * 1000, NOW).kind, amount: friendlyTime(NOW - 5 * 60 * 1000, NOW).amount },
    { kind: 'minutes', amount: 5 },
  );
  assert.deepEqual(
    { kind: friendlyTime(NOW - 3 * 60 * 60 * 1000, NOW).kind, amount: friendlyTime(NOW - 3 * 60 * 60 * 1000, NOW).amount },
    { kind: 'hours', amount: 3 },
  );
  assert.equal(friendlyTime(at(2026, 12, 7, 9, 0), NOW).kind, 'yesterday');
  assert.equal(friendlyTime(at(2026, 12, 7, 9, 0), NOW).clock, '09:00');
  assert.deepEqual(
    { kind: friendlyTime(at(2026, 12, 5, 9, 0), NOW).kind, amount: friendlyTime(at(2026, 12, 5, 9, 0), NOW).amount },
    { kind: 'days', amount: 3 },
  );
});

test('time-format: friendly falls back to absolute for old or future instants', () => {
  const old = friendlyTime(at(2026, 11, 1, 8, 0), NOW);
  assert.equal(old.kind, 'absolute');
  assert.equal(old.absolute, '11-01 08:00');
  assert.equal(friendlyTime(NOW + 60 * 1000, NOW).kind, 'absolute');
});

test('time-format: every descriptor carries an absolute clock for the hover title', () => {
  for (const ts of [NOW, NOW - 5 * 60 * 1000, NOW - 3 * 60 * 60 * 1000, at(2026, 12, 7, 9, 0), at(2026, 12, 5, 9, 0), at(2026, 1, 1, 0, 0)]) {
    const f = friendlyTime(ts, NOW);
    assert.match(f.absolute, /^\d{2}-\d{2} \d{2}:\d{2}$|^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  }
});

/* ===== T020：Markdown 链接识别（裸绝对路径、末尾标点、链接类别、本机地址映射） ===== */
import { barePathIn, linkKindOf, mapLocalUrl, stripTrailingPunct } from '../../src/client/lib/text-utils.ts';

test('T020 stripTrailingPunct: trailing CJK / ASCII punctuation is removed repeatedly; balanced parentheses are kept', () => {
  assert.equal(stripTrailingPunct('/tmp/t020 with space-1.txt,'), '/tmp/t020 with space-1.txt');
  assert.equal(stripTrailingPunct('/tmp/a.txt。'), '/tmp/a.txt');
  assert.equal(stripTrailingPunct('/tmp/a.txt)...'), '/tmp/a.txt');
  assert.equal(stripTrailingPunct('/tmp/a.txt'), '/tmp/a.txt');
  assert.equal(stripTrailingPunct('http://a/b_(c)'), 'http://a/b_(c)', 'one closing paren per opening paren stays');
  assert.equal(stripTrailingPunct('http://a/b_(c))'), 'http://a/b_(c)', 'only the unbalanced closing paren goes');
  assert.equal(stripTrailingPunct('/tmp/a.txt/'), '/tmp/a.txt/', 'slash is not punctuation');
});

test('T020 barePathIn: absolute and ~/ paths are recognised up to the first whitespace; relative paths, bare domains, bare slashes are not', () => {
  assert.deepEqual(barePathIn('/tmp/t020 with space-1.txt, rest'), { raw: '/tmp/t020', href: '/tmp/t020' });
  assert.deepEqual(barePathIn('~/Documents/a.txt。'), { raw: '~/Documents/a.txt。', href: '~/Documents/a.txt' });
  assert.deepEqual(barePathIn('/tmp/a.txt'), { raw: '/tmp/a.txt', href: '/tmp/a.txt' });
  /* T022 §14 C-48.6：行内代码前的 `/` 不是路径起点（路径字符不含反引号）。 */
  assert.equal(barePathIn('/`pl-dyn-meta` 等特征串'), null);
  assert.deepEqual(barePathIn('/`x`/tmp/a.txt'), null);
  assert.equal(barePathIn('worktree/docs/README.md'), null, 'relative path');
  assert.equal(barePathIn('example.com/x'), null, 'bare domain without protocol');
  assert.equal(barePathIn('/ alone'), null, 'a lone slash is not a path');
  assert.equal(barePathIn('//host/share'), null, 'protocol-relative is not a file path');
  assert.equal(barePathIn('~user/x'), null, 'tilde without slash');
  assert.equal(barePathIn('http://a/b'), null, 'urls are left to marked autolink');
});

test('T020/T024 linkKindOf: http(s) → url, / or ~/ → file; 相对路径（T024）也归 file；锚点与其他协议不接管', () => {
  assert.equal(linkKindOf('https://example.com/x'), 'url');
  assert.equal(linkKindOf('http://127.0.0.1:54400/a'), 'url');
  assert.equal(linkKindOf('/tmp/a.txt'), 'file');
  assert.equal(linkKindOf('~/a.txt'), 'file');
  assert.equal(linkKindOf('javascript:alert(1)'), null);
  assert.equal(linkKindOf('data:text/html,x'), null);
  assert.equal(linkKindOf('worktree/docs/README.md'), 'file', 'T024: 相对路径接管（宿主按工作区根解析）');
  assert.equal(linkKindOf('../outside.txt'), 'file', 'T024: ../ 形态接管');
  assert.equal(linkKindOf('example.com/a/b'), null, '首段带点＝域名，不识别');
  assert.equal(linkKindOf('#anchor'), null);
  assert.equal(linkKindOf('mailto:a@b.c'), null);
});

test('T020 mapLocalUrl: only 127.0.0.1 / localhost hosts are replaced; port and path stay; empty or invalid mapping keeps the url', () => {
  const A = '100.64.0.9';
  assert.equal(mapLocalUrl('http://127.0.0.1:48765/t020-url?q=1#f', A), 'http://100.64.0.9:48765/t020-url?q=1#f');
  assert.equal(mapLocalUrl('http://localhost:48765/t020-url', ' mini.example.ts.net '), 'http://mini.example.ts.net:48765/t020-url');
  assert.equal(mapLocalUrl('http://localhost:48765/t020-url', 'mini.example.ts.net:9999'), 'http://mini.example.ts.net:48765/t020-url', 'mapping port is ignored: the url port stays');
  assert.equal(mapLocalUrl('http://LOCALhost/x', A), 'http://100.64.0.9/x');
  assert.equal(mapLocalUrl('http://127.0.0.1:48765/t020-url', ''), 'http://127.0.0.1:48765/t020-url');
  assert.equal(mapLocalUrl('http://127.0.0.1:48765/x', 'not a host'), 'http://127.0.0.1:48765/x');
  assert.equal(mapLocalUrl('http://127.0.0.1:48765/x', 'http://a.b'), 'http://127.0.0.1:48765/x');
  assert.equal(mapLocalUrl('https://example.com/x', A), 'https://example.com/x', 'non-local host untouched');
  assert.equal(mapLocalUrl('https://127.0.0.1.example.com/x', A), 'https://127.0.0.1.example.com/x');
});

test('T020 barePathStartIn: reports the first bare path that starts a token; slashes inside urls / words are not a start', async () => {
  const { barePathStartIn } = await import('../../src/client/lib/text-utils.ts');
  assert.equal(barePathStartIn(' /tmp/one b /tmp/two'), 1);
  assert.equal(barePathStartIn('b /tmp/two'), 2);
  assert.equal(barePathStartIn('http://a/b'), -1, 'scheme slashes are not a path start');
  assert.equal(barePathStartIn('a/b'), -1);
  assert.equal(barePathStartIn('（/tmp/x'), 1, 'after a full-width opening paren');
  assert.equal(barePathStartIn(''), -1);
  /* 回归：start 函数复用同一个带 g 标志的正则会被 .test() 改写 lastIndex，导致第二个裸路径漏识别。 */
  for (let i = 0; i < 3; i++) assert.equal(barePathStartIn(' /tmp/one b /tmp/two'), 1, 'repeatable');
});
