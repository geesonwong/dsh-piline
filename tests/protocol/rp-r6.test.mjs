// R4 真机问题回归：
//   问题 1：根会话（无绑定的主会话）必须可见/可调 L0 工具；L1/L2 专属工具保持隐藏。
//     实现：L0 工具不再挂 when（条件注册在无 resolved tool set 的路径会被整体排除，
//     tools.md:182），角色边界移入 execute 内显式校验（未解析调用者默认 L0）。
//   问题 2：/piline 同名 Skill 抢占命令——Skill 注册改为仅模型可调
//     （invocation.userInvocable=false，skills.md:101「human-facing command catalogs」
//      即按该字段收录），使人侧 /piline 不再命中 Skill。
//   Skill 补条：piline-l1 2a（provider/model 成对派生）。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions, seedLocalTestWorkflow } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';

function wire(extraSubagents = {}) {
  const tools = [];
  const root = mkdtempSync(join(tmpdir(), 'piline-rp-r6-'));
  const wsPath = join(root, 'ws'); mkdirSync(wsPath, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: wsPath, sessionIds: ['main-1', 'root-session-xyz'] }] },
    skills: { register: () => () => {} },
    commands: { register: () => () => {} },
    tools: { register: (def, opts) => { tools.push({ ...def, when: opts?.when, write: opts?.write }); return () => {}; } },
    get: () => null,
    on: () => {},
  };
  const svc = newTestService(ctx, {});
  const base = {
    getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
    startActivation: async spec => ({ childId: 'c', name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
    sendMessage: async () => 'm',
    rootOf: () => ({ id: 'main-1' }),
    listDescendants: async () => [],
  };
  svc.attachRuntime(withTopLevelSessions({ subagents: { ...base, ...extraSubagents }, agents: { get: id => (id === 'main-1' ? { id } : undefined) } }));
  registerAutomation(ctx, svc);
  return { svc, tools };
}

test('问题 1：L0 工具不再挂 when（根会话路径可见），L1/L2 工具保留 when', () => {
  const { tools } = wire();
  const byName = Object.fromEntries(tools.map(t => [t.name, t]));
  const l0Tools = ['piline_run', 'piline_workflow_list', 'piline_workflow_get', 'piline_task_list', 'piline_pause', 'piline_resume', 'piline_stop', 'piline_agent_list'];
  const agentTools = ['piline_task_get', 'piline_node_claim', 'piline_node_complete', 'piline_consult', 'piline_ask_user'];
  for (const n of l0Tools) {
    assert.ok(byName[n], `${n} registered`);
    assert.equal(byName[n].when, undefined, `${n} must NOT carry a when gate (conditional registrations are excluded on setless paths)`);
  }
  for (const n of agentTools) {
    assert.ok(byName[n], `${n} registered`);
    assert.equal(typeof byName[n].when, 'function', `${n} keeps its role when-gate`);
  }
});

test('问题 1：根会话（未绑定调用者）可执行 L0 工具、被拒 L1/L2 工具', async () => {
  const { svc, tools } = wire();
  const byName = Object.fromEntries(tools.map(t => [t.name, t]));
  // 未绑定会话默认 L0：piline_workflow_list 可执行
  const exec = { agent: { id: 'root-session-xyz' } };
  const out = await byName['piline_workflow_list'].execute({}, exec);
  assert.ok(out, 'L0 tool executes for the unbound root');
  // 绑定为 L2 的会话执行 L0 工具 → 403 actor/role（v0.4 M4：会话行必须属于任务，先建一个任务）
  svc.state(); seedLocalTestWorkflow(svc.db);
  const roleTask = svc.createTaskRow({ graphId: 'local-test-flow', title: '根会话角色', description: '根会话角色测试' });
  svc.bindTaskSession({ taskId: roleTask.id, role: 'L2', sessionId: 'l2-x', parentSessionId: 'root-session-xyz' });
  await assert.rejects(
    () => byName['piline_workflow_list'].execute({}, { agent: { id: 'l2-x' } }),
    e => e.code === 'actor/role',
    'L2 cannot execute L0 tools',
  );
  // L1/L2 工具的 when：根会话（默认 L0）不通过；L2 会话通过
  const when = byName['piline_task_get'].when;
  assert.equal(when({ agent: { id: 'root-session-xyz' } }), false, 'root does not see L1/L2 tools');
  assert.equal(when({ agent: { id: 'l2-x' } }), true, 'bound L2 sees its tools');
});

test('问题 2（已被 D10=B 取代）：Skill 不再 user-invocable 的旧口径已废除——现在两者皆可调', () => {
  const registrations = [];
  const ctx = {
    profileContext: { dir: '/tmp/n2' },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: '/tmp/n2/ws', sessionIds: ['main-1', 'root-session-xyz'] }] },
    skills: { register: def => { registrations.push(def); return () => {}; } },
    commands: { register: () => () => {} },
    tools: { register: () => () => {} },
    get: () => null,
    on: () => {},
  };
  const svc = newTestService(ctx, {});
  registerAutomation(ctx, svc);
  try {
    for (const name of ['piline', 'piline-l1', 'piline-node']) {
      const def = registrations.find(d => d.name === name);
      assert.ok(def, `${name} registered`);
      assert.equal(def.invocation.userInvocable, true, `${name} user-invocable (D10=B: no name conflict)`);
      assert.equal(def.invocation.modelInvocable, true, `${name} stays model-invocable`);
      assert.equal(def.source, 'runtime');
    }
  } finally { try { svc.close(); } catch {} }
});

test('Skill 补条：piline-l1 说明模型来源，且不再含派生 L2 的配对规则', () => {
  const { tools } = wire();
  void tools;
  const skillsMod = import('../../lib/host/skills.js').then(({ PILINE_SKILLS }) => {
    const l1 = PILINE_SKILLS.find(x => x.name === 'piline-l1');
    /* v0.4.0 消息机制：L1 不派生 L2，「成对传入」规则随之删除；模型来源仍写清楚。 */
    assert.equal(l1.content.includes('成对传入'), false, 'the L2-derivation pairing rule is gone (the L1 no longer derives L2s)');
    assert.ok(l1.content.includes('由引擎直接派生 L2'), 'the engine is named as the one that derives L2s');
    assert.ok(l1.content.includes('piline_task_get'), 'the L1 is told where to read task/node facts');
  });
  return skillsMod;
});
