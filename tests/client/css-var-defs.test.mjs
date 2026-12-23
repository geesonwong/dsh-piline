// T025 M5 守卫：被引用的 --pl-* 变量必须有定义（C-21 连带删除缺陷的真实样本回归）。
// 扫描 src/client/styles/*.css 中 var(--pl-…) 的引用；凡以 --pl-track- / --pl-rowtrack- / --pl-runner- / --pl-inbox- 开头的，
// 必须在同一文件或 tokens.css 中有定义（:root 或任意选择器内的 `--pl-xxx:`）。黑名单前缀可按需扩充。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLES = new URL('../../src/client/styles/', import.meta.url).pathname;
const PREFIXES = ['--pl-track-', '--pl-rowtrack-', '--pl-runner-', '--pl-inbox-'];

const files = readdirSync(STYLES).filter((f) => f.endsWith('.css'));
const defs = new Set();
for (const f of files) {
  const css = readFileSync(join(STYLES, f), 'utf8');
  for (const m of css.matchAll(/(--pl-[a-z0-9-]+)\s*:/g)) defs.add(m[1]);
}

test('T025 M5：任务页域（track/rowtrack/runner/inbox）被引用的 --pl-* 变量都有定义', () => {
  const missing = [];
  for (const f of files) {
    const css = readFileSync(join(STYLES, f), 'utf8');
    for (const m of css.matchAll(/var\((--pl-[a-z0-9-]+)/g)) {
      const v = m[1];
      if (!PREFIXES.some((p) => v.startsWith(p))) continue;
      if (!defs.has(v)) missing.push(`${f}: ${v}`);
    }
  }
  assert.deepEqual(missing, [], `以下被引用的变量没有定义（真实缺陷样本：--pl-track-tone）:\n${missing.join('\n')}`);
});

test('T025 M5 补强：六条音色类（tone-success…tone-skip）每条都要有独立的 --pl-track-tone 定义', () => {
  const tasks = readFileSync(join(STYLES, 'tasks.css'), 'utf8');
  for (const t of ['success', 'current', 'warn', 'danger', 'off', 'skip']) {
    const ok = new RegExp(`\\.pl-(?:track-pcell|rowtrack-seg)\\.tone-${t}[,{][^}]*--pl-track-tone:`).test(tasks)
      || new RegExp(`\\.tone-${t}[^{]*\\{[^}]*--pl-track-tone:`).test(tasks);
    assert.ok(ok, `缺少 .tone-${t} 的 --pl-track-tone 定义（只删六条中的一条时必须红）`);
  }
});
