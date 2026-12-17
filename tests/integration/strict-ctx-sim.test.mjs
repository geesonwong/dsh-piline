/* 宿主插件 ctx 是严格代理（未 inject 的属性读取即抛）。
   ① 导出的 inject 声明必须含 subagents/agents（v0.4.0 起不再注入 userQuestions）；
   ② 严格 ctx 下 6 条命令仍全部注册。
   A6 校准：源码文本正则断言已退役，见 R3/shape-guard-ledger.md。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inject as injectList } from '../../lib/host/plugin.js';

test('plugin declares subagents/agents in inject and no longer needs userQuestions (B1 removed)', () => {
  assert.ok(Array.isArray(injectList), 'inject declaration must be an array');
  for (const k of ['connection', 'workspaceRegistry', 'subagents', 'agents', 'systemPrompt']) {
    assert.ok(injectList.includes(k), `inject must include ${k}`);
  }
  assert.ok(!injectList.includes('userQuestions'), 'v0.4.0: the chat question control is gone, so userQuestions is no longer injected');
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
