// css-color-literal 自测：正例、反例、令牌块豁免、基线解析与超出点名。只测纯函数 scanLines()/parseBaselines()/rule()，不碰真实仓库。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanLines, parseBaselines, rule, SCAN_FILES } from '../css-color-literal.mjs';

test('正例：只有令牌引用与布局值的样式表 → 0 命中', () => {
  const lines = [
    '.pl-a{color:var(--pl-font-sm);background:var(--dsw-alias-bg-layer-1)}',
    '.pl-b{border:1px solid var(--pl-pri-p0-border);box-shadow:var(--pl-shadow-1)}',
    '/* #ffffff 只是注释里的示例 */',
  ];
  assert.deepEqual(scanLines(lines), []);
});

test('反例：#hex / rgb() / hsl() 各命中一次并带行号', () => {
  const hits = scanLines([
    '.pl-a{color:#fff}',
    '.pl-b{color:#AABBCC80}',
    '.pl-c{box-shadow:0 1px 2px rgba(0,0,0,.14)}',
    '.pl-d{color:hsl(0 0% 0%)}',
  ]);
  assert.deepEqual(hits.map(h => h.line), [1, 2, 3, 4]);
  assert.match(hits[2].snippet, /rgba\(0,0,0,\.14\)/);
});

test('豁免：:root / [data-pl-theme] 令牌块内的字面量不报', () => {
  const hits = scanLines([
    ':root{',
    '  --pl-x:#123456;',
    '}',
    '[data-pl-theme="dark"]{--pl-y:#654321}',
    '.pl-z{color:#fff}',
  ]);
  assert.deepEqual(hits.map(h => h.line), [5]);
});

test('基线解析：rule 缺「基线 N 行」→ 明示错误，不静默', () => {
  assert.ok(parseBaselines([{ gate: 'css-color-literal', path: 'a', rule: '存量放行' }]).error, '缺「基线 N 行」须返回错误');
  assert.match(parseBaselines([{ gate: 'css-color-literal', path: 'a', rule: '存量放行' }]).error, /基线 N 行/);
  assert.deepEqual(parseBaselines([{ gate: 'css-color-literal', path: 'src/client/styles/tasks.css', rule: '存量基线 3 行' }]), { 'src/client/styles/tasks.css': 3 });
});

test('rule()：计数在基线内 → 绿；超出 → 点名超出行与行号；低于 → 提示可下调', () => {
  const mk = (n) => ({ file: 'src/client/styles/tasks.css', hits: Array.from({ length: n }, (_, i) => ({ line: i + 1, snippet: `color:#fff` })) });
  const base = { 'src/client/styles/tasks.css': 3 };
  assert.deepEqual(rule({ scanned: [mk(3)], baselines: base }).violations, []);
  const over = rule({ scanned: [mk(4)], baselines: base });
  assert.equal(over.violations.length, 1);
  assert.equal(over.violations[0].line, 4);
  assert.equal(over.violations[0].over, 1);
  const under = rule({ scanned: [mk(2)], baselines: base });
  assert.deepEqual(under.violations, []);
  assert.deepEqual(under.reducible, [{ file: 'src/client/styles/tasks.css', from: 3, to: 2 }]);
});

test('rule()：登记缺文件基线 → 空转明示；scanned 为空 → 空转', () => {
  assert.match(rule({ scanned: [{ file: 'x.css', hits: [] }], baselines: {} }).empty, /没有这些文件的基线/);
  assert.match(rule({ scanned: [], baselines: {} }).empty, /0 份样式表/);
});

test('SCAN_FILES：5 份非令牌样式表，不含 tokens.css', () => {
  assert.equal(SCAN_FILES.length, 5);
  assert.ok(SCAN_FILES.every(f => f.startsWith('src/client/styles/')));
  assert.ok(!SCAN_FILES.some(f => f.includes('tokens')));
});

test('C-9b 回归：入口比较用解码路径——中文与空格路径下 argv[1] 能命中本模块', () => {
  // 含中文与空格的路径下，URL.pathname 是 percent-encoded，与真实路径不相等；
  // fileURLToPath 才还原真实路径。入口比较必须用后者，否则 main() 不执行、守卫静默 rc=0。
  const fake = '/Volumes/中文 路径/检出/gates/node/css-color-literal.mjs';
  const url = pathToFileURL(fake);
  assert.equal(url.pathname === fake, false, '前提：pathname 对该路径是 percent-encoded');
  assert.equal(fileURLToPath(url), fake, 'fileURLToPath 还原真实路径');
});
