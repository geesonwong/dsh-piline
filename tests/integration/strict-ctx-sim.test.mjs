/* 2026-12-08 冒烟：宿主插件 ctx 是严格代理（未 inject 的属性读取即抛），且注入的服务
   直接挂在 ctx 上。锁两件事：① apply 的 inject 声明必须含 subagents/agents（v0.4.0 起不再注入 userQuestions）；
   ② runtime 接线经 safeGet 读取（try/catch），绝不能让读属性的异常炸掉 automation 步。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('plugin declares subagents/agents in inject and no longer needs userQuestions (B1 removed)', () => {
  const src = readFileSync(new URL('../../src/host/plugin.ts', import.meta.url), 'utf8');
  const m = src.match(/export const inject = \[([^\]]*)\]/);
  assert.ok(m, 'inject declaration missing');
  const items = m[1].split(',').map(x => x.trim().replace(/['"]/g, ''));
  for (const k of ['connection', 'workspaceRegistry', 'subagents', 'agents', 'systemPrompt']) {
    assert.ok(items.includes(k), `inject must include ${k}`);
  }
  assert.ok(!items.includes('userQuestions'), 'v0.4.0: the chat question control is gone, so userQuestions is no longer injected');
});

test('runtime wiring reads ctx properties defensively (no throw on strict proxy)', () => {
  const src = readFileSync(new URL('../../src/host/transport/tools.ts', import.meta.url), 'utf8');
  assert.match(src, /const safeGet = \(?name(?:: string)?\)? => \{[\s\S]*?catch \{ return undefined; \}/, 'safeGet must swallow proxy throws');
  assert.match(src, /subagents: safeGet\('subagents'\)/, 'subagents via safeGet');
  assert.match(src, /agents: safeGet\('agents'\)/, 'agents via safeGet');
});

test('diagnostics exposes runtime wiring so l1Pending can be debugged', () => {
  /* 2026-12-08 冒烟：L1 派生依赖 runtime.subagents，接线坏掉时诊断必须能直接读出
     宿主到底给了什么，否则只能靠猜。断言 diagnostics 的 runtime 块三个字段。 */
  const src = readFileSync(new URL('../../src/host/transport/tools.ts', import.meta.url), 'utf8');
  assert.match(src, /outAny\.runtime = \{/, 'diagnostics must include the runtime block');
  assert.match(src, /hasSubagents: !!sub/, 'runtime.hasSubagents must be reported');
  assert.match(src, /continuableProvider:/, 'runtime.continuableProvider must be reported');
});

test('commands registration survives a strict ctx proxy that throws on ctx.root', async () => {
  const { registerAutomation } = await import('../../lib/host/tools.js');
  const registered = [];
  const cmdsSvc = { register: def => { registered.push(def.name); return () => {}; } };
  const raw = {
    inject(deps, cb) { if (deps.includes('commands')) cb({ commands: cmdsSvc }); },
    effect: fn => fn(),
    on: () => () => {},
  };
  const strictCtx = new Proxy(raw, {
    get(target, prop) {
      if (prop === 'root') throw new Error('property "root" is not injected');
      return target[prop];
    },
  });
  const fakeService = {
    registrations: { commands: [], skills: [], tools: [], promptSection: [] },
    attachRuntime() {},
    recordRegistration(kind, name) { this.registrations[kind].push(name); },
  };
  const dispose = registerAutomation(strictCtx, fakeService);
  try {
    assert.equal(registered.length, 6, 'all 6 /piline-* commands register despite strict ctx.root throw');
    assert.equal(fakeService.registrations.commands.length, 6);
    assert.equal(fakeService.commandsInstanceInfo?.hasRootCtx, false);
  } finally { dispose(); }
});
