// T023 M5（T023-3 确认）：R16 点外关闭单点守卫——src/client 不得再出现字面量 addEventListener('click' 自写点外关闭。
// 口径说明：bridge/resource.tsx 的 installMarkdownLinkHandler 是 Markdown 链接的文档级捕获委托（登记过注释），
// 不是点外关闭，获豁免；除此之外 0 命中。反向探针见 .piline/tasks/261222-T023/evidence/p4/。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(fileURLToPath(new URL('../..', import.meta.url)), 'src/client');
const EXEMPT = 'bridge/resource.tsx'; // Markdown 链接捕获委托（R16 点外关闭口径之外）

const list = (dir) => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? list(p) : (/\.(ts|tsx)$/.test(name) ? [p] : []);
});

test('M5 src/client 除 resource.tsx 链接委托外，无字面量 addEventListener(\'click\'（R16）', () => {
  const violations = list(SRC)
    .filter((f) => !f.includes(EXEMPT))
    .filter((f) => /addEventListener\('click'/.test(readFileSync(f, 'utf8')))
    .map((f) => f.slice(SRC.length + 1));
  assert.deepEqual(violations, []);
});
