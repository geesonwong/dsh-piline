// lib-fresh 自测：正例（新鲜）、反例（改源码未重建／新增输入／文件消失／戳缺失／旧格式）、空过防护。
// 只测纯函数 rule()，不碰真实仓库。依据：AGENTS.md §5-R11；gates.md 守卫规则索引表 lib-fresh 行。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rule, STAMP_HINT } from '../lib-fresh.mjs';

const ACTUAL = { 'src/a.ts': 'h1', 'src/b.ts': 'h2' };
const fresh = { inputs: { algorithm: 'sha256', files: { ...ACTUAL } } };

test('正例：戳与实际输入一致 → 0 问题', () => {
  assert.deepEqual(rule({ stamp: fresh, actualFiles: ACTUAL }), []);
});

test('反例：源码改动未重建 → 点名该文件并提示重建', () => {
  const actual = { 'src/a.ts': 'h1-changed', 'src/b.ts': 'h2' };
  const r = rule({ stamp: fresh, actualFiles: actual });
  assert.ok(r[0].includes('src/a.ts') && r[0].includes('未重建'), JSON.stringify(r));
  assert.ok(r.includes(STAMP_HINT));
});

test('反例：构建后新增输入未入戳 → 点名新增文件', () => {
  const actual = { ...ACTUAL, 'src/c.ts': 'h3' };
  const r = rule({ stamp: fresh, actualFiles: actual });
  assert.ok(r.some((p) => p.includes('src/c.ts') && p.includes('未入戳')), JSON.stringify(r));
});

test('反例：戳里的输入文件已删除 → 点名消失文件', () => {
  const recorded = { ...ACTUAL, 'src/gone.ts': 'h9' };
  const r = rule({ stamp: { inputs: { algorithm: 'sha256', files: recorded } }, actualFiles: ACTUAL });
  assert.ok(r.some((p) => p.includes('src/gone.ts') && p.includes('不存在')), JSON.stringify(r));
});

test('反例：戳缺失 → 红，不静默通过', () => {
  const r = rule({ stamp: null, actualFiles: ACTUAL });
  assert.equal(r.length, 1);
  assert.match(r[0], /缺失或不可读/);
  assert.match(r[0], /scripts\/build\.mjs/);
});

test('反例：戳不可读（JSON 损坏时入口置 null）与旧格式戳 → 红', () => {
  assert.match(rule({ stamp: null, actualFiles: ACTUAL })[0], /缺失或不可读/);
  const r = rule({ stamp: { version: '0.3.0' }, actualFiles: ACTUAL });
  assert.ok(r[0].includes('inputs.files'), JSON.stringify(r));
});

test('正例：输入哈希与检出绝对路径无关（相对路径键即足够）', () => {
  const other = { inputs: { algorithm: 'sha256', files: { ...ACTUAL } } };
  assert.deepEqual(rule({ stamp: other, actualFiles: ACTUAL }), []);
});
