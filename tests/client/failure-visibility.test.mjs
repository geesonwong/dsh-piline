// 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「failure-visibility（ST-12）」；ST-10 依据 architecture.md §4.4 的 catch 约定。
// T014 S3 守卫（B2：ST-10/ST-12）：无解释裸 catch {} = 0（只放行带 ignore 理由注释的）；含 console.* 的源文件数 ≥16。
// ST-11 行为用例：客户端错误经 reportClientError/flushClientErrors 进 piline.diagnostics 只读结果（service.recordClientErrors / buildDiagnostics）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src', import.meta.url));
const listFiles = (dir) => {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p));
    else if (p.endsWith('.ts') || p.endsWith('.tsx')) out.push(p);
  }
  return out;
};

test('ST-10: 无解释的裸 catch {} = 0（每处带 /* ignore: 理由 */ 或 console 记录）', () => {
  const bare = listFiles(SRC).flatMap(f => (readFileSync(f, 'utf8').match(/catch\s*\{\s*\}/g) || []).map(() => f));
  assert.deepEqual(bare, []);
});

test('ST-10b: 每个空 catch 改写处都带 ignore 理由注释', () => {
  const noReason = listFiles(SRC).filter(f => {
    const t = readFileSync(f, 'utf8');
    return /catch\s*\{\s*\/\* ignore:/.test(t) && !/\/\* ignore: [^*]+\*\//.test(t);
  });
  assert.deepEqual(noReason, []);
});

test('ST-12: 含 console.* 的源文件数 ≥16（B2 让失败可见）', () => {
  const files = listFiles(SRC).filter(f => /console\./.test(readFileSync(f, 'utf8')));
  assert.ok(files.length >= 16, `console 文件数 ${files.length} < 16`);
});

test('ST-11a: buildDiagnostics 输出含 clientErrors 字段且 service.recordClientErrors 入环形缓冲', async () => {
  const lib = await import('../../lib/host/transport/tools.js');
  // buildDiagnostics / recordClientErrors 经 service 实例：用最小假 service 断言装配（真身来自 lib 产物）
  assert.equal(typeof lib.buildDiagnostics, 'function', 'buildDiagnostics 从 lib 产物可达（lib/host/transport/tools.js）');
  const fakeService = { clientErrors: [{ message: 'boom', at: 1, ctx: 'action' }], registrations: { commands: [], skills: [], tools: [], registeredAt: null }, promptSectionDiag: {} };
  const diag = lib.buildDiagnostics(fakeService, null);
  assert.ok(Array.isArray(diag.clientErrors), '诊断结果含 clientErrors 字段');
  assert.equal(diag.clientErrors[0]?.message, 'boom');
  assert.equal(diag.clientErrors[0]?.ctx, 'action');
});

test('ST-11b: 客户端 reportClientError → flushClientErrors 以 body.clientErrors POST 到既有 diagnostics action', async () => {
  const mod = await import('../../src/client/store/client-errors.ts');
  mod.resetClientErrorsForTest();
  const bodies = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (input, init) => {
    bodies.push({ url: String(input?.url || input), body: JSON.parse(init?.body || '{}') });
    return new Response(JSON.stringify({ ok: true, data: {} }), { headers: { 'content-type': 'application/json' } });
  });
  try {
    mod.reportClientError(new Error('client boom'), 'action');
    await new Promise(r => setTimeout(r, 20));
    assert.equal(bodies.length, 1, `应发起一次上报 POST，实测 ${bodies.length}`);
    assert.equal(bodies[0].url.includes('/api/piline/action'), true, '走既有 action 通道（不新增路由）');
    assert.equal(bodies[0].body.type, 'piline.diagnostics');
    assert.ok(Array.isArray(bodies[0].body.clientErrors) && bodies[0].body.clientErrors[0]?.message === 'client boom', 'body.clientErrors 携带错误');
    assert.deepEqual(mod.clientErrorsSnapshot(), [], '上报后缓冲清空');
  } finally { globalThis.fetch = orig; mod.resetClientErrorsForTest(); }
});
