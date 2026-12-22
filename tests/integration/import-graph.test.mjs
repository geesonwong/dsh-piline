// T014 S1 守卫：import 图分层与环（ST-01/ST-02）＋ `: any` / `as any` 棘轮（ST-04）。
// T023（TD-T020-01）追加：ST-07 domain 层不得有进程副作用（M1）；ST-02 增 platform 层向内依赖规则（M2）。
// 只允许「声明依赖/提高精度」；基线取 R1 实测（1891 / 28），只降不升。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(new URL('../../', import.meta.url).pathname.replace(/\/tests\/integration\/$/, ''));
const SRC = join(ROOT, 'src');

const listFiles = (dir, exts = ['.ts', '.tsx']) => {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p, exts));
    else if (exts.some(ext => name.endsWith(ext))) out.push(p);
  }
  return out;
};

const resolveImport = (fromFile, spec) => {
  let target = resolve(fromFile, '..', spec.endsWith('.js') ? spec.replace(/\.js$/, '.ts') : spec);
  if (/\.(ts|tsx|css|json|mjs)$/.test(target)) {
    if (target.endsWith('.js')) target = target.replace(/\.js$/, '.ts');
    try { statSync(target); return target; } catch { return null; }
  }
  for (const candidate of [`${target}.ts`, `${target}.tsx`, join(target, 'index.ts'), join(target, 'index.tsx')]) {
    try { statSync(candidate); return candidate; } catch {}
  }
  return null;
};

const importsOf = (file) => {
  const text = readFileSync(file, 'utf8');
  const out = [];
  for (const m of text.matchAll(/(?:from\s*|import\s*\(\s*)['"](\.[^'"]+)['"]/g)) {
    const target = resolveImport(file, m[1]);
    if (target) out.push(target);
  }
  return out;
};

const stronglyConnected = (nodes, edges) => {
  const index = new Map(), low = new Map(), onStack = new Set(), stack = [], sccs = [];
  let counter = 0;
  const dfs = (v) => {
    index.set(v, counter); low.set(v, counter); counter += 1;
    stack.push(v); onStack.add(v);
    for (const w of edges.get(v) || []) {
      if (!index.has(w)) { dfs(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (onStack.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
    }
    if (low.get(v) === index.get(v)) {
      const comp = [];
      for (;;) { const w = stack.pop(); onStack.delete(w); comp.push(w); if (w === v) break; }
      if (comp.length > 1 || (comp.length === 1 && (edges.get(comp[0]) || []).includes(comp[0]))) sccs.push(comp);
    }
  };
  for (const v of nodes) if (!index.has(v)) dfs(v);
  return sccs;
};

test('ST-01 src 相对 import 图无环（SCC>1 = 0）', () => {
  const files = listFiles(SRC);
  const edges = new Map(files.map(f => [f, importsOf(f).filter(t => files.includes(t))]));
  const sccs = stronglyConnected(files, edges);
  assert.deepEqual(sccs.map(c => c.map(f => relative(SRC, f))), []);
});

test('ST-02 repo 不向上 import；core / platform 不 import repo/domain/transport（platform 也不 import host 根模块）', () => {
  const violations = [];
  for (const file of listFiles(join(SRC, 'host'))) {
    const rel = relative(SRC, file);
    const targets = importsOf(file).map(t => relative(SRC, t));
    for (const t of targets) {
      if (rel.startsWith('host/repo/') && /^(host\/(domain|transport)|host\/(dispatch|service|tasks|tree|prompt-section|lifecycle|lock|paths|db|config-files|owned-skills)\.ts)/.test(t)) violations.push(`${rel} -> ${t}`);
      if (rel.startsWith('host/core/') && /^host\/(repo|domain|transport)\//.test(t)) violations.push(`${rel} -> ${t}`);
      if (rel.startsWith('host/platform/') && /^host\/(repo|domain|transport)\//.test(t)) violations.push(`${rel} -> ${t}`);
      if (rel.startsWith('host/platform/') && /^host\/(dispatch|service|tasks|tree|prompt-section|lifecycle|lock|paths|db|config-files|owned-skills|plugin|skills|index|entry)\.ts$/.test(t)) violations.push(`${rel} -> ${t}`);
    }
  }
  assert.deepEqual(violations, []);
});

test('ST-07 domain 层不得引入 node:child_process，不得调用 spawn / spawnSync（T023 M1）', () => {
  const violations = [];
  for (const file of listFiles(join(SRC, 'host/domain'))) {
    const text = readFileSync(file, 'utf8');
    if (/node:child_process/.test(text)) violations.push(`${relative(SRC, file)}: node:child_process`);
    const calls = text.match(/\bspawn(Sync)?\(/g) || [];
    for (const _ of calls) violations.push(`${relative(SRC, file)}: spawn 调用`);
  }
  assert.deepEqual(violations, []);
});

const countPattern = (pattern) => listFiles(SRC).reduce((sum, f) => sum + (readFileSync(f, 'utf8').match(pattern) || []).length, 0);

test('ST-04 `: any` 棘轮 ≤148 且 `as any` ≤23（只降不升；T023 M6 收紧，实测 148/23）', () => {
  const anyColon = countPattern(/:\s*any\b/g);
  const asAny = countPattern(/\bas\s+any\b/g);
  assert.ok(anyColon <= 148, `: any = ${anyColon} 超过棘轮基线 148`);
  assert.ok(asAny <= 23, `as any = ${asAny} 超过棘轮基线 23`);
});
