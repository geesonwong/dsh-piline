/* 2026-12-08 冒烟发现：runTask 的 L1 spawn 依赖 runtime.subagents，但插件激活时
   `ctx.get('subagents')` 拿不到（宿主把 subagents 直接挂在 ctx 上）。这里锁住
   接线：ctx.subagents 优先，ctx.get 兜底；diagnostics 必须暴露 runtime 状态。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const toolsSrc = () => readFileSync(new URL('../src/host/transport/tools.ts', import.meta.url), 'utf8');
/* diagnostics lives in transport/tools.ts since Wave 2 (registration diagnostics
   belong with the code that performs the registrations); the assertions are
   unchanged, only the file they inspect follows the code. */
const serviceSrc = () => readFileSync(new URL('../src/host/transport/tools.ts', import.meta.url), 'utf8');

test('runtime wiring reads ctx defensively; subagents via safeGet', () => {
  /* 2026-12-08 冒烟二轮：宿主 ctx 是严格代理，直接读未注入属性会让 automation 步
     抛错并卸载整个插件（路由 404）。接线必须是 safeGet（try/catch），不能裸读。 */
  const src = toolsSrc();
  assert.ok(src.includes("subagents: safeGet('subagents')"), 'subagents must go through safeGet');
  assert.ok(src.includes("agents: safeGet('agents')"), 'agents must go through safeGet');
  assert.ok(!/subagents: ctx\.subagents\b/.test(src), 'no bare ctx.subagents reads may remain');
});

test('diagnostics exposes runtime wiring for l1Pending debugging', () => {
  const src = serviceSrc();
  assert.match(src, /outAny\.runtime = \{/, 'diagnostics must include the runtime block');
  assert.match(src, /hasSubagents: !!sub/, 'runtime.hasSubagents must be reported');
  assert.match(src, /continuableProvider:/, 'runtime.continuableProvider must be reported');
});
