// docs-links 自测：正例、反例、空过。只用内存夹具与临时目录，不碰真实仓库。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { rule, extractPaths } from '../docs-links.mjs';

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'docs-links-'));
  mkdirSync(join(dir, 'docs', 'specs', 'pages'), { recursive: true });
  mkdirSync(join(dir, 'src', 'client'), { recursive: true });
  writeFileSync(join(dir, 'docs', 'specs', 'pages', '01-a.card.md'), 'x');
  writeFileSync(join(dir, 'src', 'client', 'index.tsx'), 'x');
  return dir;
}

test('正例：路径全部存在 → 0 缺失', () => {
  const dir = fixture();
  const r = rule({ docs: [{ file: 'ia.md', base: join(dir, 'docs', 'specs', 'ia'), text: '| 01 | 页面 | `src/client/index.tsx` | [01-a](../pages/01-a.card.md) |' }], exists: existsSync, root: dir });
  assert.equal(r.scanned, 2);
  assert.deepEqual(r.missing, []);
});

test('反例：文档里写了一个不存在的路径 → 点名到文件与行', () => {
  const dir = fixture();
  const r = rule({ docs: [{ file: 'docs/README.md', base: join(dir, 'docs'), text: '第一行\n看 `docs/specs/nope.md` 与 `src/client/gone.tsx`\n' }], exists: existsSync, root: dir });
  assert.deepEqual(r.missing, [
    { file: 'docs/README.md', line: 2, path: 'docs/specs/nope.md' },
    { file: 'docs/README.md', line: 2, path: 'src/client/gone.tsx' },
  ]);
});

test('没漏：坏路径写在入口索引的表格单元里（不在反引号内）→ 仍点名', () => {
  const dir = fixture();
  const r = rule({ docs: [{ file: 'ia.md', base: join(dir, 'docs', 'specs'), text: '| 01 | 页面 | docs/specs/pages/09-missing.card.md | active |\n| 02 | 页面 | src/client/index.tsx | active |' }], exists: existsSync, root: dir });
  assert.deepEqual(r.missing.map((m) => [m.line, m.path]), [[1, 'docs/specs/pages/09-missing.card.md']]);
});

test('正例：示意与通配路径不被误报（含 * < { 的不扫）', () => {
  const dir = fixture();
  const text = '- 新需求文档：`docs/product/requirements/<任务号>.md`\n- 页面卡：`docs/specs/pages/*.card.md`\n- 模板：`docs/specs/pages/{编号}.md`\n- 真实：`src/client/index.tsx`';
  const r = rule({ docs: [{ file: 'README.md', base: join(dir, 'docs'), text }], exists: existsSync, root: dir });
  assert.equal(r.scanned, 1);
  assert.deepEqual(r.missing, []);
});

test('空过：扫到 0 条路径 → 明示空转，不静默通过', () => {
  const r = rule({ docs: [{ file: 'x.md', base: '/nowhere', text: '没有任何仓内路径\n' }], exists: existsSync, root: '/nowhere' });
  assert.match(r.empty, /扫到 0 条路径/);
});

test('extractPaths：表格单元、反引号、相对链接三种写法都取到；句尾标点剔除', () => {
  const ps = extractPaths('| a | `docs/README.md`, 见 gates/run.mjs。与 tests/unit/x.test.mjs）以及 [卡](./pages/01-a.card.md)');
  assert.deepEqual(ps, ['docs/README.md', 'gates/run.mjs', 'tests/unit/x.test.mjs', './pages/01-a.card.md']);
});

test('extractPaths：非仓内前缀的路径不取', () => {
  assert.deepEqual(extractPaths('参考 https://example.com/docs/a.md 与 node_modules/.pnpm/x'), []);
});
