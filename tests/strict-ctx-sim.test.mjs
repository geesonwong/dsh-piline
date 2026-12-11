/* 2026-12-08 冒烟：宿主插件 ctx 是严格代理（未 inject 的属性读取即抛），且注入的服务
   直接挂在 ctx 上。锁两件事：① apply 的 inject 声明必须含 subagents/agents/userQuestions；
   ② runtime 接线经 safeGet 读取（try/catch），绝不能让读属性的异常炸掉 automation 步。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('plugin declares subagents/agents/userQuestions in inject', () => {
  const src = readFileSync(new URL('../src/host/plugin.ts', import.meta.url), 'utf8');
  const m = src.match(/export const inject = \[([^\]]*)\]/);
  assert.ok(m, 'inject declaration missing');
  const items = m[1].split(',').map(x => x.trim().replace(/['"]/g, ''));
  for (const k of ['connection', 'workspaceRegistry', 'subagents', 'agents', 'userQuestions', 'systemPrompt']) {
    assert.ok(items.includes(k), `inject must include ${k}`);
  }
});

test('runtime wiring reads ctx properties defensively (no throw on strict proxy)', () => {
  const src = readFileSync(new URL('../src/host/transport/tools.ts', import.meta.url), 'utf8');
  assert.match(src, /const safeGet = \(?name(?:: string)?\)? => \{[\s\S]*?catch \{ return undefined; \}/, 'safeGet must swallow proxy throws');
  assert.match(src, /subagents: safeGet\('subagents'\)/, 'subagents via safeGet');
  assert.match(src, /agents: safeGet\('agents'\)/, 'agents via safeGet');
});
