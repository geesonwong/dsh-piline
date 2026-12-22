// T014 S7 文档守卫 → d2/doc-merge（2026-12-23）改造：architecture.md / AGENTS.md 的可机械核对计数
// 全部改为 `<!-- gen:<id>:start/end -->` 生成区块，由 scripts/gen-arch-counts.mjs 从源码实测并校验；
// 本文件不再写死任何计数，只保留行为性断言（章节存在、退役物不回归、schema 版本常量本身）与脚本校验。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WORKSPACE_SCHEMA_VERSION, GLOBAL_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';

const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)).replace(/\/tests\/integration\/$/, '')); // fileURLToPath 解码，中文/空格路径不误报 ENOENT
const doc = readFileSync(join(ROOT, 'docs/engineering/architecture.md'), 'utf8');
const agentsDoc = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8');

test('S7 文档守卫：architecture 文件自身存在且含边界/模块地图/找改速查三节', () => {
  for (const h of ['## 1. 总览与硬边界', '## 2. 代码地图', '## 5. 改什么去哪里']) assert.ok(doc.includes(h), `缺章节 ${h}`);
  assert.ok(doc.includes('SQL 只住 repo'), '写清 SQL 只住 repo 的边界');
  assert.ok(doc.includes('改什么去哪里'), '有找/改/写速查');
});

test('S7 文档守卫：旧的关节坐标小人已退役，不得回来', () => {
  assert.equal(existsSync(join(ROOT, 'src/client/lib/runner-poses.ts')), false, 'runner-poses.ts 已退役，不得回来');
});

test('S7 文档守卫：两份入口文档的生成计数区块与源码实测一致（gen-arch-counts --check 退出 0）', () => {
  const r = spawnSync('node', [join(ROOT, 'scripts/gen-arch-counts.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, `计数段与实测不一致：\n${r.stdout}\n${r.stderr}`);
});

test('S7 文档守卫：生成标记覆盖两份入口文档的计数短语（防手写数字回潮）', () => {
  for (const [name, text] of [['architecture.md', doc], ['AGENTS.md', agentsDoc]]) {
    assert.ok(/<!-- gen:[a-z0-9-]+:start -->/.test(text), `${name} 必须含生成计数区块`);
    // 区块必须成对闭合：start 与 end 数量相等
    const starts = (text.match(/:start -->/g) || []).length;
    const ends = (text.match(/:end -->/g) || []).length;
    assert.equal(starts, ends, `${name} 生成标记 start/end 不成对：${starts}/${ends}`);
  }
});

test('S7 文档守卫：schema 版本常量本身与台账口径一致（工作区 v33 / 全局 v25）', () => {
  assert.equal(WORKSPACE_SCHEMA_VERSION, 33);
  assert.equal(GLOBAL_SCHEMA_VERSION, 25);
  assert.equal(doc.includes('工作区 v28'), false, '文档不得再把旧 schema v28 当现行版本');
});
