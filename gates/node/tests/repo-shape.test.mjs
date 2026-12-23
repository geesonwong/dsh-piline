// repo-shape 自测：正例、反例、空过。只测纯函数 rule() 与白名单解析 parseWhitelist()，不碰真实仓库。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rule, parseWhitelist } from '../repo-shape.mjs';

const WL = ['.gitignore', 'AGENTS.md', 'docs/', 'gates/', 'src/', 'tests/'];

test('正例：全部在白名单内 → 无白名单外条目', () => {
  const r = rule({ entries: ['src', 'docs', 'AGENTS.md', 'gates'], whitelist: WL });
  assert.deepEqual(r.outside, []);
});

test('反例：多一个一级目录 → 点名该目录', () => {
  const r = rule({ entries: ['src', 'docs', '__mut_probe-dir'], whitelist: WL });
  assert.deepEqual(r.outside, ['__mut_probe-dir']);
});

test('反例：多一个一级文件（不是目录）→ 仍点名', () => {
  const r = rule({ entries: ['src', 'docs', '__mut_probe-file.txt'], whitelist: WL });
  assert.deepEqual(r.outside, ['__mut_probe-file.txt']);
});

test('反例：白名单条目带不带尾斜杠等价，不会误报', () => {
  assert.deepEqual(rule({ entries: ['docs'], whitelist: ['docs/'] }).outside, []);
  assert.deepEqual(rule({ entries: ['docs'], whitelist: ['docs'] }).outside, []);
});

test('空过：白名单解析出 0 条 → 明示空转，不静默通过', () => {
  const r = rule({ entries: ['src'], whitelist: [] });
  assert.match(r.empty, /白名单解析出 0 条/);
  assert.equal(r.outside, undefined);
});

test('空过：仓根扫描到 0 个条目 → 明示空转', () => {
  const r = rule({ entries: [], whitelist: WL });
  assert.match(r.empty, /扫描到 0 个/);
});

test('白名单解析：从目录正典红线行取反引号条目，去掉尾斜杠', () => {
  const md = [
    '# 目录正典',
    '## 三、红线',
    '',
    '- **仓根只允许（一级条目白名单）**：`.gitignore`、`docs/`、`gates/`、`AGENTS.md`。',
    '- **只允许一级目录**：`docs/`、`gates/`。',
    '',
  ].join('\n');
  assert.deepEqual(parseWhitelist(md), ['.gitignore', 'docs', 'gates', 'AGENTS.md']);
});

test('白名单解析：文档里没有固定锚点行 → 返回 0 条', () => {
  assert.deepEqual(parseWhitelist('# 目录正典\n\n## 三、红线\n\n- 随便写写\n'), []);
});
