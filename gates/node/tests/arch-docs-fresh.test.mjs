// arch-docs-fresh 自测：夹具驱动的正例（一致 → 0）与反例（区块数字被改错 → 1 并点名 id），不碰真实仓库。
// 反例即门禁的反向探针自动化版：把 architecture.md 夹具里 gen:tools 区块的数字改错，断言退出 1 且输出点名。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = new URL('.', import.meta.url);
const REPO = resolve(join(fileURLToPath(HERE), '..', '..', '..')); // gates/node/tests → 仓根（真仓根含 scripts/gen-arch-counts.mjs）

function makeFixture(docToolValue = '2') {
  const root = mkdtempSync(join(tmpdir(), 'arch-docs-fresh-'));
  const w = (rel, text) => { const p = join(root, rel); mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, text); };
  // 规则正本脚本随夹具复制（检查器在夹具根下调它）
  mkdirSync(join(root, 'scripts'), { recursive: true });
  cpSync(join(REPO, 'scripts', 'gen-arch-counts.mjs'), join(root, 'scripts', 'gen-arch-counts.mjs'));
  w('src/host/a.ts', 'export {};\n');
  w('src/client/b.tsx', 'export {};\n');
  w('src/client/c.css', '.a {}\n');
  w('db/workspace/schema.sql', 'CREATE TABLE t (id TEXT);\nCREATE INDEX i ON t (id);\nCREATE TRIGGER g AFTER INSERT ON t BEGIN SELECT 1; END;\n');
  w('db/global/schema.sql', 'CREATE TABLE g (id TEXT);\n');
  w('src/host/core/migrator.ts', 'export const GLOBAL_SCHEMA_VERSION = 25, WORKSPACE_SCHEMA_VERSION = 33;\n');
  w('src/host/transport/actions.ts', "const GLOBAL: Record<string, Handler> = {\n  'g.one': h,\n};\nconst WORKSPACE: Record<string, Handler> = {\n  'w.one': h,\n  'w.two': h,\n};\n");
  w('src/shared/action-contracts.ts', "export const READONLY_GLOBAL_ACTIONS = new Set(['g.one']);\nexport const READONLY_WORKSPACE_ACTIONS = new Set([\n  'w.one',\n  'w.two',\n]);\n");
  w('src/host/transport/tools.ts', "const runtimeSpecs = [\n    ['t1', 'd', p, r, h],\n    ['t2', 'd', p, r, h],\n];\n");
  w('src/host/service.ts', 'export {}\n');
  w('src/client/index.tsx', 'export {}\n');
  w('docs/engineering/architecture.md', `# 架构\n工具 <!-- gen:tools:start -->${docToolValue}<!-- gen:tools:end --> 个；版本 <!-- gen:versions:start -->工作区 v33 / 全局 v25<!-- gen:versions:end -->。\n`);
  w('AGENTS.md', `# 指南\n工具 <!-- gen:tools:start -->${docToolValue}<!-- gen:tools:end --> 个。\n`);
  return root;
}

test('正例：夹具文档计数与实测一致 → 检查器退出 0', () => {
  const root = makeFixture();
  try {
    const r = spawnSync('node', [join(REPO, 'gates', 'node', 'arch-docs-fresh.mjs')], {
      cwd: root, encoding: 'utf8', env: { ...process.env, PILINE_ARCH_ROOT: root },
    });
    assert.equal(r.status, 0, `输出：${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /一致/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('反例：夹具文档的 gen:tools 数字被改错 → 退出 1 并点名 gen:tools 与两侧数值', () => {
  const root = makeFixture('9'); // 故意改错
  try {
    const r = spawnSync('node', [join(REPO, 'gates', 'node', 'arch-docs-fresh.mjs')], {
      cwd: root, encoding: 'utf8', env: { ...process.env, PILINE_ARCH_ROOT: root },
    });
    assert.equal(r.status, 1, `输出：${r.stdout}\n${r.stderr}`);
    assert.match(r.stderr, /gen:tools/);
    assert.match(r.stderr, /「9」/);
    assert.match(r.stderr, /「2」/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('反例：脚本源码不可读（夹具缺 scripts/gen-arch-counts.mjs 之外的源文件）→ 退出 2', () => {
  const root = makeFixture();
  rmSync(join(root, 'db', 'global', 'schema.sql'));
  try {
    const r = spawnSync('node', [join(REPO, 'gates', 'node', 'arch-docs-fresh.mjs')], {
      cwd: root, encoding: 'utf8', env: { ...process.env, PILINE_ARCH_ROOT: root },
    });
    assert.equal(r.status, 2, `输出：${r.stdout}\n${r.stderr}`);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
