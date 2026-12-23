#!/usr/bin/env node
// 门禁 arch-docs-fresh 入口：只做读参数、打印、退出码。
// 查什么：docs/engineering/architecture.md 与 AGENTS.md 的生成计数区块（<!-- gen:<id>:start/end -->）是否与源码实测一致。
// 规则正本在 scripts/gen-arch-counts.mjs（collectMetrics/processDoc），本入口调它的 --check 并透传退出码。
// 依据：docs/engineering/gates.md 守卫规则索引表「arch-docs-fresh」行（TD-T023-01 / d2 合并冲突治理，2026-12-23）。
// 退出码：0 一致；1 计数段漂移；2 用法错误／源码不可读。
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function rule(root) {
  const r = spawnSync('node', [join(root, 'scripts', 'gen-arch-counts.mjs'), '--check'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env },
  });
  if (r.error) return { problems: [`无法执行 gen-arch-counts.mjs：${r.error.message}`] };
  return { exit: r.status, output: `${r.stdout || ''}${r.stderr || ''}`.trim() };
}

function main() {
  const root = process.env.PILINE_ARCH_ROOT ? resolve(process.env.PILINE_ARCH_ROOT) : resolve(join(fileURLToPath(new URL('.', import.meta.url)), '..', '..'));
  const res = rule(root);
  if (res.problems) { for (const p of res.problems) console.error(`[arch-docs-fresh] ${p}`); return 2; }
  if (res.output && res.exit === 0) console.log(res.output);
  if (res.output && res.exit !== 0) console.error(res.output);
  if (res.exit === 0) { console.log('[arch-docs-fresh] 生成计数区块与源码实测一致'); return 0; }
  console.error('[arch-docs-fresh] 生成计数区块与源码实测不一致：先跑 node scripts/gen-arch-counts.mjs 重写区块');
  return res.exit === 2 ? 2 : 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exit(main());
}
