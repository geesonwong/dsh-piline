// T014 S2 守卫：SQL 只住 repo（ST-05/ST-06）。豁免：src/host/repo/** 与 src/host/core/**。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(new URL('../../', import.meta.url).pathname.replace(/\/tests\/integration\/$/, ''));
const SRC = join(ROOT, 'src');

const listFiles = (dir) => {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p));
    else if (p.endsWith('.ts') || p.endsWith('.tsx')) out.push(p);
  }
  return out;
};

const sqlViolations = () => listFiles(SRC).map(f => ({ f, rel: relative(SRC, f), n: (readFileSync(f, 'utf8').match(/\.prepare\(/g) || []).length }))
  .filter(({ rel, n }) => n > 0 && !rel.startsWith('host/repo/') && !rel.startsWith('host/core/'))
  .map(({ rel, n }) => `${rel}: ${n}`);

test('ST-05/06 `.prepare(` 只出现在 src/host/repo/** 与 src/host/core/**', () => {
  assert.deepEqual(sqlViolations(), []);
});
